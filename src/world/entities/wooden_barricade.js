import * as THREE from 'three';

let woodMaterial;

function getWoodMaterial() {
    if (woodMaterial) return woodMaterial;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;

    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#73563b';
    ctx.fillRect(0, 0, 512, 128);

    for (let i = 0; i < 400; i++) {
        const y = Math.random() * 128;

        ctx.strokeStyle = Math.random() > 0.5
            ? 'rgba(39,24,12,0.28)'
            : 'rgba(185,148,100,0.22)';

        ctx.lineWidth = 0.5 + Math.random() * 2;

        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(
            170, y + Math.random() * 9,
            340, y - Math.random() * 9,
            512, y
        );
        ctx.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    woodMaterial = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 1
    });

    return woodMaterial;
}

export function addWoodenBarricade(root, width = 2) {
    const group = new THREE.Group();
    group.name = 'wooden_barricade';
    group.position.set(width / 2, 0, 0.22);
    root.add(group);

    const planks = [];

    const nailMaterial = new THREE.MeshStandardMaterial({
        color: 0x353535,
        metalness: 0.65,
        roughness: 0.8
    });

    const specs = [
        { y: 0.48, angle: 0.08 },
        { y: 1.15, angle: -0.12 },
        { y: 1.82, angle: 0.04 },
        { y: 1.12, angle: 0.72 },
        { y: 1.08, angle: -0.65 }
    ];

    for (let i = 0; i < specs.length; i++) {
        const spec = specs[i];

        const plank = new THREE.Mesh(
            new THREE.BoxGeometry(
                width + 0.25,
                0.19,
                0.075
            ),
            getWoodMaterial()
        );

        plank.position.set(
            0,
            spec.y,
            i >= 3 ? 0.09 : 0
        );

        plank.rotation.z = spec.angle;
        group.add(plank);

        for (const side of [-1, 1]) {
            for (const offset of [-0.045, 0.045]) {
                const nail = new THREE.Mesh(
                    new THREE.SphereGeometry(0.012, 6, 4),
                    nailMaterial
                );

                nail.position.set(
                    side * (width / 2 - 0.08),
                    offset,
                    0.043
                );

                plank.add(nail);
            }
        }

        let hits = 0;

        plank.userData.onAxeHit = () => {
            hits++;

            if (hits === 1) {
                plank.rotation.z += 0.045;
                plank.position.z += 0.035;
                return;
            }

            plank.visible = false;
            plank.removeFromParent();
        };

        planks.push(plank);
    }

    return {
        group,

        get cleared() {
            return planks.every(plank => !plank.parent);
        }
    };
}
