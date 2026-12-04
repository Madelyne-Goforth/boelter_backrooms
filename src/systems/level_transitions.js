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
                this.addSign(root, network, id);
                root.traverse((object) => {
                    const data = object.userData;
                    if (data.kind !== 'cardReader') return;
                    data.onInteract = () => {
                        if (this.authorized(id)) this.enter(id, root, door.id.split('_')[0]);
                    };
                });
            }
        }
        // Floor 2 uses standalone transition portals where dedicated rooms are absent.
        const floorTwoEntrances = [
            ['se', 2.8, 2.4, 0],
            ['sw', -32.8, 5.4, Math.PI],
            ['ne', 20.65, -39, -Math.PI / 2],
            ['nw', -33.8, -36, Math.PI / 2],
        ];
        for (const [network, x, z, yaw] of floorTwoEntrances) {
            const portal = this.door(this.floor2.group, x, 0, z, 'Scan BruinCard', () => {
                if (this.authorized(2)) this.enter(2, portal, network);
            });
            portal.rotation.y = yaw;
            this.entrances.set(`2:${network}`, portal);
            this.addSign(portal, network, 2);
            const reader = this.box(
                portal,
                1.08,
                1.15,
                0.12,
                0.09,
                0.15,
                0.05,
                new THREE.MeshStandardMaterial({ color: 0x111111 })
            );
            reader.userData = {
                interactable: true,
                label: 'Scan BruinCard',
                kind: 'cardReader',
                onInteract: () => {
                    if (this.authorized(2)) this.enter(2, portal, network);
                },
            };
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
                    this.progression.mazeCompleted = true;
                    this.enter('5_warped');
                }
            );
        }
    }
    authorized(id) {
        if (this.accessControl.scan(`stairwell_${id}`)) return true;
        if (this.accessControl.scan('stairwell')) return true;
        this.dialogue.show(['Stairwell access denied.'], 'DOOR', 'SYSTEM');
        return false;
    }
    addSign(root, network, floor) {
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
        ctx.fillText(network === 'se' ? 'ROOF ACCESS' : 'FLOORS 2–8', 256, 210);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        for (const side of [-1, 1]) {
            const sign = new THREE.Mesh(
                new THREE.PlaneGeometry(0.76, 0.38),
                new THREE.MeshBasicMaterial({ map: texture })
            );
            sign.position.set(0.45, 2.45, side * 0.16);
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
        const green = new THREE.MeshStandardMaterial({ color: 0x536c59, roughness: 0.8 });
        const dark = new THREE.MeshStandardMaterial({ color: 0x303b36 });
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
        for (let floor = 2; floor <= 9; floor++) {
            const y = (floor - 2) * 3.6;
            b(0, y - 0.12, 3.2, 4, 0.24, 1.6, green);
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
            if (floor === 9) continue;
            b(0, y + 1.8 - 0.12, -3.2, 4, 0.24, 1.6, green);
            for (const side of [-1, 1]) {
                for (let i = 0; i < 12; i++) {
                    const t = (i + 0.5) / 12;
                    const z = side === -1 ? 2.4 - 4.8 * t : -2.4 + 4.8 * t;
                    const h = y + (side === -1 ? 0 : 1.8) + (i + 1) * 0.15;
                    b(side * 1.05, h - 0.09, z, 1.85, 0.18, 0.4, green);
                    b(
                        side * 1.05,
                        h + 0.006,
                        z + (side === -1 ? -0.16 : 0.16),
                        1.85,
                        0.012,
                        0.035,
                        dark
                    );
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
        if (id === 9 && !this.authorized(9)) return;
        this.origin = id;
        this.network = network;
        this.roofAccess = network === 'se';
        if (root) this.entrances.set(id, root);
        if (id === 5) this.progression.leftStartingFloor = true;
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
        if (![2, 4, 5, 9].includes(floor) || (floor === 9 && !this.roofAccess)) {
            this.dialogue.show(['Locked.'], 'DOOR', 'SYSTEM');
            return;
        }
        if (floor === 5 && this.progression.mazeCompleted) {
            this.dialogue.show(['I should try the elevator again.'], 'YOU', 'INSPECT');
            return;
        }
        const id = floor === 5 ? '5_warped' : floor;
        if (
            id !== this.origin &&
            !this.accessControl.hasAccess(`stairwell_${floor}`) &&
            !this.accessControl.hasAccess('stairwell')
        ) {
            this.dialogue.show(['Access denied.'], 'DOOR', 'SYSTEM');
            return;
        }
        if (id === '5_warped') this.progression.mazeEntered = true;
        this.floorManager.activate(id);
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
