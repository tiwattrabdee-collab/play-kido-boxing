// Control-space animation for KIDORA fighters. Clips key body intent (hips, spine, hands, feet, face); IK turns intent into bones.
// The same module drives the game and bakes the GLB clips.
import {Vector3 as V3,Quaternion as Q,Euler} from '../three.js'
// Arms keep their natural length: this is the most they may stretch. Punches cover the rest of the distance by stepping in.
export const REACH=1.25,PUNCH=.78 // PUNCH: length in metres a punching arm may open to when REACH leaves it shorter
export const CH='hx hy hz hp hw hr sp sw sr cp cw cr np nw nr Lx Ly Lz Rx Ry Rz AL AR Lt Rt ax ay az aw ap bx by bz bw bp eye joy hurt open'.split(' ')
export const I=Object.fromEntries(CH.map((c,i)=>[c,i])),N=CH.length
// h*: hips offset/pitch/yaw/roll · s*: spine · c*: chest · n*: head · L*/R*: gloves from the neck · AL/AR: pull toward aim point · Lt/Rt: elbow lift
// a*: left foot x,y,z,yaw,pitch · b*: right foot · eye/joy/hurt/open: face
const STANCE={hy:-.035,hw:-.26,cw:-.12,cp:.1,np:-.07,nw:.34,Lx:.4,Ly:-.06,Lz:.47,Rx:-.38,Ry:-.03,Rz:.38,Lt:-.35,Rt:-.35,ax:.2,az:.13,aw:-.1,bx:-.21,bz:-.12,bw:-.6,eye:1}
export const pose=(o={},base=STANCE)=>{let a=new Float64Array(N);for(let [k,v] of Object.entries({...base,...o}))a[I[k]]=v;return a}
const HG={Lx:.27,Ly:.36,Lz:.55,Rx:-.27,Ry:.36,Rz:.52,cp:.2,sp:.05,np:.1,hy:-.06,Lt:-.6,Rt:-.6},LG={Lx:.27,Ly:-.12,Lz:.52,Rx:-.27,Ry:-.12,Rz:.48,cp:.3,hy:-.08,np:-.1,Lt:-.5,Rt:-.5}
const FLAT={hx:0,hy:-.2,hz:-.3,hp:-1.42,hw:.1,cp:.05,cw:0,nw:.2,np:.2,Lx:.72,Ly:-.1,Lz:.12,Rx:-.72,Ry:-.05,Rz:.1,ax:.26,ay:.1,az:.2,ap:-1.1,aw:.4,bx:-.24,by:.06,bz:.22,bp:-1.2,bw:-.5,eye:.02,hurt:1,open:.3}
const SIT={hy:-.3,hz:-.25,hp:-.45,cp:.35,np:.25,Lx:.5,Ly:-.45,Lz:-.05,Rx:-.5,Ry:-.4,Rz:.05,ax:.25,ay:.05,az:.22,ap:-.8,bx:-.25,by:.02,bz:.2,bp:-.7,eye:.6,open:.4}
const jabX={Lt:-.1,Rx:-.36,Ry:.24,Rz:.5,hw:-.6,sw:-.18,cw:-.55,cp:.18,nw:1.1,hz:.3,hx:.03,az:.36,ay:.004,bz:-.02,bw:-.75,bp:.4,AL:1,open:.55}
const crossX={Rt:-.1,Lx:.36,Ly:.27,Lz:.42,hw:.55,sw:.22,cw:.6,cp:.22,nw:-1.05,hz:.36,az:.38,ay:.004,bz:.04,hx:.06,hy:-.05,bw:-.02,bp:.5,by:.02,AR:1,open:.8}
const hookL={Lx:.02,Ly:.16,Lz:.92,Lt:1,Rx:-.36,Ry:.27,Rz:.48,hw:-.72,sw:-.25,cw:-.62,cr:.1,nw:1.2,hx:-.04,hz:.32,az:.36,ay:.004,bz:.0,aw:-.75,ap:.4,AL:1,open:.8}
const hookR={Rx:.0,Ry:.17,Rz:.94,Rt:1,Lx:.36,Ly:.28,Lz:.48,hw:.5,sw:.22,cw:.66,cr:-.1,nw:-1.05,hx:.05,hz:.36,az:.38,ay:.004,bz:.04,bw:.15,bp:.55,by:.02,AR:1,open:.8}
const upR={Rx:-.03,Ry:.3,Rz:.9,Rt:-1,Lx:.38,Ly:.25,Lz:.42,hw:.36,sw:.12,cw:.42,cp:-.16,hy:.05,hz:.4,az:.4,ay:.004,bz:.06,nw:-.6,np:-.1,bp:.6,by:.03,bw:0,AR:1,open:1}
const TWIN={hw:0,cw:0,nw:0,cp:.2,np:-.12,hy:-.02,hz:.38,Lx:.18,Ly:.2,Lz:.95,Rx:-.18,Ry:.2,Rz:.95,Lt:-.2,Rt:-.2,az:.42,ay:.004,bz:.02,bw:-.2,bp:.55,by:.02,AL:1,AR:1,open:1} // both fists together
// [time, pose overrides]; every clip is {dur, keys, hits:[{t,hand,power,kind}], loop}
export const CLIPS={
  idle:{loop:1,dur:2.4,keys:[[0,{}],[.6,{hx:.035,hy:-.06,hr:.03,cr:-.03,Ly:-.11,Ry:-.05,nr:.03}],[1.2,{hy:-.03,cp:.07}],[1.8,{hx:-.035,hy:-.06,hr:-.03,cr:.03,Ly:-.07,Ry:-.09,nr:-.03}],[2.4,{}]]},
  breathing:{loop:1,dur:3,keys:[[0,{hw:0,cw:0,nw:0,cp:0,Lx:.5,Ly:-.42,Lz:.16,Rx:-.5,Ry:-.42,Rz:.16,az:.02,bz:.02,bw:-.15,aw:.15}],[1.4,{hw:0,cw:0,nw:0,cp:-.09,np:-.02,hy:-.01,Lx:.53,Ly:-.37,Lz:.16,Rx:-.53,Ry:-.37,Rz:.16,az:.02,bz:.02,bw:-.15,aw:.15}],[3,{hw:0,cw:0,nw:0,cp:0,Lx:.5,Ly:-.42,Lz:.16,Rx:-.5,Ry:-.42,Rz:.16,az:.02,bz:.02,bw:-.15,aw:.15}]]},
  stance:{loop:1,dur:.9,keys:[[0,{}],[.22,{hy:-.075,ay:0,Ly:-.12,Ry:-.1}],[.45,{hy:-.01,hx:.025,Ly:-.06,Ry:-.03}],[.67,{hy:-.075,Ly:-.12,Ry:-.1}],[.9,{}]]},
  jab:{dur:.36,hits:[{t:.13,hand:'L',power:1,kind:'jab'}],keys:[[0,{}],[.045,{AL:-.05,Ly:.24,Lz:.5,Lx:.34,cw:.06,nw:.18,hz:-.04,hy:-.07}],[.13,jabX],[.2,{...jabX,hz:.32}],[.36,{}]]},
  cross:{dur:.47,hits:[{t:.19,hand:'R',power:1.5,kind:'cross'}],keys:[[0,{}],[.075,{AR:-.06,Ry:.26,Rz:.42,Rx:-.34,hw:-.5,cw:-.42,nw:.85,hy:-.1,hz:-.06}],[.19,crossX],[.265,{...crossX,hz:.38}],[.47,{}]]},
  hookL:{dur:.48,hits:[{t:.21,hand:'L',power:1.7,kind:'hook'}],keys:[[0,{}],[.09,{hw:.04,cw:.16,nw:-.15,Lx:.74,Ly:.06,Lz:.3,Lt:.8,hy:-.075,hx:.05}],[.155,{hw:-.35,cw:-.2,nw:.5,Lx:.54,Ly:.14,Lz:.82,Lt:1,AL:.35}],[.21,hookL],[.26,{...hookL,Lx:-.12,Lz:.8,AL:.25,cw:-.72}],[.48,{}]]},
  hookR:{dur:.5,hits:[{t:.23,hand:'R',power:1.9,kind:'hook'}],keys:[[0,{}],[.1,{hw:-.5,cw:-.4,nw:.85,Rx:-.76,Ry:.05,Rz:.2,Rt:.8,hy:-.075,hx:-.05}],[.17,{hw:0,cw:.15,nw:-.15,Rx:-.54,Ry:.15,Rz:.8,Rt:1,AR:.35}],[.23,hookR],[.285,{...hookR,Rx:.14,Rz:.82,AR:.25,cw:.76}],[.5,{}]]},
  uppercut:{dur:.56,hits:[{t:.25,hand:'R',power:2.2,kind:'uppercut'}],keys:[[0,{}],[.12,{hy:-.14,hw:-.4,cw:-.28,cp:.28,nw:.65,Rx:-.42,Ry:-.4,Rz:.28,Rt:-1}],[.19,{hy:-.05,hw:.05,cw:.1,cp:.1,nw:-.1,Rx:-.22,Ry:-.22,Rz:.7,Rt:-1}],[.25,upR],[.32,{...upR,Ry:.52,Rz:.72,AR:.15,hy:.07}],[.56,{}]]},
  guardHigh:{loop:1,dur:1.2,keys:[[0,HG],[.6,{...HG,hy:-.08,Ly:.31,Ry:.33}],[1.2,HG]]},
  guardLow:{loop:1,dur:1.2,keys:[[0,LG],[.6,{...LG,hy:-.1}],[1.2,LG]]},
  dodgeL:{dur:.56,keys:[[0,{}],[.13,{hx:.27,hy:-.14,hr:-.26,sr:-.3,cr:-.3,nr:.32,cp:.16,Lx:.42,Rx:-.38,Ly:.2,Ry:.24}],[.32,{hx:.28,hy:-.14,hr:-.26,sr:-.3,cr:-.3,nr:.34,cp:.16,Lx:.42,Rx:-.38,Ly:.2,Ry:.24}],[.56,{}]]},
  dodgeR:{dur:.56,keys:[[0,{}],[.13,{hx:-.27,hy:-.14,hr:.26,sr:.3,cr:.3,nr:-.32,cp:.16,Lx:.38,Rx:-.42,Ly:.24,Ry:.2}],[.32,{hx:-.28,hy:-.14,hr:.26,sr:.3,cr:.3,nr:-.34,cp:.16,Lx:.38,Rx:-.42,Ly:.24,Ry:.2}],[.56,{}]]},
  duck:{dur:.6,keys:[[0,{}],[.15,{hy:-.24,hz:-.08,hp:.3,sp:.3,cp:.32,np:-.5,Lx:.36,Ly:.22,Lz:.5,Rx:-.36,Ry:.22,Rz:.46}],[.34,{hy:-.24,hz:-.08,hp:.3,sp:.3,cp:.32,np:-.5,Lx:.36,Ly:.22,Lz:.5,Rx:-.36,Ry:.22,Rz:.46}],[.6,{}]]},
  counter:{dur:.74,hits:[{t:.36,hand:'R',power:2.6,kind:'counter'}],keys:[[0,{}],[.14,{hx:.17,hy:-.14,hr:-.16,sr:-.2,cr:-.2,nr:.2,hw:-.45,cw:-.35,nw:.7,AR:-.2}],[.26,{hx:.12,hy:-.1,hw:-.2,cw:-.12,nw:.3,AR:-.2}],[.36,{...crossX,hz:.4,cw:.72,nw:-1.15}],[.45,{...crossX,hz:.4,cw:.74,nw:-1.15}],[.74,{joy:0}]]},
  combo:{dur:1.24,hits:[{t:.13,hand:'L',power:1,kind:'jab'},{t:.39,hand:'R',power:1.4,kind:'cross'},{t:.66,hand:'L',power:1.6,kind:'hook'},{t:.94,hand:'R',power:2.2,kind:'uppercut'}],keys:[[0,{}],[.045,{AL:-.12,cw:-.02,hy:-.05}],[.13,jabX],[.25,{AR:-.12,hw:-.35,cw:-.28,nw:.6,hy:-.07}],[.39,crossX],[.52,{hw:.14,cw:.24,nw:-.35,Lx:.72,Ly:.08,Lz:.36,Lt:.9,hy:-.075}],[.6,{hw:-.35,cw:-.2,nw:.5,Lx:.54,Ly:.14,Lz:.82,Lt:1,AL:.35}],[.66,hookL],[.8,{hy:-.14,hw:-.4,cw:-.28,cp:.28,nw:.65,Rx:-.42,Ry:-.4,Rz:.28,Rt:-1}],[.88,{hy:-.05,hw:.05,cw:.1,nw:-.1,Rx:-.22,Ry:-.22,Rz:.7,Rt:-1}],[.94,upR],[1.0,{...upR,Ry:.5,Rz:.74,AR:.15,hy:.07}],[1.24,{}]]},
  hitLight:{dur:.36,keys:[[0,{}],[.06,{hz:-.05,cp:-.14,np:-.34,nw:.1,eye:.1,hurt:1,open:.5,Ly:.03,Ry:.05}],[.14,{hz:-.06,cp:-.1,np:-.22,eye:.1,hurt:1,open:.3}],[.36,{}]]},
  hitHeavy:{dur:.72,keys:[[0,{}],[.07,{hz:-.12,hp:-.12,sp:-.15,cp:-.28,cw:.35,np:-.5,nw:.6,nr:.25,eye:.02,hurt:1,open:1,Lx:.62,Ly:-.1,Lz:.42,Rx:-.62,Ry:-.02,Rz:.3}],[.24,{hz:-.18,hy:-.1,hp:-.1,cp:-.18,cw:.2,np:-.2,nw:.5,nr:.12,eye:.02,hurt:1,open:.6,bz:-.24,Lx:.55,Ly:0,Rx:-.56,Ry:0}],[.46,{hz:-.08,hy:-.1,cp:.22,np:.12,eye:.6,bz:-.18}],[.72,{}]]},
  knockdown:{dur:1.1,hold:1,keys:[[0,{}],[.08,{hz:-.12,cp:-.35,np:-.55,cw:.4,eye:.02,hurt:1,open:1,Lx:.7,Ly:.1,Rx:-.7,Ry:.15}],[.3,{hz:-.25,hy:-.04,hp:-.6,cp:-.2,np:-.3,eye:.02,hurt:1,open:1,Lx:.75,Ly:.25,Lz:.4,Rx:-.75,Ry:.3,Rz:.35,ay:.1,az:.24,ap:-.5}],[.52,{...FLAT,hy:-.19}],[.62,{...FLAT,hy:-.12,hp:-1.32,ay:.18,by:.13}],[.8,FLAT],[1.1,FLAT]]},
  getup:{dur:1.3,keys:[[0,FLAT],[.35,{...SIT,hp:-.7,eye:.3}],[.6,SIT],[.9,{hy:-.2,hz:-.1,hp:.35,cp:.35,np:-.3,Lx:.32,Ly:-.5,Lz:.35,Rx:-.4,Ry:-.4,Rz:.3,eye:.8,open:.3}],[1.12,{hy:-.09,cp:.2,Ly:.0,Ry:.02}],[1.3,{}]]},
  ko:{dur:1.7,hold:1,keys:[[0,{}],[.1,{hz:-.1,hy:.02,cp:-.4,np:-.6,cw:.5,nw:.7,eye:.02,hurt:1,open:1,Lx:.75,Ly:.2,Rx:-.75,Ry:.25}],[.34,{hz:-.24,hy:.16,hp:-.7,cp:-.25,np:-.35,eye:.02,hurt:1,open:1,Lx:.8,Ly:.35,Lz:.3,Rx:-.8,Ry:.35,Rz:.3,ay:.26,az:.3,ap:-.6,by:.22,bz:.2,bp:-.6}],[.62,{...FLAT,hy:-.19}],[.76,{...FLAT,hy:-.08,hp:-1.25,ay:.24,by:.2}],[.98,{...FLAT,hy:-.195}],[1.1,{...FLAT,hy:-.18}],[1.7,FLAT]]},
  victory:{loop:1,dur:1.5,keys:[[0,{hw:0,cw:0,nw:0,hy:-.12,cp:.15,Lx:.5,Ly:.1,Lz:.3,Rx:-.5,Ry:.1,Rz:.3,az:.03,bz:.03,bw:-.2,aw:.2,eye:.02,joy:1,open:1}],[.22,{hw:0,cw:-.1,nw:0,hy:.18,cp:-.15,np:-.15,Lx:.5,Ly:.72,Lz:.12,Rx:-.5,Ry:.72,Rz:.12,ay:.16,by:.16,az:.0,bz:.0,ap:.4,bp:.4,bw:-.2,aw:.2,eye:.02,joy:1,open:1}],[.48,{hw:0,cw:0,nw:0,hy:-.13,cp:.08,Lx:.52,Ly:.55,Lz:.15,Rx:-.52,Ry:.55,Rz:.15,az:.03,bz:.03,bw:-.2,aw:.2,eye:.02,joy:1,open:1}],[.95,{hw:.15,cw:.15,nw:-.2,nr:.12,hy:-.03,Lx:.46,Ly:-.42,Lz:.18,Rx:-.42,Ry:.78,Rz:.2,az:.03,bz:.03,bw:-.2,aw:.2,eye:1,joy:0,open:1}],[1.5,{hw:0,cw:0,nw:0,hy:-.12,cp:.15,Lx:.5,Ly:.1,Lz:.3,Rx:-.5,Ry:.1,Rz:.3,az:.03,bz:.03,bw:-.2,aw:.2,eye:.02,joy:1,open:1}]]},
  defeat:{loop:1,dur:2.4,keys:[[0,{...SIT,eye:.45}],[1.2,{...SIT,cp:.42,np:.36,nr:.08,eye:.3}],[2.4,{...SIT,eye:.45}]]},
  exhausted:{loop:1,dur:1.3,keys:[[0,{hy:-.12,sp:.2,cp:.32,np:.02,Lx:.42,Ly:-.32,Lz:.44,Rx:-.42,Ry:-.3,Rz:.38,eye:.5,open:.8}],[.6,{hy:-.09,sp:.14,cp:.2,np:-.08,Lx:.45,Ly:-.25,Lz:.42,Rx:-.45,Ry:-.23,Rz:.36,eye:.6,open:.35}],[1.3,{hy:-.12,sp:.2,cp:.32,np:.02,Lx:.42,Ly:-.32,Lz:.44,Rx:-.42,Ry:-.3,Rz:.38,eye:.5,open:.8}]]},
  special:{dur:1.2,hits:[{t:.62,hand:'L',power:5,kind:'special'},{t:.62,hand:'R',power:5,kind:'special'}],keys:[[0,{}],[.2,{hy:-.17,hz:-.05,hw:0,cw:0,nw:0,cp:.3,np:-.25,Lx:.46,Ly:-.34,Lz:.1,Rx:-.46,Ry:-.34,Rz:.1,Lt:-1,Rt:-1,az:.1,bz:-.08}],[.42,{hy:-.22,hz:-.1,hw:0,cw:0,nw:0,cp:.36,np:-.3,Lx:.5,Ly:-.38,Lz:-.04,Rx:-.5,Ry:-.38,Rz:-.04,Lt:-1,Rt:-1,az:.12,bz:-.1,eye:.7}],[.54,{hy:-.06,hz:.1,hw:0,cw:0,nw:0,cp:.16,np:-.1,Lx:.3,Ly:.02,Lz:.55,Rx:-.3,Ry:.02,Rz:.55,AL:.3,AR:.3,open:.8}],[.62,TWIN],[.78,{...TWIN,hz:.4}],[1.2,{}]]},
}
for(let c of Object.values(CLIPS)){c.t=c.keys.map(k=>k[0]);c.v=c.keys.map(k=>pose(k[1]));let n=c.t.length;c.m=c.v.map((v,i)=>{let m=new Float64Array(N);for(let q=0;q<N;q++){ // monotone cubic tangents: smooth but never overshoots a contact
  let a=i?(v[q]-c.v[i-1][q])/(c.t[i]-c.t[i-1]):null,b=i<n-1?(c.v[i+1][q]-v[q])/(c.t[i+1]-c.t[i]):null;if(c.loop&&i===0)a=(c.v[n-1][q]-c.v[n-2][q])/(c.t[n-1]-c.t[n-2]);if(c.loop&&i===n-1)b=(c.v[1][q]-c.v[0][q])/(c.t[1]-c.t[0]);m[q]=a===null||b===null||a*b<=0?0:2*a*b/(a+b)}return m})}
