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

    // Dimension-aware texture coordinates
    if (
        material?.userData?.tileWidth &&
        material?.userData?.tileHeight
    ) {
        const uv = geometry.attributes.uv;
        const normal = geometry.attributes.normal;
        const position = geometry.attributes.position;

        const tileWidth = material.userData.tileWidth;
        const tileHeight = material.userData.tileHeight;

        const centerX = (x1 + x2) / 2;
        const centerZ = (z1 + z2) / 2;

        for (let i = 0; i < uv.count; i++) {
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

            if (Math.abs(normal.getY(i)) > 0.5) {
                // Horizontal wall caps
                u = worldX / tileWidth;
                v = worldZ / tileHeight;

            } else if (
                Math.abs(normal.getX(i)) > 0.5
            ) {
                // Narrow wall ends
                u = (
                    -worldX * Math.sin(angle) +
                    worldZ * Math.cos(angle)
                ) / tileWidth;

                v = worldY / tileHeight;

            } else {
                // Main wall faces
                u = (
                    worldX * Math.cos(angle) +
                    worldZ * Math.sin(angle)
                ) / tileWidth;

                v = worldY / tileHeight;
            }

            uv.setXY(i, u, v);
        }

        uv.needsUpdate = true;
    }

    const mesh = new THREE.Mesh(geometry, material);

    mesh.position.set(
        (x1 + x2) / 2,
        elevation + height / 2,
        (z1 + z2) / 2
    );

    mesh.rotation.y = -angle;
    mesh.visible = visible;

    group.add(mesh);
    mesh.updateMatrix();

    geometry.computeBoundingBox();

    const box = geometry.boundingBox.clone()
        .applyMatrix4(mesh.matrix);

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

    let cursor = 0;

    for (const opening of sorted) {
        const openingStart = opening.offset;
        const openingEnd = opening.offset + opening.width;
        const openingHeight = opening.height ?? 2.1;

        // Validate opening
        if (openingStart < cursor ||
            openingEnd > length ||
            opening.width <= 0 ||
            openingHeight <= 0 ||
            openingHeight > height) {
            throw new Error(
                `Invalid wall opening: ${JSON.stringify({
                    start,
                    end,
                    length,
                    height,
                    opening,
                    cursor
                })}`
            );
        }

        // Build full-height wall before opening
        if (openingStart > cursor) {
            addWall(
                group, colliders,
                pointAt(cursor),
                pointAt(openingStart),
                options
            );
        }

        // Build lintel above opening
        if (height > openingHeight) {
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

        // Advance cursor to end of opening
        cursor = openingEnd;
    }

    // Build remaining wall
    if (cursor < length) {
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