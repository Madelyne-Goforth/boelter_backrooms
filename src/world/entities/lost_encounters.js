
import * as THREE from 'three';

export function createLostEncounters(scene, camera, player) {
    const ghost = new THREE.Group();
    ghost.name = 'The Lost apparition';

    const dark = new THREE.MeshStandardMaterial({
        color: 0x080909,
        roughness: 1
    });

    const eyes = new THREE.MeshBasicMaterial({
        color: 0xb8b8a4
    });

    function part(geo,mat,x,y,z){
        const m = new THREE.Mesh(geo,mat);
        m.position.set(x,y,z);
        ghost.add(m);
        return m;
    }

    part(new THREE.SphereGeometry(0.19,12,8),dark,0,1.85,0);
    part(new THREE.CylinderGeometry(0.22,0.15,0.85,8),
        dark,0,1.25,0);

    for(const side of [-1,1]){
        const arm = part(
            new THREE.CylinderGeometry(0.055,0.075,0.95,6),
            dark,side*0.28,1.12,0
        );
        arm.rotation.z=side*0.12;

        part(new THREE.CylinderGeometry(0.08,0.065,0.95,6),
            dark,side*0.12,0.48,0);

        part(new THREE.SphereGeometry(0.018,6,4),
            eyes,side*0.065,1.88,0.175);
    }

    ghost.scale.set(0.85,1.12,0.85);
    ghost.visible=false;
    scene.add(ghost);

    let cooldown=120+Math.random()*180;
    let remaining=0;
    let following=false;
    const direction=new THREE.Vector3();
    let activeFloor=null;

    const forward=new THREE.Vector3();
    const ray=new THREE.Raycaster();

    return function update(delta,floorId){
        if(activeFloor!==floorId){
            activeFloor=floorId;
            remaining=0;
            ghost.visible=false;
            cooldown=floorId==='5_warped'
                ? 60+Math.random()*90
                : 120+Math.random()*180;
        }

        if(![2,4,5,'5_warped'].includes(floorId)){
            ghost.visible=false;
            return;
        }

        if(remaining>0){
            remaining-=delta;

            if(following){
                direction.copy(player.position).sub(ghost.position);
                direction.y=0;
                const distance=direction.length();

                if(distance>2.4){
                    direction.normalize();
                    ghost.position.addScaledVector(
                        direction,
                        Math.min(delta*0.85,distance-2.4)
                    );
                }

                ghost.rotation.y=Math.atan2(
                    direction.x,direction.z
                );
            }
            ghost.visible=remaining>0 &&
                (remaining>0.25 || Math.random()>0.5);
            return;
        }

        ghost.visible=false;
        cooldown-=delta;
        if(cooldown>0) return;

        cooldown=floorId==='5_warped'
            ? 60+Math.random()*90
            : 120+Math.random()*180;

        camera.getWorldDirection(forward);
        forward.y=0;
        if(forward.lengthSq()<0.01) return;
        forward.normalize();

        const distance=4+Math.random()*5;

        ray.set(camera.position,forward);
        ray.far=distance+0.5;

        const blocked=ray.intersectObjects(scene.children,true)
            .some(hit=>{
                let o=hit.object;
                while(o){
                    if(!o.visible || o===ghost || o===camera)
                        return false;
                    o=o.parent;
                }
                return true;
            });

        if(blocked){
            cooldown=30+Math.random()*30;
            return;
        }

        ghost.position.copy(player.position);
        ghost.position.addScaledVector(forward,distance);
        ghost.position.y=player.groundY ?? 0;

        ghost.rotation.y=Math.atan2(-forward.x,-forward.z);

        following=floorId==='5_warped' && Math.random()<0.15;

        remaining=following
            ? 8+Math.random()*7
            : 0.45+Math.random()*0.8;
        ghost.visible=true;
    };
}
