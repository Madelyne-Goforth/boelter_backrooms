import * as THREE from 'three';

export function addNightSky(group, {
    center = [-34.8, 0, 14],  
    direction = [0.15, 0.55, 1] 
} = {}) {
    const sky = new THREE.Group();
    sky.name = 'night_sky';

    const count = 700;
    const radius = 450;
    const positions = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(0.05 + Math.random() * 0.95);

        positions[i * 3] = center[0] + radius * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = radius * Math.cos(phi);
        positions[i * 3 + 2] = center[2] + radius * Math.sin(phi) * Math.sin(theta);
    }

    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const stars = new THREE.Points(
        starGeometry,
        new THREE.PointsMaterial({
            color: 0xdfe8ff,
            size: 1.6,
            sizeAttenuation: false,
            fog: false,
            depthWrite: false
        })
    );
    stars.frustumCulled = false;
    sky.add(stars);

    // moon
    const dir = new THREE.Vector3(...direction).normalize();
    const moonPos = new THREE.Vector3(...center).addScaledVector(dir, 380);

    const moon = new THREE.Mesh(
        new THREE.SphereGeometry(14, 32, 16),
        new THREE.MeshBasicMaterial({ color: 0xf2f4ff, fog: false })
    );
    moon.position.copy(moonPos);
    sky.add(moon);

    const glow = new THREE.Mesh(
        new THREE.SphereGeometry(26, 32, 16),
        new THREE.MeshBasicMaterial({
            color: 0x9fb4ff,
            transparent: true,
            opacity: 0.12,
            depthWrite: false,
            fog: false
        })
    );
    glow.position.copy(moonPos);
    sky.add(glow);

    const moonlight = new THREE.PointLight(0xbacaff, 40, 30, 2);
    moonlight.position.set(center[0], 4.5, center[2] + 2);
    sky.add(moonlight);

    group.add(sky);
    return sky;
}