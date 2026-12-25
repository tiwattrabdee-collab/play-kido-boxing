import * as T from '../three.js'
import {CLIPS} from './motion.js';import {buildArena} from './arena.js';import {FX,Sound} from './fx.js';import {ROSTER,makeFighter,portrait,lineup,calm as settle,visible,saved,remember,other,valid} from './roster.js';import {VIEWS,View,dragging} from './view.js';import {aim as aimAt,follow,launch,GAP} from './staging.js';import {Match} from './match.js';import {LEVELS as RIVALS} from './ai.js';import {CameraTracker} from '../motion-engine/tracker.js'
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search),DEBUG=params.has('debug'),AUTO=params.has('auto'),STEP=params.has('step'),calm=matchMedia('(prefers-reduced-motion:reduce)').matches
const ren=new T.WebGLRenderer({canvas:$('world'),antialias:true,powerPreference:'high-performance'}),scene=new T.Scene,cam=new T.PerspectiveCamera(36,1,.1,90);ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap;ren.toneMapping=T.NeutralToneMapping??T.NoToneMapping
const arena=buildArena(scene,ren),fx=new FX(scene),snd=new Sound,D=GAP;let mode='load',control='touch',tracker=null,quality=0,ts={stop:0,slow:0,k:.3},shake=0,fov=36,tut=null,koT=0,loser=null,menuT=0
const fail=e=>{$('loadmsg').textContent='เปิดเกมไม่ได้: '+(e?.message||e);console.error(e)}
const step=v=>$('prog').style.width=v+'%'
let me,bot,match,ending=false,fighters,faces
function choose(id){me=fighters[id];bot=fighters[other(id)];match.me=me.a;match.bot=bot.a;settle(me);settle(bot);remember(id);for(const [f,box] of [[me,'hpP'],[bot,'hpE']]){$(box).querySelector('b').textContent=f.name;$(box).querySelector('img').src=faces[f.id]}for(const k in ROSTER)$('pick-'+k).setAttribute('aria-pressed',k===id)}
async function boot(){
  step(15);const [k,r]=await Promise.all(['kido','rokko'].map((id,i)=>makeFighter(scene,arena,id).then(f=>(step(50+25*i),f))));fighters={kido:k,rokko:r};me=k;bot=r;faces=Object.fromEntries([k,r].map(f=>[f.id,portrait(ren,scene,f,[k,r])]))
  match=new Match(me.a,bot.a,onEvent);setLevel(params.get('level')||localStorage.getItem('km-level'));choose(valid(params.get('fighter'))?params.get('fighter'):saved());step(100);resize();show('menu');if(params.has('debug'))$('debug').hidden=$('copy').hidden=false;window.game={match,get me(){return me},get bot(){return bot},choose,cam,T,strike,get mode(){return mode},perf,tick,start:begin,show,tut:()=>tut,arena,fx,view,recognizer:()=>tracker?.rec,body:s=>{control='camera';onBody(s)},dodge:k=>match.tapDodge(k)};if(AUTO){control='touch';begin(true)}if(!STEP)requestAnimationFrame(loop)}
