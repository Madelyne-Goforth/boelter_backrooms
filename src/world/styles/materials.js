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
    })
};