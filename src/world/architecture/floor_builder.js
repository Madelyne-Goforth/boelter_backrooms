import * as THREE from 'three';
import { materials } from '../styles/materials.js';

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

        this.buildSurfaces();
        this.buildWalls();
        this.buildBaseboards();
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
            const options = {
                material: materials[wall.material],
                height: wall.height ?? this.defaults.wallHeight ?? 3,
                thickness: wall.thickness ?? this.defaults.wallThickness ?? 0.2,
                elevation: wall.elevation ?? 0
            };

            // Check whether the wall has openings
            // Call the appropriate geometry function
            if (wall.openings?.length) {
                // call addWallWthOpenings
                
            } else {
                // Call addWall
                addWall(this.group, this.colliders, wall.start, wall.end, wall.options);
            }
        }
    }

    buildBaseboards() {
        const options = {
            material: materials[board.material] ?? materials.baseboard,
            height: board.height ?? 0.15,
            thickness: board.thickness ?? 0.04,
            elevation: board.elevation ?? 0
        };


        for (const board of this.layout.baseboards ?? []) {
            // Call addBaseboard
            addBaseboard(this.group, board.start, board.end, options);
        }
    }
}