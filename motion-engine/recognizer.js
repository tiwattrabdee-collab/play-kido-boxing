// Game-agnostic body recognizer. Input: MediaPipe pose landmarks (image + world). Output: continuous body state and discrete strike events.
// Pure logic: no camera, DOM or rendering, so every sport can share it and it can be tested with recorded or synthetic landmarks.
import {OneEuro} from './filter.js'
const NOSE=0,SH=[11,12],EL=[13,14],WR=[15,16],HIP=[23,24],dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),cl=(x,a,b)=>x<a?a:x>b?b:x
export const DEFAULTS={visible:.45,handHold:.28,lostAfter:.65,calibrate:1.6,strikeReach:.72,strikeSpeed:1.7,strikeForward:.45,rearm:.45,minGap:.17,advanced:false,leanStart:.34,leanBack:.7,dodgeTime:.5,extend:.78,extendGain:.15,extendSpeed:1.25,lookahead:.06}
const s0=(s,i)=>{s.arms[i]={ok:false}}
class Arm{constructor(){this.f=Array.from({length:6},()=>new OneEuro(3.2,2.2));this.reset()}
  reset(){this.f?.forEach(f=>f.reset());this.t=null;this.state='ready';this.peak=0;this.fired=-9;this.reach=.5;this.v=0;this.seen=-9;this.up=false;this.hist=[];this.hang=-9;this.top=0;this.openAt=-99}}
