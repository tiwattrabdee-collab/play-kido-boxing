// Rokko's brain: picks from weighted intentions using fatigue, health, round and what the player has been doing. Never a fixed timer.
export const ATTACKS={jab:{dmg:6,tele:.5},cross:{dmg:9,tele:.58},hookL:{dmg:10,tele:.62},hookR:{dmg:11,tele:.66},uppercut:{dmg:13,tele:.74},special:{dmg:20,tele:1.0}}
export class Rival{
  constructor(rand=Math.random){this.r=rand;this.reset()}
  reset(){this.next=1.4;this.queue=[];this.guard=0;this.mem={punch:0,guard:0,dodge:0,L:0,R:0};this.last='';this.rage=0;this.feint=0}
  saw(k,h){let m=this.mem;for(let q in m)m[q]*=.93;m[k]=(m[k]||0)+1;if(h)m[h]++}
  pick(w){let e=Object.entries(w).filter(([k,v])=>v>0).map(([k,v])=>[k,k===this.last?v*.35:v]),t=e.reduce((a,b)=>a+b[1],0)*this.r();for(let [k,v] of e)if((t-=v)<=0){this.last=k;return k}return e[0][0]}
  react(player,ctx){ // chance to read an incoming punch; decided once per punch at its start
    if(ctx.busy||ctx.stunned)return null;let m=this.mem,level=.16+.08*ctx.round+Math.min(.3,m.punch*.035)+(ctx.hp<35?.08:0)-(ctx.tired?.12:0);if(player.kind==='special')level*=.5;if(this.r()>level)return null
    return this.r()<.55?'guard':(m.L>m.R*1.3?'dodgeL':m.R>m.L*1.3?'dodgeR':this.r()<.5?'dodgeL':'dodgeR')}
  update(dt,ctx){ // returns an intention or null
    if(ctx.busy||ctx.stunned){this.next=Math.max(this.next-dt*.5,.05+this.r()*.12);return null}
    this.next-=dt;if(this.next>0)return null
    let pace=[1.25,1,.8][ctx.round-1]*(ctx.tired?1.35:1)*(ctx.hp<30?.82:1)
    if(this.queue.length){let q=this.queue.shift();this.next=this.queue.length?.05+this.r()*.12:.35+pace*(.4+this.r());return {attack:q.a,tele:q.t}}
    let m=this.mem,r=ctx.round,k=this.pick({jab:3,cross:2+(m.guard<1?1:0),hookL:1+r*.4+(m.dodge>1.5?1.4:0),hookR:1+r*.4,uppercut:.4+r*.3+(m.guard>1.5?2.2:0),combo:r*.75,feint:.35+r*.3+(m.dodge>1.5?1.2:0),guard:.8+(ctx.hp<40?1:0)+Math.min(1.5,m.punch*.2),wait:.7,special:ctx.meter>=1?3:0})
    let speed=[1.18,1,.86][r-1],T=a=>ATTACKS[a].tele*speed*(.9+this.r()*.25)
    if(k==='wait'){this.next=.3+this.r()*.7;return null}
    if(k==='guard'){this.next=.5+this.r()*.5;return {guard:.6+this.r()*.7}}
    if(k==='feint'){this.next=.18+this.r()*.3;return {feint:this.r()<.5?'jab':'hookR'}}
    if(k==='combo'){let c=[['jab','cross'],['jab','jab','cross'],['jab','hookR'],['cross','hookL'],['jab','cross','hookL','uppercut']].slice(0,2+r)[this.r()*(2+r)|0];this.queue=c.slice(1).map(a=>({a,t:.27+.06*(3-r)}));this.next=.04;return {attack:c[0],tele:T(c[0])}}
    this.next=pace*(.05+this.r()**2.2*2.7);return {attack:k,tele:T(k)}}
}
