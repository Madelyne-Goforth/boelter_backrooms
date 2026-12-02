import * as THREE from 'three';
import { addRoofChair } from './roof_chair.js';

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
      roughness: 0.95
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

    addRoofChair({
      group: this.group,
      colliders: this.colliders,
      player: this.player,
      inventory,
      dialogue
    });

    const chairLight = new THREE.PointLight(0xc9d5e9, 12, 5);
    chairLight.position.set(0.7, 2.0, 1.4);
    this.group.add(chairLight);

    this.group.add(new THREE.HemisphereLight(0x9eafd9, 0x202126, 0.42));

    const entryLight = new THREE.PointLight(0xe9d7b8, 14, 7);
    entryLight.position.set(0, 2.5, 7.5);
    this.group.add(entryLight);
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

    this.arrivalDoorway = this.addCollider(
      -halfDoor, halfDoor, frontZ - 0.1, frontZ + 0.1
    );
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
      onInteract: () => this.useEntryDoor()
    };

    this.entryDoor.userData = data;
    this.entryHinge.traverse(object => {
      if (object.isMesh) object.userData = data;
    });
  }

  start() {
    const cab = this.arrivalElevator;
    this.group.add(cab.group);
    cab.group.position.copy(this.spawn);
    cab.group.rotation.set(0, Math.PI, 0);
    cab.group.visible = true;
    cab.controls.setFloor(9);

    cab.controls.group.traverse(object => {
      if (object.userData.interactable === true) {
        object.userData.interactable = false;
      }
    });

    cab.doorProgress = 0;
    cab.doorState = 'closed';
    cab.update(0);
    cab.openDoors();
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
    this.arrivalElevator.update(delta);
    this.arrivalDoorway.solid = this.arrivalElevator.doorState !== 'open';

    const rotationStep = 3 * delta;

    if (this.entryDoorState === 'opening') {
      this.entryHinge.rotation.y = Math.max(
        -Math.PI / 2, this.entryHinge.rotation.y - rotationStep
      );

      if (this.entryHinge.rotation.y === -Math.PI / 2) {
        this.entryDoorState = 'open';
        this.entryDoorway.solid = false;
        this.entryDoor.userData.label = 'Roof door is open';
      }
    }

    const clearOfDoor = this.player.position.z <
      this.entryDoorZ - this.player.radius - 0.15;

    if (this.entryDoorState === 'open' && clearOfDoor) {
      this.entryDoorState = 'closing';
      this.entryDoorway.solid = true;
      this.entryDoor.userData.label = 'Roof door is closing';
    }

    if (this.entryDoorState === 'closing') {
      this.entryHinge.rotation.y = Math.min(
        0, this.entryHinge.rotation.y + rotationStep
      );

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
      solid: true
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
        solid: true
      });
    }

    return mesh;
  }
}