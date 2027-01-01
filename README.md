# Kinetica

A webcam-driven robotic arm teleoperation sandbox. Move a hand in front of a laptop camera to command a virtual end effector, pinch to grasp parts, and sort them into a drop zone — no physical hardware required.

## Quick start

Requirements: Node.js 22+ and a recent browser.

```bash
npm ci
npm test
npm run dev
```

Open http://localhost:4173. Click **Run sorting demo** to watch three parts move to the drop zone. The manual and demo modes run without a camera or internet. To use the webcam, enable camera access in your browser; the pinned MediaPipe model and WASM runtime download on first use. Frames are processed client-side.

`npm run build` also produces `dist/preview.html`, an offline single-file preview for manual and demonstration modes. Use localhost for webcam mode.

## Controls

The interactive 3D workbench uses WebGL for shaded procedural meshes and a movable orthographic camera. No rendering packages are required. A 2D fallback is available if WebGL is absent.

- **Viewport:** choose Target, Orbit or Pan in the toolbar. Drag to manipulate the active tool; scroll to zoom, Shift-drag to pan, or right-drag to orbit. Choose Isometric, Top or Front to change the camera, and Fit to reset it.
- **Inspector:** collapse the sidebar for an expanded viewport. Switch between Control and Diagnostics; expand Motion telemetry to view recent endpoint error.
- **Hand tracking overlay:** expand or minimize it and drag its header to reposition. Selecting Webcam automatically opens it.

- **Manual:** adjust the height slider, then drag the target crosshair on the workspace to set lateral and forward position. Press Space or the gripper button to grasp a nearby part. Lower the endpoint over the drop zone and release.
- **Webcam:** show one hand; the hand's middle-finger base controls lateral/vertical motion. Apparent palm size is a relative depth proxy, not physical depth. Click Calibrate hand depth while holding a comfortable neutral position. Pinch your thumb and index finger to close the gripper; release to open it. Tracking loss freezes motion and retains the currently grasped part.
- **Demo:** execute a scripted three-part pick-and-place sequence.
- **Pause:** freeze movement. Escape pauses; use Resume to continue.
- **Export session:** download timestamped JSON telemetry for analysis.

## Trajectory recording and replay

Select **Record** in the trajectory panel, then move the arm or run the sorting demo. Select **Stop recording** and **Replay** to inspect the motion. Use the timeline to seek and the speed selector to change playback speed. **Save** exports the trajectory as JSON, and **Load** opens a saved trajectory. **Exit replay** returns to the live workspace.

Recordings include joint positions, targets, gripper and payload state, parts, and planned waypoints. Positions are sampled at approximately 10 Hz, with additional frames for state changes. Replay interpolates joint positions and applies discrete events at recorded boundaries. Replay keeps grasped parts attached to the interpolated endpoint, preserves recorded detour state, and updates the timeline and error chart from the active recording or imported file. Press Escape to pause playback. Diagnostics not captured by the trajectory format are shown as unavailable; use Save to export a replay rather than Export session (live telemetry). Starting a new sorting demo while recording adds a segment boundary at the reset pose, retaining earlier frames without interpolating or drawing a path across the simulation reset. Recording is capped at 18,000 frames. Imported files are validated before playback and capped at 32 MiB.

During replay, use Previous event, Next event, or Jump to event to navigate gripper changes, payload changes, motion blocks, and segment starts. The replay summary reports segment count, sampled endpoint travel, and mean and peak target error. Travel excludes jumps at segment boundaries. Mean error is the arithmetic mean over recorded frames, so event-heavy recordings can weight some periods more heavily.

Run `npm run benchmark:replay` to compare replay completion at 30, 60 and 120 Hz. Replay is a visualization of recorded states and does not re-run collision planning.

## Architecture

```text
Camera → MediaPipe 21 landmarks → EMA + pinch hysteresis
                                      ↓
Manual input / demo waypoints → Cartesian target (x, y, z)
                                      ↓
             workspace clamp → analytic inverse kinematics
                                      ↓
          joint velocity limit → collision guard / transit planner
                                      ↓
             forward kinematics → gripper / part state
                                      ↓
                   WebGL workspace + React telemetry
```

### Kinematic model

Three revolute joints: base yaw, shoulder pitch and elbow pitch. Link lengths are 1.15 and 1.05 simulation meters; shoulder height is 0.48 m.

For Cartesian target (x,y,z), let r = hypot(x,z), h = y - shoulder height. Project (r,h) into the reachable annulus. Use the cosine law to solve the elbow angle and atan2 to solve yaw and shoulder. Forward kinematics reconstruct the endpoint; the resulting Euclidean error is displayed live.

The controller synchronizes joint velocities along a joint-space segment with a maximum joint speed of 2.5 rad/s. Each proposed motion is subdivided and sampled against a padded cylindrical keep-out volume and table clearance. If a direct motion is blocked, the planner tries a bounded, deterministic set of elevated transit poses and checks both segments before executing a detour. The runtime collision guard remains active on every step. New targets cancel obsolete routes; unsuccessful searches are cached until the target changes and replanning is throttled during continuous control. The diagnostics inspector indicates an active detour.

### Computer vision

Uses Google's pretrained MediaPipe Hand Landmarker, not a custom-trained model. Thumb–index distance is normalized by palm length before thresholding. Separate close/open thresholds (0.30 and 0.44) reduce chatter, and an exponential moving average (alpha 0.25) smooths Cartesian commands. Apparent palm size provides relative depth; calibration sets a neutral scale.

### Evaluation

`npm test` runs deterministic forward/inverse kinematics checks, unreachable-target cases, collision rejection, obstacle detours at multiple tick rates, route cancellation, sorting task completion, and gesture stability checks.

`npm run benchmark` reports simulated task completion, endpoint error, rejected motions, detour completion and sampled clearance, and IK round-trip accuracy. These are simulation results, not real robot or live camera performance.

## Limitations and next steps

- Kinematic visualization only: no rigid-body dynamics, torque, friction, self-collision, or hardware control.
- The one-waypoint transit planner is heuristic, not a complete motion planner; it can fail even when another path exists.
- The collision guard covers the two arm centerlines with padding against a simplified obstacle and table. It is not a certified safety system, and does not model the held object's swept geometry.
- Monocular palm-scale depth is a heuristic affected by pose, hand size and camera framing.
- The deterministic sorting demo uses scripted waypoints; it does not visually detect objects.
- Next steps: add object detection for real-world target selection, multi-waypoint motion planning, recorded-session replay, better calibration and a benchmark comparing raw vs filtered tracking across real trials. Move inference off the UI thread and add a physics simulator/URDF robot model as needed.

## Source layout

- `src/robot.js`: FK, IK, workspace limits, collision checks, gripper and sorting state.
- `src/vision.js`: model loading, landmark interpretation, gesture thresholds and drawing.
- `src/render.js`: isometric projection, object and arm rendering.
- `src/useRobot.js`: simulation clock, input modes, camera lifecycle and session export.
- `src/Telemetry.jsx`: endpoint/joint visualizations.
- `src/main.jsx`: React application.
- `tests/`: regression tests.