const LEVELS=[[2,1],[1.6,.5],[1.2,.5],[1,.5]]
function resize(){const [pr,fur]=LEVELS[quality];ren.setPixelRatio(Math.min(pr,devicePixelRatio));ren.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();me?.c.fur(fur);bot?.c.fur(fur);arena.shadow(quality<3)}
addEventListener('resize',resize)
function show(s){mode=s;for(const e of document.querySelectorAll('section'))e.hidden=e.id!==s&&!(s==='modal'&&e.id==='hud');$('controls').hidden=control!=='touch'||!!s.match(/modal/);$('view').hidden=s==='modal'&&ending;if(s!=='select')cam.clearViewOffset();if(s==='menu'){koT=0;ending=false;me.a.stop();me.a.setBase('idle');menuT=0;tracker?.stop();me.a.leanTo=me.a.duckTo=me.a.guardTo=0;follow(me.a,{arms:[]},false)}}
const now=()=>performance.now()
function call(s,side){const c=$('call');c.textContent=s;c.className=side?'side':'';void c.offsetWidth;c.classList.add('on')}
// ---- flow
function begin(skip){koT=0;ending=false;loser=null;$('mash').hidden=true;$('combo').className='';match.reset();match.on=onEvent;match.tracked=control==='camera';if(control!=='camera')follow(me.a,{arms:[]},false);place();show('hud');if(skip===true||localStorage.getItem('km-tut-'+control)==='1')return;startTutorial()}
const LESSONS=[{h:'ชกซ้าย 2 ครั้ง',s:'ชกตรงไปข้างหน้า แล้วดึงมือกลับ',n:2,k:'L',demo:'jab',key:'L'},{h:'ชกขวา 2 ครั้ง',s:'บิดสะโพกตามหมัด แล้วดึงมือกลับ',n:2,k:'R',demo:'cross',key:'R'},{h:'ตั้งการ์ด',s:'ยกมือสองข้างระดับแก้มค้างไว้',n:3,k:'guard',demo:null,key:'guard'},{h:'หลบซ้าย แล้วหลบขวา',s:'เอนตัวไปด้านข้างให้พ้นหมัด',n:2,k:'dodge',demo:'dodgeL',key:'left'}]
function startTutorial(){tut={i:0,n:0,wait:.7,g:0,last:null};match.phase='tutorial';$('tut').hidden=false;lesson()}
function lesson(){const L=LESSONS[tut.i];$('tuthead').textContent=L.h;$('tutsub').textContent=control==='touch'?'กดปุ่มที่สว่างอยู่':L.s;$('dots').innerHTML='<s></s>'.repeat(L.n);tut.n=0;tut.wait=.5;document.querySelectorAll('.key').forEach(k=>k.classList.toggle('on',k.dataset.k===L.key||(L.key==='left'&&k.dataset.k==='right')))}
function lessonHit(k){if(!tut||LESSONS[tut.i].k!==k)return;tut.n++;tut.wait=2.4;[...$('dots').children].forEach((d,i)=>d.classList.toggle('ok',i<tut.n));snd.tick();if(tut.n>=LESSONS[tut.i].n){snd.star();tut.i++;if(tut.i>=LESSONS.length)endTutorial();else setTimeout(()=>tut&&lesson(),650)}}
function endTutorial(){tut=null;$('tut').hidden=true;document.querySelectorAll('.key').forEach(k=>k.classList.remove('on'));localStorage.setItem('km-tut-'+control,'1');match.startRound()}
$('skip').onclick=endTutorial
function modal(title,btn,fn,{stats,stars}={}){show('modal');$('mt').textContent=title;$('resume').textContent=btn;$('resume').onclick=fn;$('stars').innerHTML=stars==null?'':[0,1,2].map(i=>`<svg viewBox="0 0 24 24" class="${i<stars?'on':''}" style="animation-delay:${i*.18}s"><path d="M12 2l3 6.600 7 .8-5.200 4.800 1.400 7L12 17.700 5.800 21.200l1.400-7L2 9.400l7-.8z"/></svg>`).join('');$('stats').innerHTML=stats||''}
function statHTML(){const s=match.stats,acc=s.thrown?Math.round(s.landed/s.thrown*100):0;return [[s.landed,'หมัดเข้าเป้า'],[acc+'%','ความแม่นยำ'],[s.best,'คอมโบสูงสุด'],[s.counters,'สวนกลับ'],[s.L,'ซ้ายเข้าเป้า'],[s.R,'ขวาเข้าเป้า'],[s.perfect,'หลบสมบูรณ์แบบ'],[s.blocked,'ติดการ์ดทั้งสองฝ่าย']].map(([v,l])=>`<div><b>${v}</b>${l}</div>`).join('')}
function pause(why){if(mode!=='hud'||ending)return;modal('พักก่อน','ชกต่อ',()=>{snd.init();show('hud')},{stats:`<p>${why||'ยก '+match.round+' จาก 3'}</p>`})}
$('pause').onclick=()=>pause();document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});addEventListener('pagehide',()=>tracker?.stop())
function finish(win,how){ending=true;me.a.setBase(win===0?'breathing':win>0?'victory':'defeat');bot.a.setBase(win<0?'victory':'defeat');const s=match.stats,st=win>0?1+(match.p.hp>45||how==='KO'?1:0)+(s.perfect+s.counters>=5?1:0):0
  if(win>0){fx.confetti();snd.star();snd.crowd(1.4);arena.cheer(1)}setTimeout(()=>{if(mode==='hud')modal(win===0?'เสมอ':win>0?`${me.name} ชนะ${how==='KO'?'น็อก':'คะแนน'}!`:bot.name+' ชนะ','ชกอีกครั้ง',()=>begin(true),{stats:statHTML(),stars:st})},win>0?3400:2200)}
