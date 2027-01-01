import {useEffect,useRef,useState} from 'react';
import {Simulator,dist,HOME} from './robot.js';
import {projection,render as renderFallback} from './render.js';
import {defaultCamera,unprojectAtHeight,orbit,pan,zoom} from './camera.js';
import {createWorkspaceRenderer} from './webgl.js';
import {trajectoryEvents,summarizeTrajectory,adjacentEvent} from './trajectoryAnalysis.js';
import {openVision,interpret,drawLandmarks} from './vision.js';
import {TrajectoryRecorder,ReplayClock,parseTrajectory,encodeTrajectory,trajectoryView,trajectoryStatus,MAX_TRAJECTORY_BYTES} from './trajectory.js';
const emptyTracking={present:false,ms:0,fps:0,ratio:0};
const snapshot=s=>({tip:{...s.tip},target:{...s.target},q:{...s.q},error:dist(s.tip,s.target),blocked:s.blocked,detouring:s.route.length>0,grip:s.grip,held:s.held,placed:s.blocks.filter(b=>b.placed).length,elapsed:s.elapsed,rejections:s.rejections,failures:s.gripFailures,demo:!!s.demo,projected:s.projected,samples:s.samples.slice(-80)});
export function useRobot(){
 const recorder=useRef(null),replay=useRef(null);
 if(!recorder.current)recorder.current=new TrajectoryRecorder();
 const [replayAnalysis,setReplayAnalysis]=useState(null);
 const [trajectory,setTrajectory]=useState({recording:false,frames:0,duration:0,replaying:false,playing:false,time:0,speed:1,error:''});
 const sim=useRef(null);if(!sim.current)sim.current=new Simulator();const s=sim.current;
 const canvas=useRef(null),video=useRef(null),overlay=useRef(null),vision=useRef(null),epoch=useRef(0),modeRef=useRef('manual'),paused=useRef(false),hand=useRef({baseline:.17,closed:false,point:null}),lastSeen=useRef(0);
 const camera=useRef(defaultCamera()),renderer=useRef(null),drag=useRef(null),toolRef=useRef('target');
 const [tool,setToolState]=useState('target'),[renderMode,setRenderMode]=useState('3D');
 const setTool=t=>{toolRef.current=t;setToolState(t);};
 const [mode,setMode]=useState('manual'),[state,update]=useState(()=>snapshot(s)),[visionStatus,setVisionStatus]=useState('off'),[visionError,setVisionError]=useState(''),[tracking,setTracking]=useState(emptyTracking),[hold,setHold]=useState(false),[height,setHeight]=useState(HOME.y);
 const selectMode=m=>{modeRef.current=m;setMode(m);};
 const stopCamera=()=>{epoch.current++;vision.current?.close();vision.current=null;setVisionStatus('off');setTracking(emptyTracking);if(overlay.current)drawLandmarks(overlay.current,null);};
 const manual=()=>{if(replay.current)exitReplay();stopCamera();s.stopDemo();setHeight(s.target.y);selectMode('manual');};
 const demo=()=>{if(replay.current)exitReplay();stopCamera();paused.current=false;setHold(false);recorder.current.capture(s,true);s.startDemo();if(recorder.current.recording)recorder.current.resetSegment(s);selectMode('demo');};
 async function startCamera(){
  if(replay.current)exitReplay();
  if(vision.current||modeRef.current==='camera')return;
  s.stopDemo();selectMode('camera');setVisionError('');setVisionStatus('loading');const token=++epoch.current;
  try{const instance=await openVision(video.current);if(token!==epoch.current){instance.close();return;}vision.current=instance;hand.current={baseline:.17,closed:s.grip,point:null};lastSeen.current=0;setVisionStatus('ready');}
  catch(e){if(token!==epoch.current)return;setVisionStatus('error');setVisionError(e.message||String(e));selectMode('manual');}
 }
 useEffect(()=>{
  const surface=canvas.current;
  let renderFailed=false;
  try{renderer.current=createWorkspaceRenderer(surface);if(!renderer.current)setRenderMode('2D');}catch(error){console.error('3D viewport initialization failed',error);setRenderMode('unavailable');renderFailed=true;}
  const wheel=e=>{if(!renderer.current)return;e.preventDefault();zoom(camera.current,e.deltaY);};
  surface.addEventListener('wheel',wheel,{passive:false});
  let raf,last=performance.now(),lastUI=0,lastInference=0,lastVideo=-1,lastFPS=0,count=0,fps=0;
  const loop=now=>{
   const dt=(now-last)/1000;last=now;const v=vision.current;const refresh=now-lastUI>=100;
   if(v&&modeRef.current==='camera'&&!paused.current&&video.current.readyState>=2&&now-lastInference>32&&video.current.currentTime!==lastVideo){
    lastVideo=video.current.currentTime;lastInference=now;const start=performance.now();
    try{
     const result=v.detector.detectForVideo(video.current,now),lm=result.landmarks?.[0],ms=performance.now()-start;count++;
     if(now-lastFPS>1000){fps=count*1000/(now-lastFPS);lastFPS=now;count=0;}
     if(lm){if(!lastSeen.current)hand.current.baseline=Math.hypot(lm[0].x-lm[9].x,lm[0].y-lm[9].y);lastSeen.current=now;const gesture=interpret(lm,hand.current);Object.assign(hand.current,gesture);s.setTarget(gesture.point);s.setGrip(gesture.closed);if(refresh)setTracking({present:true,ms,fps:Math.round(fps),ratio:gesture.ratio});}
     else if(refresh)setTracking({present:false,ms,fps:Math.round(fps),ratio:0});
     drawLandmarks(overlay.current,lm);
    }catch(e){v.close();vision.current=null;setVisionStatus('error');setVisionError(String(e));selectMode('manual');}
   }
   if(replay.current){
    const session=replay.current;
    session.clock.advance(dt,session.frames.at(-1).t);
   }else if(!paused.current&&!(modeRef.current==='camera'&&(!lastSeen.current||now-lastSeen.current>250))){
    s.tick(dt);recorder.current.capture(s);
   }
   if(modeRef.current==='demo'&&!s.demo){selectMode('manual');setHeight(s.target.y);}
   const session=replay.current;
   const display=session?trajectoryView(session.frames,session.clock.time):s;
   if(renderer.current)renderer.current.render(display,camera.current);else if(!renderFailed)renderFallback(canvas.current,display);
   if(refresh){
    lastUI=now;
    update(snapshot(display));
    setTrajectory(prev=>({...prev,...trajectoryStatus(recorder.current,session)}));
   }
   raf=requestAnimationFrame(loop);
  };raf=requestAnimationFrame(loop);
  return()=>{cancelAnimationFrame(raf);surface.removeEventListener('wheel',wheel);renderer.current?.dispose();renderer.current=null;epoch.current++;vision.current?.close();};
 },[]);
 useEffect(()=>{const onKey=e=>{if(e.code==='Escape'){if(replay.current)replay.current.clock.playing=false;else{paused.current=true;setHold(true);}return;}if(['INPUT','BUTTON','SELECT','TEXTAREA'].includes(e.target.tagName))return;if(e.code==='Space'&&modeRef.current==='manual'&&!paused.current){e.preventDefault();s.setGrip(!s.grip);}};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);},[]);
 const moveTarget=e=>{
  if(modeRef.current!=='manual'||paused.current)return;
  const rect=canvas.current.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
  const target=renderer.current?unprojectAtHeight(x,y,height,camera.current,rect.width,rect.height):projection(rect.width,rect.height).inverse(x,y,height);
  if(target)s.setTarget(target);
 };
 const pointerDown=e=>{
  e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
  const selected=e.button===1||e.shiftKey?'pan':e.button===2?'orbit':toolRef.current;
  drag.current={x:e.clientX,y:e.clientY,tool:selected};
  if(selected==='target')moveTarget(e);
 };
 const pointerMove=e=>{
  if(!drag.current)return;const previous=drag.current,dx=e.clientX-previous.x,dy=e.clientY-previous.y;
  previous.x=e.clientX;previous.y=e.clientY;
  if(previous.tool==='target')moveTarget(e);
  else if(renderer.current){if(previous.tool==='orbit')orbit(camera.current,dx,dy);else pan(camera.current,dx,dy,canvas.current.clientHeight);}
 };
 const pointerUp=()=>{drag.current=null;};
 const resetView=()=>{camera.current=defaultCamera();};
 const setView=kind=>{camera.current=defaultCamera();if(kind==='top')camera.current.pitch=1.4;if(kind==='front'){camera.current.yaw=0;camera.current.pitch=.16;}};

 const exitReplay=()=>{replay.current=null;setReplayAnalysis(null);paused.current=false;setHold(false);selectMode('manual');setHeight(s.target.y);};
 const reset=()=>{if(replay.current)exitReplay();if(recorder.current.recording)recorder.current.stop(s);manual();s.reset();setHeight(HOME.y);paused.current=false;setHold(false);};
 const exportRun=()=>{if(replay.current)return;const blob=new Blob([JSON.stringify({schema:1,units:'simulation meters / radians / seconds',samples:s.samples,summary:{placed:s.blocks.filter(b=>b.placed).length,rejections:s.rejections,gripFailures:s.gripFailures}},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='kinetica-session.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const toggleRecording=()=>{
  if(replay.current)return;
  if(recorder.current.recording)recorder.current.stop(s);else recorder.current.start(s);
  setTrajectory(prev=>({...prev,error:''}));
 };
 const startReplay=frames=>{
  if(!frames.length)return;
  if(recorder.current.recording)recorder.current.stop(s);
  stopCamera();s.stopDemo();paused.current=true;setHold(false);
  replay.current={frames,clock:new ReplayClock()};
  setReplayAnalysis({events:trajectoryEvents(frames),summary:summarizeTrajectory(frames)});selectMode('replay');
  setTrajectory(prev=>({...prev,error:''}));
 };
 const importTrajectory=async file=>{
  try{if(file.size>MAX_TRAJECTORY_BYTES)throw new Error('Trajectory file exceeds 32 MB');const frames=parseTrajectory(await file.text());startReplay(frames);}
  catch(error){setTrajectory(prev=>({...prev,error:error.message||'Unable to read trajectory'}));}
 };
 const exportTrajectory=()=>{
  const frames=replay.current?.frames||recorder.current.frames;if(!frames.length)return;
  const url=URL.createObjectURL(new Blob([encodeTrajectory(frames)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='kinetica-trajectory.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const toggleReplay=()=>{
  const session=replay.current;if(!session)return;
  if(session.clock.playing)session.clock.playing=false;else session.clock.play(session.frames.at(-1).t);
 };
 const seekReplay=t=>{const session=replay.current;if(session)session.clock.seek(t,session.frames.at(-1).t);};
 const speedReplay=speed=>{if(replay.current&&[.25,.5,1,2,4].includes(speed))replay.current.clock.speed=speed;};
 const stepEvent=direction=>{
  const session=replay.current;if(!session)return;
  const event=adjacentEvent(trajectoryEvents(session.frames),session.clock.time,direction);
  if(event){session.clock.playing=false;session.clock.seek(event.time,session.frames.at(-1).t);}
 };
 return {trajectory,replayAnalysis,stepEvent,toggleRecording,startReplay:()=>startReplay(recorder.current.frames),importTrajectory,exportTrajectory,exitReplay,toggleReplay,seekReplay,speedReplay,canvas,video,overlay,mode,state,visionStatus,visionError,tracking,hold,height,manual,demo,startCamera,tool,setTool,renderMode,pointerDown,pointerMove,pointerUp,resetView,setView,zoomIn(){zoom(camera.current,-180);},zoomOut(){zoom(camera.current,180);},reset,exportRun,togglePause(){if(replay.current){toggleReplay();return;}paused.current=!paused.current;setHold(paused.current);},changeHeight(y){setHeight(y);s.setTarget({...s.target,y});},toggleGrip(){if(!paused.current)s.setGrip(!s.grip);},calibrate(){lastSeen.current=0;hand.current.point=null;}};
}
