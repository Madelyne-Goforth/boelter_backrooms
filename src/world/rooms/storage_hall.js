import * as THREE from 'three';
export function installStorage(floor, inventory, dialogue, progression) {
 const g=new THREE.Group(); floor.group.add(g);
 const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.85});
 const blue=mat(0x345d85), steel=mat(0x818b91), red=mat(0x983c30), black=mat(0x252525), wood=mat(0xa88a58);
 function mesh(parent,geo,m,x,y,z){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);parent.add(o);return o;}
 function box(p,m,x,y,z,w,h,d){return mesh(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);}
 function cylinder(p,m,x,y,z,r,h){return mesh(p,new THREE.CylinderGeometry(r,r,h,24),m,x,y,z);}
 function collider(x,z,w,d,h){const c={solid:true,owner:floor.group,box:new THREE.Box3(new THREE.Vector3(x-w/2,0,z-d/2),new THREE.Vector3(x+w/2,h,z+d/2))};floor.colliders.push(c);return c;}
 function interactive(o,id,label,fn){o.traverse(m=>{if(m.isMesh)Object.assign(m.userData,{interactable:true,id,label,onInteract:fn});});}
 // Storage alcove near courtyard glass doors, clear central passage.
 const key=new THREE.Group();g.add(key);key.position.set(-28.8,.025,-1.95);key.visible=false;
 const brass=mat(0xc6a24b);const ring=mesh(key,new THREE.TorusGeometry(.045,.012,8,16),brass,0,0,0);ring.rotation.x=Math.PI/2;
 box(key,brass,.09,0,0,.12,.018,.035);box(key,brass,.13,0,.025,.025,.018,.045);
 interactive(key,'storage_key','Take storage key',()=>{if(inventory.addItem({id:'seas_storage_key',name:'Storage key',type:'key'})){key.visible=false;progression.completePuzzle('storage_key_found');}});
 for(let i=0;i<3;i++){
 const x=-28.8+i*.78,z=-1.95;const drum=new THREE.Group();g.add(drum);drum.position.set(x,0,z);
 cylinder(drum,blue,0,.53,0,.31,.88);for(const y of [.13,.35,.7,.97])cylinder(drum,steel,0,y,0,.325,.035);
 cylinder(drum,red,0,.075,0,.35,.06);for(let j=0;j<4;j++){const a=j*Math.PI/2;const wheel=cylinder(drum,black,Math.cos(a)*.25,.045,Math.sin(a)*.25,.045,.045);wheel.rotation.z=Math.PI/2;}
 const c=collider(x,z,.7,.7,1);if(i===0)interactive(drum,'key_drum','Roll drum aside',()=>{if(progression.isCompleted('drum_moved'))return;drum.position.z+=.8;c.box.translate(new THREE.Vector3(0,0,.8));key.visible=!progression.isCompleted('storage_key_found');progression.completePuzzle('drum_moved');});
 }
 const colors=[0xd5a42e,0xc75b2c,0xd9d6ca,0x355d85];
 for(let i=0;i<6;i++){const x=-25.9+i*.37;for(let j=0;j<2;j++){const y=.17+j*.34;mesh(g,new THREE.CylinderGeometry(.17,.14,.33,16),mat(colors[(i+j)%4]),x,y,-2.12);cylinder(g,steel,x,y+.16,-2.12,.175,.025);}collider(x,-2.12,.34,.34,.68);}
 for(let i=0;i<3;i++){const x=-33.25+i*.9,z=1.38;for(let j=0;j<2;j++){box(g,black,x,.23+j*.45,z,.8,.44,.75);for(let k=0;k<5;k++)box(g,steel,x-.32+k*.16,.23+j*.45,z-.38,.035,.35,.035);}collider(x,z,.8,.75,.9);}
 box(g,wood,-30.45,.4,1.38,.9,.8,.75);collider(-30.45,1.38,.9,.75,.8);
 // Local vinyl floor overlay; deterministic speckles and beige band.
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');ctx.fillStyle='#d6cebd';ctx.fillRect(0,0,512,512);let seed=17;const rnd=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 for(let i=0;i<18000;i++){ctx.fillStyle=i%2?'#b1a899':'#eee8da';ctx.globalAlpha=.35;ctx.fillRect(rnd()*512,rnd()*512,1+rnd()*3,1+rnd()*2);}ctx.globalAlpha=1;ctx.strokeStyle='#bcb3a3';ctx.strokeRect(0,0,512,512);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(20,9);const tile=new THREE.MeshStandardMaterial({map:tex,roughness:.72});const plane=mesh(g,new THREE.PlaneGeometry(10,4.4),tile,-29,.012,-.3);plane.rotation.x=-Math.PI/2;
 const band=mesh(g,new THREE.PlaneGeometry(10,.45),new THREE.MeshStandardMaterial({map:tex,color:0xc1b5a0,roughness:.75}),-29,.014,.65);band.rotation.x=-Math.PI/2;
}
