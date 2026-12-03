import * as THREE from 'three';
import { SquirrelModel } from './squirrel_model.js';
import { behaviors } from './squirrel_behavior.js';

export class Squirrel {
    constructor({
        position = [-5, 0, 4],
        waypoints = [],
        walkSpeed = 0.9,
        runSpeed = 3.2,
        patrol = false
    } = {}) {
        this.model = new SquirrelModel();
        this.group = this.model.group;

        this.group.position.set(...position);

        this.waypoints = waypoints.map(
            p => new THREE.Vector3(...p)
        );

        this.walkSpeed = walkSpeed;
        this.runSpeed = runSpeed;

        this.stealSpeed = 7;
        this.lureTarget = new THREE.Vector3();
        this.onStolen = null;
        this.patrol = patrol;
        this.patrolIndex = 0;
        this.moving = false;
        this.state = this.homeState();
        this.timer = 2;
        this.target = null;

        this.fleeDistance = 2.0;
        this.noticeDistance = 4.0;

        this.direction = new THREE.Vector3();
        this.worldPosition = new THREE.Vector3();
        this.playerLocal = new THREE.Vector3();
    }

    homeState() {
        return this.patrol && this.waypoints.length > 1 ? 'patrol' : 'idle';
    }

    nextPatrolPoint() {
        if (!this.waypoints.length) return null;
        const p = this.waypoints[this.patrolIndex % this.waypoints.length].clone();
        this.patrolIndex = (this.patrolIndex + 1) % this.waypoints.length;
        return p;
    }

    startSteal(spawn) {
        this.group.position.copy(spawn);
        this.target = null;
        this.setState('steal');
    }

    lure(point) {
        this.lureTarget.copy(point);
        this.target = null;
        this.setState('lured');
    }

    runAway() {
        this.target = this.chooseEscapePoint(this.playerLocal);
        this.setState('flee', 2);
    }

    setState(state, duration = 0) {
        this.state = state;
        this.timer = duration;
    }

    random(min, max) {
        return min + Math.random() * (max - min);
    }

    chooseWaypoint() {
        const candidates = this.waypoints.filter(
            p => p.distanceTo(this.group.position) > 0.5
        );

        if (!candidates.length) return null;

        return candidates[
            Math.floor(Math.random() * candidates.length)
        ].clone();
    }

    chooseEscapePoint(playerPosition) {
        let best = null;
        let bestScore = -Infinity;

        for (const point of this.waypoints) {
            const distanceFromPlayer =
                point.distanceTo(playerPosition);

            const travelDistance =
                point.distanceTo(this.group.position);

            const score =
                distanceFromPlayer - travelDistance * 0.35;

            if (score > bestScore) {
                bestScore = score;
                best = point;
            }
        }

        return best ? best.clone() : null;
    }

    faceTarget(target, delta) {
        const dx = target.x - this.group.position.x;
        const dz = target.z - this.group.position.z;

        if (Math.hypot(dx, dz) < 0.001) return;

        const desired = Math.atan2(dx, dz);

        const difference = Math.atan2(
            Math.sin(desired - this.group.rotation.y),
            Math.cos(desired - this.group.rotation.y)
        );

        this.group.rotation.y +=
            difference * Math.min(1, delta * 12);
    }

    moveToTarget(delta, speed) {
        if (!this.target) return true;

        this.direction.subVectors(
            this.target,
            this.group.position
        );

        this.direction.y = 0;

        const distance = this.direction.length();

        if (distance < 0.05) return true;

        this.faceTarget(this.target, delta);

        this.direction.normalize();

        this.group.position.addScaledVector(
            this.direction,
            Math.min(distance, speed * delta)
        );

        return false;
    }

    update(delta, playerPosition) {
        delta = Math.min(delta, 0.05);
        this.timer -= delta;

        this.playerLocal.copy(playerPosition);
        if (this.group.parent) this.group.parent.worldToLocal(this.playerLocal);

        const distance = Math.hypot(
            this.playerLocal.x - this.group.position.x,
            this.playerLocal.z - this.group.position.z
        );

        if (
            distance < this.fleeDistance &&
            this.state !== 'flee' &&
            this.state !== 'steal' &&
            this.state !== 'lured' &&
            this.state !== 'eat'
        ) {
            this.target = this.chooseEscapePoint(this.playerLocal);
            this.setState('flee', 2);
        }

        this.moving = false;
        behaviors[this.state]?.(this, { delta, distance });
        this.model.update(delta, this.moving);
    }
}