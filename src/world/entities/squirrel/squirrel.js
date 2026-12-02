
import * as THREE from 'three';
import { SquirrelModel } from './squirrel_model.js';

export class Squirrel {
    constructor({
        position = [-5, 0, 4],
        waypoints = [],
        walkSpeed = 0.9,
        runSpeed = 3.2
    } = {}) {
        this.model = new SquirrelModel();
        this.group = this.model.group;

        this.group.position.set(...position);

        this.waypoints = waypoints.map(
            p => new THREE.Vector3(...p)
        );

        this.walkSpeed = walkSpeed;
        this.runSpeed = runSpeed;

        this.state = 'idle';
        this.timer = 2;
        this.target = null;

        this.fleeDistance = 2.0;
        this.noticeDistance = 4.0;

        this.direction = new THREE.Vector3();
        this.worldPosition = new THREE.Vector3();
        this.playerLocal = new THREE.Vector3();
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

        // Convert player position to floor-local coordinates.
        this.playerLocal.copy(playerPosition);

        if (this.group.parent) {
            this.group.parent.worldToLocal(
                this.playerLocal
            );
        }

        const distance = Math.hypot(
            this.playerLocal.x - this.group.position.x,
            this.playerLocal.z - this.group.position.z
        );

        let moving = false;

        // Fear overrides ordinary behavior.
        if (
            distance < this.fleeDistance &&
            this.state !== 'flee'
        ) {
            this.target = this.chooseEscapePoint(
                this.playerLocal
            );

            this.setState('flee', 2);
        }

        switch (this.state) {
            case 'idle':
                if (distance < this.noticeDistance) {
                    this.setState('investigate', 1.5);
                } else if (this.timer <= 0) {
                    this.target = this.chooseWaypoint();

                    if (this.target) {
                        this.setState('wander');
                    } else {
                        this.timer = 2;
                    }
                }
                break;

            case 'wander':
                moving = true;

                if (
                    this.moveToTarget(
                        delta, this.walkSpeed
                    )
                ) {
                    this.setState(
                        'idle', this.random(1, 4)
                    );
                    moving = false;
                }
                break;

            case 'flee':
                moving = true;

                if (
                    this.moveToTarget(
                        delta, this.runSpeed
                    )
                ) {
                    this.setState(
                        'recover', this.random(1, 2)
                    );
                    moving = false;
                }
                break;

            case 'recover':
                this.faceTarget(this.playerLocal, delta);

                if (this.timer <= 0) {
                    this.setState('idle', 2);
                }
                break;

            case 'investigate':
                this.faceTarget(this.playerLocal, delta);

                if (
                    this.timer <= 0 ||
                    distance > this.noticeDistance
                ) {
                    this.target = this.chooseWaypoint();

                    this.setState(
                        this.target ? 'wander' : 'idle',
                        2
                    );
                }
                break;
        }

        this.model.update(delta, moving);
    }
}
