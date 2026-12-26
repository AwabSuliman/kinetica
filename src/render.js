import {forward,OBSTACLE,BIN,dist} from './robot.js';
export function projection(w,h){
 const s=Math.min(w/5.5,h/3.75),ox=w*.49,oy=h*.72;
 return {scale:s,p:({x,y,z})=>[ox+s*(.89*x-.62*z),oy+s*(.27*x+.39*z-.96*y)],inverse:(px,py,y)=>{const a=(px-ox)/s,b=(py-oy)/s+.96*y,det=.89*.39+.62*.27;return{x:(.39*a+.62*b)/det,y,z:(-.27*a+.89*b)/det};}};
}
export function render(canvas,sim){
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
 const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);const {p,scale:s}=projection(w,h),P=(x,y,z)=>({x,y,z});
 const line=(a,b,col,width=1)=>{c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(...p(a));c.lineTo(...p(b));c.stroke();};
 const poly=(pts,fill,stroke)=>{c.beginPath();pts.forEach((q,i)=>i?c.lineTo(...p(q)):c.moveTo(...p(q)));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}};
 const ring=(x,z,y,r,stroke,fill)=>poly(Array.from({length:65},(_,i)=>P(x+r*Math.cos(i*Math.PI/32),y,z+r*Math.sin(i*Math.PI/32))),fill,stroke);
 const dot=(pt,r,fill,stroke)=>{c.beginPath();c.arc(...p(pt),r,0,Math.PI*2);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.5;c.stroke();}};
 const cylinder=(x,z,y0,y1,r,color,cap)=>{const a=Array.from({length:33},(_,i)=>i*Math.PI/16);poly([...a.map(t=>P(x+r*Math.cos(t),y1,z+r*Math.sin(t))),...a.reverse().map(t=>P(x+r*Math.cos(t),y0,z+r*Math.sin(t)))],color);ring(x,z,y1,r,'#7e929a',cap);};
 const cube=b=>{const r=.10,y=b.y-.095,Y=b.y+.095,x=b.x,z=b.z;const a=P(x-r,y,z-r),d=P(x-r,y,z+r),e=P(x-r,Y,z-r),f=P(x+r,Y,z-r),g=P(x+r,Y,z+r),hh=P(x-r,Y,z+r),bb=P(x+r,y,z-r),cc=P(x+r,y,z+r);poly([a,bb,f,e],b.color+'a0','#19282e');poly([bb,cc,g,f],b.color+'78','#19282e');poly([d,cc,g,hh],b.color+'99','#19282e');poly([e,f,g,hh],b.color,'#e4f2ef');const [tx,ty]=p(P(x,Y,z));c.fillStyle='#142029';c.font='bold 11px monospace';c.textAlign='center';c.fillText(b.id,tx,ty+4);};
 const bg=c.createRadialGradient(w*.45,h*.46,2,w*.5,h*.5,w*.65);bg.addColorStop(0,'#23363f');bg.addColorStop(1,'#10191e');c.fillStyle=bg;c.fillRect(0,0,w,h);
 poly([P(-1.88,0,-.46),P(1.88,0,-.46),P(1.88,0,2.25),P(-1.88,0,2.25)],'#1c2b32','#3a525b');
 for(let x=-1.75;x<=1.8;x+=.25)line(P(x,0,-.46),P(x,0,2.25),'#31434b',.7);
 for(let z=-.25;z<=2.25;z+=.25)line(P(-1.88,0,z),P(1.88,0,z),'#31434b',.7);
 ring(0,0,.006,2.15,'#315763');ring(BIN.x,BIN.z,.012,BIN.r,'#51d7b5','#24554f');ring(BIN.x,BIN.z,.02,BIN.r-.055,'#51d7b588');
 const [bx,by]=p(P(BIN.x,.01,BIN.z+.43));c.fillStyle='#61e4c4';c.font='10px monospace';c.textAlign='center';c.fillText('DROP ZONE',bx,by+10);
 ring(OBSTACLE.x,OBSTACLE.z,.01,OBSTACLE.r+.095,'#e3a35c','#a45b252d');cylinder(OBSTACLE.x,OBSTACLE.z,0,OBSTACLE.h,OBSTACLE.r,'#754b37aa','#b97848');
 const [ox,oy]=p(P(OBSTACLE.x,OBSTACLE.h,OBSTACLE.z));c.fillStyle='#ffe0b4';c.font='bold 10px monospace';c.fillText('KEEP OUT',ox,oy-12);
 for(const b of sim.blocks.filter(b=>b.id!==sim.held))cube(b);
 cylinder(0,0,0,.19,.32,'#192a32','#526d77');cylinder(0,0,.19,.36,.24,'#354c55','#6a8791');cylinder(0,0,.36,.48,.19,'#324b55','#99b1b7');
 const points=forward(sim.q);
 for(let i=0;i<2;i++)line({...points[i],y:.015},{...points[i+1],y:.015},'#10191eaa',s*.13);
 for(let i=1;i<sim.path.length;i++)line(sim.path[i-1],sim.path[i],'rgba(82,222,190,'+(.12+.62*i/sim.path.length)+')',1.7);
 const link=(a,b,width)=>{const aa=p(a),bb=p(b),dx=bb[0]-aa[0],dy=bb[1]-aa[1],len=Math.hypot(dx,dy)||1;c.lineCap='round';line(a,b,'#101a20',width+7);line(a,b,'#5e7782',width);line(a,b,'#a8bec4',width*.70);c.beginPath();c.moveTo(aa[0]-dy/len*width*.22,aa[1]+dx/len*width*.22);c.lineTo(bb[0]-dy/len*width*.22,bb[1]+dx/len*width*.22);c.strokeStyle='#dce5e6aa';c.lineWidth=2;c.stroke();c.lineCap='butt';};
 link(points[0],points[1],s*.19);link(points[1],points[2],s*.15);
 points.forEach((q,i)=>{dot(q,s*(i===2?.084:.13),'#243943','#8ba7b0');dot(q,s*(i===2?.038:.066),i===2?'#56d9bd':'#b6c9cc','#435d68');});
 const tip=points[2],gap=sim.grip?.055:.14;
 for(const side of [-1,1]){const q=P(tip.x+side*gap,tip.y+.05,tip.z),end=P(q.x,q.y-.14,q.z);line(tip,q,'#b8cbd1',s*.045);line(q,end,'#96abb4',s*.045);}
 if(sim.held)cube(sim.blocks.find(b=>b.id===sim.held));
 const target=sim.target,t=p(target);line(P(target.x,0,target.z),target,sim.blocked?'#ff9e72':'#a1e4d4');ring(target.x,target.z,.015,.08,'#a1e4d4');
 c.strokeStyle=sim.blocked?'#ff9e72':'#67f0ce';c.lineWidth=1.5;c.setLineDash([3,3]);c.beginPath();c.arc(t[0],t[1],12,0,Math.PI*2);c.stroke();c.setLineDash([]);c.beginPath();c.moveTo(t[0]-17,t[1]);c.lineTo(t[0]+17,t[1]);c.moveTo(t[0],t[1]-17);c.lineTo(t[0],t[1]+17);c.stroke();
 if(dist(target,tip)>.05){c.setLineDash([5,5]);line(tip,target,'#6bcbbd88');c.setLineDash([]);}
 const origin=P(1.62,.02,-.15);line(origin,P(1.92,.02,-.15),'#ff847e',2);line(origin,P(1.62,.32,-.15),'#78e6ae',2);line(origin,P(1.62,.02,.15),'#72b7ff',2);
 for(const [label,q,col] of [['X',P(1.98,.02,-.15),'#ff847e'],['Y',P(1.62,.37,-.15),'#78e6ae'],['Z',P(1.62,.02,.21),'#72b7ff']]){c.fillStyle=col;c.fillText(label,...p(q));}
}
