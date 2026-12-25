// 1v1 rules, run only on the room owner's phone; the other phone shows the results it receives. Pure logic, no page or network. Based on Nova's KB-03 prototype.
export const ROUND=60000,MOVES=['L','R','guard','release','left','right'],COOL={L:340,R:455,left:570,right:570},DAMAGE={L:5,R:8}
const LAND={L:130,R:190} // same moment the glove arrives in the jab and cross clips; a camera punch starts at the drive phase and lands after 80 ms
export const fresh=id=>({id,ms:-3000,hp:[100,100],guard:[false,false],open:[0,0],evade:[0,0],cool:[0,0],pending:[],done:false})
export function input(s,i,k,cam=false){
  if(s.done||s.ms<0||s.ms>=ROUND||!MOVES.includes(k))return false
  if(k==='guard'||k==='release'){s.guard[i]=k==='guard';return true}
  if(s.ms<s.cool[i])return false
  s.cool[i]=s.ms+COOL[k];if(k==='left'||k==='right')s.evade[i]=s.ms+405;else{s.open[i]=s.ms+320;s.pending.push({i,hand:k,at:s.ms+(cam?80:LAND[k]),damage:DAMAGE[k]})}return true} // a punching hand cannot also guard
export function advance(s,d){
  if(s.done)return [];s.ms=Math.min(ROUND,s.ms+d);const hits=[]
  s.pending=s.pending.filter(p=>{if(p.at>s.ms)return true;const j=1-p.i,n=s.evade[j]>p.at?0:s.guard[j]&&s.open[j]<=p.at?1:p.damage;s.hp[j]=Math.max(0,s.hp[j]-n);hits.push([j,n,p.hand]);return false})
  s.done=s.ms>=ROUND||s.hp.includes(0);return hits}
export const winner=hp=>hp[0]===hp[1]?-1:hp[0]>hp[1]?0:1
// Everything from the other phone is checked before use.
const num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b
export const validBeat=m=>Array.isArray(m.hp)&&m.hp.length===2&&m.hp.every(v=>num(v,0,100))&&num(m.ms,-3000,ROUND)
export const validHits=h=>Array.isArray(h)?h.slice(0,8).filter(v=>Array.isArray(v)&&(v[0]===0||v[0]===1)&&num(v[1],0,20)&&(v[2]==='L'||v[2]==='R')):[]
export const packBody=s=>[...[0,1].flatMap(i=>{const a=s.arms?.[i];return a?.ok?[1,a.x,a.y,a.z]:[0,0,0,0]}),s.yaw||0,s.dodge?0:s.lean||0,s.dodge?0:s.duck||0].map(v=>Math.round(v*100))
export function unpackBody(b){if(!Array.isArray(b)||b.length!==11||!b.every(v=>num(v,-400,400)))return null;const v=b.map(x=>x/100),c=(x,a,z)=>Math.max(a,Math.min(z,x));return {arms:[0,4].map(o=>({ok:v[o]===1,x:v[o+1],y:v[o+2],z:v[o+3]})),yaw:v[8],lean:c(v[9],-1,1),duck:c(v[10],0,1)}}
