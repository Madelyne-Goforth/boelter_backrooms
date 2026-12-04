import * as THREE from 'three';

export class LevelTransitions {
    constructor({
        scene,
        player,
        floorManager,
        progression,
        floor4,
        floor5,
        warped
    }) {
        Object.assign(this, {
            scene,
            player,
            floorManager,
            progression
        });

        this.markers = [];

        // Temporary interaction at the southeast stair landing.
        this.addMarker(
            floor4.group,
            [-7.15, 1.2, -2.6],
            'Enter upper stairwell',
            () => {
                progression.mazeEntered = true;
                floorManager.activate('5_warped');
            }
        );

        const exit = warped.metadata.exit;

        const point = Array.isArray(exit)
            ? exit
            : exit?.position;

        if (Array.isArray(point) && point.length === 3) {
            this.addMarker(
                warped.group,
                [point[0], point[1] + 1.2, point[2]],
                'Leave the maze',
                () => {
                    progression.mazeCompleted = true;
                    floorManager.activate(5);
                }
            );
        } else {
            console.warn('Warped maze exit coordinates missing');
        }

        this.addMarker(
            floor5.group,
            [-7.15, 1.2, -2.6],
            'Find the exit',
            () => {
                if (!progression.mazeCompleted) return;

                // Exterior implementation deliberately deferred.
                progression.escaped = true;

                const message = document.createElement('div');

                Object.assign(message.style, {
                    position: 'fixed',
                    inset: '0',
                    background: '#080b10',
                    color: '#eee',
                    display: 'grid',
                    placeItems: 'center',
                    font: '24px monospace',
                    zIndex: '1000'
                });

                message.textContent = 'You escaped.';

                document.body.appendChild(message);
                document.exitPointerLock?.();
                player.keys = {};
            }
        );
    }

    addMarker(group, position, label, callback) {
        const marker = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 0.7, 0.12),
            new THREE.MeshStandardMaterial({
                color: 0x354a45,
                emissive: 0x345e49,
                emissiveIntensity: 0.5
            })
        );

        marker.position.set(...position);

        marker.userData = {
            kind: 'levelTransition',
            label,
            interactable: true,
            onInteract: callback
        };

        group.add(marker);
        this.markers.push(marker);
    }

    update() {
        const finalMarker = this.markers.find(
            marker => marker.userData.label === 'Find the exit'
        );

        if (finalMarker) {
            finalMarker.visible = this.progression.mazeCompleted;
            finalMarker.userData.interactable =
                this.progression.mazeCompleted;
        }
    }
}
