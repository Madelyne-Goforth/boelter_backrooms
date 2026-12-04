import * as THREE from 'three';

/*
BASIC GEOMETRY
*/

/*
group = where gen mesh belongs
colliders = array of collision objects
min = minn xyz coords
max = max xyz coords
visisble = gen visible mesh?
solid = whether obj blocks mvmt
*/
export function addBox(group, colliders, min, max, options = {}) {
    const {
        material,
        visible = true,
        solid = true
    } = options;

    // Construct bounding box
    const box = new THREE.Box3(
        new THREE.Vector3(min[0], min[1], min[2]),
        new THREE.Vector3(max[0], max[1], max[2])
    );

    // Register collider
    const collider = { box, solid };
    colliders.push(collider);

    // Construct visible mesh if visible
    if (visible) {
        const size = box.getSize(new THREE.Vector3());
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), material);
        box.getCenter(mesh.position);
        group.add(mesh);
    }

    // Return collider
    return collider;
}



export function addWall(
    group,
    colliders,
    start,
    end,
    options = {}
) {
    const {
        material,
        faceMaterials = {},
        height = 3,
        thickness = 0.2,
        elevation = 0,
        visible = true,
        solid = true
    } = options;

    const [x1, z1] = start;
    const [x2, z2] = end;

    const dx = x2 - x1;
    const dz = z2 - z1;

    const length = Math.hypot(dx, dz);

    if (length < 0.000001) {
        throw new Error("Wall must have nonzero length");
    }

    const angle = Math.atan2(dz, dx);

    const geometry = new THREE.BoxGeometry(
        length,
        height,
        thickness
    );

    // material for each face of the box
    // DO NOT TOUCH
    // Added fallback so raycaster doesnt have a stroke (257 errors??)
    const fallbackMaterial =
        material ?? new THREE.MeshStandardMaterial({
            color: 0xf1eee2,
            roughness: 0.9
        });

    const wallMaterials = Array(6).fill(fallbackMaterial);

    const faceNormals = [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1]
    ];

    const rotation = new THREE.Matrix4()
        .makeRotationY(-angle);

    // figure out which faces point in world directions
    const directions = {
        positiveX: [1, 0, 0],
        negativeX: [-1, 0, 0],
        positiveZ: [0, 0, 1],
        negativeZ: [0, 0, -1]
    };

    for (const [face, mat] of Object.entries(faceMaterials)) {
        if (!mat) continue;

        // relative to start -> end
        if (face === "left") {
            wallMaterials[4] = mat;
            continue;
        }

        if (face === "right") {
            wallMaterials[5] = mat;
            continue;
        }

        if (face === "top") {
            wallMaterials[2] = mat;
            continue;
        }

        if (face === "bottom") {
            wallMaterials[3] = mat;
            continue;
        }

        const direction = directions[face];
        if (!direction) continue;

        const target = new THREE.Vector3(...direction);

        let bestIndex = 0;
        let bestDot = -Infinity;

        for (let i = 0; i < faceNormals.length; i++) {
            const normal = new THREE.Vector3(
                ...faceNormals[i]
            ).transformDirection(rotation);

            const dot = normal.dot(target);

            if (dot > bestDot) {
                bestDot = dot;
                bestIndex = i;
            }
        }

        wallMaterials[bestIndex] = mat;
    }

    // texture scaling per face
    const uv = geometry.attributes.uv;
    const normal = geometry.attributes.normal;
    const position = geometry.attributes.position;

    const centerX = (x1 + x2) / 2;
    const centerZ = (z1 + z2) / 2;

    for (let i = 0; i < uv.count; i++) {
        const nx = normal.getX(i);
        const ny = normal.getY(i);
        const nz = normal.getZ(i);

        let faceIndex;

        if (nx > 0.5) faceIndex = 0;
        else if (nx < -0.5) faceIndex = 1;
        else if (ny > 0.5) faceIndex = 2;
        else if (ny < -0.5) faceIndex = 3;
        else if (nz > 0.5) faceIndex = 4;
        else faceIndex = 5;

        const mat = wallMaterials[faceIndex];

        const tileWidth = mat?.userData?.tileWidth;
        const tileHeight = mat?.userData?.tileHeight;

        if (!tileWidth || !tileHeight) continue;

        const px = position.getX(i);
        const py = position.getY(i);
        const pz = position.getZ(i);

        const worldX =
            centerX +
            px * Math.cos(angle) -
            pz * Math.sin(angle);

        const worldZ =
            centerZ +
            px * Math.sin(angle) +
            pz * Math.cos(angle);

        const worldY =
            elevation + height / 2 + py;

        let u;
        let v;

        if (Math.abs(ny) > 0.5) {
            u = worldX / tileWidth;
            v = worldZ / tileHeight;

        } else if (Math.abs(nx) > 0.5) {
            u = (
                -worldX * Math.sin(angle) +
                worldZ * Math.cos(angle)
            ) / tileWidth;

            v = worldY / tileHeight;

        } else {
            u = (
                worldX * Math.cos(angle) +
                worldZ * Math.sin(angle)
            ) / tileWidth;

            v = worldY / tileHeight;
        }

        uv.setXY(i, u, v);
    }

    uv.needsUpdate = true;

    const mesh = new THREE.Mesh(
        geometry,
        wallMaterials
    );

    mesh.position.set(
        centerX,
        elevation + height / 2,
        centerZ
    );

    mesh.rotation.y = -angle;
    mesh.visible = visible;

    group.add(mesh);
    mesh.updateMatrix();

    // same collision geometry as before
    geometry.computeBoundingBox();

    const box = geometry.boundingBox.clone().applyMatrix4(mesh.matrix);
    box.min.y = elevation;
    box.max.y = elevation + height;
    

    const collider = {
        box,
        solid,
        type: "wall",
        start: [...start],
        end: [...end],
        thickness,
        elevation,
        height
    };

    colliders.push(collider);

    return collider;
}