// ---- combat feedback
const vw=new T.Vector3,contact=(f,h)=>{const w=f.a.w['glove'+h];return f.c.group.localToWorld(vw.copy(w.p).add(new T.Vector3(0,.02,.14))).clone()}
function onEvent(k,e){
  if(k==='count'){call(e.n);snd.tick();if(e.n===3&&match.round>1)$('round').textContent=''}
  else if(k==='fight'){call('ชก!');snd.bell(1);snd.crowd(.8);arena.cheer(.7)}
  else if(k==='swing')snd.whoosh()
  else if(k==='tele'){if(match.round===1&&match.t<40){$('warn').textContent=e.a==='special'?'หมัดหนัก! หลบ':'หลบ หรือ ตั้งการ์ด';$('warn').classList.add('on');setTimeout(()=>$('warn').classList.remove('on'),e.t*1000)}bot.tele=1;if(e.a==='special')arena.pulse(0xff4040,1)}
  else if(k==='hit'){const A=e.who==='e'?me:bot,B=e.who==='e'?bot:me,p=contact(A,e.hand);fx.hit(p,e.power,e.who==='e'?0xffd34d:0xff6a6a);snd.hit(e.power);snd.crowd(Math.min(1,.25+e.power*.18));arena.cheer(Math.min(1,.2+e.power*.2));arena.pulse(0xffffff,.25*e.power);B.flash=.1+.05*e.power;ts.stop=.035+.018*Math.min(3.2,e.power);shake=Math.min(1,shake+.16*e.power+(e.who==='p'?.22:0))
    if(e.who==='p'){$('flash').animate([{opacity:.55},{opacity:0}],320);navigator.vibrate?.(30)}else{if(e.a==='special'){call('หมัดดาวตก!',1);ts.slow=.5}else if(e.counter)call('สวนกลับ!',1);const c=$('combo');if(e.chain>1){c.innerHTML=e.chain+'<small>คอมโบ</small>';c.className='on bump';clearTimeout(c.t);c.t=setTimeout(()=>c.className='',1250)}}if(e.power>=2)arena.rope()}
  else if(k==='block'){fx.block(contact(e.who==='e'?me:bot,e.hand));snd.block();shake=Math.min(1,shake+.08);if(e.who==='p')call('กันได้',1)}
  else if(k==='dodge'){if(e.perfect){call('หลบสวย!',1);ts.slow=.42;snd.star();arena.cheer(.6)}else call('หลบได้',1)}
  else if(k==='down'){call('ล้ม!');snd.bell(1);snd.crowd(1.2);arena.cheer(1);ts.slow=.9;loser=e.who;koT=.001;$('mash').hidden=e.who!=='p'}
  else if(k==='ten')e.who==='e'||match.phase==='down'?(call(e.n),snd.tick()):0
  else if(k==='mash'){$('mash').querySelector('i').style.width=Math.min(100,e.n/e.need*100)+'%';snd.block()}
  else if(k==='stand'){koT=0;$('mash').hidden=true;$('mash').querySelector('i').style.width=0;call('สู้ต่อ!');snd.bell(1)}
  else if(k==='ko'){$('mash').hidden=true;if(!e.count)ts.slow=2.0;loser=e.who;koT=.001;ending=true;call('KO!');snd.bell(3);snd.crowd(1.6);arena.cheer(1.2);fx.confetti();setTimeout(()=>finish(e.who==='e'?1:-1,'KO'),e.count?600:2300)}
  else if(k==='round'){snd.bell(2);if(match.round<3){const heal=f=>f.hp=Math.min(100,f.hp+12);modal('จบยก '+match.round,'เริ่มยก '+(match.round+1),()=>{heal(match.p);heal(match.e);match.round++;show('hud');match.startRound()},{stats:statHTML()+(match.ai.note()?`<p>${bot.name} จับทางได้: ${match.ai.note()}</p>`:'')})}else{const d=match.p.hp-match.e.hp+(match.e.downs-match.p.downs)*20;call('หมดเวลา');finish(Math.abs(d)<2?0:Math.sign(d),'pts')}}
}
function strike(h,kind){if(tut){lessonHit(h);if(me.a.canChain){{const n=kind==='hook'?'hook'+h:kind==='uppercut'?'uppercut':h==='L'?'jab':'cross';me.a.play(n,{from:control==='camera'?launch(n):0})};match.punch=null;snd.whoosh()}return}if(control==='camera'&&match.p.meter>=1&&h==='R'&&match.live)match.special();else match.strike(h,kind)}
// ---- input
const held=new Set
function press(k,on){if(mode!=='hud')return;if(on)snd.init();if(k==='L'||k==='R'){if(on)strike(k,'straight')}else if(k==='guard'){tut?(on?held.add(k):held.delete(k),me.a.guardTo=on?1:0):match.setGuard(on)}else if(on){if(tut)tutDodge(k);else match.tapDodge(k)}}
function tutDodge(k){if(me.a.canChain)me.a.play(k==='left'?'dodgeL':k==='right'?'dodgeR':'duck');if(LESSONS[tut.i].k==='dodge'&&k!==tut.last&&k!=='duck'){tut.last=k;lessonHit('dodge')}}
document.querySelectorAll('[data-k]').forEach(b=>{const k=b.dataset.k;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(k,true)};b.onpointerup=b.onpointercancel=()=>press(k,false)})
const keys={KeyF:'L',KeyJ:'R',Space:'guard',ArrowLeft:'left',ArrowRight:'right',ArrowDown:'duck'};onkeydown=e=>{if(e.repeat)return;if(keys[e.code])press(keys[e.code],true);if(e.code==='KeyK')match.special();if(e.code==='KeyC')$('view').click()};onkeyup=e=>keys[e.code]&&press(keys[e.code],false)
$('special').onpointerdown=()=>match.special();for(const n of ['gesturestart','contextmenu'])document.addEventListener(n,e=>e.preventDefault())
let next='touch';function openSelect(k){next=k;snd.init();choose(me.id);show('select')}
$('touch').onclick=()=>openSelect('touch');$('start').onclick=()=>openSelect('camera');for(const k in ROSTER)$('pick-'+k).onclick=()=>{if(me.id!==k){choose(k);snd.tick()}};const setLevel=l=>{match.ai.level=RIVALS[l]?l:'normal';try{localStorage.setItem('km-level',match.ai.level)}catch{}for(const b of $('levels').children)b.setAttribute('aria-pressed',b.dataset.l===match.ai.level)};for(const [l,v] of Object.entries(RIVALS)){const b=document.createElement('button');b.className='chip';b.dataset.l=l;b.textContent=v.n;b.onclick=()=>{setLevel(l);snd.tick()};$('levels').append(b)}$('selback').onclick=()=>show('menu');$('fight').onclick=()=>{if(next==='camera')openCamera();else{control='touch';begin()}};$('home').onclick=()=>show('menu');$('back').onclick=()=>{tracker?.stop();show('menu')}
const label=()=>{$('snd').textContent='เสียง: '+(snd.on?'เปิด':'ปิด');$('adv').textContent='ฮุก/อัปเปอร์คัต (ทดลอง): '+(localStorage.getItem('km-adv')==='1'?'เปิด':'ปิด')};label();$('snd').onclick=()=>{snd.init();snd.toggle();label()};$('adv').onclick=()=>{localStorage.setItem('km-adv',localStorage.getItem('km-adv')==='1'?0:1);label();if(tracker)tracker.rec.o.advanced=localStorage.getItem('km-adv')==='1'}
// ---- camera play
const counts={L:0,R:0,left:0,right:0,guard:0,frames:0}
$('retry').onclick=()=>openCamera()
async function openCamera(){
  snd.init();control='camera';$('camslot').append($('feed'));show('setup');$('retry').hidden=true;$('msg').textContent='กดอนุญาตให้ใช้กล้องหน้า';$('calib').style.width=0
  if(!navigator.mediaDevices?.getUserMedia){$('msg').textContent='เบราว์เซอร์นี้เปิดกล้องไม่ได้ ต้องเข้าผ่าน HTTPS';return}
  if(!tracker){const u=p=>new URL(p,location.href).href;tracker=new CameraTracker(document.querySelector('video'),{bundle:u('vision_bundle.mjs'),wasm:u('wasm'),model:u('pose.task')});tracker.onstatus=()=>$('msg').textContent='กำลังโหลดระบบจับท่าทาง…';tracker.onframe=onBody;tracker.onended=()=>pause('กล้องหยุดทำงาน กลับหน้าหลักเพื่อเปิดใหม่')
    tracker.onevent=e=>{if(e.type==='calibrated'&&mode==='setup'){$('pip').append($('feed'));snd.star();begin()}else if(e.type==='dodge'){if(mode==='hud'&&!tut)match.tapDodge(e.side)}else if(e.type==='strike'){counts[e.hand]++;if(mode==='hud'){strike(e.hand,e.kind);perf.mark=tracker.cap}}}}
  tracker.rec.o.advanced=localStorage.getItem('km-adv')==='1'
  try{await tracker.start()}catch(e){if(mode==='setup'){$('retry').hidden=false;$('msg').textContent=e.name==='NotAllowedError'?'ยังไม่ได้อนุญาตกล้อง เปิดสิทธิ์ใน Safari แล้วลองอีกครั้ง':e.name==='NotFoundError'?'ไม่พบกล้องในเครื่องนี้':'เปิดกล้องหรือโหลดระบบจับท่าไม่ได้ ('+(e.name||'')+' '+(e.message||'').slice(0,60)+')'}}}
