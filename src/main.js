import { createLostRoom } from './world/puzzles/lost_room.js';
import { addLabSafety, addProfessorDeskProps } from './world/entities/finishing_props.js';
import { createLostEncounters } from './world/entities/lost_encounters.js';
import { addFloor2Decor } from './world/entities/floor2_decor.js';
import { addFloor4Obstacles } from './world/puzzles/floor4_obstacles.js';
import { HeldAxe } from './world/entities/held_axe.js';
import * as THREE from 'three';
import './style.css';
import { showEscapeScreen } from './systems/escape_screen.js';

import { Elevator } from './world/elevator/elevator.js';
import { createElevatorReflectionEnvironment } from './world/elevator/elevator_interior.js';
import { ElevatorLevel } from './world/elevator/elevator_level.js';
import { ElevatorWorkings } from './world/elevator/elevator_workings.js';
import { createElevatorGraffiti } from './world/elevator/elevator_graffiti.js';
import { ElevatorWiring } from './world/elevator/elevator_wiring.js';
import { ElevatorTravel } from './world/elevator/elevator_travel.js';

import { Player } from './player/player.js';

import { Inventory } from './systems/inventory.js';
import { Interaction } from './systems/interactions.js';
import { FloorManager } from './systems/floor_manager.js';
import { AccessControl } from './systems/access_control.js';
import { installStorage } from './world/rooms/storage_hall.js';
import { SeasLab } from './world/rooms/seas_lab.js';
import { Workstation } from './world/puzzles/workstation.js';
import { Progression } from './systems/progression.js';
import { ElevatorEmergency } from './systems/elevator_emergency.js';
import { LevelTransitions } from './systems/level_transitions.js';

import { Hotbar } from './ui/hotbar.js';
import { Dialogue } from './ui/dialogue.js';
import { Phone } from './ui/phone.js';
import './ui/phone.css';

import { Floor2 } from './world/floors/floor2.js';
import { Floor4 } from './world/floors/floor4.js';
import { Floor5 } from './world/floors/floor5nml.js';
import { Floor5Warped } from './world/floors/floor5_warped.js';
import { RoofLevel } from './world/floors/roof.js';
import { LockerLevel } from './world/puzzles/locker_level.js';
import { SquirrelPuzzle } from './world/puzzles/squirrel_puzzle.js';

// dev settings
const DEV_PARAMS = new URLSearchParams(window.location.search);
const DEV_MODE = DEV_PARAMS.get('dev') === '1';
const DEV_KIT = DEV_MODE && DEV_PARAMS.get('kit') === '1';
// const DEV_PREVIEW_FLOOR = 4;
const DEV_PREVIEW_FLOOR = DEV_MODE
    ? Number(DEV_PARAMS.get('floor') || 5)
    : 5;

const DEV_SKIP_TO_FLOOR2 = false;
const DEV_SKIP_TO_ROOF = false;

// scene
const scene = new THREE.Scene();

scene.background = new THREE.Color(0x10141c);
const elevatorEnvironment = createElevatorReflectionEnvironment();

scene.environment = elevatorEnvironment;

// camera
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

// renderer
const renderer = new THREE.WebGLRenderer({
    antialias: true,
});

//add shadowing
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

renderer.setSize(window.innerWidth, window.innerHeight);

renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

document.querySelector('#app').appendChild(renderer.domElement);

// crosshair
const crosshair = document.createElement('div');
crosshair.id = 'crosshair';
document.body.appendChild(crosshair);

// interaction prompt
const interactPrompt = document.createElement('div');
interactPrompt.id = 'interact-prompt';
document.body.appendChild(interactPrompt);

// elevator
const elevator = new Elevator();
scene.add(elevator.group);

// Floor 4
const floor4 = new Floor4();
floor4.group.visible = false;
scene.add(floor4.group);

// Floor 5
const floor5 = new Floor5();
floor5.group.visible = false;
scene.add(floor5.group);

// Warped Floor 5
const floor5Warped = new Floor5Warped();
floor5Warped.group.visible = false;
scene.add(floor5Warped.group);

