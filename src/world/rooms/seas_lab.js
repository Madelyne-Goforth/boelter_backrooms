import * as THREE from 'three';
import { RollingChair } from '../entities/rolling_chair.js';

export class SeasLab {
    constructor({ floor, workstation, player }) {
        Object.assign(this, { floor, workstation, player });

        this.player ??= workstation.player;

        this.group = new THREE.Group();
        this.group.name = 'SEAS Computer Lab';

        this.chairs = [];

        this.m = {
            desk: this.mat(0xb4aa95),
            metal: this.mat(0x66696d),
            black: this.mat(0x17191b),
            gray: this.mat(0x53565b),
            white: this.mat(0xe3e2db),
            cabinet: this.mat(0x818784),
            wall: this.mat(0xbcbdb5),
            paper: this.mat(0xf1eee3)
        };

        this.build();
        floor.group.add(this.group);
    }

    mat(color) {
        return new THREE.MeshStandardMaterial({
            color, roughness: 0.8
        });
    }

    box(x, y, z, w, h, d, material,
        solid = false, parent = this.group) {

        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, d),
            material
        );

        mesh.position.set(x, y, z);
        parent.add(mesh);

        if (solid) {
            this.floor.colliders.push({
                box: new THREE.Box3(
                    new THREE.Vector3(
                        x-w/2, y-h/2, z-d/2
                    ),
                    new THREE.Vector3(
                        x+w/2, y+h/2, z+d/2
                    )
                ),
                solid: true,
                owner: this.floor.group
            });
        }

        return mesh;
    }

    desk(x, z, w = 2.5, d = 0.8) {
        this.box(
            x, 0.76, z, w, 0.06, d, this.m.desk
        );

        for (const dx of [-w/2+0.07, w/2-0.07]) {
            for (const dz of [-d/2+0.07, d/2-0.07]) {
                this.box(
                    x+dx, 0.36, z+dz,
                    0.055, 0.72, 0.055, this.m.metal
                );
            }
        }

        this.floor.colliders.push({
            box: new THREE.Box3(
                new THREE.Vector3(x-w/2, 0, z-d/2),
                new THREE.Vector3(x+w/2, 0.79, z+d/2)
            ),
            solid: true,
            owner: this.floor.group
        });
    }

    screenMaterial(mode) {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 400;

        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#153a60';
        ctx.fillRect(0, 0, 640, 400);

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.font = 'bold 36px Arial';
        ctx.fillText('UCLA', 320, 90);

        ctx.font = '24px Arial';
        ctx.fillText('Engineering Computing', 320, 130);

        ctx.fillStyle = '#e2e8ee';
        ctx.fillRect(180, 175, 280, 45);
        ctx.fillRect(180, 232, 280, 45);

        ctx.fillStyle = '#445568';
        ctx.font = '19px Arial';

        ctx.fillText(
            mode === 'student' ? 'Student username' :
            mode === 'staff' ? 'Staff username' :
            'Administrator',
            320, 204
        );

        ctx.fillText('Password', 320, 261);

        ctx.fillStyle = '#ffffff';
        ctx.font = '18px Arial';
        ctx.fillText('Other user', 320, 335);

        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;

        return new THREE.MeshBasicMaterial({ map: texture });
    }

    computer(x, y, z, parent = this.group,
        mode = 'admin', yaw = 0) {

        const pc = new THREE.Group();

        const part = (x, y, z, w, h, d, mat) =>
            this.box(x, y, z, w, h, d, mat, false, pc);

        // Dell-style monitor and stand.
        part(0, 0.35, 0.14, 0.57, 0.36, 0.055, this.m.black);
        part(0, 0.13, 0.14, 0.055, 0.23, 0.06, this.m.gray);
        part(0, 0.02, 0.14, 0.26, 0.035, 0.2, this.m.black);

        const screen = new THREE.Mesh(
            new THREE.PlaneGeometry(0.53, 0.32),
            this.screenMaterial(mode)
        );

        screen.rotation.y = Math.PI;
        screen.position.set(0, 0.35, 0.11);
        pc.add(screen);

        // Keyboard and mouse.
        part(0, 0.02, -0.19, 0.43, 0.035, 0.15, this.m.black);

        for (let row = 0; row < 4; row++) {
            for (let col = 0; col < 12; col++) {
                part(
                    -0.18+col*0.032, 0.043,
                    -0.24+row*0.032,
                    0.026, 0.008, 0.026, this.m.gray
                );
            }
        }

        part(0.3, 0.025, -0.19, 0.065, 0.045, 0.11, this.m.black);

        // Desktop PC tower, vents and power light.
        part(0.43, 0.19, 0.12, 0.17, 0.38, 0.32, this.m.black);

        for (let i = 0; i < 6; i++) {
            part(
                0.43, 0.07+i*0.025, -0.043,
                0.12, 0.008, 0.004, this.m.gray
            );
        }

        part(
            0.43, 0.33, -0.043,
            0.014, 0.014, 0.005,
            new THREE.MeshBasicMaterial({ color: 0x79bbdd })
        );

        pc.position.set(x, y, z);
        pc.rotation.y = yaw;

        pc.traverse(obj => {
            if (!obj.isMesh) return;

            obj.userData = {
                interactable: true,
                kind: 'workstation',
                id: 'campus_' + mode + '_computer',
                label: 'Use computer',
                onInteract: () => this.workstation.open(mode)
            };
        });

        parent.add(pc);
        return pc;
    }

    chair(x, z, yaw = 0) {
        this.chairs.push(new RollingChair({
            floor: this.floor,
            player: this.player,
            x, z, yaw
        }));
    }

    build() {
        // Entire eastern block:
        // x = -4 to 15.8, z = -36 to -30.
        // No internal partitions.

        // Eight two-person desks: sixteen student PCs.
        // Gaps between desk groups preserve door access.
        for (const x of [2.5, 5.4, 10.1, 13.5]) {
            for (const z of [-31.0, -35.0]) {
                const north = z < -33;
                const yaw = north ? Math.PI : 0;

                this.desk(x, z, 2.4);

                for (const dx of [-0.6, 0.6]) {
                    this.computer(
                        x+dx, 0.79, z,
                        this.group, 'student', yaw
                    );

                    this.chair(
                        x+dx,
                        z+(north ? 0.95 : -0.95),
                        yaw
                    );
                }
            }
        }

        // Permanent supervisor desk.
        this.desk(-2.25, -31.05, 2.5, 1.05);

        this.computer(
            -2.4, 0.79, -31.05,
            this.group, 'staff'
        );

        this.chair(-2.25, -32.25);

        // Filing drawers.
        this.box(
            -3.05, 0.36, -31.05,
            0.55, 0.72, 0.65, this.m.cabinet
        );

        for (let i = 0; i < 3; i++) {
            this.box(
                -3.05, 0.14+i*0.22, -31.39,
                0.49, 0.19, 0.035, this.m.gray
            );

            this.box(
                -3.05, 0.16+i*0.22, -31.42,
                0.13, 0.025, 0.035, this.m.black
            );
        }

        // Abandoned paperwork.
        this.box(
            -1.35, 0.8, -31.25,
            0.25, 0.015, 0.3, this.m.paper
        );

        // Printer station.
        this.desk(-2.4, -35.15, 2.1);

        this.box(
            -2.4, 0.98, -35.15,
            0.58, 0.38, 0.46, this.m.white
        );

        this.box(
            -2.4, 0.96, -34.91,
            0.43, 0.07, 0.025, this.m.black
        );

        // Locked equipment cabinet.
        const locker = this.box(
            -3.4, 1.05, -33.65,
            0.65, 2.1, 0.9, this.m.cabinet, true
        );

        locker.userData = {
            interactable: true,
            id: 'seas_storage_locker',
            label: 'Inspect storage locker',
            onInteract: () => {
                const {inventory, progression, accessControl} = this.workstation;
                if (progression.isCompleted('axe_collected')) return;
                if (!inventory.hasItem('seas_storage_key')) {
                    accessControl.dialogue.show(['Locked. It needs a key.'], 'LOCKER', 'INSPECT');
                    return;
                }
                if (inventory.addItem({id:'axe',name:'Axe',type:'tool'})) {
                    inventory.removeItemById('seas_storage_key');
                    progression.completePuzzle('axe_collected');
                    locker.material = this.m.gray;
                    accessControl.dialogue.show(['You found an axe inside.'], 'LOCKER', 'INSPECT');
                }
            }
        };

        this.box(
            -3.04, 1.05, -33.4,
            0.07, 0.22, 0.06, this.m.black
        );

        // Fluorescent fixtures.
        const diffuser = new THREE.MeshBasicMaterial({
            color: 0xe1e8e7
        });

        for (const x of [-2, 2, 6, 10, 14]) {
            this.box(
                x, 3.77, -33,
                2.1, 0.1, 0.32, this.m.metal
            );

            this.box(
                x, 3.69, -33,
                2, 0.045, 0.26, diffuser
            );

            const light = new THREE.PointLight(
                0xe3edff, 13, 8, 2
            );

            light.position.set(x, 3.4, -33);
            this.group.add(light);
        }
    }

    update(delta) {
        for (const chair of this.chairs) {
            chair.update(delta);
        }
    }

    releaseChairs() {
        for (const chair of this.chairs) {
            chair.release();
        }
    }
}
