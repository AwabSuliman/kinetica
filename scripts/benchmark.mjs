import {performance} from 'node:perf_hooks';
import {Simulator,forward,inverse,dist,collision} from '../src/robot.js';
let seed=4271;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
const errors=[];const start=performance.now();
for(let i=0;i<10000;i++){
 const p={x:random()*2-1,y:random()*1.6+.2,z:random()*1.35+.25};
 const result=inverse(p);if(!result.projected)errors.push(dist(p,forward(result.q)[2]));
}
const elapsed=performance.now()-start;
console.log(JSON.stringify({ik:{reachableSamples:errors.length,maxErrorMeters:Math.max(...errors),meanErrorMeters:errors.reduce((a,b)=>a+b,0)/errors.length,wallClockMs:+elapsed.toFixed(3)},sorting:[30,60,120].map(hz=>{
 const s=new Simulator();s.startDemo();for(let i=0;i<hz*60&&s.demo;i++)s.tick(1/hz);return {tickHz:hz,placed:s.blocks.filter(b=>b.placed).length,completed:!s.demo,simulatedSeconds:+s.elapsed.toFixed(3),graspMisses:s.gripFailures,collisionInterventions:s.rejections};
}),detour:[30,60,120].map(hz=>{
 const s=new Simulator(),target={x:-1.6,y:.18,z:.25};s.setTarget(target);
 let detoured=false,unsafeSamples=0;
 for(let i=0;i<hz*10&&dist(s.tip,target)>1e-6;i++){
  s.tick(1/hz);detoured||=s.route.length>0;if(collision(s.q))unsafeSamples++;
 }
 return {tickHz:hz,detoured,unsafeSamples,errorMeters:dist(s.tip,target),simulatedSeconds:+s.elapsed.toFixed(3)};
})},null,2));
