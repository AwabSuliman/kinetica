export const CONFIG = Object.freeze({ shoulder: .48, upper: 1.15, fore: 1.05, minY: .18, maxY: 2.1, maxZ: 2.0, maxX: 1.65, radius: .095 });
export const HOME = {x:.35,y:1.12,z:1.1};
export const OBSTACLE = {x:-1.12,z:.62,r:.22,h:.72};
export const BIN = {x:-.70,z:1.43,r:.31};
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi,n));
export const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const mix = (a,b,t) => a+(b-a)*t;
const JOINTS = ['yaw','shoulder','elbow'];
const MAX_JOINT_SPEED = 2.5;
const JOINT_SAMPLE_STEP = .025;
const jointDistance = (a,b) => Math.max(...JOINTS.map(k=>Math.abs(b[k]-a[k])));
const interpolateJoints = (a,b,t) => Object.fromEntries(JOINTS.map(k=>[k,mix(a[k],b[k],t)]));
export function initialBlocks() {
  return [{id:'A',x:.55,y:.18,z:1.28,color:'#ffb45b',placed:false},{id:'B',x:.98,y:.18,z:.91,color:'#62cfea',placed:false},{id:'C',x:.25,y:.18,z:1.7,color:'#b5a1ff',placed:false}];
}
export function forward(q) {
  const {shoulder:s,upper:a,fore:b}=CONFIG;
  const start={x:0,y:s,z:0};
  const p=(r,y)=>({x:Math.sin(q.yaw)*r,y,z:Math.cos(q.yaw)*r});
  const elbow=p(a*Math.cos(q.shoulder),s+a*Math.sin(q.shoulder));
  const tip=p(a*Math.cos(q.shoulder)+b*Math.cos(q.shoulder+q.elbow),elbow.y+b*Math.sin(q.shoulder+q.elbow));
  return [start,elbow,tip];
}
export function inverse(point) {
  const {shoulder:s,upper:a,fore:b}=CONFIG;
  const yaw=Math.atan2(point.x,point.z);
  const r=Math.hypot(point.x,point.z), h=point.y-s;
  const d=Math.hypot(r,h), bounded=clamp(d,Math.abs(a-b)+.001,a+b-.001);
  const k=d>1e-9?bounded/d:1, rr=d>1e-9?r*k:bounded, hh=h*k;
  const elbow=-Math.acos(clamp((rr*rr+hh*hh-a*a-b*b)/(2*a*b),-1,1));
  const shoulder=Math.atan2(hh,rr)-Math.atan2(b*Math.sin(elbow),a+b*Math.cos(elbow));
  return {q:{yaw,shoulder,elbow},projected:Math.abs(d-bounded)>1e-6};
}
export function limitTarget(p) {
  return {x:clamp(p.x,-CONFIG.maxX,CONFIG.maxX),y:clamp(p.y,CONFIG.minY,CONFIG.maxY),z:clamp(p.z,.22,CONFIG.maxZ)};
}
// Conservative segment sampling against a padded cylindrical keep-out zone.
export function collision(q, obstacle=OBSTACLE) {
  const points=forward(q);
  for(let i=0;i<2;i++){
    const a=points[i], b=points[i+1];
    const samples=Math.ceil(dist(a,b)/.025);
    for(let j=0;j<=samples;j++){
      const t=j/samples, x=mix(a.x,b.x,t),y=mix(a.y,b.y,t),z=mix(a.z,b.z,t);
      if(y<.10) return 'Table clearance';
      if(y<obstacle.h+CONFIG.radius&&Math.hypot(x-obstacle.x,z-obstacle.z)<obstacle.r+CONFIG.radius) return 'Keep-out zone';
    }
  }
  return null;
}
// Use the same synchronized joint interpolation for planning and execution.
export function jointPathClear(start,goal) {
  const count=Math.max(1,Math.ceil(jointDistance(start,goal)/JOINT_SAMPLE_STEP));
  for(let i=0;i<=count;i++)if(collision(interpolateJoints(start,goal,i/count)))return false;
  return true;
}

// Bounded deterministic search over elevated transit poses. This is a
// one-waypoint planner, not a complete configuration-space search.
export function planJointRoute(start,goal) {
  if(collision(start)||collision(goal))return null;
  if(jointPathClear(start,goal))return [goal];
  const from=forward(start)[2],to=forward(goal)[2];
  const candidates=[];
  const add=p=>{
    const {q,projected}=inverse(p);
    if(!projected&&!collision(q))candidates.push(q);
  };
  for(const y of [1.2,1.5,1.8]) {
    add({...from,y});add({...to,y});
    for(const x of [-1.4,-.7,0,.7,1.4])
      for(const z of [.6,1.1,1.6])add({x,y,z});
  }
  candidates.sort((a,b)=>(jointDistance(start,a)+jointDistance(a,goal))-(jointDistance(start,b)+jointDistance(b,goal)));
  for(const via of candidates)
    if(jointPathClear(start,via)&&jointPathClear(via,goal))return [via,goal];
  return null;
}

