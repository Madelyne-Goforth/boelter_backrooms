
import * as THREE from 'three';

const CAB_POSITIONS = {
    2: { x: 0, y: 0, z: -0.1, yaw: 0 },
    4: { x: 0, y: 0, z: -0.1, yaw: 0 },
    5: { x: 0, y: 0, z: -0.1, yaw: 0 },
    9: { x: 0, y: 0, z: 11.1, yaw: Math.PI }
};

export class ElevatorTravel {
    constructor({
        elevator,
        player,
        floorManager,
        dialogue,
        canAccessFloor = () => true
    }) {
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

        this.canAccessFloor = canAccessFloor;
        this.supportedFloors = new Set([2, 4, 5, 9]);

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

            // Side walls
            box(-2.1, -2.1, -2.0, 1.9);
            box(2.0, -2.1, 2.1, 1.9);

            // Back wall
            box(-2.1, -2.1, 2.1, -2.0);

            // Front wall sections
            box(-2.1, 1.75, -1.05, 1.9);
            box(1.05, 1.75, 2.1, 1.9);

            // Sliding door
            this.doorCollider = box(
                -1.05, 1.75, 1.05, 1.9
            );
        return result;
    }

    enable(floorId, level) {
        this.enabled = true;
        this.colliders = this.createColliders();

        const config = CAB_POSITIONS[floorId];

        this.landings = (level.doors ?? []).filter(
            door => door.type === 'elevator'
                && door.operational
        );

        this.elevator.group.position.set(
            config.x,
            config.y,
            config.z
        );

        this.elevator.group.rotation.set(
            0, config.yaw, 0
        );

        this.elevator.group.visible = true;
        this.elevator.controls.setFloor(floorId, 'idle');

        this.elevator.controls.group.traverse(object => {
            if (object.userData.kind === 'elevatorButton') {
                object.userData.interactable = true;
            }
        });

        this.roofDoorway = level.arrivalDoorway ?? null;

        this.player.setColliders(
            floorId === 9
                ? level.colliders
                : [...level.colliders, ...this.colliders]
        );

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
        this.elevator.group.updateWorldMatrix(true, false);

        const local = this.elevator.group.worldToLocal(
            new THREE.Vector3(
                this.player.position.x,
                this.player.groundY,
                this.player.position.z
            )
        );

        return (
            Math.abs(local.x) < 1.85 &&
            local.z > -1.75 &&
            local.z < 1.75 &&
            Math.abs(local.y) < 0.3
        );
    }

    syncCollision() {
        const progress = this.elevator.doorProgress;

        this.doorCollider.solid = progress < 0.95;

        if (this.roofDoorway) {
            this.roofDoorway.solid = progress < 0.95;
        }

        for (const landing of this.landings ?? []) {
            landing.setProgress(progress);

            if (this.elevator.doorState === 'open') {
                landing.setCalled(false);
            }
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

        if (
            !this.supportedFloors.has(floorId) ||
            !this.canAccessFloor(floorId)
        ) {
            this.dialogue.show(
                [
                    'Nothing happens.',
                    'The button must be broken.'
                ],
                'ELEVATOR',
                'INSPECT'
            );

            return false;
        }

        if (floorId === this.floorManager.activeId) {
            this.elevator.openDoors();
            return true;
        }

        if (this.onBeforeTravel?.(floorId)) {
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
        const cab = this.elevator.group;

        cab.updateWorldMatrix(true, false);

        const localPosition = cab.worldToLocal(
            new THREE.Vector3(
                this.player.position.x,
                this.player.groundY,
                this.player.position.z
            )
        );

        const relativeYaw =
            this.player.yaw - cab.rotation.y;

        const pitch = this.player.pitch;

        const progression = this.floorManager.progression;

        if (this.floorManager.activeId === 5 && destination !== 5) {
            if (progression) progression.leftStartingFloor = true;
        }

        this.floorManager.activate(destination);

        cab.updateWorldMatrix(true, false);

        const position = cab.localToWorld(localPosition);

        this.player.position.copy(position);
        this.player.groundY = position.y;

        this.player.yaw =
            relativeYaw + cab.rotation.y;

        this.player.pitch = pitch;

        this.player.camera.rotation.set(
            pitch,
            this.player.yaw,
            0
        );

        this.player.camera.position.set(
            position.x,
            position.y + this.player.eyeHeight,
            position.z
        );

        this.elevator.controls.setFloor(
            destination, 'idle'
        );

        this.elevator.controls.buttons[
            `floor${destination}`
        ]?.userData.setLit?.(false);

        this.phase = 'opening';
        this.elevator.openDoors();
    }
}