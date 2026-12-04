
import { FloorBuilder } from '../architecture/floor_builder.js';
import floor5Layout from '../maps/layouts/floor5.json';
import { applyFloor5Style } from '../styles/floor5_style.js';

export class Floor5 extends FloorBuilder {
    constructor() {
        super(floor5Layout);
        applyFloor5Style(this);
    }
}