import * as THREE from 'three';
import { materials } from '../styles/materials.js';

const glassMaterial = materials.glass;
const frameMaterial = materials.aluminum;

function addRoomSign(root, pivot, door, width, height) {
    if (!['seas', 'makerspace'].includes(door.variant)) return;
    const seas = door.variant === 'seas';
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = seas ? 320 : 768;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = seas ? '#203b53' : '#f2f1ec';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (seas) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 130px Arial';
        ctx.fillText('SEAS', 512, 105);
        ctx.font = 'bold 65px Arial';
        ctx.fillText('COMPUTER LAB', 512, 240);
    } else {
        ctx.strokeStyle = '#2774AE';
        ctx.lineWidth = 22;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        [
            [512, 85],
            [680, 180],
            [680, 370],
            [512, 465],
            [344, 370],
            [344, 180],
        ].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(344, 180);
        ctx.lineTo(512, 275);
        ctx.lineTo(680, 180);
        ctx.moveTo(512, 275);
        ctx.lineTo(512, 465);
        ctx.stroke();
        ctx.fillStyle = '#2774AE';
        ctx.font = 'bold 100px Arial';
        ctx.fillText('MAKERSPACE', 512, 570);
        ctx.fillStyle = '#454545';
        ctx.font = '48px Arial';
        ctx.fillText('UCLA ENGINEERING', 512, 680);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.85 });
    const edge = new THREE.MeshStandardMaterial({ color: 0x24303a });
    for (const side of [-1, 1]) {
        if (seas) {
            const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.14), edge);
            bracket.position.set(width + 0.25, 2.65, side * 0.13);
            root.add(bracket);
            const sign = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.27, 0.045), [
                edge,
                edge,
                edge,
                edge,
                face,
                face,
            ]);
            sign.rotation.y = Math.PI / 2;
            sign.position.set(width + 0.25, 2.65, side * 0.55);
            root.add(sign);
        } else {
            const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.42), face);
            sign.position.set(width / 2, height * 0.73, side * 0.032);
            sign.rotation.y = side === 1 ? 0 : Math.PI;
            pivot.add(sign);
        }
    }
}

