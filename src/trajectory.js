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
export function parseTrajectory(json){
 const data=JSON.parse(json);
 if(data?.format!=='kinetica-trajectory'||data.version!==TRAJECTORY_VERSION||data.units!=='meters-radians-seconds')throw new Error('Unsupported trajectory format');
 if(!Array.isArray(data.frames)||!data.frames.length||data.frames.length>MAX_FRAMES)throw new Error('Invalid frame count');
 let previous=-1;
 return data.frames.map((f,i)=>{
  if(!Number.isFinite(f.t)||f.t<0||(i===0&&f.t!==0)||f.t<=previous||!finite(f.q,joints)||!finite(f.target,axes)||typeof f.grip!=='boolean'||!Array.isArray(f.blocks)||f.blocks.length!==3)throw new Error('Invalid trajectory frame '+i);
  if(!f.blocks.every((b,j)=>finite(b,axes)&&b.id===initialBlocks()[j].id&&typeof b.placed==='boolean'))throw new Error('Invalid parts in frame '+i);
  if(f.held!==null&&!f.blocks.some(b=>b.id===f.held))throw new Error('Invalid payload in frame '+i);
  previous=f.t;
  return {t:f.t,q:blend(f.q,f.q,joints,0),target:blend(f.target,f.target,axes,0),grip:f.grip,held:f.held,blocked:typeof f.blocked==='string'?f.blocked:null,
   route:Array.isArray(f.route)&&f.route.length<=2&&f.route.every(q=>finite(q,joints))?f.route.map(q=>blend(q,q,joints,0)):[],
   blocks:f.blocks.map(b=>({...initialBlocks().find(p=>p.id===b.id),...Object.fromEntries(axes.map(k=>[k,b[k]])),placed:b.placed}))};
 });
}
// Find the last frame at or before the playhead. Discrete events take effect at frame boundaries.
export function sampleTrajectory(frames,time){
 if(!frames.length)return null;
 const t=Math.max(0,Math.min(time,frames.at(-1).t));
 let lo=0,hi=frames.length-1;
 while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(frames[mid].t<=t)lo=mid;else hi=mid-1;}
 const a=frames[lo],b=frames[Math.min(lo+1,frames.length-1)],u=b.t===a.t?0:(t-a.t)/(b.t-a.t);
 return {...a,t,q:blend(a.q,b.q,joints,u),target:blend(a.target,b.target,axes,u),
  blocks:a.blocks.map((p,i)=>p.placed!==b.blocks[i].placed?copy(p):{...p,...blend(p,b.blocks[i],axes,u)})};
}
export function trajectoryView(frames,time){
 const f=sampleTrajectory(frames,time);if(!f)return null;
 let lo=0,hi=frames.length-1;
 while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(frames[mid].t<=f.t)lo=mid;else hi=mid-1;}
 const tip=forward(f.q)[2],path=frames.slice(Math.max(0,lo-89),lo+1).map(p=>forward(p.q)[2]);
 return {...f,tip,path,elapsed:f.t,projected:false,route:[]};
}
export class ReplayClock{
 constructor(){this.time=0;this.speed=1;this.playing=false;}
 seek(time,duration){this.time=Math.max(0,Math.min(duration,Number.isFinite(time)?time:0));}
 advance(dt,duration){if(!this.playing||!Number.isFinite(dt)||dt<=0)return;this.seek(this.time+dt*this.speed,duration);if(this.time>=duration)this.playing=false;}
 play(duration){if(this.time>=duration)this.time=0;this.playing=duration>0;}
}
