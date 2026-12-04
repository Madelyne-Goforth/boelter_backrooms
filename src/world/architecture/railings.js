import * as THREE from 'three';
import { addWall } from './geometry.js';

export function addRailing(group, colliders, railing, material) {
    const {
        start,
        end,
        height = 1.1,
        elevation = 0
    } = railing;

    const dx = end[0] - start[0];
    const dz = end[1] - start[1];
    const length = Math.hypot(dx, dz);

    if (length < 1e-8) return;

    // Invisible collision barrier
    addWall(group, colliders, start, end, {
        height,
        elevation,
        thickness: 0.06,
        visible: false,
        solid: true
    });

    // Horizontal bars
    for (const h of [height, height * 0.5]) {
        const bar = new THREE.Mesh(
            new THREE.BoxGeometry(length, 0.045, 0.045),
            material
        );

        bar.position.set(
            (start[0] + end[0]) / 2,
            elevation + h,
            (start[1] + end[1]) / 2
        );

        bar.rotation.y = -Math.atan2(dz, dx);
        group.add(bar);
    }

    // Vertical posts
    const sections = Math.ceil(length / 1.2);

    for (let i = 0; i <= sections; i++) {
        const t = i / sections;

        const post = new THREE.Mesh(
            new THREE.BoxGeometry(0.06, height, 0.06),
            material
        );

        post.position.set(
            start[0] + dx * t,
            elevation + height / 2,
            start[1] + dz * t
        );

        group.add(post);
    }
}