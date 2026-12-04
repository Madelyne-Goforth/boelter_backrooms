
// import { FloorBuilder } from '../architecture/floor_builder.js';
// import floor5Layout from '../maps/layouts/floor5.json';
// import { applyFloor5Style } from '../styles/floor5_style.js';
// import { addNightSky } from '../environment/night_sky.js';
// export class Floor5 extends FloorBuilder {
//     constructor() {
//         super(floor5Layout);
//         applyFloor5Style(this);
//         addNightSky(this.group);
//     }
// }

import { FloorBuilder } from '../architecture/floor_builder.js';
import floor5Layout from '../maps/layouts/floor5.json';
import { applyFloor5Style } from '../styles/floor5_style.js';
import { addNightSky } from '../environment/night_sky.js';

// South hall wall -> open vestibule (no door) -> pair of glass doors outside.
// Centered at x = -34.8, directly across from the conference hall entrance.
function withNightDoors(source) {
    const layout = structuredClone(source);
    const wall = (id) => layout.walls.find((w) => w.id === id);

    const cx = -29;
    const half = 2.8; // 2.4m wide: two 1.2m glass doors meeting in the middle

    const addOpening = (wallId) => {
        const w = wall(wallId);
        w.openings ??= [];
        w.openings.push({
            offset: +(cx - half - w.start[0]).toFixed(3),
            width: half * 2,
            height: 2.6
        });
        return w.openings.length - 1;
    };

    addOpening('r5_wall_11');                    // hall side: plain opening, no door
    const exitIndex = addOpening('r5_wall_19');  // exterior wall

    // Vestibule side walls
    for (const x of [cx - half - 0.1, cx + half + 0.1]) {
        layout.walls.push({
            id: `night_vestibule_${x < cx ? 'w' : 'e'}`,
            start: [x, 7.4], end: [x, 11.9],
            material: 'wall', openings: []
        });
    }

    // Two glass doors touching side by side (glassSwing = two leaves)
    layout.doors.push({
        id: 'night_exit_glass_doors',
        wallId: 'r5_wall_19',
        openingIndex: exitIndex,
        variant: 'courtyard',
        type: 'glassSwing',
        material: 'glass'
    });

    // Balcony outside + railing
    // const [x0, x1, z0, z1] = [-40.1, -29.5, 11.9, 16.5];
    // layout.surfaces.push({
    //     id: 'night_balcony_floor', minX: x0, maxX: x1, minZ: z0, maxZ: z1,
    //     material: 'outdoorFloor', elevation: 0
    // });
    // for (const [start, end] of [
    //     [[x0, z0 + 0.1], [x0, z1]],
    //     [[x0, z1], [x1, z1]],
    //     [[x1, z1], [x1, z0 + 0.1]]
    // ]) {
    //     layout.railings.push({ start, end, height: 1.1, elevation: 0, material: 'metal' });
    // }

    return layout;
}

export class Floor5 extends FloorBuilder {
    constructor() {
        super(withNightDoors(floor5Layout));
        applyFloor5Style(this);
        addNightSky(this.group);
    }
}