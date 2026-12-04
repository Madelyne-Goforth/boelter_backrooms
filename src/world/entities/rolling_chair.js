import * as THREE from 'three';

const fabric = new THREE.MeshStandardMaterial({
    color: 0x30353b,
    roughness: 0.95,
});

const plastic = new THREE.MeshStandardMaterial({
    color: 0x18191b,
    roughness: 0.7,
});

const metal = new THREE.MeshStandardMaterial({
    color: 0x777c82,
    metalness: 0.65,
    roughness: 0.4,
});

export class RollingChair {
    constructor({ floor, player, x, z, yaw = 0 }) {
        this.floor = floor;
        this.player = player;
        this.radius = 0.34;
        this.velocity = new THREE.Vector3();
        this.grabbed = false;
        this.seatOffset = 0;

        this.group = new THREE.Group();
        this.group.position.set(x, 0, z);

        this.seat = new THREE.Group();
        this.seat.rotation.y = yaw;
        this.group.add(this.seat);

        this.casters = [];

        this.build();
        window.addEventListener('keydown', (event) => {
            if (
                event.code !== 'KeyG' ||
                event.repeat ||
                !document.pointerLockElement ||
                !this.floor.group.visible
            )
                return;
            if (this.player.seatedChair === this) {
                this.stand();
                return;
            }
            if (this.player.seatedChair) return;
            const nearby = this.floor.colliders
                .filter((c) => c.rollingChair)
                .map((c) => c.rollingChair);
            nearby.sort(
                (a, b) =>
                    a.group.position.distanceTo(this.player.position) -
                    b.group.position.distanceTo(this.player.position)
            );
            if (
                nearby[0] === this &&
                Math.hypot(
                    this.group.position.x - this.player.position.x,
                    this.group.position.z - this.player.position.z
                ) < 1.25
            )
                this.toggleSit();
        });
        window.addEventListener(
            'wheel',
            (event) => {
                if (this.player.seatedChair !== this || !document.pointerLockElement) return;
                event.preventDefault();
                this.seatOffset = THREE.MathUtils.clamp(
                    this.seatOffset - Math.sign(event.deltaY) * 0.025,
                    -0.12,
                    0.18
                );
                this.seat.position.y = this.seatOffset;
            },
            { passive: false }
        );
        floor.group.add(this.group);

        this.collider = {
            box: new THREE.Box3(),
            solid: true,
            owner: floor.group,
            rollingChair: this,
        };

        floor.colliders.push(this.collider);
        this.syncCollider();
    }

