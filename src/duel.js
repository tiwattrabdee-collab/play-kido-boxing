// Private 1v1 room for two phones over WebRTC (PeerJS). The room owner (role 0, Kido) runs the rules; the guest (role 1, Rokko) sends moves and shows the synced result.
import * as T from '../three.js';import {CLIPS} from './motion.js';import {buildArena} from './arena.js';import {FX,Sound} from './fx.js';import {ROSTER,makeFighter,portrait,snap,lineup,calm,visible,saved,remember,valid} from './roster.js';import {aim,follow,launch,GAP} from './staging.js';import {VIEWS,View,dragging} from './view.js';import {drawQR} from './qr.js'
import {fresh,input,advance,winner,validBeat,validHits,packBody,unpackBody,MOVES,COOL,ROUND} from './duel-rules.js'
const $=s=>document.getElementById(s),vis=(s,on)=>$(s).hidden=!on,say=s=>$('status').textContent=s,now=()=>performance.now(),TAG='kidora-kb04-',ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789',CLIP={L:'jab',R:'cross',left:'dodgeL',right:'dodgeR'}
let duo=[],picks=[null,null],pairDone='',theirPair='',peer,link,room='',role=0,dead=false,phase='lobby',control='camera',mine='pick',theirs='pick',round=0,S,tracker,calibrated=false,ping=0,stamp=0,seen=0,beat=0,localCool=0,signalAt=0,sentBody=0,timer=0,pulse=0,loading,wake,held=0,lastSec=9,prior='release',lastDodge=null
const snd=new Sound
// ---- stage
const ren=new T.WebGLRenderer({canvas:$('ring'),antialias:true,powerPreference:'high-performance'}),scene=new T.Scene,cam=new T.PerspectiveCamera(39,1,.1,90);ren.toneMapping=T.NeutralToneMapping??T.NoToneMapping
const arena=buildArena(scene,ren),fx=new FX(scene),pool=new Map,view=new View(localStorage),CYCLE=['auto','left','right','back','side'],vw=new T.Vector3,tp=new T.Vector3;let shake=0,frames=[],quality=0
function size(){ren.setPixelRatio(Math.min(devicePixelRatio,[2,1.5,1][quality]));ren.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();pool.forEach(f=>f?.c.fur(quality?.5:1))}addEventListener('resize',size)
view.onchange=()=>$('angle').textContent='มุมกล้อง: '+(view.name==='eyes'?VIEWS.auto.n:view.label);view.onchange()
$('angle').onclick=()=>{const l=view.own?[...CYCLE,'custom']:CYCLE;view.set(l[(l.indexOf(view.name)+1)%l.length])};dragging($('ring'),{active:()=>phase==='fight',slack:()=>26,move:(a,e,z)=>view.nudge(a,e,z,1)})
// Up to three figures are kept: Kido, Rokko, and a second copy with the other glove colour when both players pick the same one.
const get=(id,alt)=>{const k=id+(alt?'*':'');if(!pool.has(k))pool.set(k,null);return get[k]??=makeFighter(scene,arena,id,alt).then(f=>{pool.set(k,f);f.img=portrait(ren,scene,f,[...pool.values()].filter(Boolean));visible(f,false);size();return f})}
async function load(){await Promise.all([get('kido'),get('rokko')])}
const cur=()=>picks[0]&&picks[1]?picks.join('+'):'',myName=()=>ROSTER[picks[role]]?.name||'',opName=()=>ROSTER[picks[1-role]]?.name||'…'
async function pair(){const k=cur();if(!k)return;const f=await Promise.all([get(picks[0]),get(picks[1],picks[0]===picks[1])]);if(cur()!==k||dead||phase==='fight')return;duo=f;if(pairDone!==k){pairDone=k;tell()}maybeStart()}
function place(q){const o=view.orbit(1),az=o.az+(role?Math.PI:0),r=Math.min(8.5,o.d*Math.max(1,1.5/cam.aspect)),c=Math.cos(o.el)*r;tp.set(Math.sin(az)*c,1+Math.sin(o.el)*r,Math.cos(az)*c);cam.position.lerp(tp,q);cam.lookAt(0,1,0)}
const floor=f=>{const h=f.a.w.hips.p;f.b.position.set(h.x,0,h.z).applyQuaternion(f.c.group.quaternion).add(f.c.group.position);f.b.position.y=.006;f.b.scale.set(1.5,1.5,1);}
function draw3d(dt){if(duo.length<2)return;aim(duo[0],duo[1],duo[1].id==='rokko');aim(duo[1],duo[0],duo[0].id==='rokko')
  for(const f of duo){f.a.update(dt);f.face.update(dt);f.flash=Math.max(0,f.flash-dt*4);f.c.flash(f.flash);floor(f);f.trail.forEach((t,i)=>t.update(f.c.group.localToWorld(vw.copy(f.a.w['glove'+'LR'[i]].p)),CLIPS[f.a.action]?.hits?Math.max(0,f.a.drive[i]):0,dt,cam))}
  place(1-Math.exp(-5*dt));shake*=Math.exp(-9*dt);cam.position.y+=Math.sin(now()*.11)*shake*.04;arena.clear(cam.position);arena.update(dt);fx.update(dt,cam);snap(ren,scene,duo[role],[duo[1-role]],$('minei'));snap(ren,scene,duo[1-role],[duo[role]],$('opi'));ren.render(scene,cam)}