const TIPS={body:'ถอยออกมาให้เห็นไหล่ทั้งสองข้าง',face:'ขยับให้เห็นใบหน้า',left:'ยกมือซ้ายขึ้นมาในภาพ',right:'ยกมือขวาขึ้นมาในภาพ'}
let lastDodge=null
function onBody(s,img){
  counts.frames++;if(s.guard)counts.guard++;if(s.dodge!==lastDodge&&counts[s.dodge]!==undefined)counts[s.dodge]++
  if(mode==='setup'){const x=$('bones').getContext('2d');x.clearRect(0,0,480,360);document.querySelectorAll('#checks li').forEach(l=>l.classList.toggle('ok',!s.missing.includes(l.dataset.c)&&!s.missing.includes('body')));$('feed').classList.toggle('ok',!s.missing.length);$('calib').style.width=s.calibration*100+'%'
    $('msg').textContent=s.missing.length?TIPS[s.missing[0]]:s.calibration?'ดีมาก ค้างไว้…':'ยกมือสองข้างระดับแก้มให้เหมือนตั้งการ์ด';if(img){x.strokeStyle=x.fillStyle='#3fe0b6';x.lineWidth=6;x.lineCap='round';const P=i=>[img[i].x*480,img[i].y*360];for(const [a,b] of [[11,12],[11,13],[13,15],[12,14],[14,16]]){x.beginPath();x.moveTo(...P(a));x.lineTo(...P(b));x.stroke()}for(const i of [15,16]){x.beginPath();x.arc(...P(i),11,0,7);x.fill()}}}
  else if(mode==='hud'){follow(me.a,s,!!tut||match.live);if(tut){s.guard?held.add('guard'):held.delete('guard');me.a.leanTo=s.dodge==='left'?1:s.dodge==='right'?-1:s.lean*.35;if(s.dodge&&s.dodge!==lastDodge&&s.dodge!==tut.last&&s.dodge!=='duck'&&LESSONS[tut.i]?.k==='dodge'){tut.last=s.dodge;lessonHit('dodge')}}
    else if(match.live){match.tracked=true;match.setGuard(s.guard&&!match.dodge);if(!match.dodge){me.a.leanTo=s.lean*.35;me.a.duckTo=s.duck*.35}}}
  lastDodge=s.dodge}
