import * as THREE from 'three';

export const behaviors = {
    patrol(sq, { delta }) {
        sq.moving = true;

        if (!sq.target) {
            sq.target = sq.nextPatrolPoint();
            if (!sq.target) return sq.setState('idle', 2);
        }

        if (sq.moveToTarget(delta, sq.walkSpeed)) {
            sq.target = null;
            sq.moving = false;
            sq.setState('pause', sq.random(1, 2.5));
        }
    },

    pause(sq, { delta }) {
        if (sq.timer <= 0) sq.setState(sq.homeState());
    },

    idle(sq, { distance }) {
        if (distance < sq.noticeDistance) {
            sq.setState('investigate', 1.5);
        } else if (sq.timer <= 0) {
            sq.target = sq.chooseWaypoint();
            if (sq.target) sq.setState('wander');
            else sq.timer = 2;
        }
    },

    wander(sq, { delta }) {
        sq.moving = true;

        if (sq.moveToTarget(delta, sq.walkSpeed)) {
            sq.moving = false;
            sq.setState('idle', sq.random(1, 4));
        }
    },

    flee(sq, { delta }) {
        sq.moving = true;

        if (sq.moveToTarget(delta, sq.runSpeed)) {
            sq.moving = false;
            sq.setState('recover', sq.random(1, 2));
        }
    },

    recover(sq, { delta }) {
        sq.faceTarget(sq.playerLocal, delta);
        if (sq.timer <= 0) sq.setState(sq.homeState());
    },

    investigate(sq, { delta, distance }) {
        sq.faceTarget(sq.playerLocal, delta);

        if (sq.timer <= 0 || distance > sq.noticeDistance) {
            sq.target = sq.chooseWaypoint();
            sq.setState(sq.target ? 'wander' : 'idle', 2);
        }
    },

    steal(sq, { delta }) {
        sq.moving = true;

        const dx = sq.group.position.x - sq.playerLocal.x;
        const dz = sq.group.position.z - sq.playerLocal.z;
        const dist = Math.hypot(dx, dz) || 1;

        sq.target = new THREE.Vector3(
            sq.playerLocal.x + (dx / dist) * 0.5,
            sq.group.position.y,
            sq.playerLocal.z + (dz / dist) * 0.5
        );

        sq.moveToTarget(delta, sq.stealSpeed);

        if (dist < 0.7 || sq.timer <= -5) {
            sq.moving = false;
            sq.onStolen?.();
            sq.runAway();
        }
    },

    lured(sq, { delta }) {
        sq.moving = true;
        sq.target = sq.lureTarget;

        if (sq.moveToTarget(delta, sq.walkSpeed * 2.5)) {
            sq.moving = false;
            sq.target = null;
            sq.setState('eat');
        }
    },

    eat(sq, { delta }) {
        sq.faceTarget(sq.lureTarget, delta);
    },
};
