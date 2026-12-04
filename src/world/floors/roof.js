import * as THREE from 'three';
import { addRoofChair } from '../roof_chair.js';
import { makeInteractable } from '../interactable.js';

export class RoofLevel {
    constructor({ dialogue, elevator, player, doorModel, inventory }) {
        this.doorModel = doorModel;
        this.dialogue = dialogue;
        this.arrivalElevator = elevator;
        this.player = player;
        this.group = new THREE.Group();
        this.group.visible = false;
        this.colliders = [];
        this.entryDoorState = 'closed';

        const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(160, 160),
            new THREE.MeshBasicMaterial({ color: 0x10131a })
        );

        ground.rotation.x = -Math.PI / 2;
        ground.position.set(0, -8, 5);
        this.group.add(ground);

        const concrete = new THREE.MeshStandardMaterial({
            color: 0x42454d,
            roughness: 0.95,
        });

        const roofDoorZ = 5.9;
        const cabFrontZ = 9.1;
        const halfDoor = elevator.doorWidth / 2;
        const wallWidth = 7 - halfDoor;

        this.addBox([14, 0.2, 12], [0, -0.1, 0], concrete);

        for (const x of [-6.9, 6.9]) {
            this.addBox([0.2, 1.2, 12], [x, 0.6, 0], concrete, true);
        }

        this.addBox([14, 1.2, 0.2], [0, 0.6, -5.9], concrete, true);

        for (const side of [-1, 1]) {
            const x = side * (halfDoor + wallWidth / 2);
            this.addBox([wallWidth, 1.2, 0.2], [x, 0.6, roofDoorZ], concrete, true);
        }

        this.addArrivalElevator(cabFrontZ);
        this.addEntryway(roofDoorZ, cabFrontZ, concrete);
        this.addRoofLayout();

        this.chair = addRoofChair({
            group: this.group,
            colliders: this.colliders,
            player: this.player,
            inventory,
            dialogue,
        });

        const chairLight = new THREE.PointLight(0xc9d5e9, 12, 5);
        chairLight.position.set(0.7, 2.0, 1.4);
        this.group.add(chairLight);

        this.group.add(new THREE.HemisphereLight(0x9eafd9, 0x202126, 0.42));

