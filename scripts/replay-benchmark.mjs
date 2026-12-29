import {Simulator,dist} from '../src/robot.js';
import {TrajectoryRecorder,parseTrajectory,encodeTrajectory,trajectoryView,ReplayClock} from '../src/trajectory.js';
const sim=new Simulator(),rec=new TrajectoryRecorder();sim.startDemo();rec.start(sim);
for(let i=0;i<3600&&sim.demo;i++){sim.tick(1/60);rec.capture(sim);}
const frames=parseTrajectory(encodeTrajectory(rec.stop(sim))),duration=frames.at(-1).t;
console.log(JSON.stringify({frames:frames.length,duration,replay:[30,60,120].map(hz=>{
 const clock=new ReplayClock();clock.play(duration);
 let steps=0;
 while(clock.playing&&steps<1e6){clock.advance(1/hz,duration);steps++;}
 return {hz,steps,finalTime:clock.time,finalErrorMeters:dist(trajectoryView(frames,clock.time).tip,sim.tip)};
})},null,2));
