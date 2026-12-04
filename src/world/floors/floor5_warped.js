
import { FloorBuilder } from '../architecture/floor_builder.js';
import layout from '../maps/layouts/floor5_warped.json';

export class Floor5Warped extends FloorBuilder {
    constructor() {
        super(layout);

        this.spawn = layout.metadata.spawn;
        this.metadata = layout.metadata;
    }
}
