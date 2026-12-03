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
        this.radius = 0.15;
        this.colliders = [];
        this.stuckTime = 0;
        this.patrol = patrol;
        this.patrolIndex = 0;
        this.patrolDir = 1;
        this.patrolStarted = false;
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
        const n = this.waypoints.length;
        if (!n) return null;

        if (!this.patrolStarted) {
            this.patrolStarted = true;
            let best = 0;
            let bestDist = Infinity;

            this.waypoints.forEach((p, i) => {
                const d = p.distanceTo(this.group.position);
                if (d < bestDist) {
                    bestDist = d;
                    best = i;
                }
            });

            this.patrolIndex = best;
            return this.waypoints[best].clone();
        }

        let next = this.patrolIndex + this.patrolDir;

        if (next < 0 || next >= n) {
            this.patrolDir *= -1;
            next = this.patrolIndex + this.patrolDir;
        }

        this.patrolIndex = THREE.MathUtils.clamp(next, 0, n - 1);
        return this.waypoints[this.patrolIndex].clone();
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
        if (state === 'flee') this.patrolStarted = false;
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

    pathClear(a, b) {
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.15));
        const r = this.radius;

        for (let i = 0; i <= steps; i++) {
            const x = a.x + (dx * i) / steps;
            const z = a.z + (dz * i) / steps;

            for (const c of this.colliders) {
                if (!c.solid) continue;
                const box = c.box;

                if (
                    x > box.min.x - r && x < box.max.x + r &&
                    z > box.min.z - r && z < box.max.z + r
                ) {
                    return false;
                }
            }
        }

        return true;
    }

    chooseEscapePoint(playerPosition) {
        let best = null;
        let bestScore = -Infinity;

        for (const point of this.waypoints) {
            if (!this.pathClear(this.group.position, point)) continue;

            const distanceFromPlayer = point.distanceTo(playerPosition);
            const travelDistance = point.distanceTo(this.group.position);
            const score = distanceFromPlayer - travelDistance * 0.35;

            if (score > bestScore) {
                bestScore = score;
                best = point;
            }
        }

        if (best) return best.clone();

        const away = new THREE.Vector3(
            this.group.position.x - playerPosition.x,
            0,
            this.group.position.z - playerPosition.z
        );

        if (away.lengthSq() < 1e-6) away.set(1, 0, 0);

        return this.group.position.clone().addScaledVector(away.normalize(), 4);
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

    setColliders(list) {
        this.colliders = list;
    }

    resolveCollisions() {
        const p = this.group.position;
        const r = this.radius;

        for (let pass = 0; pass < 3; pass++) {
            for (const c of this.colliders) {
                if (!c.solid) continue;
                const b = c.box;

                const cx = THREE.MathUtils.clamp(p.x, b.min.x, b.max.x);
                const cz = THREE.MathUtils.clamp(p.z, b.min.z, b.max.z);
                const dx = p.x - cx;
                const dz = p.z - cz;
                const d2 = dx * dx + dz * dz;
                if (d2 >= r * r) continue;

                if (d2 > 1e-8) {
                    const d = Math.sqrt(d2);
                    const push = (r - d) / d;
                    p.x += dx * push;
                    p.z += dz * push;
                } else {
                    const opts = [
                        [p.x - b.min.x, () => (p.x = b.min.x - r)],
                        [b.max.x - p.x, () => (p.x = b.max.x + r)],
                        [p.z - b.min.z, () => (p.z = b.min.z - r)],
                        [b.max.z - p.z, () => (p.z = b.max.z + r)]
                    ];
                    opts.sort((a, b) => a[0] - b[0])[0][1]();
                }
            }
        }
    }

    moveToTarget(delta, speed) {
        if (!this.target) return true;

        this.direction.subVectors(this.target, this.group.position);
        this.direction.y = 0;

        const distance = this.direction.length();

        if (distance < 0.05) {
            this.stuckTime = 0;
            return true;
        }

        this.faceTarget(this.target, delta);
        this.direction.normalize();

        const stepLength = Math.min(distance, speed * delta);
        const startX = this.group.position.x;
        const startZ = this.group.position.z;

        this.group.position.addScaledVector(this.direction, stepLength);
        this.resolveCollisions();

        const moved = Math.hypot(
            this.group.position.x - startX,
            this.group.position.z - startZ
        );

        if (moved < stepLength * 0.3) {
            this.stuckTime += delta;

            if (this.stuckTime > 1) {
                this.stuckTime = 0;
                return true;
            }
        } else {
            this.stuckTime = 0;
        }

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