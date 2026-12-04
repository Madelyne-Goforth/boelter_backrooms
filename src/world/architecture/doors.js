import * as THREE from 'three';
import { materials } from '../styles/materials.js';

const glassMaterial = materials.glass;
const frameMaterial = materials.aluminum;

export function addDoor(group, colliders, door) {
    const {
        start,
        end,
        height = 2.2,
        elevation = 0,
        type = "closed"
    } = door;

    const panelMaterial = materials[door.material] ?? materials.door;

    if (
        !Array.isArray(start) ||
        !Array.isArray(end) ||
        start.length !== 2 ||
        end.length !== 2
    ) {
        console.warn("Skipping invalid door:", door);
        return null;
    }

    const dx = end[0] - start[0];
    const dz = end[1] - start[1];
    const width = Math.hypot(dx, dz);

    if (width < 1e-8) return null;

    const root = new THREE.Group();
    root.position.set(start[0], elevation, start[1]);
    root.rotation.y = -Math.atan2(dz, dx);

    const pivot = new THREE.Group();
    root.add(pivot);

    const glass = type === "glass" || type === "glassSwing";
    const glassMaterial = new THREE.MeshStandardMaterial({
        color: 0xc4dce5,
        transparent: true,
        opacity: 0.18,
        roughness: 0.12,
        metalness: 0.1,
        depthWrite: false,
        side: THREE.DoubleSide
    });

    function box(parent, w, h, d, x, y, material) {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, d),
            material
        );

        mesh.position.set(x, y, 0);
        parent.add(mesh);
        return mesh;
    }

    // Main door panel
    const secondPivot = new THREE.Group();

    if (glass) {
        const leafWidth = width / 2;
        const f = 0.045;

        secondPivot.position.x = width;
        root.add(secondPivot);

        function buildGlassLeaf(parent, direction) {
            const center = direction * leafWidth / 2;

            // Glass panel
            box(parent, leafWidth - 2*f, height - 2*f,
                0.025, center, height / 2, glassMaterial);

            // Vertical aluminum frame
            for (const x of [0, direction * leafWidth]) {
                box(parent, f, height, 0.07,
                    x, height / 2, frameMaterial);
            }

            // Horizontal aluminum frame
            for (const y of [f / 2, height - f / 2]) {
                box(parent, leafWidth, f, 0.07,
                    center, y, frameMaterial);
            }

            // Push bar
            const bar = box(
                parent, leafWidth - 0.16, 0.065, 0.06,
                center, height * 0.45, frameMaterial
            );

            bar.position.z = 0.09;
        }

        buildGlassLeaf(pivot, 1);
        buildGlassLeaf(secondPivot, -1);

    } else {
        box(pivot, width, height, 0.05,
            width / 2, height / 2, panelMaterial);
    }

    // Door frame
    const f = 0.06;

    box(root, f, height, 0.12, 0,
        height / 2, frameMaterial);

    box(root, f, height, 0.12, width,
        height / 2, frameMaterial);

    box(root, width, f, 0.12, width / 2,
        height, frameMaterial);

    // Handle
    if (!glass) {
        box(pivot, 0.12, 0.04, 0.15,
            width - 0.15, height * 0.45, frameMaterial);
    }

    group.add(root);

    const collider = {
        type: "wall",
        start: [...start],
        end: [...end],
        thickness: 0.05,
        solid: true,
        box: new THREE.Box3(
            new THREE.Vector3(
                Math.min(start[0], end[0]) - 0.04,
                elevation,
                Math.min(start[1], end[1]) - 0.04
            ),
            new THREE.Vector3(
                Math.max(start[0], end[0]) + 0.04,
                elevation + height,
                Math.max(start[1], end[1]) + 0.04
            )
        )
    };

    colliders.push(collider);

    let open = false;

    if (glass) {
        for (const leaf of [pivot, secondPivot]) {
            leaf.traverse(obj => {
                if (!obj.isMesh) return;

                obj.userData.interactable = true;
                obj.userData.id = door.id;
                obj.userData.kind = "glassDoor";
                obj.userData.label = "Open door";

                obj.userData.onInteract = () => {
                    open = !open;

                    for (const leaf of [pivot, secondPivot]) {
                        leaf.traverse(mesh => {
                            if (mesh.isMesh) {
                                mesh.userData.label =
                                    open ? "Close door" : "Open door";
                            }
                        });
                    }
                };
            });
        }
    }

    return {
        id: door.id,
        root,
        pivot,
        collider,

        toggle() {
            if (glass) open = !open;
        },

        openFromStairwell() {
            open = true;
            this.update(1);
        },

        update(delta) {
            const target = open ? Math.PI / 2 : 0;

            pivot.rotation.y = THREE.MathUtils.lerp(
                pivot.rotation.y,
                target,
                Math.min(1, delta * 8)
            );

            if (glass) {
                secondPivot.rotation.y = -pivot.rotation.y;
            }

            collider.solid =
                Math.abs(pivot.rotation.y) < 1.4;
        }
    };
}