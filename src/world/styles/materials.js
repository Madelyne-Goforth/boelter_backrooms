import * as THREE from 'three';

function createBrickTextures() {
    const width = 1024;
    const height = 512;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = width;
    bumpCanvas.height = height;

    const ctx = canvas.getContext('2d');
    const bump = bumpCanvas.getContext('2d');

    let seed = 42;

    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }

    const brickWidth = 256;
    const brickHeight = 128;
    const mortar = 10;

    const colors = [
        '#69483b',
        '#76503e',
        '#604136',
        '#805642',
        '#583d33',
        '#705044',
        '#795849',
        '#65483e',
    ];

    // Dirty mortar
    ctx.fillStyle = '#625c50';
    ctx.fillRect(0, 0, width, height);

    // Recessed mortar in bump map
    bump.fillStyle = '#454545';
    bump.fillRect(0, 0, width, height);

    // Staggered brick rows
    for (let row = 0; row < 4; row++) {
        const offset = row % 2 ? brickWidth / 2 : 0;

        for (let col = -1; col < 4; col++) {
            const x = col * brickWidth + offset;
            const y = row * brickHeight;

            ctx.fillStyle = colors[Math.floor(random() * colors.length)];

            ctx.fillRect(x + mortar / 2, y + mortar / 2, brickWidth - mortar, brickHeight - mortar);

            // Raised brick surface
            bump.fillStyle = '#b0b0b0';

            bump.fillRect(
                x + mortar / 2,
                y + mortar / 2,
                brickWidth - mortar,
                brickHeight - mortar
            );

            // Worn brick edges
            ctx.fillStyle = 'rgba(190, 165, 140, 0.10)';

            ctx.fillRect(x + mortar / 2, y + mortar / 2, brickWidth - mortar, 3);

            ctx.fillStyle = 'rgba(20, 17, 13, 0.18)';

            ctx.fillRect(x + mortar / 2, y + brickHeight - mortar / 2 - 4, brickWidth - mortar, 4);
        }
    }

    // Fine surface grain
    for (let i = 0; i < 45000; i++) {
        const x = random() * width;
        const y = random() * height;
        const w = 1 + random() * 4;
        const h = 1 + random() * 3;
        const light = random() > 0.5;

        ctx.fillStyle = light ? 'rgba(220, 205, 180, 0.045)' : 'rgba(15, 12, 10, 0.055)';

        ctx.fillRect(x, y, w, h);

        bump.fillStyle = light ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)';

        bump.fillRect(x, y, w, h);
    }

    // Accumulated grime
    for (let i = 0; i < 220; i++) {
        const x = random() * width;
        const y = random() * height;
        const radius = 10 + random() * 65;

        // Wrap stains across texture boundaries
        for (const ox of [-width, 0, width]) {
            for (const oy of [-height, 0, height]) {
                const px = x + ox;
                const py = y + oy;

                const stain = ctx.createRadialGradient(px, py, 0, px, py, radius);

                stain.addColorStop(0, 'rgba(24, 23, 16, 0.16)');

                stain.addColorStop(1, 'rgba(24, 23, 16, 0)');

                ctx.fillStyle = stain;

                ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);
            }
        }
    }

    // Subtle water streaks
    for (let i = 0; i < 45; i++) {
        const x = random() * width;
        const y = random() * height;
        const w = 2 + random() * 10;
        const h = 20 + random() * 100;

        const opacity = random() * 0.1;

        for (const oy of [-height, 0, height]) {
            const py = y + oy;

            const streak = ctx.createLinearGradient(x, py, x, py + h);

            streak.addColorStop(0, `rgba(25, 24, 18, ${opacity})`);

            streak.addColorStop(1, 'rgba(25, 24, 18, 0)');

            ctx.fillStyle = streak;
            ctx.fillRect(x, py, w, h);
        }
    }

    function makeTexture(source, isColor = false) {
        const texture = new THREE.CanvasTexture(source);

        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;

        if (isColor) {
            texture.colorSpace = THREE.SRGBColorSpace;
        }

        return texture;
    }

    return {
        map: makeTexture(canvas, true),
        bumpMap: makeTexture(bumpCanvas),
    };
}

const brickTextures = createBrickTextures();