// ---- panels
function panel(p){phase=p;$('panel').classList.toggle('side',p==='choose');const on=(...a)=>['lobby','invite','choose','retry','leave','solo','privacy'].forEach(i=>vis(i,a.includes(i)));vis('panel',p!=='fight'&&p!=='end');vis('play',p==='fight'||p==='end');vis('keys',control==='tap')
  if(p==='lobby')on('lobby','solo','privacy');else if(p==='wait')on('leave');else if(p==='invite')on('invite','leave');else if(p==='choose')on('choose','leave');else if(p==='stopped')on('retry','solo')
  $('choose').style.display=p==='choose'?'grid':'none'}
function people(){const text={pick:'กำลังเลือกวิธีเล่น',cam:'กำลังตั้งกล้อง',ready:'พร้อมแล้ว'};for(const [id,who,st] of [['mestate','คุณ • '+myName(),mine],['opstate','เพื่อน • '+opName(),theirs]]){$(id).querySelector('b').textContent=who;$(id).querySelector('span').textContent=text[st];$(id).classList.toggle('ok',st==='ready')}
  for(const k of ['camera','tap']){$(k).setAttribute('aria-pressed',control===(k==='camera'?'camera':'tap'));$(k).disabled=mine!=='pick'}for(const k in ROSTER){$('pick-'+k).setAttribute('aria-pressed',picks[role]===k);$('pick-'+k).disabled=mine!=='pick'}vis('pick',mine==='pick');vis('who',mine!=='cam');vis('ready',mine==='pick');$('ready').textContent=round?'ชกอีกครั้ง':'พร้อมชก'}
