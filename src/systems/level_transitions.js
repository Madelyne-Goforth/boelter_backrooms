import { addWoodenBarricade } from '../world/entities/wooden_barricade.js';
import * as THREE from 'three';

// Fictional, self-contained stairwell scene. No dependence on building coordinates.
export class LevelTransitions {
    constructor(options) {
        Object.assign(this, options);
        this.group = new THREE.Group();
        this.group.visible = false;
        this.scene.add(this.group);
        this.colliders = [];
        this.landings = [];
        this.entrances = new Map();
        this.barricades = new Map();
        this.network = 'se';
        this.build();
        this.floorManager.register('stairs', {
            group: this.group,
            activate: () => {
                this.group.visible = true;
                this.elevatorTravel.disable();
                this.elevator.group.visible = false;
                this.player.setColliders(this.colliders);
                this.ambientLight.intensity = 0.65;
            },
            update: () => this.updateGround(),
            deactivate: () => {
                this.group.visible = false;
            },
        });
        for (const [id, level] of [
            [2, this.floor2],
            [4, this.floor4],
            [5, this.floor5],
        ]) {
            const doors = level.builder?.doors ?? level.doors ?? [];
            for (const door of doors) {
                if (!String(door.accessGroup).startsWith('stair')) continue;
                const root = door.root;
                if (!root) continue;
                const network = door.id.split('_')[0];
                this.entrances.set(`${id}:${network}`, root);
                this.addSign(
                    root, network, id,
                    Math.hypot(
                        door.collider.end[0] - door.collider.start[0],
                        door.collider.end[1] - door.collider.start[1]
                    ) / 2
                );

                const barricade = id === 4
                    ? addWoodenBarricade(
                        root,
                        Math.hypot(
                            door.collider.end[0] - door.collider.start[0],
                            door.collider.end[1] - door.collider.start[1]
                        )
                    )
                    : null;


                if (barricade) {
                    this.barricades.set(network, barricade);
                }

                root.traverse((object) => {
                    const data = object.userData;
                    if (data.kind !== 'cardReader') return;
                    data.onInteract = () => {
                        if (barricade && !barricade.cleared) {
                            this.dialogue.show(
                                ['Someone boarded up the stairwell.',
                                 'I need to break the boards first.'],
                                'DOOR', 'INSPECT'
                            );
                            return;
                        }

                        if (this.authorized(id)) this.enter(id, root, door.id.split('_')[0]);
                    };
                });
            }
        }

        // Integrated roof stairwell entrance.
        const roofPosition = this.roof.integratedStairPosition;

        if (roofPosition) {
            const roofDoor = this.door(
                this.roof.group,
                roofPosition.x,
                roofPosition.y,
                roofPosition.z,
                'Enter stairwell',
                () => {
                    if (this.stairwellAllowed(9)) {
                        this.enter(9, null, 'se');
                    } else {
                        this.dialogue.show(
                            ['Stairwell access denied.'],
                            'DOOR', 'SYSTEM'
                        );
                    }
                }
            );

            roofDoor.rotation.y = -Math.PI / 2;

            // Enclose the roof stairwell entrance.
            const roofWall = this.roof.entrywayMaterial;

            const frame = new THREE.MeshStandardMaterial({
                color: 0xc5c5bc,
                roughness: 0.7
            });

            // Side walls and overhead infill.
            this.box(roofDoor,-1.35,1.65,0,0.7,3.3,0.24,roofWall);
            this.box(roofDoor, 1.35,1.65,0,0.7,3.3,0.24,roofWall);
            this.box(roofDoor,0,2.72,0,2.0,1.16,0.24,roofWall);

            // Door jambs and header.
            this.box(roofDoor,-1.01,1.08,0,0.08,2.16,0.28,frame);
            this.box(roofDoor, 1.01,1.08,0,0.08,2.16,0.28,frame);
            this.box(roofDoor,0,2.13,0,2.1,0.08,0.28,frame);


            this.roofStairDoor = roofDoor;
            this.addSign(roofDoor, 'se', 9, 0);
        }

        const point = this.warped.metadata.exit;
        const pos = Array.isArray(point) ? point : point?.position;
        if (pos) {
            const door = this.door(
                this.warped.group,
                pos[0],
                pos[1],
                pos[2],
                'STAIRWELL EXIT',
                () => {
                    if (
                        this.floorManager.activeId !== '5_warped' ||
                        !this.progression.mazeEntered
                    ) return;

                    this.progression.mazeCompleted = true;
                    this.enter('5_warped', null, this.network);
                }
            );
            door.rotation.y = Math.PI;
            this.addExitSign(door);

        }
    }

