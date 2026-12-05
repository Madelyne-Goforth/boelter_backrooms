import * as THREE from 'three';

let materials;

function getMaterials() {
    if (materials) return materials;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 320;

    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#d6d2c6';
    ctx.fillRect(0, 0, 512, 320);

    ctx.fillStyle = '#9e2935';
    ctx.fillRect(0, 0, 512, 70);
    ctx.fillRect(0, 270, 512, 50);

    ctx.fillStyle = '#e6dfd2';
    ctx.font = 'bold 26px Arial';
    ctx.fillText('OFFICE SUPPLY', 24, 45);

    ctx.fillStyle = '#494741';
    ctx.font = 'bold 44px Arial';
    ctx.fillText('copy & print', 24, 145);

    ctx.font = '23px Arial';
    ctx.fillText('MULTIPURPOSE PAPER', 24, 180);
    ctx.fillText('8.5 x 11  |  20 lb', 24, 216);
    ctx.fillText('5000 sheets', 24, 248);

    ctx.fillStyle = '#77736a';
    ctx.beginPath();
    ctx.roundRect(205, 83, 102, 25, 12);
    ctx.fill();

    // Faded printing and accumulated dirt.
    for (let i = 0; i < 12000; i++) {
        ctx.fillStyle = `rgba(55,45,32,${Math.random() * 0.09})`;
        ctx.fillRect(
            Math.random() * 512,
            Math.random() * 320,
            1 + Math.random() * 5,
            1 + Math.random() * 4
        );
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    materials = {
        printed: new THREE.MeshStandardMaterial({
            map: texture,
            roughness: 0.98,
        }),
        cardboard: new THREE.MeshStandardMaterial({
            color: 0xbab3a2,
            roughness: 1,
        }),
        lid: new THREE.MeshStandardMaterial({
            color: 0x952a35,
            roughness: 0.95,
        }),
    };

    return materials;
}

export function createPaperBox() {
    const mat = getMaterials();
    const root = new THREE.Group();

    const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.27, 0.32),
        [
            mat.printed,
            mat.printed,
            mat.cardboard,
            mat.cardboard,
            mat.printed,
            mat.printed,
        ]
    );

    body.position.y = 0.135;
    root.add(body);

    const lid = new THREE.Mesh(
        new THREE.BoxGeometry(0.468, 0.065, 0.338),
        mat.lid
    );

    lid.position.y = 0.265;
    root.add(lid);

    root.name = 'copy_paper_carton';

    return root;
}
