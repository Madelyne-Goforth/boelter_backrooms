import * as THREE from 'three';

export function addFloor4Atmosphere(level, layout) {
    const group = new THREE.Group();
    group.name = 'floor4_atmosphere';
    level.group.add(group);

    let seed = 417;
    function random() {
        seed = (1664525 * seed + 1013904223) >>> 0;
        return seed / 4294967296;
    }

    // Disable existing architectural lighting.
    level.group.traverse(object => {
        if (object.isLight) object.intensity = 0;
    });

    const paperMaterial = new THREE.MeshStandardMaterial({
        color: 0xc8c5b8,
        roughness: 1,
        side: THREE.DoubleSide,
    });

    const paperGeometry = new THREE.PlaneGeometry(0.216, 0.279);

    function paper(x, z, y = 0) {
        const mesh = new THREE.Mesh(paperGeometry, paperMaterial);
        mesh.rotation.set(-Math.PI / 2, 0, random() * Math.PI * 2);
        mesh.position.set(x, y + 0.012 + random() * 0.004, z);
        group.add(mesh);
    }

    // Procedural dirty shoe-print texture.
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 128;

    const ctx = canvas.getContext('2d');

    ctx.fillStyle = 'rgba(43,35,26,0.45)';
    ctx.beginPath();
    ctx.ellipse(32, 37, 20, 29, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(32, 99, 15, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalCompositeOperation = 'destination-out';

    for (let i = 0; i < 1600; i++) {
        ctx.fillStyle = `rgba(0,0,0,${random() * 0.8})`;
        ctx.fillRect(
            random() * 64,
            random() * 128,
            1 + random() * 4,
            1 + random() * 4
        );
    }

    const footprintTexture = new THREE.CanvasTexture(canvas);
    const footprintMaterial = new THREE.MeshBasicMaterial({
        map: footprintTexture,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
    });

    const footprintGeometry = new THREE.PlaneGeometry(0.12, 0.28);

    function footprint(x, z, yaw) {
        const mesh = new THREE.Mesh(
            footprintGeometry,
            footprintMaterial
        );

        mesh.rotation.set(-Math.PI / 2, 0, yaw);
        mesh.position.set(x, 0.015, z);
        group.add(mesh);
    }

    // Scatter papers only on existing ground-level floor surfaces.
    for (const surface of layout.surfaces) {
        if (
            surface.material !== 'floor' ||
            surface.elevation !== 0 ||
            surface.minX === undefined
        ) continue;

        const width = surface.maxX - surface.minX;
        const depth = surface.maxZ - surface.minZ;
        if (width < 1 || depth < 1) continue;

        const count = Math.min(12, Math.floor(width * depth / 45));

        for (let i = 0; i < count; i++) {
            paper(
                surface.minX + 0.4 + random() * (width - 0.8),
                surface.minZ + 0.4 + random() * (depth - 0.8)
            );
        }
    }

    // Intermittent footprint trails along the south corridor.
    for (const start of [-5, -18, -34, -51]) {
        const count = 5 + Math.floor(random() * 9);

        for (let i = 0; i < count; i++) {
            footprint(
                start - i * 0.48,
                5.2 + (i % 2 ? 0.11 : -0.11),
                Math.PI / 2 + (random() - 0.5) * 0.25
            );
        }
    }

    // Single fluorescent fixture near the elevator landing.
    const fixtureMaterial = new THREE.MeshStandardMaterial({
        color: 0xc5c8bf,
        emissive: 0xdce8d0,
        emissiveIntensity: 1.5,
    });

    const fixture = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 0.08, 0.18),
        fixtureMaterial
    );

    fixture.position.set(0, 3.76, 5.8);
    group.add(fixture);

    const light = new THREE.PointLight(0xdce8cf, 12, 11, 2);
    light.position.set(0, 3.55, 5.8);
    group.add(light);

    let elapsed = 0;
    let nextChange = 0;
    let brightness = 1;

    return {
        paper,

        update(delta) {
            elapsed += delta;

            if (elapsed >= nextChange) {
                brightness = random() < 0.24
                    ? random() * 0.08
                    : 0.65 + random() * 0.35;

                nextChange = elapsed + (
                    brightness < 0.1
                        ? 0.04 + random() * 0.24
                        : 0.15 + random() * 2.5
                );
            }

            light.intensity = 12 * brightness;
            fixtureMaterial.emissiveIntensity = 1.5 * brightness;
        }
    };
}
