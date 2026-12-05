import * as THREE from 'three';
import { FloorBuilder } from '../architecture/floor_builder.js';
import layout from '../maps/layouts/floor5_warped.json';

export class Floor5Warped extends FloorBuilder {
    constructor() {
        super(layout);

        this.spawn = layout.metadata.spawn;
        this.metadata = layout.metadata;
        this.flickerFixtures = [];
        this.flickerTime = 0;

        this.installFlickeringLights();
    }

    installFlickeringLights() {
        let seed = 8317;

        const random = () => {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        };

        this.group.traverse(object => {
            if (object.isLight) object.intensity = 0;
        });

        const housingMaterial = new THREE.MeshStandardMaterial({
            color: 0x777970,
            roughness: 0.9
        });

        const housingGeometry = new THREE.BoxGeometry(
            1.25, 0.10, 0.24
        );

        const tubeGeometry = new THREE.BoxGeometry(
            1.12, 0.035, 0.065
        );

        // Maze uses 5-meter cells.
        for (let row = 0; row < 30; row++) {
            for (let col = 0; col < 30; col++) {
                if (random() > 0.065) continue;

                const x = col * 5;
                const z = 4.9 + row * 5;

                const fixture = new THREE.Group();
                fixture.position.set(x, 3.05, z);

                fixture.rotation.y =
                    random() > 0.5 ? Math.PI / 2 : 0;

                this.group.add(fixture);

                const housing = new THREE.Mesh(
                    housingGeometry,
                    housingMaterial
                );

                fixture.add(housing);

                const tubeMaterial =
                    new THREE.MeshStandardMaterial({
                        color: 0xc9c8b8,
                        emissive: 0xe2e9c8,
                        emissiveIntensity: 0.6
                    });

                for (const side of [-1, 1]) {
                    const tube = new THREE.Mesh(
                        tubeGeometry,
                        tubeMaterial
                    );

                    tube.position.set(
                        0, -0.065, side * 0.065
                    );

                    fixture.add(tube);
                }

                this.flickerFixtures.push({
                    fixture,
                    tubeMaterial,
                    phase: random() * 100,
                    frequency: 4 + random() * 18,
                    brightness: 0.5 + random() * 0.5
                });
            }
        }

        // Reusable pool: avoid dozens of active point lights.
        this.lightPool = [];

        for (let i = 0; i < 8; i++) {
            const light = new THREE.PointLight(
                0xe0e6c7, 0, 8, 2
            );

            this.group.add(light);
            this.lightPool.push(light);
        }
    }

    update(delta) {
        super.update(delta);
        this.flickerTime += delta;

        for (const entry of this.flickerFixtures) {
            const t = this.flickerTime + entry.phase;

            const unstable =
                Math.sin(t * entry.frequency) *
                Math.sin(t * 2.7);

            entry.currentBrightness =
                unstable > 0.48
                    ? 0.025
                    : entry.brightness;

            entry.tubeMaterial.emissiveIntensity =
                entry.currentBrightness * 1.8;
        }
    }

    updateNearbyLights(position) {
        const nearest = [...this.flickerFixtures]
            .sort((a, b) =>
                a.fixture.position.distanceToSquared(position) -
                b.fixture.position.distanceToSquared(position)
            )
            .slice(0, this.lightPool.length);

        this.lightPool.forEach((light, i) => {
            const entry = nearest[i];

            if (!entry) {
                light.intensity = 0;
                return;
            }

            light.position.copy(entry.fixture.position);
            light.position.y -= 0.25;

            light.intensity =
                14 * entry.currentBrightness;
        });
    }
}