export function addSurface(group, bounds, options = {}) {
    const {
        material,
        elevation = 0,
        thickness = 0.1
    } = options;

    const { minX, maxX, minZ, maxZ } = bounds;

    // Calculate width and depth
    const width = maxX - minX;
    const depth = maxZ - minZ;
    const height = thickness;

    // Construct BoxGeometry
    const floorGeometry = new THREE.BoxGeometry(width, height, depth);

    // Construct mesh
    const floorMesh = new THREE.Mesh(floorGeometry, material);

    // Set mesh position
    floorMesh.position.set(
        (minX + maxX) / 2,
        elevation - height / 2,
        (minZ + maxZ) / 2
    );

    // Add mesh to group
    group.add(floorMesh);

    // Return mesh
    return floorMesh;
}

export function addPolygonSurface(group, points, options = {}) {
    const {
        material,
        elevation = 0,
        thickness = 0.1
    } = options;

    if (points.length < 3) {
        throw new Error("Polygon requires at least 3 points");
    }

    const shape = new THREE.Shape();

    shape.moveTo(points[0][0], -points[0][1]);

    for (let i = 1; i < points.length; i++) {
        shape.lineTo(points[i][0], -points[i][1]);
    }

    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: false
    });

    const mesh = new THREE.Mesh(geometry, material);

    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = elevation - thickness;

    group.add(mesh);

    return mesh;
}

/*
COMPLEX GEOMETRY
*/

export function addWallWithOpenings(
    group, colliders, start, end, openings, options = {}
) {
    const {
        height = 3,
        elevation = 0
    } = options;

    const [x1, z1] = start;
    const [x2, z2] = end;

    // Reject diagonal and zero-length walls
    if (Math.hypot(x2 - x1, z2 - z1) < 0.000001) {
        throw new Error("Wall must have nonzero length");
    }

    // Calculate wall length and direction
    const length = Math.hypot(x2 - x1, z2 - z1);

    const direction = [
        (x2 - x1) / length,
        (z2 - z1) / length
    ];

    // Convert distance along wall into coordinates
    function pointAt(distance) {
        return [
            x1 + direction[0] * distance,
            z1 + direction[1] * distance
        ];
    }

    // Sort openings by offset
    const sorted = [...openings].sort(
        (a, b) => a.offset - b.offset
    );

    
    const EPS = 1e-6;
    let cursor = 0;

    for (const opening of sorted) {
        const rawStart = opening.offset;
        const rawEnd = opening.offset + opening.width;
        const openingHeight = opening.height ?? 2.1;

        if (
            !Number.isFinite(rawStart) ||
            !Number.isFinite(rawEnd) ||
            !Number.isFinite(openingHeight) ||
            rawStart < cursor - EPS ||
            rawEnd > length + EPS ||
            opening.width <= EPS ||
            openingHeight <= 0 ||
            openingHeight > height + EPS
        ) {
            throw new Error(
                `Invalid wall opening: ${JSON.stringify({
                    start, end, length, height,
                    opening, cursor
                })}`
            );
        }

        const openingStart = Math.max(cursor, rawStart);
        const openingEnd = Math.min(length, rawEnd);

        if (openingStart - cursor > EPS) {
            addWall(
                group, colliders,
                pointAt(cursor),
                pointAt(openingStart),
                options
            );
        }

        if (height - openingHeight > EPS) {
            addWall(
                group, colliders,
                pointAt(openingStart),
                pointAt(openingEnd),
                {
                    ...options,
                    height: height - openingHeight,
                    elevation: elevation + openingHeight
                }
            );
        }

        cursor = openingEnd;
    }

    if (length - cursor > EPS) {
        addWall(
            group, colliders,
            pointAt(cursor),
            end,
            options
        );
    }
}

export function addBaseboard(group, start, end, options = {}) {
    const {
        material,
        height = 0.15,
        thickness = 0.04,
        elevation = 0
    } = options;

    // Create a temporary empty collider array (no running into baseboards)
    const colliders = [];

    // Call addWall() (yay reusing old code)
    addWall(group, colliders, start, end, {
    material,
    height,
    thickness,
    elevation,
    solid: false
    });
}