    addExitSign(parent) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 160;

        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#073b25';
        ctx.fillRect(0, 0, 512, 160);

        ctx.strokeStyle = '#9dffc1';
        ctx.lineWidth = 8;
        ctx.strokeRect(8, 8, 496, 144);

        ctx.fillStyle = '#aaffbf';
        ctx.font = 'bold 112px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('EXIT', 256, 84);

        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;

        const sign = new THREE.Mesh(
            new THREE.BoxGeometry(0.72, 0.225, 0.065),
            new THREE.MeshBasicMaterial({ map: texture })
        );

        sign.position.set(0, 2.42, 0.10);
        sign.rotation.y = Math.PI;
        parent.add(sign);

        const glow = new THREE.PointLight(
            0x55ff99, 2.5, 2.8, 2
        );

        glow.position.set(0, 2.35, 0.35);
        parent.add(glow);
    }

    stairwellAllowed(id) {
        if (this.progression.mazeCompleted) {
            return [2, 4, 5, 9].includes(id);
        }

        if (this.progression.isCompleted('stairwell_4_access')) {
            return [4, 5].includes(id);
        }

        return false;
    }

    authorized(id) {
        if (this.stairwellAllowed(id)) return true;

        this.dialogue.show(
            ['Stairwell access denied.'],
            'DOOR', 'SYSTEM'
        );

        return false;
    }

    addSign(root, network, floor, center = 0.45) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#e7dfca';
        ctx.fillRect(0, 0, 512, 256);
        ctx.strokeStyle = '#243b59';
        ctx.lineWidth = 10;
        ctx.strokeRect(10, 10, 492, 236);
        ctx.fillStyle = '#243b59';
        ctx.textAlign = 'center';
        ctx.font = 'bold 58px Arial';
        ctx.fillText('STAIRWELL ' + network.toUpperCase(), 256, 88);
        ctx.font = 'bold 42px Arial';
        ctx.fillText('FLOOR ' + floor, 256, 153);
        ctx.font = '30px Arial';
        ctx.fillText(network === 'se' ? 'FLOORS 2–ROOF' : 'FLOORS 2–8', 256, 210);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        for (const side of [-1, 1]) {
            const sign = new THREE.Mesh(
                new THREE.PlaneGeometry(0.76, 0.38),
                new THREE.MeshBasicMaterial({ map: texture })
            );
            sign.position.set(center, 2.45, side * 0.16);
            sign.rotation.y = side === 1 ? 0 : Math.PI;
            root.add(sign);
        }
    }
    box(parent, x, y, z, w, h, d, material, solid = false) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
        mesh.position.set(x, y, z);
        parent.add(mesh);
        if (solid) this.colliders.push({ solid: true, box: new THREE.Box3().setFromObject(mesh) });
        return mesh;
    }
    door(parent, x, y, z, label, callback) {
        const group = new THREE.Group();
        parent.add(group);
        group.position.set(x, y, z);
        const white = new THREE.MeshStandardMaterial({ color: 0xd8d7cf });
        const steel = new THREE.MeshStandardMaterial({
            color: 0x999da0,
            metalness: 0.65,
            roughness: 0.4,
        });
        for (const side of [-1, 1]) {
            this.box(group, side * 0.49, 1.05, 0, 0.97, 2.1, 0.09, white);
            this.box(group, side * 0.49, 1.05, 0.075, 0.85, 0.075, 0.08, steel);
        }
        group.traverse((o) => {
            if (o.isMesh)
                o.userData = {
                    interactable: true,
                    kind: 'levelTransition',
                    label,
                    onInteract: callback,
                };
        });
        return group;
    }
    build() {
        const wall = new THREE.MeshStandardMaterial({ color: 0xd2d0c5, roughness: 0.9 });
        const makeTerrazzo = (base, palette) => {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 512;
            const ctx = canvas.getContext('2d');

            ctx.fillStyle = base;
            ctx.fillRect(0, 0, 512, 512);

            let seed = 1847;
            const random = () => {
                seed = (seed * 16807) % 2147483647;
                return seed / 2147483647;
            };

            for (let i = 0; i < 28000; i++) {
                ctx.fillStyle = palette[
                    Math.floor(random() * palette.length)
                ];
                const x = random() * 512;
                const y = random() * 512;
                const size = 0.5 + random() * 2.2;
                ctx.fillRect(x, y, size, size);
            }

            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
            texture.repeat.set(2, 1);
            texture.anisotropy = 8;

            return new THREE.MeshStandardMaterial({
                map: texture,
                roughness: 0.84,
                metalness: 0.02
            });
        };

        const green = makeTerrazzo('#536c59', [
            '#87947a', '#a0aa91', '#35483a',
            '#24352b', '#6c8065', '#b0b49d'
        ]);

        const landing = green;
        const dark = new THREE.MeshStandardMaterial({ color: 0x191b19 });
        const metal = new THREE.MeshStandardMaterial({
            color: 0xa6a8a8,
            metalness: 0.7,
            roughness: 0.35,
        });
        const b = (...args) => this.box(this.group, ...args);
        b(-2.1, 14, 0, 0.2, 30, 8, wall, true);
        b(2.1, 14, 0, 0.2, 30, 8, wall, true);
        b(0, 14, -4, 4.2, 30, 0.2, wall, true);
        b(0, 14, 4, 4.2, 30, 0.2, wall, true);
        b(0, 14, 0, 0.16, 30, 4.8, wall, true);

        // Lowest floor: seal the unused descending flight.
        b(1.05, 1.35, 2.35, 1.9, 2.7, 0.18, wall, true);

        for (let floor = 2; floor <= 9; floor++) {
            const y = (floor - 2) * 3.6;
            b(0, y - 0.12, 3.2, 4, 0.24, 1.6, landing);
            this.door(this.group, 0, y, 3.86, `Open floor ${floor} door`, () => this.leave(floor));
            const canvas = document.createElement('canvas');
            canvas.width = 256;
            canvas.height = 256;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#e7dfae';
            ctx.fillRect(0, 0, 256, 256);
            ctx.strokeStyle = '#243b59';
            ctx.lineWidth = 8;
            ctx.strokeRect(8, 8, 240, 240);
            ctx.fillStyle = '#243b59';
            ctx.textAlign = 'center';
            ctx.font = 'bold 25px Arial';
            ctx.fillText('STAIRWELL', 128, 45);
            ctx.font = 'bold 135px Arial';
            ctx.fillText(String(floor), 128, 190);
            const sign = new THREE.Mesh(
                new THREE.PlaneGeometry(0.42, 0.42),
                new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas) })
            );
            sign.position.set(1.45, y + 1.65, 3.87);
            sign.rotation.y = Math.PI;
            this.group.add(sign);
            const light = new THREE.PointLight(0xf4f0df, 12, 7);
            light.position.set(0, y + 2.7, 3);
            this.group.add(light);
            if (floor === 9) {
                // Seal the nonexistent upward flight.
                b(-1.05, y + 1.4, 2.35,
                  2.0, 2.8, 0.20, wall, true);
                continue;
            }
            b(0, y + 1.8 - 0.12, -3.2, 4, 0.24, 1.6, landing);
            for (const side of [-1, 1]) {
                for (let i = 0; i < 12; i++) {
                    const t = (i + 0.5) / 12;
                    const z = side === -1 ? 2.4 - 4.8 * t : -2.4 + 4.8 * t;
                    const h = y + (side === -1 ? 0 : 1.8) + (i + 1) * 0.15;
                    b(side * 1.05, h - 0.09, z, 1.85, 0.18, 0.4, green);
                    for (const offset of [-0.15]) {
                        b(
                            side * 1.05,
                            h + 0.006,
                            z + (side === -1 ? -offset : offset),
                            1.85,
                            0.012,
                            0.065,
                            dark
                        );
                    }
                }
                const a = new THREE.Vector3(
                    side * 1.87,
                    y + (side === -1 ? 0 : 1.8) + 0.95,
                    side === -1 ? 2.4 : -2.4
                );
                const end = new THREE.Vector3(side * 1.87, a.y + 1.8, -a.z);
                const direction = end.clone().sub(a);
                const rail = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.025, 0.025, direction.length(), 10),
                    metal
                );
                rail.position.copy(a).add(end).multiplyScalar(0.5);
                rail.quaternion.setFromUnitVectors(
                    new THREE.Vector3(0, 1, 0),
                    direction.normalize()
                );
                this.group.add(rail);
            }
        }
    }
    enter(id, root, network = 'se') {
        const active = this.floorManager.activeId;


        const mazeExit =
            id === '5_warped' &&
            active === '5_warped' &&
            this.progression.mazeCompleted;

        if (!mazeExit && !this.stairwellAllowed(id)) {
            this.dialogue.show(
                ['Stairwell access denied.'],
                'DOOR', 'SYSTEM'
            );
            return;
        }

        console.log('[STAIRS] Enter', {
            id,
            active,
            mazeCompleted: this.progression.mazeCompleted
        });

        // Roof stairwell permits return into the building.
        this.origin = id;
        this.network = network;
        this.roofAccess = network === 'se';
        if (root) this.entrances.set(`${id}:${network}`, root);
        if (id === 5) this.progression.leftStartingFloor = true;
        if (!this.upperBarrier) {
            this.upperBarrier = this.box(
                this.group,
                -1.05, 22.8, 2.35,
                1.9, 2.4, 0.18,
                new THREE.MeshStandardMaterial({
                    color: 0xd2d0c5,
                    roughness: 0.9
                })
            );

            this.upperBarrier.updateWorldMatrix(true, false);

            this.upperBarrierCollider = {
                solid: true,
                box: new THREE.Box3().setFromObject(
                    this.upperBarrier
                )
            };

            this.colliders.push(this.upperBarrierCollider);
        }

        this.upperBarrier.visible = !this.roofAccess;
        this.upperBarrierCollider.solid = !this.roofAccess;

        this.floorManager.activate('stairs');
        this.place(0, ((id === '5_warped' ? 5 : id) - 2) * 3.6, 3.15, 0);
    }
    place(x, y, z, yaw) {
        this.player.position.set(x, y, z);
        this.player.groundY = y;
        this.player.yaw = yaw;
        this.player.pitch = 0;
        this.player.keys = {};
        this.player.camera.rotation.set(0, yaw, 0);
        this.player.camera.position.set(x, y + this.player.eyeHeight, z);
    }
    leave(floor) {
        if (this.floorManager.activeId !== 'stairs') return;

        console.log('[STAIRS] Exit attempt', {
            floor,
            unlocked: this.progression.isCompleted('stairwell_4_access'),
            mazeCompleted: this.progression.mazeCompleted,
            allowed: this.stairwellAllowed(floor)
        });

        if (
            floor === 4 &&
            this.barricades.has(this.network) &&
            !this.barricades.get(this.network).cleared
        ) {
            this.dialogue.show(
                ['Something is blocking the door from the other side.',
                 'I should try the elevator.'],
                'DOOR', 'INSPECT'
            );
            return;
        }

        if (!this.stairwellAllowed(floor)) {
            this.dialogue.show(
                ['Locked.'],
                'DOOR', 'SYSTEM'
            );
            return;
        }

        const id = floor === 5 && !this.progression.mazeCompleted
            ? '5_warped'
            : floor;

        if (id === '5_warped') this.progression.mazeEntered = true;
        this.floorManager.activate(id);

        if (id === 9 && this.roofStairDoor) {
            const center = this.roofStairDoor.getWorldPosition(
                new THREE.Vector3()
            );

            this.place(
                center.x - 1.25,
                center.y,
                center.z,
                -Math.PI / 2
            );

            return;
        }

        const entrance = this.entrances.get(`${id}:${this.network}`);
        if (entrance) {
            entrance.updateWorldMatrix(true, false);
            const center = entrance.getWorldPosition(new THREE.Vector3());
            const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(
                entrance.getWorldQuaternion(new THREE.Quaternion())
            );
            const spawn = center.clone().addScaledVector(normal, 1.1);
            this.place(spawn.x, center.y, spawn.z, Math.atan2(-normal.x, -normal.z));
        } else if (id === 2) this.place(0, 0, 3.25, Math.PI);
        if (this.progression.mazeCompleted)
            this.dialogue.show(
                ['Something feels different. I should try the elevator again.'],
                'YOU',
                'INSPECT'
            );
    }
    updateGround() {
        const p = this.player.position;
        const y = this.player.groundY;
        const candidates = [];
        for (let i = 0; i < 8; i++) {
            const base = i * 3.6;
            if (p.z >= 2.4) candidates.push(base);
            if (i < 7) {
                if (p.z <= -2.4) candidates.push(base + 1.8);
                if (Math.abs(p.z) < 2.4)
                    candidates.push(
                        base +
                            (p.x < 0 ? ((2.4 - p.z) / 4.8) * 1.8 : 1.8 + ((p.z + 2.4) / 4.8) * 1.8)
                    );
            }
        }
        candidates.sort((a, b) => Math.abs(a - y) - Math.abs(b - y));
        if (candidates.length && Math.abs(candidates[0] - y) < 0.65)
            this.player.groundY = candidates[0];
        if (!this.roofAccess && this.player.groundY > 21.6) this.player.groundY = 21.6;
    }
    update() {}
}
