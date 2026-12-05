import * as THREE from 'three';

export class HeldAxe {
    constructor(camera, inventory, player) {
        Object.assign(this, { camera, inventory, player });
        this.root = new THREE.Group();
        this.root.visible = false;
        camera.add(this.root);
        const wood = new THREE.MeshStandardMaterial({
            color: 0x795037,
            roughness: 0.85,
            depthTest: false,
            depthWrite: false,
        });
        const steel = new THREE.MeshStandardMaterial({
            color: 0x929ba1,
            metalness: 0.55,
            roughness: 0.35,
            depthTest: false,
            depthWrite: false,
        });
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.62, 12), wood);
        this.root.add(handle);
        const shape = new THREE.Shape();
        shape.moveTo(-0.045, -0.055);
        shape.lineTo(0.08, -0.06);
        shape.lineTo(0.2, -0.12);
        shape.quadraticCurveTo(0.25, 0, 0.2, 0.12);
        shape.lineTo(0.08, 0.06);
        shape.lineTo(-0.045, 0.055);
        shape.closePath();
        const head = new THREE.Mesh(
            new THREE.ExtrudeGeometry(shape, {
                depth: 0.035,
                bevelEnabled: true,
                bevelSize: 0.008,
                bevelThickness: 0.008,
                bevelSegments: 2,
            }),
            steel
        );
        head.position.set(0, 0.24, -0.018);
        head.rotation.y = Math.PI / 2;
        this.root.add(head);
        handle.position.y += 0.27;
        head.position.y += 0.27;
        this.root.traverse((object) => {
            if (object.isMesh) {
                object.renderOrder = 1000;
                object.frustumCulled = false;
            }
        });
        this.elapsed = 1;
        this.duration = 0.52;
        this.hitSent = false;
        this.bob = 0;
        this.ray = new THREE.Raycaster();
        window.addEventListener('mousedown', (event) => {
            if (
                event.button !== 0 ||
                !document.pointerLockElement ||
                !this.root.visible ||
                this.elapsed < this.duration
            )
                return;
            this.elapsed = 0;
            this.hitSent = false;
        });
    }
    update(delta, uiOpen, scene) {
        this.root.visible = !uiOpen && this.inventory.getSelectedItem()?.id === 'axe';
        if (!this.root.visible) {
            this.elapsed = this.duration;
            return;
        }
        const moving = ['KeyW', 'KeyA', 'KeyS', 'KeyD'].some((key) => this.player.keys[key]);
        if (moving) this.bob += delta * 9;
        const bob = moving ? Math.sin(this.bob) * 0.012 : 0;
        this.elapsed = Math.min(this.duration, this.elapsed + delta);
        const t = this.elapsed / this.duration;
        const swing = Math.sin(Math.PI * t);
        const windup = Math.sin(Math.PI * Math.min(t / 0.24, 1)) * (t < 0.24 ? 1 : 0);
        const strike = t < 0.24 ? 0 : Math.sin((Math.PI * (t - 0.24)) / 0.76);
        this.root.rotation.set(-0.18 + 0.35 * windup - 1.25 * strike, -0.25, 0.35 + 0.28 * strike);
        const gripOffset = new THREE.Vector3(0, 0.27, 0).applyEuler(
            new THREE.Euler(-0.18, -0.25, 0.35)
        );
        this.root.position.set(
            0.34 - gripOffset.x - 0.1 * strike,
            -0.32 + bob - gripOffset.y + 0.05 * strike,
            -0.65 - gripOffset.z - 0.12 * strike
        );
        if (!this.hitSent && t >= 0.42 && t < 1) {
            this.hitSent = true;
            this.ray.setFromCamera(new THREE.Vector2(0, 0), this.camera);
            this.ray.far = 2.1;
            const hits = this.ray.intersectObjects(scene.children, true);
            for (const hit of hits) {
                let object = hit.object;
                let hidden = false;
                let callback = null;
                let own = false;
                while (object) {
                    if (!object.visible) hidden = true;
                    if (object === this.camera) own = true;
                    if (!callback && typeof object.userData.onAxeHit === 'function')
                        callback = object.userData.onAxeHit;
                    object = object.parent;
                }
                if (hidden || own) continue;
                if (callback) callback(hit);
                break;
            }
        }
    }
}
