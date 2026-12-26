const VERSION='0.10.21';
const BASE='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@'+VERSION;
const MODEL='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function interpret(landmarks, state, alpha=.25){
  if(!landmarks||landmarks.length!==21)return null;
  const palm=d(landmarks[0],landmarks[9]);
  const ratio=d(landmarks[4],landmarks[8])/Math.max(palm,.025);
  // Hysteresis prevents repetitive toggling near the pinch threshold.
  const closed=state.closed?ratio<.44:ratio<.30;
  const center=landmarks[9];
  const raw={x:(.5-center.x)*3.8,y: .18+(1-center.y)*1.95,z: Math.max(.35,Math.min(1.95,1.10+(palm-state.baseline)*6))};
  const point=state.point?Object.fromEntries(Object.keys(raw).map(k=>[k,state.point[k]+alpha*(raw[k]-state.point[k])])):raw;
  return {point,closed,ratio,palm};
}
export async function openVision(video){
  if(!navigator.mediaDevices?.getUserMedia)throw new Error('Camera needs localhost or HTTPS.');
  const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:'user'},audio:false});
  let detector;
  try{
    video.srcObject=stream;await video.play();
    const {HandLandmarker,FilesetResolver}=await import(BASE+'/vision_bundle.mjs');
    const files=await FilesetResolver.forVisionTasks(BASE+'/wasm');
    detector=await HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:MODEL,delegate:'CPU'},runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.6,minHandPresenceConfidence:.6,minTrackingConfidence:.6});
    return {stream,detector,close(){stream.getTracks().forEach(t=>t.stop());detector.close();video.srcObject=null;}};
  }catch(error){stream.getTracks().forEach(t=>t.stop());video.srcObject=null;detector?.close();throw error;}
}
const LINKS=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
export function drawLandmarks(canvas,landmarks){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;c.clearRect(0,0,w,h);if(!landmarks)return;
  const p=i=>[(1-landmarks[i].x)*w,landmarks[i].y*h];
  c.lineWidth=2;c.strokeStyle='#55f0d0';for(const [a,b] of LINKS){c.beginPath();c.moveTo(...p(a));c.lineTo(...p(b));c.stroke();}
  for(let i=0;i<21;i++){c.fillStyle=i===4||i===8?'#ffb65d':'#c8fff2';c.beginPath();c.arc(...p(i),i===4||i===8?4:2.5,0,Math.PI*2);c.fill();}
}
