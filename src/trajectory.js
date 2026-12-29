import {forward,initialBlocks} from './robot.js';

export const TRAJECTORY_VERSION=1;
export const MAX_FRAMES=18000;
const axes=['x','y','z'],joints=['yaw','shoulder','elbow'];
const copy=p=>({...p});
const finite=(p,keys)=>p&&keys.every(k=>Number.isFinite(p[k]));
const lerp=(a,b,t)=>a+(b-a)*t;
const blend=(a,b,keys,t)=>Object.fromEntries(keys.map(k=>[k,lerp(a[k],b[k],t)]));
export function captureFrame(sim,time){
 return {t:time,q:copy(sim.q),target:copy(sim.target),grip:sim.grip,held:sim.held,
  blocked:sim.blocked,route:(sim.route||[]).map(copy),blocks:sim.blocks.map(copy)};
}
export class TrajectoryRecorder{
 constructor(){this.frames=[];this.recording=false;this.startTime=0;}
 start(sim){this.frames=[];this.startTime=sim.elapsed;this.recording=true;this.capture(sim,true);}
 capture(sim,force=false){
  if(!this.recording)return;
  const t=Math.max(0,sim.elapsed-this.startTime),last=this.frames.at(-1);
  const event=last&&(last.grip!==sim.grip||last.held!==sim.held||last.blocked!==sim.blocked||JSON.stringify(last.route)!==JSON.stringify(sim.route||[]));
  if(!force&&!event&&last&&t-last.t<.1)return;
  if(last&&t<=last.t)this.frames[this.frames.length-1]=captureFrame(sim,last.t);
  else if(this.frames.length<MAX_FRAMES)this.frames.push(captureFrame(sim,t));
  if(this.frames.length>=MAX_FRAMES)this.recording=false;
 }
 stop(sim){this.capture(sim,true);this.recording=false;return this.frames;}
}
export function encodeTrajectory(frames){
 return JSON.stringify({format:'kinetica-trajectory',version:TRAJECTORY_VERSION,units:'meters-radians-seconds',frames},null,2);
}
