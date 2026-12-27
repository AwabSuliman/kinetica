import test from 'node:test';import assert from 'node:assert/strict';
import {forward,inverse,dist,collision,Simulator,HOME,OBSTACLE,jointPathClear,planJointRoute} from '../src/robot.js';
test('FK round-trips reachable positions',()=>{for(let x=-1;x<=1;x+=.25)for(let y=.2;y<1.8;y+=.25)for(let z=.4;z<1.6;z+=.25){const p={x,y,z},r=inverse(p);if(!r.projected)assert.ok(dist(forward(r.q)[2],p)<1e-9);}});
test('unreachable and degenerate targets remain finite',()=>{for(const p of [{x:8,y:9,z:7},{x:0,y:.48,z:0}]){const r=inverse(p);assert.ok(r.projected);assert.ok(Object.values(r.q).every(Number.isFinite));}});
test('home is clear; obstacle endpoint is blocked',()=>{assert.equal(collision(inverse(HOME).q),null);assert.equal(collision(inverse({x:OBSTACLE.x,y:.2,z:OBSTACLE.z}).q),'Keep-out zone');});
test('motion does not enter forbidden pose',()=>{const s=new Simulator();s.setTarget({x:OBSTACLE.x,y:.2,z:OBSTACLE.z});for(let i=0;i<500;i++){s.tick(1/60);assert.equal(collision(s.q),null);}assert.ok(s.rejections>0);});
test('sorting demo places all three parts',()=>{const s=new Simulator();s.startDemo();for(let i=0;i<3600&&s.demo;i++)s.tick(1/60);assert.equal(s.demo,null);assert.equal(s.blocks.filter(b=>b.placed).length,3);assert.equal(s.gripFailures,0);});

const detourTarget={x:-1.6,y:.18,z:.25};
test('planner returns a checked detour for a clear goal behind the obstacle',()=>{
  const start=inverse(HOME).q,goal=inverse(detourTarget).q;
  assert.equal(collision(goal),null);
  assert.equal(jointPathClear(start,goal),false);
  const route=planJointRoute(start,goal);
  assert.equal(route.length,2);
  assert.deepEqual(route.at(-1),goal);
  assert.ok(jointPathClear(start,route[0]));
  assert.ok(jointPathClear(route[0],goal));
});
test('detour reaches target without exceeding joint speeds or entering a forbidden pose',()=>{
  for(const hz of [30,60,120]){
    const s=new Simulator();s.setTarget(detourTarget);let detoured=false;
    for(let i=0;i<hz*10&&dist(s.tip,detourTarget)>1e-6;i++){
      const before=s.q;s.tick(1/hz);
      for(const k of Object.keys(before))assert.ok(Math.abs(s.q[k]-before[k])<=2.5/hz+1e-9);
      assert.equal(collision(s.q),null);
      detoured||=s.route.length>0;
    }
    assert.ok(detoured);
    assert.ok(dist(s.tip,detourTarget)<1e-6);
    assert.equal(s.blocked,null);
    assert.equal(s.route.length,0);
  }
});
test('planner refuses a colliding goal and direct route stays single-segment',()=>{
  const start=inverse(HOME).q;
  assert.equal(planJointRoute(start,inverse({x:OBSTACLE.x,y:.2,z:OBSTACLE.z}).q),null);
  const goal=inverse({x:.6,y:1.2,z:1.1}).q;
  assert.deepEqual(planJointRoute(start,goal),[goal]);
});
test('new target cancels an in-progress detour; invalid tick does not corrupt pose',()=>{
  const s=new Simulator();s.setTarget(detourTarget);
  for(let i=0;i<600&&!s.route.length;i++)s.tick(1/60);
  assert.ok(s.route.length);
  s.setTarget(HOME);assert.equal(s.route.length,0);
  const before={...s.q};
  s.tick(NaN);s.tick(-1);assert.deepEqual(s.q,before);
  for(let i=0;i<600;i++){s.tick(1/60);assert.equal(collision(s.q),null);}
  assert.ok(dist(s.tip,HOME)<1e-6);
});
