import * as THREE from 'three';
import './style.css';

import { Elevator } from './world/elevator.js';
import { createElevatorReflectionEnvironment } from './world/elevator_interior.js';
import { ElevatorLevel } from './world/elevator_level.js';
import { ElevatorWorkings } from './world/elevator_workings.js';
import { createElevatorGraffiti } from './world/elevator_graffiti.js';
import { ElevatorWiring } from './world/elevator_wiring.js';

import { Player } from './player/player.js';
import { Inventory } from './systems/inventory.js';
import { Hotbar } from './ui/hotbar.js';
import { Interaction } from './systems/interactions.js';
import { Dialogue } from './ui/dialogue.js';
import { Phone } from './ui/phone.js';

import './ui/phone.css';
import { Floor2 } from './world/floor2.js';
import { LockerLevel } from './world/locker_level.js';
import { RoofLevel } from './world/roof.js';


// Scene
const scene = new THREE.Scene();

scene.background = new THREE.Color(0x10141c);
scene.environment = createElevatorReflectionEnvironment();


// Camera
const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);


// Renderer
const renderer = new THREE.WebGLRenderer({
  antialias: true
});

renderer.setSize(
  window.innerWidth,
  window.innerHeight
);

renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

document.querySelector('#app').appendChild(
  renderer.domElement
);


// Crosshair
const crosshair = document.createElement('div');
crosshair.id = 'crosshair';
document.body.appendChild(crosshair);


// Interaction prompt
const interactPrompt = document.createElement('div');
interactPrompt.id = 'interact-prompt';

document.body.appendChild(interactPrompt);


// Elevator
const elevator = new Elevator();
scene.add(elevator.group);

const graffiti = createElevatorGraffiti(elevator);


// Player
const player = new Player(
  camera,
  renderer.domElement,
  elevator
);

camera.position.set(
  player.position?.x ?? 0,
  player.groundY + player.eyeHeight,
  player.position?.z ?? 0
);


// Inventory and HUD
const inventory = new Inventory();
const hotbar = new Hotbar(inventory);

hotbar.render();

inventory.onChange = () => {
  hotbar.render();
};


// Dialogue
const dialogue = new Dialogue({
  onOpen: () => {
    player.keys = {};
  },

  onClose: () => {
    player.keys = {};
  }
});


let roofUnlocked = false;


// Floor Two 
const floor = new Floor2({
  elevator,
  dialogue,
  player,
  inventory,
  onLabEscape: () => {
    roofUnlocked = true;
    elevator.controls.buttons.floor9.userData.setLit(true);
  }
});

scene.add(floor.group);

const roof = new RoofLevel({
  dialogue,
  elevator,
  player,
  doorModel: floor.lab.pivot,
  inventory
});
scene.add(roof.group);

// Locker puzzle
const lockerLevel = new LockerLevel({
  scene,
  dialogue,
  onInputChange: () => {
    player.keys = {};
  }
});

player.setColliders([
  ...floor.colliders,
  ...lockerLevel.colliders
]);

