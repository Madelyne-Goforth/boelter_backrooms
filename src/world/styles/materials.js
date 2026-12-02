import * as THREE from 'three';

export const materials = {
    wall: new THREE.MeshStandardMaterial({
        color: 0xf1eee2,
        roughness: 0.9
    }),

    // Floor
    floor: new THREE.MeshStandardMaterial({ 
        color: 0x9d978c,
        roughness: 0.3,
        metalness: 0.1
    }),

    // Ceiling
    ceiling: new THREE.MeshStandardMaterial({ 
        color: 0xf4f4f2
    }),

    // Door
    door: new THREE.MeshStandardMaterial({ 
        color: 0xc98a4b,
        roughness: 0.6
    }),

    // Baseboard
    baseboard: new THREE.MeshStandardMaterial({ 
        color: 0x3b2a22,
        roughness: 0.8
    }),

    // Concrete
        concrete: new THREE.MeshStandardMaterial({
        color: 0x92928c,
        roughness: 0.95,
        metalness: 0
    }),

    // Metal
    metal: new THREE.MeshStandardMaterial({
        color: 0x62676b,
        roughness: 0.4,
        metalness: 0.65
    }),

    // Glass
    glass: new THREE.MeshStandardMaterial({
        color: 0xc4dce5,
        transparent: true,
        opacity: 0.18,
        roughness: 0.12,
        depthWrite: false,
        side: THREE.DoubleSide
    }),

    // Soil
    soil: new THREE.MeshStandardMaterial({
        color: 0x493729,
        roughness: 1
    }),

    // Outdoor Floor
    outdoorFloor: new THREE.MeshStandardMaterial({
        color: 0xa6a39b,
        roughness: 0.9
    }),

    // Aluminium
    aluminum: new THREE.MeshStandardMaterial({
        color: 0xb5b9bd,
        metalness: 0.8,
        roughness: 0.3
    })
};