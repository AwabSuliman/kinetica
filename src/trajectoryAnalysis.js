import {forward,dist} from './robot.js';

// A cut begins a new segment, even if the timestamps are adjacent.
export function trajectorySegments(frames){
 const segments=[];
 frames.forEach((frame,index)=>{
  if(index===0||frame.cut){
   if(segments.length)segments.at(-1).end=frames[index-1].t;
   segments.push({index,start:frame.t,end:frame.t});
  }
  segments.at(-1).end=frame.t;
 });
 return segments;
}

// Keep the first frame and meaningful state changes as replay landmarks.
export function trajectoryEvents(frames){
 const events=[];
 frames.forEach((frame,index)=>{
  const previous=frames[index-1];
  const reasons=[];
  if(!previous||frame.cut)reasons.push('Segment start');
  if(previous&&frame.grip!==previous.grip)reasons.push(frame.grip?'Gripper closed':'Gripper opened');
  if(previous&&frame.held!==previous.held)reasons.push(frame.held?'Picked up '+frame.held:'Released '+previous.held);
  if(previous&&frame.blocked!==previous.blocked)reasons.push(frame.blocked?'Motion blocked':'Motion resumed');
  if(reasons.length)events.push({index,time:frame.t,label:reasons.join(' · ')});
 });
 return events;
}

export function summarizeTrajectory(frames){
 let distance=0,errorSum=0,maxError=0;
 let previousTip=null;
 for(const frame of frames){
  const tip=forward(frame.q)[2],error=dist(tip,frame.target);
  if(previousTip&&!frame.cut)distance+=dist(previousTip,tip);
  errorSum+=error;
  maxError=Math.max(maxError,error);
  previousTip=tip;
 }
 return {
  duration:frames.at(-1)?.t||0,
  segments:trajectorySegments(frames).length,
  distance,
  meanError:frames.length?errorSum/frames.length:0,
  maxError
 };
}

// Skip the current landmark when stepping forward or backward.
export function adjacentEvent(events,time,direction){
 if(direction>0)return events.find(event=>event.time>time+1e-6)||null;
 return events.findLast(event=>event.time<time-1e-6)||null;
}
