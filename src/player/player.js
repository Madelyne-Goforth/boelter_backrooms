import * as THREE from 'three';

// Player eye heights
const standingHeight = 1.7;
const crouchHeight = 1.3;
const lowCrawlHeight = 0.3;

export class Player {
    constructor(camera, domElement, elevator) {
        this.camera = camera;
        this.domElement = domElement;
        this.elevator = elevator;

        this.position = new THREE.Vector3(0, 0, 0);

        this.yaw = Math.PI;
        this.pitch = 0;

        this.radius = 0.25;
        this.eyeHeight = standingHeight;
        this.targetEyeHeight = standingHeight;
        this.groundY = 0;

        this.isLocked = false;
        this.keys = {};

        // Movement speeds
        this.walkSpeed = 3.2;
        this.sprintSpeed = 5.5;
        this.crouchSpeed = 1.8;
        this.crawlSpeed = 0.8;

        // Posture
        this.posture = 'standing';

        // Elevator and Floor 2
        this.canExitElevator = false;
        this.hasExitedElevator = false;

        // Camera movement effects
        this.shakeAmount = 0;
        this.shakeTime = 0;
        this.shakeDuration = 0;

        this.colliders = [];

        this.setupMouseLook();
        this.setupKeyboard();
    }

    setupMouseLook() {
        this.camera.rotation.order = 'YXZ';

        this.domElement.addEventListener('click', () => {
            if (!this.isLocked) {
                this.domElement.requestPointerLock();
            }
        });

        document.addEventListener('pointerlockchange', () => {
            this.isLocked = document.pointerLockElement === this.domElement;

            if (!this.isLocked) {
                this.keys = {};
            }
        });

        document.addEventListener('mousemove', (event) => {
            if (!this.isLocked) return;

            const sensitivity = 0.002;

            this.yaw -= event.movementX * sensitivity;
            this.pitch -= event.movementY * sensitivity;

            this.pitch = THREE.MathUtils.clamp(this.pitch, -Math.PI / 2 + 0.05, Math.PI / 2 - 0.05);

            this.camera.rotation.set(this.pitch, this.yaw, 0);
        });

        // Face elevator doors
        this.camera.rotation.set(this.pitch, this.yaw, 0);
    }

    setupKeyboard() {
        document.addEventListener('keydown', (event) => {
            this.keys[event.code] = true;

            if (!this.isLocked) return;

            if (
                event.code === 'Space' ||
                event.code === 'ControlLeft' ||
                event.code === 'ControlRight'
            ) {
                event.preventDefault();
            }

            if (event.repeat) return;

            // C: crouch
            if (event.code === 'KeyC') {
                this.posture = this.posture === 'crouching' ? 'standing' : 'crouching';
            }

            // Z: prone
            if (event.code === 'KeyZ') {
                this.posture = this.posture === 'prone' ? 'standing' : 'prone';
            }

            // Space: stand
            if (event.code === 'Space') {
                this.posture = 'standing';
            }
        });

        document.addEventListener('keyup', (event) => {
            this.keys[event.code] = false;
        });

        window.addEventListener('blur', () => {
            this.keys = {};
        });
    }

    // Allow exit only after the elevator arrives
    setElevatorExit(enabled) {
        this.canExitElevator = enabled;
    }

    // Camera shake for elevator motion
    shake(amount = 0.025, duration = 0.4) {
        this.shakeAmount = amount;
        this.shakeDuration = duration;
        this.shakeTime = duration;
    }