export class Recognizer{
  constructor(opt={},emit=()=>{}){this.o={...DEFAULTS,...opt};this.emit=emit;this.arms=[new Arm,new Arm];this.fx=new OneEuro(2.2,1.6);this.fy=new OneEuro(2.2,1.6);this.fs=new OneEuro(.8,.2);this.fw=new OneEuro(1.6,1.2);this.reset()}
  reset(){this.cal=null;this.home=null;this.lean=this.was=null;this.twin=this.pairAt=-9;this.pair=0;this.hold=0;this.last=-9;this.guard=0;this.state={tracked:false,lean:0,duck:0,guard:false,missing:['body'],calibration:0,hands:[null,null],extend:[0,0],arms:[{ok:false},{ok:false}],yaw:0};this.arms.forEach(a=>a.reset());this.fx.reset();this.fy.reset();this.fs.reset()}
  get tracked(){return this.state.tracked}
  push(img,world,t){ // t in seconds, monotonic
    let s=this.state,o=this.o,ok=i=>img?.[i]&&(img[i].visibility??1)>o.visible&&img[i].x>-.02&&img[i].x<1.02&&img[i].y>-.02&&img[i].y<1.02
    if(!img||!world||!ok(11)||!ok(12)){s.missing=['body'];s.tracked=t-this.last<o.lostAfter;if(!s.tracked)this.hold=0;return s}
    this.last=t;s.tracked=true;s.missing=[];if(!ok(NOSE))s.missing.push('face');if(!ok(15))s.missing.push('left');if(!ok(16))s.missing.push('right')
    let width=this.fs.next(Math.max(.05,Math.hypot(img[11].x-img[12].x,(img[11].y-img[12].y)*.75)),t),mx=(img[11].x+img[12].x)/2,my=(img[11].y+img[12].y)/2,cx=ok(NOSE)?mx*.55+img[NOSE].x*.45:mx,x=this.fx.next(cx,t),y=this.fy.next(my,t)
    let arms=[0,1].map(i=>this.arm(i,img,world,t,ok))
    let up=arms.every(a=>a.up)
    // Both fists thrown together: each arm opened within a moment of the other and the hands stay side by side instead of spreading apart.
    if(this.cal&&t-this.twin>.8&&ok(15)&&ok(16)){const A=this.arms.map(a=>{const b=a.hist.reduce((m,h)=>h.reach<m.reach?h:m,a.hist[0]||a);return a.t!==null&&a.reach>.78&&a.upv>-.42&&a.upv<.9&&a.reach-b.reach>.15&&(img[WR[this.arms.indexOf(a)]].visibility??1)>.6}),gap=Math.hypot(img[15].x-img[16].x,(img[15].y-img[16].y)*.75)/width,sides=this.arms.map((a,i)=>(i?-1:1)*a.side)
      if(A[0]&&A[1]&&Math.abs(this.arms[0].openAt-this.arms[1].openAt)<.13&&gap>.3&&gap<2.3&&Math.max(...sides)<.62&&Math.min(...sides)>-.35){if(++this.pair>1||this.pairAt<t-.06){this.twin=t;this.pair=0;this.emit({type:'double',t})}else this.pairAt=t}else this.pair=0}
    s.yaw=this.fw.next(Math.atan2(world[11].z-world[12].z,Math.max(.05,world[11].x-world[12].x)),t)
    this.guard=up?Math.min(1,this.guard+.5):Math.max(0,this.guard-.34);s.guard=s.guard?this.guard>.2:this.guard>.45
    if(!this.cal){ // adaptive calibration: hold a guard, learn centre, height, width and arm length
      if(up&&!s.missing.length){this.hold||=t;let c=this.acc??={x:0,y:0,w:0,n:0};c.x+=x;c.y+=y;c.w+=width;c.n++;s.calibration=cl((t-this.hold)/o.calibrate,0,1);if(s.calibration>=1&&c.n>5){this.cal={x:c.x/c.n,y:c.y/c.n,w:c.w/c.n};this.home={x:this.cal.x,y:this.cal.y};this.acc=null;this.emit({type:'calibrated',t})}}
      else{this.hold=0;this.acc=null;s.calibration=0}
      return s}
    s.extend=arms.map(a=>a.t===null||a.state==='wait'?0:cl((a.fwd-Math.max(a.low,.4))*2.2,0,1)) // lets the avatar's glove move before the strike is confirmed
    let c=this.cal,look=o.lookahead,lx=(x+this.fx.dx*look-c.x)/c.w,ly=(y+this.fy.dx*look-c.y)/c.w
    s.lean=cl((Math.abs(lx)<.1?0:lx-Math.sign(lx)*.1)/.42,-1,1);s.duck=cl((ly-.16)/.4,0,1)
    // A dodge is one quick move, as with the touch buttons: it lasts dodgeTime, then the body must come back (or cross over) before the next one.
    let dt=Math.min(.1,t-(this.tick??t)),L=this.lean,near=this.was&&t-this.was.t<1.6?this.was.side:null,need=q=>near&&near!==q?o.leanBack:o.leanStart,side=s.lean>need('left')?'left':s.lean<-need('right')?'right':s.duck>.5?'duck':null;this.tick=t
    if(this.arms.some(a=>t-a.fired<.3)&&!L)side=null // the body turns with a punch; that is not a dodge
    if(!side&&Math.abs(s.lean)<o.leanStart*.6&&s.duck<.35)this.lean=L=null
    if(side&&(!L||L.side!==side)){this.lean=this.was=L={side,t};this.emit({type:'dodge',side,t})}
    s.dodge=L&&t-L.t<o.dodgeTime?L.side:null
    // The centre follows the player, faster while a lean is held, so standing off-centre can never count as dodging for ever.
    let k=1-Math.exp(-dt/(L?2:6)),h=this.home;if(!L||t-L.t>1.5){c.x+=(x-c.x)*k;c.y+=(y-c.y)*k}
    if(L&&Math.abs(x-h.x)<c.w*.2&&Math.abs(y-h.y)<c.w*.2){c.x=h.x;c.y=h.y}
    if(!L){h.x+=(c.x-h.x)*k;h.y+=(c.y-h.y)*k;if(up)c.w+=(width-c.w)*k}
    return s
  }
  arm(i,img,W,t,ok){
    let a=this.arms[i],o=this.o,sh=W[SH[i]],el=W[EL[i]],wr=W[WR[i]],vis=ok(WR[i])
    if(!vis){s0(this.state,i);if(t-a.seen>o.handHold){a.up=false;a.t=null}this.state.hands[i]=null;return a} // a hand crossing the face keeps its last state briefly
    a.seen=t;let p=[wr.x-sh.x,wr.y-sh.y,wr.z-sh.z].map((v,q)=>a.f[q].next(v,t)),e=[el.x-sh.x,el.y-sh.y,el.z-sh.z].map((v,q)=>a.f[q+3].next(v,t))
    let bone=Math.max(.12,Math.hypot(...e)+Math.hypot(p[0]-e[0],p[1]-e[1],p[2]-e[2])),reach=Math.hypot(...p)/bone,fwd=-p[2]/bone,upv=-p[1]/bone,side=p[0]/bone
    a.len=Math.max(bone,(a.len||bone)*.999);{let n=a.len,v=a.f,sp=Math.hypot(v[0].dx,v[1].dx,v[2].dx),L=o.lookahead*cl((sp-.35)/.6,0,1);this.state.arms[i]={ok:true,x:cl((p[0]+v[0].dx*L)/n,-1.05,1.05),y:cl(-(p[1]+v[1].dx*L)/n,-1.05,1.05),z:cl(-(p[2]+v[2].dx*L)/n,-.2,1.05)}}
    let head=img[WR[i]].y-img[SH[i]].y,w=Math.abs(img[11].x-img[12].x)||.1
    this.state.hands[i]={x:img[WR[i]].x,y:img[WR[i]].y,reach}
    a.up=reach<.8&&head<w*.62&&upv>-.4&&fwd<.86&&img[WR[i]].y>(img[NOSE]?.y??0)-w*1.1
    if(a.t===null||t-a.t>.4){Object.assign(a,{t,reach,fwd,upv,side,v:0,state:reach<.75?'ready':'wait',kind:null,top:reach,peak:fwd,low:fwd});a.hist=[];return a}
    if(reach>.7&&a.reach<=.7)a.openAt=t;let dt=Math.max(.008,t-a.t),dr=(reach-a.reach)/dt,df=(fwd-a.fwd)/dt,du=(upv-a.upv)/dt,ds=(side-a.side)/dt
    a.v+=(dr-a.v)*.75;Object.assign(a,{t,reach,fwd,upv,side});a.hist.push({t,fwd,upv,side,reach});while(a.hist.length>2&&a.hist[0].t<t-.32)a.hist.shift() // always keep the frame before a camera stall
    if(upv<-.72)a.hang=t;let bent=a.hist.reduce((m,h)=>h.reach<m.reach?h:m,a.hist[0]),open=reach-bent.reach
    let start=a.hist.reduce((m,h)=>h.fwd<m.fwd?h:m,a.hist[0]),gain=fwd-start.fwd,rise=Math.abs(upv-start.upv),level=upv>-.42&&upv<.62,elbow=Math.acos(cl((e[0]*(e[0]-p[0])+e[1]*(e[1]-p[1])+e[2]*(e[2]-p[2]))/((Math.hypot(...e)*Math.hypot(e[0]-p[0],e[1]-p[1],e[2]-p[2]))||1),-1,1))*57.3
    if(a.state==='ready'&&t-a.fired>o.minGap&&this.cal){
      let predicted=fwd+Math.max(0,df)*o.lookahead
      // straight punch: moves toward the camera more than it rises, extends, and arrives near shoulder height
      let stalled=dt>.12&&gain>.26&&fwd>.5 // the fast part fell between two frames
      // The camera sees depth poorly: a fully stretched arm often shows little forward travel, so a fast opening from a bent arm counts too.
      let far=reach+Math.max(0,dr)*.04>o.extend&&reach>.68&&open>o.extendGain&&(dr>o.extendSpeed||dt>.12&&open>.24)&&bent.reach<.74&&bent.upv>-.5&&upv>-.42&&upv<.9&&t-a.hang>.45
      // Things that open an arm without being a punch: a hand coming down, a folded forearm crossing the body, both arms spreading, or a hand the camera hardly sees.
      if(far){const up=upv-bent.upv,out=(i?-1:1)*(side-bent.side),q=this.arms[1-i],qb=q.hist.reduce((m,h)=>h.reach<m.reach?h:m,q.hist[0]||q),j=1-i,qw=W[WR[j]],qs=W[SH[j]],ql=q.len||a.len,now={reach:Math.max(q.reach,dist(qw,qs)/ql),side:(qw.x-qs.x)/ql,upv:-(qw.y-qs.y)/ql} // this frame's view of the other hand
        const both=q.t!==null&&now.reach-qb.reach>.12&&(i?1:-1)*(now.side-qb.side)>.1&&now.upv>0&&out>.2
        if(both){this.spread=t}
        if(up<-.18||out<-.3&&up<.08&&reach<.84||t-(this.spread??-9)<.3||(img[WR[i]].visibility??1)<.6)far=false
        if(far&&t-q.fired<.2){a.state='wait';a.kind=null;a.top=reach;a.peak=fwd;return a}} // the hidden hand only seems to open while the other one punches; it must fold again first
      if(far||dr>-.5&&(df>o.strikeSpeed||stalled)&&gain>.13&&gain>rise*.9&&predicted>o.strikeReach*.86&&reach>.54&&level&&elbow>80)this.fire(a,i,'straight',t,df)
      else if(o.advanced){let base=a.hist[0],dx=side-base.side,inward=(i?1:-1)*dx,ry=upv-Math.min(...a.hist.map(h=>h.upv))
        if(inward>.42&&Math.abs(ds)>2.6&&rise<inward*.7&&elbow>55&&elbow<140&&e[1]<.13&&fwd>.3)this.fire(a,i,'hook',t,Math.abs(ds))
        else if(ry>.5&&du>3.4&&elbow<115&&fwd>.3&&t-(a.guardAt??-9)<.9)this.fire(a,i,'uppercut',t,du)}
    }
    if(a.up)a.guardAt=t
    if(a.state!=='ready'){a.peak=Math.max(a.peak,fwd);a.top=Math.max(a.top,reach)
      if(a.kind==='straight'||!a.kind){if(reach<.8&&(reach<a.top-.13||reach<.68)&&(reach<.68||fwd<a.peak-(a.peak-Math.min(a.low,.45))*o.rearm||reach<a.top-.2))a.state='ready'}else if(a.up&&t-a.fired>.3)a.state='ready'
      if(a.state==='ready')a.hist=[{t,fwd,upv,side,reach}]}
    else a.low=Math.min(a.low+.01,fwd)
    return a
  }
  fire(a,i,kind,t,speed){a.state='strike';a.kind=kind;a.peak=a.fwd;a.top=a.reach;a.fired=t;a.up=false;this.emit({type:'strike',hand:i?'R':'L',kind,t,speed})}
}
