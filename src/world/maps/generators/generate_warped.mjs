
import { writeFileSync } from 'node:fs';
import { generateWarpedFloor5 } from './maze_generator.js';

const seed = Number(process.argv[2] ?? 42);

const layout = generateWarpedFloor5({
    seed,
    size: 30,
    cell: 5,
    loops: 0.25,
    roomCount: 10,
    doorCount: 50
});

const output = new URL(
    '../layouts/floor5_warped.json',
    import.meta.url
);

writeFileSync(
    output,
    JSON.stringify(layout, null, 2)
);

console.log('\nWarped Floor 5 generated successfully!');
console.log('Seed:', seed);
console.log('Walls:', layout.walls.length);
console.log('Doors:', layout.doors.length);
console.log('Rooms:', layout.rooms.length);
console.log('Spawn:', layout.metadata.spawn);
console.log('Exit:', layout.metadata.exit);
console.log(
    'Shortest route:',
    (layout.metadata.navigation.route.length - 1) *
    layout.metadata.cell,
    'units'
);
