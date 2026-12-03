
import { FloorBuilder } from '../architecture/floor_builder.js';
import floor4Layout from '../maps/layouts/floor4.json';

export class Floor4 extends FloorBuilder {
    constructor() {
        super(floor4Layout);
    }
}
