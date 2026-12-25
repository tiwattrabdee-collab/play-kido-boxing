// Camera -> worker -> recognizer. Always analyses only the newest frame; falls back to the main thread when a worker is unavailable.
import {Recognizer} from './recognizer.js'
export class CameraTracker{
  constructor(video,{bundle,wasm,model,options}={}){this.video=video;this.files={bundle,wasm,model};this.options=options;this.rec=new Recognizer(options,e=>this.onevent?.(e));this.stats={fps:0,infer:0,age:0,mode:'',delegate:'',samples:[]};this.id=0}
  async start(){
    let id=++this.id,st=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:60}},audio:false})
    if(id!==this.id){st.getTracks().forEach(t=>t.stop());return false}
    this.stream=st;st.getVideoTracks()[0].onended=()=>this.onended?.();this.video.srcObject=st;await this.video.play();this.onstatus?.('model');await this.load();if(id!==this.id)return false
    this.rec.reset();this.busy=false;this.loop(id);return true}
  async load(){if(this.detect)return
    try{await this.loadWorker()}catch(e){this.worker?.terminate();this.worker=null;this.stats.workerError=String(e.message||e)
      const {PoseLandmarker,FilesetResolver}=await import(this.files.bundle);const m=await PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(this.files.wasm),{baseOptions:{modelAssetPath:this.files.model},runningMode:'VIDEO',numPoses:1});this.stats.mode='main';this.stats.delegate='CPU'
      this.detect=(cap)=>{let t0=performance.now(),r=m.detectForVideo(this.video,t0);this.receive({img:r.landmarks[0],world:r.worldLandmarks[0]},cap,performance.now()-t0)}}}
  loadWorker(){return new Promise((ok,no)=>{if(!window.Worker||!window.createImageBitmap)return no(Error('no worker'));let w=this.worker=new Worker(new URL('./pose-worker.js',import.meta.url)),to=setTimeout(()=>no(Error('worker timeout')),25000)
    w.onerror=e=>{clearTimeout(to);no(Error(e.message||'worker error'))}
    w.onmessage=e=>{let d=e.data;if(d.ready){clearTimeout(to);this.stats.mode='worker';this.stats.delegate=d.delegate;this.detect=async(cap)=>{let f=await createImageBitmap(this.video);w.postMessage({frame:f,t:performance.now(),cap},[f])};ok()}else if(d.error){clearTimeout(to);no(Error(d.error))}else{if(d.err){this.stats.workerError=d.err;this.busy=false}else this.receive(d.result,d.cap,d.ms)}}
    w.postMessage({init:true,...this.files,delegate:'OffscreenCanvas'in window?'GPU':'CPU'})})}
  loop(id){if(id!==this.id)return
    const next=()=>this.video.requestVideoFrameCallback?this.video.requestVideoFrameCallback(()=>this.loop(id)):requestAnimationFrame(()=>this.loop(id))
    if(this.busy)this.fresh=true
    if(!this.paused&&!this.busy&&this.video.readyState>=2&&this.video.currentTime!==this.vt){this.vt=this.video.currentTime;this.busy=true;this.fresh=false;Promise.resolve(this.detect(performance.now())).catch(e=>{this.busy=false;this.stats.workerError=String(e)})}
    next()}
  receive(r,cap,ms){this.busy=false;let n=performance.now(),s=this.stats;if(this.rt){let f=1000/(n-this.rt);s.fps+=(f-s.fps)*.1}this.rt=n;s.infer+=(ms-s.infer)*.1;s.age+=(n-cap-s.age)*.1;s.samples.push(n-cap);if(s.samples.length>600)s.samples.shift()
    this.img=r.img;this.cap=cap;this.rec.push(r.img,r.world,cap/1000);this.onframe?.(this.rec.state,r.img)
    if(this.fresh&&this.stream&&!this.busy&&this.video.currentTime!==this.vt){this.fresh=false;this.busy=true;this.vt=this.video.currentTime;Promise.resolve(this.detect(performance.now())).catch(e=>{this.busy=false;this.stats.workerError=String(e)})}}
  get state(){let s=this.rec.state;if(performance.now()-(this.rt||0)>700)s.tracked=false;return s}
  stop(){this.id++;this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;this.video.srcObject=null;this.rec.reset()}
}
