import * as THREE from 'three';
import { addRoofChair } from '../roof_chair.js';
import { makeInteractable } from '../interactable.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { addStairs, getStairElevation } from '../architecture/stairs.js';
import { addNightSky } from '../environment/night_sky.js';

export class RoofLevel {
    constructor({ dialogue, elevator, player, doorModel, inventory, onStairsExit }) {
        this.doorModel = doorModel;
        this.dialogue = dialogue;
        this.arrivalElevator = elevator;
        this.player = player;
        this.inventory = inventory;
        this.onStairsExit = onStairsExit;
        this.group = new THREE.Group();
        this.group.visible = false;
        this.colliders = [];
        this.entryDoorState = 'closed';
        this.entryDoorUnlocked = false;
        addNightSky(this.group);

        const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(160, 160),
            new THREE.MeshBasicMaterial({ color: 0x10131a })
        );

        ground.rotation.x = -Math.PI / 2;
        ground.position.set(0, -8, 5);
        this.group.add(ground);

        const wallMap = new THREE.TextureLoader().load(
            import.meta.env.BASE_URL + 'textures/wallpaint.jpg'
        );
        wallMap.colorSpace = THREE.SRGBColorSpace;
        wallMap.wrapS = THREE.MirroredRepeatWrapping;
        wallMap.wrapT = THREE.MirroredRepeatWrapping;

        this.wallPaint = new THREE.MeshStandardMaterial({
            map: wallMap,
            roughness: 0.95,
        });

        const entrywayMaterial = new THREE.MeshStandardMaterial({
            color: 0x42454d,
            roughness: 0.95,
        });

        const roofDoorZ = 5.9;
        const cabFrontZ = 9.1;
        const halfDoor = elevator.doorWidth / 2;
        const wallWidth = 7 - halfDoor;

        const concreteMap = new THREE.TextureLoader().load(
            import.meta.env.BASE_URL + 'textures/concrete.jpg'
        );
        concreteMap.colorSpace = THREE.SRGBColorSpace;
        concreteMap.wrapS = THREE.RepeatWrapping;
        concreteMap.wrapT = THREE.RepeatWrapping;
        concreteMap.repeat.set(3.5, 3);

        const roofFloorMaterial = new THREE.MeshStandardMaterial({
            map: concreteMap,
            roughness: 0.95,
        });

        this.addBox([14, 0.2, 12], [0, -0.1, 0], roofFloorMaterial);

        for (const x of [-6.9, 6.9]) {
            this.addBox([0.2, 1.2, 12], [x, 0.6, 0], entrywayMaterial, true);
        }

        this.addBox([14, 1.2, 0.2], [0, 0.6, -5.9], entrywayMaterial, true);

        for (const side of [-1, 1]) {
            const x = side * (halfDoor + wallWidth / 2);
            this.addBox([wallWidth, 1.2, 0.2], [x, 0.6, roofDoorZ], entrywayMaterial, true);
        }

        this.addArrivalElevator(cabFrontZ);
        this.entrywayMaterial = entrywayMaterial;
        this.addEntryway(roofDoorZ, cabFrontZ, entrywayMaterial);
        this.addRoofLayout();

        this.chair = addRoofChair({
            group: this.group,
            colliders: this.colliders,
            player: this.player,
            inventory,
            dialogue,
        });

        const officeChair = this.chair.clone(true);
        officeChair.position.set(-4.5, 0, 2.97);
        officeChair.rotation.y = Math.PI;

        officeChair.traverse((object) => {
            object.userData = {};
        });

        this.group.add(officeChair);
        this.colliders.push({
            box: new THREE.Box3().setFromObject(officeChair),
            solid: true,
        });

        const deskX = -5.1;
        const deskZ = 0.92;

        const deskWood = new THREE.MeshStandardMaterial({
            color: 0x8b6547,
            roughness: 0.72,
        });

        const deskMetal = new THREE.MeshStandardMaterial({
            color: 0x3b4146,
            roughness: 0.5,
            metalness: 0.4,
        });

