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
