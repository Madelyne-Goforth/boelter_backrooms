
export function generateWarpedFloor5({
    seed = 42,
    size = 30,
    cell = 5,
    loops = 0.25,
    roomCount = 10,
    doorCount = 50
} = {}) {
    if (!Number.isInteger(size) || size < 8 || cell < 3) {
        throw new Error('Invalid maze dimensions');
    }

    // Seeded random number generator
    let state = seed >>> 0;

    const rand = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };

    const shuffle = a => {
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    };

    // Maze connectivity graph
    const n = size * size;
    const graph = Array.from({ length: n }, () => new Set());

    const neighbors = i => {
        const x = i % size;
        const z = Math.floor(i / size);

        return [
            x > 0 ? i - 1 : -1,
            x < size - 1 ? i + 1 : -1,
            z > 0 ? i - size : -1,
            z < size - 1 ? i + size : -1
        ].filter(j => j >= 0);
    };

    const link = (a, b) => {
        graph[a].add(b);
        graph[b].add(a);
    };

    // Generate maze using randomized DFS
    const entry = 0;
    const seen = new Set([entry]);
    const stack = [entry];

    while (stack.length) {
        const a = stack.at(-1);

        const next = shuffle(
            neighbors(a).filter(b => !seen.has(b))
        );

        if (!next.length) {
            stack.pop();
            continue;
        }

        const b = next[0];

        link(a, b);
        seen.add(b);
        stack.push(b);
    }

    // Add loops and alternate routes
    for (let a = 0; a < n; a++) {
        for (const b of neighbors(a)) {
            if (
                b > a &&
                !graph[a].has(b) &&
                rand() < loops
            ) {
                link(a, b);
            }
        }
    }

    // Embed classrooms into the maze
    const rooms = [];
    const roomOf = new Map();

    for (const a of shuffle(
        Array.from({ length: n }, (_, i) => i)
    )) {
        if (rooms.length >= roomCount) break;

        const x = a % size;
        const z = Math.floor(a / size);

        if (
            x < 1 ||
            z < 1 ||
            x >= size - 2 ||
            z >= size - 2
        ) continue;

        const ids = [
            a,
            a + 1,
            a + size,
            a + size + 1
        ];

        if (ids.some(i => roomOf.has(i))) continue;

        const id = rooms.length;

        ids.forEach(i => roomOf.set(i, id));

        link(a, a + 1);
        link(a, a + size);
        link(a + 1, a + size + 1);
        link(a + size, a + size + 1);

        rooms.push({
            id: `classroom_${id}`,
            cells: ids
        });
    }

    // World coordinates
    const originX = -cell / 2;
    const originZ = 2.4;

    const center = i => [
        originX + (i % size + 0.5) * cell,
        0,
        originZ + (Math.floor(i / size) + 0.5) * cell
    ];

    const walls = [];
    const doors = [];
    const surfaces = [];
    const edges = [];

    function edge(a, b, start, end) {
        const open = b >= 0 && graph[a].has(b);

        const roomBoundary =
            b >= 0 &&
            roomOf.get(a) !== roomOf.get(b) &&
            (roomOf.has(a) || roomOf.has(b));

        if (open && !roomBoundary) return;

        edges.push({
            a,
            b,
            start,
            end,
            open,
            roomBoundary
        });
    }

    // Convert maze boundaries into walls
    for (let z = 0; z < size; z++) {
        for (let x = 0; x < size; x++) {
            const a = z * size + x;
            const X = originX + x * cell;
            const Z = originZ + z * cell;

            if (z === 0) {
                edge(
                    a, -1,
                    [X, Z],
                    [X + cell, Z]
                );
            }

            if (x === 0) {
                edge(
                    a, -1,
                    [X, Z],
                    [X, Z + cell]
                );
            }

            edge(
                a,
                x === size - 1 ? -1 : a + 1,
                [X + cell, Z],
                [X + cell, Z + cell]
            );

            edge(
                a,
                z === size - 1 ? -1 : a + size,
                [X, Z + cell],
                [X + cell, Z + cell]
            );
        }
    }

    // Select decorative locked doors
    const candidates = shuffle(
        edges.filter(e => !e.open && e.b >= 0)
    );

    const decorative = new Set(
        candidates.slice(
            0,
            Math.max(
                0,
                doorCount - edges.filter(e => e.open).length
            )
        )
    );

    // Generate walls and door openings
    for (const e of edges) {
        const id = `warp_wall_${walls.length}`;

        const w = {
            id,
            start: e.start,
            end: e.end,
            material: 'wall',
            openings: []
        };

        if (e.open || decorative.has(e)) {
            w.openings.push({
                offset: (cell - 1.4) / 2,
                width: 1.4,
                height: 2.2
            });

            doors.push({
                id: `warp_door_${doors.length}`,
                wallId: id,
                openingIndex: 0,
                type: e.open ? 'glassSwing' : 'closed',
                material: 'door'
            });
        }

        walls.push(w);
    }

    // BFS: find distant exit and verify connectivity
    const dist = Array(n).fill(-1);
    const parent = Array(n).fill(-1);
    const queue = [entry];

    dist[entry] = 0;

    for (let k = 0; k < queue.length; k++) {
        const a = queue[k];

        for (const b of graph[a]) {
            if (dist[b] < 0) {
                dist[b] = dist[a] + 1;
                parent[b] = a;
                queue.push(b);
            }
        }
    }

    if (queue.length !== n) {
        throw new Error('Disconnected maze');
    }

    const exit = queue.at(-1);
    const route = [];

    for (let i = exit; i !== -1; i = parent[i]) {
        route.push(i);
    }

    route.reverse();

    // Continuous floor and ceiling
    const bounds = {
        minX: originX,
        maxX: originX + size * cell,
        minZ: originZ,
        maxZ: originZ + size * cell
    };

    surfaces.push(
        {
            id: 'warp_floor',
            ...bounds,
            material: 'floor',
            elevation: 0
        },
        {
            id: 'warp_ceiling',
            ...bounds,
            material: 'ceiling',
            elevation: 4,
            type: 'ceiling'
        }
    );

    // FloorBuilder-compatible layout
    return {
        name: 'Warped Floor 5',

        defaults: {
            wallHeight: 3.9,
            wallThickness: 0.2,
            surfaceThickness: 0.1
        },

        walls,
        surfaces,
        doors,
        stairs: [],
        railings: [],
        planters: [],
        rooms,

        metadata: {
            seed,
            size,
            cell,

            spawn: center(entry),
            exit: center(exit),

            checkpoint: center(
                route[Math.floor(route.length * 0.55)]
            ),

            chaseTrigger: center(
                route[Math.floor(route.length * 0.65)]
            ),

            lostSpawn: center(
                route[Math.floor(route.length * 0.4)]
            ),

            navigation: {
                nodes: Array.from(
                    { length: n },
                    (_, i) => ({
                        id: i,
                        position: center(i),
                        neighbors: [...graph[i]]
                    })
                ),

                route
            }
        }
    };
}