        this.addBox([0.66, 0.06, 1.3], [deskX, 0.77, deskZ], deskWood, true);

        for (const xOffset of [-0.27, 0.27]) {
            for (const zOffset of [-0.57, 0.57]) {
                this.addBox(
                    [0.06, 0.74, 0.06],
                    [deskX + xOffset, 0.37, deskZ + zOffset],
                    deskMetal,
                    true
                );
            }
        }

        const deskChair = officeChair.clone(true);
        deskChair.position.set(-6.0, 0, deskZ);

        const doorYaw = Math.atan2(-2.25 - deskChair.position.x, 1.65 - deskChair.position.z);
        deskChair.rotation.set(0, doorYaw, 0);

        this.group.add(deskChair);
        this.colliders.push({
            box: new THREE.Box3().setFromObject(deskChair),
            solid: true,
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

        const exteriorMaterial = (face) =>
            Array.from({ length: 6 }, (_, i) => (i === face ? this.wallPaint : wall));

        const wallAcross = (x1, x2, z, bottom = 0, top = height) => {
            let material = wall;
            if (z === back) {
                material = exteriorMaterial(5);
            } else if (z === officeFront || (z === middle && x1 === restroomWall)) {
                material = exteriorMaterial(4);
            }

            this.addBox(
                [x2 - x1, top - bottom, thickness],
                [(x1 + x2) / 2, (bottom + top) / 2, z],
                material,
                bottom === 0
            );
        };

        const wallAlong = (z1, z2, x, bottom = 0) => {
            const face = x === outerLeft || x === restroomWall ? 1 : 0;

            this.addBox(
                [thickness, height - bottom, z2 - z1],
                [x, (height + bottom) / 2, (z1 + z2) / 2],
                exteriorMaterial(face),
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
        this.officeDoor = frontOffice;
        const openOffice = () => {
            if (frontOffice.opening || frontOffice.opened) return;
            frontOffice.opening = true;
            frontOffice.targetAngle = frontOffice.door.rotation.y - Math.PI / 2;
        };
        makeInteractable(frontOffice.door, {
            kind: 'door',
            id: 'roof-office-door',
            label: 'Open office door',
            onInteract: () => {
                if (this.player.position.x < officeWall) openOffice();
                else this.dialogue.show(['Use the BruinCard reader.'], 'DOOR', 'SYSTEM');
            },
        });
        const reader = new THREE.Group();
        reader.position.set(officeWall + 0.13, 1.15, 2.35);
        reader.rotation.y = Math.PI / 2;
        const housing = new THREE.Mesh(
            new THREE.BoxGeometry(0.085, 0.15, 0.035),
            new THREE.MeshStandardMaterial({ color: 0x090909, roughness: 0.65 })
        );
        const led = new THREE.Mesh(
            new THREE.BoxGeometry(0.012, 0.012, 0.005),
            new THREE.MeshStandardMaterial({ color: 0x444444, emissive: 0x000000 })
        );
        led.position.set(0.026, 0.052, 0.02);
        reader.add(housing, led);
        this.group.add(reader);
        frontOffice.readerLight = led;
        frontOffice.readerUntil = 0;
        const scanOffice = () => {
            if (this.player.position.x < officeWall) return;
            const accepted = this.accessControl?.scan('professor_office') ?? false;
            const color = accepted ? 0x33ff66 : 0xff3333;
            led.material.color.setHex(color);
            led.material.emissive.setHex(color);
            frontOffice.readerUntil = performance.now() + 1200;
            if (accepted) openOffice();
        };
        for (const mesh of [housing, led]) {
            makeInteractable(mesh, {
                kind: 'cardReader',
                id: 'roof-office-reader',
                label: 'Scan BruinCard',
                onInteract: scanOffice,
            });
        }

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

        const officeX = (outerLeft + officeWall) / 2;
        const officeZ = (middle + officeFront) / 2;
        const officePanel = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0xe8f4ff,
            emissiveIntensity: 1.5,
        });

        for (const offset of [-1.6, 1.6]) {
            this.addBox([0.3, 0.05, 1.4], [officeX + offset, height - 0.025, officeZ], officePanel);
        }

        const officeLight = new THREE.PointLight(0xe6f2ff, 10, 4.5, 1.5);
        officeLight.position.set(officeX, height - 0.5, officeZ);
        this.group.add(officeLight);

        const exerciseMap = new THREE.TextureLoader().load(
            import.meta.env.BASE_URL + 'textures/exercise.jpg'
        );
        exerciseMap.colorSpace = THREE.SRGBColorSpace;

        const boardX = -5.89;
        const boardY = 1.35;

        this.addBox(
            [1.14, 0.8, 0.036],
            [boardX, boardY, officeFront - 0.1],
            new THREE.MeshStandardMaterial({ color: 0x70777d, roughness: 0.45 })
        );

        const boardFace = new THREE.Mesh(
            new THREE.PlaneGeometry(1.08, 0.74),
            new THREE.MeshStandardMaterial({ map: exerciseMap, roughness: 0.8 })
        );
        boardFace.position.set(boardX, boardY, officeFront - 0.12);
        boardFace.rotation.y = Math.PI;
        this.group.add(boardFace);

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

        const restroomX = (restroomWall + outerRight) / 2;
        const restroomZ = (back + middle) / 2;

        const restroomPanel = officePanel.clone();
        restroomPanel.emissiveIntensity = officePanel.emissiveIntensity * 0.35;

        for (const offset of [-1.6, 1.6]) {
            this.addBox(
                [0.3, 0.05, 1.4],
                [restroomX + offset, height - 0.025, restroomZ],
                restroomPanel
            );
        }

        const restroomLight = officeLight.clone();
        restroomLight.intensity = officeLight.intensity * 0.25;
        restroomLight.position.set(restroomX, height - 0.5, restroomZ);
        this.group.add(restroomLight);

        this.addRestroomInterior({
            right: outerRight - thickness / 2,
            back: back + thickness / 2,
            front: middle - thickness / 2,
        });

        this.addRestroomTiles({
            left: restroomWall + thickness / 2,
            right: outerRight - thickness / 2,
            back: back + thickness / 2,
            front: middle - thickness / 2,
            height,
            doorBack: -3.3,
            doorFront: -2.3,
            doorHeight: 2.1,
        });

        this.addRoofMesh([
            [restroomWall, middle],
            [restroomWall, meshFront],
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
                chair.parent === this.group &&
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
        const landingZ = windowZ + (goingInside ? -1.25 : 1.9);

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
            player.posture = 'standing';
            this.climbingWindow = false;
        }
    }

    addRestroomKey(keyModel, keyIcon, inventory) {
        const key = keyModel.clone(true);
        key.position.set(2.39, 1.72, -1.94);
        key.rotation.set(0, Math.PI / 2, -Math.PI / 2, 'YXZ');
        key.visible = true;

        this.addBox(
            [0.085, 0.04, 0.04],
            [2.365, 1.72, -1.94],
            new THREE.MeshStandardMaterial({ color: 0x383a3b, roughness: 0.8 })
        );

        const hitbox = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.2, 0.13),
            new THREE.MeshBasicMaterial({ visible: false })
        );
        hitbox.position.set(0.115, 0, 0.015);
        key.add(hitbox);

        makeInteractable(key, {
            kind: 'roofKey',
            id: 'roof-key',
            label: 'Pick up roof key',
            onInteract: () => {
                const added = inventory.addItem({
                    id: 'roof-key',
                    name: 'Roof Key',
                    type: 'key',
                    icon: keyIcon,
                });

                if (!added) {
                    this.dialogue.show(['My hotbar is full.'], 'ROOF', 'INSPECT');
                    return;
                }

                key.removeFromParent();
            },
        });

        this.group.add(key);
    }

