export class Progression {
    constructor() {
        this.startingFloor = 5;
        this.leftStartingFloor = false;

        this.elevator = {
            malfunctionStarted: false,
            malfunctionCompleted: false,
            destination: null,
        };

        this.visitedFloors = new Set();
        this.completedPuzzles = new Set();
        this.floorStates = new Map();

        this.barricadeDestroyed = false;
        this.chairPlaced = false;
        this.chaseCompleted = false;
        this.mazeEntered = false;
        this.mazeCompleted = false;
        this.escaped = false;
    }

    canAccessFloor(id) {
        if (id === 5) {
            return !this.leftStartingFloor || this.mazeCompleted;
        }

        if (id === 4) {
            return this.isCompleted('stairwell_4_access');
        }

        return [2, 9].includes(id);
    }

    shouldMalfunction(from, to) {
        return (
            from !== to && !this.elevator.malfunctionStarted && !this.elevator.malfunctionCompleted
        );
    }

    visitFloor(id) {
        this.visitedFloors.add(id);

        if (!this.floorStates.has(id)) {
            this.floorStates.set(id, {});
        }

        return this.floorStates.get(id);
    }

    getFloorState(id) {
        return this.visitFloor(id);
    }

    completePuzzle(id) {
        const previous = this.completedPuzzles.has(id);
        this.completedPuzzles.add(id);
        return !previous;
    }

    isCompleted(id) {
        return this.completedPuzzles.has(id);
    }
}
