import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulator,HOME,dist,inverse,forward} from '../src/robot.js';
import {TrajectoryRecorder,ReplayClock,encodeTrajectory,parseTrajectory,sampleTrajectory,trajectoryView,trajectoryStatus} from '../src/trajectory.js';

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

test('imported replay reports its own frame count and duration',()=>{
 const live=new TrajectoryRecorder(),sim=new Simulator();live.start(sim);live.stop(sim);
 const imported=new TrajectoryRecorder();imported.start(sim);
 sim.tick(.08);imported.stop(sim);
 const frames=parseTrajectory(encodeTrajectory(imported.frames)),clock=new ReplayClock();
 clock.seek(.04,.08);
 assert.deepEqual(trajectoryStatus(live,{frames,clock}),{
  recording:false,frames:2,duration:.08,replaying:true,playing:false,time:.04,speed:1
 });
 assert.equal(trajectoryStatus(live,null).duration,0);
});

test('held blocks follow the interpolated endpoint and release only at the recorded event',()=>{
 const s=new Simulator(),r=new TrajectoryRecorder();
 s.q=inverse(s.blocks[0]).q;s.tip=forward(s.q)[2];s.setGrip(true);
 r.start(s);s.tick(.08);s.q={...s.q,yaw:s.q.yaw+.2};s.tip=forward(s.q)[2];
 s.setGrip(false);r.stop(s);
 const frames=parseTrajectory(encodeTrajectory(r.frames)),mid=trajectoryView(frames,.04);
 assert.equal(mid.held,'A');
 assert.ok(dist(mid.blocks[0],mid.tip)<1e-10);
 const end=trajectoryView(frames,.08);
 assert.equal(end.held,null);assert.equal(end.blocks[0].y,.18);
 assert.equal(end.blocks[0].x,s.blocks[0].x);
});

test('an unheld part does not drift before its grasp event',()=>{
 const s=new Simulator(),r=new TrajectoryRecorder();r.start(s);
 const part={...s.blocks[0]};
 s.tick(.08);s.held='A';s.grip=true;Object.assign(s.blocks[0],{x:1,y:.5,z:1});r.stop(s);
 assert.deepEqual(sampleTrajectory(r.frames,.04).blocks[0],part);
});

test('demo reset preserves earlier frames without blending or drawing across the cut',()=>{
 const s=new Simulator(),r=new TrajectoryRecorder();r.start(s);
 s.setTarget({x:.8,y:1.4,z:1.2});
 for(let i=0;i<60;i++){s.tick(1/60);r.capture(s);}
 r.capture(s,true);const previous=r.frames.at(-1);
 s.startDemo();r.resetSegment(s);const cut=r.frames.at(-1);
 const frames=parseTrajectory(encodeTrajectory(r.frames));
 assert.equal(cut.cut,true);assert.ok(cut.t>previous.t);
 const before=trajectoryView(frames,(previous.t+cut.t)/2),after=trajectoryView(frames,cut.t);
 assert.deepEqual(before.q,previous.q);assert.deepEqual(after.q,cut.q);
 assert.equal(after.path.length,1);
 assert.equal(after.samples.length,1);
 s.tick(.08);r.stop(s);assert.ok(r.frames.at(-1).t>cut.t);
});

test('replay retains detour status and derives endpoint error samples',()=>{
 const s=new Simulator(),r=new TrajectoryRecorder();
 s.route=[{...s.q}];r.start(s);s.tick(.08);r.stop(s);
 const frames=parseTrajectory(encodeTrajectory(r.frames)),view=trajectoryView(frames,0);
 assert.deepEqual(view.route,frames[0].route);
 assert.equal(view.samples[0].error,dist(view.tip,view.target));
 assert.equal(view.rejections,null);assert.equal(view.projected,null);
});

test('rejects malformed and physically extreme imported geometry',()=>{
 const s=new Simulator(),r=new TrajectoryRecorder();r.start(s);
 for(const corrupt of [
  f=>f.q.yaw=1e100,f=>f.target.y=1e100,f=>f.blocks[0].z=1e100,
  f=>f.route=[{yaw:1e100,shoulder:0,elbow:0}],f=>f.held='A',f=>f.cut='true'
 ]){
  const data=JSON.parse(encodeTrajectory(r.frames));corrupt(data.frames[0]);
  assert.throws(()=>parseTrajectory(JSON.stringify(data)),/Invalid/);
 }
});