function stop(msg){if(dead)return;dead=true;clearTimeout(timer);clearInterval(pulse);tracker?.stop();vis('cam',false);wake?.release?.().catch(()=>{});try{peer?.destroy()}catch{}panel('stopped');$('retry').textContent=role?'ลองเข้าห้องเดิมอีกครั้ง':'สร้างห้องใหม่';say(msg)}
$('retry').onclick=()=>{location.hash=role&&room?room:'new';location.reload()};$('leave').onclick=$('exit').onclick=()=>{try{peer?.destroy()}catch{}location.replace(location.pathname)}
// ---- room
const invite=()=>location.href.split(/[?#]/)[0]+'#'+room,code=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>ABC[v%ABC.length]).join('')
const HELP='ต่อกันไม่ได้ ลองใหม่อีกครั้ง ปิด VPN หรือให้ทั้งสองเครื่องใช้ Wi-Fi เดียวกัน'
function open(host){
  if(!window.Peer)return stop('โหลดระบบเชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่')
  role=host?0:1;room=host?code():$('pin').value.trim().toUpperCase();if(!/^[A-Z0-9]{6}$/.test(room)){say('ใส่รหัสห้องให้ครบ 6 ตัว');return}
  loading??=load();loading.catch(()=>stop('โหลดเวที 3D ไม่สำเร็จ ลองเปิดด้วย Safari หรือ Chrome'));panel('wait');say(host?'กำลังสร้างห้อง…':'กำลังเข้าห้อง '+room+'…');dial(host)}
function dial(host){
  const p=peer=new Peer(host?TAG+room:undefined,{secure:true});clearTimeout(timer);timer=setTimeout(()=>stop(HELP),25000)
  p.on('open',()=>{if(p!==peer||dead)return;if(host){clearTimeout(timer);if(link?.open)return;$('code').textContent=room;try{drawQR($('qr'),invite());vis('qr',true)}catch{vis('qr',false)}vis('share',!!navigator.share);panel('invite');say('รอเพื่อนเข้าห้อง เปิดหน้านี้ค้างไว้')}else{const c=p.connect(TAG+room,{reliable:true,serialization:'json'});c.on('open',()=>joined(c));c.on('error',()=>stop(HELP))}})
  p.on('connection',c=>c.on('open',()=>{if(!host||link?.open){c.send({full:1});setTimeout(()=>c.close(),400)}else joined(c)}))
  p.on('disconnected',()=>{if(p===peer&&!dead&&!link?.open&&!document.hidden)setTimeout(redial,800)}) // phones drop the lobby socket while the owner is in a chat app
  p.on('error',e=>{if(p!==peer||dead||link?.open)return;if(e.type==='unavailable-id'){p.destroy();room=code();dial(true)}else if(e.type==='peer-unavailable')stop(`ไม่พบห้อง ${room} ตรวจรหัส และให้เพื่อนเปิดหน้าห้องค้างไว้`);else if(host&&phase==='invite'&&['network','server-error','socket-error','socket-closed','disconnected'].includes(e.type))setTimeout(redial,1500);else if(e.type!=='webrtc')stop(HELP)})}
function redial(){if(dead||link?.open||!peer||peer.destroyed||!peer.disconnected)return;try{peer.reconnect()}catch{}}
$('create').onclick=()=>{snd.init();open(true)};$('join').onclick=()=>{snd.init();open(false)};$('pin').oninput=()=>$('pin').value=$('pin').value.toUpperCase().replace(/[^A-Z0-9]/g,'');$('pin').onkeydown=e=>{if(e.key==='Enter')$('join').click()}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(invite());say('คัดลอกแล้ว ส่งให้เพื่อนได้เลย')}catch{prompt('คัดลอกลิงก์นี้',invite())}};$('share').onclick=()=>navigator.share({title:'JIWJIW BOXING 1v1',text:'มาชกกัน! รหัสห้อง '+room,url:invite()}).catch(()=>{})
const send=m=>{if(link?.open)link.send(m)}
function joined(c){if(dead)return;link=c;clearTimeout(timer);stamp=now();c.on('data',receive);c.on('close',()=>stop('เพื่อนออกจากห้องแล้ว'));c.on('error',()=>stop('การเชื่อมต่อขัดข้อง '+HELP));picks[role]=saved();panel('choose');people();say('เลือกนักชก แล้วกดพร้อมทั้งคู่');tell()
  pulse=setInterval(()=>{send({ping:Math.round(now())});if(!document.hidden&&now()-stamp>(phase==='fight'?10000:30000))stop('ขาดการเชื่อมต่อ '+HELP)},1000)}
const tell=()=>send({st:mine,r:round,ch:picks[role],pair:pairDone})
for(const k in ROSTER)$('pick-'+k).onclick=()=>{if(mine!=='pick'||phase!=='choose'||picks[role]===k)return;picks[role]=k;remember(k);snd.tick();people();tell();pair()}
// ---- ready: both players must press it before a round starts
function pick(k){if(mine!=='pick')return;control=k;people()}$('camera').onclick=()=>pick('camera');$('tap').onclick=()=>pick('tap')
$('ready').onclick=async()=>{if(mine!=='pick'||dead)return;snd.init();try{wake??=await navigator.wakeLock?.request('screen')}catch{}
  if(control==='tap'){tracker?.stop();tracker=null;calibrated=false;vis('cam',false)}
  else if(!calibrated){mine='cam';people();tell();if(!await startCamera())return;return}
  setReady()}
