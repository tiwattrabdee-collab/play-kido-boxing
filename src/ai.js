// The rival's brain. It chooses from weighted intentions using fatigue, health and round, and it studies the player:
// which hand follows which, how often they guard or dodge, and to which side. Always partly random, never a fixed timer.
export const ATTACKS={jab:{dmg:6,tele:.5},cross:{dmg:9,tele:.58},hookL:{dmg:10,tele:.62},hookR:{dmg:11,tele:.66},uppercut:{dmg:13,tele:.74},special:{dmg:20,tele:1.0}}
// pace: wait between attacks · tele: warning time · react: how often it reads a punch · dmg: strength · combo: combinations · learn: how much it uses what it has learned
export const LEVELS={easy:{n:'ง่าย',pace:1.5,tele:1.3,react:.4,dmg:.65,combo:.35,learn:.25},normal:{n:'ปานกลาง',pace:1.06,tele:1.04,react:1,dmg:.9,combo:1,learn:1},hard:{n:'ยาก',pace:.62,tele:.8,react:1.6,dmg:1.3,combo:1.8,learn:1.8}}
export class Rival{
  constructor(rand=Math.random,level='normal'){this.r=rand;this.level=level;this.forget();this.reset()}
  get L(){return LEVELS[this.level]||LEVELS.normal}
  forget(){this.habit={guard:0,left:0,right:0,duck:0,hit:0};this.after={L:{L:1,R:1},R:{L:1,R:1}};this.hand=null;this.sure=.5} // a new bout starts from nothing; between rounds it remembers
  reset(){this.next=1.4;this.queue=[];this.mem={punch:0,guard:0,dodge:0,L:0,R:0};this.last=''}
  saw(k,h){let m=this.mem;for(let q in m)m[q]*=.93;m[k]=(m[k]||0)+1
    if(k!=='punch'||!h)return;m[h]++;if(this.hand){let a=this.after[this.hand];this.sure=a[h]/(a.L+a.R);a.L*=.9;a.R*=.9;a[h]++}this.hand=h
    if(this.r()<.08*this.L.learn&&!this.queue.length)this.next=Math.min(this.next,.1+this.r()*.15)} // answers right after a punch, while the player's hand is out
  answered(k){let h=this.habit;for(let q in h)h[q]*=.86;h[k]=(h[k]||0)+1} // how the player dealt with an attack
  rate(...k){let h=this.habit,t=h.guard+h.left+h.right+h.duck+h.hit;return t<1.5?0:k.reduce((a,q)=>a+h[q],0)/t}
  note(){let g=this.rate('guard'),l=this.rate('left'),r=this.rate('right'),a=this.after,rep=Math.max(...['L','R'].map(h=>Math.max(a[h].L,a[h].R)/(a[h].L+a[h].R)));return g>.5?'คุณตั้งการ์ดบ่อย':l>.45?'คุณชอบหลบซ้าย':r>.45?'คุณชอบหลบขวา':rep>.8?'คุณออกหมัดเป็นลำดับเดิม':''}
  pick(w){let e=Object.entries(w).filter(([k,v])=>v>0).map(([k,v])=>[k,k===this.last?v*.35:v]),t=e.reduce((a,b)=>a+b[1],0)*this.r();for(let [k,v] of e)if((t-=v)<=0){this.last=k;return k}return e[0][0]}
  react(player,ctx){ // chance to read an incoming punch; decided once per punch at its start
    if(ctx.busy||ctx.stunned)return null;let m=this.mem,L=this.L,level=.16+.08*ctx.round+Math.min(.3,m.punch*.035)+(ctx.hp<35?.08:0)-(ctx.tired?.12:0)+(this.sure-.5)*.24*L.learn;if(player.kind==='special')level*=.5;if(this.r()>Math.min(.72,level*L.react))return null
    return this.r()<.55?'guard':(m.L>m.R*1.3?'dodgeL':m.R>m.L*1.3?'dodgeR':this.r()<.5?'dodgeL':'dodgeR')}
  update(dt,ctx){ // returns an intention or null
    if(ctx.busy||ctx.stunned){this.next=Math.max(this.next-dt*.5,.05+this.r()*.12);return null}
    this.next-=dt;if(this.next>0)return null
    let L=this.L,pace=L.pace*[1.25,1,.8][ctx.round-1]*(ctx.tired?1.35:1)*(ctx.hp<30?.82:1)
    if(this.queue.length){let q=this.queue.shift();this.next=this.queue.length?.05+this.r()*.12:.35+pace*(.4+this.r());return {attack:q.a,tele:q.t}}
    let m=this.mem,r=ctx.round,g=this.rate('guard')*L.learn,d=this.rate('left','right','duck')*L.learn
    let k=this.pick({jab:3,cross:2+(m.guard<1?1:0),hookL:1+r*.4+d*1.5,hookR:1+r*.4+d*1.5,uppercut:.4+r*.3+(m.guard>1.5?1.2:0)+g*3.5,combo:(r*.75+d*2)*L.combo,feint:(.35+r*.3+d*2.5+g)*Math.min(1.3,L.combo),guard:.8+(ctx.hp<40?1:0)+Math.min(1.5,m.punch*.2),wait:.7*L.pace,special:ctx.meter>=1?3:0})
    let speed=L.tele*[1.18,1,.86][r-1],late=this.r()<d*.45?1.45:1,T=a=>ATTACKS[a].tele*speed*late*(.9+this.r()*.25) // against someone who dodges early, some punches come late
    if(k==='wait'){this.next=.3+this.r()*.7;return null}
    if(k==='guard'){this.next=.5+this.r()*.5;return {guard:.6+this.r()*.7}}
    if(k==='feint'){this.next=.18+this.r()*.3;return {feint:this.r()<.5?'jab':'hookR'}}
    if(k==='combo'){let c=[['jab','cross'],['jab','jab','cross'],['jab','hookR'],['cross','hookL'],['jab','cross','hookL','uppercut']].slice(0,2+r)[this.r()*(2+r)|0];this.queue=c.slice(1).map(a=>({a,t:(.27+.06*(3-r))*L.tele}));this.next=.04;return {attack:c[0],tele:T(c[0])}}
    this.next=pace*(.05+this.r()**2.2*2.7);return {attack:k,tele:T(k)}}
}