// ---- staging
function place(){me.c.group.position.set(0,0,D/2);me.c.group.rotation.y=Math.PI;bot.c.group.position.set(0,0,-D/2);bot.c.group.rotation.y=0}
const aim=(A,B)=>aimAt(A,B,B.id==='rokko')
const view=new View(localStorage,params.get('view'));let from='menu',demoT=0,demoN=0
view.onchange=()=>{for(const id of ['view','view2'])$(id).textContent='มุมกล้อง: '+view.label;$('presets').innerHTML='';for(const [k,v] of Object.entries(VIEWS)){if(k==='custom'&&!view.own)continue;const b=document.createElement('button');b.className='chip'+(k===view.name?' sel':'');b.textContent=v.n;b.setAttribute('aria-pressed',k===view.name);b.onclick=()=>view.set(k);$('presets').append(b)}};view.onchange()
const turn=(a,e,z)=>view.nudge(a,e,z,match?.round)
// The fight stands still while the angle is chosen; Kido shows punches so the player can judge the view.
function openCams(){if(mode==='cams'||mode==='setup'||mode==='load'||mode==='select'||koT||ending)return;from=mode;if(from==='menu'){match.reset();me.a.stop();place()}match.punch=null;match.setGuard(false);follow(me.a,{arms:[]},false);me.a.leanTo=me.a.duckTo=me.a.guardTo=0;demoT=.5;demoN=0;show('cams')}
function closeCams(){if(mode!=='cams')return;me.a.guardTo=0;if(from!=='menu')me.a.stop();show(from);if(from==='hud'&&control==='camera'&&!tracker?.stream)pause('กล้องหยุดทำงาน กลับหน้าหลักเพื่อเปิดใหม่')}
for(const id of ['view','view2'])$(id).onclick=openCams;$('camdone').onclick=closeCams;$('zin').onclick=()=>turn(0,0,.9);$('zout').onclick=()=>turn(0,0,1/.9)
dragging($('world'),{active:()=>mode==='cams'||(mode==='hud'&&!koT),slack:()=>mode==='cams'?4:26,move:turn})
const cp=new T.Vector3(1.2,2.2,4.2),cl=new T.Vector3(0,1.1,0),tp=new T.Vector3,tl=new T.Vector3
function camera(dt){if(mode==='select'){arena.clear(cam.position);cp.copy(cam.position);cl.set(0,1,0);fov=36;return}
  const asp=innerWidth/innerHeight,wide=Math.max(.0,Math.min(1,(1.9-asp)/.7));let f=36,k=5
  if(mode==='menu'||(mode==='modal'&&!match.clock)){menuT+=dt;tp.set(-.95+Math.sin(menuT*.4)*.12,1.35,4.75);tl.set(-.78,1.08,0);f=31;k=9}
  else if(koT){koT+=dt;const g=loser==='e'?bot:me,z=g.c.group.position.z,win=koT>2.1&&match.phase==='ko',o=win?(loser==='e'?me:bot):g,oz=o.c.group.position.z,s=loser==='e'?1:-1;if(win){const a=.75-(koT-2.1)*.1;tp.set(Math.sin(a)*3.3,1.3,oz-s*Math.cos(a)*3.3);tl.set(0,1.02,oz);f=37;k=4}else{const a=.9+koT*.22;tp.set(Math.sin(a)*3.7,1.55,z*.4+Math.cos(a)*3.4*(loser==='e'?1:-1));tl.set(0,.72,z*.75);f=38;k=4}}
  else{const s=me.a.lean,w=wide*.9
    if(view.name==='eyes'){tp.set(-s*.3,1.86-me.a.duck*.3,1.95);tl.set(0,1.12,-.9);f=54;k=14}
    else{const o=view.orbit(match.round),r=o.d+w,c=Math.cos(o.el)*r;tp.set(Math.sin(o.az)*c-s*.1,1+Math.sin(o.el)*r,Math.cos(o.az)*c);tl.set(0,1,-.05);f=39;k=mode==='cams'?12:5}}
  const eyes=(mode==='hud'||mode==='cams')&&!koT&&view.name==='eyes';me.c.headless(eyes);cam.near=eyes?.2:.1
  arena.clear(cp);const q=1-Math.exp(-k*dt);cp.lerp(tp,q);cl.lerp(tl,q);fov+=(f+(ts.slow>0&&!koT?-3:0)-fov)*q;shake*=Math.exp(-dt*9);const z=calm?0:shake*shake*.09,n=now()*.06;cam.position.set(cp.x+Math.sin(n*1.7)*z,cp.y+Math.sin(n*2.3)*z,cp.z);cam.fov=fov;cam.updateProjectionMatrix();cam.lookAt(cl.x+Math.sin(n*1.3)*z*.5,cl.y,cl.z)}