async function setReady(){mine='ready';people();say('กำลังเปิดสนาม…');await loading;if(dead)return;tell();say(theirs==='ready'?'กำลังเตรียมนักชก…':'รอเพื่อนกดพร้อม');pair()}
const maybeStart=()=>{if(role===0&&mine==='ready'&&theirs==='ready'&&phase==='choose'&&cur()&&pairDone===cur()&&theirPair===cur()){send({start:round+1});begin()}}
async function startCamera(){const v=$('cam');$('feed').append(v);v.className='big';vis('cam',true);say('อนุญาตกล้อง แล้วถอยไปราว 1.5 เมตร')
  try{const {CameraTracker}=await import('../motion-engine/tracker.js'),u=p=>new URL(p,location.href).href;tracker=new CameraTracker(v,{bundle:u('vision_bundle.mjs'),wasm:u('wasm'),model:u('pose.task')})
    tracker.onended=()=>{if(calibrated)stop('กล้องหยุดทำงาน')};tracker.onstatus=()=>say('กำลังโหลดระบบจับท่าทาง…');tracker.onframe=body
    tracker.onevent=e=>{if(e.type==='calibrated'&&mine==='cam'){calibrated=true;snd.star();setReady()}else if(e.type==='strike'&&phase==='fight')act(e.hand,true)};await tracker.start();return true}
  catch(e){if(dead)return false;tracker?.stop();tracker=null;vis('cam',false);mine='pick';control='tap';people();tell();say(e?.name==='NotAllowedError'?'ยังไม่ได้อนุญาตกล้อง ใช้ปุ่มแตะแทนได้':'เปิดกล้องไม่ได้ ใช้ปุ่มแตะแทนได้');return false}}
function body(s){
  if(mine==='cam'){say(s.missing.length?'ถอยให้เห็นใบหน้าและมือทั้งสองข้าง':'ยกมือสองข้างระดับแก้มค้างไว้');return}
  if(phase==='choose'&&mine==='pick'&&round&&control==='camera'){held=s.tracked&&s.guard?held||now():0;if(held&&now()-held>1500){held=0;setReady()}return} // rematch without walking back to the phone
  if(phase!=='fight')return;vis('notice',!s.tracked);const g=s.tracked&&s.guard&&!s.dodge?'guard':'release';if(g!==prior&&act(g))prior=g;if(s.tracked&&s.dodge!==lastDodge&&(s.dodge==='left'||s.dodge==='right'))act(s.dodge);lastDodge=s.dodge
  const b=packBody(s);pose(role,unpackBody(b));if(now()-sentBody>62){sentBody=now();send({id:round,b})}}
function pose(i,b){if(!b||duo.length<2)return;const a=duo[i].a;follow(a,{...b,guard:S.guard[i]},true);a.leanTo=b.lean*.35;a.duckTo=b.duck*.35}
// ---- fight
function begin(){round++;S=fresh(round);theirs=mine='pick';prior='release';lastDodge=null;held=localCool=beat=signalAt=sentBody=0;lastSec=9;seen=last=now();pool.forEach(f=>f&&visible(f,false));duo.forEach((f,i)=>{calm(f);visible(f,true);f.c.group.position.set(0,0,(i?-.5:.5)*GAP);f.c.group.rotation.y=i?0:Math.PI});$('minei').src=duo[role].img;$('opi').src=duo[1-role].img;cam.clearViewOffset();cam.fov=39;cam.near=.1;size();const v=$('cam');if(control==='camera'){$('play').append(v);v.className='small'}panel('fight');place(1);vis('notice',false);hud()}
function show(i,k,c){const a=duo[i].a;if(k==='guard'||k==='release'){a.guardTo=k==='guard'?1:0;if(S)S.guard[i]=k==='guard'}else{a.play(CLIP[k],{from:c&&(k==='L'||k==='R')?launch(CLIP[k]):0});if(k==='L'||k==='R')snd.whoosh()}}
function act(k,c=false){if(phase!=='fight'||!S||S.ms<0||S.done||document.hidden||!MOVES.includes(k))return false
  if(role===0)return accept(0,k,c);if(COOL[k]){if(now()<localCool)return false;localCool=now()+COOL[k]}show(1,k,c);send({id:round,k,c:c?1:0});return true}
