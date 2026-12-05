
import * as THREE from 'three';

export function createLostRoom(parent, player) {
    const group = new THREE.Group();
    parent.add(group);

    const light = new THREE.PointLight(0xc6d5cb, 3, 4, 2);
    light.position.set(6.1, 3.1, -0.2);
    group.add(light);

    const dark = new THREE.MeshBasicMaterial({
        color: 0x080909
    });

    const eyes = new THREE.MeshBasicMaterial({
        color: 0x9caaa3
    });

    const figures = [];

    function part(g, geo, material, x, y, z) {
        const m = new THREE.Mesh(geo, material);
        m.position.set(x,y,z);
        g.add(m);
    }

    for (let i=0; i<4; i++) {
        const g = new THREE.Group();

        part(g,new THREE.CapsuleGeometry(0.23,0.7,4,8),
            dark,0,1.15,0);

        part(g,new THREE.SphereGeometry(0.18,12,8),
            dark,0,1.82,0);

        for (const side of [-1,1]) {
            part(g,new THREE.CapsuleGeometry(0.065,0.65,4,6),
                dark,side*0.31,1.15,0);

            part(g,new THREE.CapsuleGeometry(0.085,0.65,4,6),
                dark,side*0.12,0.43,0);

            part(g,new THREE.SphereGeometry(0.017,8,6),
                eyes,side*0.065,1.84,0.166);
        }

        g.visible=false;
        group.add(g);
        figures.push(g);
    }

    let wasInside=false;
    let triggered=false;
    let running=false;
    let elapsed=0;

    function stop() {
        running=false;
        light.intensity=3;
        figures.forEach(g=>g.visible=false);
    }

    return function update(delta,floorId) {
        const p=player.position;

        // R1E approximate interior bounds.
        const inside=floorId===2 &&
            p.x>3.8 && p.x<8.8 &&
            p.z>-2.5 && p.z<2.1;

        if (!inside) {
            if(running) stop();
            wasInside=false;
            return;
        }

        if (!wasInside && !triggered && Math.random()<0.20) {
            triggered=true;
            running=true;
            elapsed=0;
        }

        wasInside=true;

        if (!running) return;

        elapsed+=delta;

        if(elapsed>=9) {
            stop();
            return;
        }

        // Irregular blackouts, not continuous strobing.
        const blackout =
            (elapsed>2.4 && elapsed<3.1) ||
            (elapsed>5.0 && elapsed<5.8) ||
            (elapsed>7.1 && elapsed<7.7);

        light.intensity=blackout ? 0 : 3;

        const distance=elapsed<3.1 ? 1.8 :
                       elapsed<5.8 ? 1.2 :
                       elapsed<7.7 ? 0.85 : 0.65;

        figures.forEach((g,i)=>{
            const angle=i*Math.PI/2+0.35;

            g.position.set(
                THREE.MathUtils.clamp(
                    p.x+Math.cos(angle)*distance,4.0,8.6),
                player.groundY,
                THREE.MathUtils.clamp(
                    p.z+Math.sin(angle)*distance,-2.3,1.9)
            );

            g.rotation.y=Math.atan2(
                p.x-g.position.x,
                p.z-g.position.z
            );

            g.visible=elapsed>1.5 && !blackout;
        });
    };
}