function createVinylTile() {
    // Eight-by-eight atlas of individually worn half-meter tiles.
    const canvas = document.createElement('canvas');
    const tileSize = 128;
    const count = 8;
    const size = tileSize * count;
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    let seed = 17;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

    for (let row = 0; row < count; row++) {
        for (let col = 0; col < count; col++) {
            const x = col * tileSize;
            const y = row * tileSize;
            ctx.save();
            ctx.beginPath();
            ctx.rect(x, y, tileSize, tileSize);
            ctx.clip();
            ctx.fillStyle = '#e2ded3';
            ctx.fillRect(x, y, tileSize, tileSize);
            ctx.fillStyle = `rgba(95, 83, 65, ${random() * 0.035})`;
            ctx.fillRect(x, y, tileSize, tileSize);
            for (let i = 0; i < 2250; i++) {
                ctx.fillStyle = i % 2 ? 'rgba(120,115,105,0.25)' : 'rgba(255,255,255,0.4)';
                ctx.fillRect(
                    x + random() * tileSize,
                    y + random() * tileSize,
                    0.5 + random(),
                    0.5 + random() * 0.5
                );
            }
            if (random() < 0.45) {
                const px = x + random() * tileSize;
                const py = y + random() * tileSize;
                const radius = 8 + random() * 38;
                const stain = ctx.createRadialGradient(px, py, 0, px, py, radius);
                stain.addColorStop(0, 'rgba(80,69,51,0.13)');
                stain.addColorStop(1, 'rgba(80,69,51,0)');
                ctx.fillStyle = stain;
                ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);
            }
            ctx.strokeStyle = 'rgba(100,94,83,0.35)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 0.5, y + 0.5, tileSize - 1, tileSize - 1);
            ctx.restore();
        }
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    const material = new THREE.MeshStandardMaterial({ map, roughness: 0.72 });
    material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
            '#include <uv_vertex>',
            '#include <uv_vertex>\n vMapUv = (modelMatrix * vec4(position, 1.0)).xz / 4.0;'
        );
    };
    return material;
}

export const materials = {
    vinylTile: createVinylTile(),
    // Interior walls
    wall: new THREE.MeshStandardMaterial({
        color: 0xf1eee2,
        roughness: 0.9,
    }),

    // Aged exterior brick
    brick: new THREE.MeshStandardMaterial({
        map: brickTextures.map,
        bumpMap: brickTextures.bumpMap,
        bumpScale: 0.018,
        color: 0xe0d9cf,
        roughness: 1.0,
        metalness: 0,

        userData: {
            tileWidth: 1.0,
            tileHeight: 0.3,
        },
    }),

    // Floor
    floor: new THREE.MeshStandardMaterial({
        color: 0x9d978c,
        roughness: 0.3,
        metalness: 0.1,
    }),

    // Ceiling
    ceiling: new THREE.MeshStandardMaterial({
        color: 0xf4f4f2,
    }),

    // Door
    door: new THREE.MeshStandardMaterial({
        color: 0xc98a4b,
        roughness: 0.6,
    }),

    // Baseboard
    baseboard: new THREE.MeshStandardMaterial({
        color: 0x3b2a22,
        roughness: 0.8,
    }),

    // Concrete
    concrete: new THREE.MeshStandardMaterial({
        color: 0x92928c,
        roughness: 0.95,
        metalness: 0,
    }),

    // Metal
    metal: new THREE.MeshStandardMaterial({
        color: 0x62676b,
        roughness: 0.4,
        metalness: 0.65,
    }),

    // Glass
    glass: new THREE.MeshStandardMaterial({
        color: 0xc4dce5,
        transparent: true,
        opacity: 0.18,
        roughness: 0.12,
        depthWrite: false,
        side: THREE.DoubleSide,
    }),

    // Soil
    soil: new THREE.MeshStandardMaterial({
        color: 0x493729,
        roughness: 1,
    }),

    // Outdoor floor
    outdoorFloor: new THREE.MeshStandardMaterial({
        color: 0xa6a39b,
        roughness: 0.9,
    }),

    // Aluminum
    aluminum: new THREE.MeshStandardMaterial({
        color: 0xb5b9bd,
        metalness: 0.8,
        roughness: 0.3,
    }),

    doorPavilion: new THREE.MeshStandardMaterial({
        color: 0x695044,
        roughness: 0.8,
        metalness: 0.05,
    }),

    elevatorSteel: new THREE.MeshStandardMaterial({
        color: 0xb2b5b7,
        metalness: 0.8,
        roughness: 0.38,
    }),

    elevatorFrame: new THREE.MeshStandardMaterial({
        color: 0x777c80,
        metalness: 0.7,
        roughness: 0.42,
    }),

    elevatorTrack: new THREE.MeshStandardMaterial({
        color: 0x303438,
        metalness: 0.5,
        roughness: 0.65,
    }),
};
