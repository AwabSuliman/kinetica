import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulator} from '../src/robot.js';
import {captureFrame} from '../src/trajectory.js';
import {trajectorySegments,trajectoryEvents,summarizeTrajectory,adjacentEvent} from '../src/trajectoryAnalysis.js';

function fixture(){
 const sim=new Simulator();
 const first=captureFrame(sim,0);
 const second={...captureFrame(sim,1),grip:true,held:'A'};
 const cut={...captureFrame(sim,2),cut:true,q:{...sim.q,yaw:sim.q.yaw+.5}};
 return [first,second,cut];
}
test('segments end before the next cut',()=>{
 assert.deepEqual(trajectorySegments(fixture()),[
  {index:0,start:0,end:1},{index:2,start:2,end:2}
 ]);
 assert.deepEqual(trajectorySegments([]),[]);
});
test('events combine simultaneous changes and navigation skips current time',()=>{
 const events=trajectoryEvents(fixture());
 assert.match(events[1].label,/Gripper closed.*Picked up A/);
 assert.equal(adjacentEvent(events,1,1).time,2);
 assert.equal(adjacentEvent(events,1,-1).time,0);
 assert.equal(adjacentEvent(events,2,1),null);
 assert.equal(adjacentEvent(events,0,-1),null);
});
test('summary excludes teleport distance across cuts',()=>{
 const frames=fixture(),summary=summarizeTrajectory(frames);
 assert.equal(summary.distance,0);
 assert.equal(summary.segments,2);
 assert.ok(summary.maxError>=summary.meanError);
 assert.deepEqual(summarizeTrajectory([]),{duration:0,segments:0,distance:0,meanError:0,maxError:0});
});