class GameClock {
  constructor() {
    this.time = new Date(
      2026, 10, 7, 21, 41, 0
    ).getTime();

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


// Existing elevator puzzle
const elevatorLevel = new ElevatorLevel({
  elevator,
  inventory,
  dialogue,

  onInventoryChange: () => {
    hotbar.render();
  },
  onEscape: () => lockerLevel.start()
});

roof.addRestroomKey(
  elevatorLevel.ceilingKey,
  elevatorLevel.keyIcon,
  inventory
);

// Camera-mounted flashlight
const flashlight = new THREE.SpotLight(
  0xffffff,
  15,
  22,
  Math.PI / 7,
  0.45,
  1.2
);

flashlight.position.set(0, -0.12, -0.15);
flashlight.target.position.set(0, -0.12, -8);
flashlight.visible = false;

camera.add(flashlight);
camera.add(flashlight.target);

scene.add(camera);


// Phone
const phone = new Phone(
  // Phone opens
  () => {
    player.keys = {};

    if (document.pointerLockElement !== null) {
      document.exitPointerLock();
    }
  },

  // Phone closes
  () => {
    player.keys = {};
  },

  // Flashlight changes
  (enabled) => {
    flashlight.visible = enabled;
  },

  gameClock
);


// Lighting
const ambientLight = new THREE.AmbientLight(
  0xffffff,
  0.35
);

scene.add(ambientLight);


// Elevator workings
const elevatorWorkings = new ElevatorWorkings({
  scene,
  elevator,
  elevatorLevel,
  player,
  camera,
  phone,
  dialogue,
  ambientLight,

  // The emergency doors just released: Floor 2 appears below the stuck elevator.
  onEscaped: () => {
    const floorY = floor.reveal();

    // lockers were laid out for a hall at y = 0, so lower them with the hall
    lockerLevel.objects.position.y = floorY;
    lockerLevel.start();
  }
});

// dev only so can skip
const DEV_SKIP_TO_FLOOR2 = false;
if (DEV_SKIP_TO_FLOOR2) {
  elevatorWorkings.skipToEscape();
}

let activeLevel = {
  update(delta) {
    elevator.update(delta);
    elevatorLevel.update(delta);
    floor.update(delta);
    lockerLevel.update(delta);
    elevatorWorkings.update(delta);
  }
};

function enterRoof() {
  activeLevel = roof;

  floor.group.visible = false;
  lockerLevel.objects.visible = false;
  elevatorLevel.objects.visible = false;
  elevatorWorkings.shaft.visible = false;
  elevatorWorkings.escapeLanding.visible = false;

  if (elevatorWorkings.hint) {
    elevatorWorkings.hint.hidden = true;
  }

  roof.group.visible = true;
  roof.start();
  scene.background.set(0x070a13);
  scene.environment = null;
  ambientLight.intensity = 0;

  player.keys = {};
  player.setColliders(roof.colliders);
  player.position.copy(roof.spawn);
  player.groundY = roof.spawn.y;
  player.posture = 'standing';
  player.shakeTime = 0;
  player.yaw = 0;
  player.pitch = 0;

  camera.rotation.set(0, 0, 0);
  player.updatePosture(1);
  camera.position.x = player.position.x;
  camera.position.z = player.position.z;
}


// Wiring puzzle
const wiring = new ElevatorWiring(() => {
  elevatorWorkings.completeWiring();
});

elevatorWorkings.wiringPuzzle = wiring;
elevatorWorkings.graffiti = graffiti;


// Check whether the player is typing
function isTyping(event) {
  const element = event.target;

  if (!(element instanceof HTMLElement)) {
    return false;
  }

  return (
    element.tagName === 'INPUT' ||
    element.tagName === 'TEXTAREA' ||
    element.isContentEditable
  );
}


// Phone keyboard controls
function handlePhoneKeys(event) {
  if (activeLevel === roof && roof.climbingWindow) {
    event.preventDefault();
    event.stopImmediatePropagation();
    return;
  }
  if (isTyping(event) || event.repeat) {
    return;
  }

  // Phone is open
  if (phone.isOpen) {
    if (
      event.code === 'KeyE' ||
      event.code === 'Escape'
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();

      phone.close();
      return;
    }

    // Prevent game controls while phone is open
    event.stopImmediatePropagation();
    return;
  }

  // Wiring puzzle is open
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

  // Open phone with E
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

window.addEventListener(
  'keydown',
  handlePhoneKeys,
  true
);


// Prevent game controls while phone is open
window.addEventListener('keyup', (event) => {
  if (phone.isOpen || elevatorWorkings.wiringOpen) {
    player.keys = {};
    event.stopImmediatePropagation();
  }
}, true);


// Object interactions
const interaction = new Interaction(
  camera,
  scene,

  (data, object) => {
    if (
      dialogue.active ||
      phone.isOpen ||
      elevatorWorkings.wiringOpen
    ) {
      return;
    }

    console.log('Interacted with:', data.id || data.kind);
    if (typeof data.onInteract === 'function') {
      data.onInteract(data, object);
      return;
    }

    // Existing elevator items
    if (data.kind === 'elevatorPuzzle') {
      elevatorLevel.interact(data);
      return;
    }

    // Firefighter access panel
    if (data.kind === 'firePanel') {
      if (elevatorLevel.panelUnlocked) {
        elevatorWorkings.openWiring();
        return;
      }

      elevatorLevel.interact({
        kind: 'elevatorPuzzle',
        id: 'puzzlePanel'
      });
      return;
    }

    // Lockers
    if (lockerLevel.interact(data)) {
      return;
    }
    // Elevator buttons
    if (data.kind === 'elevatorButton') {
      // Hidden button inside firefighter panel
      if (data.action === 'secretFloor') {
        if (elevatorLevel.panelUnlocked) {
          elevatorWorkings.openWiring();
        }

        return;
      }
       
      if (data.action === 'floor' && data.floor === 9) {
        if (roofUnlocked) {
          enterRoof();
        } else {
          dialogue.show(['Roof access is locked. Finish the lab puzzle first.']);
        }
        return;
      }

      if (elevatorWorkings.handleButton(data)) {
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

      // Alarm
      if (data.action === 'alarm') {
        dialogue.show([
          'You press the alarm button.',
          'A sharp ringing echoes through the elevator.',
          'Somewhere beyond the doors, something shifts.'
        ], 'ELEVATOR', 'SYSTEM');

        return;
      }

      // Help
      if (data.action === 'help') {
        dialogue.show([
          'You press the emergency help button.',
          'A burst of static crackles through the speaker.',
          '...',
          'Nobody answers.'
        ], 'ELEVATOR', 'SYSTEM');

        return;
      }
    }
  }
);


// Animation
const clock = new THREE.Clock();

let phoneTimeUpdate = 0;

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(
    clock.getDelta(),
    0.05
  );

  // Game time
  gameClock.update(delta);

  phoneTimeUpdate += delta;

  if (phoneTimeUpdate >= 1) {
    phone.updateTime();
    phoneTimeUpdate = 0;
  }

  // UI state
  const uiOpen =
    (activeLevel === roof && roof.climbingWindow) ||
    dialogue.active ||
    phone.isOpen ||
    elevatorWorkings.wiringOpen;

  // Player movement
  if (!uiOpen) {
    player.updateMovement(delta);
    player.updatePosture(delta);
  } else {
    player.keys = {};
  }

  activeLevel.update?.(delta);

  // Interaction detection
  let target = null;

  if (!uiOpen) {
    target = interaction.update();
  }

  // Crosshair
  crosshair.style.display = uiOpen
    ? 'none'
    : 'block';

  crosshair.classList.toggle(
    'active',
    Boolean(target)
  );

  // Interaction prompt
  if (target) {
    const data = target.userData;

    const label =
      data.label ||
      data.id ||
      'Interact';

    interactPrompt.textContent = '';

    const keyLabel = document.createElement('span');
    keyLabel.textContent = 'F';

    interactPrompt.appendChild(keyLabel);

    interactPrompt.appendChild(
      document.createTextNode(' ' + label)
    );

    interactPrompt.style.display = 'block';
  } else {
    interactPrompt.style.display = 'none';
  }

  renderer.render(scene, camera);
}

const DEV_SKIP_TO_ROOF = true;

if (DEV_SKIP_TO_ROOF) {
  enterRoof();
}

animate();


// Resize
window.addEventListener('resize', () => {
  camera.aspect =
    window.innerWidth / window.innerHeight;

  camera.updateProjectionMatrix();

  renderer.setSize(
    window.innerWidth,
    window.innerHeight
  );
});