// ---- loop & measurements
const perf={ms:[],lat:[],mark:0,add(d){this.ms.push(d);if(this.ms.length>900)this.ms.shift()},p:(a,q)=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,s.length*q|0)]},report(){const m=this.ms,avg=m.reduce((a,b)=>a+b,0)/(m.length||1),t=tracker?.stats;return {device:navigator.userAgent,screen:innerWidth+'x'+innerHeight+'@'+devicePixelRatio,quality,fps:+(1000/avg).toFixed(1),frameP95ms:+this.p(m,.95).toFixed(1),tracking:t&&{mode:t.mode,delegate:t.delegate,fps:+t.fps.toFixed(1),inferMs:+t.infer.toFixed(1),frameAgeMs:+t.age.toFixed(1),error:t.workerError},cameraToMotionMs:{n:this.lat.length,median:Math.round(this.p(this.lat,.5)),p95:Math.round(this.p(this.lat,.95))},counts:{...counts}}}}
let last=0,slowFrames=0,evald=0
function hud(){const P=match.p,E=match.e,set=(id,v)=>{const b=$(id).querySelectorAll('.hp i,.hp u');b.forEach(x=>x.style.transform=`scaleX(${v/100})`)};set('hpP',P.hp);set('hpE',E.hp);$('stam').style.transform=`scaleX(${P.st/100})`;const t=Math.max(0,Math.min(60,Math.ceil(60-Math.max(0,match.t))));if($('clock').textContent!==String(t))$('clock').textContent=t;$('controls').hidden=control!=='touch'||match.phase==='ko';$('clock').className=t<=10?'low':'';$('round').textContent=tut?'บทสอน':'ยก '+match.round+'/3';$('special').style.setProperty('--m',P.meter*100+'%');$('special').classList.toggle('full',P.meter>=1);const d='<s></s>'.repeat(E.downs);if($('downs').innerHTML!==d)$('downs').innerHTML=d}
let autoT=0,lostSince=0
function auto(dt){if((autoT-=dt)>0||mode!=='hud')return;autoT=.16+Math.random()*.42;const b=match.bot;if(b.winding){const r=Math.random();if(r<.42){match.tapDodge(Math.random()<.5?'left':'right')}else if(r<.75){match.setGuard(true);setTimeout(()=>match.setGuard(false),500)}}else if(match.p.meter>=1&&Math.random()<.4)match.special();else match.strike(auto.h=auto.h==='L'?'R':'L')}
const RATE=+params.get('rate')||1
function tick(dt){
  let real=dt;if(ts.stop>0){ts.stop-=dt;dt*=.05}else if(ts.slow>0){ts.slow-=dt;dt*=ts.k}
  if(mode==='select')lineup(fighters.kido,fighters.rokko,me.id,cam,dt,{fh:.76,oy:.1});
  else if(mode==='menu'){visible(me,true);me.c.group.position.set(.32,0,0);me.c.group.rotation.y=-.22;visible(bot,false);if(!me.a.action&&menuT>2.500){menuT-=2.500+Math.random()*2;me.a.play(['jab','cross','combo','counter','special'][Math.random()*5|0])}me.a.aim.set(0,me.a.O.y+.15,1.1);me.a.update(dt)}
  else if(mode==='hud'){bot.c.group.visible=bot.b.visible=true;let lost=control==='camera'&&tracker&&!tracker.state.tracked&&!koT;if(lost){lostSince+=real;if(!$('call').textContent.startsWith('กลับ')||!$('call').classList.contains('on')||lostSince>.8){call('กลับเข้ากล้อง');lostSince=0}}
    if(!lost){if(AUTO)auto(dt);aim(me,bot);aim(bot,me);if(tut){tut.wait-=dt;const L=LESSONS[tut.i];if(L){if(L.k==='guard'&&held.has('guard')){tut.g+=dt;if(tut.g>.4){tut.g=0;lessonHit('guard')}}if(tut&&tut.wait<0){tut.wait=2.1;if(L.demo&&me.a.canChain)me.a.play(L.demo,{speed:.6});else if(L.k==='guard'&&!held.has('guard')){me.a.guardTo=1;setTimeout(()=>{if(!held.has('guard'))me.a.guardTo=0},900)}}}me.a.update(dt);bot.a.update(dt)}else match.step(dt)}hud()}
  else if(mode==='cams'){bot.c.group.visible=bot.b.visible=true;if((demoT-=real)<0&&!me.a.busy){const n=['jab','cross','guard','jab','cross','dodgeL','dodgeR'][demoN++%7];me.a.guardTo=n==='guard'?1:0;if(n!=='guard')me.a.play(n);demoT=n==='guard'?.9:.75}aim(me,bot);me.a.update(dt);if(from==='menu')bot.a.update(dt)}
  else if(mode==='modal'){me.a.update(dt*.6);bot.a.update(dt*.6)}
  for(const f of [me,bot]){f.flash=Math.max(0,(f.flash||0)-real*4);f.c.flash(f.flash);const h=f.a.w.hips;if(h){f.b.position.set(h.p.x,.006,h.p.z).applyQuaternion(f.c.group.quaternion).add(f.c.group.position);f.b.position.y=.006;const s=1.55-Math.min(.5,h.p.y*.35)+(h.p.y<.4?.7:0);f.b.scale.set(s,s,1)}}
  for(const f of [me,bot])f.trail.forEach((t,i)=>{const n='LR'[i],w=f.a.w['glove'+n];if(w){const p=f.c.group.localToWorld(vw.copy(w.p));t.update(p,!f.c.group.visible||mode==='select'?0:Math.max(f.a.action&&CLIPS[f.a.action].hits?f.a.drive[i]:0,0),real,cam)}})
  if(perf.mark){perf.lat.push(now()-perf.mark);perf.mark=0;if(perf.lat.length>300)perf.lat.shift()}
  arena.update(real);fx.update(dt,cam);camera(real);if(mode!=='setup')ren.render(scene,cam)}
