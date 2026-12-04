// second floor - want flickering lights, lab, etc
import * as THREE from 'three';

import { BoelterFloor } from '../architecture/boelter_floor.js';
import { HallCeiling } from '../architecture/hall_ceiling.js';
import { ScienceLab } from '../rooms/science_lab.js';
import { Squirrel } from '../entities/squirrel/squirrel.js';
import { FloorBuilder } from '../architecture/floor_builder.js';
import floor2Layout from '../maps/layouts/floor2.json';

const LAB_DOOR_X = -17;

const HALL_AMBIENT = 0.1;
const HALL_ENVIRONMENT = 0.25;
const HALL_START_Z = 2.3;

export const FLOOR_DROP = 0.65;

const GATE_Z_MIN = 2.08;
const GATE_Z_MAX = 2.32;
const CRAWL_EYE_HEIGHT = 0.6;

export class Floor2 {
    constructor({ elevator, dialogue, player, inventory = null, onLabEscape = null }) {
        this.group = new THREE.Group();
        this.group.visible = false;
        this.revealed = false;
        this.floorY = 0;
        this.elevator = elevator;

        // Primary architecture from JSON
        this.builder = new FloorBuilder(floor2Layout);
        this.group.add(this.builder.group);
        for (const door of this.builder.doors) {
            if (door.type === 'elevator' && door.operational) {
                door.root.visible = false;
                door.collider.solid = false;
            }
        }

        this.squirrel = new Squirrel({
            position: [-5, 0, 4],
            waypoints: [
                [-30, 0, 3.6],
                [10, 0, 3.6],
                [16.7, 0, 2.2],
                [18.3, 0, -1.7],
                [17.7, 0, -11.8],
                [15.7, 0, -18.9],
                [18.3, 0, -32.5],
                [14.0, 0, -37.9],
                [3.3, 0, -37.7],
                [-3.7, 0, -37.8],
            ],
            walkSpeed: 0.7,
            runSpeed: 6.5,
            patrol: true,
        });
        this.squirrel.fleeDistance = 2.5;
        //   this.squirrel = new Squirrel({
        //     position: [4, 0, 3.6],
        //     waypoints: [[4, 0, 3.6], [-30, 0, 3.6]],
        //   // position: [-5, 0, 4],
        //   // waypoints: [
        //   //   [-5, 0, -10],
        //   //   [-5, 0, -15],
        //   //   [-2, 0, -15],
        //   //   [-2, 0, -10],
        //   //   [-3, 0, -6]
        //   // ],
        //   walkSpeed: 0.7,
        //   runSpeed: 3.8,
        //   patrol: true
        // });
        this.squirrel.group.rotation.y = Math.PI / 2;
        this.group.add(this.squirrel.group);

        // Localized darkness enclosure behind courtyard overlook.
        const overlookDarkness = new THREE.Group();
        overlookDarkness.name = 'courtyard_overlook_darkness';

        const darknessMaterial = new THREE.MeshBasicMaterial({
            color: 0x000000,
            side: THREE.DoubleSide,
            fog: false,
        });

        const addDarkPanel = (width, height, position, rotation) => {
            const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, height), darknessMaterial);

            panel.position.set(...position);
            panel.rotation.set(...rotation);