        const entryLight = new THREE.PointLight(0xe9d7b8, 14, 7);
        entryLight.position.set(0, 2.5, 7.5);
        this.group.add(entryLight);
    }

    addRoofLayout() {
        const wall = new THREE.MeshStandardMaterial({
            color: 0xa8a69b,
            roughness: 0.95,
        });
        const trim = new THREE.MeshStandardMaterial({
            color: 0xdad6c8,
            roughness: 0.7,
        });

        const height = 2.8;
        const thickness = 0.16;
        const outerLeft = -6.6;
        const outerRight = 6.6;
        const officeWall = -2.25;
        const restroomWall = 2.25;
        const back = -5.55;
        const middle = 0;
        const officeFront = 3.4;
        const meshFront = 5.55;

        const wallAcross = (x1, x2, z, bottom = 0, top = height) => {
            this.addBox(
                [x2 - x1, top - bottom, thickness],
                [(x1 + x2) / 2, (bottom + top) / 2, z],
                wall,
                bottom === 0
            );
        };

        const wallAlong = (z1, z2, x, bottom = 0) => {
            this.addBox(
                [thickness, height - bottom, z2 - z1],
                [x, (height + bottom) / 2, (z1 + z2) / 2],
                wall,
                bottom === 0
            );
        };

        const roomRoof = (x1, x2, z1, z2) => {
            this.addBox(
                [x2 - x1 + thickness, 0.14, z2 - z1 + thickness],
                [(x1 + x2) / 2, height + 0.07, (z1 + z2) / 2],
                wall
            );
        };

        const doorWall = (z1, z2, x, doorZ) => {
            const halfWidth = 0.5;
            const doorHeight = 2.1;

            wallAlong(z1, doorZ - halfWidth, x);
            wallAlong(doorZ + halfWidth, z2, x);
            wallAlong(doorZ - halfWidth, doorZ + halfWidth, x, doorHeight);

            for (const side of [-1, 1]) {
                this.addBox([0.19, 2.16, 0.06], [x, 1.08, doorZ + side * 0.53], trim);
            }
            this.addBox([0.19, 0.06, 1.12], [x, 2.13, doorZ], trim);

            const side = x < 0 ? 1 : -1;
            const door = this.doorModel.clone(true);
            door.position.set(x, 0, doorZ - side * 0.49);
            door.rotation.set(0, (side * Math.PI) / 2, 0);
            door.traverse((object) => {
                object.userData = {};
            });
            this.group.add(door);

            const collider = this.addCollider(
                x - thickness / 2,
                x + thickness / 2,
                doorZ - halfWidth,
                doorZ + halfWidth
            );

            return { door, collider };
        };

        wallAlong(back, officeFront, outerLeft);
        wallAcross(outerLeft, officeWall, back);
        wallAcross(outerLeft, officeWall, middle);

        const backOfficeDoorZ = -2.8;
        doorWall(back, middle, officeWall, backOfficeDoorZ);

        const meshNear = backOfficeDoorZ + 0.9;
        const meshEdge = officeWall + 1.1;
        const backBoundary = -5.8;

        this.addRoofMesh([
            [officeWall, meshNear],
            [meshEdge, meshNear],
            [meshEdge, backBoundary],
        ]);
        const frontOffice = doorWall(middle, officeFront, officeWall, 1.65);
        makeInteractable(frontOffice.door, {
            kind: 'door',
            id: 'roof-office-door',
            label: 'Try door',
            onInteract: () => this.dialogue.show(['Office: locked.'], 'DOOR', 'SYSTEM'),
        });

        const windowLeft = -5.25;
        const windowRight = -3.75;
        wallAcross(outerLeft, windowLeft, officeFront);
        wallAcross(windowRight, officeWall, officeFront);
        wallAcross(windowLeft, windowRight, officeFront, 0, 1.2);
        wallAcross(windowLeft, windowRight, officeFront, 2.35);
        const windowX = (windowLeft + windowRight) / 2;
        const windowTarget = this.addBox(
            [windowRight - windowLeft, 1.15, 0.05],
            [windowX, 1.775, officeFront],
            new THREE.MeshBasicMaterial({ visible: false })
        );

        makeInteractable(windowTarget, {
            id: 'roof-office-window',
            label: 'Climb through window',
            onInteract: () => this.climbOfficeWindow(windowX, officeFront),
        });

        roomRoof(outerLeft, officeWall, back, officeFront);

        wallAcross(restroomWall, outerRight, back);
        wallAcross(restroomWall, outerRight, middle);
        wallAlong(back, middle, outerRight);
        this.restroomDoor = doorWall(back, middle, restroomWall, -2.8);
        makeInteractable(this.restroomDoor.door, {
            kind: 'door',
            id: 'roof-restroom-door',
            label: 'Open restroom door',
            onInteract: () => {
                this.restroomDoor.opening = true;
            },
        });
        roomRoof(restroomWall, outerRight, back, middle);

        this.addRoofMesh([
            [restroomWall, middle],
            [restroomWall, meshFront],
            [outerRight, meshFront],
            [outerRight, middle],
        ]);
    }

    climbOfficeWindow(windowX, windowZ) {
        if (this.climbingWindow) return;

        const { player, chair } = this;
        const goingInside = player.position.z > windowZ;

        if (goingInside) {
            const distanceFromWall = chair.position.z - windowZ;
            const chairInPlace =
                chair.visible &&
                Math.abs(chair.position.x - windowX) <= 0.55 &&
                distanceFromWall >= 0.3 &&
                distanceFromWall <= 0.95;

            if (!chairInPlace) {
                this.dialogue.show(['I need something to stand on.']);
                return;
            }
        }

        const floorY = this.group.position.y;
        const startSide = goingInside ? 1 : -1;
        const landingZ = windowZ + (goingInside ? -0.8 : 1.9);

        this.climbingWindow = {
            elapsed: 0,
            floorY,
            points: [
                player.camera.position.clone(),
                new THREE.Vector3(windowX, floorY + 1.92, windowZ + startSide * 0.55),
                new THREE.Vector3(windowX, floorY + 1.55, windowZ + startSide * 0.55),
                new THREE.Vector3(windowX, floorY + 1.55, windowZ - startSide * 0.35),
                new THREE.Vector3(windowX, floorY + 0.3, landingZ),
            ],
        };

        player.keys = {};
        player.yaw = goingInside ? 0 : Math.PI;
        player.pitch = 0;
        player.camera.rotation.set(0, player.yaw, 0);
    }

    updateWindowClimb(delta) {
        const climb = this.climbingWindow;
        if (!climb) return;

        const player = this.player;
        climb.elapsed += delta;

        const progress = Math.min(climb.elapsed / 0.25, 4);
        const segment = Math.min(Math.floor(progress), 3);
        const blend = THREE.MathUtils.smoothstep(progress - segment, 0, 1);

        player.camera.position.lerpVectors(climb.points[segment], climb.points[segment + 1], blend);

        if (segment >= 1) {
            player.posture = 'prone';
        }

        if (progress === 4) {
            const landing = climb.points[4];
            player.position.set(landing.x, climb.floorY, landing.z);
            player.groundY = climb.floorY;
            player.eyeHeight = landing.y - climb.floorY;
            this.climbingWindow = false;
        }
    }

    addRoofMesh(corners) {
        const height = 2.5;
        const spacing = 0.14;
        const frame = new THREE.MeshStandardMaterial({
            color: 0x32373b,
            roughness: 0.65,
        });
        const wire = new THREE.LineBasicMaterial({ color: 0x4d5156 });

        const addPost = (x, z) => {
            this.addBox([0.1, height, 0.1], [x, height / 2, z], frame);
        };

        for (const [x, z] of corners) {
            addPost(x, z);
        }

        for (let i = 1; i < corners.length; i++) {
            const [x1, z1] = corners[i - 1];
            const [x2, z2] = corners[i];
            const dx = x2 - x1;
            const dz = z2 - z1;
            const length = Math.hypot(dx, dz);
            const sections = Math.ceil(length / 1.8);

            for (let j = 1; j < sections; j++) {
                addPost(x1 + (dx * j) / sections, z1 + (dz * j) / sections);
            }

            for (const y of [0.05, height - 0.04]) {
                this.addBox(
                    [Math.abs(dx) + 0.06, 0.06, Math.abs(dz) + 0.06],
                    [(x1 + x2) / 2, y, (z1 + z2) / 2],
                    frame
                );
            }

            const points = [];
            for (let offset = -height + spacing; offset < length; offset += spacing) {
                const y1 = Math.max(0, -offset);
                const y2 = Math.min(height, length - offset);
                const start = offset + y1;
                const end = offset + y2;

                points.push(start, y1, 0, end, y2, 0);
                points.push(length - start, y1, 0, length - end, y2, 0);
            }

            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));

            const panel = new THREE.LineSegments(geometry, wire);
            panel.position.set(x1, 0, z1);
            panel.rotation.y = -Math.atan2(dz, dx);
            this.group.add(panel);

            this.addCollider(
                Math.min(x1, x2) - 0.05,
                Math.max(x1, x2) + 0.05,
                Math.min(z1, z2) - 0.05,
                Math.max(z1, z2) + 0.05
            );
        }
    }

    addArrivalElevator(frontZ) {
        const cab = this.arrivalElevator;
        const halfWidth = cab.width / 2;
        const halfDepth = cab.depth / 2;
        const halfDoor = cab.doorWidth / 2;
        const centerZ = frontZ + halfDepth;
        const backZ = centerZ + halfDepth;
        const thickness = cab.thickness;

        this.spawn = new THREE.Vector3(0, 0, centerZ);

        this.addCollider(-halfWidth, -halfWidth + thickness, frontZ - 0.1, backZ);
        this.addCollider(halfWidth - thickness, halfWidth, frontZ - 0.1, backZ);
        this.addCollider(-halfWidth, halfWidth, backZ - thickness, backZ);

        this.arrivalDoorway = this.addCollider(-halfDoor, halfDoor, frontZ - 0.1, frontZ + 0.1);
    }

    addEntryway(doorZ, cabFrontZ, concrete) {
        this.entryDoorZ = doorZ;
        const hallHalfWidth = this.arrivalElevator.doorWidth / 2;
        const halfDoor = 0.5;
        const sideWidth = hallHalfWidth - halfDoor;
        const length = cabFrontZ - doorZ;
        const centerZ = (cabFrontZ + doorZ) / 2;
        const width = 2 * hallHalfWidth + 0.32;
        const trim = new THREE.MeshStandardMaterial({ color: 0xdad6c8, roughness: 0.7 });

        this.addBox([width, 0.2, length], [0, -0.1, centerZ], concrete);
        this.addBox([width, 0.16, length], [0, 2.85, centerZ], concrete);

        for (const side of [-1, 1]) {
            const wallX = side * (hallHalfWidth + 0.08);
            const fillerX = side * (halfDoor + sideWidth / 2);
            this.addBox([0.16, 2.8, length], [wallX, 1.4, centerZ], concrete, true);
            this.addBox([sideWidth, 2.8, 0.16], [fillerX, 1.4, doorZ], concrete, true);
            this.addBox([0.06, 2.16, 0.2], [side * 0.53, 1.08, doorZ], trim);
        }

        this.addBox([1, 0.7, 0.16], [0, 2.45, doorZ], concrete);
        this.addBox([1.12, 0.06, 0.2], [0, 2.13, doorZ], trim);
        this.entryDoorway = this.addCollider(-halfDoor, halfDoor, doorZ - 0.07, doorZ + 0.07);

        this.entryHinge = this.doorModel.clone(true);
        this.entryHinge.position.set(-0.49, 0, doorZ);
        this.entryHinge.rotation.set(0, 0, 0);
        this.entryHinge.scale.x = -1;
        this.group.add(this.entryHinge);
        this.entryDoor = this.entryHinge;

        const data = {
            interactable: true,
            id: 'roof-exit',
            label: 'Open roof door',
            onInteract: () => this.useEntryDoor(),
        };

        this.entryDoor.userData = data;
        this.entryHinge.traverse((object) => {
            if (object.isMesh) object.userData = data;
        });
    }

    start() {
        this.group.visible = true;
    }

    useEntryDoor() {
        if (this.entryDoorState === 'closed') {
            this.entryDoorState = 'opening';
            this.entryDoor.userData.label = 'Opening roof door';
        } else if (this.entryDoorState === 'locked') {
            this.dialogue.show(
                ['The door locked behind me. I need to find a key.'],
                'ROOF',
                'INSPECT'
            );
        }
    }

    update(delta) {
        this.updateWindowClimb(delta);
        this.arrivalElevator.update(delta);
        this.arrivalDoorway.solid = this.arrivalElevator.doorState !== 'open';

        const rotationStep = 3 * delta;

        const restroom = this.restroomDoor;
        if (restroom.opening) {
            const openAngle = -Math.PI;
            restroom.door.rotation.y = Math.max(openAngle, restroom.door.rotation.y - rotationStep);

            if (restroom.door.rotation.y === openAngle) {
                restroom.opening = false;
                restroom.collider.box.setFromObject(restroom.door);
                restroom.door.traverse((object) => {
                    if (object.isMesh) object.userData.interactable = false;
                });
            }
        }

        if (this.entryDoorState === 'opening') {
            this.entryHinge.rotation.y = Math.max(
                -Math.PI / 2,
                this.entryHinge.rotation.y - rotationStep
            );

            if (this.entryHinge.rotation.y === -Math.PI / 2) {
                this.entryDoorState = 'open';
                this.entryDoorway.solid = false;
                this.entryDoor.userData.label = 'Roof door is open';
            }
        }

        const clearOfDoor = this.player.position.z < this.entryDoorZ - this.player.radius - 0.15;

        // Re-enable when the roof key puzzle is complete.
        if (this.lockEntranceEnabled && this.entryDoorState === 'open' && clearOfDoor) {
            this.entryDoorState = 'closing';
            this.entryDoorway.solid = true;
            this.entryDoor.userData.label = 'Roof door is closing';
        }

        if (this.entryDoorState === 'closing') {
            this.entryHinge.rotation.y = Math.min(0, this.entryHinge.rotation.y + rotationStep);

            if (this.entryHinge.rotation.y === 0) {
                this.entryDoorState = 'locked';
                this.entryDoor.userData.label = 'Try locked roof door';
            }
        }
    }

    addCollider(minX, maxX, minZ, maxZ) {
        const collider = {
            box: new THREE.Box3(
                new THREE.Vector3(minX, 0, minZ),
                new THREE.Vector3(maxX, this.arrivalElevator.height, maxZ)
            ),
            solid: true,
        };

        this.colliders.push(collider);
        return collider;
    }

    addBox(size, position, material, solid = false) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
        mesh.position.set(...position);
        this.group.add(mesh);

        if (solid) {
            this.colliders.push({
                box: new THREE.Box3().setFromObject(mesh),
                solid: true,
            });
        }

        return mesh;
    }
}
