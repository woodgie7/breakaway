import {radians,clamp} from './settings.js';
import {obstructed,segmentBox} from './course.js';
const {hypot,min,max,sin,cos,abs}=Math;
export function hand(p,c,enemy=false){
  const hd=c.throwing==='HD';
  if(hd)return {x:enemy?-.36:.41,y:enemy?1.48:1.62,s:enemy?-.32:.25};
  const a=p.angle+(enemy?Math.PI:0);
  const x=enemy?.36:c.hand,s=enemy?.32:.39;
  return {x:x*cos(a)-s*sin(a),s:x*sin(a)+s*cos(a),y:enemy?1.48:1.62-(p.slidePose||0)*.85};
}
export function muzzle(p,c,enemy=false){
  const v=p.hand=hand(p,c,enemy);
  return {x:p.x+v.x,s:p.s+v.s,y:p.y+v.y};
}
export function at(ray,t){
  return {x:ray.x+ray.dx*t,y:ray.y+ray.dy*t,s:ray.s+ray.ds*t};
}
// Aim is evaluated in the camera's world space. Occlusion from both the
// shoulder and hand counts, so an enemy behind a stall never gets a lock.
export function target(g,ray,automatic=false){
  const {player:p,enemies,solids,c}=g;
  const hd=c.throwing==='HD';
  const start=muzzle(p,c);
  let pick=null,best=Infinity;
  for(const e of g.aimables||enemies){
    if(e.down||abs(e.s-p.s)>c.reach)continue;
    const ds=e.s-p.s,dx=e.x-p.x,dist=hypot(ds,dx);
    if(dist>c.reach||dist<.28||hd&&ds<-.45)continue;
    const centre=e.disc?e.y:(e.y||0)+(e.big?1.65:1.17);
    const x=e.x-ray.x,s=e.s-ray.s,y=centre-ray.y;
    const depth=x*ray.dx+s*ray.ds+y*ray.dy;
    if(depth<=.01)continue;
    const projected=at(ray,depth);
    const miss=hypot(e.x-projected.x,e.s-projected.s,max(0,abs(projected.y-centre)-(e.disc?.54:.7)));
    const aim={x:e.x,y:centre,s:e.s};
    if(!hd&&(obstructed(start,aim,solids,.1)||obstructed(ray,aim,solids)))continue;
    let rank;
    if(automatic){
      if(!hd&&!e.disc&&(depth/hypot(x,y,s)<.45||ds*ray.ds+dx*ray.dx<.02))continue;
      rank=dist+(hd?abs(dx):miss)*.95-(e.disc?23:0);
    }else{
      const angle=c.assist==='Off'?0:c.cone*(c.assist==='Strong'?1.85:1);
      const bound=hd?depth*(ray.touch?.19:.117)+.76:c.ballRadius*.83+depth*Math.tan(angle*radians);
      if(miss>bound)continue;
      rank=miss/depth+dist*.00073;
    }
    if(rank<best){best=rank;pick=e}
  }
  return pick;
}
export function playerAim(g,ray,auto,kind){
  const {player:p,c,solids}=g;
  const start=muzzle(p,c),speed=kind===2?c.specialSpeed:c.ballSpeed;
  const e=target(g,ray,auto);
  const hd=c.throwing==='HD';
  if(e&&(auto||hd||c.assist!=='Off')){
    const flight=hypot(e.x-start.x,e.s-start.s)/speed;
    const lead=auto?1:c.lead;
    const tx=e.legacy?clamp(e.centre+sin(e.phase+e.rate*flight)*e.range*c.wave,e.minX,e.maxX):e.x+clamp(e.vx*flight*lead,-1.45,1.45);
    const ts=e.legacy?e.s:e.s+clamp(e.vs*flight*lead,-1.2,1.2);
    return {start,end:{x:tx,y:e.disc?e.y:(e.y||0)+(e.big?1.65:1.14),s:ts},e};
  }
  if(hd&&auto)return {start,end:{x:p.x+sin(-p.angle)*2,y:p.base+1.1,s:start.s+24}};
  // Unassisted throws intersect the actual ray. Prefer the visible surface,
  // including the ground and the depth of an enemy we are pointing at.
  let range=e?max(.08,(e.x-ray.x)*ray.dx+(e.s-ray.s)*ray.ds+((e.disc?e.y:e.y+(e.big?1.65:1.14))-ray.y)*ray.dy):39;
  if(ray.dy<-.001)range=min(range,(ray.y-.17)/-ray.dy);
  const far=at(ray,range);
  let fraction=1;
  for(const o of solids)if(!o.removed)fraction=min(fraction,segmentBox(ray,far,o));
  const end=at(ray,max(.15,range*fraction));
  if(hd)end.s=max(start.s+.64,end.s);
  return {start,end,e};
}
export function projectile(kind,start,end,speed,arc,owner){
  const length=hypot(end.x-start.x,end.s-start.s);
  const travel=max(.06,length/speed,abs(end.y-start.y)/speed);
  return {...start,kind,owner,travel,arc,origin:{...start},target:{...end},
    vx:(end.x-start.x)/travel,vs:(end.s-start.s)/travel,
    vy:(end.y-start.y)/travel+.5*arc*travel,age:0,tail:[],seen:new Set(),gone:false,connected:false};
}
export function advanceBall(b,dt){
  b.x+=b.vx*dt;b.s+=b.vs*dt;b.y+=b.vy*dt-.5*b.arc*dt*dt;
  b.vy-=b.arc*dt;b.age+=dt;
}
// Swept horizontal cylinder and vertical slab. Thin walls and fast balls
// work even when an entire contact would fall between two fixed steps.
export function contact(a,b,p,r,height){
  const vx=b.x-a.x,vs=b.s-a.s,vy=b.y-a.y,x=a.x-p.x,s=a.s-p.s;
  const q=vx*vx+vs*vs,t=vx*x+vs*s,d=x*x+s*s-r*r;
  const det=t*t-q*d;
  if(det<0||q<1e-12&&d>0)return Infinity;
  let lo=q>1e-12?max(0,(-t-Math.sqrt(det))/q):0;
  let hi=q>1e-12?min(1,(-t+Math.sqrt(det))/q):1;
  if(abs(vy)<1e-10){
    if(a.y<p.y-.03||a.y>p.y+height)return Infinity;
  }else{
    const f=(p.y-.03-a.y)/vy,g=(p.y+height-a.y)/vy;
    lo=max(lo,min(f,g));hi=min(hi,max(f,g));
  }
  return lo<=hi?lo:Infinity;
}
