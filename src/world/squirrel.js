import * as THREE from 'three';

const STATE = { WALK: 'walk', PAUSE: 'pause', TURN: 'turn' };

export class Squirrel {
    constructor({ xMin, xMax, z, speed = 1.2 }) {
        this.xMin = xMin;
        this.xMax = xMax;
        this.speed = speed;

        this.group = new THREE.Group();
        this.group.position.set(xMax, 0, z);

        this.dir = -1;
        this.heading = this.targetHeading();
        this.group.rotation.y = this.heading;

        this.state = STATE.WALK;
        this.timer = this.randomWalkTime();
        this.t = 0;

        this.build();
    }

    build() {
        const fur = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.9 });
        const belly = new THREE.MeshStandardMaterial({ color: 0xd9c3a0, roughness: 0.9 });
        const dark = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4 });

        this.body = new THREE.Group();
        this.group.add(this.body);

        const torso = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), fur);
        torso.scale.set(1.5, 1, 1);
        torso.position.set(0, 0.17, 0);
        this.body.add(torso);

        const chest = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), belly);
        chest.position.set(0.06, 0.15, 0);
        this.body.add(chest);

        this.head = new THREE.Group();
        this.head.position.set(0.17, 0.25, 0);
        this.body.add(this.head);
        this.head.add(new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), fur));
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), dark);
        nose.position.set(0.06, -0.01, 0);
        this.head.add(nose);
        for (const s of [-1, 1]) {
            const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), dark);
            eye.position.set(0.04, 0.02, s * 0.04);
            this.head.add(eye);
            const ear = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.05, 6), fur);
            ear.position.set(-0.01, 0.07, s * 0.035);
            this.head.add(ear);
        }

        this.tail = new THREE.Group();
        this.tail.position.set(-0.14, 0.17, 0);
        this.body.add(this.tail);
        const tailMesh = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), fur);
        tailMesh.scale.set(0.7, 2.0, 0.7);
        tailMesh.position.set(-0.04, 0.12, 0);
        this.tail.add(tailMesh);

        this.legs = [];
        for (const [x, z] of [
            [0.09, 0.05],
            [0.09, -0.05],
            [-0.09, 0.05],
            [-0.09, -0.05],
        ]) {
            const leg = new THREE.Group();
            leg.position.set(x, 0.1, z);
            const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.03), fur);
            m.position.y = -0.05;
            leg.add(m);
            this.body.add(leg);
            this.legs.push(leg);
        }
    }

    //states
    setState(next) {
        this.state = next;
        if (next === STATE.WALK) this.timer = this.randomWalkTime();
        if (next === STATE.PAUSE) this.timer = 1 + Math.random() * 1.5;
    }

    randomWalkTime() {
        return 4 + Math.random() * 6;
    }

    targetHeading() {
        return this.dir > 0 ? 0 : Math.PI;
    }

    update(delta = 0.016) {
        this.t += delta;
        const g = this.group;

        switch (this.state) {
            case STATE.WALK: {
                g.position.x += this.dir * this.speed * delta;
                this.timer -= delta;

                const atEnd =
                    (this.dir < 0 && g.position.x <= this.xMin) ||
                    (this.dir > 0 && g.position.x >= this.xMax);
                if (atEnd) {
                    g.position.x = THREE.MathUtils.clamp(g.position.x, this.xMin, this.xMax);
                    this.dir *= -1;
                    this.setState(STATE.TURN);
                } else if (this.timer <= 0) {
                    this.setState(STATE.PAUSE);
                }
                this.animateWalk();
                break;
            }

            case STATE.PAUSE: {
                this.timer -= delta;
                this.animateIdle();
                if (this.timer <= 0) this.setState(STATE.WALK);
                break;
            }

            case STATE.TURN: {
                const target = this.targetHeading();
                let diff = target - g.rotation.y;
                diff = Math.atan2(Math.sin(diff), Math.cos(diff));
                const step = 4 * delta;
                if (Math.abs(diff) <= step) {
                    g.rotation.y = target;
                    this.setState(STATE.PAUSE);
                } else {
                    g.rotation.y += Math.sign(diff) * step;
                }
                this.animateIdle();
                break;
            }
        }
    }

    animateWalk() {
        const swing = Math.sin(this.t * 14) * 0.7;
        this.legs[0].rotation.z = swing;
        this.legs[1].rotation.z = -swing;
        this.legs[2].rotation.z = -swing;
        this.legs[3].rotation.z = swing;
        this.body.position.y = Math.abs(Math.sin(this.t * 14)) * 0.012;
        this.head.rotation.z = 0;
        this.tail.rotation.z = Math.sin(this.t * 7) * 0.12;
    }

    animateIdle() {
        for (const leg of this.legs) leg.rotation.z = 0;
        this.body.position.y = 0;
        this.head.rotation.z = Math.sin(this.t * 6) * 0.25 - 0.1;
        this.tail.rotation.z = Math.sin(this.t * 3) * 0.35;
    }
}
