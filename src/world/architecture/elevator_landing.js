
import * as THREE from 'three';
import { materials } from '../styles/materials.js';

export function addElevatorLanding(group, colliders, door) {
    const {
        id,
        start,
        end,
        elevation = 0,
        height = 3.9,
        floor,
        hallSide = 1
    } = door;

    const dx = end[0] - start[0];
    const dz = end[1] - start[1];
    const width = Math.hypot(dx, dz);

    const root = new THREE.Group();
    root.name = id;

    root.position.set(
        (start[0] + end[0]) / 2,
        elevation,
        (start[1] + end[1]) / 2
    );

    root.rotation.y = -Math.atan2(dz, dx);

    const steel =
        materials[door.material] ?? materials.elevatorSteel;

    const frame = materials.elevatorFrame;
    const track = materials.elevatorTrack;

    const frameWidth = 0.15;
    const openingWidth = width - frameWidth * 2;
    const doorHeight = Math.min(2.7, height - 0.15);
    const leafWidth = openingWidth / 2;
    const gap = 0.012;

    function box(w, h, d, x, y, z, material) {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, d),
            material
        );

        mesh.position.set(x, y, z);
        root.add(mesh);

        return mesh;
    }

    // Vertical jambs
    for (const side of [-1, 1]) {
        box(
            frameWidth,
            doorHeight,
            0.25,
            side * (width / 2 - frameWidth / 2),
            doorHeight / 2,
            0,
            frame
        );
    }

    // Upper frame
    box(
        width,
        0.15,
        0.25,
        0,
        doorHeight + 0.075,
        0,
        frame
    );

    // Fill the space above the elevator.
    const remainingHeight = height - doorHeight - 0.15;

    if (remainingHeight > 0) {
        box(
            width,
            remainingHeight,
            0.2,
            0,
            doorHeight + 0.15 + remainingHeight / 2,
            0,
            materials.wall
        );
    }

    // Recessed sliding doors
    const leftDoor = box(
        leafWidth - gap / 2,
        doorHeight,
        0.065,
        -leafWidth / 2,
        doorHeight / 2,
        -0.18 * hallSide,
        steel
    );

    const rightDoor = box(
        leafWidth - gap / 2,
        doorHeight,
        0.065,
        leafWidth / 2,
        doorHeight / 2,
        -0.18 * hallSide,
        steel
    );

    // Threshold bridging the recessed cab and hallway
    box(
        openingWidth,
        0.025,
        0.75,
        0,
        0.0125,
        -0.25 * hallSide,
        frame
    );

    for (const z of [-0.07, 0.02]) {
        box(
            openingWidth,
            0.008,
            0.015,
            0,
            0.027,
            z,
            track
        );
    }

    // Floor indicator
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;

    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    const displayMaterial = new THREE.MeshBasicMaterial({
        map: texture
    });

    const display = new THREE.Mesh(
        new THREE.PlaneGeometry(0.52, 0.195),
        displayMaterial
    );

    display.position.set(
        0,
        doorHeight + 0.32,
        0.12 * hallSide
    );

    if (hallSide < 0) display.rotation.y = Math.PI;

    root.add(display);

    function setDisplay(value) {
        ctx.fillStyle = '#171a1b';
        ctx.fillRect(0, 0, 256, 96);

        ctx.fillStyle = '#efb76a';
        ctx.font = 'bold 64px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.fillText(String(value), 128, 48);
        texture.needsUpdate = true;
    }

    setDisplay(floor ?? '-');

    // Exterior call panel
    const panelX = (width / 2 + 0.28) * hallSide;
    const panelZ = 0.135 * hallSide;

    box(
        0.20,
        0.38,
        0.06,
        panelX,
        1.25,
        panelZ,
        steel
    );

    const buttons = [];

    function addCallButton(direction, y) {
        const material = new THREE.MeshStandardMaterial({
            color: 0x25282b,
            metalness: 0.4,
            roughness: 0.4,
            emissive: 0xffb65c,
            emissiveIntensity: 0
        });

        const button = new THREE.Mesh(
            new THREE.CylinderGeometry(
                0.055, 0.055, 0.025, 32
            ),
            material
        );

        button.rotation.x = Math.PI / 2;

        button.position.set(
            panelX,
            y,
            panelZ + 0.04 * hallSide
        );

        button.userData = {
            interactable: true,
            kind: 'elevatorCall',
            id: `${id}_${direction}`,
            floor,
            landingId: id,
            direction,
            operational: door.operational === true,
            lockedMessage: door.lockedMessage,
            label: `Call elevator (${direction})`
        };

        root.add(button);
        buttons.push(button);

        // Illuminated arrow symbol
        const arrowCanvas = document.createElement('canvas');
        arrowCanvas.width = 64;
        arrowCanvas.height = 64;

        const ac = arrowCanvas.getContext('2d');

        ac.fillStyle = '#dedede';
        ac.font = 'bold 46px sans-serif';
        ac.textAlign = 'center';
        ac.textBaseline = 'middle';
        ac.fillText(
            direction === 'up' ? '▲' : '▼',
            32, 32
        );

        const arrow = new THREE.Mesh(
            new THREE.PlaneGeometry(0.075, 0.075),
            new THREE.MeshBasicMaterial({
                map: new THREE.CanvasTexture(arrowCanvas),
                transparent: true,
                depthWrite: false
            })
        );

        arrow.position.copy(button.position);
        arrow.position.z += 0.015 * hallSide;

        if (hallSide < 0) arrow.rotation.y = Math.PI;

        arrow.userData = button.userData;
        root.add(arrow);
    }

    addCallButton('up', 1.34);
    addCallButton('down', 1.16);

    group.add(root);

    // Landing door collision
    const collider = {
        type: 'wall',
        start: [...start],
        end: [...end],
        thickness: 0.12,
        solid: true,
        box: new THREE.Box3(
            new THREE.Vector3(
                Math.min(start[0], end[0]) - 0.06,
                elevation,
                Math.min(start[1], end[1]) - 0.06
            ),
            new THREE.Vector3(
                Math.max(start[0], end[0]) + 0.06,
                elevation + doorHeight,
                Math.max(start[1], end[1]) + 0.06
            )
        )
    };

    colliders.push(collider);

    let progress = 0;

    return {
        id,
        type: 'elevator',
        floor,
        operational: door.operational === true,
        root,
        collider,

        setDisplay,

        setCalled(called) {
            for (const button of buttons) {
                button.material.emissiveIntensity =
                    called ? 1.5 : 0;
            }
        },

        setProgress(value) {
            progress = THREE.MathUtils.clamp(value, 0, 1);

            const eased =
                progress * progress * (3 - 2 * progress);

            leftDoor.position.x =
                -leafWidth / 2 - leafWidth * eased;

            rightDoor.position.x =
                leafWidth / 2 + leafWidth * eased;

            collider.solid = progress < 0.95;
        },

        update() {
            // Animation is controlled by ElevatorTravel.
        }
    };
}
