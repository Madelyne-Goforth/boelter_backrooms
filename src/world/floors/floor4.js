import { FloorBuilder } from '../architecture/floor_builder.js';
import floor4Layout from '../maps/layouts/floor4.json';
import { addFloor4Atmosphere } from '../puzzles/floor4_atmosphere.js';

export class Floor4 extends FloorBuilder {
    constructor() {
        super(floor4Layout);
        this.atmosphere = addFloor4Atmosphere(this, floor4Layout);
    }

    update(delta) {
        super.update(delta);
        this.atmosphere.update(delta);
    }
}
