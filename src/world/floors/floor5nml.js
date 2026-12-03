
import { FloorBuilder } from '../architecture/floor_builder.js';
import floor5Layout from '../maps/layouts/floor5.json';

export class Floor5 extends FloorBuilder {
    constructor() {
        super(floor5Layout);
    }
}
