
import * as THREE from 'three';

// ucla squirrel child. +z forward
export class SquirrelModel {
    constructor() {
        this.group = new THREE.Group();
        this.body = new THREE.Group();
        this.group.add(this.body);
        this.time = 0;

        // seeded rng so child doesnt change species on reload
        let seed = 82731;

        this.random = () => {
            seed = (
                Math.imul(seed, 1664525) + 1013904223
            ) >>> 0;

            return seed / 4294967296;
        };

        this.coat = new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.96
        });

        // fur shouldnt glow in the dark lol
        this.hair = new THREE.LineBasicMaterial({
            vertexColors: true,
            color: 0x777777,
            transparent: true,
            opacity: 0.65,
            depthWrite: false
        });

        this.eye = new THREE.MeshStandardMaterial({
            color: 0x100c08,
            roughness: 0.12
        });

        this.nose = new THREE.MeshStandardMaterial({
            color: 0x35251e,
            roughness: 0.55
        });

        this.claw = new THREE.MeshStandardMaterial({
            color: 0x40372d,
            roughness: 0.65
        });

        this.skin = new THREE.MeshStandardMaterial({
            color: 0x8c6251,
            roughness: 0.95
        });

        // fox squirrel colors
        this.palette = [
            0x776b59,
            0x99866d,
            0x50483d,
            0xb49a79,
            0x98623d
        ].map(c => new THREE.Color(c));

        this.rust = new THREE.Color(0xb77b45);
        this.cream = new THREE.Color(0xc9ad87);

        // main chonk
        this.furry(
            this.body,
            [0, 0.125, -0.025],
            [0.077, 0.087, 0.155],
            2200, 0.008, 'body'
        );

        this.furry(
            this.body,
            [0, 0.146, 0.082],
            [0.059, 0.067, 0.075],
            800, 0.006, 'body'
        );

        // head and lil snoot
        this.head = new THREE.Group();
        this.head.position.set(0, 0.183, 0.126);
        this.body.add(this.head);

        this.furry(
            this.head,
            [0, 0, 0],
            [0.045, 0.047, 0.061],
            1000, 0.004, 'head'
        );

        this.furry(
            this.head,
            [0, -0.018, 0.045],
            [0.031, 0.026, 0.044],
            650, 0.003, 'muzzle'
        );

        this.part(
            this.head,
            this.nose,
            [0, -0.012, 0.085],
            [0.013, 0.009, 0.009]
        );

        for (const s of [-1, 1]) {
            // eyeballs
            this.part(
                this.head,
                this.eye,
                [s * 0.038, 0.009, 0.027],
                [0.011, 0.013, 0.011]
            );

            const ear = this.furry(
                this.head,
                [s * 0.032, 0.048, -0.018],
                [0.015, 0.027, 0.011],
                350, 0.004, 'head'
            );

            ear.rotation.z = -s * 0.20;

            const inner = this.part(
                this.head,
                this.skin,
                [s * 0.032, 0.050, -0.009],
                [0.009, 0.018, 0.004]
            );

            inner.rotation.z = -s * 0.20;
        }

        // legs - rear ones are beefier
        this.legs = [];

        for (const rear of [true, false]) {
            for (const s of [-1, 1]) {
                const pivot = new THREE.Group();

                pivot.position.set(
                    s * (rear ? 0.055 : 0.044),
                    rear ? 0.103 : 0.092,
                    rear ? -0.102 : 0.092
                );

                this.body.add(pivot);
                this.legs.push(pivot);

                this.furry(
                    pivot,
                    [0, -0.018, 0],
                    rear
                        ? [0.043, 0.057, 0.065]
                        : [0.019, 0.045, 0.024],
                    rear ? 850 : 350,
                    0.005,
                    'body'
                );

                this.furry(
                    pivot,
                    [0, -0.061, 0.018],
                    [0.014, 0.033, 0.018],
                    250, 0.003, 'muzzle'
                );

                this.furry(
                    pivot,
                    [0, -0.079, 0.034],
                    rear
                        ? [0.022, 0.012, 0.039]
                        : [0.016, 0.012, 0.026],
                    250, 0.002, 'muzzle'
                );

                // toes and claws bc details
                for (
                    let i = 0;
                    i < (rear ? 5 : 4);
                    i++
                ) {
                    const x =
                        (i - (rear ? 2 : 1.5)) * 0.007;

                    const z = rear ? 0.065 : 0.055;

                    this.part(
                        pivot,
                        this.skin,
                        [x, -0.082, z],
                        [0.004, 0.005, 0.012]
                    );

                    const nail = new THREE.Mesh(
                        new THREE.ConeGeometry(
                            0.0024, 0.009, 5
                        ),
                        this.claw
                    );

                    nail.rotation.x = Math.PI / 2;

                    nail.position.set(
                        x,
                        -0.084,
                        z + 0.012
                    );

                    pivot.add(nail);
                }
            }
        }

        // big floofy tail
        this.tail = new THREE.Group();
        this.tail.position.set(0, 0.13, -0.15);
        this.body.add(this.tail);

        this.buildTail();

        // whiskers n shtuff
        const whiskers = [];

        for (const s of [-1, 1]) {
            for (let i = 0; i < 7; i++) {
                const y = -0.025 + i * 0.003;

                whiskers.push(
                    s * 0.021,
                    y,
                    0.065,

                    s * (0.062 + this.random() * 0.02),
                    y - 0.012 + this.random() * 0.025,
                    0.083 + this.random() * 0.025
                );
            }
        }

        const wg = new THREE.BufferGeometry();

        wg.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(
                whiskers, 3
            )
        );

        this.head.add(
            new THREE.LineSegments(
                wg,
                new THREE.LineBasicMaterial({
                    color: 0x493c30
                })
            )
        );
    }

    // basic mesh helper for non furry stuff
    part(parent, mat, pos, scale) {
        const m = new THREE.Mesh(
            new THREE.SphereGeometry(1, 20, 14),
            mat
        );

        m.position.set(...pos);
        m.scale.set(...scale);
        m.castShadow = true;

        parent.add(m);

        return m;
    }

    color(normal, kind) {
        const r = this.random();

        const c = this.palette[
            Math.floor(r * this.palette.length)
        ].clone();

        // orange-ish underbelly
        if (kind === 'body') {
            c.lerp(
                this.rust,
                THREE.MathUtils.smoothstep(
                    -normal.y, 0.05, 0.85
                ) * 0.88
            );
        }

        if (kind === 'muzzle') {
            c.lerp(this.cream, 0.55);
        }

        return c.multiplyScalar(
            0.85 + this.random() * 0.28
        );
    }

    // batch the lines so we dont murder the fps
    lines(parent, positions, colors) {
        const g = new THREE.BufferGeometry();

        g.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(
                positions, 3
            )
        );

        g.setAttribute(
            'color',
            new THREE.Float32BufferAttribute(
                colors, 3
            )
        );

        parent.add(
            new THREE.LineSegments(g, this.hair)
        );
    }

    // bend each strand a bit in direction of fur growth
    strand(
        p, n, len, c,
        positions, colors, flow
    ) {
        const mid = p.clone()
            .addScaledVector(n, len * 0.55)
            .addScaledVector(flow, len * 0.23);

        const end = p.clone()
            .addScaledVector(n, len * 0.8)
            .addScaledVector(flow, len * 0.65);

        positions.push(
            ...p.toArray(),
            ...mid.toArray(),
            ...mid.toArray(),
            ...end.toArray()
        );

        const root = c.clone()
            .multiplyScalar(0.65);

        const tip = c.clone()
            .lerp(this.cream, 0.22);

        colors.push(
            ...root.toArray(),
            ...c.toArray(),
            ...c.toArray(),
            ...tip.toArray()
        );
    }

    // reusable furry body part generator
    furry(parent, pos, scale, count, len, kind) {
        const joint = new THREE.Group();

        joint.position.set(...pos);
        parent.add(joint);

        const g = new THREE.SphereGeometry(
            1, 32, 24
        );

        g.scale(...scale);

        const a = g.attributes.position;
        const cols = [];

        // variation in base coat so its not just brown
        for (let i = 0; i < a.count; i++) {
            const n = new THREE.Vector3(
                a.getX(i) / scale[0],
                a.getY(i) / scale[1],
                a.getZ(i) / scale[2]
            ).normalize();

            cols.push(
                ...this.color(n, kind).toArray()
            );
        }

        g.setAttribute(
            'color',
            new THREE.Float32BufferAttribute(
                cols, 3
            )
        );

        const m = new THREE.Mesh(g, this.coat);

        m.castShadow = true;
        joint.add(m);

        const p = [];
        const c = [];

        // fur grows backwards-ish
        const flow = new THREE.Vector3(
            0, -0.25, -1
        ).normalize();

        for (let i = 0; i < count; i++) {
            const y = this.random() * 2 - 1;
            const t = this.random() * Math.PI * 2;
            const r = Math.sqrt(1 - y * y);

            const u = new THREE.Vector3(
                r * Math.cos(t),
                y,
                r * Math.sin(t)
            );

            const start = new THREE.Vector3(
                u.x * scale[0],
                u.y * scale[1],
                u.z * scale[2]
            ).multiplyScalar(0.995);

            // account for nonuniform scaling of sphere
            const n = new THREE.Vector3(
                u.x / scale[0],
                u.y / scale[1],
                u.z / scale[2]
            ).normalize();

            this.strand(
                start,
                n,
                len * (0.5 + this.random()),
                this.color(u, kind),
                p,
                c,
                flow
            );
        }

        this.lines(joint, p, c);

        return joint;
    }

    buildTail() {
        // spline so tail isnt just a stack of balls
        const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 0.045, -0.065),
            new THREE.Vector3(0, 0.13, -0.105),
            new THREE.Vector3(0, 0.235, -0.085),
            new THREE.Vector3(0, 0.30, -0.025),
            new THREE.Vector3(0, 0.305, 0.045)
        ]);

        const rings = 40;
        const sides = 20;

        const frames = curve.computeFrenetFrames(
            rings, false
        );

        // chonky in middle, tapered at ends
        const radius = t =>
            0.006 +
            0.043 *
            Math.pow(Math.sin(Math.PI * t), 0.8) *
            (0.7 + 0.3 * t);

        const point = (t, angle) => {
            const i = Math.min(
                rings,
                Math.round(t * rings)
            );

            const n = frames.normals[i]
                .clone()
                .multiplyScalar(Math.cos(angle))
                .addScaledVector(
                    frames.binormals[i],
                    Math.sin(angle)
                );

            return {
                p: curve.getPointAt(t)
                    .addScaledVector(n, radius(t)),

                n,

                flow: frames.tangents[i]
            };
        };

        const v = [];
        const c = [];
        const indices = [];

        // generate surface along curve
        for (let i = 0; i <= rings; i++) {
            for (let j = 0; j <= sides; j++) {
                const { p, n } = point(
                    i / rings,
                    j / sides * Math.PI * 2
                );

                v.push(...p.toArray());

                c.push(
                    ...this.color(n, 'tail').toArray()
                );

                if (i < rings && j < sides) {
                    const a = i * (sides + 1) + j;
                    const b = a + sides + 1;

                    indices.push(
                        a, a + 1, b,
                        a + 1, b + 1, b
                    );
                }
            }
        }

        const g = new THREE.BufferGeometry();

        g.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(v, 3)
        );

        g.setAttribute(
            'color',
            new THREE.Float32BufferAttribute(c, 3)
        );

        g.setIndex(indices);
        g.computeVertexNormals();

        const mesh = new THREE.Mesh(g, this.coat);

        mesh.material = this.coat.clone();
        mesh.material.side = THREE.DoubleSide;
        mesh.castShadow = true;

        this.tail.add(mesh);

        // extra floof. child must be fluffy
        const p = [];
        const colors = [];

        for (let i = 0; i < 6500; i++) {
            const t = this.random();

            const angle =
                this.random() * Math.PI * 2;

            const {
                p: start,
                n,
                flow
            } = point(t, angle);

            this.strand(
                start,
                n,

                (
                    0.012 +
                    0.025 * Math.sin(Math.PI * t)
                ) * (0.6 + this.random() * 0.7),

                this.color(n, 'tail'),
                p,
                colors,
                flow
            );
        }

        this.lines(this.tail, p, colors);
    }

    // mvmt and idle anims
    update(delta, moving = false) {
        this.time += Math.min(delta, 0.05);

        const t = this.time;
        const phase = t * 19;

        // lil hops instead of sliding around
        this.body.position.y = moving
            ? Math.max(0, Math.sin(phase)) * 0.027
            : Math.sin(t * 3) * 0.0015;

        this.body.rotation.x = moving
            ? Math.sin(phase) * 0.075
            : 0;

        this.body.scale.set(
            1,
            1 + Math.sin(t * 3) * 0.009,
            1
        );

        // tail follows mvmt
        this.tail.rotation.x =
            Math.sin(t * (moving ? 9 : 2.1)) *
            (moving ? 0.15 : 0.045);

        this.tail.rotation.z =
            Math.sin(t * 2.6) * 0.08;

        // suspiciously observing surroundings
        this.head.rotation.y = moving
            ? 0
            : Math.sin(t * 1.4) * 0.19;

        this.head.rotation.x = moving
            ? -0.04
            : Math.sin(t * 3.1) * 0.045;

        // front/rear leg pairs for bounding
        this.legs.forEach((leg, i) => {
            leg.rotation.x = moving
                ? Math.sin(
                    phase +
                    (i < 2 ? 0 : Math.PI) +
                    (i % 2) * 0.35
                ) * 0.65
                : 0;
        });
    }
}
