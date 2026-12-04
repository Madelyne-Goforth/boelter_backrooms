import * as THREE from 'three';

export const COMPUTER_CODE = '174A';

const svg = (body) =>
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>`);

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
    ['Weird chemicals. Oops.'],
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
        paperLocalPosition = [-0.31, 0.09, 0.05],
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
            if (!this.floor.group.visible) return;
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
                    onInteract: () => this.takePaper(),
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
        const spots = [
            [0, 0],
            [0.45, -0.1],
            [0.15, -0.5],
            [0.6, -0.55],
        ];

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
                        onInteract: () => this.openBucket(i),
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
                onInteract: () => this.interactSquirrel(),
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
            icon: PAPER_ICON,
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

        let spawn = null;

        for (const distance of [6, 4, 2, 1]) {
            for (const angle of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
                const offset = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);

                const candidate = local.clone().addScaledVector(offset, -distance);

                if (this.squirrel.pathClear(candidate, local)) {
                    spawn = candidate;
                    break;
                }
            }

            if (spawn) break;
        }

        this.squirrel.startSteal(spawn ?? local.clone());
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

        this.say(
            [
                'A squirrel darts in and snatches the paper right out of your hands!',
                'You barely saw what was written on it.',
                'It will not let you get close. You need something to distract it.',
            ],
            'YOU',
            'THOUGHT'
        );
    }

    openBucket(i) {
        if (
            this.phase === 'waiting' ||
            this.phase === 'paperInLocker' ||
            this.phase === 'stealing'
        ) {
            this.say(['Just some paint buckets.']);
            return;
        }

        if (i === JAR_BUCKET && !this.jarTaken) {
            const ok = this.inventory.addItem({
                id: 'peanut-butter',
                name: 'Peanut Butter',
                type: 'tool',
                icon: JAR_ICON,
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

        // Exposed peanut butter
        const peanutButter = new THREE.Mesh(
            new THREE.CylinderGeometry(0.044, 0.044, 0.008, 24),
            new THREE.MeshStandardMaterial({
                color: 0xb87b38,
                roughness: 0.85,
            })
        );

        peanutButter.position.y = 0.104;
        jar.add(peanutButter);

        // Open jar rim
        const rim = new THREE.Mesh(
            new THREE.TorusGeometry(0.047, 0.003, 8, 24),
            new THREE.MeshStandardMaterial({
                color: 0xe3c6a1,
            })
        );

        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.106;
        jar.add(rim);

        // Removed lid resting beside the jar
        const lid = new THREE.Mesh(
            new THREE.CylinderGeometry(0.052, 0.052, 0.025, 24),
            new THREE.MeshStandardMaterial({
                color: 0xc0392b,
                roughness: 0.65,
            })
        );

        lid.position.set(0.13, 0.0125, 0);
        jar.add(lid);

        this.floor.group.add(jar);
        this.jar = jar;
        this.inventory.removeItemById('peanut-butter');
    }

    interactSquirrel() {
        if (
            this.phase === 'waiting' ||
            this.phase === 'paperInLocker' ||
            this.phase === 'stealing'
        ) {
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
            icon: PAPER_ICON,
        });

        this.floor.group.remove(this.jar);
        this.squirrel.runAway();

        this.say(
            [
                'The squirrel is too busy with the peanut butter to notice.',
                'You take the paper back.',
            ],
            'YOU',
            'INSPECT'
        );
    }

    readPaper() {
        if (this.phase !== 'recovered') return;
        if (this.dialogue.active) return;
        if (document.getElementById('paper-inspection')) return;

        this.player.keys = {};

        const overlay = document.createElement('dialog');
        overlay.id = 'paper-inspection';

        overlay.style.cssText = `
      background: #ffffff;
      color: #303030;
      border: none;
      border-radius: 3px;
      padding: 40px;
      width: 300px;
      max-width: 75vw;
      font-family: Georgia, serif;
      font-style: italic;
      box-shadow: 0 15px 80px #000a;
    `;

        overlay.innerHTML = `
      <div style="font-size:20px">
        SEAS workstation
      </div>
      <hr style="border:0;border-top:1px solid #b5aa8e">
      <p>Login password:</p>
      <p style="font-size:42px;letter-spacing:5px">
        ${COMPUTER_CODE}
      </p>
      <p style="font-size:14px">
        Don't forget to log out.
      </p>
      <button style="
        display:block;
        margin:30px auto 0;
        background:transparent;
        border:1px solid #8b8068;
        padding:8px 18px;
        cursor:pointer;
      ">Save to phone &amp; discard [E]</button>
      <p style="text-align:center;font-size:12px;color:#777">
        ESC — Put away
      </p>
    `;

        document.body.appendChild(overlay);

        if (document.pointerLockElement) {
            document.exitPointerLock();
        }

        const saveToPhone = () => {
            if (!this.phone) {
                overlay.close();
                return;
            }

            const title = 'SEAS workstation';

            if (!this.phone.notes.some((n) => n.title === title)) {
                this.phone.notes.push({
                    title,
                    text: 'Login password: ' + COMPUTER_CODE,
                });
            }

            this.inventory.removeItemById('paper');
            overlay.close();

            const notification = document.createElement('div');

            notification.style.cssText = `
        position: fixed;
        top: 24px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(25, 27, 32, 0.96);
        color: white;
        padding: 14px 24px;
        border-radius: 12px;
        font: 14px system-ui, sans-serif;
        z-index: 9999;
        pointer-events: none;
        box-shadow: 0 4px 20px #0006;
      `;

            notification.innerHTML = `
        <strong>NOTES</strong><br>
        SEAS workstation password saved.
      `;

            document.body.appendChild(notification);

            setTimeout(() => notification.remove(), 3500);
        };

        const blockKeys = (event) => {
            event.stopImmediatePropagation();

            if (
                event.type === 'keydown' &&
                !event.repeat &&
                (event.code === 'KeyE' || event.code === 'Escape')
            ) {
                event.preventDefault();

                if (event.code === 'KeyE') {
                    saveToPhone();
                } else {
                    overlay.close();
                }
            }
        };

        overlay.addEventListener('close', () => {
            window.removeEventListener('keydown', blockKeys, true);
            window.removeEventListener('keyup', blockKeys, true);
            this.player.keys = {};
            overlay.remove();
        });

        overlay.querySelector('button').onclick = saveToPhone;

        overlay.showModal();

        window.addEventListener('keydown', blockKeys, true);
        window.addEventListener('keyup', blockKeys, true);
    }

    update() {
        if (this.phase === 'waiting' && this.lockerLevel.phase === 'unlocked') {
            this.start();
        }

        if (this.jar && this.phase === 'stolen') {
            const s = this.squirrel;

            if (s.state !== 'lured' && s.state !== 'eat') {
                this.lureStarted = performance.now();
                s.lure(this.jar.position);
            }

            const distance = s.group.position.distanceTo(this.jar.position);

            const timedOut = performance.now() - this.lureStarted > 5000;

            // Recover from blocked paths or false arrival.
            if (distance > 0.4 && (timedOut || s.state === 'eat')) {
                s.group.position.copy(this.jar.position);
                s.group.position.x += 0.2;
                s.target = null;
                s.setState('eat');
            }
        }
    }
}
