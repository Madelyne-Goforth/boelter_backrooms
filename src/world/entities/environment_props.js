
export function createPalm() {
    const g = new THREE.Group();
    const bark = mat(0x817568);

    cylinder(g, 0.09, 0.15, 4.5,
        bark, 0, 2.25, 0);

    for (let i = 0; i < 10; i++) {
        const frond = new THREE.Group();
        frond.position.y = 4.5;
        frond.rotation.y = i * Math.PI * 2 / 10;
        g.add(frond);

        const vertices = [];
        const indices = [];

        for (let j = 0; j <= 12; j++) {
            const t = j / 12;
            const x = t * 1.8;
            const y = 0.65 * Math.sin(t * Math.PI) - t * 0.45;
            const w = 0.24 * Math.sin(t * Math.PI);

            vertices.push(x, y, -w, x, y, w);

            if (j < 12) {
                const a = j * 2;
                indices.push(a,a+1,a+2,a+1,a+3,a+2);
            }
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position',
            new THREE.Float32BufferAttribute(vertices, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();

        const material = mat(
            i % 2 ? 0x587b38 : 0x3f642f,
            { side: THREE.DoubleSide }
        );

        frond.add(new THREE.Mesh(geo, material));
    }

    return g;
}

export function createGrass() {
    const g = new THREE.Group();
    const vertices = [];
    const indices = [];

    for (let i = 0; i < 22; i++) {
        const angle = Math.random() * Math.PI * 2;
        const h = 0.3 + Math.random() * 0.5;
        const spread = 0.15 + Math.random() * 0.3;
        const base = vertices.length / 3;

        for (let j = 0; j <= 5; j++) {
            const t = j / 5;
            const x = Math.cos(angle) * spread * t * t;
            const z = Math.sin(angle) * spread * t * t;
            const y = h * (t - 0.3 * t * t);
            const w = 0.018 * (1 - t);

            vertices.push(
                x - Math.sin(angle)*w, y, z + Math.cos(angle)*w,
                x + Math.sin(angle)*w, y, z - Math.cos(angle)*w
            );

            if (j < 5) {
                const a = base + j * 2;
                indices.push(a,a+1,a+2,a+1,a+3,a+2);
            }
        }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',
        new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    g.add(new THREE.Mesh(geo, mat(0x647b45, {
        side: THREE.DoubleSide
    })));

    return g;
}