const graffiti = createElevatorGraffiti(elevator);

// player
const player = new Player(camera, renderer.domElement, elevator);

camera.position.set(
    player.position?.x ?? 0,
    player.groundY + player.eyeHeight,
    player.position?.z ?? 0
);

// inventory and hud
const inventory = new Inventory();
const hotbar = new Hotbar(inventory);
const heldAxe = new HeldAxe(camera, inventory, player);

hotbar.render();

inventory.onChange = () => {
    hotbar.render();
};

// dialogue
const dialogue = new Dialogue({
    onOpen: () => {
        player.keys = {};
    },

    onClose: () => {
        player.keys = {};
    },
});

// floor management
const progression = new Progression();

const accessControl = new AccessControl({
    inventory,
    progression,
    dialogue,
});
const floorManager = new FloorManager(progression);

// traveling elevator syste,
const elevatorTravel = new ElevatorTravel({
    elevator,
    player,
    floorManager,
    dialogue,
    canAccessFloor: (id) => progression.canAccessFloor(id),
});

// floor 2
const floor = new Floor2({
    elevator,
    dialogue,
    player,
    inventory,

    onLabEscape: () => {
        progression.completePuzzle('lab');
    },
});

scene.add(floor.group);

const roof = new RoofLevel({
    dialogue,
    elevator,
    player,
    doorModel: floor.lab.pivot,
    inventory,
    onStairsExit: () => {
        transitions.enter(9);
    },
});
scene.add(roof.group);

// locker puzzle
const lockerLevel = new LockerLevel({
    scene,
    dialogue,

    onInputChange: () => {
        player.keys = {};
    },

    position: [20.35, 0, 3.86],
    rotation: -Math.PI / 2,
});

player.setColliders([...floor.colliders, ...lockerLevel.colliders]);

floor.squirrel.setColliders([...floor.colliders, ...lockerLevel.colliders]);

//squirrel puzzle
const squirrelPuzzle = new SquirrelPuzzle({
    floor,
    lockerLevel,
    player,
    inventory,
    dialogue,
    camera,
});

// game clock
class GameClock {
    constructor() {
        this.time = new Date(2026, 10, 7, 21, 41, 0).getTime();

        this.speed = 1;
    }

    update(delta) {
        this.time += delta * 1000 * this.speed;
    }

    getDate() {
        return new Date(this.time);
    }
}

const gameClock = new GameClock();

// initial elevator puzzle
const elevatorLevel = new ElevatorLevel({
    elevator,
    inventory,
    dialogue,

    onInventoryChange: () => {
        hotbar.render();
    },

    onEscape: () => lockerLevel.start(),
});

roof.addRestroomKey(elevatorLevel.ceilingKey, elevatorLevel.keyIcon, inventory);

// flashlight
const flashlight = new THREE.SpotLight(0xffffff, 15, 22, Math.PI / 7, 0.45, 1.2);

flashlight.position.set(0, -0.12, -0.15);
flashlight.target.position.set(0, -0.12, -8);
flashlight.visible = false;

camera.add(flashlight);
camera.add(flashlight.target);

scene.add(camera);

// phone
const phone = new Phone(
    () => {
        player.keys = {};

        if (document.pointerLockElement !== null) {
            document.exitPointerLock();
        }
    },

    () => {
        player.keys = {};
    },

    (enabled) => {
        flashlight.visible = enabled;
    },

    gameClock
);

squirrelPuzzle.phone = phone;

accessControl.bindDoors(floor.builder.doors);
accessControl.bindDoors(floor4.doors ?? []);
accessControl.bindDoors(floor5.doors ?? []);

const workstation = new Workstation({
    player,
    inventory,
    phone,
    progression,
    accessControl,
});

window.workstation = workstation;
installStorage(floor, inventory, dialogue, progression);

const seasLab = new SeasLab({
    floor,
    workstation,
    player,
});

