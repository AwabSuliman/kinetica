import {cameraBasis,add,sub,mul,norm,xyz} from './camera.js';
import {Geometry,color} from './geometry.js';
import {forward,OBSTACLE,BIN} from './robot.js';
const VERT=`
precision mediump float;
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec3 aColor;
attribute float aMetal;
uniform vec3 uRight,uUp,uBack,uCenter;
uniform vec2 uExtent;
varying vec3 vNormal,vColor,vPosition;
varying float vMetal;
void main(){
 vec3 p=aPosition-uCenter;
 gl_Position=vec4(dot(p,uRight)*2.0/uExtent.x,dot(p,uUp)*2.0/uExtent.y,-dot(p,uBack)*.10,1.0);
 vNormal=aNormal;vColor=aColor;vMetal=aMetal;vPosition=aPosition;
}`;
const FRAG=`
precision mediump float;
varying vec3 vNormal,vColor,vPosition;
varying float vMetal;
uniform vec3 uBack;
void main(){
 if(vMetal<0.0){gl_FragColor=vec4(vColor,1.0);return;}
 vec3 n=normalize(vNormal),key=normalize(vec3(-.5,.85,.7)),fill=normalize(vec3(.8,.35,-.6));
 float diffuse=.42+.58*max(dot(n,key),0.0)+.17*max(dot(n,fill),0.0);
 float spec=pow(max(dot(n,normalize(key+uBack)),0.0),mix(15.0,75.0,vMetal))*mix(.12,.45,vMetal);
 vec3 c=vColor*diffuse+vec3(spec);
 gl_FragColor=vec4(clamp(c,0.0,1.0),1.0);
}`;
const C=Object.fromEntries(Object.entries({floor:'#d4d8dc',grid:'#bcc2c8',major:'#a9b1b8',dark:'#343c43',rubber:'#20262d',metal:'#9da8b0',bright:'#f1f2ee',orange:'#e76d25',gold:'#d6a76b',teal:'#078b84',tray:'#a8c5c1',red:'#cf7351',shadow:'#b4bbc1',white:'#ffffff'}).map(([k,v])=>[k,color(v)]));
const P=(x,y,z)=>[x,y,z];
const offset=(p,d)=>add(p,d);
function makeScene(sim){
 const g=new Geometry();
 // Worktable, floor grid and contact shadows.
 g.box([0,-.09,.75],[4.75,.12,3.6],C.floor);
 for(let i=-9;i<=9;i++){const x=i*.25;g.line([x,-.026,-1],[x,-.026,2.5],i%4===0?C.major:C.grid);}
 for(let i=-4;i<=10;i++){const z=i*.25;g.line([-2.25,-.026,z],[2.25,-.026,z],i%4===0?C.major:C.grid);}
 const shadowStart=g.triangles.length;
 g.cylinder([0,-.022,0],[0,-.018,0],.40,.40,C.shadow,0);
 g.cylinder([0,-.015,0],[0,.065,0],.32,.32,C.dark,.35);
 g.cylinder([0,.065,0],[0,.13,0],.27,.24,C.metal,.65);
 g.cylinder([0,.13,0],[0,.34,0],.20,.20,C.bright,.15);
 g.cylinder([0,.34,0],[0,.39,0],.21,.21,C.dark,.4);
 g.cylinder([0,.39,0],[0,.49,0],.16,.16,C.orange,.15);
 for(let i=0;i<6;i++){const t=i*Math.PI/3,x=.27*Math.cos(t),z=.27*Math.sin(t);g.cylinder([x,.065,z],[x,.085,z],.026,.026,C.metal,.8,12);}
 const [a,b,c]=forward(sim.q).map(xyz),side=[Math.cos(sim.q.yaw),0,-Math.sin(sim.q.yaw)];
 const motor=(p,r,width)=>{
   const l=offset(p,mul(side,-width/2)),h=offset(p,mul(side,width/2));
   g.cylinder(l,h,r,r,C.dark,.45);
   for(const sign of [-1,1]){
     const start=offset(p,mul(side,sign*width/2)),end=offset(start,mul(side,sign*.025));
     g.cylinder(start,end,r*.83,r*.83,C.metal,.8);
     g.cylinder(end,offset(end,mul(side,sign*.013)),r*.48,r*.48,C.orange,.3);
     const axis=norm(sub(h,l)),v=norm([axis[2],0,-axis[0]]);
     for(let i=0;i<6;i++){const t=i*Math.PI/3,q=offset(end,add(mul(v,r*.66*Math.cos(t)),[0,r*.66*Math.sin(t),0]));g.cylinder(q,offset(q,mul(side,sign*.009)),.012,.012,C.dark,.5,8);}
   }
 };
 const link=(a,b,r)=>{
   const dir=norm(sub(b,a)),p=offset(a,mul(dir,.11)),q=offset(b,mul(dir,-.10));
   g.cylinder(p,q,r*.70,r*.62,C.dark,.45);
   g.cylinder(offset(p,mul(dir,.025)),offset(q,mul(dir,-.025)),r,r*.83,C.bright,.22);
   g.cylinder(p,offset(p,mul(dir,.09)),r*1.04,r*1.04,C.orange,.15);
   g.cylinder(offset(q,mul(dir,-.065)),q,r*.90,r*.9,C.metal,.6);
   const p1=offset(p,mul(side,r*.8)),q1=offset(q,mul(side,r*.67));
   g.cylinder(p1,q1,.035,.030,C.dark,.4);
 };
 link(a,b,.115);link(b,c,.088);
 motor(a,.154,.27);motor(b,.129,.23);motor(c,.078,.16);
 // Parallel gripper. The visual fingers descend to the grasp point.
 const hub=offset(c,[0,.075,0]);
 g.box(hub,[.25,.095,.12],C.dark,.55,[side,[0,1,0],[-side[2],0,side[0]]]);
 for(const sign of [-1,1]){
   const off=sim.grip?.105:.17,p=offset(hub,mul(side,off*sign));
   g.box(offset(p,[0,-.065,0]),[.055,.15,.095],C.metal,.68,[side,[0,1,0],[-side[2],0,side[0]]]);
   g.box(offset(p,add(mul(side,-.024*sign),[0,-.125,0])),[.045,.035,.105],C.rubber,.1,[side,[0,1,0],[-side[2],0,side[0]]]);
 }
 // The keep-out cylinder is an opaque simulated obstacle with contrasting rims.
 const o=OBSTACLE;g.cylinder([o.x,-.02,o.z],[o.x,.018,o.z],o.r+.035,o.r+.035,C.dark,.25);
 g.cylinder([o.x,.018,o.z],[o.x,o.h-.065,o.z],o.r,o.r,C.gold,.15);
 g.cylinder([o.x,o.h-.065,o.z],[o.x,o.h,o.z],o.r+.006,o.r+.006,C.red,.1);
 g.ring([o.x,-.012,o.z],o.r+.095,C.red);
 const bin=BIN;g.cylinder([bin.x,-.023,bin.z],[bin.x,.012,bin.z],bin.r,bin.r,C.tray,.1);
 g.ring([bin.x,.018,bin.z],bin.r,C.teal);
 for(const block of sim.blocks){
   const p=xyz(block);g.box(p,[.16,.16,.16],color(block.color),.13);
   g.box(offset(p,[0,.083,0]),[.095,.005,.095],C.bright,.05);
 }
 // Project the lit meshes onto the worktable. The depth test avoids stacked
 // darkening where multiple projected triangles overlap.
 const shadowEnd=g.triangles.length;
 const shadowRGB=color('#aab2ba');
 for(let i=shadowStart;i<shadowEnd;i+=10){
   const x=g.triangles[i],y=g.triangles[i+1],z=g.triangles[i+2];
   g.vertex(g.triangles,[Math.max(-2.365,Math.min(2.365,x+y*.42)),-.024,Math.max(-1.045,Math.min(2.545,z-y*.37))],[0,1,0],shadowRGB,-1);
 }
 for(let i=1;i<sim.path.length;i++)g.line(xyz(sim.path[i-1]),xyz(sim.path[i]),C.teal);
 const t=xyz(sim.target),ground=[t[0],.013,t[2]];
 g.line(t,ground,C.teal);g.ring(ground,.095,C.teal);g.ring(t,.10,C.teal);
 for(let axis=0;axis<3;axis++){const d=[0,0,0];d[axis]=.12;g.line(sub(t,d),add(t,d),C.teal);}
 for(const [v,paint] of [[[.26,0,0],color('#b94941')],[[0,.28,0],color('#37854a')],[[0,0,.26],color('#3c6eb5')]])g.line([0,.015,0],add([0,.015,0],v),paint);
 return g;
}
function shader(gl,type,source){
 const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;
}
export function createWorkspaceRenderer(canvas){
 const gl=canvas.getContext('webgl',{antialias:true,alpha:false,depth:true});
 if(!gl)return null;
 const program=gl.createProgram();gl.attachShader(program,shader(gl,gl.VERTEX_SHADER,VERT));gl.attachShader(program,shader(gl,gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
 const buffer=gl.createBuffer(),attributes=['aPosition','aNormal','aColor','aMetal'].map(x=>gl.getAttribLocation(program,x));
 const uniforms=Object.fromEntries(['uRight','uUp','uBack','uCenter','uExtent'].map(x=>[x,gl.getUniformLocation(program,x)]));
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearColor(.88,.90,.92,1);
 return {render(sim,camera){
  const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;if(!w||!h)return;
  const dpr=Math.min(devicePixelRatio||1,2),cw=Math.round(w*dpr),ch=Math.round(h*dpr);
  if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
  gl.viewport(0,0,cw,ch);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const b=cameraBasis(camera,w/h);gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [i,name] of ['uRight','uUp','uBack','uCenter'].entries())gl.uniform3fv(uniforms[name],[b.right,b.up,b.back,b.center][i]);
  gl.uniform2f(uniforms.uExtent,b.width,b.scale);
  attributes.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,i===3?1:3,gl.FLOAT,false,40,i*12);});
  const g=makeScene(sim);
  for(const [data,mode] of [[g.triangles,gl.TRIANGLES],[g.lines,gl.LINES]]){gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);gl.drawArrays(mode,0,data.length/10);}
 },dispose(){gl.deleteBuffer(buffer);gl.deleteProgram(program);}};
}