    box(parent, x, y, z, w, h, d, material) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);

        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    }

    cylinder(parent, x, y, z, radius, height, material) {
        const mesh = new THREE.Mesh(
            new THREE.CylinderGeometry(radius, radius, height, 12),
            material
        );

        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    }

    build() {
        // Hydraulic central column.
        this.cylinder(this.group, 0, 0.26, 0, 0.045, 0.42, metal);

        // Five-point base and swivel casters.
        for (let i = 0; i < 5; i++) {
            const angle = (i * Math.PI * 2) / 5;

            const leg = new THREE.Group();
            leg.rotation.y = angle;
            this.group.add(leg);

            this.box(leg, 0, 0.1, 0.15, 0.055, 0.05, 0.3, plastic);

            const caster = new THREE.Group();
            caster.position.set(0, 0.05, 0.29);
            leg.add(caster);

            const wheel = new THREE.Group();
            caster.add(wheel);

            const tire = this.cylinder(wheel, 0, 0, 0, 0.045, 0.045, plastic);

            tire.rotation.z = Math.PI / 2;

            // Visible hub for rolling animation.
            this.box(wheel, 0.024, 0, 0, 0.006, 0.05, 0.012, metal);

            this.casters.push({ caster, wheel, angle });
        }

        // Seat cushion.
        this.box(this.seat, 0, 0.49, 0, 0.46, 0.09, 0.45, fabric);

        // Back support and padded backrest.
        this.box(this.seat, 0, 0.68, 0.21, 0.07, 0.35, 0.06, metal);

        const back = this.box(this.seat, 0, 0.85, 0.23, 0.45, 0.46, 0.09, fabric);

        back.rotation.x = 0.08;

        // Armrests.
        for (const x of [-0.25, 0.25]) {
            this.box(this.seat, x, 0.59, 0.03, 0.035, 0.21, 0.04, plastic);

            this.box(this.seat, x, 0.7, 0, 0.075, 0.045, 0.29, plastic);
        }

        this.group.traverse((obj) => {
            if (!obj.isMesh) return;

            obj.userData = {
                interactable: true,
                kind: 'rollingChair',
                id: 'rolling_chair',
                label: 'Grab chair | G: Sit',
                onInteract: () => this.toggleGrab(),
            };
        });
    }

    toggleSit() {
        this.release();
        this.player.seatedChair = this;
        this.previousGroundY = this.player.groundY;
        this.collider.solid = false;
        this.velocity.set(0, 0, 0);
        this.setLabel('G: Stand | Scroll: Adjust height');
    }

    stand() {
        if (this.player.seatedChair !== this) return;
        const p = this.group.position;
        for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            const x = p.x + Math.sin(a) * 0.75,
                z = p.z + Math.cos(a) * 0.75;
            if (!this.blocked(x, z)) {
                this.player.position.x = x;
                this.player.position.z = z;
                break;
            }
        }
        this.player.groundY = this.previousGroundY ?? 0;
        this.player.seatedChair = null;
        this.collider.solid = true;
        this.setLabel('Grab chair | G: Sit');
    }

    toggleGrab() {
        if (this.player.seatedChair) return;
        if (this.grabbed) {
            this.release();
            return;
        }

        this.player.grabbedChair?.release();

        this.grabbed = true;
        this.player.grabbedChair = this;
        this.setLabel('Release chair');
    }

    release() {
        if (this.player.seatedChair === this) this.stand();
        this.grabbed = false;

        if (this.player.grabbedChair === this) {
            this.player.grabbedChair = null;
        }

        this.setLabel('Grab chair | G: Sit');
    }

    setLabel(label) {
        this.group.traverse((obj) => {
            if (obj.isMesh) obj.userData.label = label;
        });
    }

    syncCollider() {
        const p = this.group.position;
        const r = this.radius;

        this.collider.box.min.set(p.x - r, 0, p.z - r);

        this.collider.box.max.set(p.x + r, 1.1, p.z + r);
    }

    blocked(x, z) {
        for (const c of this.floor.colliders) {
            if (!c.solid || c === this.collider || !c.box) {
                continue;
            }

            const b = c.box;

            if (b.min.y >= 1.1 || b.max.y <= 0) {
                continue;
            }

            const cx = THREE.MathUtils.clamp(x, b.min.x, b.max.x);

            const cz = THREE.MathUtils.clamp(z, b.min.z, b.max.z);

            if ((x - cx) ** 2 + (z - cz) ** 2 < this.radius ** 2) return true;
        }

        return false;
    }

    update(delta) {
        if (this.player.seatedChair === this) {
            this.player.position.x = this.group.position.x;
            this.player.position.z = this.group.position.z;
            this.player.groundY = (this.previousGroundY ?? 0) - 0.48 + this.seatOffset;
            this.player.camera.position.y = this.player.groundY + this.player.eyeHeight;
            this.seat.rotation.y = this.player.yaw;
            return;
        }
        const p = this.group.position;
        const player = this.player;

        const offset = new THREE.Vector3(p.x - player.position.x, 0, p.z - player.position.z);

        const distance = offset.length();

        const moving = player.keys.KeyW || player.keys.KeyA || player.keys.KeyS || player.keys.KeyD;

        if (this.grabbed) {
            const target = new THREE.Vector3(
                player.position.x - Math.sin(player.yaw) * 1.05,
                0,
                player.position.z - Math.cos(player.yaw) * 1.05
            );

            this.velocity.copy(target.sub(p)).multiplyScalar(5).clampLength(0, 3.5);

            if (distance > 2.5) this.release();
        } else if (moving && distance < this.radius + player.radius + 0.15 && distance > 0.01) {
            this.velocity.addScaledVector(offset.normalize(), delta * 12);
        }

        this.velocity.clampLength(0, 3.5);

        const oldX = p.x;
        const oldZ = p.z;

        const nx = p.x + this.velocity.x * delta;
        const nz = p.z + this.velocity.z * delta;

        if (!this.blocked(nx, p.z)) {
            p.x = nx;
        } else {
            this.velocity.x = 0;
        }

        if (!this.blocked(p.x, nz)) {
            p.z = nz;
        } else {
            this.velocity.z = 0;
        }

        const dx = p.x - oldX;
        const dz = p.z - oldZ;
        const traveled = Math.hypot(dx, dz);

        if (traveled > 0.0001) {
            const direction = Math.atan2(dx, dz);

            for (const { caster, wheel, angle } of this.casters) {
                caster.rotation.y = direction - angle;
                wheel.rotation.x += traveled / 0.045;
            }

            // Slight independent seat swivel.
            this.seat.rotation.y += dx * 0.3;
        }

        this.velocity.multiplyScalar(Math.exp(-3.2 * delta));

        this.syncCollider();
    }
}
