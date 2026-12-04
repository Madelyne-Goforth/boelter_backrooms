import * as THREE from 'three';
import { materials } from './materials.js';
import { addBaseboard } from '../architecture/geometry.js';

const FLOOR_TILE = 0.3;
const FLOOR_PERIOD = 12;
const CEILING_TILE = 0.6;
const MAX_PANELS = 90;

function canvasTexture(size, draw, repeat = true) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    draw(canvas.getContext('2d'), size);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;

    if (repeat) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
    }

    return texture;
}

function speckle(ctx, size, count, alpha) {
    for (let i = 0; i < count; i++) {
        ctx.fillStyle = Math.random() > 0.5
            ? `rgba(255,255,255,${alpha})`
            : `rgba(60,50,40,${alpha})`;
        ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }
}

function makeFloorMaterial() {
    const texture = canvasTexture(1024, (ctx, size) => {
        const n = FLOOR_PERIOD;
        const t = size / n;

        const fill = (x0, z0, x1, z1, color) => {
            ctx.fillStyle = color;
            ctx.fillRect(x0 * t, z0 * t, (x1 - x0) * t, (z1 - z0) * t);
        };

        fill(0, 0, n, n, '#e6e1d2');
        fill(1, 1, n - 1, n - 1, '#8f9390');
        fill(2, 2, n - 2, n - 2, '#e6e1d2');
        fill(3, 3, n - 3, n - 3, '#c9a496');
        fill(5, 5, n - 5, n - 5, '#8f9390');

        speckle(ctx, size, 9000, 0.12);

        ctx.strokeStyle = 'rgba(70,60,50,0.28)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i <= n; i++) {
            ctx.beginPath();
            ctx.moveTo(i * t, 0);
            ctx.lineTo(i * t, size);
            ctx.moveTo(0, i * t);
            ctx.lineTo(size, i * t);
            ctx.stroke();
        }
    });

    return new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.22,
        metalness: 0.05
    });
}

function makeCeilingMaterial() {
    const texture = canvasTexture(256, (ctx, size) => {
        ctx.fillStyle = '#f1f1ee';
        ctx.fillRect(0, 0, size, size);
        speckle(ctx, size, 1800, 0.10);

        ctx.strokeStyle = 'rgba(110,110,105,0.55)';
        ctx.lineWidth = 5;
        ctx.strokeRect(0, 0, size, size);
    });

    return new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.95
    });
}

function setWorldUV(mesh, tile) {
    mesh.updateMatrix();

    const position = mesh.geometry.attributes.position;
    const uv = new THREE.BufferAttribute(
        new Float32Array(position.count * 2),
        2
    );
    const p = new THREE.Vector3();

    for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrix);
        uv.setXY(i, p.x / tile, p.z / tile);
    }

    mesh.geometry.setAttribute('uv', uv);
}

function restyleSurfaces(builder) {
    const floorMaterial = makeFloorMaterial();
    const ceilingMaterial = makeCeilingMaterial();

    builder.group.children.forEach((mesh) => {
        if (!mesh.isMesh) return;

        if (mesh.material === materials.floor) {
            setWorldUV(mesh, FLOOR_TILE * FLOOR_PERIOD);
            mesh.material = floorMaterial;
        } else if (mesh.material === materials.ceiling) {
            setWorldUV(mesh, CEILING_TILE);
            mesh.material = ceilingMaterial;
        }
    });
}

function addCeilingPanels(builder) {
    const layout = builder.layout;
    const thickness = layout.defaults?.surfaceThickness ?? 0.1;

    const housing = new THREE.MeshStandardMaterial({ color: 0xd8d8d4, roughness: 0.6 });
    const glow = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfff4dc,
        emissiveIntensity: 1.5,
        roughness: 0.4
    });

    const frameGeometry = new THREE.BoxGeometry(1.3, 0.04, 0.7);
    const lampGeometry = new THREE.BoxGeometry(1.15, 0.02, 0.55);

    let count = 0;

    for (const s of layout.surfaces ?? []) {
        if (s.material !== 'ceiling' || s.minX === undefined) continue;

        const width = s.maxX - s.minX;
        const depth = s.maxZ - s.minZ;
        if (width < 1.8 || depth < 1.8) continue;

        const alongX = width >= depth;
        const length = alongX ? width : depth;
        const spacing = 5;
        const n = Math.max(1, Math.floor(length / spacing));
        const y = (s.elevation ?? 0) - (s.thickness ?? thickness) - 0.03;

        for (let i = 0; i < n; i++) {
            if (count >= MAX_PANELS) return;

            const along = -length / 2 + (length * (i + 0.5)) / n;
            const x = alongX ? (s.minX + s.maxX) / 2 + along : (s.minX + s.maxX) / 2;
            const z = alongX ? (s.minZ + s.maxZ) / 2 : (s.minZ + s.maxZ) / 2 + along;

            const frame = new THREE.Mesh(frameGeometry, housing);
            const lamp = new THREE.Mesh(lampGeometry, glow);

            frame.position.set(x, y, z);
            lamp.position.set(x, y - 0.02, z);

            if (!alongX) {
                frame.rotation.y = Math.PI / 2;
                lamp.rotation.y = Math.PI / 2;
            }

            builder.group.add(frame, lamp);
            count++;
        }
    }
}

function addBaseboards(builder) {
    const layout = builder.layout;
    const baseboard = new THREE.MeshStandardMaterial({ color: 0x4b4f55, roughness: 0.7 });

    for (const wall of layout.walls ?? []) {
        if (wall.material !== 'wall') continue;

        const height = wall.height ?? layout.defaults?.wallHeight ?? 3;
        if (height < 2) continue;

        const thickness = (wall.thickness ?? layout.defaults?.wallThickness ?? 0.2) + 0.04;
        const [x1, z1] = wall.start;
        const [x2, z2] = wall.end;
        const length = Math.hypot(x2 - x1, z2 - z1);
        if (length < 0.5) continue;

        const ux = (x2 - x1) / length;
        const uz = (z2 - z1) / length;
        const at = (d) => [x1 + ux * d, z1 + uz * d];

        const openings = [...(wall.openings ?? [])].sort((a, b) => a.offset - b.offset);
        let cursor = 0;

        const segment = (from, to) => {
            if (to - from < 0.1) return;
            addBaseboard(builder.group, at(from), at(to), {
                material: baseboard,
                height: 0.14,
                thickness,
                elevation: wall.elevation ?? 0
            });
        };

        for (const o of openings) {
            segment(cursor, o.offset);
            cursor = o.offset + o.width;
        }

        segment(cursor, length);
    }
}

export function applyFloor5Style(builder) {
    restyleSurfaces(builder);
    addCeilingPanels(builder);
    addBaseboards(builder);
}