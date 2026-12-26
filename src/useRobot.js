import {useEffect,useRef,useState} from 'react';
import {Simulator,dist,HOME} from './robot.js';
import {projection,render} from './render.js';
import {openVision,interpret,drawLandmarks} from './vision.js';
const emptyTracking={present:false,ms:0,fps:0,ratio:0};
const snapshot=s=>({tip:{...s.tip},target:{...s.target},q:{...s.q},error:dist(s.tip,s.target),blocked:s.blocked,grip:s.grip,held:s.held,placed:s.blocks.filter(b=>b.placed).length,elapsed:s.elapsed,rejections:s.rejections,failures:s.gripFailures,demo:!!s.demo,projected:s.projected,samples:s.samples.slice(-80)});
export function useRobot(){
 const sim=useRef(null);if(!sim.current)sim.current=new Simulator();const s=sim.current;
 const canvas=useRef(null),video=useRef(null),overlay=useRef(null),vision=useRef(null),epoch=useRef(0),modeRef=useRef('manual'),paused=useRef(false),hand=useRef({baseline:.17,closed:false,point:null}),lastSeen=useRef(0);
 const [mode,setMode]=useState('manual'),[state,update]=useState(()=>snapshot(s)),[visionStatus,setVisionStatus]=useState('off'),[visionError,setVisionError]=useState(''),[tracking,setTracking]=useState(emptyTracking),[hold,setHold]=useState(false),[height,setHeight]=useState(HOME.y);
 const selectMode=m=>{modeRef.current=m;setMode(m);};
 const stopCamera=()=>{epoch.current++;vision.current?.close();vision.current=null;setVisionStatus('off');setTracking(emptyTracking);if(overlay.current)drawLandmarks(overlay.current,null);};
 const manual=()=>{stopCamera();s.stopDemo();setHeight(s.target.y);selectMode('manual');};
 const demo=()=>{stopCamera();paused.current=false;setHold(false);s.startDemo();selectMode('demo');};
 async function startCamera(){
  if(vision.current||modeRef.current==='camera')return;
  s.stopDemo();selectMode('camera');setVisionError('');setVisionStatus('loading');const token=++epoch.current;
  try{const instance=await openVision(video.current);if(token!==epoch.current){instance.close();return;}vision.current=instance;hand.current={baseline:.17,closed:s.grip,point:null};lastSeen.current=0;setVisionStatus('ready');}
  catch(e){if(token!==epoch.current)return;setVisionStatus('error');setVisionError(e.message||String(e));selectMode('manual');}
 }
 useEffect(()=>{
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
   if(!paused.current&&!(modeRef.current==='camera'&&(!lastSeen.current||now-lastSeen.current>250)))s.tick(dt);
   if(modeRef.current==='demo'&&!s.demo){selectMode('manual');setHeight(s.target.y);}
   render(canvas.current,s);
   if(refresh){lastUI=now;update(snapshot(s));}
   raf=requestAnimationFrame(loop);
  };raf=requestAnimationFrame(loop);
  return()=>{cancelAnimationFrame(raf);epoch.current++;vision.current?.close();};
 },[]);
 useEffect(()=>{const onKey=e=>{if(['INPUT','BUTTON'].includes(e.target.tagName))return;if(e.code==='Space'&&modeRef.current==='manual'&&!paused.current){e.preventDefault();s.setGrip(!s.grip);}if(e.code==='Escape'){paused.current=true;setHold(true);}};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);},[]);
 const pointer=e=>{if(modeRef.current!=='manual'||paused.current)return;const rect=canvas.current.getBoundingClientRect();s.setTarget(projection(rect.width,rect.height).inverse(e.clientX-rect.left,e.clientY-rect.top,height));};
 const reset=()=>{manual();s.reset();setHeight(HOME.y);paused.current=false;setHold(false);};
 const exportRun=()=>{const blob=new Blob([JSON.stringify({schema:1,units:'simulation meters / radians / seconds',samples:s.samples,summary:{placed:s.blocks.filter(b=>b.placed).length,rejections:s.rejections,gripFailures:s.gripFailures}},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='kinetica-session.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 return {canvas,video,overlay,mode,state,visionStatus,visionError,tracking,hold,height,manual,demo,startCamera,pointer,reset,exportRun,togglePause(){paused.current=!paused.current;setHold(paused.current);},changeHeight(y){setHeight(y);s.setTarget({...s.target,y});},toggleGrip(){if(!paused.current)s.setGrip(!s.grip);},calibrate(){lastSeen.current=0;hand.current.point=null;}};
}
