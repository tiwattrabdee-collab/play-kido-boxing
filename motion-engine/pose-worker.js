// Classic worker: keeps pose inference off the render thread. Frames are analysed in memory and closed at once; nothing is stored or sent.
let model
onmessage=async e=>{let d=e.data
  if(d.init){try{const {PoseLandmarker,FilesetResolver}=await import(d.bundle);const files=await FilesetResolver.forVisionTasks(d.wasm)
      const make=delegate=>PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:d.model,delegate},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.5,minTrackingConfidence:.5})
      let used=d.delegate;try{model=await make(used)}catch(x){if(used==='CPU')throw x;used='CPU';model=await make(used)}postMessage({ready:true,delegate:used})}catch(x){postMessage({error:String(x?.message||x)})}return}
  if(d.frame){let t0=performance.now(),r=null,err=null;try{r=model.detectForVideo(d.frame,d.t)}catch(x){err=String(x?.message||x)}d.frame.close();postMessage({result:r&&{img:r.landmarks[0]||null,world:r.worldLandmarks[0]||null},err,t:d.t,cap:d.cap,ms:performance.now()-t0})}
}
