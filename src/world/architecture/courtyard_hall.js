import * as THREE from 'three';

export class CourtyardHall {
    constructor({ hall }) {
        this.group = new THREE.Group();
        this.hall = hall;

        this.buildHallway();
    }

    buildHallway() {
        const width = 3.4;
        const length = 12;

        const centerX = -31;
        const startZ = this.hall.zFar;
        const centerZ = startZ + length / 2;

        const floor = new THREE.Mesh(
            new THREE.BoxGeometry(width, 0.1, length),
            new THREE.MeshStandardMaterial({
                color: 0x9d978c,
                roughness: 0.3,
                metalness: 0.1,
            })
        );

        floor.position.set(centerX, -0.05, centerZ);
        floor.receiveShadow = true;

        this.group.add(floor);
        const height = this.hall.height ?? 3.5;
        const wallThickness = 0.2;

        const wallMat = new THREE.MeshStandardMaterial({
            color: 0xf1eee2,
            roughness: 0.9,
        });

        const ceilingMat = new THREE.MeshStandardMaterial({
            color: 0xf4f4f2,
        });

        // Ceiling
        const ceiling = new THREE.Mesh(new THREE.BoxGeometry(width, 0.1, length), ceilingMat);
        ceiling.position.set(centerX, height + 0.05, centerZ);
        this.group.add(ceiling);

        // Side walls
        for (const side of [-1, 1]) {
            const wall = new THREE.Mesh(
                new THREE.BoxGeometry(wallThickness, height, length),
                wallMat
            );

            wall.position.set(centerX + (side * width) / 2, height / 2, centerZ);

            this.group.add(wall);
        }
    }
}
