// The rival's brain. It chooses from weighted intentions using fatigue, health and round, and it studies the player:
// which hand follows which, how often they guard or dodge, and to which side. Always partly random, never a fixed timer.
export const ATTACKS={jab:{dmg:6,tele:.5},cross:{dmg:9,tele:.58},hookL:{dmg:10,tele:.62},hookR:{dmg:11,tele:.66},uppercut:{dmg:13,tele:.74},special:{dmg:20,tele:1.0}}
// pace: wait between attacks · tele: warning time · react: how often it reads a punch · dmg: strength · combo: combinations · learn: how much it uses what it has learned
// brave: chance to keep punching when hit during its wind-up · tough: how much of your damage it takes · plain: worth of a punch thrown without an opening · patience: clean hits in a row before it covers up · punish: chance to answer a punch it stopped · press: how fast it wears down a guard
// recoil: pause after your punch is blocked · wrong: damage when you slip the wrong way · mercy: help for whoever is behind · cue: shows which way to slip
export const LEVELS={
  easy:{n:'ง่าย',d:'เพิ่งเริ่มเล่น',pace:1.25,tele:1.3,react:.45,dmg:0.6,combo:.35,learn:.25,brave:0.4,patience:7,punish:.25,press:.6,recoil:.12,wrong:.45,mercy:1,cue:1,tough:1,plain:1},
  normal:{n:'ปานกลาง',d:'ต้องหลบให้ถูกทาง',pace:1,tele:1.08,react:1.1,dmg:0.62,combo:1.1,learn:1,brave:0.75,patience:4,punish:0.45,press:1.3,recoil:.26,wrong:1,mercy:0.7,cue:1,tough:1,plain:0.62},
  hard:{n:'ยาก',d:'สวนไว มีหมัดหลอก',pace:0.6,tele:.9,react:1.7,dmg:1.05,combo:1.7,learn:1.7,brave:0.95,patience:3,punish:.8,press:1.25,recoil:.34,wrong:1.1,mercy:.15,cue:0,tough:0.88,plain:0.8},
  champ:{n:'แชมป์',d:'อ่านทางเก่ง ไม่ปรานี',pace:.4,tele:.78,react:2.1,dmg:1.6,combo:2.2,learn:2.2,brave:1,patience:3,punish:.95,press:1.5,recoil:.4,wrong:1.2,mercy:0,cue:0,tough:0.72,plain:0.8}}
