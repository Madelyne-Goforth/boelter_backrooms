import * as THREE from 'three';

const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0x9cbac5,
    transparent: true,
    opacity: 0.25,
    roughness: 0.15,
    depthWrite: false
});

const frameMaterial = new THREE.MeshStandardMaterial({
    color: 0x444444,
    metalness: 0.7,
    roughness: 0.35
});

const panelMaterial = new THREE.MeshStandardMaterial({
    color: 0x75634f,
    roughness: 0.8
});

export function addDoor(group, colliders, door) {
    const {
        start,
        end,
        height = 2.2,
        elevation = 0,
        type = "closed"
    } = door;

    const dx = end[0] - start[0];
    const dz = end[1] - start[1];
    const width = Math.hypot(dx, dz);

    if (width < 1e-8) return null;

    const root = new THREE.Group();
    root.position.set(start[0], elevation, start[1]);
    root.rotation.y = -Math.atan2(dz, dx);

    const pivot = new THREE.Group();
    root.add(pivot);

    const glass = type === "glass";

    function box(parent, w, h, d, x, y, material) {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, d),
            material
        );

        mesh.position.set(x, y, 0);
        parent.add(mesh);
        return mesh;
    }

    // Main door panel
    box(
        pivot,
        width,
        height,
        0.05,
        width / 2,
        height / 2,
        glass ? glassMaterial : panelMaterial
    );

    // Door frame
    const f = 0.06;

    box(root, f, height, 0.12, 0,
        height / 2, frameMaterial);

    box(root, f, height, 0.12, width,
        height / 2, frameMaterial);

    box(root, width, f, 0.12, width / 2,
        height, frameMaterial);

    // Handle
    box(pivot, 0.12, 0.04, 0.15,
        width - 0.15, height * 0.45, frameMaterial);

    group.add(root);

    const collider = {
        type: "wall",
        start: [...start],
        end: [...end],
        thickness: 0.05,
        solid: true,
        box: new THREE.Box3().setFromObject(pivot)
    };

    colliders.push(collider);

    let open = false;

    return {
        id: door.id,
        root,
        pivot,
        collider,

        toggle() {
            if (glass) open = !open;
        },

        update(delta) {
            const target = open ? Math.PI / 2 : 0;

            pivot.rotation.y = THREE.MathUtils.lerp(
                pivot.rotation.y,
                target,
                Math.min(1, delta * 8)
            );

            collider.solid =
                Math.abs(pivot.rotation.y) < 1.4;
        }
    };
}