export class Simulator {
  constructor(){this.reset();}
  reset(){
    this.q=inverse(HOME).q;this.target={...HOME};this.tip=forward(this.q)[2];this.blocks=initialBlocks();this.grip=false;this.held=null;this.blocked=null;this.projected=false;this.path=[];this.samples=[];this.elapsed=0;this.moves=0;this.lastSample=0;this.rejections=0;this.previousBlock=null;this.gripFailures=0;this.demo=null;this.demoStep=0;this.route=[];this.planAttempted=false;this.lastPlanAttempt=-Infinity;
  }
  setTarget(p){
    if(!p||![p.x,p.y,p.z].every(Number.isFinite))return;
    const target=limitTarget(p);
    if(dist(target,this.target)<1e-9)return;
    this.target=target;this.route=[];this.planAttempted=false;
  }
  setGrip(closed) {
    if(this.grip===closed)return;
    this.grip=closed;
    if(closed){
      const nearest=this.blocks.filter(b=>!b.placed).sort((a,b)=>dist(a,this.tip)-dist(b,this.tip))[0];
      if(nearest&&dist(nearest,this.tip)<.28){this.held=nearest.id;this.moves++;}else this.gripFailures++;
    }else if(this.held){
      const block=this.blocks.find(b=>b.id===this.held);
      Object.assign(block,{x:this.tip.x,y:.18,z:this.tip.z});
      block.placed=Math.hypot(block.x-BIN.x,block.z-BIN.z)<BIN.r && this.tip.y<.42;
      if(block.placed){const i=this.blocks.filter(b=>b.placed).length-1;block.x=BIN.x+(i-1)*.15;block.z=BIN.z;}
      this.held=null;
    }
  }
  startDemo(){
    this.reset();this.demo=this.blocks.flatMap((b)=>[
      {p:{x:b.x,y:.95,z:b.z},close:false},{p:{x:b.x,y:.18,z:b.z},close:true},
      {p:{x:b.x,y:1.05,z:b.z},close:true},{p:{x:BIN.x,y:1.1,z:BIN.z},close:true},
      {p:{x:BIN.x,y:.18,z:BIN.z},close:false},{p:{x:BIN.x,y:.95,z:BIN.z},close:false}
    ]); this.setTarget(this.demo[0].p);
  }
  stopDemo(){this.demo=null;}
  tick(dt){
    if(!Number.isFinite(dt)||dt<=0)return;
    dt=clamp(dt,0,.08);this.elapsed+=dt;
    const {q:desired,projected}=inverse(this.target);this.projected=projected;
    // Keep the velocity-limited trajectory on the straight joint-space
    // segment that the planner checked, and still guard every actual substep.
    const goal=this.route[0]||desired;
    const travel=jointDistance(this.q,goal);
    const fraction=travel?Math.min(1,MAX_JOINT_SPEED*dt/travel):1;
    const start=this.q, count=Math.max(1,Math.ceil(travel*fraction/JOINT_SAMPLE_STEP));
    this.blocked=null;
    for(let i=1;i<=count;i++){
      const next=interpolateJoints(start,goal,fraction*i/count);
      const reason=collision(next);
      if(reason){this.blocked=reason;break;}
      this.q=next;
    }
    if(!this.blocked&&this.route.length&&fraction===1)this.route.shift();
    if(this.blocked){
      if(this.route.length){this.route=[];this.planAttempted=false;}
      // Cache failed searches for an unchanged target and throttle replans as
      // webcam/manual updates may arrive many times per second.
      if(!this.planAttempted&&this.elapsed-this.lastPlanAttempt>=.25){
        this.planAttempted=true;this.lastPlanAttempt=this.elapsed;
        this.route=planJointRoute(this.q,desired)||[];
      }
    }
    if(this.blocked&&!this.previousBlock)this.rejections++;
    this.previousBlock=this.blocked;
    this.tip=forward(this.q)[2];
    if(this.held)Object.assign(this.blocks.find(b=>b.id===this.held),this.tip);
    if(this.demo&&dist(this.tip,this.target)<.035&&!this.blocked){
      const step=this.demo[this.demoStep];this.setGrip(step.close);this.demoStep++;
      if(this.demoStep===this.demo.length)this.demo=null;
      else this.setTarget(this.demo[this.demoStep].p);
    }
    if(this.elapsed-this.lastSample>=.10){
      this.lastSample=this.elapsed;this.path.push({...this.tip});if(this.path.length>90)this.path.shift();
      this.samples.push({t:+this.elapsed.toFixed(2),target:{...this.target},tip:{...this.tip},q:{...this.q},error:dist(this.tip,this.target),blocked:this.blocked,grip:this.grip,placed:this.blocks.filter(b=>b.placed).length});
      if(this.samples.length>18000)this.samples.shift();
    }
  }
}
