import * as THREE from 'three';
export function installStorage(floor, inventory, dialogue, progression) {
    const g = new THREE.Group();
    floor.group.add(g);
    const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
    const blue = mat(0x345d85),
        steel = mat(0x818b91),
        red = mat(0x983c30),
        black = mat(0x252525),
        wood = mat(0xa88a58);
    function mesh(parent, geo, m, x, y, z) {
        const o = new THREE.Mesh(geo, m);
        o.position.set(x, y, z);
        parent.add(o);
        return o;
    }
    function box(p, m, x, y, z, w, h, d) {
        return mesh(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);
    }
    function cylinder(p, m, x, y, z, r, h) {
        return mesh(p, new THREE.CylinderGeometry(r, r, h, 24), m, x, y, z);
    }
    function collider(x, z, w, d, h) {
        const c = {
            solid: true,
            owner: floor.group,
            box: new THREE.Box3(
                new THREE.Vector3(x - w / 2, 0, z - d / 2),
                new THREE.Vector3(x + w / 2, h, z + d / 2)
            ),
        };
        floor.colliders.push(c);
        return c;
    }
    function interactive(o, id, label, fn) {
        o.traverse((m) => {
            if (m.isMesh)
                Object.assign(m.userData, { interactable: true, id, label, onInteract: fn });
        });
    }
    // Storage alcove near courtyard glass doors, clear central passage.
    const key = new THREE.Group();
    g.add(key);
    key.position.set(11.1, 0.025, -22.45);
    key.visible = false;
    const brass = mat(0xc6a24b);
    const ring = mesh(key, new THREE.TorusGeometry(0.045, 0.012, 8, 16), brass, 0, 0, 0);
    ring.rotation.x = Math.PI / 2;
    box(key, brass, 0.09, 0, 0, 0.12, 0.018, 0.035);
    box(key, brass, 0.13, 0, 0.025, 0.025, 0.018, 0.045);
    interactive(key, 'storage_key', 'Take storage key', () => {
        if (
            inventory.addItem({
                id: 'seas_storage_key',
                name: 'Storage key',
                type: 'key',
                icon: `${import.meta.env.BASE_URL}icons/storage-cycle.svg`,
            })
        ) {
            key.visible = false;
            progression.completePuzzle('storage_key_found');
        }
    });
    for (let i = 0; i < 3; i++) {
        const x = 11.1 + i * 0.78,
            z = -22.45;
        const drum = new THREE.Group();
        g.add(drum);
        drum.position.set(x, 0, z);
        cylinder(drum, blue, 0, 0.53, 0, 0.31, 0.88);
        for (const y of [0.13, 0.35, 0.7, 0.97]) cylinder(drum, steel, 0, y, 0, 0.325, 0.035);
        cylinder(drum, red, 0, 0.075, 0, 0.35, 0.06);
        for (let j = 0; j < 4; j++) {
            const a = (j * Math.PI) / 2;
            const wheel = cylinder(
                drum,
                black,
                Math.cos(a) * 0.25,
                0.045,
                Math.sin(a) * 0.25,
                0.045,
                0.045
            );
            wheel.rotation.z = Math.PI / 2;
        }
        const c = collider(x, z, 0.7, 0.7, 1);
        if (i === 0)
            interactive(drum, 'key_drum', 'Roll drum aside', () => {
                if (progression.isCompleted('drum_moved')) return;
                drum.position.z += 0.8;
                c.box.translate(new THREE.Vector3(0, 0, 0.8));
                key.visible = !progression.isCompleted('storage_key_found');
                progression.completePuzzle('drum_moved');
            });
    }
    const colors = [0xd5a42e, 0xc75b2c, 0xd9d6ca, 0x355d85];
    for (let i = 0; i < 6; i++) {
        const x = 13.55 + i * 0.37;
        for (let j = 0; j < 2; j++) {
            const y = 0.17 + j * 0.34;
            mesh(
                g,
                new THREE.CylinderGeometry(0.17, 0.14, 0.33, 16),
                mat(colors[(i + j) % 4]),
                x,
                y,
                -22.65
            );
            cylinder(g, steel, x, y + 0.16, -22.65, 0.175, 0.025);
        }
        collider(x, -22.65, 0.34, 0.34, 0.68);
    }
    for (let i = 0; i < 3; i++) {
        const x = 11.0 + i * 0.9,
            z = -17.55;
        for (let j = 0; j < 2; j++) {
            box(g, black, x, 0.23 + j * 0.45, z, 0.8, 0.44, 0.75);
            for (let k = 0; k < 5; k++)
                box(g, steel, x - 0.32 + k * 0.16, 0.23 + j * 0.45, z - 0.38, 0.035, 0.35, 0.035);
        }
        collider(x, z, 0.8, 0.75, 0.9);
    }
    box(g, wood, 13.8, 0.4, -17.55, 0.9, 0.8, 0.75);
    collider(13.8, -17.55, 0.9, 0.75, 0.8);
}
