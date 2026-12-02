import * as THREE from 'three';
import { materials } from '../styles/materials.js';
import { addStairs, getStairElevation } from './stairs.js';
import { addRailing } from './railings.js';
import { addDoor } from './doors.js';

import {
    addWall,
    addSurface,
    addWallWithOpenings,
    addBaseboard
} from './geometry.js';

export class FloorBuilder {
    constructor(layout) {
        this.layout = layout;
        this.defaults = layout.defaults ?? {};

        this.group = new THREE.Group();
        this.group.name = layout.name;
        this.colliders = [];
        this.doors = [];

        this.buildSurfaces();
        this.buildWalls();
        this.buildBaseboards();
        this.buildStairs();
        this.buildRailings();
        this.buildDoors();

        console.log("Generated colliders:", this.colliders);
    }

    buildSurfaces() {
        for (const surface of this.layout.surfaces ?? []) {
            const material = materials[surface.material];

            // Call addSurface here
            addSurface(this.group, surface, {
                material: material,
                elevation: surface.elevation ?? 0,
                thickness: surface.thickness ?? this.defaults.surfaceThickness ?? 0.1
            });
        }
    }

    buildWalls() {
        for (const wall of this.layout.walls ?? []) {
            const firstCollider = this.colliders.length;

            const options = {
                material: materials[wall.material],
                height: wall.height ?? this.defaults.wallHeight ?? 3,
                thickness: wall.thickness ?? this.defaults.wallThickness ?? 0.2,
                elevation: wall.elevation ?? 0
            };

            // Generate wall geometry and colliders
            if (wall.openings?.length) {
                addWallWithOpenings(
                    this.group,
                    this.colliders,
                    wall.start,
                    wall.end,
                    wall.openings,
                    options
                );
            } else {
                addWall(
                    this.group,
                    this.colliders,
                    wall.start,
                    wall.end,
                    options
                );
            }

            // Label newly generated colliders for debugging
            for (let i = firstCollider; i < this.colliders.length; i++) {
                this.colliders[i].wallId = wall.id ?? wall.name;
            }
            // DO NOT TOUCH
            if (wall.id === "atrium_upper_a") {
                this.colliders.splice(firstCollider);
            }
        }
    }

    buildBaseboards() {
        for (const board of this.layout.baseboards ?? []) {
            // Call addBaseboard
            const options = {
                material: materials[board.material] ?? materials.baseboard,
                height: board.height ?? 0.15,
                thickness: board.thickness ?? 0.04,
                elevation: board.elevation ?? 0
            };
            addBaseboard(this.group, board.start, board.end, options);
        }
    }

    buildStairs() {
        for (const stair of this.layout.stairs ?? []) {
            addStairs(
                this.group,
                stair,
                materials[stair.material] ?? materials.floor
            );
        }
    }

    getGroundElevation(x, z) {
        for (const stair of this.layout.stairs ?? []) {
            const y = getStairElevation(stair, x, z);
            if (y !== null) return y;
        }

        let elevation = -Infinity;

        for (const s of this.layout.surfaces ?? []) {
            if (
                s.type === "ceiling" ||
                s.id?.includes("ceiling") ||
                s.id?.includes("roof") ||
                s.points
            ) continue;

            if (
                x >= s.minX && x <= s.maxX &&
                z >= s.minZ && z <= s.maxZ
            ) {
                elevation = Math.max(
                    elevation,
                    s.elevation ?? 0
                );
            }
        }

        return Number.isFinite(elevation) ? elevation : 0;
    }

    buildRailings() {
        for (const railing of this.layout.railings ?? []) {
            addRailing(
                this.group,
                this.colliders,
                railing,
                materials[railing.material] ?? materials.wall
            );
        }
    }

    buildDoors() {
        for (const door of this.layout.doors ?? []) {
            const object = addDoor(
                this.group,
                this.colliders,
                door
            );

            if (object) this.doors.push(object);
        }
    }

    update(delta) {
        for (const door of this.doors) {
            door.update(delta);
        }
    }
}