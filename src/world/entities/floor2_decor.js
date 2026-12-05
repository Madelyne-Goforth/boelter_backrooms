
import * as THREE from 'three';

export function addFloor2Decor(parent) {
    const group = new THREE.Group();
    group.name = 'courtyard_vegetation';
    parent.add(group);

    const bark = new THREE.MeshStandardMaterial({
        color: 0x75634c, roughness: 1
    });

    const greens = [0x354d28, 0x526b38, 0x71834b].map(
        color => new THREE.MeshStandardMaterial({
            color, roughness: 1, side: THREE.DoubleSide
        })
    );

    function mesh(parent, geo, mat, x, y, z) {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x,y,z);
        parent.add(m);
        return m;
    }

    function palm(x,z) {
        const g = new THREE.Group();
        g.position.set(x,0.025,z);
        group.add(g);

        mesh(g, new THREE.CylinderGeometry(0.10,0.17,4.5,12),
            bark,0,2.25,0);

        for(let i=0;i<12;i++) {
            const frond = new THREE.Group();
            frond.position.y = 4.5;
            frond.rotation.y = i * Math.PI / 6;
            g.add(frond);

            const vertices = [];
            const indices = [];

            for(let j=0;j<=12;j++) {
                const t = j/12;
                const w = 0.24*Math.sin(t*Math.PI);
                const h = 0.7*Math.sin(t*Math.PI)-0.65*t;

                vertices.push(t*1.9,h,-w,t*1.9,h,w);

                if(j<12) {
                    const a=j*2;
                    indices.push(a,a+1,a+2,a+1,a+3,a+2);
                }
            }

            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position',
                new THREE.Float32BufferAttribute(vertices,3));
            geo.setIndex(indices);
            geo.computeVertexNormals();

            frond.add(new THREE.Mesh(geo,greens[i%3]));
        }
    }

    function tree(x,z) {
        const g = new THREE.Group();
        g.position.set(x,0.025,z);
        group.add(g);

        mesh(g,new THREE.CylinderGeometry(0.08,0.16,2.7,10),
            bark,0,1.35,0);

        for(let i=0;i<9;i++) {
            const a=i*2.4;
            const crown=mesh(g,
                new THREE.IcosahedronGeometry(0.8,2),
                greens[i%3],
                Math.cos(a)*0.9,
                2.6+Math.random()*0.8,
                Math.sin(a)*0.9
            );
            crown.scale.set(1.2,0.8,1.1);
        }
    }

    function grass(x,z) {
        const vertices=[];
        const indices=[];

        for(let i=0;i<24;i++) {
            const a=Math.random()*Math.PI*2;
            const h=0.35+Math.random()*0.55;
            const base=vertices.length/3;

            for(let j=0;j<=5;j++) {
                const t=j/5;
                const r=0.4*t*t;
                const w=0.018*(1-t);

                vertices.push(
                    Math.cos(a)*r-Math.sin(a)*w,h*t,Math.sin(a)*r+Math.cos(a)*w,
                    Math.cos(a)*r+Math.sin(a)*w,h*t,Math.sin(a)*r-Math.cos(a)*w
                );

                if(j<5) {
                    const k=base+j*2;
                    indices.push(k,k+1,k+2,k+1,k+3,k+2);
                }
            }
        }

        const geo=new THREE.BufferGeometry();
        geo.setAttribute('position',
            new THREE.Float32BufferAttribute(vertices,3));
        geo.setIndex(indices);
        geo.computeVertexNormals();

        mesh(group,geo,greens[1],x,0.025,z);
    }


    // Ground-level soil beds.
    const soilCanvas = document.createElement('canvas');
    soilCanvas.width = soilCanvas.height = 256;
    const ctx = soilCanvas.getContext('2d');
    ctx.fillStyle = '#40392c';
    ctx.fillRect(0,0,256,256);

    for(let i=0;i<12000;i++){
        ctx.fillStyle = ['#29271e','#554837','#665643','#393426'][i%4];
        ctx.fillRect(Math.random()*256,Math.random()*256,
            1+Math.random()*4,1+Math.random()*3);
    }

    const soilTexture = new THREE.CanvasTexture(soilCanvas);
    soilTexture.colorSpace = THREE.SRGBColorSpace;
    soilTexture.wrapS = soilTexture.wrapT = THREE.RepeatWrapping;
    soilTexture.repeat.set(0.8,0.8);

    const soil = new THREE.MeshStandardMaterial({
        map: soilTexture, roughness: 1,
        side: THREE.DoubleSide
    });

    const soilBeds = [{"id": "planter_0", "points": [[-31, -27], [-25, -27], [-24, -26], [-24, -24], [-30, -24], [-31, -25]], "height": 0.5, "material": "concrete"}, {"id": "planter_1", "points": [[-20, -27], [-12, -27], [-11, -26], [-12, -24], [-20, -24], [-21, -25]], "height": 0.5, "material": "concrete"}, {"id": "planter_2", "points": [[-2, -27], [1, -27], [2, -26], [2, -23], [-2, -23]], "height": 0.5, "material": "concrete"}, {"id": "planter_3", "points": [[-31, -17], [-28, -18], [-26, -17], [-26, -13], [-30, -13]], "height": 0.5, "material": "concrete"}];

    for(const bed of soilBeds){
        const shape = new THREE.Shape();
        bed.points.forEach(([x,z],i)=>{
            if(i===0) shape.moveTo(x,-z);
            else shape.lineTo(x,-z);
        });
        shape.closePath();

        const dirt = new THREE.Mesh(
            new THREE.ShapeGeometry(shape),soil
        );
        dirt.rotation.x = -Math.PI/2;
        dirt.position.y = 0.018;
        group.add(dirt);
    }

    function fern(x,z,size=1){
        const g = new THREE.Group();
        g.position.set(x,0.025,z);
        g.scale.setScalar(size);
        group.add(g);

        for(let i=0;i<9;i++){
            const a=i*Math.PI*2/9;

            for(let j=1;j<=7;j++){
                const t=j/8;
                const r=t*0.7;
                const y=0.55*Math.sin(t*Math.PI*0.85);

                for(const side of [-1,1]){
                    const leaf=mesh(g,
                        new THREE.SphereGeometry(1,6,4),
                        greens[(i+j)%3],
                        Math.cos(a)*r-Math.sin(a)*side*0.09,
                        y,
                        Math.sin(a)*r+Math.cos(a)*side*0.09
                    );
                    leaf.scale.set(0.035,0.018,0.13*(1-t)+0.025);
                    leaf.rotation.y=-a+side*0.45;
                    leaf.rotation.x=0.3;
                }
            }
        }
    }

    tree(-30,-25.5);
    tree(-12.8,-25.5);
    tree(-27.5,-14.5);
    tree(-1,-24.5);

    for(const [x,z] of [
        [-30,-24.8],[-26,-25],[-25,-26],
        [-19,-24.7],[-17,-26],[-13,-24.7],
        [-1,-26],[0,-24],[1,-25],
        [-30,-16],[-29,-14],[-27,-16]
    ]){
        fern(x,z,0.7+Math.random()*0.4);
    }

    // Existing courtyard planters.
    palm(-28,-25.5);
    palm(-14,-25.5);
    tree(-18,-25.5);
    tree(-28.5,-15.5);
    palm(0,-25);

    const beds=[
        [-27.5,-25.5,5],
        [-16,-25.5,6],
        [0,-25,2.5],
        [-28.5,-15.5,2.8]
    ];

    for(const [x,z,width] of beds) {
        for(let i=0;i<24;i++) {
            grass(
                x+(Math.random()-0.5)*width,
                z+(Math.random()-0.5)*1.4
            );
        }
    }

    console.log('[Floor 2] Courtyard plants loaded:',group.children.length);
    return group;
}
