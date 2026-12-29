import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulator,HOME,dist} from '../src/robot.js';
import {TrajectoryRecorder,ReplayClock,encodeTrajectory,parseTrajectory,sampleTrajectory,trajectoryView} from '../src/trajectory.js';

test('recording captures initial and final poses and round trips',()=>{
 const s=new Simulator(),r=new TrajectoryRecorder();r.start(s);
 s.setTarget({x:.7,y:1.2,z:1.3});
 for(let i=0;i<120;i++){s.tick(1/60);r.capture(s);}
 const frames=r.stop(s),decoded=parseTrajectory(encodeTrajectory(frames));
 assert.equal(decoded[0].t,0);assert.ok(decoded.length>10);
 assert.ok(Math.abs(decoded.at(-1).t-2)<1e-9);
 assert.deepEqual(decoded.at(-1).q,s.q);
 assert.ok(dist(trajectoryView(decoded,decoded.at(-1).t).tip,s.tip)<1e-9);
});
test('recording retains gripper changes between periodic samples',()=>{
 const s=new Simulator(),r=new TrajectoryRecorder();r.start(s);
 s.tick(.01);s.setGrip(true);r.capture(s);
 assert.equal(r.frames.at(-1).grip,true);
});
test('replay interpolates joints and keeps discrete events at boundaries',()=>{
 const s=new Simulator(),r=new TrajectoryRecorder();r.start(s);
 s.tick(.05);s.q={...s.q,yaw:s.q.yaw+.4};s.setGrip(true);r.stop(s);
 const mid=sampleTrajectory(r.frames,.025);
 assert.ok(Math.abs(mid.q.yaw-r.frames[0].q.yaw-.2)<1e-9);
 assert.equal(mid.grip,false);assert.equal(sampleTrajectory(r.frames,.05).grip,true);
});
test('invalid files are rejected',()=>{
 const s=new Simulator(),r=new TrajectoryRecorder();r.start(s);
 const data=JSON.parse(encodeTrajectory(r.frames));data.frames[0].q.yaw=null;
 assert.throws(()=>parseTrajectory(JSON.stringify(data)));
 assert.throws(()=>parseTrajectory('{}'));
});
test('replay clock seeks, scales speed and stops at the end',()=>{
 const c=new ReplayClock();c.speed=2;c.play(3);c.advance(.5,3);
 assert.equal(c.time,1);c.seek(2.9,3);c.advance(.1,3);
 assert.equal(c.time,3);assert.equal(c.playing,false);c.play(3);assert.equal(c.time,0);
 c.seek(-1,3);assert.equal(c.time,0);
});
