import {add,sub,mul,cross,norm} from './camera.js';
export const color=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
export class Geometry{
  constructor(){this.triangles=[];this.lines=[];}
  vertex(array,p,n,c,metal=0){array.push(...p,...n,...c,metal);}
  tri(a,b,c,paint,metal=0,normals=null){
    const flat=norm(cross(sub(b,a),sub(c,a)));
    [a,b,c].forEach((p,i)=>this.vertex(this.triangles,p,normals?.[i]||flat,paint,metal));
  }
  quad(a,b,c,d,paint,metal=0){this.tri(a,b,c,paint,metal);this.tri(a,c,d,paint,metal);}
  line(a,b,c){this.vertex(this.lines,a,[0,1,0],c,-1);this.vertex(this.lines,b,[0,1,0],c,-1);}
  box(center,size,paint,metal=0,basis=[[1,0,0],[0,1,0],[0,0,1]]){
    const p=(i,j,k)=>add(center,add(mul(basis[0],i*size[0]/2),add(mul(basis[1],j*size[1]/2),mul(basis[2],k*size[2]/2))));
    const a=p(-1,-1,-1),b=p(1,-1,-1),c=p(1,-1,1),d=p(-1,-1,1),e=p(-1,1,-1),f=p(1,1,-1),g=p(1,1,1),h=p(-1,1,1);
    this.quad(a,b,c,d,paint,metal);this.quad(e,h,g,f,paint,metal);this.quad(a,e,f,b,paint,metal);this.quad(b,f,g,c,paint,metal);this.quad(c,g,h,d,paint,metal);this.quad(d,h,e,a,paint,metal);
  }
  cylinder(a,b,r1,r2,paint,metal=0,steps=28){
    const axis=norm(sub(b,a)),u=norm(cross(Math.abs(axis[1])>.92?[1,0,0]:[0,1,0],axis)),v=cross(axis,u);
    for(let i=0;i<steps;i++){
      const normal=t=>add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
      const n0=normal(i*2*Math.PI/steps),n1=normal((i+1)*2*Math.PI/steps);
      const p=add(a,mul(n0,r1)),q=add(a,mul(n1,r1)),r=add(b,mul(n1,r2)),s=add(b,mul(n0,r2));
      this.tri(p,q,r,paint,metal,[n0,n1,n1]);this.tri(p,r,s,paint,metal,[n0,n1,n0]);this.tri(a,q,p,paint,metal,[mul(axis,-1),mul(axis,-1),mul(axis,-1)]);this.tri(b,s,r,paint,metal,[axis,axis,axis]);
    }
  }
  ring(center,r,paint,steps=80){
    for(let i=0;i<steps;i++){const a=i*2*Math.PI/steps,b=(i+1)*2*Math.PI/steps;this.line(add(center,[r*Math.cos(a),0,r*Math.sin(a)]),add(center,[r*Math.cos(b),0,r*Math.sin(b)]),paint);}
  }
}
