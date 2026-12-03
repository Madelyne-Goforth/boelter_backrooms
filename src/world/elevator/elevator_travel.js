
import * as THREE from 'three';

export class ElevatorTravel {
    constructor({ elevator, player, floorManager, dialogue }) {
        Object.assign(this, {
            elevator,
            player,
            floorManager,
            dialogue
        });

        this.enabled = false;
        this.phase = 'idle';
        this.destination = null;
        this.elapsed = 0;
        this.duration = 0;

        this.supportedFloors = new Set([4, 5]);

        this.colliders = this.createColliders();
    }

    get busy() {
        return this.phase !== 'idle';
    }

    createColliders() {
        const result = [];

        const box = (x1, z1, x2, z2) => {
            const collider = {
                solid: true,
                box: new THREE.Box3(
                    new THREE.Vector3(x1, 0, z1),
                    new THREE.Vector3(x2, 3.5, z2)
                )
            };

            result.push(collider);
            return collider;
        };

        // Cab side walls
        box(-2.1, -1.6, -2.0, 2.4);
        box(2.0, -1.6, 2.1, 2.4);

        // Back wall
        box(-2.1, -1.6, 2.1, -1.5);

        // Front wall sections
        box(-2.1, 2.25, -1.05, 2.4);
        box(1.05, 2.25, 2.1, 2.4);

        // Sliding door collision
        this.doorCollider = box(
            -1.05, 2.25, 1.05, 2.4
        );

        return result;
    }

    enable(floorId, level) {
        this.enabled = true;

        this.landings = level.doors.filter(
            door => door.type === 'elevator'
        );

        this.elevator.group.position.set(0, 0, 0.4);
        this.elevator.group.visible = true;

        this.elevator.controls.setFloor(floorId, 'idle');

        this.player.setColliders([
            ...level.colliders,
            ...this.colliders
        ]);

        if (!this.busy) {
            this.elevator.openDoors();
        }

        this.syncCollision();
    }

    disable() {
        this.enabled = false;
        this.phase = 'idle';
        this.destination = null;
    }

    isInsideCab() {
        const p = this.player.position;

        return (
            Math.abs(p.x) < 1.85 &&
            p.z > -1.35 &&
            p.z < 2.0 &&
            Math.abs(this.player.groundY) < 0.3
        );
    }

    syncCollision() {
        const progress = this.elevator.doorProgress;

        this.doorCollider.solid = progress < 0.95;

        for (const landing of this.landings ?? []) {
            landing.setProgress(progress);
        }
    }

    request(floorId) {
        if (!this.enabled || this.busy) return false;
        if (!this.isInsideCab()) return false;

        if (!this.supportedFloors.has(floorId)) {
            this.dialogue.show(
                ['This floor is currently unavailable.'],
                'ELEVATOR',
                'SYSTEM'
            );

            return false;
        }

        if (floorId === this.floorManager.activeId) {
            this.elevator.openDoors();
            return true;
        }

        this.destination = floorId;
        this.phase = 'closing';
        this.elapsed = 0;

        this.duration = Math.max(
            1.5,
            Math.abs(
                floorId - this.floorManager.activeId
            ) * 1.5
        );

        this.player.keys = {};

        this.elevator.controls.buttons[
            `floor${floorId}`
        ]?.userData.setLit?.(true);

        this.elevator.closeDoors();

        return true;
    }

    handleButton(data) {
        if (!this.enabled) return false;

        if (this.busy) return true;

        if (data.action === 'floor') {
            this.request(Number(data.floor));
            return true;
        }

        if (data.action === 'doorOpen') {
            this.elevator.openDoors();
            return true;
        }

        if (data.action === 'doorClose') {
            if (this.isInsideCab()) {
                this.elevator.closeDoors();
            }
            return true;
        }

        return false;
    }

    update(delta) {
        if (!this.enabled) return;

        this.elevator.update(delta);
        this.syncCollision();

        if (this.phase === 'closing') {
            if (this.elevator.doorState === 'closed') {
                this.phase = 'traveling';
                this.elapsed = 0;

                this.player.shake?.(0.025, this.duration);
            }
        }

        else if (this.phase === 'traveling') {
            this.elapsed += delta;

            if (this.elapsed >= this.duration) {
                this.arrive();
            }
        }

        else if (this.phase === 'opening') {
            if (this.elevator.doorState === 'open') {
                this.phase = 'idle';
                this.destination = null;
            }
        }
    }

    arrive() {
        const destination = this.destination;

        // Preserve the player's position and view
        // inside the elevator during the floor switch.
        const position = this.player.position.clone();
        const yaw = this.player.yaw;
        const pitch = this.player.pitch;

        this.floorManager.activate(destination);

        this.player.position.copy(position);
        this.player.position.y = 0;
        this.player.groundY = 0;

        this.player.yaw = yaw;
        this.player.pitch = pitch;

        this.player.camera.rotation.set(pitch, yaw, 0);

        this.player.camera.position.set(
            position.x,
            this.player.eyeHeight,
            position.z
        );

        this.elevator.controls.setFloor(
            destination,
            'idle'
        );

        this.elevator.controls.buttons[
            `floor${destination}`
        ]?.userData.setLit?.(false);

        this.phase = 'opening';
        this.elevator.openDoors();
    }
}
