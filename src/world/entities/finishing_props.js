
import * as THREE from 'three';

const mat = color => new THREE.MeshStandardMaterial({
    color, roughness: 0.8
});

const steel = mat(0xaeb5b7);
const green = mat(0x267747);
const red = mat(0xb61d21);
const black = mat(0x202020);
const white = mat(0xe9e5d9);
const coffee = mat(0x59402b);

function mesh(g,geo,m,x,y,z){
    const o=new THREE.Mesh(geo,m);
    o.position.set(x,y,z);
    g.add(o);
    return o;
}

function box(g,m,w,h,d,x,y,z){
    return mesh(g,new THREE.BoxGeometry(w,h,d),m,x,y,z);
}

function cyl(g,m,r1,r2,h,x,y,z){
    return mesh(g,new THREE.CylinderGeometry(r1,r2,h,16),
        m,x,y,z);
}

function sign(g,text,x,y,z,w,h,bg){
    const c=document.createElement('canvas');
    c.width=512;c.height=128;
    const ctx=c.getContext('2d');
    ctx.fillStyle=bg;
    ctx.fillRect(0,0,512,128);
    ctx.fillStyle='white';
    ctx.font='bold 38px sans-serif';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText(text,256,64,490);
    const t=new THREE.CanvasTexture(c);
    t.colorSpace=THREE.SRGBColorSpace;
    mesh(g,new THREE.PlaneGeometry(w,h),
        new THREE.MeshBasicMaterial({map:t}),x,y,z);
}

export function eyewash(){
    const g=new THREE.Group();

    box(g,steel,0.46,0.65,0.12,0,1.15,0.07);
    cyl(g,steel,0.21,0.12,0.09,0,1.03,0.24);
    cyl(g,steel,0.025,0.025,1.6,0,1.75,0.09);

    for(const x of [-0.09,0.09]){
        cyl(g,green,0.035,0.025,0.06,x,1.12,0.24);
    }

    box(g,steel,0.05,0.05,0.55,0,2.53,0.32);
    cyl(g,green,0.06,0.16,0.08,0,2.47,0.58);

    cyl(g,steel,0.012,0.012,0.55,0.24,2.2,0.35);
    mesh(g,new THREE.TorusGeometry(0.06,0.009,6,16),
        green,0.24,1.91,0.35);

    sign(g,'EMERGENCY EYEWASH',0,1.68,0.14,
        0.46,0.115,'#24734c');

    return g;
}

export function extinguisher(){
    const g=new THREE.Group();

    box(g,steel,0.24,0.65,0.045,0,1.0,0.025);
    cyl(g,red,0.095,0.095,0.43,0,0.95,0.14);
    cyl(g,red,0.045,0.095,0.08,0,1.205,0.14);
    box(g,black,0.12,0.035,0.06,0,1.29,0.14);

    const curve=new THREE.CatmullRomCurve3([
        new THREE.Vector3(0,1.24,0.15),
        new THREE.Vector3(0.15,1.18,0.17),
        new THREE.Vector3(0.16,0.92,0.17),
        new THREE.Vector3(0.09,0.82,0.17)
    ]);

    mesh(g,new THREE.TubeGeometry(curve,16,0.013,6,false),
        black,0,0,0);

    sign(g,'FIRE',0,1.62,0.06,0.23,0.15,'#b51d21');
    sign(g,'ABC',0,0.99,0.239,0.10,0.10,'#eeeeee');

    return g;
}

export function addLabSafety(parent){
    function place(factory,x,z,yaw){
        const g=factory();
        g.position.set(x,0,z);
        g.rotation.y=yaw;
        parent.add(g);
    }

    // Approximate lab corridor placements.
    place(eyewash,-17.9,5.42,Math.PI);
    place(extinguisher,-19.0,5.42,Math.PI);
    place(extinguisher,12.5,5.42,Math.PI);
    place(eyewash,20.72,-12,-Math.PI/2);
    place(extinguisher,20.72,-14,-Math.PI/2);
}

export function addProfessorDeskProps(parent){
    const g=new THREE.Group();
    parent.add(g);

    // Desk surface is at y=0.80.
    const x=-5.10,z=1.34,y=0.805;

    cyl(g,white,0.042,0.031,0.10,x,y+0.05,z);
    cyl(g,coffee,0.038,0.038,0.003,x,y+0.101,z);

    const handle=mesh(g,
        new THREE.TorusGeometry(0.026,0.006,8,20),
        white,x+0.047,y+0.055,z);

    const ring=mesh(g,
        new THREE.RingGeometry(0.032,0.042,32),
        new THREE.MeshBasicMaterial({
            color:0x68432a,transparent:true,
            opacity:0.5,side:THREE.DoubleSide
        }),
        x+0.15,y+0.001,z-0.08);
    ring.rotation.x=-Math.PI/2;

    for(let i=0;i<4;i++){
        const paper=box(g,white,0.20,0.001,0.27,
            x+0.12-i*0.018,y+0.003+i*0.002,z-0.24);
        paper.rotation.y=0.15-i*0.16;
    }

    for(let i=0;i<8;i++){
        box(g,mat(0x666666),0.12,0.0005,0.002,
            x+0.06,y+0.011,z-0.33+i*0.019);
    }
}
