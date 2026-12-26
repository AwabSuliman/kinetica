export const add=(a,b)=>a.map((v,i)=>v+b[i]);
export const sub=(a,b)=>a.map((v,i)=>v-b[i]);
export const mul=(a,s)=>a.map(v=>v*s);
export const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const norm=a=>mul(a,1/(Math.hypot(...a)||1));
export const xyz=p=>[p.x,p.y,p.z];
export function defaultCamera(){return {yaw:.68,pitch:.42,scale:4.1,center:[0,.72,.8]};}
export function cameraBasis(camera,aspect=1){
  const {yaw,pitch,scale,center}=camera;
  const back=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
  const right=norm(cross([0,1,0],back)),up=cross(back,right);
  return {right,up,back,center,scale,width:scale*aspect};
}
export function projectPoint(point,camera,w,h){
  const b=cameraBasis(camera,w/h),p=sub(point,b.center);
  return [(dot(p,b.right)/b.width+.5)*w,(.5-dot(p,b.up)/b.scale)*h];
}
export function unprojectAtHeight(x,y,height,camera,w,h){
  const b=cameraBasis(camera,w/h);
  const plane=add(b.center,add(mul(b.right,(x/w-.5)*b.width),mul(b.up,(.5-y/h)*b.scale)));
  if(Math.abs(b.back[1])<.0001)return null;
  const p=add(plane,mul(b.back,(height-plane[1])/b.back[1]));
  return {x:p[0],y:p[1],z:p[2]};
}
export function orbit(camera,dx,dy){camera.yaw-=dx*.008;camera.pitch=Math.max(.16,Math.min(1.40,camera.pitch+dy*.007));}
export function pan(camera,dx,dy,height){const b=cameraBasis(camera);camera.center=add(camera.center,add(mul(b.right,-dx*b.scale/height),mul(b.up,dy*b.scale/height)));}
export function zoom(camera,delta){camera.scale=Math.max(1.35,Math.min(8,camera.scale*Math.exp(delta*.0011)));}
