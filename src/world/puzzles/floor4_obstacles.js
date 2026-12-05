import * as THREE from 'three';
import { createPaperBox } from '../entities/paper_box.js';
import { makeInteractable } from '../interactable.js';

export function addFloor4Obstacles({
    level,
    player,
    chair,
    dialogue,
    progression
}) {
    const group = new THREE.Group();
    group.name = 'floor4_obstacles';
    level.group.add(group);

    const falling = [];
    const removable = [];

    let climb = null;

    function carton(x, y, z, yaw = 0) {
        const box = createPaperBox();

        box.position.set(x, y, z);
        box.rotation.y = yaw;
        group.add(box);

        return box;
    }

    function collision(x, y, z, w, h, d) {
        const collider = {
            solid: true,
            box: new THREE.Box3(
                new THREE.Vector3(
                    x - w / 2,
                    y,
                    z - d / 2
                ),
                new THREE.Vector3(
                    x + w / 2,
                    y + h,
                    z + d / 2
                )
            )
        };

        level.colliders.push(collider);
        return collider;
    }

    const frontZ = 5.4;
    const rows = 12;
    const columns = 11;
    const spacing = 0.45;
    const rise = 0.30;

    // Front stack.
    for (let col = 0; col < columns; col++) {
        const x = (col - 5) * spacing;
        const center = Math.abs(col - 5) <= 1;

        for (let row = 0; row < rows; row++) {
            // Elevated opening in the middle.
            if (center && row >= 4 && row <= 7) continue;

            const box = carton(
                x + (Math.random() - 0.5) * 0.025,
                row * rise,
                frontZ + (Math.random() - 0.5) * 0.04,
                (Math.random() - 0.5) * 0.07
            );

            if (center && row < 4) {
                removable.push(box);
            }
        }
    }

    // Side stacks close off the landing.
    for (const side of [-1, 1]) {
        for (let col = 0; col < 7; col++) {
            for (let row = 0; row < rows; row++) {
                carton(
                    side * 2.48,
                    row * rise,
                    2.5 + col * spacing,
                    Math.PI / 2 +
                        (Math.random() - 0.5) * 0.05
                );
            }
        }

        collision(
            side * 2.48,
            0,
            3.85,
            0.48,
            3.9,
            3.3
        );
    }

    // Collision is independent of individual carton meshes.
    collision(-1.48, 0, frontZ, 1.65, 3.9, 0.45);
    collision(1.48, 0, frontZ, 1.65, 3.9, 0.45);

    const lowerBlock = collision(
        0, 0, frontZ, 1.35, 1.2, 0.45
    );

    collision(
        0, 2.4, frontZ, 1.35, 1.5, 0.45
    );

    // Fallen carton beyond the barricade.
    const overturned = carton(1.25, 0, 6.4, 0.5);
    overturned.rotation.z = Math.PI / 2;
    overturned.position.y = 0.24;

    for (let i = 0; i < 28; i++) {
        level.atmosphere?.paper(
            1.25 + (Math.random() - 0.5) * 1.8,
            6.4 + (Math.random() - 0.5) * 1.3
        );
    }

    // Invisible interaction volume over the opening.
    const trigger = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 1.2, 0.45),
        new THREE.MeshBasicMaterial({ visible: false })
    );

    trigger.position.set(0, 1.8, frontZ);
    group.add(trigger);

    makeInteractable(trigger, {
        id: 'floor4_box_opening',
        label: 'Climb through boxes',

        onInteract() {
            if (climb || progression.chairPlaced) return;

            if (
                player.position.z >= frontZ ||
                Math.abs(player.position.x) > 1.6
            ) return;

            const chairPosition = chair.getWorldPosition(
                new THREE.Vector3()
            );

            const chairReady =
                chair.visible &&
                chair.parent === level.group &&
                Math.abs(chairPosition.x) < 0.65 &&
                chairPosition.z > frontZ - 1.5 &&
                chairPosition.z < frontZ - 0.3;

            if (!chairReady) {
                dialogue.show([
                    'Too high to climb through.',
                    'I need something to stand on.'
                ], 'YOU', 'INSPECT');

                return;
            }

            player.keys = {};

            climb = {
                elapsed: 0,
                dropped: false,
                points: [
                    player.camera.position.clone(),
                    new THREE.Vector3(0, 2.05, frontZ - 0.65),
                    new THREE.Vector3(0, 1.8, frontZ),
                    new THREE.Vector3(0, 1.8, frontZ + 0.5),
                    new THREE.Vector3(0, 1.55, frontZ + 1.05)
                ]
            };
        }
    });

    function dropBoxes() {
        for (const box of removable) {
            falling.push({
                box,
                velocity: new THREE.Vector3(
                    (Math.random() - 0.5) * 1.5,
                    0.5 + Math.random(),
                    0.8 + Math.random() * 1.1
                ),
                spin: new THREE.Vector3(
                    Math.random() * 4,
                    Math.random() * 3,
                    Math.random() * 4
                )
            });
        }
    }

    return {
        get climbing() {
            return Boolean(climb);
        },

        update(delta) {
            if (climb) {
                player.keys = {};
                climb.elapsed += delta;

                const progress = Math.min(
                    climb.elapsed / 0.35,
                    4
                );

                const segment = Math.min(
                    Math.floor(progress),
                    3
                );

                const blend = THREE.MathUtils.smoothstep(
                    progress - segment,
                    0,
                    1
                );

                player.camera.position.lerpVectors(
                    climb.points[segment],
                    climb.points[segment + 1],
                    blend
                );

                if (progress >= 2 && !climb.dropped) {
                    climb.dropped = true;
                    dropBoxes();
                }

                if (progress >= 4) {
                    const landing = climb.points[4];

                    player.position.set(
                        landing.x,
                        0,
                        landing.z
                    );

                    player.groundY = 0;
                    player.posture = 'standing';

                    lowerBlock.solid = false;
                    progression.chairPlaced = true;

                    trigger.userData.interactable = false;
                    climb = null;
                }
            }

            for (let i = falling.length - 1; i >= 0; i--) {
                const entry = falling[i];

                entry.velocity.y -= 9.81 * delta;

                entry.box.position.addScaledVector(
                    entry.velocity,
                    delta
                );

                entry.box.rotation.x += entry.spin.x * delta;
                entry.box.rotation.y += entry.spin.y * delta;
                entry.box.rotation.z += entry.spin.z * delta;

                if (entry.box.position.y <= 0.18) {
                    entry.box.position.y = 0.18;
                    falling.splice(i, 1);
                }
            }
        }
    };
}
