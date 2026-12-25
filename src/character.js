// Loads the project's own GLB characters (single skeleton, vertex-coloured) and grows real-time shell fur on them.
import * as T from '../three.js'
const cache=new Map()
export async function loadGLB(url){
  if(!cache.has(url))cache.set(url,fetch(url).then(r=>{if(!r.ok)throw Error(url+' '+r.status);return r.arrayBuffer()}).then(parse));return cache.get(url)
}
function parse(buf){
  const dv=new DataView(buf),jl=dv.getUint32(12,true),json=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,jl))),base=28+jl
  const A={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},N={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}
  const get=i=>{const a=json.accessors[i],v=json.bufferViews[a.bufferView];return new T.BufferAttribute(new A[a.componentType](buf,base+v.byteOffset,a.count*N[a.type]),N[a.type],!!a.normalized)}
  const geos=json.meshes.map(m=>{const p=m.primitives[0],g=new T.BufferGeometry();for(const [k,n] of Object.entries({POSITION:'position',NORMAL:'normal',COLOR_0:'color',TEXCOORD_0:'uv',JOINTS_0:'skinIndex',WEIGHTS_0:'skinWeight'}))g.setAttribute(n,get(p.attributes[k]));g.setIndex(get(p.indices));return {kind:json.materials[p.material].name,g}})
  return {nodes:json.nodes.slice(0,json.skins[0].joints.length),geos}
}
let strands
function strandTexture(){ // tileable 3D cellular noise: each cell is one tuft of wool
  if(strands)return strands
  const n=48,c=12,s=n/c,pts=new Float32Array(c**3*3),h=new Float32Array(c**3);let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647
  for(let i=0;i<c**3;i++){pts[i*3]=rnd();pts[i*3+1]=rnd();pts[i*3+2]=rnd();h[i]=.55+.45*rnd()}
  const d=new Uint8Array(n**3)
  for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){let m=0,q=[x/s,y/s,z/s],f=q.map(Math.floor);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let e=-1;e<2;e++){let X=f[0]+a,Y=f[1]+b,Z=f[2]+e,i=(X+c)%c+c*((Y+c)%c+c*((Z+c)%c)),r=Math.hypot(X+pts[i*3]-q[0],Y+pts[i*3+1]-q[1],Z+pts[i*3+2]-q[2]);m=Math.max(m,h[i]*(1-r*.92))}d[x+n*(y+n*z)]=Math.max(0,Math.min(1,m))*255}
  strands=new T.Data3DTexture(d,n,n,n);strands.format=T.RedFormat;strands.minFilter=strands.magFilter=T.LinearFilter;strands.wrapS=strands.wrapT=strands.wrapR=T.RepeatWrapping;strands.needsUpdate=true;return strands
}
const rim=(col,p)=>`outgoingLight += vec3(${col.join(',')})*pow(1.-saturate(dot(normalize(vNormal),normalize(vViewPosition))),${p.toFixed(1)});`
const CUT='#include <clipping_planes_fragment>\nif(uCut>.5&&(vRest.y>uCut||(vRest.y>.62*uCut&&abs(vRest.x)<.44*uCut)))discard;'
function hardMaterial(rimCol){
  const m=new T.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:1});m.defines={USE_UV:''}
  m.userData.cut={value:0};m.onBeforeCompile=s=>{s.uniforms.uFlash=m.userData.flash;s.uniforms.uCut=m.userData.cut;s.vertexShader='varying vec3 vRest;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=position;');s.fragmentShader='varying vec3 vRest;uniform float uCut;uniform float uFlash;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',CUT).replace('#include <roughnessmap_fragment>','float roughnessFactor=vUv.x;').replace('#include <opaque_fragment>',rim(rimCol,3)+'outgoingLight+=uFlash*vec3(.9,.7,.5);\n#include <opaque_fragment>')}
  m.userData.flash={value:0};return m
}
function furMaterial(shells,rimCol){
  const m=new T.MeshLambertMaterial({vertexColors:true});m.defines={USE_UV:''}
  m.userData.flash={value:0};m.userData.wind={value:new T.Vector3()};m.userData.cut={value:0}
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uStr:{value:strandTexture()},uFlash:m.userData.flash,uCut:m.userData.cut,uWind:m.userData.wind})
    s.vertexShader='attribute float shell;varying float vShell;varying vec3 vRest;uniform vec3 uWind;\n'+s.vertexShader
      .replace('#include <begin_vertex>','vec3 transformed=position;vShell=shell;vRest=position;transformed+=normal*uv.y*shell;')
      .replace('#include <project_vertex>','transformed+=(vec3(0.,-.32,0.)+uWind)*uv.y*shell*shell;\n#include <project_vertex>')
    s.fragmentShader='precision highp sampler3D;uniform sampler3D uStr;uniform float uCut;uniform float uFlash;varying float vShell;varying vec3 vRest;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',CUT)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float cl=texture(uStr,vRest*1.25).r; float st=texture(uStr,vRest*6.2+cl*.06).r;
        float hgt=st*(.62+.75*cl); if(vShell>.01&&hgt<vShell*.86+.06)discard;
        float ln=smoothstep(.0,.06,vUv.y); diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.8,.72,.62),vec3(1.16,1.13,1.08),vShell)*(.92+.2*cl),ln);`)
      .replace('#include <opaque_fragment>',rim(rimCol,2.4)+'outgoingLight+=uFlash*vec3(.9,.7,.5);\n#include <opaque_fragment>')}
  return m
}
function shellGeometry(g,n){
  const v=g.attributes.position.count,out=new T.BufferGeometry(),idx=g.index.array,uv=g.attributes.uv
  for(const [k,a] of Object.entries(g.attributes)){const arr=new a.array.constructor(a.array.length*n);for(let i=0;i<n;i++)arr.set(a.array,a.array.length*i);out.setAttribute(k,new T.BufferAttribute(arr,a.itemSize,a.normalized))}
  const sh=new Float32Array(v*n),ix=[],order=[0,n-1,...Array.from({length:n-2},(_,i)=>i+1).filter(i=>i%2),...Array.from({length:n-2},(_,i)=>i+1).filter(i=>i%2===0)],ends=[];for(const i of order){sh.fill(i/(n-1),v*i,v*(i+1));for(let q=0;q<idx.length;q+=3){if(i&&Math.max(uv.getY(idx[q]),uv.getY(idx[q+1]),uv.getY(idx[q+2]))<.0085)continue;ix.push(idx[q]+v*i,idx[q+1]+v*i,idx[q+2]+v*i)}ends.push(ix.length)}out.userData.ends=ends
  out.setAttribute('shell',new T.BufferAttribute(sh,1));out.setIndex(new T.BufferAttribute(new Uint32Array(ix),1));return out
}
function recolour(g,nodes,to){ // repaint only the leather of the gloves; stars and trim keep their colours
  const ids=new Set(nodes.flatMap((n,i)=>/^glove/.test(n.name)?[i]:[])),o=new T.BufferGeometry();for(const [k,a] of Object.entries(g.attributes))o.setAttribute(k,k==='color'?a.clone():a);o.setIndex(g.index)
  const c=o.attributes.color,j=g.attributes.skinIndex,w=g.attributes.skinWeight,t=new T.Color(to==='blue'?0x1466e8:0xd91f3c);for(let i=0;i<c.count;i++){if(!ids.has(j.getX(i))||w.getX(i)<.5)continue;const r=c.getX(i),y=c.getY(i),b=c.getZ(i);if(to==='blue'?r>.2&&r>y*4&&r>b*3:b>.2&&b>r*4&&b>y*2.5)c.setXYZ(i,t.r,t.g,t.b)}return o}
export async function createCharacter(url,{shells=12,rim:rc=[.16,.17,.3],gloves=null}={}){
  const {nodes,geos}=await loadGLB(url),bones={},list=nodes.map(n=>{const b=new T.Bone();b.name=n.name;b.position.fromArray(n.translation);bones[n.name]=b;return b})
  nodes.forEach((n,i)=>n.children?.forEach(c=>list[i].add(list[c])))
  const group=new T.Group();group.add(list[0]);group.updateMatrixWorld(true)
  const skeleton=new T.Skeleton(list),rest={};for(const b of list)rest[b.name]=b.getWorldPosition(new T.Vector3())
  const mats=[],furs=[]
  for(const {kind,g:g0} of geos){const g=gloves&&kind!=='fur'?recolour(g0,nodes,gloves):g0;const fur=kind==='fur',mat=fur?furMaterial(shells,rc):hardMaterial(rc.map(v=>v*.7)),m=new T.SkinnedMesh(fur?shellGeometry(g,shells):g,mat);m.frustumCulled=false;mats.push(mat)
    if(fur){furs.push(m);const s=new T.SkinnedMesh(g,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}));s.castShadow=true;s.frustumCulled=false;s.bind(skeleton,new T.Matrix4());group.add(s)}else m.castShadow=true
    m.receiveShadow=true;m.bind(skeleton,new T.Matrix4());group.add(m)}
  // Front of the face at (x,y) and top of the head at x, read from the model so that added marks sit on it.
  const scan=(near,axis)=>{let m=-9;for(const {g} of geos){const p=g.attributes.position;for(let i=0;i<p.count;i++)if(near(p.getX(i),p.getY(i),p.getZ(i)))m=Math.max(m,axis?p.getY(i):p.getZ(i))}return m}
  const surface=(x,y)=>scan((a,b)=>Math.hypot(a-x,b-y)<.045),crown=x=>scan((a,b,c)=>Math.hypot(a-x,c-.05)<.05&&b>rest.head.y,1)
  return {group,bones,rest,skeleton,surface,crown,fur(q){for(const m of furs){const e=m.geometry.userData.ends;m.geometry.setDrawRange(0,q>=1?Infinity:e[Math.ceil(e.length/2)])}},headless(v){for(const m of mats)m.userData.cut.value=v?rest.armL.y/.9:0},flash(v){for(const m of mats)m.userData.flash.value=v},wind(v){for(const m of mats)m.userData.wind?.value.copy(v)}}
}
