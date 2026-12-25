// Cartoon knocks: silly faces for a moment after a hit, and bumps, plasters and swellings that build up during a bout. No blood or open wounds.
import * as T from '../three.js'
const mat=(c,r=.55)=>new T.MeshStandardMaterial({color:c,roughness:r}),ball=new T.SphereGeometry(1,20,14)
const LOOK={ // places on each face, in model space: cheek, eye, brow and top of the head
  kido:{cheek:[.36,1.25],eye:[.222,1.405],r:.108,brow:[.17,1.6],top:[-.13,1.62],mouth:[0,1.17],skin:0xffb09a,size:1.1,rim:.185,deep:.078},
  rokko:{cheek:[.27,1.41],eye:[.172,1.55],r:.074,brow:[.2,1.655],top:[.15,1.78],mouth:[.02,1.35],skin:0xff9c86,size:.92,rim:.15,deep:.066}}
const STAGES=[14,32,52,76,104,135] // damage taken so far at which each mark appears
const GRIMACE=['squash','goggle','puff','twist']
export class Face{
  constructor(c,id){
    this.c=c;const L=this.L=LOOK[id],h=c.bones.head,r=c.rest.head,s=L.size;this.root=new T.Group;h.add(this.root);this.marks=[];this.k=0;this.total=0;this.side=1;this.t=9;this.mode='';this.dizzy=0;this.pulse=0
    const at=(x,y,out=0)=>{const p=c.surface(x,y);return new T.Vector3(x,y,p+out).sub(r)},add=(parent,g,m,p,sc)=>{const o=new T.Mesh(g,m);o.position.copy(p);if(sc)o.scale.set(...sc);parent.add(o);return o}
    const mark=(p,build)=>{const g=new T.Group;g.position.copy(p);build(g);g.scale.setScalar(1e-4);this.root.add(g);this.marks.push({g,s:0,v:0})},O=new T.Vector3
    const plaster=(g,a,w=.17)=>{const q=new T.Group;q.rotation.z=a;g.add(q);const P=new T.CapsuleGeometry(.034,w-.07,6,12);P.rotateZ(Math.PI/2);add(q,P,mat(0xf3c58f,.8),O,[1,1,.42]);add(q,new T.BoxGeometry(.055,.056,.034),mat(0xfff0d8,.9),O);for(const x of [-.052,.052])for(const y of [-.012,.012])add(q,ball,mat(0xc98f55,.9),new T.Vector3(x,y,.013),[.005,.005,.004])}
    const swell=g=>{add(g,ball,mat(L.skin,.5),O,[.12*s,.105*s,.075*s]);for(const y of [-.022,.022])add(g,ball,mat(0xf2705f,.5),new T.Vector3(.02,y,.066*s),[.034,.007,.01])}
    // order: puffy cheek, plaster, black eye, big bump, second cheek, crossed plasters
    mark(at(L.cheek[0],L.cheek[1],-.02),swell)
    mark(at(-L.brow[0],L.brow[1],.02),g=>plaster(g,.45))
    mark(at(-L.eye[0],L.eye[1]),g=>{const R=L.rim,m=mat(0x8d5a9c,.8);g.rotation.y=-L.eye[0]*1.3;add(g,ball,m,new T.Vector3(0,-.01,-L.deep),[R*.92,R*.88,.05]);add(g,ball,mat(0xb583bd,.7),new T.Vector3(0,-R*.72,-L.deep+.03),[R*.55,R*.17,R*.16])})
    {const [x,y]=L.top,p=new T.Vector3(x,c.crown(x),.06).sub(r);mark(p,g=>{add(g,ball,mat(0xff9d8c,.45),new T.Vector3(0,.05,0),[.105,.15,.105]);add(g,ball,mat(0xff6f62,.4),new T.Vector3(0,.165,.012),[.058,.045,.055]);const q=new T.Group;q.position.set(0,.07,.1);q.rotation.x=-.12;g.add(q);plaster(q,.7,.13);plaster(q,-.7,.13)})}
    mark(at(-L.cheek[0],L.cheek[1],-.02),swell)
    mark(at(L.brow[0]*.95,L.brow[1],.025),g=>{plaster(g,.78,.15);plaster(g,-.78,.15)})
    // tongue that flops out during a hit
    this.tongue=new T.Group;this.tongue.position.copy(at(L.mouth[0],L.mouth[1],.012));const tm=mat(0xff6f91,.4);add(this.tongue,ball,tm,new T.Vector3(.02,-.055,.03),[.05*s,.08*s,.022]);add(this.tongue,ball,mat(0xe24e74,.5),new T.Vector3(.02,-.05,.05),[.006,.05*s,.006]);this.tongue.visible=false;this.root.add(this.tongue)
    this.cheeks=[1,-1].map(k=>{const o=add(this.root,ball,mat(L.skin,.55),at(k*L.cheek[0],L.cheek[1]-.02,-.03),[.15*s,.13*s,.1*s]);o.visible=false;o.userData.s=o.scale.clone();return o})
    // little stars that circle a dizzy head
    this.halo=new T.Group;const sh=new T.Shape;for(let i=0;i<10;i++){const a=i*Math.PI/5,q=(i%2?.45:1)*.075;sh[i?'lineTo':'moveTo'](Math.sin(a)*q,Math.cos(a)*q)}const sg=new T.ExtrudeGeometry(sh,{depth:.018,bevelEnabled:false}),sm=new T.MeshStandardMaterial({color:0xffd34d,emissive:0xb57a00,roughness:.4});for(let i=0;i<4;i++){const o=new T.Mesh(sg,sm);const a=i*Math.PI/2;o.position.set(Math.sin(a)*.42*s,0,Math.cos(a)*.42*s);o.rotation.y=a;this.halo.add(o)}this.halo.visible=false;c.group.add(this.halo)
    this.crown=c.crown(0)-r.y+.17}
  reset(){this.total=this.k=0;this.t=9;this.dizzy=0;this.mode='';for(const m of this.marks){m.s=m.v=0;m.g.scale.setScalar(1e-4);m.g.visible=false}this.pose(0)}
  // dmg: health lost · power: size of the punch · side: -1 or 1, the cheek that was hit
  hurt(dmg,power=1,side=1){this.total+=dmg;while(this.k<STAGES.length&&this.total>=STAGES[this.k])this.k++;let m;do m=GRIMACE[Math.random()*4|0];while(m===this.mode);this.mode=m;this.t=0;this.snap=[.07];this.len=.34+.1*Math.min(3,power);this.side=side;this.amp=Math.min(1.25,.7+.2*power);if(power>=2)this.dizzy=Math.max(this.dizzy,.8+.35*power)}
  pose(q){ // q: 0 calm … 1 full grimace; runs after the animator, so it only adds to the pose of this frame
    const b=this.c.bones,h=b.head,m=this.mode,k=q*(this.amp||1),on=q>.12;h.scale.set(1,1,1);this.tongue.visible=on&&m!=='puff';this.cheeks.forEach(o=>o.visible=false);if(!on)return
    const show=(n,v)=>b[n].scale.set(...(v||[1e-4,1e-4,1e-4])),L=this.side>0?'L':'R',R=L==='L'?'R':'L';for(const s of 'LR')for(const n of ['eye','happy','hurt'])show(n+s)
    if(m==='squash'){h.scale.set(1+.2*k,1-.24*k,1+.1*k);show('hurtL',[1.15,1.15,1]);show('hurtR',[1.15,1.15,1])}
    else if(m==='goggle'){h.scale.set(1-.1*k,1+.15*k,1);show('eye'+R,[1.35,1.4,1]);show('hurt'+L,[1.1,1.1,1])}
    else if(m==='puff'){show('hurtL',[1,1,1]);show('hurtR',[1,1,1]);this.cheeks.forEach(o=>{o.visible=true;o.scale.copy(o.userData.s).multiplyScalar(.6+.55*k)});h.scale.set(1+.07*k,1-.05*k,1)}
    else{h.scale.set(1-.14*k,1+.08*k,1+.06*k);h.rotateZ(this.side*.22*k);show('eye'+L,[1.2,.3,1]);show('eye'+R,[1.2,1.25,1])}
    const open=m==='puff'?0:1;show('mouthOpen',open?[m==='twist'?.7:1.25,m==='goggle'?1.5:1,1]:null);show('mouthShut',open?null:[.45,1.5,1]);this.tongue.rotation.z=this.side*(.35+.3*Math.sin(this.t*38))*k}
  update(dt,hide){
    this.t+=dt;const u=this.t/(this.len||1),q=u>=1?0:u<.12?u/.12:u<.6?1:1-(u-.6)/.4;this.pose(q);this.root.visible=!hide
    this.marks.forEach((m,i)=>{const to=i<this.k?1:0;m.v+=((to-m.s)*260-m.v*15)*Math.min(dt,.03);m.s+=m.v*Math.min(dt,.03);const s=Math.max(1e-4,m.s);m.g.visible=s>.02;m.g.scale.setScalar(s)})
    if(this.k>2&&!q){const e=this.c.bones.eyeR;e.scale.y=Math.min(e.scale.y,.55)} // the bruised eye stays half shut
    this.dizzy-=dt;this.halo.visible=this.dizzy>0&&!hide;if(this.halo.visible){this.pulse+=dt;const w=this.c.group.worldToLocal(this.c.bones.head.getWorldPosition(new T.Vector3)),up=new T.Vector3(0,this.crown,0).applyQuaternion(this.c.bones.head.getWorldQuaternion(new T.Quaternion).premultiply(this.c.group.quaternion.clone().invert()));this.halo.position.copy(w).add(up);this.halo.rotation.y=this.pulse*5.5;this.halo.scale.setScalar(Math.min(1,this.dizzy*4))}}
}
