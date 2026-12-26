import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultCamera,cameraBasis,projectPoint,unprojectAtHeight,orbit,pan,zoom,dot} from '../src/camera.js';
test('camera projection and plane intersection round-trip',()=>{
 const c=defaultCamera();
 for(const [x,y,z] of [[0,.4,1],[1,1.1,.5],[-.9,1.5,1.7]]){
  const [sx,sy]=projectPoint([x,y,z],c,1200,650);
  const p=unprojectAtHeight(sx,sy,y,c,1200,650);
  assert.ok(Math.hypot(x-p.x,y-p.y,z-p.z)<1e-9);
 }
});
test('camera basis is orthogonal and orbit is bounded',()=>{
 const c=defaultCamera();orbit(c,100,-10000);
 assert.ok(c.pitch>=.16);
 const b=cameraBasis(c);
 assert.ok(Math.abs(dot(b.right,b.up))<1e-10);
 assert.ok(Math.abs(dot(b.back,b.up))<1e-10);
});
test('pan moves camera and zoom is bounded',()=>{
 const c=defaultCamera(),initial=[...c.center];pan(c,100,0,500);assert.notDeepEqual(c.center,initial);
 zoom(c,100000);assert.equal(c.scale,8);zoom(c,-100000);assert.equal(c.scale,1.35);
});