seasLab.computer(floor.lab.doorX - 1.8, 0.91, floor.lab.zIn + 5.2, floor.lab.group);
roof.accessControl = accessControl;
seasLab.computer(-5.1, 0.8, 0.8, roof.group, 'roof-admin', Math.PI / 2);

// lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);

scene.add(ambientLight);

// elevator workings
const elevatorWorkings = new ElevatorWorkings({
    scene,
    elevator,
    elevatorLevel,
    player,
    camera,
    phone,
    dialogue,
    ambientLight,

    onEscaped: () => {
        emergency.release();
    },
});

if (DEV_SKIP_TO_FLOOR2) {
    elevatorWorkings.skipToEscape();
}

// wiring puzzle
const wiring = new ElevatorWiring(() => {
    elevatorWorkings.completeWiring();
});

elevatorWorkings.wiringPuzzle = wiring;
elevatorWorkings.graffiti = graffiti;

// register floor 2 and the initial elevator sequence
floorManager.register(2, {
    group: floor.group,

    activate() {
        // Normal elevator arrival.
        floor.revealed = true;
        floor.exitedElevator = true;

        floor.floorY = 0;
        floor.group.position.y = 0;
        floor.group.visible = true;
        floor.gate.solid = false;

        lockerLevel.objects.position.y = 0;
        lockerLevel.objects.visible = true;
        lockerLevel.start();

        elevatorLevel.objects.visible = false;
        elevatorWorkings.shaft.visible = false;
        elevatorWorkings.escapeLanding.visible = false;

        if (elevatorWorkings.hint) {
            elevatorWorkings.hint.hidden = true;
        }

        scene.background.set(0x10141c);
        scene.environment = elevatorEnvironment;
        ambientLight.intensity = 1.5;

        scene.add(elevator.group);

        for (const door of floor.builder.doors) {
            if (door.type === 'elevator' && door.operational) {
                door.root.visible = true;
            }
        }

        elevatorTravel.enable(2, {
            doors: floor.builder.doors,
            colliders: [...floor.colliders, ...lockerLevel.colliders],
        });
    },

    update(delta) {
        floor.update(delta);
        lockerLevel.update(delta);
        seasLab.update(delta);
    },

    deactivate() {
        seasLab.releaseChairs();
        floor.group.visible = false;
        lockerLevel.objects.visible = false;
        elevatorLevel.objects.visible = false;

        elevatorWorkings.shaft.visible = false;
        elevatorWorkings.escapeLanding.visible = false;

        if (elevatorWorkings.hint) {
            elevatorWorkings.hint.hidden = true;
        }
    },
});

// Temporary generated floor adapter

function registerGeneratedFloor(id, level) {
    floorManager.register(id, {
        group: level.group,

        activate() {
            level.group.visible = true;

            scene.background.set(0x10141c);
            scene.environment = elevatorEnvironment;
            scene.environmentIntensity = id === '5_warped' ? 0.12 : id === 4 ? 0.08 : 1;
            ambientLight.intensity = id === '5_warped' ? 0.18 : id === 4 ? 0.16 : 1.5;

            player.keys = {};

            const spawn = level.spawn ?? [0, 0, 4.5];

            player.position.set(...spawn);
            player.groundY = spawn[1];

            player.posture = 'standing';
            player.shakeTime = 0;
            player.yaw = 0;
            player.pitch = 0;

            camera.rotation.set(0, 0, 0);
            player.updatePosture(1);

            camera.position.set(
                player.position.x,
                player.groundY + player.eyeHeight,
                player.position.z
            );

            // Normal floors share the functional elevator.
            if (id === 4 || id === 5) {
                elevatorTravel.enable(id, level);
            } else {
                elevatorTravel.disable();
                elevator.group.visible = false;
                player.setColliders(level.colliders);
            }

            console.log('Activated floor:', id);
            console.log('Player spawn:', spawn);
        },

        update(delta) {
            level.update(delta);
        },

        deactivate() {
            level.group.visible = false;
        },
    });
}

// register generated floors

floor4.obstacles = addFloor4Obstacles({
    level: floor4,
    player,
    chair: roof.chair,
    dialogue,
    progression
});