    addRestroomInterior({ right, back, front }) {
        const partition = new THREE.MeshStandardMaterial({
            color: 0x495b5d,
            roughness: 0.85,
        });
        const stallDoor = new THREE.MeshStandardMaterial({
            color: 0x607477,
            roughness: 0.8,
        });
        const metal = new THREE.MeshStandardMaterial({
            color: 0x90979a,
            metalness: 0.55,
            roughness: 0.4,
        });

        const stallFront = 4.1;
        const stallSide = -3.55;
        const stallHeight = 2.15;
        const stallDoorZ = (back + stallSide) / 2;
        const halfDoor = 0.43;

        const addStallFront = (z1, z2) => {
            this.addBox(
                [0.1, stallHeight, z2 - z1],
                [stallFront, stallHeight / 2, (z1 + z2) / 2],
                partition,
                true
            );
        };

        addStallFront(back, stallDoorZ - halfDoor);
        addStallFront(stallDoorZ + halfDoor, stallSide);

        this.addBox(
            [right - stallFront, stallHeight, 0.1],
            [(stallFront + right) / 2, stallHeight / 2, stallSide],
            partition,
            true
        );

        this.addBox([0.08, 1.9, 0.86], [stallFront, 1.12, stallDoorZ], stallDoor, true);
        this.addBox([0.1, 0.055, 0.15], [stallFront - 0.065, 1.06, stallDoorZ + 0.28], metal);

        const basinX = right - 0.4;
        const basinZ = front - 1.27;
        const basin = new THREE.MeshStandardMaterial({ color: 0xb8b6a8, roughness: 0.8 });
        const cover = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.91 });

        this.addBox([0.52, 0.8, 1.08], [basinX, 0.4, basinZ], basin);
        this.addBox([0.74, 0.42, 1.44], [basinX, 0.95, basinZ], cover, true);

        const noticeMap = new THREE.TextureLoader().load(
            import.meta.env.BASE_URL + 'textures/out_of_order.png'
        );
        noticeMap.colorSpace = THREE.SRGBColorSpace;

        const notice = new THREE.Mesh(
            new THREE.PlaneGeometry(0.56, 0.39),
            new THREE.MeshBasicMaterial({ map: noticeMap })
        );
        notice.position.set(basinX - 0.372, 0.95, basinZ);
        notice.rotation.y = -Math.PI / 2;
        this.group.add(notice);

        this.addBox([0.024, 1.16, 1.21], [right - 0.018, 1.75, basinZ], metal);

        const mirror = new Reflector(new THREE.PlaneGeometry(1.12, 1.07), {
            color: 0xbfc8cc,
            textureWidth: 512,
            textureHeight: 512,
        });
        mirror.position.set(right - 0.04, 1.75, basinZ);
        mirror.rotation.y = -Math.PI / 2;
        this.group.add(mirror);
    }

    addRestroomTiles({ left, right, back, front, height, doorBack, doorFront, doorHeight }) {
        const map = new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'textures/tile.jpg');
        map.colorSpace = THREE.SRGBColorSpace;
        map.wrapS = THREE.RepeatWrapping;
        map.wrapT = THREE.RepeatWrapping;

        const material = new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
        const tileSize = 0.2;

        material.onBeforeCompile = (shader) => {
            shader.uniforms.uTileScale = { value: 1 / tileSize };

            const tiledMap = THREE.ShaderChunk.map_fragment.replace(
                'texture2D( map, vMapUv )',
                'texture2D( map, vMapUv * uTileScale )'
            );

            shader.fragmentShader = shader.fragmentShader
                .replace(
                    '#include <map_pars_fragment>',
                    '#include <map_pars_fragment>\nuniform float uTileScale;'
                )
                .replace('#include <map_fragment>', tiledMap);
        };

        const inset = 0.002;
        const quarterTurn = Math.PI / 2;
        const width = right - left;
        const depth = front - back;
        const centerX = (left + right) / 2;
        const centerZ = (back + front) / 2;

        const addSurface = (
            surfaceWidth,
            surfaceHeight,
            position,
            rotationX = 0,
            rotationY = 0,
            uOffset = 0,
            vOffset = 0
        ) => {
            const geometry = new THREE.PlaneGeometry(surfaceWidth, surfaceHeight);
            const uv = geometry.attributes.uv;

            for (let i = 0; i < uv.count; i++) {
                uv.setXY(
                    i,
                    uv.getX(i) * surfaceWidth + uOffset,
                    uv.getY(i) * surfaceHeight + vOffset
                );
            }

            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.set(...position);
            mesh.rotation.set(rotationX, rotationY, 0);
            this.group.add(mesh);
        };

        addSurface(width, depth, [centerX, inset, centerZ], -quarterTurn);
        addSurface(width, depth, [centerX, height - inset, centerZ], quarterTurn);
        addSurface(width, height, [centerX, height / 2, back + inset]);
        addSurface(width, height, [centerX, height / 2, front - inset], 0, Math.PI);
        addSurface(depth, height, [right - inset, height / 2, centerZ], 0, -quarterTurn);

        const addDoorWallSection = (z1, z2, bottom) => {
            addSurface(
                z2 - z1,
                height - bottom,
                [left + inset, (height + bottom) / 2, (z1 + z2) / 2],
                0,
                quarterTurn,
                front - z2,
                bottom
            );
        };

        addDoorWallSection(back, doorBack, 0);
        addDoorWallSection(doorFront, front, 0);
        addDoorWallSection(doorBack, doorFront, doorHeight);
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

    addEntryway(doorZ, cabFrontZ, entrywayMaterial) {
        this.entryDoorZ = doorZ;
        const hallHalfWidth = this.arrivalElevator.doorWidth / 2;
        const halfDoor = 0.5;
        const sideWidth = hallHalfWidth - halfDoor;
        const length = cabFrontZ - doorZ;
        const centerZ = (cabFrontZ + doorZ) / 2;
        const width = 2 * hallHalfWidth + 0.32;
        const trim = new THREE.MeshStandardMaterial({ color: 0xdad6c8, roughness: 0.7 });

        this.addBox([width, 0.2, length], [0, -0.1, centerZ], entrywayMaterial);
        this.addBox([width, 0.16, length], [0, 2.85, centerZ], entrywayMaterial);

        for (const side of [-1, 1]) {
            const wallX = side * (hallHalfWidth + 0.08);
            const fillerX = side * (halfDoor + sideWidth / 2);
            if (side === -1) {
                this.addBox([0.16, 2.8, length], [wallX, 1.4, centerZ], entrywayMaterial, true);
            }
            this.addBox([sideWidth, 2.8, 0.16], [fillerX, 1.4, doorZ], entrywayMaterial, true);
            this.addBox([0.06, 2.16, 0.2], [side * 0.53, 1.08, doorZ], trim);
        }

        // Replaced by the integrated stairwell network.
        this.integratedStairPosition = {
            x: hallHalfWidth,
            y: 0,
            z: (doorZ + cabFrontZ) / 2
        };


        this.addBox([1, 0.7, 0.16], [0, 2.45, doorZ], entrywayMaterial);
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

    addExitStairs(doorZ, cabFrontZ, hallHalfWidth, material) {
        const centerZ = (doorZ + cabFrontZ) / 2;
        const halfWidth = 0.8;
        const startX = hallHalfWidth;
        const endX = startX + 2.4;
        const backX = endX + 0.9;
        const landingY = -0.96;
        const stairWidth = halfWidth * 2;
        const wallX = hallHalfWidth + 0.08;

        for (const [from, to] of [
            [doorZ, centerZ - halfWidth],
            [centerZ + halfWidth, cabFrontZ],
        ]) {
            this.addBox([0.16, 2.8, to - from], [wallX, 1.4, (from + to) / 2], material, true);
        }

        const length = backX - startX;
        const centerX = (startX + backX) / 2;
        const wallHeight = 2.8 - landingY;
        const wallY = (2.8 + landingY) / 2;

        for (const side of [-1, 1]) {
            const z = centerZ + side * (halfWidth + 0.08);
            this.addBox([length, wallHeight, 0.16], [centerX, wallY, z], material, true);
        }

        this.addBox([0.16, wallHeight, stairWidth + 0.32], [backX, wallY, centerZ], material, true);
        this.addBox([length, 0.16, stairWidth + 0.32], [centerX, 2.85, centerZ], material);
        this.addBox(
            [backX - endX, 0.2, stairWidth],
            [(endX + backX) / 2, landingY - 0.1, centerZ],
            material
        );

        this.exitStairs = {
            id: 'roof-exit-stairs',
            start: [startX, centerZ],
            end: [endX, centerZ],
            width: stairWidth,
            startElevation: 0,
            endElevation: landingY,
            steps: 6,
        };
        addStairs(this.group, this.exitStairs, material);

        const light = new THREE.PointLight(0xe9d7b8, 10, 5);
        light.position.set(endX, 2.25, centerZ);
        this.group.add(light);
    }

    updateExitStairs() {
        const { x, z } = this.player.position;
        const stairs = this.exitStairs;
        const onLanding = x >= stairs.end[0] && Math.abs(z - stairs.end[1]) < stairs.width / 2;
        const elevation = onLanding ? stairs.endElevation : getStairElevation(stairs, x, z);

        if (elevation !== null || this.player.groundY < 0) {
            this.player.groundY = elevation ?? 0;
            this.player.position.y = this.player.groundY;
            this.player.camera.position.y = this.player.groundY + this.player.eyeHeight;
        }

        if (onLanding && this.entryDoorUnlocked && x >= stairs.end[0] + 0.3) {
            this.onStairsExit();
        }
    }

    start() {
        this.group.visible = true;
    }

    useEntryDoor() {
        if (this.entryDoorState === 'locked') {
            if (!this.inventory.hasItem('roof-key')) {
                this.dialogue.show(
                    ['The door locked behind me. I need to find a key.'],
                    'ROOF',
                    'INSPECT'
                );
                return;
            }

            this.entryDoorUnlocked = true;
            this.inventory.removeItemById('roof-key');
        } else if (this.entryDoorState !== 'closed') {
            return;
        }

        this.entryDoorState = 'opening';
        this.entryDoor.userData.label = 'Opening roof door';
    }

    update(delta) {
        this.updateWindowClimb(delta);
        this.arrivalElevator.update(delta);
        this.arrivalDoorway.solid = this.arrivalElevator.doorState !== 'open';

        const rotationStep = 3 * delta;

        const office = this.officeDoor;
        if (office?.readerLight) {
            const material = office.readerLight.material;
            const remaining = office.readerUntil - performance.now();
            if (remaining > 0) {
                material.emissiveIntensity = Math.floor(remaining / 125) % 2 ? 2.5 : 0.1;
            } else {
                material.color.setHex(0x444444);
                material.emissive.setHex(0x000000);
                material.emissiveIntensity = 0;
            }
        }
        if (office?.opening) {
            office.door.rotation.y = Math.max(
                office.targetAngle,
                office.door.rotation.y - rotationStep
            );
            if (office.door.rotation.y === office.targetAngle) {
                office.opening = false;
                office.opened = true;
                office.collider.solid = false;
            }
        }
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

        if (this.entryDoorState === 'open' && clearOfDoor && !this.entryDoorUnlocked) {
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

        // Legacy staircase disabled.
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
        if (Array.isArray(material) && material.includes(this.wallPaint)) {
            const { position: vertices, normal: normals, uv } = mesh.geometry.attributes;

            for (let i = 0; i < uv.count; i++) {
                const x = vertices.getX(i) + position[0];
                const y = vertices.getY(i) + position[1];
                const z = vertices.getZ(i) + position[2];
                const u = Math.abs(normals.getX(i)) > 0.5 ? z : x;
                const v = Math.abs(normals.getY(i)) > 0.5 ? z : y;
                uv.setXY(i, u / 3, v / 2.25);
            }
        }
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
