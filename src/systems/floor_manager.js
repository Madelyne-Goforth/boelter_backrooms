export class FloorManager {
    constructor(progression = null) {
        this.progression = progression;
        this.floors = new Map();
        this.activeId = null;
    }

    register(id, floor) {
        this.floors.set(id, floor);
    }

    get active() {
        return this.floors.get(this.activeId);
    }

    get(id) {
        return this.floors.get(id);
    }

    activate(id, context = {}) {
        const next = this.floors.get(id);

        if (!next) {
            console.warn(`Unknown floor: ${id}`);
            return false;
        }

        if (this.activeId === id) return true;

        const previousId = this.activeId;

        this.active?.deactivate?.({
            destination: id
        });

        this.activeId = id;

        const state =
            this.progression?.visitFloor(id);

        next.activate?.({
            from: previousId,
            state,
            ...context
        });

        return true;
    }

    update(delta) {
        this.active?.update?.(delta);
    }
}