function loop(t){requestAnimationFrame(loop);const d=t-last;last=t;if(d>0&&d<400&&mode!=='setup'){perf.add(d);if(d>22)slowFrames++;if(++evald>=100){if(slowFrames>45&&quality<3&&!params.has('q')){quality++;resize()}slowFrames=evald=0}}try{tick(Math.min(.05,Math.max(0,d/1000))*RATE)}catch(e){console.error(e);throw e}
  if(DEBUG&&evald%20===0){const r=perf.report();$('debug').textContent=`render ${r.fps} fps  p95 ${r.frameP95ms} ms  q${r.quality}\n`+(r.tracking?`track ${r.tracking.fps} fps  ${r.tracking.mode}/${r.tracking.delegate}\ninfer ${r.tracking.inferMs} ms  age ${r.tracking.frameAgeMs} ms\ncam→motion ${r.cameraToMotionMs.median}/${r.cameraToMotionMs.p95} ms (n ${r.cameraToMotionMs.n})\n`:'')+`L ${counts.L}  R ${counts.R}  หลบซ้าย ${counts.left}  ขวา ${counts.right}\nการ์ด ${counts.frames?Math.round(counts.guard/counts.frames*100):0}%`}}
$('copy').onclick=async()=>{const s=JSON.stringify(perf.report(),null,1);try{await navigator.clipboard.writeText(s);$('copy').textContent='คัดลอกแล้ว'}catch{prompt('ผลวัด',s)}}
boot().catch(fail)
