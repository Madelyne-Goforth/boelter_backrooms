import * as THREE from 'three';
import { materials } from '../styles/materials.js';
import { addStairs, getStairElevation } from './stairs.js';
import { addRailing } from './railings.js';
import { addDoor } from './doors.js';
import { addPlanter } from './planters.js';
import { addElevatorLanding } from './elevator_landing.js';
import {
    addWall,
    addSurface,
    addPolygonSurface,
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
        this.buildPlanters();

        console.log("Generated colliders:", this.colliders);
        this.group.traverse((obj) => {
        if (!obj.isMesh) return;

        const positions = obj.geometry.attributes.position;

        if (positions?.array.some(v => !Number.isFinite(v))) {
            console.error("Invalid mesh:", {
                name: obj.name,
                parent: obj.parent?.name,
                geometry: obj.geometry.parameters,
                position: obj.position
            });
        }
    });
    }

    buildSurfaces() {
        for (const surface of this.layout.surfaces ?? []) {
            const options = {
                material: materials[surface.material] ?? materials.floor,
                elevation: surface.elevation ?? 0,
                thickness: surface.thickness ??
                    this.defaults.surfaceThickness ?? 0.1
            };

            if (surface.points?.length >= 3) {
                addPolygonSurface(
                    this.group,
                    surface.points,
                    options
                );
            } else {
                addSurface(this.group, surface, options);
            }
        }
    }

    buildWalls() {
        for (const wall of this.layout.walls ?? []) {
            const firstCollider = this.colliders.length;

            const options = {
                material: materials[wall.material] ?? materials.wall,
                faceMaterials: Object.fromEntries(
                    Object.entries(wall.faceMaterials ?? {}).map(
                        ([face, name]) => [
                            face,
                            materials[name] ?? materials[wall.material] ?? materials.wall
                        ]
                    )
                ),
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
                materials[stair.material] ?? materials.concrete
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
                materials[railing.material] ?? materials.metal
            );
        }
    }

    buildDoors() {
        for (const door of this.layout.doors ?? []) {
            let config = { ...door };

            if (door.wallId != null) {
                const wall = this.layout.walls.find(
                    w => w.id === door.wallId
                );

                const opening = wall?.openings?.[door.openingIndex];

                if (!wall || !opening) {
                    console.warn("Missing door opening:", door);
                    continue;
                }

                const dx = wall.end[0] - wall.start[0];
                const dz = wall.end[1] - wall.start[1];
                const length = Math.hypot(dx, dz);

                if (length < 1e-8) continue;

                const pointAt = d => [
                    wall.start[0] + dx * d / length,
                    wall.start[1] + dz * d / length
                ];

                config.start = pointAt(opening.offset);
                config.end = pointAt(
                    opening.offset + opening.width
                );

                config.height = opening.height;
                config.elevation = wall.elevation ?? 0;
            }

            const factory = config.type === 'elevator'
                ? addElevatorLanding
                : addDoor;

            const object = factory(
                this.group,
                this.colliders,
                config
            );

            if (object) this.doors.push(object);
        }
    }

    buildPlanters() {
        for (const planter of this.layout.planters ?? []) {
            addPlanter(
                this.group,
                this.colliders,
                planter
            );
        }
    }

    update(delta) {
        for (const door of this.doors) {
            door.update(delta);
        }
    }
}