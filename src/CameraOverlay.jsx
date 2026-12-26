import React,{useRef,useState,useEffect} from 'react';
export function CameraOverlay({robot:r}){
 const [position,setPosition]=useState(null),[collapsed,setCollapsed]=useState(true),drag=useRef(null),panel=useRef(null);
 const {visionStatus:status,tracking}=r;
 useEffect(()=>{if(status==='loading'||status==='ready'||status==='error')setCollapsed(false);},[status]);
 const start=e=>{
  if(e.target.closest('button'))return;
  const box=panel.current.getBoundingClientRect(),parent=panel.current.parentElement.getBoundingClientRect();
  drag.current={x:e.clientX-box.left,y:e.clientY-box.top,parent};setPosition({left:box.left-parent.left,top:box.top-parent.top});
  e.currentTarget.setPointerCapture(e.pointerId);
 };
 const move=e=>{
  if(!drag.current)return;
  const {x,y,parent}=drag.current,box=panel.current.getBoundingClientRect();
  setPosition({left:Math.max(8,Math.min(parent.width-box.width-8,e.clientX-parent.left-x)),top:Math.max(8,Math.min(parent.height-box.height-8,e.clientY-parent.top-y))});
 };
 const enabled=status==='ready',loading=status==='loading';
 return <section ref={panel} className={'webcam-overlay '+(collapsed?'collapsed':'')} style={position?{left:position.left,top:position.top,bottom:'auto',right:'auto'}:undefined}>
  <div className="webcam-head" onPointerDown={start} onPointerMove={move} onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}>
   <div><span className={'indicator '+(enabled&&tracking.present?'on':'')}/> <b>Hand tracking</b></div><button className="icon-button" title={collapsed?'Expand webcam':'Minimize webcam'} aria-label={collapsed?'Expand webcam':'Minimize webcam'} onClick={()=>setCollapsed(!collapsed)}>{collapsed?'□':'−'}</button>
  </div>
  <div className="webcam-content" hidden={collapsed}>
   <div className="camera-feed"><video ref={r.video} muted playsInline/><canvas ref={r.overlay} width="640" height="480"/>
    {!enabled&&<div className="camera-placeholder"><span className="camera-lens">◎</span><span>{loading?'Loading model…':'Camera disconnected'}</span>{!loading&&<button className="small-button" onClick={r.startCamera}>Enable camera</button>}</div>}
    {enabled&&<div className="tracking-label">{tracking.present?'HAND DETECTED':'AWAITING HAND'}</div>}
   </div>
   <div className="camera-footer"><span>{enabled?tracking.present?tracking.fps+' FPS · '+tracking.ms.toFixed(1)+' ms':'Tracking idle':'MediaPipe · 21 landmarks'}</span>{enabled&&<button className="text-button" onClick={r.calibrate}>Calibrate</button>}</div>
   {r.visionError&&<div className="camera-error">{r.visionError}</div>}
  </div>
 </section>;
}