    updateMovement(delta) {
        if (!this.isLocked) return;

        const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));

        const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

        const direction = new THREE.Vector3();

        if (this.keys.KeyW) direction.add(forward);
        if (this.keys.KeyS) direction.sub(forward);
        if (this.keys.KeyD) direction.add(right);
        if (this.keys.KeyA) direction.sub(right);

        if (direction.lengthSq() > 0) {
            direction.normalize();
        }

        const sprinting = this.keys.ShiftLeft || this.keys.ShiftRight;

        let speed = this.walkSpeed;

        if (this.posture === 'prone') {
            speed = this.crawlSpeed;
        } else if (this.posture === 'crouching') {
            speed = this.crouchSpeed;
        } else if (sprinting) {
            speed = this.sprintSpeed;
        }

        this.position.addScaledVector(direction, speed * delta);

        this.checkCollision();

        this.camera.position.x = this.position.x;
        this.camera.position.z = this.position.z;
    }

    checkCollision() {
        if (this.colliders.length) {
            this.resolveCollisions();
            return;
        }
        if (!this.elevator) return;

        const halfWidth = this.elevator.width / 2;
        const halfDepth = this.elevator.depth / 2;
        const wallThickness = this.elevator.thickness;

        const maxX = halfWidth - wallThickness - this.radius;

        const maxZ = halfDepth - wallThickness - this.radius;

        const elevatorFront = maxZ;
        const elevatorBack = -maxZ;

        // Normal elevator collision
        if (!this.canExitElevator) {
            this.position.x = THREE.MathUtils.clamp(this.position.x, -maxX, maxX);

            this.position.z = THREE.MathUtils.clamp(this.position.z, elevatorBack, elevatorFront);

            return;
        }

        // Floor 2 exit is on the positive Z side
        const doorHalfWidth = this.elevator.doorWidth / 2 - this.radius;

        // The player can only pass through the doorway
        const insideDoorway = Math.abs(this.position.x) <= doorHalfWidth;

        // Prevent walking through the front wall
        if (!insideDoorway && !this.hasExitedElevator && this.position.z > elevatorFront) {
            this.position.z = elevatorFront;
        }

        // Keep the player inside the elevator's side walls til doorway
        if (this.position.z <= elevatorFront) {
            this.position.x = THREE.MathUtils.clamp(this.position.x, -maxX, maxX);
        }

        // Mark the player as having left the elevator
        if (this.position.z > elevatorFront) {
            this.hasExitedElevator = true;
        }

        // Floor 2 placeholder platform boundaries
        if (this.hasExitedElevator) {
            const roomMaxX = 3.5 - this.radius;
            const roomMaxZ = 8.1 - this.radius;

            this.position.x = THREE.MathUtils.clamp(this.position.x, -roomMaxX, roomMaxX);

            this.position.z = Math.min(this.position.z, roomMaxZ);

            // Prevent walking through the elevator's side walls
            if (this.position.z < elevatorFront && Math.abs(this.position.x) > doorHalfWidth) {
                this.position.z = elevatorFront;
            }

            this.position.z = Math.max(this.position.z, elevatorBack);
        }
    }

    updatePosture(delta) {
        if (this.posture === 'crouching') {
            this.targetEyeHeight = crouchHeight;
        } else if (this.posture === 'prone') {
            this.targetEyeHeight = lowCrawlHeight;
        } else {
            this.targetEyeHeight = standingHeight;
        }

        const transitionSpeed = 5;
        const step = transitionSpeed * delta;

        const difference = this.targetEyeHeight - this.eyeHeight;

        if (Math.abs(difference) <= step) {
            this.eyeHeight = this.targetEyeHeight;
        } else {
            this.eyeHeight += Math.sign(difference) * step;
        }

        this.camera.position.y = this.groundY + this.eyeHeight;

        // Temp camera shake
        if (this.shakeTime > 0) {
            this.shakeTime = Math.max(0, this.shakeTime - delta);

            const fade = this.shakeDuration > 0 ? this.shakeTime / this.shakeDuration : 0;

            const amount = this.shakeAmount * fade;

            this.camera.position.x += (Math.random() - 0.5) * amount;

            this.camera.position.y += (Math.random() - 0.5) * amount;

            this.camera.position.z += (Math.random() - 0.5) * amount;
        }
    }

    setColliders(list) {
        this.colliders = list;
    }

    resolveWallCollision(c) {
        const p = this.position;
        const r = this.radius;

        const [x1, z1] = c.start;
        const [x2, z2] = c.end;

        const dx = x2 - x1;
        const dz = z2 - z1;
        const length = Math.hypot(dx, dz);

        if (length < 1e-8) return;

        // Wall tangent and normal vectors
        const ux = dx / length;
        const uz = dz / length;

        const nx = -uz;
        const nz = ux;

        // Convert player position into wall-local coordinates
        const px = p.x - x1;
        const pz = p.z - z1;

        const u = px * ux + pz * uz;
        const v = px * nx + pz * nz;

        const halfT = c.thickness / 2;

        // Find closest point on wall rectangle
        const cu = THREE.MathUtils.clamp(u, 0, length);
        const cv = THREE.MathUtils.clamp(v, -halfT, halfT);

        const du = u - cu;
        const dv = v - cv;
        const d2 = du * du + dv * dv;

        if (d2 >= r * r) return;

        let pushU = 0;
        let pushV = 0;

        if (d2 > 1e-8) {
            const d = Math.sqrt(d2);
            const push = (r - d) / d;

            pushU = du * push;
            pushV = dv * push;
        } else {
            // Player center is inside wall
            const options = [
                [u, -u - r, 0],
                [length - u, length - u + r, 0],
                [v + halfT, 0, -halfT - v - r],
                [halfT - v, 0, halfT - v + r],
            ];

            options.sort((a, b) => a[0] - b[0]);

            pushU = options[0][1];
            pushV = options[0][2];
        }

        // Transform collision correction back to world space
        p.x += pushU * ux + pushV * nx;
        p.z += pushU * uz + pushV * nz;
    }

    resolveCollisions() {
        const p = this.position;
        const r = this.radius;

        for (let pass = 0; pass < 3; pass++) {
            for (const c of this.colliders) {
                if (!c.solid) continue;
                const b = c.box;

                // Check vertical clearance for ALL colliders,
                // including generated walls and doorway lintels.
                const offsetY = c.owner?.position.y ?? 0;

                const bottom = b.min.y + offsetY;
                const top = b.max.y + offsetY;

                const playerBottom = this.groundY;
                const playerTop = this.groundY + this.eyeHeight + 0.15;

                // Ignore objects above or below the player.
                if (playerTop <= bottom || playerBottom >= top) {
                    continue;
                }

                // Handle rotated walls separately
                if (c.type === 'wall') {
                    this.resolveWallCollision(c);
                    continue;
                }

                const cx = THREE.MathUtils.clamp(p.x, b.min.x, b.max.x);
                const cz = THREE.MathUtils.clamp(p.z, b.min.z, b.max.z);
                const dx = p.x - cx;
                const dz = p.z - cz;
                const d2 = dx * dx + dz * dz;
                if (d2 >= r * r) continue;

                if (d2 > 1e-8) {
                    const d = Math.sqrt(d2);
                    const push = (r - d) / d;
                    p.x += dx * push;
                    p.z += dz * push;
                } else {
                    const opts = [
                        [p.x - b.min.x, () => (p.x = b.min.x - r)],
                        [b.max.x - p.x, () => (p.x = b.max.x + r)],
                        [p.z - b.min.z, () => (p.z = b.min.z - r)],
                        [b.max.z - p.z, () => (p.z = b.max.z + r)],
                    ];
                    opts.sort((a, b) => a[0] - b[0])[0][1]();
                }
            }
        }
    }
}
