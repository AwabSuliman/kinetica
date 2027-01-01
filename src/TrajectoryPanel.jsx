import React,{useRef} from 'react';

const seconds=t=>t.toFixed(1)+' s';
export function TrajectoryPanel({robot:r}){
 const input=useRef(null),t=r.trajectory;
 return <section className="trajectory-panel" aria-label="Trajectory recording and replay">
  <div className="trajectory-actions">
   <strong>Trajectory</strong>
   {!t.replaying?<><button className={t.recording?'record-active':''} onClick={r.toggleRecording}>{t.recording?'■ Stop recording':'● Record'}</button>
    <button disabled={!t.frames||t.recording} onClick={r.startReplay}>Replay</button></>:
    <><button onClick={r.toggleReplay}>{t.playing?'Ⅱ Pause replay':'▶ Play replay'}</button><button onClick={r.exitReplay}>Exit replay</button></>}
   <button disabled={!t.frames&&!t.replaying} onClick={r.exportTrajectory}>Save</button>
   <button onClick={()=>input.current?.click()}>Load</button>
   <input ref={input} type="file" accept=".json,application/json" hidden onChange={e=>{const file=e.target.files?.[0];if(file)r.importTrajectory(file);e.target.value='';}}/>
   <span className="trajectory-meta">{t.recording?'Recording · ':''}{t.frames} frames · {seconds(t.duration)}</span>
  </div>
  {t.replaying&&<div className="trajectory-timeline">
   <label htmlFor="replay-time">{seconds(t.time)} / {seconds(t.duration)}</label>
   <input id="replay-time" type="range" min="0" max={t.duration||0} step=".01" value={t.time} onChange={e=>r.seekReplay(Number(e.target.value))}/>
   <select aria-label="Replay speed" value={t.speed} onChange={e=>r.speedReplay(Number(e.target.value))}>{[.25,.5,1,2,4].map(n=><option key={n} value={n}>{n}×</option>)}</select>
  </div>}
  {t.replaying&&r.replayAnalysis&&<div className="replay-analysis">
   <div className="replay-navigation">
    <button onClick={()=>r.stepEvent(-1)} disabled={!r.replayAnalysis.events.some(e=>e.time<t.time-1e-6)}>Previous event</button>
    <button onClick={()=>r.stepEvent(1)} disabled={!r.replayAnalysis.events.some(e=>e.time>t.time+1e-6)}>Next event</button>
    <select aria-label="Jump to recorded event" value="" onChange={e=>r.seekReplay(Number(e.target.value))}>
     <option value="" disabled>Jump to event</option>
     {r.replayAnalysis.events.map(event=><option key={event.index} value={event.time}>{seconds(event.time)} · {event.label}</option>)}
    </select>
   </div>
   <div className="replay-summary">
    <span>Segments <b>{r.replayAnalysis.summary.segments}</b></span>
    <span>TCP travel <b>{r.replayAnalysis.summary.distance.toFixed(2)} m</b></span>
    <span>Mean error <b>{(r.replayAnalysis.summary.meanError*100).toFixed(1)} cm</b></span>
    <span>Peak error <b>{(r.replayAnalysis.summary.maxError*100).toFixed(1)} cm</b></span>
   </div>
  </div>}
  {t.error&&<p className="warning" role="alert">{t.error}</p>}
 </section>;
}
