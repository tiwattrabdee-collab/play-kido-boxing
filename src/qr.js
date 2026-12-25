// Small QR encoder: byte mode, error correction M, versions 1-6 (up to 106 bytes). Runs locally, so the invite link is never sent to a QR service.
const V=[[26,10,1],[44,16,1],[70,26,1],[100,18,2],[134,24,2],[172,16,4]],EXP=[],LOG=[];for(let i=0,x=1;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&256)x^=285}
const mul=(a,b)=>a&&b?EXP[(LOG[a]+LOG[b])%255]:0
function ecc(data,n){let g=[1];for(let i=0;i<n;i++){const h=Array(g.length+1).fill(0);g.forEach((c,j)=>{h[j]^=c;h[j+1]^=mul(c,EXP[i])});g=h}const r=[...data,...Array(n).fill(0)];for(let i=0;i<data.length;i++){const f=r[i];if(f)for(let j=0;j<g.length;j++)r[i+j]^=mul(g[j],f)}return r.slice(data.length)}
const MASK=[(x,y)=>(x+y)%2,(x,y)=>y%2,x=>x%3,(x,y)=>(x+y)%3,(x,y)=>((x/3|0)+(y/2|0))%2,(x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2]
export function qr(text){
  const b=[...new TextEncoder().encode(text)],v=V.findIndex(([t,e,k])=>b.length+2<=t-e*k);if(v<0)throw Error('QR: text too long')
  const [total,ec,blocks]=V[v],cap=total-ec*blocks,bits=[],put=(x,n)=>{for(let i=n-1;i>=0;i--)bits.push(x>>i&1)};put(4,4);put(b.length,8);b.forEach(x=>put(x,8));put(0,Math.min(4,cap*8-bits.length));while(bits.length%8)bits.push(0)
  const d=[];for(let i=0;i<bits.length;i+=8)d.push(parseInt(bits.slice(i,i+8).join(''),2));for(let p=0;d.length<cap;p++)d.push(p%2?17:236)
  const len=cap/blocks,D=Array.from({length:blocks},(_,i)=>d.slice(i*len,(i+1)*len)),E=D.map(x=>ecc(x,ec)),out=[];for(let i=0;i<len;i++)D.forEach(x=>out.push(x[i]));for(let i=0;i<ec;i++)E.forEach(x=>out.push(x[i]))
  const n=21+v*4,M=Array.from({length:n},()=>Array(n).fill(0)),F=M.map(r=>r.slice()),set=(x,y,k)=>{if(x>=0&&y>=0&&x<n&&y<n){M[y][x]=+k;F[y][x]=1}}
  for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
  for(const [cx,cy] of [[3,3],[n-4,3],[3,n-4]])for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){const r=Math.max(Math.abs(x),Math.abs(y));set(cx+x,cy+y,r!==2&&r!==4)}
  if(v)for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)set(n-7+x,n-7+y,Math.max(Math.abs(x),Math.abs(y))!==1)
  const format=m=>{let r=m;for(let i=0;i<10;i++)r=r<<1^(r>>9)*0x537;const f=(m<<10|r)^0x5412,g=i=>f>>i&1;for(let i=0;i<6;i++)set(8,i,g(i));set(8,7,g(6));set(8,8,g(7));set(7,8,g(8));for(let i=9;i<15;i++)set(14-i,8,g(i));for(let i=0;i<8;i++)set(n-1-i,8,g(i));for(let i=8;i<15;i++)set(8,n-15+i,g(i));set(8,n-8,1)}
  format(0);let k=0;for(let r=n-1;r>0;r-=2){if(r===6)r=5;for(let q=0;q<n;q++)for(let j=0;j<2;j++){const x=r-j,y=(r+1&2)===0?n-1-q:q;if(!F[y][x]){M[y][x]=k<total*8?out[k>>3]>>(7-(k&7))&1:0;k++}}}
  let best=null,low=1e9;for(let m=0;m<8;m++){const base=M.map(r=>r.slice());for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(!F[y][x]&&!MASK[m](x,y))M[y][x]^=1;format(m)
    let s=0,dark=0;for(let a=0;a<n;a++)for(const at of [i=>M[a][i],i=>M[i][a]]){let run=1;for(let i=1;i<=n;i++)if(i<n&&at(i)===at(i-1))run++;else{if(run>4)s+=run-2;run=1}for(let i=0;i<n-6;i++)if([1,0,1,1,1,0,1].every((c,j)=>at(i+j)===c))s+=20}
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){dark+=M[y][x];if(x&&y&&M[y][x]===M[y][x-1]&&M[y][x]===M[y-1][x]&&M[y][x]===M[y-1][x-1])s+=3}s+=Math.floor(Math.abs(dark/n/n-.5)*20)*10
    if(s<low){low=s;best=M.map(r=>r.slice())}M.forEach((r,y)=>r.splice(0,n,...base[y]))}
  return best}
export function drawQR(canvas,text,scale=8){const m=qr(text),n=m.length+8,x=canvas.getContext('2d');canvas.width=canvas.height=n*scale;x.fillStyle='#fff';x.fillRect(0,0,n*scale,n*scale);x.fillStyle='#140a3a';m.forEach((r,j)=>r.forEach((c,i)=>{if(c)x.fillRect((i+4)*scale,(j+4)*scale,scale,scale)}))}
