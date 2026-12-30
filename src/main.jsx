import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {useRobot} from './useRobot.js';
import {CameraOverlay} from './CameraOverlay.jsx';
import {Inspector} from './Inspector.jsx';
import {ErrorChart} from './Telemetry.jsx';
import {TrajectoryPanel} from './TrajectoryPanel.jsx';
import './style.css';
const fmt=n=>n.toFixed(2);
function App(){
 const r=useRobot(),{state,hold,mode,tool}=r;
 const [inspector,setInspector]=useState(true),[trace,setTrace]=useState(false),[view,setView]=useState('isometric');
 const changeView=v=>{setView(v);r.setView(v);};
 const elapsed=state.elapsed.toFixed(1);
 const status=r.trajectory.replaying?'Replay':hold?'Paused':state.blocked?'Motion blocked':state.detouring?'Detouring':state.projected?'Reach limit':'Ready';
 return <div className="workbench">
  <header className="appbar">
   <div className="brand"><span className="brand-mark"><i/><i/><i/></span><strong>kinetica</strong><span className="brand-divider"/><span className="workspace-name">Robot workspace</span></div>
   <div className="session-actions"><button className="toolbar-button secondary" onClick={r.reset}>↺ Reset</button><button className={'toolbar-button '+(hold?'run-button':'secondary')} onClick={r.togglePause}>{r.trajectory.replaying?(r.trajectory.playing?'Ⅱ Pause':'▶ Resume'):hold?'▶ Resume':'Ⅱ Pause'}</button><button className="toolbar-button run-button" onClick={r.demo}>▶ <span>Run demo</span></button><button className="toolbar-button export-button" title="Export session" aria-label="Export session" disabled={mode==='replay'} onClick={r.exportRun}>⇩ <span>Export</span></button></div>
   <button className={'toolbar-button inspector-toggle '+(inspector?'active':'')} onClick={()=>setInspector(!inspector)} aria-expanded={inspector}>▥ <span>Inspector</span></button>
  </header>
  <main className="workspace-layout">
   <section className="viewport-column">
    <div className="viewport-toolbar"><div className="tools">{[['target','⌖','Target'],['orbit','◉','Orbit'],['pan','✥','Pan']].map(([key,symbol,label])=><button key={key} className={tool===key?'active':''} onClick={()=>r.setTool(key)} title={label} aria-pressed={tool===key}><span>{symbol}</span>{label}</button>)}<span className="tool-divider"/><button onClick={r.zoomOut} title="Zoom out" aria-label="Zoom out">−</button><button onClick={r.zoomIn} title="Zoom in" aria-label="Zoom in">+</button><button onClick={()=>{setView('isometric');r.resetView();}} title="Fit scene">⛶ <span className="tool-label">Fit</span></button></div>
    <div className="view-controls"><select value={view} onChange={e=>changeView(e.target.value)} aria-label="Camera view"><option value="isometric">Isometric</option><option value="top">Top</option><option value="front">Front</option></select><span className="view-format">{r.renderMode}</span></div></div>
    <div className={'viewport tool-'+tool}>
     <canvas className="world-canvas" ref={r.canvas} onPointerDown={r.pointerDown} onPointerMove={r.pointerMove} onPointerUp={r.pointerUp} onPointerCancel={r.pointerUp} onLostPointerCapture={r.pointerUp} onContextMenu={e=>e.preventDefault()} aria-label="Interactive 3D robot workspace"/>
     <div className="viewport-caption"><span className={'indicator '+(hold||state.blocked?'alert':'on')}/>{status}<span className="label-divider"/> <span>3-axis manipulator</span></div>
     <div className="world-key"><div><span className="key-swatch target-swatch"/>Target</div><div><span className="key-swatch obstacle-swatch"/>Keep-out volume</div><div><span className="key-swatch drop-swatch"/>Drop zone</div></div>
     <div className="axis-legend"><span className="axis-x">X</span><span className="axis-y">Y</span><span className="axis-z">Z</span><span>World</span></div>
     {r.renderMode==='unavailable'&&<div className="render-error">WebGL initialization failed. Try another browser.</div>}
     <CameraOverlay robot={r}/>
    </div>
    <div className="viewport-status"><span>{state.blocked?state.blocked:tool==='target'?'Drag to position target · Shift + drag to pan':tool==='orbit'?'Drag to orbit · Scroll to zoom':'Drag to pan · Scroll to zoom'}</span><span className="pose-readout">TCP <b>X {fmt(state.tip.x)}</b><b>Y {fmt(state.tip.y)}</b><b>Z {fmt(state.tip.z)}</b> m</span></div>
    <TrajectoryPanel robot={r}/>
    <section className={'trace-panel '+(trace?'expanded':'')}><button className="trace-toggle" aria-expanded={trace} onClick={()=>setTrace(!trace)}><span>{trace?'▾':'▸'} Motion telemetry</span><span className="trace-readout">Error <b>{(state.error*100).toFixed(1)} cm</b></span></button>{trace&&<div className="trace-body"><ErrorChart samples={state.samples}/></div>}</section>
   </section>
   {inspector&&<Inspector robot={r}/>}
  </main>
  <footer className="statusbar"><div><span className={'indicator '+(state.blocked||hold?'alert':'on')}/>{status}<span className="status-divider"/><span>Mode: {mode==='camera'?'Webcam':mode==='demo'?'Demo':mode==='replay'?'Replay':'Manual'}</span></div><div className="session-metrics"><span>Parts <b>{state.placed}/3</b></span><span>Interventions <b>{state.rejections??'—'}</b></span><span>Time <b>{elapsed}s</b></span></div></footer>
 </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
