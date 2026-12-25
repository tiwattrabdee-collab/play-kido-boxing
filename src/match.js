// Rules of a bout: contact-time damage, guard/dodge checks, combo, counter, stamina, knockdowns, three rounds. No rendering here.
import {CLIPS} from './motion.js';import {launch} from './staging.js';import {Rival,ATTACKS} from './ai.js'
const DMG={jab:1.3,cross:1.9,hookL:2.2,hookR:2.3,uppercut:2.8,counter:5.5,special:13}
export class Match{
  constructor(me,bot,on,rand=Math.random){Object.assign(this,{me,bot,on,rand});this.ai=new Rival(rand);this.reset()}
  reset(){this.ai.forget();this.round=1;this.p={hp:100,st:100,meter:0,downs:0};this.e={hp:100,st:100,meter:0,downs:0};this.stats={thrown:0,landed:0,blocked:0,dodged:0,perfect:0,counters:0,best:0,taken:0,L:0,R:0};this.startRound()}
  startRound(){this.t=-3;this.phase='count';this.chain=0;this.chainEnd=0;this.window=0;this.stun=0;this.queue=null;this.dodgeAt=-9;this.tapEnd=this.tapReady=0;this.dodge=null;this.guard=false;this.guardUntil=0;this.botGuard=0;this.ai.reset();this.down=null;this.clock=0;this.punch=null;this.p.st=this.e.st=100
    for(let a of [this.me,this.bot]){a.stop();a.setBase('idle');a.guardTo=a.leanTo=a.duckTo=0;a.tired=0}this.lastTick=4}
  get live(){return this.phase==='fight'}
  setGuard(v){if(v&&!this.guard)this.ai.saw('guard');this.guard=v}
  setDodge(k,amt=1){if(!this.live)return;if(k&&k!==this.dodge){this.dodgeAt=this.clock;this.ai.saw('dodge')}this.dodge=k;this.me.leanTo=k==='left'?amt:k==='right'?-amt:0;this.me.duckTo=k==='duck'?1:0}
  tapDodge(k){if(!this.live||this.clock<this.tapReady)return false;this.tapReady=this.clock+.72;this.setDodge(k);this.tapEnd=this.clock+.5;return true} // buttons and camera share this: half a second of safety, then a short recovery
  strike(hand,kind='straight'){
    if(this.down==='p'){this.rise=(this.rise||0)+1;this.on('mash',{n:this.rise,need:this.need});return}
    if(!this.live||this.me.action==='hitHeavy')return
    this.queue={hand,kind,t:this.clock};this.tryPunch()}
  special(){if(this.p.meter>=1&&this.live&&this.me.canChain){this.queue={hand:'R',kind:'special',t:this.clock};this.tryPunch()}}
  tryPunch(){let q=this.queue;if(!q)return;if(this.clock-q.t>(this.tracked?.28:.42)){this.queue=null;return}if(!this.me.canChain)return;this.queue=null
    let n=this.clock<this.chainEnd?this.chain:0,a=q.kind==='special'?'special':q.kind==='hook'?'hook'+q.hand:q.kind==='uppercut'?'uppercut':q.hand==='L'?(n>=2?'hookL':'jab'):(n>=3?(n%2?'uppercut':'hookR'):'cross')
    if(q.hand==='R'&&q.kind!=='special'&&this.window>this.clock)a='counter';if(a==='special')this.p.meter=0
    let slow=this.p.st<12;this.me.play(a,{speed:slow?.78:a==='counter'?1.35:1.06,from:this.tracked?launch(a):0});this.p.st=Math.max(0,this.p.st-(a==='special'?0:6.5));this.stats.thrown++;this.punch={a,hand:q.hand,slow};this.ai.saw('punch',q.hand);this.on('swing',{who:'p',a})
    if(!this.bot.winding){let r=this.ai.react({kind:a},this.ctx());if(r)this.botReact(r)}}
  botReact(r){if(r==='guard'){this.botGuard=this.clock+.5}else{this.bot.play(r);this.botDodge=[this.clock+.04,this.clock+.42]}}
  ctx(){return {round:this.round,hp:this.e.hp,meter:this.e.meter,tired:this.e.st<25,busy:this.bot.busy,stunned:this.clock<this.stun}}
  contactPlayer(h){ // our glove reaches Rokko
    let {a,slow}=this.punch||{a:'jab'},last=h.t===CLIPS[this.me.action]?.hits.at(-1).t;if(!last)return
    if(this.botDodge&&this.clock>=this.botDodge[0]&&this.clock<=this.botDodge[1]&&a!=='special'){this.chain=0;this.on('miss',{who:'p'});return}
    if(this.clock<this.botGuard&&a!=='special'){this.stats.blocked++;this.e.hp=Math.max(1,this.e.hp-.4);this.chain=0;this.on('block',{who:'e',hand:h.hand});this.bot.hit(0,0,-.5);return}
    let opening=this.bot.winding,counter=a==='counter'||opening,d=DMG[a]*(slow?.55:1)*(opening?1.35:1);this.chain=this.clock<this.chainEnd?this.chain+1:1;this.chainEnd=this.clock+1.25;d*=(1+Math.min(.5,(this.chain-1)*.06))*Math.max(1,Math.min(1.6,1+(this.e.hp-this.p.hp-15)/90))
    if(counter){this.stats.counters++;this.window=0}this.stats.landed++;this.stats[h.hand]++;this.stats.best=Math.max(this.stats.best,this.chain);this.e.hp=Math.max(0,this.e.hp-d);this.p.meter=Math.min(1,this.p.meter+(a==='special'?0:.05+(counter?.12:0)))
    let heavy=h.power>=2||counter,side=h.hand==='L'?-1:1;this.bot.hit(side*(h.kind==='hook'?1.6:.4)*(heavy?1.4:1),h.kind==='uppercut'?1.8:0,-(heavy?2.6:1.3))
    if(this.e.hp<=0)this.knock('e');else if(heavy){this.bot.play('hitHeavy');this.ai.queue=[];this.stun=this.clock+.5}else if(!this.bot.winding&&!CLIPS[this.bot.action]?.hits)this.bot.play('hitLight')
    this.on('hit',{who:'e',a,power:h.power*(counter?1.3:1),hand:h.hand,counter,chain:this.chain,dmg:d})}
  contactBot(h){
    let a=this.bot.action,atk=ATTACKS[a];if(!atk)return;let since=this.clock-this.dodgeAt
    if(this.dodge&&since>.02){this.ai.answered(this.dodge);this.stats.dodged++;let perfect=since<.34;if(perfect)this.stats.perfect++;this.window=this.clock+(perfect?1.3:.8);this.p.meter=Math.min(1,this.p.meter+(perfect?.2:.08));this.stun=this.clock+(perfect?.55:.2);this.on('dodge',{perfect});return}
    if(this.guard){this.ai.answered('guard');this.stats.blocked++;this.p.hp=Math.max(1,this.p.hp-atk.dmg*(a==='uppercut'||a==='special'?.35:.1));this.p.meter=Math.min(1,this.p.meter+.03);this.me.hit(0,0,-.7);this.on('block',{who:'p',hand:h.hand});return}
    // damage eases off when the player is far behind, so beginners and children can finish a bout
    this.ai.answered('hit');let d=this.ai.L.dmg*atk.dmg*[.45,.82,1.15][this.round-1]*Math.max(.38,Math.min(1.1,1-(this.e.hp-this.p.hp+(this.p.downs-this.e.downs)*35)/110));this.p.hp=Math.max(0,this.p.hp-d);this.stats.taken++;this.chain=0;this.e.meter=Math.min(1,this.e.meter+.12);if(a==='special')this.e.meter=0;let heavy=atk.dmg>=11;this.me.hit((h.hand==='L'?-1:1)*(h.kind==='hook'?1.4:.4),h.kind==='uppercut'?1.6:0,-(heavy?2.3:1.2))
    if(this.p.hp<=0)this.knock('p');else if(!this.me.busy||heavy)this.me.play(heavy?'hitHeavy':'hitLight');this.queue=null;this.on('hit',{who:'p',a,power:h.power,hand:h.hand,dmg:d})}
  knock(w){let f=w==='p'?this.p:this.e,A=w==='p'?this.me:this.bot;f.downs++;let final=f.downs>=(w==='p'?2:3)||(w==='e'&&this.round===3&&f.downs>=2);this.down=w;this.phase=final?'ko':'down';this.downAt=this.clock;this.rise=0;this.need=12;this.setDodgeOff();this.guard=false;A.guardTo=0;A.play(final?'ko':'knockdown');(w==='p'?this.bot:this.me).guardTo=0;this.upAt=4.2+this.rand()*3.2;this.on(final?'ko':'down',{who:w})}
  setDodgeOff(){this.dodge=null;this.me.leanTo=this.me.duckTo=0}
  stand(){let w=this.down,f=w==='p'?this.p:this.e;f.hp=w==='p'?40:[55,42,35][f.downs-1]||35;f.st=100;(w==='p'?this.me:this.bot).play('getup');this.down=null;this.phase='fight';this.stun=this.clock+1.4;this.ai.next=1.9;this.on('stand',{who:w})}
  update(dt){
    this.clock+=dt;let c=this.clock
    if(this.phase==='count'){let b=Math.ceil(-this.t);this.t+=dt;if(b!==this.lastTick&&b>0){this.lastTick=b;this.on('count',{n:b})}if(this.t>=0){this.phase='fight';this.on('fight',{})}}
    else if(this.phase==='fight'){this.t+=dt;if(this.tapEnd&&c>this.tapEnd){this.tapEnd=0;this.setDodge(null)}
      this.p.st=Math.min(100,this.p.st+dt*(this.me.busy?9:24));this.e.st=Math.min(100,this.e.st+dt*17);this.tryPunch();this.me.guardTo=this.guard?1:0;this.me.tired=this.p.st<20?1:0
      let x=this.ctx(),i=this.ai.update(dt,x);if(i?.attack&&this.bot.canChain){this.bot.play(i.attack,{wind:i.tele});this.e.st-=9;if(i.attack==='special')this.e.meter=0;this.on('tele',{a:i.attack,t:i.tele})}else if(i?.guard)this.botGuard=c+i.guard;else if(i?.feint){this.bot.play(i.feint,{wind:.24});this.feintEnd=c+.23}
      if(this.feintEnd&&c>this.feintEnd){this.feintEnd=0;if(this.bot.winding)this.bot.stop()}
      this.bot.guardTo=c<this.botGuard?1:0;this.bot.tired=this.e.st<25?1:0
      if(this.t>=60){this.phase='over';this.setDodgeOff();this.on('round',{})}}
    else if(this.phase==='down'){let e=c-this.downAt,n=Math.floor(e/.95);if(n!==this.cnt&&n>0&&n<=10){this.cnt=n;this.on('ten',{n,who:this.down})}
      if(this.down==='p'){if(this.rise>=this.need&&e>1.1)this.stand();else if(e>9.6){this.phase='ko';this.on('ko',{who:'p',count:1})}}else if(e>this.upAt)this.stand()}
  }
  step(dt){this.me.update(dt,h=>this.live&&this.contactPlayer(h));this.bot.update(dt,h=>this.live&&this.contactBot(h));this.update(dt)}
}