addFloor2Decor(floor.group);
addLabSafety(floor.group);
const updateLostRoom = createLostRoom(floor.group, player);
addProfessorDeskProps(roof.group);

registerGeneratedFloor(4, floor4);

roof.chair.placementTargets.push({
    group: floor4.group,
    colliders: floor4.colliders,
});

registerGeneratedFloor(5, floor5);
registerGeneratedFloor('5_warped', floor5Warped);

// Maze exit navigation beacon.
{
    const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 2.8, 12),
        new THREE.MeshBasicMaterial({
            color: 0x00ff88,
            depthTest: false
        })
    );

    beacon.position.set(145, 1.4, 144.9);
    beacon.renderOrder = 999;
    beacon.visible =
        new URLSearchParams(window.location.search)
            .get('beacon') === '1';
    floor5Warped.group.add(beacon);
}

// Developer-only maze diagnostics.
if (new URLSearchParams(window.location.search).get('dev') === '1') {
    window.mazeDebug = () => {
        const exit = new THREE.Vector3(145, 0, 144.9);
        console.log({
            floor: floorManager.activeId,
            player: player.position.toArray(),
            exit: exit.toArray(),
            distance: player.position.distanceTo(exit),
            mazeCompleted: progression.mazeCompleted
        });
    };
}


// roof adapter
// custom floor so we dont have to rewrite their stuff
// the resolution fix of an unintended merge conflict
// from incompatibilities after the great code refactor
floorManager.register(9, {
    group: roof.group,

    activate() {
        roof.group.visible = true;
        roof.start();

        scene.add(elevator.group);
        elevatorTravel.enable(9, roof);

        scene.background.set(0x070a13);
        scene.environment = null;
        ambientLight.intensity = 0;

        player.keys = {};

        player.position.copy(roof.spawn);
        player.groundY = roof.spawn.y;

        player.posture = 'standing';
        player.shakeTime = 0;
        player.yaw = 0;
        player.pitch = 0;

        camera.rotation.set(0, 0, 0);

        player.updatePosture(1);

        camera.position.set(
            player.position.x,
            player.groundY + player.eyeHeight,
            player.position.z
        );
    },

    update(delta) {
        roof.update(delta);
    },

    deactivate() {
        roof.group.visible = false;
    },
});

// Integrated progression
const emergency = new ElevatorEmergency({
    progression,
    floorManager,
    elevatorTravel,
    elevatorWorkings,
    elevatorLevel,
    elevator,
    player,
    scene,
    ambientLight,
    environment: elevatorEnvironment,
});

elevatorTravel.onBeforeTravel = (destination) => {
    if (DEV_MODE) return false;

    if (progression.shouldMalfunction(floorManager.activeId, destination)) {
        return emergency.start(destination);
    }

    return false;
};

const transitions = new LevelTransitions({
    dialogue,
    accessControl,
    elevatorTravel,
    elevator,
    ambientLight,
    floor2: floor,
    roof,
    scene,
    player,
    floorManager,
    progression,
    floor4,
    floor5,
    warped: floor5Warped,
});

elevatorWorkings.shaft.visible = false;
elevatorWorkings.escapeLanding.visible = false;
elevatorLevel.objects.visible = false;
lockerLevel.objects.visible = false;


if (DEV_KIT) {
    for (const permission of [
        'seas',
        'professor_office',
        'stairwell',
        'stairwell_2',
        'stairwell_4',
        'stairwell_5'
    ]) {
        accessControl.grantAccess(permission);
    }

    progression.completePuzzle('stairwell_4_access');
    progression.completePuzzle('axe_collected');
    progression.elevator.malfunctionCompleted = true;

    if (!inventory.hasItem('axe')) {
        inventory.addItem({
            id: 'axe',
            name: 'Axe',
            type: 'tool'
        });
    }

    roof.chair.pickup();

    console.log('[DEV] Equipment and stairwell access granted.');
}

floorManager.activate(DEV_MODE ? DEV_PREVIEW_FLOOR : progression.startingFloor);

