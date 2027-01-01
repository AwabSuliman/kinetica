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
