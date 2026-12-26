import test from 'node:test';import assert from 'node:assert/strict';
import {forward,inverse,dist,collision,Simulator,HOME,OBSTACLE} from '../src/robot.js';
test('FK round-trips reachable positions',()=>{for(let x=-1;x<=1;x+=.25)for(let y=.2;y<1.8;y+=.25)for(let z=.4;z<1.6;z+=.25){const p={x,y,z},r=inverse(p);if(!r.projected)assert.ok(dist(forward(r.q)[2],p)<1e-9);}});
test('unreachable and degenerate targets remain finite',()=>{for(const p of [{x:8,y:9,z:7},{x:0,y:.48,z:0}]){const r=inverse(p);assert.ok(r.projected);assert.ok(Object.values(r.q).every(Number.isFinite));}});
test('home is clear; obstacle endpoint is blocked',()=>{assert.equal(collision(inverse(HOME).q),null);assert.equal(collision(inverse({x:OBSTACLE.x,y:.2,z:OBSTACLE.z}).q),'Keep-out zone');});
test('motion does not enter forbidden pose',()=>{const s=new Simulator();s.setTarget({x:OBSTACLE.x,y:.2,z:OBSTACLE.z});for(let i=0;i<500;i++){s.tick(1/60);assert.equal(collision(s.q),null);}assert.ok(s.rejections>0);});
test('sorting demo places all three parts',()=>{const s=new Simulator();s.startDemo();for(let i=0;i<3600&&s.demo;i++)s.tick(1/60);assert.equal(s.demo,null);assert.equal(s.blocks.filter(b=>b.placed).length,3);assert.equal(s.gripFailures,0);});
