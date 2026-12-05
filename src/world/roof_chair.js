import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeInteractable } from './interactable.js';

function makeChairIcon() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;

  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = '#c1c8ce';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(17, 57);
  ctx.lineTo(21, 21);
  ctx.moveTo(47, 57);
  ctx.lineTo(43, 21);
  ctx.moveTo(25, 57);
  ctx.lineTo(26, 40);
  ctx.moveTo(39, 57);
  ctx.lineTo(38, 40);
  ctx.stroke();

  ctx.fillStyle = '#aca095';
  ctx.beginPath();
  ctx.roundRect(17, 7, 30, 21, 4);
  ctx.roundRect(13, 33, 38, 9, 3);
  ctx.fill();

  return canvas.toDataURL();
}

export function addRoofChair({ group, colliders, player, inventory, dialogue }) {
  const chair = new THREE.Group();
  chair.scale.setScalar(1.20);
  chair.position.set(0, 0, 0);
  chair.rotation.y = 0.25;
  group.add(chair);

  const steel = new THREE.MeshStandardMaterial({
    color: 0x51585d,
    roughness: 0.46,
    metalness: 0.55
  });

  const vinyl = new THREE.MeshStandardMaterial({
    color: 0x9d9189,
    roughness: 0.85
  });

  const up = new THREE.Vector3(0, 1, 0);

  function addTube(start, end) {
    const from = new THREE.Vector3(...start);
    const to = new THREE.Vector3(...end);
    const direction = to.clone().sub(from);

    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, direction.length(), 10),
      steel
    );

    tube.position.copy(from).lerp(to, 0.5);
    tube.quaternion.setFromUnitVectors(up, direction.normalize());
    chair.add(tube);
  }

  for (const side of [-1, 1]) {
    const x = side * 0.194;
    const front = [x, 0.43, 0.173];
    const back = [x, 0.43, -0.172];

    addTube([side * 0.222, 0.012, 0.212], front);
    addTube([side * 0.221, 0.012, -0.228], back);
    addTube(front, back);
    addTube(back, [side * 0.173, 0.815, -0.246]);
  }

  addTube([-0.194, 0.43, 0.173], [0.194, 0.43, 0.173]);
  addTube([-0.194, 0.43, -0.172], [0.194, 0.43, -0.172]);

  const seat = new THREE.Mesh(
    new RoundedBoxGeometry(0.44, 0.41, 0.12, 3, 0.036).scale(1, 1, 0.34),
    vinyl
  );
  seat.rotation.x = -Math.PI / 2;
  seat.position.set(0, 0.454, 0.012);
  chair.add(seat);

  const backrest = new THREE.Mesh(
    new RoundedBoxGeometry(0.40, 0.265, 0.12, 3, 0.036).scale(1, 1, 0.30),
    vinyl
  );
  backrest.rotation.x = -0.13;
  backrest.position.set(0, 0.73, -0.222);
  chair.add(backrest);

  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.9, 0.54),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.y = 0.45;
  chair.add(hitbox);

  const collider = {
    box: new THREE.Box3().setFromObject(chair),
    solid: true
  };
  colliders.push(collider);
  let currentColliders = colliders;
  chair.placementTargets = [
    { group, colliders }
  ];

  const item = {
    id: 'roof-chair',
    name: 'Chair',
    type: 'tool',
    icon: makeChairIcon()
  };

  function putDownChair(event) {
    if (event.code !== 'KeyF' || event.repeat || dialogue.active) return;

    if (!document.pointerLockElement) return;

    const target = chair.placementTargets.find(
      target => target.group.visible
    );

    if (!target) return;
    if (inventory.getSelectedItem()?.id !== item.id) return;

    const focused = document.activeElement;
    if (focused?.matches('input, textarea') || focused?.isContentEditable) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const { position, groundY, yaw } = player;

    target.group.add(chair);
    chair.position.set(
      position.x - 1.25 * Math.sin(yaw),
      groundY,
      position.z - 1.25 * Math.cos(yaw)
    );
    chair.position.copy(
      target.group.worldToLocal(chair.position.clone())
    );
    chair.rotation.y = yaw;
    chair.updateWorldMatrix(true, true);

    const dropBox = new THREE.Box3().setFromObject(chair);
    const pathBox = dropBox.clone().expandByPoint(position);
    if (player.colliders.some(other =>
      other !== collider &&
      other.solid &&
      other.box.intersectsBox(pathBox)
    )) {
      dialogue.show(['I need more room to put the chair down.'], 'ROOF', 'INSPECT');
      return;
    }

    const oldIndex = currentColliders.indexOf(collider);
    if (oldIndex !== -1) currentColliders.splice(oldIndex, 1);

    currentColliders = target.colliders;
    if (!currentColliders.includes(collider)) {
      currentColliders.push(collider);
    }

    if (!player.colliders.includes(collider)) {
      player.colliders.push(collider);
    }

    inventory.removeItemById(item.id);
    chair.visible = true;
    collider.box.copy(dropBox);
    collider.solid = true;
    window.removeEventListener('keydown', putDownChair, true);
  }

  function pickupChair() {
    if (!chair.visible) return false;

    if (!inventory.addItem(item)) {
      dialogue.show(['My hotbar is full.'], 'ROOF', 'INSPECT');
      return false;
    }

    chair.visible = false;
    collider.solid = false;

    window.addEventListener('keydown', putDownChair, true);
    return true;
  }

  chair.pickup = pickupChair;

  makeInteractable(chair, {
    id: 'roof-chair',
    label: 'Pick up chair',
    onInteract: pickupChair
  });

  return chair;
}