function accept(i,k,c){if(!input(S,i,k,c))return false;show(i,k,c);if(i===0)send({id:round,move:k,c:c?1:0});return true}
function impact(hits){for(const [j,d,h] of hits){const f=duo[j],p=duo[1-j].c.group.localToWorld(vw.copy(duo[1-j].a.w['glove'+h].p)).clone(),me=j===role;signalAt=now()+420;$('hit').style.color=d===0?'#9fe9ff':me?'#ff8d7d':'';$('hit').textContent=d===0?(me?'หลบได้!':'เพื่อนหลบ'):d===1?(me?'กันได้!':'ติดการ์ด'):(me?'−':'+')+d
    if(d>1){fx.hit(p,h==='R'?2:1,me?0xff6a6a:0xffd34d);snd.hit(h==='R'?2:1);snd.crowd(.4);arena.pulse(0xffffff,.3);f.flash=.15;shake=Math.min(1,shake+(me?.5:.25));f.a.hit((h==='L'?-1:1)*.4,0,-1.4);if(!f.a.action)f.a.play('hitLight');f.face.hurt(d,h==='R'?1.6:1,h==='L'?-1:1);if(me)navigator.vibrate?.(30)}else if(d===1){fx.block(p);snd.block();f.a.hit(0,0,-.6)}}}
function hud(){const t=S.ms<0?Math.ceil(-S.ms/1000):Math.ceil((ROUND-S.ms)/1000);if($('clock').textContent!==String(t))$('clock').textContent=t;if(S.ms<0&&t<lastSec){lastSec=t;snd.tick()}if(S.ms>=0&&lastSec!==0){lastSec=0;snd.bell(1)}
  for(const i of [0,1]){const j=i^role;$(i?'op':'mine').textContent=(i?'เพื่อน • ':'คุณ • ')+duo[j].name+' '+S.hp[j];$(i?'them':'us').style.transform=`scaleX(${S.hp[j]/100})`}$('net').textContent=ping>220?'เน็ตช้า '+ping+' ms':'';if(now()>signalAt){$('hit').style.color='';$('hit').textContent=S.ms<0?'เตรียมชก':S.ms<700?'ชก!':''}}
function finish(){if(phase!=='fight')return;panel('end');const w=winner(S.hp),r=round;hud();snd.bell(3);snd.crowd(1.2);duo.forEach(({a},i)=>{a.guardTo=a.leanTo=a.duckTo=0;follow(a,{arms:[]},false);if(S.hp[i]===0)a.play('ko');else a.setBase(w===-1?'breathing':w===i?'victory':'defeat')});if(w===role){fx.confetti();snd.star()}signalAt=now()+9000;$('hit').style.color='';$('hit').textContent=w===-1?'เสมอ':w===role?'คุณชนะ!':'เพื่อนชนะ'
  const text=(w===-1?'เสมอ':w===role?'คุณชนะ!':'เพื่อนชนะ')+` ${duo[role].name} ${S.hp[role]} ต่อ ${duo[1-role].name} ${S.hp[1-role]}`;setTimeout(()=>{if(dead||round!==r||phase!=='end')return;duo.forEach(calm);panel('choose');people();tell();say(text+(control==='camera'?' · ตั้งการ์ดค้างไว้เพื่อชกอีกครั้ง':''));maybeStart()},2800)}
