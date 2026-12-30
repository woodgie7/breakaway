// Enemy decisions use the run seed only. Decorative particles cannot affect them.
import {clamp,approach,damp} from './settings.js';
import {phaseRate,bodyScale} from './gait.js';
import {widthAt,overlaps,obstructed,spawns,court,groundAt,gapStart,gapEnd} from './course.js';
import {sticky} from './crossing.js';
const {sin,cos,hypot,atan2,min,max,abs,PI}=Math;
const traits={
  Commissioner:{move:1,range:18,dodge:0,cover:0,error:.8,rest:.89},
  Scout:  {move:1,  range:13,dodge:.82, cover:.8,  error:1.22,rest:1.05},
  Guard:  {move:.85,range:15,dodge:.58, cover:1.35,error:.92,rest:1},
  Charger:{move:1.2,range:7, dodge:1,   cover:.44, error:1.15,rest:.86},
  Sniper: {move:.74,range:19,dodge:.74, cover:1.21,error:.63,rest:1.18}
};
export const tierOf=c=>c.density==='Insane'?2:c.density==='Hard'?1:0;
export function lineup(c,all=false){
  return spawns.map(([x,s,name,range,tier],id)=>({
    tier,behind:false,
    id,x,x0:x,s,s0:s,y:groundAt(x,s),base:groundAt(x,s),name,range,trait:traits[name],vx:0,vs:0,v:0,gaitX:0,gaitS:0,speed:0,surge:0,sway:0,phase:id*1.71,
    rate:(1.18+.14*(id%4))*1.19,angle:0,step:0,full:c.enemyHP,hp:c.enemyHP,down:false,
    active:false,state:'watch',timer:0,wind:0,charge:0,cd:.26+id%3*.116,shot:0,hitSide:1,
    slow:0,flash:0,fall:0,evade:0,reaction:0,recover:0,stun:0,impulseX:0,impulseS:0,
    goalX:x,goalS:s,remember:0,peek:0,tries:0,dodgeCD:0
  })).map(e=>e.name!=='Commissioner'?e:Object.assign(e,{
    big:true,full:c.bossHP,hp:c.bossHP,phaseHit:0,shield:0,pace:0
  })).filter(e=>all||e.tier<=tierOf(c));
}
const chest=(p,y)=>({x:p.x,y:y+(p.y||0),s:p.s});
export function sight(e,p,solids){
  return !obstructed(chest(e,1.56),chest(p,p.duck?.74:1.23),solids,.07);
}
function legal(x,s,solids,others,e){
  if(abs(x)>widthAt(s)-.28||s<0||s>gapStart-1&&s<gapEnd+1)return false;
  for(const o of solids)if(!o.removed&&overlaps({x,s},o,.41))return false;
  return !others.some(b=>b!==e&&!b.down&&hypot(b.x-x,b.s-s)<.93);
}
function position(e,g,dt,x,z){
  const {solids,enemies}=g;
  let a=e.x+x*dt,b=e.s+z*dt;
  if(legal(a,e.s,solids,enemies,e))e.x=a;
  if(legal(e.x,b,solids,enemies,e))e.s=b;
}
function chooseCover(e,g){
  const {solids,player:p,enemies}=g;
  let cost=12,spot=null;
  for(const o of solids){
    if(o.removed||o.h<1.23||o.bottom||o.w>6||abs(o.s-e.s)>9)continue;
    const s=o.s+Math.sign(o.s-p.s||1)*(o.d/2+.8);
    const x=clamp(o.x,-widthAt(s)+.55,widthAt(s)-.55);
    const d=hypot(x-e.x,s-e.s);
    if(d>=cost||abs(s-e.s0)>9||!legal(x,s,solids,enemies,e))continue;
    // Reject cover with no room to lean out on either side.
    const sides=[-1,1].map(k=>x+k*(o.w*.5+1.09)).filter(a=>
      legal(a,s,solids,enemies,e)&&sight({x:a,s,y:groundAt(a,s)},p,solids));
    if(!sides.length)continue;
    cost=d;spot={x,s,peek:sides.sort((a,b)=>abs(a-p.x)-abs(b-p.x))[0]};
  }
  return spot;
}
function decide(e,g,clear){
  const {player:p,c,rng,solids,enemies}=g;
  e.timer=c.rethink*(.78+rng()*.52);
  if(e.state==='cover'&&e.hide){
    e.state='peek';e.goalX=e.hide.peek;e.goalS=e.hide.s;e.hide=null;return;
  }
  if(e.peek>0&&c.cover>0){
    const spot=chooseCover(e,g);
    if(spot){
      e.state='cover';e.hide=spot;e.goalX=spot.x;e.goalS=spot.s;
      e.timer=c.cover*e.trait.cover+.15;e.peek=0;return;
    }
    e.peek=0;
  }
  const distance=hypot(p.x-e.x,p.s-e.s),want=e.trait.range;
  const side=Math.sign(e.x-p.x)||(e.id%2?1:-1);
  const ds=clamp((distance-want)*.61,-2.7,4)*Math.sign(p.s-e.s);
  const z=clamp(e.s+ds,e.s0-c.chase,e.s0+c.chase);
  // Prefer a short unobstructed path with a firing lane. If a crate
  // blocks that path, allow a lateral waypoint before advancing.
  let best=-Infinity;
  for(const k of [1,-1,0]){
    const dx=k*side*(1.55+rng()*2.1);
    for(const s of [z,e.s]){
      const x=clamp(e.x+dx+(p.x-e.x)*.22,-widthAt(s)+.6,widthAt(s)-.6);
      if(!legal(x,s,solids,enemies,e))continue;
      if(obstructed(chest(e,.8),{x,s,y:groundAt(x,s)+.8},solids,.36))continue;
      const visible=sight({x,s,y:groundAt(x,s)},p,solids);
      const value=(visible?6:0)-abs(hypot(p.x-x,p.s-s)-want)*.4+
        (k!==0?1.25:0)+rng()*.55-abs(x-e.x0)*.16;
      if(value>best){best=value;e.goalX=x;e.goalS=s}
    }
  }
  e.state=clear?'strafe':'seek';
}
function evade(e,g){
  if(e.dodgeCD>0||e.wind>0||e.state==='notice')return;
  for(const b of g.bullets){
    if(b.kind!==0||b.gone||b.seen.has(e.id))continue;
    const dx=e.x-b.x,ds=e.s-b.s;
    const u=(b.vx*dx+b.vs*ds)/(b.vx*b.vx+b.vs*b.vs+.01);
    if(u<.13||u>.39||hypot(dx-u*b.vx,ds-u*b.vs)>1.32)continue;
    b.seen.add(e.id);
    if(g.rng()>=g.c.evasion*e.trait.dodge)return;
    const side=g.rng()<.5?-1:1;
    for(const sign of [side,-side]){
      const x=e.x+sign*1.65;
      if(!legal(x,e.s,g.solids,g.enemies,e))continue;
      e.goalX=x;e.goalS=e.s;e.state='dodge';e.timer=e.evade=.29;e.dodgeCD=1.85;return;
    }
  }
}
// Off-screen opponents get their own cue. Commit to a lane before release,
 // so lateral movement still dodges a throw from behind.
