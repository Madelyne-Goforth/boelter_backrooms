import * as THREE from 'three';

export function addStairs(group, stair, material) {
    const {
        start,
        end,
        width,
        startElevation,
        endElevation,
        steps
    } = stair;

    const dx = end[0] - start[0];
    const dz = end[1] - start[1];

    const length = Math.hypot(dx, dz);
    const angle = Math.atan2(dz, dx);

    const run = length / steps;
    const rise = (endElevation - startElevation) / steps;

    const stairGroup = new THREE.Group();
    stairGroup.name = stair.id;

    for (let i = 0; i < steps; i++) {
        const distance = (i + 0.5) * run;
        const elevation = startElevation + (i + 1) * rise;
        const height = Math.abs(rise);

        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(run, height, width),
            material
        );

        mesh.position.set(
            start[0] + Math.cos(angle) * distance,
            elevation - height / 2,
            start[1] + Math.sin(angle) * distance
        );

        mesh.rotation.y = -angle;

        stairGroup.add(mesh);
    }

    group.add(stairGroup);

    return stairGroup;
}

export function getStairElevation(stair, x, z) {
    const dx = stair.end[0] - stair.start[0];
    const dz = stair.end[1] - stair.start[1];

    const length = Math.hypot(dx, dz);
    if (length < 1e-8) return null;

    const ux = dx / length;
    const uz = dz / length;

    const px = x - stair.start[0];
    const pz = z - stair.start[1];

    const along = px * ux + pz * uz;
    const across = -px * uz + pz * ux;

    // Check whether player is over staircase
    if (
        along < 0 ||
        along > length ||
        Math.abs(across) > stair.width / 2
    ) {
        return null;
    }

    return THREE.MathUtils.lerp(
        stair.startElevation,
        stair.endElevation,
        along / length
    );
}