export class Rival{
  constructor(rand=Math.random,level='normal'){this.r=rand;this.level=level;this.forget();this.reset()}
  get L(){return LEVELS[this.level]||LEVELS.normal}
  forget(){this.habit={guard:0,left:0,right:0,duck:0,hit:0};this.after={L:{L:1,R:1},R:{L:1,R:1}};this.hand=null;this.sure=.5} // a new bout starts from nothing; between rounds it remembers
  reset(){this.next=1.4;this.queue=[];this.mem={punch:0,guard:0,dodge:0,L:0,R:0};this.last=''}
  saw(k,h){let m=this.mem;for(let q in m)m[q]*=.93;m[k]=(m[k]||0)+1;if(k==='dodge'&&h)this.habit[h]+=.3
    if(k!=='punch'||!h)return;m[h]++;if(this.hand){let a=this.after[this.hand];this.sure=a[h]/(a.L+a.R);a.L*=.9;a.R*=.9;a[h]++}this.hand=h
    if(this.r()<.08*this.L.learn&&!this.queue.length)this.next=Math.min(this.next,.1+this.r()*.15)} // answers right after a punch, while the player's hand is out
  answered(k){let h=this.habit;for(let q in h)h[q]*=.86;h[k]=(h[k]||0)+1} // how the player dealt with an attack
  rate(...k){let h=this.habit,t=h.guard+h.left+h.right+h.duck+h.hit;return t<1.5?0:k.reduce((a,q)=>a+h[q],0)/t}
  note(){let g=this.rate('guard'),l=this.rate('left'),r=this.rate('right'),a=this.after,rep=Math.max(...['L','R'].map(h=>Math.max(a[h].L,a[h].R)/(a[h].L+a[h].R)));return g>.5?'คุณตั้งการ์ดบ่อย':l>.45?'คุณชอบหลบซ้าย':r>.45?'คุณชอบหลบขวา':rep>.8?'คุณออกหมัดเป็นลำดับเดิม':''}
  reply(ctx,sure){ // answers a punch it stopped, so careless punching has a price
    if(ctx.stunned||this.queue.length||!sure&&this.r()>this.L.punish)return;const a=this.lean(['jab','cross','hookL','hookR'])
    this.queue=[{a,t:ATTACKS[a].tele*this.L.tele*.82}];if(this.r()<.35*this.L.combo)this.queue.push({a:/L|jab/.test(a)?'cross':'hookL',t:.34*this.L.tele});this.next=.05}
  lean(list){ // prefers the hand that the player's usual slip does not beat
    const b=(this.rate('left')-this.rate('right'))*Math.min(1,this.L.learn*.7),w={};for(const a of list)w[a]=Math.max(.15,1+(/^(jab|hookL)$/.test(a)?-b:b)*1.6);return this.pick(w)}
  pick(w){let e=Object.entries(w).filter(([k,v])=>v>0).map(([k,v])=>[k,k===this.last?v*.35:v]),t=e.reduce((a,b)=>a+b[1],0)*this.r();for(let [k,v] of e)if((t-=v)<=0){this.last=k;return k}return e[0][0]}
  react(player,ctx){ // chance to read an incoming punch; decided once per punch at its start
    if(ctx.busy||ctx.stunned)return null;let m=this.mem,L=this.L,level=.16+.08*ctx.round+Math.min(.3,m.punch*.035)+(ctx.hp<35?.08:0)-(ctx.tired?.12:0)+(this.sure-.5)*.24*L.learn;if(player.kind==='special')level*=.5;if(this.r()>Math.min(.8,level*L.react))return null
    return this.r()<.55?'guard':(m.L>m.R*1.3?'dodgeL':m.R>m.L*1.3?'dodgeR':this.r()<.5?'dodgeL':'dodgeR')}
  update(dt,ctx){ // returns an intention or null
    if(ctx.busy||ctx.stunned){this.next=Math.max(this.next-dt*.5,.05+this.r()*.12);return null}
    this.next-=dt;if(this.next>0)return null
    let L=this.L,pace=L.pace*[1.25,1,.8][ctx.round-1]*(ctx.tired?1.35:1)*(ctx.hp<30?.82:1)*(ctx.weak?.75:1)*(ctx.open?.3:1)*(ctx.turtle>1.1?.6:1),turtle=ctx.turtle>1.1?Math.min(2.5,ctx.turtle):0 // steps in when the player is tired or only covers up
    if(this.queue.length){let q=this.queue.shift();this.next=this.queue.length?.05+this.r()*.12:.35+pace*(.4+this.r());return {attack:q.a,tele:q.t}}
    let m=this.mem,r=ctx.round,g=this.rate('guard')*L.learn,d=this.rate('left','right','duck')*L.learn,b=(this.rate('left')-this.rate('right'))*Math.min(1.2,L.learn)*1.3,l=Math.max(.12,1-b),h=Math.max(.12,1+b)
    let k=this.pick({jab:3*l,cross:(2+(m.guard<1?1:0))*h,hookL:(1+r*.4+d*1.5)*l,hookR:(1+r*.4+d*1.5)*h,uppercut:(.4+r*.3+(m.guard>1.5?1.2:0)+g*3.5+turtle*2+this.rate('duck')*4*L.learn)*Math.max(.6,h),combo:(r*.75+d*2+turtle*1.5)*L.combo,feint:(.35+r*.3+d*2.5+g)*Math.min(1.3,L.combo),guard:turtle?0:.8+(ctx.hp<40?1:0)+Math.min(1.5,m.punch*.2),wait:turtle?0:.7*L.pace,special:ctx.meter>=1?3:0})
    let speed=L.tele*[1.18,1,.86][r-1],late=this.r()<d*.45?1.45:1,T=a=>ATTACKS[a].tele*speed*late*(.9+this.r()*.25) // against someone who dodges early, some punches come late
    if(k==='wait'){this.next=.3+this.r()*.7;return null}
    if(k==='guard'){this.next=.5+this.r()*.5;return {guard:.6+this.r()*.7}}
    if(k==='feint'){const f=this.lean(['hookL','hookR']);this.queue=[{a:f==='hookL'?'cross':'hookL',t:.42*L.tele}];this.next=.1+this.r()*.15;return {feint:f}}
    if(k==='combo'){let c=[['jab','cross'],['jab','jab','cross'],['jab','hookR'],['cross','hookL'],['jab','cross','hookL','uppercut']].slice(0,2+r)[this.r()*(2+r)|0];this.queue=c.slice(1).map(a=>({a,t:(.27+.06*(3-r))*L.tele}));this.next=.04;return {attack:c[0],tele:T(c[0])}}
    this.next=pace*(.05+this.r()**2.2*2.7);return {attack:k,tele:T(k)}}
}
