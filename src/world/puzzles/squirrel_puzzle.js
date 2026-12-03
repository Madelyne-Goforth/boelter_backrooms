import * as THREE from 'three';

export const COMPUTER_CODE = '174A';

const svg = (body) =>
  'data:image/svg+xml;utf8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>`
  );

const PAPER_ICON = svg(
  '<rect x="14" y="8" width="36" height="48" rx="2" fill="#f4f1e6" stroke="#888"/>' +
  '<path d="M20 20h24M20 28h24M20 36h18" stroke="#666" stroke-width="2"/>'
);

const JAR_ICON = svg(
  '<rect x="16" y="14" width="32" height="8" rx="2" fill="#c0392b"/>' +
  '<rect x="14" y="22" width="36" height="32" rx="5" fill="#c98f4a"/>' +
  '<rect x="20" y="32" width="24" height="12" fill="#f4e3c0"/>'
);

const BUCKET_LINES = [
  ['Just old paint rags.'],
  ['Empty.'],
  ['You dig under some rags and find a jar of peanut butter.', 'Added to your inventory.'],
  ['Weird chemicals. Oops.']
];
const JAR_BUCKET = 2;

export class SquirrelPuzzle {
  constructor({
    floor,
    lockerLevel,
    player,
    inventory,
    dialogue,
    camera,
    bucketPosition = [-32.5, 0, 5.0],
    paperLocalPosition = [-0.31, 0.09, 0.05]
  }) {
    this.floor = floor;
    this.lockerLevel = lockerLevel;
    this.player = player;
    this.inventory = inventory;
    this.dialogue = dialogue;
    this.camera = camera;
    this.squirrel = floor.squirrel;

    this.phase = 'waiting';
    this.jar = null;
    this.jarTaken = false;
    this.pending = null;

    this.makePaper(paperLocalPosition);
    this.makeBuckets(bucketPosition);
    this.makeSquirrelInteractable();

    this.squirrel.onStolen = () => this.onStolen();

    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyE' || e.repeat) return;
      if (this.dialogue.active) return;
      const item = this.inventory.getSelectedItem();
      if (!item) return;
      if (item.id === 'peanut-butter') this.placeJar();
      if (item.id === 'paper') this.readPaper();
    });
  }

  say(lines, speaker = 'YOU', type = 'INSPECT') {
    if (this.dialogue.active) {
      clearTimeout(this.pending);
      this.pending = setTimeout(() => this.say(lines, speaker, type), 250);
      return;
    }
    this.dialogue.show(lines, speaker, type);
  }

  makePaper(position) {
    this.paper = new THREE.Group();
    this.paper.position.set(...position);
    this.paper.rotation.y = 0.4;
    this.paper.visible = false;

    const sheet = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.004, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xf1eee0, roughness: 0.9 })
    );
    this.paper.add(sheet);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.15, 0.45),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.y = 0.05;
    this.paper.add(hit);

    this.paper.traverse((c) => {
      if (c.isMesh) {
        c.userData = {
          interactable: true,
          id: 'locker-paper',
          label: 'Take paper',
          onInteract: () => this.takePaper()
        };
      }
    });

    this.lockerLevel.objects.add(this.paper);
  }

  makeBuckets(position) {
    this.buckets = new THREE.Group();
    this.buckets.position.set(...position);

    const orange = new THREE.MeshStandardMaterial({ color: 0xe8660c, roughness: 0.6 });
    const rim = new THREE.MeshStandardMaterial({ color: 0xc4540a, roughness: 0.6 });
    const spots = [[0, 0], [0.45, -0.1], [0.15, -0.5], [0.6, -0.55]];

    spots.forEach(([x, z], i) => {
      const bucket = new THREE.Group();
      bucket.position.set(x, 0, z);

      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.38, 14), orange);
      body.position.y = 0.19;
      bucket.add(body);

      const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 14), rim);
      lip.position.y = 0.385;
      bucket.add(lip);

      bucket.traverse((c) => {
        if (c.isMesh) {
          c.userData = {
            interactable: true,
            id: `bucket-${i}`,
            label: 'Look in bucket',
            onInteract: () => this.openBucket(i)
          };
        }
      });

      this.buckets.add(bucket);
    });

    this.floor.group.add(this.buckets);
  }

  makeSquirrelInteractable() {
    this.squirrel.group.traverse((c) => {
      c.userData = {
        ...c.userData,
        interactable: true,
        id: 'squirrel',
        onInteract: () => this.interactSquirrel()
      };
    });
  }

  start() {
    if (this.phase !== 'waiting') return;
    this.phase = 'paperInLocker';
    this.paper.visible = true;
  }

  takePaper() {
    if (this.phase !== 'paperInLocker') return;

    const ok = this.inventory.addItem({
      id: 'paper',
      name: 'Crumpled Paper',
      type: 'note',
      icon: PAPER_ICON
    });

    if (!ok) {
      this.say(['Your hands are full.'], 'YOU', 'INSPECT');
      return;
    }

    this.paper.visible = false;
    this.phase = 'stealing';

    const local = this.playerLocal();
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    dir.y = 0;
    dir.normalize();

    const spawn = local.clone().addScaledVector(dir, -6);
    spawn.y = local.y;
    this.squirrel.startSteal(spawn);
  }

  onStolen() {
    this.inventory.removeItemById('paper');
    this.phase = 'stolen';

    const mouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.003, 0.07),
      new THREE.MeshStandardMaterial({ color: 0xf1eee0 })
    );
    mouth.position.set(0, -0.025, 0.1);
    mouth.rotation.x = 0.4;
    this.squirrel.model.head.add(mouth);
    this.mouthPaper = mouth;

    this.say([
      'A squirrel darts in and snatches the paper right out of your hands!',
      'You barely saw what was written on it.',
      'It will not let you get close. You need something to distract it.'
    ], 'YOU', 'THOUGHT');
  }

  openBucket(i) {
    if (this.phase === 'waiting' || this.phase === 'paperInLocker' || this.phase === 'stealing') {
      this.say(['Just some paint buckets.']);
      return;
    }

    if (i === JAR_BUCKET && !this.jarTaken) {
      const ok = this.inventory.addItem({
        id: 'peanut-butter',
        name: 'Peanut Butter',
        type: 'tool',
        icon: JAR_ICON
      });
      if (!ok) {
        this.say(['Your hands are full.']);
        return;
      }
      this.jarTaken = true;
      this.say(BUCKET_LINES[i]);
      return;
    }

    this.say(i === JAR_BUCKET ? ['Nothing else in here.'] : BUCKET_LINES[i]);
  }

  playerLocal() {
    const v = new THREE.Vector3(
      this.player.position.x,
      this.player.groundY,
      this.player.position.z
    );
    return this.floor.group.worldToLocal(v);
  }

  placeJar() {
    if (this.phase !== 'stolen' || this.jar) {
      this.say(['Better hold on to this for now.']);
      return;
    }

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    dir.y = 0;
    dir.normalize();

    const local = this.playerLocal().addScaledVector(dir, 1.3);

    const jar = new THREE.Group();
    jar.position.copy(local);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12),
      new THREE.MeshStandardMaterial({ color: 0xc98f4a })
    );
    body.position.y = 0.05;
    jar.add(body);

    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.025, 12),
      new THREE.MeshStandardMaterial({ color: 0xc0392b })
    );
    lid.position.y = 0.112;
    jar.add(lid);

    this.floor.group.add(jar);
    this.jar = jar;
    this.inventory.removeItemById('peanut-butter');
  }

  interactSquirrel() {
    if (this.phase === 'waiting' || this.phase === 'paperInLocker' || this.phase === 'stealing') {
      this.say(['A squirrel. It keeps its distance.']);
      return;
    }

    if (this.phase === 'stolen') {
      if (this.squirrel.state === 'eat') {
        this.recoverPaper();
      } else {
        this.say(['It bolts before you can grab it.']);
      }
    }
  }

  recoverPaper() {
    this.squirrel.model.head.remove(this.mouthPaper);
    this.mouthPaper = null;
    this.phase = 'recovered';

    this.inventory.addItem({
      id: 'paper',
      name: 'Crumpled Paper',
      type: 'note',
      icon: PAPER_ICON
    });

    this.floor.group.remove(this.jar);
    this.squirrel.runAway();

    this.say([
      'The squirrel is too busy with the peanut butter to notice.',
      'You take the paper back.'
    ], 'YOU', 'INSPECT');

    setTimeout(() => this.readPaper(), 1200);
  }

  readPaper() {
    if (this.phase !== 'recovered') return;
    this.say([
      'Messy ballpoint handwriting:',
      `PASSWORD: ${COMPUTER_CODE}`
    ], 'PAPER', 'INSPECT');
  }

  update() {
    if (this.phase === 'waiting' && this.lockerLevel.phase === 'unlocked') {
      this.start();
    }

    if (this.jar && this.phase === 'stolen') {
      const s = this.squirrel;
      const calm = s.state === 'steal' || s.state === 'lured' || s.state === 'eat';
      if (!calm && s.group.position.distanceTo(this.jar.position) < 12) {
        s.lure(this.jar.position);
      }
    }
  }
}