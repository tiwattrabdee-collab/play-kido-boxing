// The fighters a player can choose. Both share one move set, one set of stats and one hit distance; only looks differ.
import * as T from '../three.js';import {createCharacter} from './character.js';import {Animator} from './motion.js';import {Trail} from './fx.js'
const RED=0xff5a4a,BLUE=0x4aa8ff
export const ROSTER={kido:{name:'KIDO',file:'assets/kido.glb',face:1.45,glove:'red',scale:.98,opt:{}},rokko:{name:'ROKKO',file:'assets/rokko.glb',face:1.56,glove:'blue',scale:1,opt:{rim:[.3,.14,.12]}}}
export const other=id=>id==='kido'?'rokko':'kido',valid=id=>id==='kido'||id==='rokko'
export const saved=()=>{const v=localStorage.getItem('km-fighter');return valid(v)?v:'kido'},remember=id=>{try{localStorage.setItem('km-fighter',id)}catch{}}
export async function makeFighter(scene,arena,id,alt=false){ // alt: the second copy of the same fighter wears the other glove colour
  const R=ROSTER[id],glove=alt?(R.glove==='red'?'blue':'red'):R.glove,c=await createCharacter(R.file,{...R.opt,gloves:alt?glove:null}),col=glove==='red'?RED:BLUE;c.group.scale.setScalar(R.scale);scene.add(c.group)
  return {id,alt,glove,name:R.name,c,a:new Animator(c.bones,c.rest),b:arena.blob(),flash:0,trail:[new Trail(scene,col),new Trail(scene,col)]}}
export function calm(f){f.a.stop();f.a.setBase('idle');f.a.guardTo=f.a.leanTo=f.a.duckTo=0;f.a.tired=0;for(const h of f.a.live.h)h.on=false;f.a.live.yawTo=0;f.c.headless(false)}
export const visible=(f,v)=>{f.c.group.visible=f.b.visible=v;if(!v)for(const t of f.trail){t.q.length=0;t.m.visible=false}}
export function portrait(ren,scene,f,all){const was=all.map(x=>x.c.group.visible);all.forEach(x=>x.c.group.visible=x===f);const g=f.c.group,p=g.position.clone(),r=g.rotation.y;ren.setPixelRatio(1);ren.setSize(160,160,false);const c=new T.PerspectiveCamera(24,1,.1,90),y=ROSTER[f.id].face;g.position.set(0,0,0);g.rotation.y=0;f.a.setBase('breathing');f.a.blink=9;f.a.update(.02);c.position.set(f.id==='kido'?.9:-.9,y+.1,3.2);c.lookAt(0,y,0);ren.render(scene,c);const u=ren.domElement.toDataURL('image/png');f.a.setBase('idle');g.position.copy(p);g.rotation.y=r;all.forEach((x,i)=>x.c.group.visible=was[i]);return u}
// Full-body line-up for the select screen. fw/fh: share of the screen left free by the panel; ox/oy: how far to slide the picture, as a share of the screen.
let beat=0,n=0
export function lineup(kido,rokko,sel,cam,dt,{fw=1,fh=1,ox=0,oy=0}={}){
  beat-=dt;for(const [f,x] of [[kido,-.76],[rokko,.78]]){const on=f.id===sel,g=f.c.group;visible(f,true);g.position.x+=(x-g.position.x)*Math.min(1,dt*9);g.position.z+=((on?.55:-.35)-g.position.z)*Math.min(1,dt*9);g.position.y=0;g.rotation.y=-x*.32;f.a.aim.set(0,f.a.O.y+.15,1.1);if(!on)f.a.guardTo=0;else if(beat<0&&!f.a.busy){const k=['guard','jab','cross','guard','jab'][n++%5];f.a.guardTo=k==='guard'?1:0;if(k!=='guard')f.a.play(k);beat=k==='guard'?1.1:.9}f.a.update(dt)}
  const W=innerWidth,H=innerHeight,d=5.4;cam.aspect=W/H;cam.fov=2*Math.atan(Math.max(2.45/fh,3.1/(cam.aspect*fw))/(2*d))*57.2958;cam.near=.1;cam.position.set(0,1.5,d);cam.setViewOffset(W,H,ox*W,oy*H,W,H);cam.lookAt(0,1,0)}