elevatorWorkings.showHint(`Floor ${floorManager.activeId}; explore the building.`);

// Debug access for integration testing
window.gameDebug = {
    accessControl,
    workstation,
    inventory,
    progression,
    floorManager,
    elevatorTravel,
    emergency,
    transitions,
    player,
};

// check whether player is typing
function isTyping(event) {
    const element = event.target;

    if (!(element instanceof HTMLElement)) {
        return false;
    }

    return (
        element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.isContentEditable
    );
}

// phone keyboard controls
function handlePhoneKeys(event) {
    if (workstation.isOpen) return;

    if (floorManager.activeId === 9 && roof.climbingWindow) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
    }
    if (isTyping(event) || event.repeat) {
        return;
    }

    if (phone.isOpen) {
        if (event.code === 'KeyE' || event.code === 'Escape') {
            event.preventDefault();
            event.stopImmediatePropagation();

            phone.close();
            return;
        }

        event.stopImmediatePropagation();
        return;
    }

    // wiring puzzle is open
    if (elevatorWorkings.wiringOpen) {
        if (event.code === 'Escape') {
            event.preventDefault();
            event.stopImmediatePropagation();

            elevatorWorkings.closeWiring();
            return;
        }

        event.stopImmediatePropagation();
        return;
    }

    // open phone with E
    if (event.code === 'KeyE') {
        if (dialogue.active) {
            return;
        }

        const selectedItem = inventory.getSelectedItem();

        if (!selectedItem || selectedItem.id !== 'phone') {
            return;
        }

        event.preventDefault();
        event.stopImmediatePropagation();

        phone.open();
    }
}

window.addEventListener('keydown', handlePhoneKeys, true);

// prevent mvmt while phone or wiring is open
window.addEventListener(
    'keyup',
    (event) => {
        if (phone.isOpen || elevatorWorkings.wiringOpen) {
            player.keys = {};
            event.stopImmediatePropagation();
        }
    },
    true
);

// grabbed chair release
window.addEventListener(
    'keydown',
    (event) => {
        if (event.code === 'KeyF' && !event.repeat && player.grabbedChair) {
            event.preventDefault();
            event.stopImmediatePropagation();
            player.grabbedChair.release();
        }
    },
    true
);

// object interactions
const interaction = new Interaction(
    camera,
    scene,

    (data, object) => {
        if (workstation.isOpen || dialogue.active || phone.isOpen || elevatorWorkings.wiringOpen) {
            return;
        }

        console.log('Interacted with:', data.id || data.kind);
        if (floorManager.activeId === 5 && data.id === 'night_exit_glass_doors') {
            if (progression.mazeCompleted) {
                progression.escaped = true;
                showEscapeScreen();
            } else {
                dialogue.show(['The exit will not open yet.'], 'EXIT', 'SYSTEM');
            }
            return;
        }

        if (typeof data.onInteract === 'function') {
            data.onInteract(data, object);
            return;
        }

        // initial elevator items
        if (data.kind === 'elevatorPuzzle') {
            if (!emergency.active) return;
            elevatorLevel.interact(data);
            return;
        }

        // firefighter access panel
        if (data.kind === 'firePanel') {
            if (!emergency.active) return;
            if (elevatorLevel.panelUnlocked) {
                elevatorWorkings.openWiring();
                return;
            }

            elevatorLevel.interact({
                kind: 'elevatorPuzzle',
                id: 'puzzlePanel',
            });

            return;
        }

        // lockers
        if (floorManager.activeId === 2 && lockerLevel.interact(data)) {
            return;
        }

        // Exterior elevator call buttons
        if (data.kind === 'elevatorCall') {
            if (!data.operational) {
                dialogue.show(
                    data.lockedMessage ?? ['The elevator is out of service.'],
                    'ELEVATOR',
                    'SYSTEM'
                );

                return;
            }

            if (
                elevatorTravel.enabled &&
                !elevatorTravel.busy &&
                data.floor === floorManager.activeId
            ) {
                const landing = elevatorTravel.landings.find((item) => item.id === data.landingId);

                landing?.setCalled(true);

                elevator.openDoors();
            }

            return;
        }

        // elevator buttons
        if (data.kind === 'elevatorButton') {
            if (elevatorTravel.handleButton(data)) {
                return;
            }

            // hidden button
            if (data.action === 'secretFloor') {
                if (elevatorLevel.panelUnlocked) {
                    elevatorWorkings.openWiring();
                }

                return;
            }

            if (emergency.active && elevatorWorkings.handleButton(data)) {
                return;
            }

            if (data.action === 'doorOpen') {
                if (elevatorWorkings.phase === 'ready') {
                    elevator.openDoors();
                }

                return;
            }

            if (data.action === 'doorClose') {
                if (elevatorWorkings.phase === 'ready') {
                    elevator.closeDoors();
                }

                return;
            }

            // alarm
            if (data.action === 'alarm') {
                dialogue.show(
                    [
                        'You press the alarm button.',
                        'A sharp ringing echoes through the elevator.',
                        'Somewhere beyond the doors, something shifts.',
                    ],
                    'ELEVATOR',
                    'SYSTEM'
                );

                return;
            }

            // help
            if (data.action === 'help') {
                dialogue.show(
                    [
                        'You press the emergency help button.',
                        'A burst of static crackles through the speaker.',
                        '...',
                        'Nobody answers.',
                    ],
                    'ELEVATOR',
                    'SYSTEM'
                );

                return;
            }
        }
    }
);

