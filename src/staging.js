// Connects bodies to targets: where punches aim, and how the avatar follows a tracked player. Pure logic, shared by game and tests.
import {Vector3} from '../three.js';import {CLIPS} from './motion.js'
export const GAP=2.1 // distance between the fighters, shared by both modes and the tests
const AIM={hookL:[.3,-.02],hookR:[-.3,-.02],uppercut:[0,-.2]},cl=(x,a,b)=>x<a?a:x>b?b:x
export function aim(A,B,toRival){
  const c=CLIPS[A.a.action];if(!c?.hits||A.a.at>c.hits.at(-1).t+.06)return
  const off=AIM[A.a.action]||[0,0],away=Math.abs(B.a.lean)>.25||B.a.duck>.25||/dodge|duck/.test(B.a.action||''),h=B.a.w.head,r=B.a.rest.head,p=new Vector3(0,r.y,0);if(!away&&h)p.lerp(h.p,.75)
  p.y+=toRival?.31:.24;p.z+=toRival?.56:.56;if(Math.abs(off[0])>.1)p.z-=.2
  B.c.group.localToWorld(p);A.c.group.worldToLocal(p);p.x+=off[0];p.y+=off[1];A.a.aim.lerp(p,.6)
}
// The tracked glove has already covered the wind-up, so a camera punch starts at the drive phase.
export const launch=n=>{const k=CLIPS[n].keys,T=CLIPS[n].hits.at(-1).t;let i=1;while(k[i+1][0]<T)i++;return Math.max(k[i][0],T-.08)}
// Recognizer state -> avatar controls. Hands are mapped from the player's own arm length to Kido's reach.
export function follow(a,s,active){
  a.guardTo=active&&s.guard?1:0
  for(const i of [0,1]){const m=s.arms?.[i],h=a.live.h[i],k=i?-1:1;h.on=!!(active&&m&&m.ok);if(!h.on)continue
    let x=k*.31+cl(m.x,-1,1)*.8,y=cl(-.1+.18+m.y*1.05,-.62,.95),z=cl(.06+m.z*1.12,.1,1.12);if(y>.02&&Math.abs(x)<.62)z=Math.max(z,.46);if(k*x<-.12)x=-k*.12;h.far=cl((Math.hypot(m.x,m.y,m.z)-.51)/.14,0,1);h.to[0]=x;h.to[1]=y;h.to[2]=z}
  a.live.yawTo=active?cl(s.yaw||0,-.7,.7):0
}