            overlookDarkness.add(panel);
        };

        // Back wall
        addDarkPanel(11, 30, [-39, 2, -16.5], [0, Math.PI / 2, 0]);

        // North side
        addDarkPanel(5, 30, [-36.5, 2, -22], [0, 0, 0]);

        // South side
        addDarkPanel(5, 30, [-36.5, 2, -11], [0, 0, 0]);

        // Ceiling
        addDarkPanel(5, 11, [-36.5, 17, -16.5], [Math.PI / 2, 0, 0]);

        // Bottom
        addDarkPanel(5, 11, [-36.5, -13, -16.5], [Math.PI / 2, 0, 0]);

        this.group.add(overlookDarkness);

        this.colliders = this.builder.colliders;
        for (const collider of this.colliders) {
            collider.owner = this.group;
        }

        // Legacy hallway retained for positioning references
        this.hallFloor = new BoelterFloor({
            elevator,
            dialogue,
            doorways: [
                { x: LAB_DOOR_X, width: 1.0 },
                { x: 5.5, width: 3.4 },
            ],
        });
        // this.group.add(this.hallFloor.group);

        // shadows
        this.shadowLight = new THREE.DirectionalLight(0xffffff, 0.5);

        this.shadowLight.position.set(-13, 9, -5);
        this.shadowLight.target.position.set(-13, 0, 4);

        this.shadowLight.castShadow = true;

        this.shadowLight.shadow.mapSize.set(2048, 2048);

        // shdaow w camera
        this.shadowLight.shadow.camera.left = -20;
        this.shadowLight.shadow.camera.right = 20;
        this.shadowLight.shadow.camera.top = 10;
        this.shadowLight.shadow.camera.bottom = -10;
        this.shadowLight.shadow.camera.near = 0.1;
        this.shadowLight.shadow.camera.far = 50;

        this.shadowLight.shadow.camera.updateProjectionMatrix();
        this.shadowLight.shadow.bias = -0.0003;
        this.shadowLight.shadow.normalBias = 0.02;

        this.group.add(this.shadowLight);
        this.group.add(this.shadowLight.target);

        // Legacy ceiling retained for lighting stuff just for rn (temporary keep)
        this.ceiling = new HallCeiling({
            hall: {
                ...this.hallFloor.hall,
                xLeft: 20.8,
            },
            height: elevator.height,

            fixtures: [
                { x: -28, mode: 'steady' },
                { x: -20, mode: 'flicker' },
                { x: -12, mode: 'dying' },
                { x: -4, mode: 'flicker' },
                { x: 5, mode: 'steady' },
                { x: 13, mode: 'flicker' },
                { x: 18, mode: 'steady' },
            ],

            crossDuctXs: [-25, -16, -7, 2, 11, 18],
            ventXs: [-31, -21, -11, -1, 9, 17],
        });

        this.group.add(this.ceiling.group);

        // adjacent hallway (buggy)
        this.adjacentCeiling = new HallCeiling({
            hall: {
                xRight: -13.2,
                xLeft: 13.2,
                z0: -3.5,
                zFar: 3.5,
            },

            height: elevator.height,

            fixtures: [
                { x: -10, mode: 'flicker' },
                { x: -3, mode: 'steady' },
                { x: 4, mode: 'flicker' },
                { x: 11, mode: 'dying' },
            ],

            crossDuctXs: [-10, -4, 2, 8],
            ventXs: [-11, -5, 1, 7, 12],
        });

        this.adjacentCeiling.group.position.set(24.3, 0, -10.8);

        this.adjacentCeiling.group.rotation.y = Math.PI / 2;

        this.group.add(this.adjacentCeiling.group);

        // this.group.add(this.ceiling.group);

        // Legacy lab retained for puzzle duh
        this.lab = new ScienceLab({
            hall: this.hallFloor.hall,
            doorX: LAB_DOOR_X,
            height: elevator.height,
            dialogue,
            player,
            colliders: [],
            inventory,
            onEscape: onLabEscape,
        });

        // add science lab
        this.group.add(this.lab.group);

        this.group.traverse((object) => {
            if (object.isMesh) {
                object.castShadow = true;
                object.receiveShadow = true;
            }
        });

        // lab colliders
        for (const collider of this.lab.colliders) {
            collider.owner = this.group;
            this.colliders.push(collider);
        }

        const gap = elevator.doorWidth / 2;
        this.gate = {
            box: new THREE.Box3(
                new THREE.Vector3(-gap, 0, GATE_Z_MIN),
                new THREE.Vector3(gap, elevator.height, GATE_Z_MAX)
            ),
            solid: true,
        };
        this.colliders.push(this.gate);

        this.player = player;
        this.mood = {
            ready: false,
            active: false,
            t: 0,
            scene: null,
            ambient: null,
            baseAmbient: 0,
            baseEnv: 1,
        };
        this.exitedElevator = false;

        // lil bit of moonlight for courtyard
        const moonlight = new THREE.PointLight(0xbacaff, 65, 45, 2);

        moonlight.position.set(-12, 8, -15);
        this.group.add(moonlight);
    }

    updateMood(delta) {
        const m = this.mood;

        if (!m.ready) {
            const scene = this.group.parent;
            if (!scene) return;
            m.scene = scene;
            m.ambient = scene.children.find((c) => c.isAmbientLight) ?? null;
            m.baseAmbient = m.ambient ? m.ambient.intensity : 0;
            m.baseEnv = scene.environmentIntensity ?? 1;
            m.ready = true;
        }

        const outside = this.exitedElevator ? 1 : 0;
        m.t += (outside - m.t) * Math.min(1, delta * 3);

        if (m.t < 0.001 && !m.active) return;
        m.active = m.t >= 0.001;

        if (m.ambient) m.ambient.intensity = THREE.MathUtils.lerp(m.baseAmbient, HALL_AMBIENT, m.t);
        m.scene.environmentIntensity = THREE.MathUtils.lerp(m.baseEnv, HALL_ENVIRONMENT, m.t);
    }

    reveal() {
        if (this.revealed) return this.floorY;

        this.revealed = true;
        this.floorY = this.elevator.group.position.y - FLOOR_DROP;
        this.group.position.y = this.floorY;
        this.group.visible = true;
        return this.floorY;
    }

    updateCrawlExit(delta) {
        const p = this.player;
        if (this.exitedElevator) {
            p.groundY = this.floorY + this.builder.getGroundElevation(p.position.x, p.position.z);

            this.gate.solid = false;
            return;
        }

        if (p.position.z > GATE_Z_MAX + p.radius) {
            this.exitedElevator = true;
            p.groundY = this.floorY;
            this.gate.solid = false;
            return;
        }
        const insideGate =
            p.position.z > GATE_Z_MIN &&
            p.position.z < GATE_Z_MAX &&
            Math.abs(p.position.x) < this.elevator.doorWidth / 2;

        if (insideGate) {
            p.posture = 'prone';
            this.gate.solid = false;
        } else {
            this.gate.solid = p.eyeHeight >= CRAWL_EYE_HEIGHT;
        }

        const carY = this.elevator.group.position.y;
        const target = p.position.z > (GATE_Z_MIN + GATE_Z_MAX) / 2 ? this.floorY : carY;
        const diff = target - p.groundY;
        const step = 4 * delta;
        p.groundY = Math.abs(diff) <= step ? target : p.groundY + Math.sign(diff) * step;
    }

    update(delta = 0.016) {
        //temp for testing!!!
        if (!this._logKey) {
            this._logKey = true;
            window.addEventListener('keydown', (e) => {
                if (e.code === 'KeyP') {
                    const v = this.group.worldToLocal(
                        new THREE.Vector3(
                            this.player.position.x,
                            this.player.groundY,
                            this.player.position.z
                        )
                    );
                    console.log(`[${v.x.toFixed(1)}, 0, ${v.z.toFixed(1)}],`);
                }
            });
        }

        this.hallFloor.update();

        if (!this.revealed) {
            this.hallFloor.doorBlock.solid = true;
            return;
        }

        this.updateCrawlExit(delta);
        this.builder.update(delta);
        //test
        const g = this.squirrel.group.position;
        g.y = this.builder.getGroundElevation(g.x, g.z);

        this.squirrel.update(delta, this.player.position);
        this.gate.solid = false;
        this.ceiling.update(delta);
        this.adjacentCeiling.update(delta);
        this.lab.update(delta);
        this.updateMood(delta);
        const target = this.lab.sealed ? 0 : 1;
        this.ceiling.master += (target - this.ceiling.master) * Math.min(1, delta * 5);
        this.adjacentCeiling.master +=
            (target - this.adjacentCeiling.master) * Math.min(1, delta * 5);
    }
}
