// Rules of a bout: contact-time damage, guard/dodge checks, combo, counter, stamina, knockdowns, three rounds. No rendering here.
import {CLIPS} from './motion.js';import {launch} from './staging.js';import {Rival,ATTACKS} from './ai.js'
// Which slip beats a punch: away from the glove that throws it. Ducking goes under everything except an uppercut and the double punch; the double punch comes down the middle, so either side works.
export const handOf=a=>CLIPS[a].hits.at(-1).hand,slips=a=>a==='special'?['left','right']:[handOf(a)==='L'?'left':'right',...(a==='uppercut'?[]:['duck'])]
const COST={jab:.16,cross:.21,hookL:.24,hookR:.26,uppercut:.42,special:.75} // guard strength used by blocking each punch
const DMG={jab:1.3,cross:1.9,hookL:2.2,hookR:2.3,uppercut:2.8,counter:5.5,special:17}
export class Match{
  constructor(me,bot,on,rand=Math.random){Object.assign(this,{me,bot,on,rand});this.ai=new Rival(rand);this.reset()}
  reset(){this.ai.forget();this.round=1;this.p={hp:100,st:100,meter:0,downs:0};this.e={hp:100,st:100,meter:0,downs:0};this.stats={thrown:0,landed:0,blocked:0,dodged:0,perfect:0,counters:0,best:0,taken:0,L:0,R:0};this.startRound()}
  startRound(){this.t=-3;this.phase='count';this.chain=0;this.chainEnd=0;this.window=0;this.stun=0;this.queue=null;this.dodgeAt=-9;this.tapEnd=this.tapReady=0;this.dodge=null;this.guard=false;this.guardE=1;this.guardAt=this.guardOff=-9;this.broken=this.recoil=0;this.fresh=false;this.botGuard=0;this.ai.reset();this.down=null;this.clock=0;this.punch=null;this.p.st=this.e.st=100
    for(let a of [this.me,this.bot]){a.stop();a.setBase('idle');a.guardTo=a.leanTo=a.duckTo=0;a.tired=0}this.lastTick=4}
  get live(){return this.phase==='fight'}
  setGuard(v){if(v&&!this.guard){this.ai.saw('guard');this.fresh=this.clock-this.guardOff>.35;this.guardAt=this.clock}if(!v&&this.guard)this.guardOff=this.clock;this.guard=v}
  get swinging(){let H=CLIPS[this.me.action]?.hits;return !!H&&this.me.at<H.at(-1).t+.1}
  get guarding(){return this.guard&&!this.dodge&&!this.swinging&&this.clock>=this.broken} // hands that are punching or slipping cannot also protect
  get opening(){return this.clock<this.stun||this.clock<this.window}
  setDodge(k,amt=1){if(!this.live)return;if(k&&k!==this.dodge){this.dodgeAt=this.clock;this.ai.saw('dodge',k);this.p.st=Math.max(0,this.p.st-9)}this.dodge=k;this.me.leanTo=k==='left'?amt:k==='right'?-amt:0;this.me.duckTo=k==='duck'?1:0}
  tapDodge(k){if(!this.live||this.clock<this.tapReady)return false;this.tapReady=this.clock+.72;this.setDodge(k);this.tapEnd=this.clock+(this.p.st<12?.24:.5);return true} // buttons and camera share this: half a second of safety, then a short recovery
  strike(hand,kind='straight'){
    if(this.down==='p'){this.rise=(this.rise||0)+1;this.on('mash',{n:this.rise,need:this.need});return}
    if(!this.live||this.me.action==='hitHeavy'||this.queue?.kind==='special'||this.me.action==='special'&&!this.me.canChain)return
    this.queue={hand,kind,t:this.clock};this.tryPunch()}
  special(){if(this.p.meter>=1&&this.live){this.queue={hand:'R',kind:'special',t:this.clock+.25};this.tryPunch()}}
  tryPunch(){let q=this.queue;if(!q)return;if(this.clock-q.t>(this.tracked?.28:.42)){this.queue=null;return}if(!this.me.canChain||this.clock<this.recoil)return;this.queue=null
    let n=this.clock<this.chainEnd?this.chain:0,a=q.kind==='special'?'special':q.kind==='hook'?'hook'+q.hand:q.kind==='uppercut'?'uppercut':q.hand==='L'?(n>=2?'hookL':'jab'):(n>=3?(n%2?'uppercut':'hookR'):'cross')
    if(q.hand==='R'&&q.kind!=='special'&&this.window>this.clock)a='counter';if(a==='special')this.p.meter=0
    let slow=this.p.st<12;this.me.play(a,{speed:slow?.78:a==='counter'?1.35:1.06,from:this.tracked?a==='special'?.36:launch(a):0});this.p.st=Math.max(0,this.p.st-(a==='special'?0:8));this.stats.thrown++;this.punch={a,hand:q.hand,slow};this.ai.saw('punch',q.hand);this.on('swing',{who:'p',a})
    if(!this.bot.winding&&this.clock>=this.window){let r=this.ai.react({kind:a},this.ctx());if(r)this.botReact(r)}}
  botReact(r){this.ai.reply(this.ctx());if(r==='guard'){this.botGuard=this.clock+.5}else{this.bot.play(r);this.botDodge=[this.clock+.04,this.clock+.42]}}
  ctx(){return {round:this.round,hp:this.e.hp,meter:this.e.meter,tired:this.e.st<25,turtle:this.guarding?this.clock-this.guardAt:0,weak:this.guardE<.4||this.p.st<25,open:this.clock<this.broken,busy:this.bot.busy,stunned:this.clock<this.stun}}
  contactPlayer(h){ // our glove reaches Rokko
    let {a,slow}=this.punch||{a:'jab'},last=h===CLIPS[this.me.action]?.hits.at(-1);if(!last)return
    if(this.botDodge&&this.clock>=this.botDodge[0]&&this.clock<=this.botDodge[1]&&a!=='special'){this.chain=0;this.on('miss',{who:'p'});return}
    if(this.clock<this.botGuard&&a!=='special'){this.stats.blocked++;this.e.hp=Math.max(1,this.e.hp-.4);this.chain=0;this.recoil=this.clock+this.ai.L.recoil;this.on('block',{who:'e',hand:h.hand});this.bot.hit(0,0,-.5);return}
    let early=this.bot.winding,trade=early&&!this.opening&&this.rand()<this.ai.L.brave,opening=early&&!trade,counter=a==='counter'||opening,mercy=this.ai.L.mercy,d=this.ai.L.tough*(trade?.55:this.opening||a==='special'?1.25:this.ai.L.plain)*DMG[a]*(slow?.55:1)*(opening?1.35:1);this.chain=this.clock<this.chainEnd?this.chain+1:1;this.chainEnd=this.clock+1.25;d*=(1+Math.min(.5,(this.chain-1)*.06))*(1+mercy*(Math.max(1,Math.min(1.6,1+(this.e.hp-this.p.hp-15)/90))-1))
    if(counter){this.stats.counters++;this.window=0}this.stats.landed++;this.stats[h.hand]++;this.stats.best=Math.max(this.stats.best,this.chain);this.e.hp=Math.max(0,this.e.hp-d);this.p.meter=Math.min(1,this.p.meter+(a==='special'?0:.05+(counter?.12:0)))
    let heavy=!trade&&(h.power>=2||counter),side=h.hand==='L'?-1:1;this.bot.hit(side*(h.kind==='hook'?1.6:.4)*(heavy?1.4:1),h.kind==='uppercut'?1.8:0,-(heavy?2.6:1.3))
    if(this.e.hp<=0)this.knock('e');else if(heavy){this.bot.play('hitHeavy');this.ai.queue=[];this.stun=this.clock+.5}else if(!this.bot.winding&&!CLIPS[this.bot.action]?.hits)this.bot.play('hitLight')
    if(!trade&&this.e.hp>0&&this.chain>=this.ai.L.patience&&this.clock>=this.window){this.botGuard=this.clock+.75;this.chain=0;this.ai.reply(this.ctx(),1)} // it does not stand still for a long string of punches
    this.on('hit',{who:'e',a,power:h.power*(counter?1.3:1),hand:h.hand,counter,chain:this.chain,dmg:d})}
  contactBot(h){
    let a=this.bot.action,atk=ATTACKS[a];if(!atk||h!==CLIPS[a].hits.at(-1))return;let since=this.clock-this.dodgeAt,L=this.ai.L,wrong=false
    if(this.dodge&&since>.02){this.ai.answered(this.dodge)
      if(slips(a).includes(this.dodge)){this.stats.dodged++;let perfect=since<.34;if(perfect)this.stats.perfect++;this.window=this.clock+(perfect?1.3:.8);this.p.meter=Math.min(1,this.p.meter+(perfect?.2:.1));this.stun=this.clock+(perfect?.55:.2);this.on('dodge',{perfect});return}
      wrong=true} // slipped into the punch
    if(this.guarding){this.ai.answered('guard');this.stats.blocked++;let exact=this.fresh&&this.clock-this.guardAt<.32
      if(exact){this.stats.perfect++;this.window=this.clock+.8;this.stun=this.clock+.4;this.p.meter=Math.min(1,this.p.meter+.12);this.on('block',{who:'p',hand:h.hand,exact});return}
      this.guardE-=COST[a]*L.press
      if(this.guardE<=0){this.guardE=0;this.broken=this.clock+1.5;this.queue=null;this.p.hp=Math.max(1,this.p.hp-atk.dmg*.5*L.dmg);this.chain=0;this.me.play('hitHeavy');this.me.hit(0,0,-2);this.ai.next=Math.min(this.ai.next,.35);this.on('break',{hand:h.hand});return}
      this.p.hp=Math.max(1,this.p.hp-atk.dmg*(a==='uppercut'||a==='special'?.35:.16));this.p.meter=Math.min(1,this.p.meter+.03);this.me.hit(0,0,-.7);this.on('block',{who:'p',hand:h.hand});return}
    let caught=this.swinging&&L.brave>.5
    // damage eases off when the player is far behind, so beginners and children can finish a bout
    this.ai.answered('hit');let d=this.ai.L.dmg*atk.dmg*[.45,.82,1.15][this.round-1]*(wrong?L.wrong:1)*(caught?1.3:1)*(1+L.mercy*(Math.max(.38,Math.min(1.1,1-(this.e.hp-this.p.hp+(this.p.downs-this.e.downs)*35)/110))-1));this.p.hp=Math.max(0,this.p.hp-d);this.stats.taken++;this.chain=0;this.e.meter=Math.min(1,this.e.meter+.12);if(a==='special')this.e.meter=0;let heavy=atk.dmg>=11;this.me.hit((h.hand==='L'?-1:1)*(h.kind==='hook'?1.4:.4),h.kind==='uppercut'?1.6:0,-(heavy?2.3:1.2))
    if(this.p.hp<=0)this.knock('p');else if(!this.me.busy||heavy||caught)this.me.play(heavy?'hitHeavy':'hitLight');this.queue=null;this.on('hit',{who:'p',a,power:h.power,hand:h.hand,dmg:d,wrong,caught})}
  knock(w){let f=w==='p'?this.p:this.e,A=w==='p'?this.me:this.bot;f.downs++;let final=f.downs>=(w==='p'?2:3)||(w==='e'&&this.round===3&&f.downs>=2);this.down=w;this.phase=final?'ko':'down';this.downAt=this.clock;this.rise=0;this.need=12;this.setDodgeOff();this.guard=false;this.broken=0;this.guardE=1;A.guardTo=0;A.play(final?'ko':'knockdown');(w==='p'?this.bot:this.me).guardTo=0;this.upAt=4.2+this.rand()*3.2;this.on(final?'ko':'down',{who:w})}
  setDodgeOff(){this.dodge=null;this.me.leanTo=this.me.duckTo=0}
  stand(){let w=this.down,f=w==='p'?this.p:this.e;f.hp=w==='p'?40:[55,42,35][f.downs-1]||35;f.st=100;(w==='p'?this.me:this.bot).play('getup');this.down=null;this.phase='fight';this.stun=this.clock+1.4;this.ai.next=1.9;this.ai.queue=[];this.on('stand',{who:w})}
  update(dt){
    this.clock+=dt;let c=this.clock
    if(this.phase==='count'){let b=Math.ceil(-this.t);this.t+=dt;if(b!==this.lastTick&&b>0){this.lastTick=b;this.on('count',{n:b})}if(this.t>=0){this.phase='fight';this.on('fight',{})}}
    else if(this.phase==='fight'){this.t+=dt;if(this.tapEnd&&c>this.tapEnd){this.tapEnd=0;this.setDodge(null)}
      this.p.st=Math.min(100,this.p.st+dt*(this.me.busy?9:24));this.e.st=Math.min(100,this.e.st+dt*17);this.tryPunch();this.me.guardTo=this.guarding?1:0
      this.guardE=this.guarding?(c-this.guardAt>2?Math.max(.05,this.guardE-dt*.05*this.ai.L.press):this.guardE):c<this.broken?0:Math.min(1,Math.max(this.guardE,.35)+dt*(this.guard?.1:.28));this.me.tired=this.p.st<20?1:0
      let x=this.ctx(),i=this.ai.update(dt,x),lag=this.tracked?.1:0;if(i?.attack&&this.bot.canChain){i.tele+=lag;this.bot.play(i.attack,{wind:i.tele});this.e.st-=9;if(i.attack==='special')this.e.meter=0;this.on('tele',{a:i.attack,t:i.tele})}else if(i?.guard)this.botGuard=c+i.guard;else if(i?.feint){this.bot.play(i.feint,{wind:.34});this.feintEnd=c+.26;this.on('tele',{a:i.feint,t:.26})}
      if(this.feintEnd&&c>this.feintEnd){this.feintEnd=0;if(this.bot.winding)this.bot.stop()}
      this.bot.guardTo=c<this.botGuard?1:0;this.bot.tired=this.e.st<25?1:0
      if(this.t>=60){this.phase='over';this.setDodgeOff();this.on('round',{})}}
    else if(this.phase==='down'){let e=c-this.downAt,n=Math.floor(e/.95);if(n!==this.cnt&&n>0&&n<=10){this.cnt=n;this.on('ten',{n,who:this.down})}
      if(this.down==='p'){if(this.rise>=this.need&&e>1.1)this.stand();else if(e>9.6){this.phase='ko';this.on('ko',{who:'p',count:1})}}else if(e>this.upAt)this.stand()}
  }
  step(dt){this.me.update(dt,h=>this.live&&this.contactPlayer(h));this.bot.update(dt,h=>this.live&&this.contactBot(h));this.update(dt)}
}
