import * as THREE from 'three';

export class Interaction {
    constructor(camera, scene, onInteract, maxDistance = 2.5) {
        this.camera = camera;
        this.scene = scene;
        this.onInteract = onInteract;

        this.raycaster = new THREE.Raycaster();
        this.raycaster.far = maxDistance;

        this.center = new THREE.Vector2(0, 0);
        this.target = null;

        this.warnedMeshes = new WeakSet();

        this.handleKeyDown = this.handleKeyDown.bind(this);
        window.addEventListener('keydown', this.handleKeyDown);
    }

    // find out which mesh is having a stroke
    reportInvalidMesh(object, error = null) {
        if (this.warnedMeshes.has(object)) return;

        this.warnedMeshes.add(object);

        const parents = [];
        let current = object.parent;

        while (current) {
            parents.push(current.name || current.type);
            current = current.parent;
        }

        console.warn('INVALID MESH:', {
            name: object.name,
            id: object.userData.id,
            kind: object.userData.kind,
            uuid: object.uuid,

            parents,

            position: object.getWorldPosition(new THREE.Vector3()).toArray(),

            geometry: object.geometry?.type,
            groups: object.geometry?.groups,
            material: object.material,
            userData: object.userData,

            error,
            object,
        });
    }

    getTarget() {
        this.raycaster.setFromCamera(this.center, this.camera);

        const candidates = [];

        // dont raycast hidden floors
        this.scene.traverseVisible((object) => {
            if (!object.isMesh) return;

            const material = object.material;

            const invalidMaterial =
                !material ||
                (Array.isArray(material) &&
                    object.geometry.groups.some((group) => !material[group.materialIndex]));

            if (invalidMaterial) {
                this.reportInvalidMesh(object);
                return;
            }

            candidates.push(object);
        });

        let hits = [];

        try {
            hits = this.raycaster.intersectObjects(candidates, false);
        } catch (error) {
            // isolate the broken mesh if the first check missed it
            for (const object of candidates) {
                try {
                    const objectHits = this.raycaster.intersectObject(object, false);

                    hits.push(...objectHits);
                } catch (meshError) {
                    this.reportInvalidMesh(object, meshError);
                }
            }

            hits.sort((a, b) => a.distance - b.distance);
        }

        for (const hit of hits) {
            const object = hit.object;

            // disabled objects dont block interaction
            if (object.userData.interactable === false) {
                continue;
            }

            if (object.userData.interactable === true) {
                return object;
            }

            // solid objects block the ray
            return null;
        }

        return null;
    }

    update() {
        this.target = this.getTarget();
        return this.target;
    }

    handleKeyDown(event) {
        if (event.code !== 'KeyF' || event.repeat) return;

        // dont interact while typing duhhhhh
        const active = document.activeElement;

        if (
            active?.tagName === 'INPUT' ||
            active?.tagName === 'TEXTAREA' ||
            active?.isContentEditable
        )
            return;

        const target = this.getTarget();

        if (!target) return;

        this.onInteract?.(target.userData, target);
    }

    dispose() {
        window.removeEventListener('keydown', this.handleKeyDown);
    }
}
