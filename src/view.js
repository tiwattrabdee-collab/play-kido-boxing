// Fight camera: orbit presets, the player's own angle, and drag / pinch / wheel input. Angles in radians; +az is Kido's right shoulder.
// The recommended angle comes from tools/camera-search.mjs: it keeps both gloves clear of Kido's head and Rokko's face in sight.
export const VIEWS={auto:{n:'แนะนำ',az:-1.3,el:.25,d:4.8},left:{n:'ไหล่ซ้าย',az:-.95,el:.4,d:4.8},right:{n:'ไหล่ขวา',az:.95,el:.4,d:4.8},back:{n:'ด้านหลัง',az:0,el:.72,d:5.6},side:{n:'ข้างเวที',az:1.52,el:.3,d:4.8},eyes:{n:'สายตานักชก'},custom:{n:'ปรับเอง'}}
export const LIMIT={az:[-2,2],el:[.06,1.05],d:[3.4,7]},cl=(x,[a,b])=>x<a?a:x>b?b:x
export class View{
  constructor(store,wanted){this.store=store;let c;try{c=JSON.parse(store.getItem('km-cam'))}catch{}this.own=c&&['az','el','d'].every(k=>Number.isFinite(c[k]))?this.fit(c):null
    const v=wanted||store.getItem('km-view');this.name=VIEWS[v]&&(v!=='custom'||this.own)?v:'auto';this.onchange=()=>{}}
  fit(c){return {az:cl(c.az,LIMIT.az),el:cl(c.el,LIMIT.el),d:cl(c.d,LIMIT.d)}}
  get label(){return VIEWS[this.name].n}
  orbit(round=1){if(this.name==='custom')return this.own;const v=VIEWS[this.name==='eyes'?'auto':this.name];return {az:this.name==='auto'&&round===2?-v.az:v.az,el:v.el,d:v.d}} // round 2 is filmed from the other shoulder
  set(n){if(!VIEWS[n]||(n==='custom'&&!this.own))return;this.name=n;this.save()}
  nudge(az,el,zoom,round){const o=this.orbit(round);this.own=this.fit({az:o.az+az,el:o.el+el,d:o.d*zoom});this.name='custom';this.save()}
  save(){try{this.store.setItem('km-view',this.name);if(this.own)this.store.setItem('km-cam',JSON.stringify(this.own))}catch{}this.onchange()}
}
export function dragging(el,{active,slack,move}){ // one finger turns, two fingers zoom; a small dead zone ignores stray taps
  const p=new Map;let on=false,sx=0,sy=0
  el.addEventListener('pointerdown',e=>{if(!active())return;p.set(e.pointerId,[e.clientX,e.clientY]);if(p.size===1){on=false;sx=e.clientX;sy=e.clientY}else on=true;try{el.setPointerCapture(e.pointerId)}catch{}})
  el.addEventListener('pointermove',e=>{const q=p.get(e.pointerId);if(!q)return;if(!active()){p.clear();return}const x=e.clientX,y=e.clientY
    if(p.size===1){if(!on){if(Math.hypot(x-sx,y-sy)<slack())return;on=true;q[0]=x;q[1]=y;return}move(-(x-q[0])/innerWidth*3.4,(y-q[1])/innerHeight*1.5,1)}
    else{const o=[...p].find(([i])=>i!==e.pointerId)[1],a=Math.hypot(q[0]-o[0],q[1]-o[1]),b=Math.hypot(x-o[0],y-o[1]);if(a>8&&b>8)move(0,0,a/b)}
    q[0]=x;q[1]=y})
  for(const n of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,e=>p.delete(e.pointerId))
  el.addEventListener('wheel',e=>{if(!active())return;e.preventDefault();move(0,0,Math.exp(Math.max(-60,Math.min(60,e.deltaY))*.002))},{passive:false})
}
