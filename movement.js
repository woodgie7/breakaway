import {approach,clamp,damp} from './settings.js';
import {finish,groundAt,roofTop,overlaps,surfaceAt,widthAt,inGap,gapStart,gapEnd} from './course.js';
import {phaseRate} from './gait.js';
const {hypot,min,max,abs,cos,sin,atan2}=Math;

export function runnerAt(x,s,c,north=false){
  const base=groundAt(x,s);
  return {x,s,y:base,base,launchBase:base,north,sticky:false,plunge:0,swimming:false,checkpoint:0,limit:finish+.2,vx:0,vs:0,vy:0,hp:c.hearts,food:3,furthest:s,phase:0,speed:0,
    dash:0,dashCD:0,slide:0,slideQueue:0,underQueue:0,vaultPush:0,autoVault:false,launchTime:0,pushReady:false,runBreak:1,slidePose:0,roofSlide:false,roofPose:0,airPose:0,gaitX:0,gaitS:0,surge:0,sway:0,lead:1,localSide:0,duck:false,dx:0,ds:1,land:0,vault:0,grace:0,
    surface:surfaceAt(x,s,c,north),grounded:true,angle:0,immune:0,hurt:0,kick:0,shake:0,stagger:0,
    waiting:true,shot:0,wind:0,windTime:c.wind,cd:0,spec:false,refill:0,stuck:0,step:0};
}
export const actorHeight=p=>p.duck?1.01:2.02;
export function intent(right,up,yaw){
  const n=max(1,hypot(right,up)),a=cos(yaw),b=sin(yaw);
  return [(right*a+up*b)/n,(up*a-right*b)/n];
}
// Either key can arrive first. Pair movement with a fresh jump for the
// first 80 ms, without waiting for the second key or adding another jump.
export const launchPair=.08;
const fade=.04;
export const launchWindow=launchPair+fade;
export const launchLift=.033;
const underRoof=(p,solids)=>solids.some(o=>!o.removed&&o.bottom&&p.y<o.bottom&&overlaps(p,o));
const canJump=(p,dt=0)=>(p.grounded||p.grace>dt)&&p.vy<=.01;
function takeoffSpeed(p,c,dt){
  if(!p.autoVault)return c.jump;
  // Gravity is applied before each rise. Subtract half a tick from
  // both speeds to match the integrated peak, even on the way down.
  const half=c.gravity*dt*.5;
  const remaining=(c.jump-half)**2-2*c.gravity*max(0,p.y-p.launchBase);
  return max(p.vy,half+Math.sqrt(max(0,remaining)));
}
export function pendingLift(g,dt,fraction){
  const {player:p,c}=g;
  if(c.movement==='HD'||p.plunge||p.roofSlide||!(canJump(p,dt)||p.autoVault)||underRoof(p,g.solids))return 0;
  return launchLift+max(0,takeoffSpeed(p,c,dt)-c.gravity*dt)*dt*.5*fraction;
}
function jump(p,i,c,legacy,dt,event,forward){
  // Push off whichever foot is down. The other knee leads the leap.
  if(p.grounded)p.lead=p.phase/(2*Math.PI)%1<.5?-1:1;
  // On syrup a brief lift of the thumb can take a runner below the
  // launch speed in 40 ms. Allow the same pair window as W + Space.
  const regrip=!legacy&&forward>.55&&p.vs>0&&p.runBreak<=launchPair;
  const atLip=p.s>=gapStart-5&&p.s<=gapEnd+.05&&(p.vs>2.2||regrip);
  if(c.gap&&atLip)p.vs=max(p.vs,10.35);
  p.launchTime=legacy?0:launchWindow;
  p.pushReady=!legacy&&!p.autoVault&&p.dash<=0&&p.stagger<=0;
  p.vy=takeoffSpeed(p,c,dt);p.y=max(0,p.y)+(legacy?.129:launchLift);p.vault=legacy?.155:0;
  p.grace=p.slide=p.slideQueue=p.underQueue=0;p.duck=p.grounded=p.autoVault=false;i.jump=0;event('jump');
}
export function move(p,i,yaw,dt,solids,c,event){
  const legacy=c.movement==='HD',facing=c.camera==='HD'?0:yaw;
  let [x,z]=intent(i.right,i.up,facing);
  const force=hypot(x,z),dirX=force>.08?x/force:sin(facing),dirZ=force>.08?z/force:cos(facing);
  const oldX=p.x,oldS=p.s,oldY=p.y,oldVX=p.vx,oldVS=p.vs,prior=hypot(p.vx,p.vs);
  // A roof landing commits to the downhill slide until the eave. Leave
  // the camera and throwing free, with a little steering along the roof.
  if(p.roofSlide){i.jump=p.slideQueue=p.underQueue=0;i.slide=i.dodge=false}
  p.surface=p.roofSlide?'roof':p.sticky?'syrup':surfaceAt(p.x,p.s,c,p.north);
  const grip=p.surface==='ice'?c.iceGrip:p.surface==='sand'?c.sandGrip:p.surface==='drift'?.62:c.grip;
  const heavy=p.surface==='water'||p.surface==='drift'||p.surface==='sand';
  const maxSpeed=p.sticky?c.syrupGrip:p.surface==='sand'?c.sandSpeed:p.surface==='water'?c.waterSpeed:p.surface==='drift'?c.driftSpeed:1;
  const entering=heavy&&p.grounded&&!p.swimming;
  p.swimming=heavy&&p.grounded;
  if(entering)event('wade',p);
  for(const k of ['dash','dashCD','stagger','immune','grace','vault','slide','cd','shot','refill','launchTime'])p[k]=max(0,p[k]-dt);
  p.shake=damp(p.shake,0,7.2,dt);p.hurt=damp(p.hurt,0,5,dt);p.kick=damp(p.kick,0,13,dt);
  p.land=damp(p.land,0,14,dt);
  const under=underRoof(p,solids);
  if(p.grounded&&!p.roofSlide)p.grace=c.grace/1000;
  if(i.dodge&&p.dashCD<=0&&p.stagger<=0){
    p.dx=legacy&&force<=.08?(p.x>=0?-1:1):dirX;p.ds=legacy&&force<=.08?0:dirZ;
    p.dash=c.dashTime;p.dashLength=c.dashTime;p.dashCD=c.dashRest;p.slide=0;
    p.immune=max(p.immune,c.dodgeSafe);event('dodge');
  }
  p.slideQueue=i.slide&&!under?.24:max(0,p.slideQueue-dt);
  const required=legacy&&p.s>=370&&p.s<627;
  if((!legacy||required)&&p.slideQueue>0&&p.grounded&&!under&&p.slide<=0&&p.stagger<=0){
    // A late press at the lip still works while pushing into the passage.
    // Elsewhere a slide needs run-up speed.
    const atLip=prior<c.minSlide&&force>.1&&solids.some(o=>
      !o.removed&&o.bottom>=1.02&&overlaps({x:p.x+dirX*.31,s:p.s+dirZ*.31},o));
    if(prior>=c.minSlide||atLip){
      const v=min(c.dashSpeed+2,max(prior,c.minSlide)+c.slideKick);
      p.vx=v*(atLip?dirX:p.vx/prior);p.vs=v*(atLip?dirZ:p.vs/prior);
      p.slide=c.slideTime;p.dash=p.slideQueue=0;event('slide');
    }
  }
  i.slide=i.dodge=false;
  if(legacy&&!required)p.slide=0;
  p.duck=p.roofSlide||p.slide>0||under;
  // Keep the press separate from holding Space. A low roof delays a jump
  // until the runner emerges. Do not save it indefinitely if they stop.
  if(!legacy&&under&&i.jump>0){p.underQueue=.65;i.jump=0}
  const queued=i.jump>0||p.underQueue>0||legacy&&i.heldJump;
  // A press on either side of an automatic vault's peak takes over
  // once, using only the remaining height of a regular jump.
  if(queued&&!under&&!p.roofSlide&&(canJump(p)||!legacy&&p.autoVault))jump(p,i,c,legacy,dt,event,z);
  i.jump=max(0,i.jump-dt);
  p.underQueue=max(0,p.underQueue-dt);
  if(p.roofSlide){
    p.vx=approach(max(p.vx,3.7),8.9,11.5*dt);
    p.vs=damp(p.vs,z*3.8,5,dt);
  }else if(p.dash>0){
    p.vx=p.dx*c.dashSpeed;p.vs=p.ds*c.dashSpeed;
  }else if(p.stagger<=0){
    const tx=x*c.strafe,tz=z*(z>=0?c.speed:c.reverse);
    if(legacy&&!p.slide){
      p.vx=damp(p.vx,tx*maxSpeed,x?25:34,dt);p.vs=damp(p.vs,tz*maxSpeed,z?22:34,dt);
    }else if(p.slide>0){
      const v=hypot(p.vx,p.vs),k=max(0,v-dt*c.slideDrag*grip);
      const turn=clamp((p.vs*x-p.vx*z)/max(1,v),-1,1)*c.slideTurn*dt/max(1,v);
      const a=p.vx,b=p.vs;
      p.vx=k*(a*cos(turn)+b*sin(turn))/max(.001,v);
      p.vs=k*(b*cos(turn)-a*sin(turn))/max(.001,v);
    }else if(!p.grounded){
      // Air input can rotate speed carried out of a dodge or a running jump.
      if(force>.08){
        const goal=hypot(i.right*c.strafe,i.up*(i.up<0?c.reverse:c.speed))/max(1,hypot(i.right,i.up));
        // Starting a run and jumping together used to apply only air
        // steering. Give one push from the launch surface, even when the
        // direction arrives just after Space. Keep existing momentum.
        if(p.pushReady&&p.launchTime>0){
          p.pushReady=false;
          // Keep a brisk first step at the slower run pace. Grip still
          // limits the push on ice and deep ground.
          const launch=min(goal*.85*maxSpeed,c.accel*grip*.195*min(1,force))*min(1,p.launchTime/fade);
          if(prior<launch&&p.vx*dirX+p.vs*dirZ>=0){
            p.vx+=dirX*(launch-prior);p.vs+=dirZ*(launch-prior);
          }
        }
        const speed=max(prior,goal),blend=min(1,c.air*dt/max(1,speed));
        const vx=p.vx+(dirX*speed-p.vx)*blend,vs=p.vs+(dirZ*speed-p.vs)*blend;
        const keep=(p.vx*dirX+p.vs*dirZ)>-.25*prior?max(prior,hypot(vx,vs)):hypot(vx,vs);
        const scale=keep/max(.001,hypot(vx,vs));
        p.vx=vx*scale;p.vs=vs*scale;
      }
    }else if(force<.05){
      const speed=approach(prior,0,c.brake*grip*dt),f=speed/max(.001,prior);
      p.vx*=f;p.vs*=f;
    }else{
      // Resolve velocity in the intended direction. Grip controls lateral drift.
      const v=p.vx*dirX+p.vs*dirZ,side=p.vx*dirZ-p.vs*dirX;
      const goal=hypot(i.right*c.strafe,i.up*(i.up<0?c.reverse:c.speed))*maxSpeed/max(1,hypot(i.right,i.up));
      const a=v>goal?c.brake*(1-.78*c.carry):v<0?c.turn:c.accel;
      const next=approach(v,goal,a*grip*dt),slip=approach(side,0,c.turn*grip*dt);
      p.vx=dirX*next+dirZ*slip;p.vs=dirZ*next-dirX*slip;
      // A/D reversals with forward held used to brake the forward axis
      // on every correction. Keep that component moving toward the normal
      // diagonal speed. Work in view space so turning the mouse still works.
      if(i.up&&i.right){
        const sign=Math.sign(i.up),fx=sign*sin(facing),fs=sign*cos(facing);
        const held=oldVX*fx+oldVS*fs;
        const share=abs(i.up)/hypot(i.up,i.right);
        const target=min(goal*share,held+c.accel*grip*dt*share);
        const correction=target-(p.vx*fx+p.vs*fs);
        if(held>=0&&correction>0){p.vx+=correction*fx;p.vs+=correction*fs}
      }
    }
  }
  if(p.sticky&&p.grounded&&p.dash<=0&&p.slide<=0){
    // Syrup grabs feet, but jumping, sliding and dashing break free.
    const k=min(1,c.speed*c.syrupGrip/max(.1,hypot(p.vx,p.vs)));
    p.vx*=k;p.vs*=k;
  }
  // Loose ground takes speed on contact. Dash and jump are ways to skip it.
  if(heavy&&p.grounded&&p.dash<=0&&!p.slide&&maxSpeed<1){
    const v=hypot(p.vx,p.vs),cap=c.speed*maxSpeed;
    if(v>cap){
      const k=max(cap,v-36*dt)/v;
      p.vx*=k;p.vs*=k;
    }
  }
  p.vy-=c.gravity*dt;
  p.y=p.y+p.vy*dt;
  if(!inGap(p.s,c))p.y=max(0,p.y);
  let floor=0,support=null,wasGround=p.grounded;
  const follow=wasGround&&oldY<=p.base+.001&&p.vy<=0;
  function wall(axis){
    if(axis==='x'){p.x=oldX;p.vx=0}else{p.s=oldS;p.vs=0}
    // Repeated normal corrections used to bleed the tangent down to a crawl
    // when holding W+A or W+D into the side of a car or building.
    if(legacy||!wasGround||p.roofSlide||p.slide>0||p.dash>0||p.stagger>0)return;
    const glide=(old,current,target)=>target===0?current:
      Math.sign(target)*max(Math.sign(target)*current,Math.sign(target)*approach(old,target,c.accel*grip*dt));
    if(axis==='x')p.vs=glide(oldVS,p.vs,z*(z>0?c.speed:c.reverse)*maxSpeed);
    else p.vx=glide(oldVX,p.vx,x*c.strafe*maxSpeed);
  }
  const lastPush=p.vaultPush;
  p.vaultPush=0;
  function autoVault(axis){
    if(!wasGround||c.vault!=='Auto'||force<=.1)return false;
    if(prior>=c.vaultSpeed)return true;
    // A brief stick release at the lip can set speed to zero. While the
    // player presses into a low wall, build the same speed they would gain
    // on this surface. Keep the wall solid until the vault actually starts.
    if(p.stagger>0||p.dash>0)return false;
    const goal=(axis==='x'?x*c.strafe:z*(z>=0?c.speed:c.reverse))*maxSpeed;
    if(abs(goal)<c.vaultSpeed||goal*(axis==='x'?p.x-oldX:p.s-oldS)<=0)return false;
    const push=min(abs(goal),lastPush+c.accel*grip*dt);
    if(push<c.vaultSpeed){p.vaultPush=max(push,p.vaultPush);return false}
    if(axis==='x')p.vx=Math.sign(goal)*push;else p.vs=Math.sign(goal)*push;
    return true;
  }
  function solve(axis){
    for(const o of solids){
      if(o.removed||!overlaps(p,o))continue;
      if(o.bottom&&p.y+actorHeight(p)<o.bottom)continue;
      const top=o.roof?roofTop(p.x):o.h;
      if(p.y>=top-.001||(oldY>=top-.003&&p.vy<=0)||o.roof&&(p.roofSlide||follow&&oldY>=top-.18)){
        if(top>=floor){floor=top;support=o}
        continue;
      }
      const rise=o.h-(o.base||0);
      const lip=o.type==='rail'||o.type==='low';
      if(legacy&&lip&&p.vault>0&&p.vy>0){p.y=max(p.y,p.base+.35);continue}
      if(!legacy&&lip&&rise<=c.vaultHeight&&!under&&!p.duck&&
          (autoVault(axis)||p.vy>0&&c.vault!=='Off')){
        if(p.vault<=0){
          if(p.vy<=0){p.vy=max(c.vaultLift,Math.sqrt(2*c.gravity*rise)+.7);p.autoVault=true}
          p.vault=.29;p.grace=0;event('vault');
        }
        continue;
      }
      if(!legacy&&lip&&p.vault>0)continue;
      // Keep pushing into a reachable face while rising. Block the
      // position until the feet actually clear it. Turning away, taller
      // walls and low ceilings still use the ordinary collision response.
      const pressing=axis==='x'?p.vx*x>0:p.vs*z>0;
      if(!legacy&&pressing&&!o.bottom&&p.vy>0&&p.y+p.vy*p.vy/(2*c.gravity)>=top){
        if(axis==='x')p.x=oldX;else p.s=oldS;
      }else wall(axis);
    }
  }
  const edge=widthAt(p.s);
  p.x=clamp(p.x+p.vx*dt,-edge,edge);
  if(abs(p.x)>=edge&&p.x*p.vx>0)wall('x');
  if(groundAt(p.x,p.s)>max(p.base,oldY)+.18)wall('x');
  solve('x');
  const low=legacy?max(p.checkpoint,p.furthest-1):p.checkpoint;
  p.s=clamp(p.s+p.vs*dt,low,p.limit);
  if(p.s>=p.limit&&p.vs>0)p.vs=0;
  p.x=clamp(p.x,-widthAt(p.s),widthAt(p.s));solve('s');
  if(p.s<=low&&p.vs<0)p.vs=0;
  p.furthest=max(p.furthest,p.s);
  if(support&&!overlaps(p,support)){support=null;floor=0}
  if(support?.roof)floor=roofTop(p.x);
  p.base=groundAt(p.x,p.s);
  const voidBelow=inGap(p.s,c);
  if(voidBelow){
    floor=-8;
    if(p.y<-.045&&p.grace<=0){p.plunge=dt;event('plunge',p)}
  }else{
    floor=max(floor,p.base);
    // Track continuous inclines. Stepping off a platform is a fall.
    if(follow&&oldY-floor<.19)p.y=floor;
    else p.y=max(p.y,p.base);
    p.base=floor;
  }
  p.grounded=p.y<=floor+.001&&p.vy<=0;
  if(p.grounded){
    if(!wasGround&&p.vy< -4){p.land=1;event('land')}
    p.y=p.launchBase=p.base=floor;p.vy=0;p.autoVault=false;
  }
  const sliding=p.grounded&&!!support?.roof&&p.y<=roofTop(p.x)+.001;
  if(sliding&&!p.roofSlide){
    p.dash=p.slide=p.slideQueue=p.underQueue=p.vault=p.launchTime=p.grace=i.jump=0;
    p.vx=clamp(p.vx,3.7,8.9);p.vs=clamp(p.vs,-5,5);
    p.surface='roof';p.duck=true;p.pushReady=false;
    event('slide',p);
  }else if(p.roofSlide&&!sliding){
    p.duck=false;p.surface=surfaceAt(p.x,p.s,c,p.north);
  }
  p.roofSlide=sliding;
  p.slidePose=damp(p.slidePose,p.duck?1:0,18,dt);
  p.roofPose=damp(p.roofPose,p.roofSlide?1:0,13,dt);
  const airborne=clamp((p.y-p.base)*1.96,0,1);
  p.airPose=damp(p.airPose,airborne,airborne>p.airPose?29:38,dt);
  // Drive the feet from actual travel, including collisions. Offset the
  // direction change over a few ticks, without filtering movement or aim.
  p.gaitX=damp(p.gaitX,(p.x-oldX)/dt,21,dt);
  p.gaitS=damp(p.gaitS,(p.s-oldS)/dt,21,dt);
  const v=hypot(p.x-oldX,p.s-oldS)/dt;
  // Lean into a start or a turn and sit back into a stop. Visual only.
  const push=(a,b)=>p.dash>0?0:clamp((a*(p.vx-oldVX)+b*(p.vs-oldVS))/(dt*c.accel),-1,1);
  p.surge=damp(p.surge,push(sin(facing),cos(facing)),10,dt);
  p.sway=damp(p.sway,push(cos(facing),-sin(facing)),10,dt);
  p.speed=damp(p.speed,v,18,dt);
  p.stuck=force>.3&&v<.25&&!p.vaultPush?p.stuck+dt:0;
  if(p.stuck>.36){event('stuck');p.stuck=-1}
  const before=p.phase;
  p.phase+=v*dt*phaseRate(p.speed,c.stride)*(p.duck?.12:1);
  if(p.grounded&&!p.duck&&Math.floor(before/Math.PI)!==Math.floor(p.phase/Math.PI))event('foot');
  const goal=p.roofSlide?-atan2(p.vx,p.vs):-facing-.39*clamp(i.right,-1,1);
  p.angle+=atan2(sin(goal-p.angle),cos(goal-p.angle))*(1-Math.exp(-18*dt));
  p.runBreak=p.grounded&&z>.55&&p.vs>2.2?0:min(1,p.runBreak+dt);
  p.legacy=legacy;p.localSide=p.vx*cos(facing)-p.vs*sin(facing);
}
