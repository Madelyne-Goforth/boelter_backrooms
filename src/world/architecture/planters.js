import {
    addWall,
    addPolygonSurface
} from './geometry.js';

import { materials } from '../styles/materials.js';

export function addPlanter(group, colliders, planter) {
    const {
        points,
        height = 0.5,
        elevation = 0,
        thickness = 0.15
    } = planter;

    if (!points || points.length < 3) return;

    // Concrete perimeter
    for (let i = 0; i < points.length; i++) {
        addWall(
            group,
            colliders,
            points[i],
            points[(i + 1) % points.length],
            {
                height,
                thickness,
                elevation,
                material: materials[planter.material]
                    ?? materials.concrete
            }
        );
    }

    // Soil slightly below the concrete rim
    addPolygonSurface(group, points, {
        material: materials.soil,
        elevation: elevation + height - 0.08,
        thickness: 0.1
    });
}