function receive(m){if(dead||!m||typeof m!=='object')return;stamp=now()
  if(m.full){stop('ห้องนี้มีคนเล่นครบสองคนแล้ว');return}if(typeof m.ping==='number'){send({pong:m.ping});return}if(typeof m.pong==='number'){const d=now()-m.pong;if(d>=0&&d<60000)ping=Math.round(ping?ping*.7+d*.3:d);return}
  if(m.st){if(m.r===round&&['pick','cam','ready'].includes(m.st)){theirs=m.st;theirPair=typeof m.pair==='string'?m.pair:'';if(valid(m.ch)&&phase!=='fight'&&picks[1-role]!==m.ch){picks[1-role]=m.ch;pair()}if(phase==='choose')people();maybeStart()}return}
  if(role===1&&m.start===round+1&&mine==='ready'&&pairDone===cur()&&duo.length===2){begin();return}
  if(m.id!==round||phase!=='fight')return;if(m.b){pose(1-role,unpackBody(m.b));return}
  if(role===0){if(typeof m.k==='string')accept(1,m.k,m.c===1);return}
  if(MOVES.includes(m.move)){show(0,m.move,m.c===1);return}
  if(validBeat(m)){S.ms=m.ms;S.hp=m.hp;S.done=m.done===true;seen=now();impact(validHits(m.hits));hud();if(S.done)finish()}}
let last=now();function loop(){requestAnimationFrame(loop);const u=now(),d=Math.min(250,u-last);last=u;if(phase==='choose'&&mine!=='cam'){const K=pool.get('kido'),R=pool.get('rokko'),tall=innerWidth<innerHeight;if(K&&R){for(const x of ['kido*','rokko*'])if(pool.get(x))visible(pool.get(x),false);const t=Math.min(.05,d/1000);lineup(K,R,picks[role],cam,t,tall?{fh:.42,oy:.27}:{fw:.47,fh:.9,ox:.26});for(const f of [K,R])floor(f);arena.clear(cam.position);arena.update(t);fx.update(t,cam);ren.render(scene,cam)}return}
  if(phase!=='fight'&&phase!=='end')return
  if(phase==='fight'){if(role===0){const hits=advance(S,d);if(u-beat>50||hits.length||S.done){beat=u;send({id:round,ms:S.ms,hp:S.hp,done:S.done,hits})}impact(hits);hud();if(S.done)finish()}else{if(u-seen>6000)return stop('เพื่อนหยุดตอบสนอง '+HELP);S.ms=Math.min(ROUND,S.ms+d);hud()}}
  frames.push(d);if(frames.length>=100){if(frames.filter(x=>x>24).length>45&&quality<2){quality++;size()}frames=[]}draw3d(Math.min(.05,d/1000))}requestAnimationFrame(loop)
document.querySelectorAll('[data-k]').forEach(b=>{const k=b.dataset.k;b.onpointerdown=e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch{}act(k)};if(k==='guard')b.onpointerup=b.onpointercancel=()=>act('release')})
const KEYS={KeyF:'L',KeyJ:'R',Space:'guard',ArrowLeft:'left',ArrowRight:'right'};onkeydown=e=>{if(!e.repeat&&phase==='fight'&&KEYS[e.code]){e.preventDefault();act(KEYS[e.code])}};onkeyup=e=>{if(e.code==='Space')act('release')}
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(phase==='fight')stop('จบรอบเพราะออกจากหน้าเกม')}else{stamp=now();redial()}});addEventListener('pagehide',()=>{try{peer?.destroy()}catch{}tracker?.stop()});for(const n of ['gesturestart','contextmenu'])document.addEventListener(n,e=>e.preventDefault())
window.duel={get phase(){return phase},get S(){return S},get ping(){return ping},get role(){return role},get tracker(){return tracker},get duo(){return duo},get picks(){return picks},get pairs(){return [pairDone,theirPair]},view,act,get mine(){return mine},get theirs(){return theirs},get peer(){return peer}}
const tag=location.hash.slice(1).toUpperCase();if(tag==='NEW'){history.replaceState(null,'',location.pathname);open(true)}else if(/^[A-Z0-9]{6}$/.test(tag)){$('pin').value=tag;open(false)}