export function sample(name,t,out=new Float64Array(N)){let c=CLIPS[name],n=c.t.length;t=c.loop?((t%c.dur)+c.dur)%c.dur:Math.min(c.dur,Math.max(0,t));let i=0;while(i<n-2&&t>c.t[i+1])i++;let h=c.t[i+1]-c.t[i],u=(t-c.t[i])/h,u2=u*u,u3=u2*u,a=2*u3-3*u2+1,b=u3-2*u2+u,d=-2*u3+3*u2,e=u3-u2;for(let q=0;q<N;q++)out[q]=a*c.v[i][q]+b*h*c.m[i][q]+d*c.v[i+1][q]+e*h*c.m[i+1][q];return out}
const damp=(a,b,l,dt)=>b+(a-b)*Math.exp(-l*dt),clamp=(x,a,b)=>x<a?a:x>b?b:x
const v1=new V3,v2=new V3,v3=new V3,v4=new V3,v5=new V3,q1=new Q,q2=new Q,q3=new Q,eu=new Euler
export class Animator{
  constructor(bones,rest){ // bones: name->{position,quaternion,scale} ; rest: name->Vector3 (bind pose, model space)
    this.b=bones;this.rest=rest;let r=rest;this.arm=r.foreL.distanceTo(r.armL);this.open=Math.max(REACH,PUNCH/(2*this.arm));this.leg=r.shinL.distanceTo(r.thighL);this.k=this.arm/.25*.9+.1;this.kf=r.footL.x/.19;this.O=new V3(0,r.neck.y,0)
    this.base='idle';this.bt=Math.random()*2;this.action=null;this.at=0;this.guard=0;this.guardTo=0;this.lean=0;this.leanTo=0;this.duck=0;this.duckTo=0;this.tired=0;this.ext=[0,0];this.extTo=[0,0];this.live={yaw:0,yawTo:0,h:[0,1].map(()=>({on:false,w:0,p:[0,.2,.5],to:[0,.2,.5]}))};this.drive=[0,0];this.step={L:{x:null,z:0,y:0},R:{x:null,z:0,y:0}};this.aim=new V3(0,this.O.y+.2,1.05);this.kick=new V3;this.kv=new V3;this.lunge=0;this.out=pose();this.off=new Float64Array(N);this.ot=1;this.od=.1;this.tmp=new Float64Array(N);this.blink=2;this.w={};this.j={};this.fired=0;this.gz=1
    for(let [n,p,k,d,g] of [['earL','head',130,11,.9],['earR','head',130,11,.9],['hairTop','head',170,12,.35],['tail','hips',120,9,.8],['cape1','chest',95,11,.5],['cape2','cape1',75,9,.7],['cape3','cape2',60,8,.8],['tail1','hips',90,10,.45],['tail2','tail1',65,8,.5],['tail3','tail2',50,7,.6],['band1','head',70,7,1],['band2','band1',55,6,1]])if(bones[n])this.j[n]={p,k,d,g,a:new V3,v:new V3,last:null,lv:new V3}
  }
  setBase(n){if(n!==this.base){this.inert(.22);this.base=n;this.bt=0;this.fresh=1}}
  inert(d){this.od=d;this.ot=0;this.off.set(this.out);this.fast=null;this.pending=1}
  play(n,{speed=1,wind=0,from=0}={}){this.wind=wind;this.inert(n==='knockdown'||n==='ko'||n.startsWith('hit')||from?.05:.045);this.action=n;this.shot=(this.shot||0)+1;this.at=from;let H=n==='special'?null:CLIPS[n].hits?.[0].hand;this.fast=H?['x','y','z'].map(c=>I[H+c]).concat(I['A'+H],I[H+'t']):null;this.speed=speed;this.fired=0}
  stop(){if(this.action){this.inert(.16);this.action=null}}
  get winding(){let A=this.action&&CLIPS[this.action];return !!(A&&A.hits&&this.wind&&this.at<A.keys[1][0])}
  get busy(){return !!this.action&&!CLIPS[this.action].hold}
  get canChain(){let c=this.action&&CLIPS[this.action];return !c||(!c.hold&&(c.hits?this.at>=c.hits.at(-1).t+.045:true))}
  update(dt,onHit){
    this.bt+=dt;let o=this.tmp,A=this.action&&CLIPS[this.action],hits=[];for(let i of [0,1])this.ext[i]=damp(this.ext[i],A?0:this.extTo[i],30,dt)
    if(A){let w=A.keys[1][0];this.at+=dt*(this.wind&&this.at<w?w/this.wind:this.speed||1);while(A.hits&&this.fired<A.hits.length&&this.at>=A.hits[this.fired].t)hits.push(A.hits[this.fired++]);if(this.at>=A.dur&&!A.hold){this.inert(.16);this.action=null;A=null}}
    this.guard=damp(this.guard,A&&A.hits?0:this.guardTo,38,dt);this.lean=damp(this.lean,this.leanTo,34,dt);this.duck=damp(this.duck,this.duckTo,34,dt)
    if(A)sample(this.action,this.at,o);else{sample(this.base,this.bt,o);if(this.tired>.01){let e=sample('exhausted',this.bt);for(let i=0;i<N;i++)o[i]+=(e[i]-o[i])*this.tired*.6}}
    if(this.guard>.002){let g=sample('guardHigh',this.bt);for(let i=0;i<N;i++)o[i]+=(g[i]-o[i])*this.guard}
    if(!(A&&A.hold)){let l=this.lean,d=this.duck,al=Math.abs(l);o[I.hx]+=l*.27;o[I.hy]-=al*.08+d*.2;o[I.hr]-=l*.26;o[I.sr]-=l*.28;o[I.cr]-=l*.3;o[I.nr]+=l*.34;o[I.hp]+=d*.28;o[I.sp]+=d*.28;o[I.cp]+=d*.28;o[I.np]-=d*.45}
    o[I.Lz]+=this.ext[0]*.16;o[I.cw]-=this.ext[0]*.1;o[I.Rz]+=this.ext[1]*.18;o[I.cw]+=this.ext[1]*.12
    this.follow(o,A,dt)
    if(this.pending){for(let i=0;i<N;i++)this.off[i]-=o[i];this.pending=0}
    this.ot+=dt;let x=clamp(1-this.ot/this.od,0,1);x=x*x*x*(x*(6*x-15)+10);let y=x;if(this.fast){y=clamp(1-this.ot/.15,0,1);y=y*y*y*(y*(6*y-15)+10)}if(x>0||y>0)for(let i=0;i<N;i++)o[i]+=this.off[i]*(this.fast&&!this.fast.includes(i)?y:x)
    this.out.set(o);
    this.kv.addScaledVector(this.kick,-190*dt).multiplyScalar(Math.exp(-15*dt));this.kick.addScaledVector(this.kv,dt)
    this.blink-=dt;if(this.blink<-.13)this.blink=1.6+Math.random()*3
    this.apply(o,dt);if(onHit)for(let h of hits)onHit(h);return hits
  }
  follow(o,A,dt){ // the player's own hands steer the gloves; a confirmed punch borrows only the striking hand until it lands
    let v=this.live;v.yaw=damp(v.yaw,v.yawTo,30,dt)
    v.h.forEach((h,i)=>{let s='LR'[i],T=A?.hits?.filter(x=>x.hand===s).at(-1)?.t,own=T===undefined?0:this.at<T+.07?1:clamp(1-(this.at-T-.07)/.1,0,1),to=!h.on||A?.hold?0:!A&&this.guardTo?.3+.7*(h.far||0):/victory|defeat|breathing/.test(this.base)?0:A&&!A.hits?.3:1
      if(h.on&&h.w<.02)for(let q=0;q<3;q++)h.p[q]=o[I[s+'xyz'[q]]];h.w=damp(h.w,to,to?(h.far>.2?70:26):12,dt);for(let q=0;q<3;q++)h.p[q]=damp(h.p[q],h.to[q],h.far>.2?90:48,dt);let w=h.w*(1-own);for(let q=0;q<3;q++){let c=I[s+'xyz'[q]];o[c]+=(h.p[q]-o[c])*w}o[I['A'+s]]*=1-w
      if(!A){let out=Math.max(clamp((h.p[2]-.62)/.4,0,1),(h.far||0)*.6)*w,k=i?1:-1;o[I.cw]+=k*out*.42;o[I.hw]+=k*out*.3;o[I.nw]-=k*out*.7;o[I.hz]+=out*.16}})
    if(!A?.hits){let y=v.yaw*Math.max(v.h[0].w,v.h[1].w)*.45;o[I.cw]+=y;o[I.nw]-=y}}
  hit(x,y,z){this.kv.x+=x;this.kv.y+=y;this.kv.z+=z}
  rot(n,p,w,r){this.b[n].quaternion.setFromEuler(eu.set(p,w,r,'YXZ'))}
  world(n,parent){let b=this.b[n],r=this.rest,W=this.w[n]??={p:new V3,q:new Q};let P=this.w[parent];W.q.copy(P.q).multiply(b.quaternion);W.p.copy(b.position).applyQuaternion(P.q).add(P.p);return W}
  limb(parent,a,b,c,len,target,pole,max){ // two-bone IK with a little cartoon stretch
    let W=this.w[parent],r=this.rest,A=v1.copy(r[a]).sub(r[parent]).applyQuaternion(W.q).add(W.p);this.b[a].position.copy(r[a]).sub(r[parent])
    let d=v2.copy(target).sub(A),D=Math.max(.02,d.length()),s=clamp(D/(2*len*.995),1,max),L=len*s;if(D>2*L*.999){D=2*L*.999}d.normalize();let h=Math.sqrt(Math.max(0,L*L-D*D/4)),pp=v3.copy(pole).addScaledVector(d,-pole.dot(d)).normalize(),E=v4.copy(A).addScaledVector(d,D/2).addScaledVector(pp,h),T=v5.copy(A).addScaledVector(d,D)
    const seg=(bn,cn,pq,from,to,pn)=>{let rd=new V3().copy(r[cn]).sub(r[bn]).normalize().applyQuaternion(pq),dd=new V3().copy(to).sub(from).normalize(),qw=new Q().setFromUnitVectors(rd,dd).multiply(pq);this.b[bn].quaternion.copy(q1.copy(pq).invert()).multiply(qw);this.w[bn]={p:from.clone(),q:qw};this.b[cn].position.copy(r[cn]).sub(r[bn]).multiplyScalar(s);return qw}
    let qa=seg(a,b,W.q,A,E),qb=seg(b,c,qa,E,T);this.w[c]={p:T.clone(),q:qb.clone()};this.b[c].quaternion.identity();return this.w[c]
  }
  apply(o,dt){
    let b=this.b,r=this.rest,k=this.k,kf=this.kf,g=n=>o[I[n]],K=this.kick
    b.hips.position.set(g('hx')*k+K.x*.35,r.hips.y+g('hy')*kf+K.y*.2,g('hz')*k+K.z*.4);this.rot('hips',g('hp'),g('hw'),g('hr'));this.w.root={p:new V3,q:new Q};this.world('hips','root')
    this.rot('spine',g('sp'),g('sw'),g('sr'));this.world('spine','hips');this.rot('chest',g('cp')+K.z*1.1,g('cw')-K.x*.7,g('cr')-K.x*.6);this.world('chest','spine')
    this.rot('neck',g('np')*.4+K.z*.8-K.y*.6,g('nw')*.4,g('nr')*.4);this.world('neck','chest');this.rot('head',g('np')*.6+K.z*1.1-K.y*.8,g('nw')*.6-K.x*1.2,g('nr')*.6-K.x*.8);this.world('head','neck')
    this.lunge=0;for(let [s,i] of [['L',0],['R',1]]){let p=Math.max(0,Math.min(1,g('A'+s)));if(p<.001)continue;let C=this.w.chest,A=v1.copy(r['arm'+s]).sub(r.chest).applyQuaternion(C.q).add(C.p),len=2*this.arm*this.open*.985,dx=this.aim.x-A.x,dy=Math.min(this.aim.y-A.y,len*.72),flat=Math.sqrt(Math.max(len*len*.3,len*len-dx*dx-dy*dy));this.lunge=Math.max(this.lunge,clamp(this.aim.z-A.z-flat,0,.95)*p)}
    if(this.lunge>.001){b.hips.position.z+=this.lunge;for(let [n,p] of [['hips','root'],['spine','hips'],['chest','spine'],['neck','chest'],['head','neck']])this.world(n,p)}
    // hands ride with the body: targets live in stance space, then follow chest lean and drop
    let A0=this.action,c=this.w.neck.p,shift=v1.set(c.x,c.y-this.O.y,c.z).clone()
    for(let [s,x] of [['L',1],['R',-1]]){b['clav'+s].quaternion.identity();let reach=Math.max(0,g(s+'z')-.55);b['clav'+s].quaternion.setFromEuler(eu.set(0,-x*reach*.5,x*Math.max(0,g(s+'y')-.2)*.5));this.world('clav'+s,'chest')
      let flat=Math.min(1,Math.abs(g('hp'))/1.2),t=new V3(g(s+'x')*k,g(s+'y')*k,g(s+'z')*k);if(flat>.5)t.applyAxisAngle(v2.set(1,0,0),g('hp')*(flat-.5)*2);t.add(this.O).add(shift)
      let pull=clamp(g('A'+s),-.25,1);if(Math.abs(pull)>.001){v2.copy(this.aim);if(this.action==='special')v2.x+=x*.17;if(pull>0)v2.y=Math.min(v2.y,this.w['clav'+s].p.y+2*this.arm*this.open*.72);t.lerp(v2,pull)
        // straight punches travel on the line from where the glove was to the target, whatever the body is doing
        let H=CLIPS[this.action]?.hits,line=/^(jab|cross|counter)$/.test(this.action||'')&&H[0].hand===s&&pull>0&&this.at>=Math.min(CLIPS[this.action].keys[1][0],H[0].t-.08)&&this.at<H[0].t+.05;if(!line)this.from=this.from?.s===s?null:this.from
        else{if(!this.from||this.from.n!==this.shot)this.from={s,n:this.shot,p:this.w['glove'+s].p.clone(),t:this.at};let S=this.w['clav'+s].p,A=v3.copy(r['arm'+s]).sub(r['clav'+s]).applyQuaternion(this.w['clav'+s].q).add(S),len=2*this.arm*(REACH+(this.open-REACH)*pull),d=v4.copy(t).sub(A);if(d.length()>len)t.copy(A).addScaledVector(d.normalize(),len);let F=this.from.p,f=clamp((t.z-F.z)/Math.max(.05,v2.z-F.z),0,1);let q=clamp((this.at-this.from.t)/.02,0,1)*clamp((H[0].t+.05-this.at)/.05,0,1);t.x+=(F.x+(v2.x-F.x)*f-t.x)*q;t.y+=(F.y+(v2.y-F.y)*f-t.y)*q}}this.drive[x>0?0:1]=Math.max(0,pull)
      let lift=g(s+'t'),pole=v2.set(x*(.85+.3*lift),-1+lift*1.05,-.35-.2*lift).clone();let G=this.limb('clav'+s,'arm'+s,'fore'+s,'glove'+s,this.arm,t,pole,REACH+(this.open-REACH)*Math.max(0,pull,A0?0:(this.live.h[x>0?0:1].far||0)*this.live.h[x>0?0:1].w)),D=Math.max(0,pull),reachOut=Math.max(D,clamp((t.z-.7)/.3,0,1)*.8)
      if(reachOut>.01){let r0=v1.copy(r['glove'+s]).sub(r['fore'+s]).normalize().applyQuaternion(G.q),f=v2.set(0,0,1).lerp(r0,1-reachOut).normalize();q3.setFromUnitVectors(r0,f).multiply(G.q);b['glove'+s].quaternion.copy(q1.copy(this.w['fore'+s].q).invert()).multiply(q3);G.q.copy(q3)} // knuckles face the target
      b['glove'+s].scale.setScalar(1+.2*D)}
    for(let [s,x,n] of [['L',1,'a'],['R',-1,'b']]){let t=new V3(g(n+'x')*kf,r['foot'+s].y+Math.max(0,g(n+'y'))*kf+Math.max(0,Math.sin(g(n+'p')))*.09,g(n+'z')*kf+this.lunge*(n==='a'?1:.72)),w=g(n+'w'),st=this.step[s];if(st.x!==null&&dt>0){let v=Math.hypot(t.x-st.x,t.z-st.z)/dt;st.y=Math.max(damp(st.y,0,22,dt),clamp((v-.35)*.05,0,.075))}st.x=t.x;st.z=t.z;t.y+=st.y;this.limb('hips','thigh'+s,'shin'+s,'foot'+s,this.leg,t,v2.set(Math.sin(w)+x*.25,.0,1).clone(),1.6)
      q2.setFromEuler(eu.set(g(n+'p'),w,0,'YXZ'));b['foot'+s].quaternion.copy(q1.copy(this.w['shin'+s].q).invert()).multiply(q2)}
    let e=g('eye'),jy=g('joy')>.5,hu=g('hurt')>.5,bl=this.blink<0?.08:1;for(let s of 'LR'){let ey=jy||hu?0:Math.max(.06,Math.min(e,bl));b['eye'+s].scale.set(ey?1:1e-4,ey||1e-4,ey?1:1e-4);b['happy'+s].scale.setScalar(jy?1:1e-4);b['hurt'+s].scale.setScalar(hu&&!jy?1:1e-4)}
    let op=g('open');b.mouthOpen.scale.set(op>.12?.7+.3*op:1e-4,op>.12?.35+.65*op:1e-4,op>.12?1:1e-4);b.mouthShut.scale.setScalar(op>.12?1e-4:1)
    this.secondary(dt)
  }
  secondary(dt){ // damped pendulums: wool tuft, ears, capelet, tail and headband lag behind the body
    let h=Math.min(dt,.05),n=Math.max(1,Math.ceil(h/.009)),s=h/n
    for(let [name,j] of Object.entries(this.j)){let P=this.w[j.p];if(!P)continue;let r=this.rest,p=v1.copy(r[name]).sub(r[j.p]).applyQuaternion(P.q).add(P.p).clone();j.last??=p.clone();let vel=v2.copy(p).sub(j.last).divideScalar(Math.max(h,1e-4)),acc=v3.copy(vel).sub(j.lv);j.lv.copy(vel);j.last.copy(p)
      acc.applyQuaternion(q1.copy(P.q).invert());let down=/cape|tail\d/.test(name)?-1:1;j.v.x+=clamp(-acc.z*down*j.g*2.2,-9,9);j.v.z+=clamp(acc.x*down*j.g*2.2,-9,9);j.v.x+=clamp(acc.y*j.g*1.2,-6,6)
      for(let i=0;i<n;i++){j.v.addScaledVector(j.a,-j.k*s).multiplyScalar(Math.exp(-j.d*s));j.a.addScaledVector(j.v,s)}
      let lim=name.startsWith('cape')?.5:.6;j.a.x=clamp(j.a.x,name.startsWith('cape')?-.08:-lim,lim);j.a.z=clamp(j.a.z,-lim,lim);let extra=0;if(name==='cape1')extra=clamp(-(eu.setFromQuaternion(this.w.chest.q,'YXZ').x)*.8,-.5,.1);if(name==='tail1')extra=.0
      this.b[name].quaternion.setFromEuler(eu.set(j.a.x-extra,name.startsWith('tail')?Math.sin(this.bt*2+(name.charCodeAt(4)||0))*.12:0,j.a.z,'YXZ'));this.world(name,j.p)}
  }
}