function telegraph(e,g){
  const {player:p,c,rng}=g;
  e.state='wind';e.charge=e.wind=c.tell;
  e.aimX=p.x+c.predict*p.vx+sin(rng()*2*PI)*c.error*e.trait.error;
  e.behind=!e.big&&e.s<p.s;
  e.aimS=p.s+c.predict*p.vs;
  if(e.behind){
    e.aimX=clamp(e.aimX,-widthAt(p.s),widthAt(p.s));
    g.emit('rear',e);
  }
  e.aimY=p.y+.92+(rng()-.5)*c.error*.37;
  g.volley=c.separation;
  g.emit('ready',e);
}
function commissioner(e,g,dt){
  const {player:p,c}=g;
  if(p.s<court){e.active=false;e.wind=0;e.state='watch';return}
  if(!e.active){
    e.active=true;e.cd=.75;e.state='notice';
    if(!e.introduced){e.introduced=true;g.emit('court',e)}
  }
  if(e.shield>0){e.state='shield';return}
  if(e.wind>0){
    e.wind=max(0,e.wind-dt);
    if(!e.wind){g.enemyThrow(e);e.state='reset'}
    return;
  }
  e.state='strafe';e.pace+=dt*(e.slow>0?.41:1);
  const dir=g.north?-1:1;
  e.x=sin(e.pace*.89)*e.range*dir;
  e.angle=atan2(p.x-e.x,e.s-p.s);
  e.cd=max(0,e.cd-dt);
  if(e.cd<=0&&g.volley<=0&&g.enemies.filter(o=>o.wind>0).length<c.throwers)telegraph(e,g);
}
function stepEnemy(e,g,dt){
  const {player:p,c,solids}=g,legacy=c.enemies==='HD';
  const ds=e.s-p.s,dx=e.x-p.x,d=hypot(ds,dx);
  for(const k of ['flash','shot','evade','dodgeCD','timer','reaction','stun','recover','peek'])
    e[k]=max(0,e[k]-dt);
  if(e.down){
    e.fall+=dt;
    if(e.fall<.41)position(e,g,dt,e.impulseX,e.impulseS);
    e.impulseX*=.93;e.impulseS*=.93;return;
  }
  if(e.big){commissioner(e,g,dt);return}
  if(d>max(52,c.notice+8)){e.active=false;e.wind=0;e.state='watch';return}
  if(legacy){
    if(e.legacy!==true){e.centre=!g.clock||g.clock<=dt?e.x0:e.x-sin(e.phase)*e.range*c.wave;e.line=e.s}
    e.legacy=true;e.phase+=dt*e.rate;
    // A change in patrols may start a sinusoidal patrol beside V3 cover.
    // Stop the wave at the nearest solid on each side of the current lane.
    e.maxX=widthAt(e.s)-.28;e.minX=-e.maxX;
    for(const o of solids){
      if(o.removed||abs(o.s-e.s)>=o.d/2+.41)continue;
      const r=o.w/2+.411;
      if(o.x>e.x)e.maxX=min(e.maxX,o.x-r);
      else e.minX=max(e.minX,o.x+r);
    }
    e.x=clamp(e.centre+sin(e.phase)*e.range*c.wave,e.minX,e.maxX);
    e.angle=atan2(-dx,max(2,ds))*.83;
    if(ds>24.8||ds<.95){e.wind=0;e.active=false;return}
    e.active=true;
    if(e.wind>0){
      e.wind=max(0,e.wind-dt);
      if(!e.wind)g.enemyThrow(e);
    }else if((e.cd-=dt)<=0){
      e.charge=e.wind=c.tell;e.aimX=p.x+.176*p.vx;e.aimY=p.y+.89;g.emit('ready',e);
    }
    return;
  }
  if(e.legacy){
    e.legacy=false;e.timer=0;e.wind=0;e.active=false;e.state='watch';
  }
  if(e.stun>0){
    position(e,g,dt,e.impulseX,e.impulseS);
    e.impulseX*=.91;e.impulseS*=.91;
    e.state=e.reaction>0?'flinch':e.stun>c.recover?'stumble':'recover';
    if(e.state==='recover')e.recover=e.stun;
    return;
  }
  // Only throw back within this section. Crossing a checkpoint ends pursuit.
  const range=c.rearRange;
  if(d>c.notice+4||ds< -range||e.s0<p.checkpoint&&p.checkpoint>0){
    e.active=false;e.state='watch';e.wind=0;return;
  }
  const clear=sight(e,p,solids);
  if(!e.active){
    if(d>c.notice||(!clear&&d>c.notice*.56))return;
    e.active=true;e.timer=c.alert;e.state='notice';e.cd=c.alert+.21+(e.id%5)*.069;e.tries++;
    g.emit('notice',e);
  }
  const angle=atan2(-dx,ds);
  e.angle+=atan2(sin(angle-e.angle),cos(angle-e.angle))*(1-Math.exp(-dt*12));
  e.cd=max(0,e.cd-dt);
  if(e.wind>0){
    e.wind=max(0,e.wind-dt);
    if(!e.wind){
      // If the runner passed during the wind-up, start a new rear tell.
      if(clear&&d>=1.35&&(e.behind?ds<-.55&&ds>=-range:ds>-.55))g.enemyThrow(e);
      else e.cd=.26;
      e.timer=0;e.peek=1;e.state='reset';
    }
    return;
  }
  if(e.state==='notice'&&e.timer>0)return;
  evade(e,g);
  if(e.timer<=0||['stumble','flinch','recover'].includes(e.state))decide(e,g,clear);
  const speed=e.evade>0?c.sidestep:c.enemySpeed*e.trait.move;
  const dist=hypot(e.goalX-e.x,e.goalS-e.s);
  const v=min(speed*(e.slow>0?.38:1),dist/dt)/max(.001,dist);
  const dv=dt*(e.evade>0?56:19);
  const vx=approach(e.vx,(e.goalX-e.x)*v,dv),vs=approach(e.vs,(e.goalS-e.s)*v,dv);
  position(e,g,dt,vx,vs);
  const rear=ds< -1.65&&-ds<range;
  if(e.cd<=0&&e.evade<=0&&e.state!=='cover'&&clear&&(ds>.55||rear)&&d>2.7&&d<c.notice&&g.volley<=0){
    const occupied=g.enemies.filter(a=>!a.down&&a.wind>0).length;
    if(occupied<c.throwers)telegraph(e,g);
  }
}
// Visual only. Ease the direction and lean, and step at the pace of travel.
function footwork(e,dt){
  const v=min(9,hypot(e.vx,e.vs)),k=v/max(.001,hypot(e.vx,e.vs)),x=e.gaitX,s=e.gaitS;
  e.gaitX=damp(x,e.vx*k,18,dt);e.gaitS=damp(s,e.vs*k,18,dt);
  e.speed=damp(e.speed,v,18,dt);
  e.step+=dt*v*phaseRate(e.speed,undefined,bodyScale[e.big?'boss':'agent']);
  const a=(e.gaitX-x)/dt/19,b=(e.gaitS-s)/dt/19;
  // A defender at angle zero faces back up the course, toward -s.
  e.surge=damp(e.surge,clamp(a*sin(e.angle)-b*cos(e.angle),-1,1),10,dt);
  e.sway=damp(e.sway,clamp(-a*cos(e.angle)-b*sin(e.angle),-1,1),10,dt);
}
export function defend(g,dt){
  g.volley=max(0,g.volley-dt);
  for(const e of g.enemies){
    // Distant patrols are dormant. Don't test cover, puddles and timers for
    // a squad in another block when the player is in the inspection court.
    if(!e.big&&abs(e.s-g.player.s)>max(53,g.c.notice+9)&&!e.active&&!e.wind&&
      (!e.down||e.fall>=.73)&&!e.stun&&!e.shot&&!e.flash)continue;
    const x=e.x,s=e.s;
    e.slow=sticky(g,e)?.32:max(0,e.slow-dt);
    stepEnemy(e,g,dt);
    e.y=e.base=groundAt(e.x,e.s);
    e.v=e.vx=(e.x-x)/dt;e.vs=(e.s-s)/dt;
    footwork(e,dt);
  }
}
export function react(e,b,c){
  const special=b.kind===2,vx=special?e.x-b.x:b.vx,vs=special?e.s-b.s:b.vs;
  const n=max(.1,hypot(vx,vs));
  const side=(b.x-e.x)*cos(e.angle)+(b.s-e.s)*sin(e.angle);
  e.hitSide=Math.sign(abs(side)>.05?side:-vx)||1;
  e.flash=c.flash;e.flashLength=c.flash;
  if(c.reactions==='HD'){e.hitSide=0;return}
  e.wind=0;e.reaction=c.flinch;e.stun=c.flinch+c.stumble+c.recover;
  e.impulseX=c.knock*vx/n;e.impulseS=c.knock*vs/n;e.peek=e.stun+1;
  e.cd=max(e.cd,e.stun+.19);e.timer=0;e.state='flinch';e.evade=0;
}