export function addDoor(group, colliders, door) {
    const { start, end, height = 2.2, elevation = 0, type = 'closed' } = door;

    const panelMaterial = materials[door.material] ?? materials.door;

    if (!Array.isArray(start) || !Array.isArray(end) || start.length !== 2 || end.length !== 2) {
        console.warn('Skipping invalid door:', door);
        return null;
    }

    const dx = end[0] - start[0];
    const dz = end[1] - start[1];
    const width = Math.hypot(dx, dz);

    if (width < 1e-8) return null;

    const root = new THREE.Group();
    root.position.set(start[0], elevation, start[1]);
    root.rotation.y = -Math.atan2(dz, dx);

    const pivot = new THREE.Group();
    root.add(pivot);

    const glass = type === 'glass' || type === 'glassSwing';
    const glassMaterial = new THREE.MeshStandardMaterial({
        color: 0xc4dce5,
        transparent: true,
        opacity: 0.18,
        roughness: 0.12,
        metalness: 0.1,
        depthWrite: false,
        side: THREE.DoubleSide,
    });

    function box(parent, w, h, d, x, y, material) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);

        mesh.position.set(x, y, 0);
        parent.add(mesh);
        return mesh;
    }

    // Main door panel
    const secondPivot = new THREE.Group();

    if (glass) {
        const leafWidth = width / 2;
        const f = 0.045;

        secondPivot.position.x = width;
        root.add(secondPivot);

        function buildGlassLeaf(parent, direction) {
            const center = (direction * leafWidth) / 2;

            // Glass panel
            box(
                parent,
                leafWidth - 2 * f,
                height - 2 * f,
                0.025,
                center,
                height / 2,
                glassMaterial
            );

            // Vertical aluminum frame
            for (const x of [0, direction * leafWidth]) {
                box(parent, f, height, 0.07, x, height / 2, frameMaterial);
            }

            // Horizontal aluminum frame
            for (const y of [f / 2, height - f / 2]) {
                box(parent, leafWidth, f, 0.07, center, y, frameMaterial);
            }

            // Push bar
            const bar = box(
                parent,
                leafWidth - 0.16,
                0.065,
                0.06,
                center,
                height * 0.45,
                frameMaterial
            );

            bar.position.z = 0.09;
        }

        buildGlassLeaf(pivot, 1);
        buildGlassLeaf(secondPivot, -1);
    } else if (door.variant === 'stairwell') {
        const white = new THREE.MeshStandardMaterial({
            color: 0xd8d7cf,
            roughness: 0.72,
            metalness: 0.15
        });

        const steel = new THREE.MeshStandardMaterial({
            color: 0x999da0,
            metalness: 0.65,
            roughness: 0.4
        });

        const leafWidth = width / 2;
        const gap = 0.025;

        for (let i = 0; i < 2; i++) {
            const center = leafWidth * (i + 0.5);

            box(
                pivot,
                leafWidth - gap,
                height - 0.025,
                0.09,
                center,
                height / 2,
                white
            );

            for (const side of [-1, 1]) {
                const bar = box(
                    pivot,
                    leafWidth * 0.78,
                    0.065,
                    0.075,
                    center,
                    height * 0.45,
                    steel
                );

                bar.position.z = side * 0.085;
            }
        }
    } else {
        box(pivot, width, height, 0.05, width / 2, height / 2, panelMaterial);
    }

    // Door frame
    const f = 0.06;

    box(root, f, height, 0.12, 0, height / 2, frameMaterial);

    box(root, f, height, 0.12, width, height / 2, frameMaterial);

    box(root, width, f, 0.12, width / 2, height, frameMaterial);

    // Handle
    if (!glass && door.variant !== 'stairwell') {
        box(pivot, 0.12, 0.04, 0.15, width - 0.15, height * 0.45, frameMaterial);
    }

    addRoomSign(root, pivot, door, width, height);
    group.add(root);

    const collider = {
        type: 'wall',
        start: [...start],
        end: [...end],
        thickness: 0.05,
        solid: true,
        box: new THREE.Box3(
            new THREE.Vector3(
                Math.min(start[0], end[0]) - 0.04,
                elevation,
                Math.min(start[1], end[1]) - 0.04
            ),
            new THREE.Vector3(
                Math.max(start[0], end[0]) + 0.04,
                elevation + height,
                Math.max(start[1], end[1]) + 0.04
            )
        ),
    };

    colliders.push(collider);

    let open = false;

    // Automatically equip major room entrances with readers.
    const readerVariants = ['room', 'seas', 'makerspace', 'pavilion'];

    const restricted =
        door.cardReader !== false &&
        (door.cardReader === true || (!glass && readerVariants.includes(door.variant)));

    const accessGroup = door.accessGroup ?? (door.variant === 'room' ? 'student' : door.variant);

    // Only open rooms with implemented interiors.
    const roomReady = door.roomReady ?? accessGroup === 'seas';

    function canEnter() {
        return roomReady && (accessController?.hasAccess(accessGroup) ?? false);
    }

    let accessController = null;
    let readerLight = null;
    let readerTimer = 0;

    function flashReader(accepted) {
        if (!readerLight) return;

        const color = accepted ? 0x22ff66 : 0xff2222;

        readerLight.material.color.setHex(color);
        readerLight.material.emissive.setHex(color);
        readerLight.material.emissiveIntensity = 2;
        readerTimer = 1.2;
    }

    if (restricted) {
        // Reader on either side of the doorway.
        const readers = [];

        for (const side of [-1, 1]) {
            const reader = new THREE.Group();

            reader.position.set(width + 0.18, 1.15, side * 0.13);

            reader.rotation.y = side === 1 ? 0 : Math.PI;

            const housing = new THREE.Mesh(
                new THREE.BoxGeometry(0.085, 0.15, 0.035),
                new THREE.MeshStandardMaterial({
                    color: 0x090909,
                    roughness: 0.65,
                })
            );

            reader.add(housing);

            const light = new THREE.Mesh(
                new THREE.BoxGeometry(0.012, 0.012, 0.005),
                new THREE.MeshStandardMaterial({
                    color: 0x444444,
                    emissive: 0x000000,
                })
            );

            light.position.set(0.026, 0.052, 0.02);
            reader.add(light);
            readers.push(light);

            reader.traverse((obj) => {
                if (!obj.isMesh) return;

                obj.userData = {
                    interactable: true,
                    id: door.id + '_reader_' + side,
                    kind: 'cardReader',
                    label: 'Scan BruinCard',
                    onInteract: () => {
                        const accepted =
                            roomReady && (accessController?.scan(accessGroup) ?? false);

                        for (const led of readers) {
                            readerLight = led;
                            flashReader(accepted);
                        }

                        if (accepted) open = true;
                    },
                };
            });

            root.add(reader);
        }

        root.userData.readerLights = readers;

        pivot.traverse((obj) => {
            if (!obj.isMesh) return;

            obj.userData = {
                interactable: true,
                id: door.id,
                kind: 'restrictedDoor',
                label: 'Check door',
                onInteract: () => {
                    if (open) return;

                    accessController?.dialogue.show(
                        ['Use the BruinCard reader.'],
                        'DOOR',
                        'SYSTEM'
                    );
                },
            };
        });
    }

    if (glass && !restricted) {
        for (const leaf of [pivot, secondPivot]) {
            leaf.traverse((obj) => {
                if (!obj.isMesh) return;

                obj.userData.interactable = true;
                obj.userData.id = door.id;
                obj.userData.kind = 'glassDoor';
                obj.userData.label = 'Open door';

                obj.userData.onInteract = () => {
                    open = !open;

                    for (const leaf of [pivot, secondPivot]) {
                        leaf.traverse((mesh) => {
                            if (mesh.isMesh) {
                                mesh.userData.label = open ? 'Close door' : 'Open door';
                            }
                        });
                    }
                };
            });
        }
    }

    return {
        id: door.id,
        root,
        pivot,
        collider,

        accessGroup: restricted ? accessGroup : null,

        setAccessController(controller) {
            accessController = controller;
        },

        toggle() {
            if (glass && !restricted) open = !open;
        },

        openFromStairwell() {
            open = true;
            this.update(1);
        },

        update(delta) {
            if (readerTimer > 0) {
                readerTimer -= delta;

                if (readerTimer <= 0) {
                    for (const led of root.userData.readerLights ?? []) {
                        led.material.emissiveIntensity = 0.5;
                    }
                }
            }

            if (restricted) {
                for (const led of root.userData.readerLights ?? []) {
                    if (readerTimer > 0) {
                        led.material.emissiveIntensity =
                            Math.floor(readerTimer * 8) % 2 ? 2.5 : 0.1;
                    } else {
                        led.material.color.setHex(0x444444);
                        led.material.emissive.setHex(0x000000);
                        led.material.emissiveIntensity = 0;
                    }
                }
            }

            const target = open ? Math.PI / 2 : 0;

            pivot.rotation.y = THREE.MathUtils.lerp(
                pivot.rotation.y,
                target,
                Math.min(1, delta * 8)
            );

            if (glass) {
                secondPivot.rotation.y = -pivot.rotation.y;
            }

            collider.solid = Math.abs(pivot.rotation.y) < 1.4;
        },
    };
}
