import * as THREE from 'three';

export class ElevatorEmergency {
    constructor({
        progression,
        floorManager,
        elevatorTravel,
        elevatorWorkings,
        elevatorLevel,
        elevator,
        player,
        scene,
        ambientLight,
        environment
    }) {
        Object.assign(this, {
            progression,
            floorManager,
            elevatorTravel,
            elevatorWorkings,
            elevatorLevel,
            elevator,
            player,
            scene,
            ambientLight,
            environment
        });

        this.destination = null;
        this.active = false;

        this.landing = new THREE.Group();
        this.landing.visible = false;
        scene.add(this.landing);

        const material = new THREE.MeshStandardMaterial({
            color: 0x62666a,
            roughness: 0.95
        });

        const platform = new THREE.Mesh(
            new THREE.BoxGeometry(4.5, 0.2, 4),
            material
        );

        platform.position.set(0, -0.75, 4);
        this.landing.add(platform);

        this.gate = {
            solid: false,
            box: new THREE.Box3(
                new THREE.Vector3(-1.2, 0.82, 2.08),
                new THREE.Vector3(1.2, 3.5, 2.32)
            ),
            owner: this.landing
        };

        this.floorManager.register('elevator_emergency', {
            activate: () => this.activate(),
            update: delta => this.update(delta),
            deactivate: () => this.deactivate()
        });
    }

    start(destination) {
        this.destination = destination;

        const state = this.progression.elevator;

        state.malfunctionStarted = true;
        state.destination = destination;

        if (this.floorManager.activeId === 5) {
            this.progression.leftStartingFloor = true;
        }

        this.floorManager.activate('elevator_emergency');

        return true;
    }

    activate() {
        this.active = true;

        const cab = this.elevator.group;

        cab.updateWorldMatrix(true, false);

        const local = cab.worldToLocal(
            new THREE.Vector3(
                this.player.position.x,
                this.player.groundY,
                this.player.position.z
            )
        );

        this.player.yaw -= cab.rotation.y;

        this.elevatorTravel.disable();

        cab.position.set(0, 0, 0);
        cab.rotation.set(0, 0, 0);
        cab.visible = true;

        this.player.position.set(local.x, 0, local.z);
        this.player.groundY = 0;

        this.player.camera.rotation.set(
            this.player.pitch,
            this.player.yaw,
            0
        );

        this.player.keys = {};
        this.player.setColliders([]);
        this.player.setElevatorExit(false);
        this.player.hasExitedElevator = false;

        this.scene.environment = this.environment;
        this.ambientLight.intensity = 1.5;

        this.elevatorWorkings.shaft.visible = true;
        this.elevatorWorkings.destination = this.destination;
        this.elevatorWorkings.floor =
            this.progression.startingFloor;

        this.elevatorWorkings.startDescent(
            this.destination
        );
    }

    release() {
        if (this.destination === 9) {
            this.finish();
            return;
        }

        this.landing.position.y =
            this.elevator.group.position.y;

        this.landing.visible = true;

        this.gate.solid = true;

        const colliders =
            this.elevatorTravel.createColliders();

        // Keep cab side and back walls, remove sliding door.
        colliders.pop();

        for (const collider of colliders) {
            collider.owner = this.landing;
        }

        this.player.setColliders([
            ...colliders,
            this.gate
        ]);

        this.player.setElevatorExit(true);
    }

    update(delta) {
        this.elevator.update(delta);
        this.elevatorLevel.update(delta);
        this.elevatorWorkings.update(delta);

        if (!this.active) return;

        if (
            this.elevatorWorkings.phase === 'escaped' &&
            this.player.position.z > 2.65
        ) {
            this.finish();
        }
    }

    finish() {
        if (!this.active) return;

        const destination = this.destination;

        this.progression.elevator.malfunctionCompleted = true;
        this.progression.completePuzzle('elevator');

        this.elevatorWorkings.clearProgress();

        this.elevator.controls.buttons[
            `floor${destination}`
        ]?.userData.setLit?.(false);

        this.floorManager.activate(destination);

        if (destination !== 9) {
            this.player.position.set(0, 0, 3.25);
            this.player.groundY = 0;
            this.player.yaw = Math.PI;
        } else {
            this.player.position.set(0, 0, 11.1);
            this.player.groundY = 0;
            this.player.yaw = 0;
        }

        this.player.posture = 'standing';
        this.player.pitch = 0;
        this.player.keys = {};

        this.player.camera.rotation.set(
            0, this.player.yaw, 0
        );

        this.player.camera.position.set(
            this.player.position.x,
            this.player.groundY + this.player.eyeHeight,
            this.player.position.z
        );

        this.elevator.openDoors();

        this.elevatorWorkings.showHint(
            `Floor ${destination}; explore the building.`
        );
    }

    deactivate() {
        this.active = false;

        this.landing.visible = false;
        this.gate.solid = false;

        this.elevatorLevel.objects.visible = false;
        this.elevatorWorkings.shaft.visible = false;
        this.elevatorWorkings.escapeLanding.visible = false;
        this.elevatorWorkings.graffiti?.hide?.();

        this.player.setElevatorExit(false);
        this.player.hasExitedElevator = false;
    }
}
