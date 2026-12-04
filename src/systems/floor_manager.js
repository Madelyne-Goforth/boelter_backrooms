
export class FloorManager {
  constructor() {
    this.floors = new Map();
    this.activeId = null;
  }

  // register floors
  register(id, floor) {
    this.floors.set(id, floor);
  }

  get active() {
    return this.floors.get(this.activeId);
  }

  get(id) {
    return this.floors.get(id);
  }

  // switch active floor
  activate(id) {
    const next = this.floors.get(id);

    if (!next) {
      console.warn(`floor ${id} doesnt exist`);
      return false;
    }

    if (this.activeId === id) {
      return true;
    }

    this.active?.deactivate?.();

    this.activeId = id;
    next.activate?.();

    return true;
  }

  // only update the active floor
  update(delta) {
    this.active?.update?.(delta);
  }
}