// animation
const clock = new THREE.Clock();

let phoneTimeUpdate = 0;

const updateLostEncounters = createLostEncounters(scene, camera, player);

function animate() {
    requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.05);

    // game time
    gameClock.update(delta);

    phoneTimeUpdate += delta;

    if (phoneTimeUpdate >= 1) {
        phone.updateTime();
        phoneTimeUpdate = 0;
    }

    // ui state
    const uiOpen =
        workstation.isOpen ||
        (floorManager.activeId === 9 && roof.climbingWindow) ||
        dialogue.active ||
        phone.isOpen ||
        elevatorWorkings.wiringOpen;

    // player mvmt
    if (!uiOpen) {
        if (
            !elevatorTravel.busy &&
            !progression.escaped &&
            !(emergency.active && ['closing', 'descending'].includes(elevatorWorkings.phase))
        ) {
            player.updateMovement(delta);
        } else {
            player.keys = {};
        }

        player.updatePosture(delta);
    } else {
        player.keys = {};
    }

    // update active floor only
    floorManager.update(delta);
    updateLostRoom(delta, floorManager.activeId);
    updateLostEncounters(delta, floorManager.activeId);

    if (floorManager.activeId === '5_warped') {
        floor5Warped.updateNearbyLights(player.position);
    }


    if (floorManager.activeId === 4) {
        floor4.obstacles.update(delta);
    }

    elevatorTravel.update(delta);
    if (floorManager.activeId === 2) {
        squirrelPuzzle.update(delta);
    }

    transitions.update();

    // interaction detection
    let target = null;

    if (!uiOpen) {
        target = interaction.update();
    }

    // crosshair
    crosshair.style.display = uiOpen ? 'none' : 'block';

    crosshair.classList.toggle('active', Boolean(target));

    // interaction prompt
    if (target) {
        const data = target.userData;

        const label = data.label || data.id || 'Interact';

        interactPrompt.textContent = '';

        const keyLabel = document.createElement('span');
        keyLabel.textContent = 'F';

        interactPrompt.appendChild(keyLabel);

        interactPrompt.appendChild(document.createTextNode(' ' + label));

        interactPrompt.style.display = 'block';
    } else {
        interactPrompt.style.display = 'none';
    }

    heldAxe.update(delta, uiOpen, scene);
    renderer.render(scene, camera);
}

// roof testing
if (DEV_SKIP_TO_ROOF) {
    floorManager.activate(9);
}

animate();

// resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;

    camera.updateProjectionMatrix();

    renderer.setSize(window.innerWidth, window.innerHeight);
});
