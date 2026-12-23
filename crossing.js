import {clamp} from './settings.js';
import {firstStop,secondStop,thirdStop,routes,courtLimit,stops,gateAt,finalGate,court,finish} from './course.js';

const {min,max,abs,hypot}=Math;
export function crossing(g,saved){
  const p=g.player;
  g.targets=[-5.24,5.24].map(x=>({
    x,s:gateAt-1.19,y:2.39,vx:0,vs:0,disc:true,down:p.s>gateAt
  }));
  g.boss=g.enemies.find(e=>e.big);
  if(p.s>courtLimit)Object.assign(g.boss,{hp:0,down:true,fall:3});
  g.gates=[gateAt,finalGate].map((s,index)=>{
    const open=index?g.boss.down:g.targets[0].down;
    return {type:'gate',index,x:0,s,w:19,d:.41,h:7,open,removed:open,opened:open?-4:0};
  });
  g.solids.push(...g.gates);
  g.tape=[{},{}];g.pools=[];
  g.aimables=[...g.targets,...g.enemies];
  g.route=[0,0,0];g.stop=0;g.saved=null;g.resumed=!!saved;
  if(saved){
    for(const k of ['score','stars','misses','penalties','defeated'])g[k]=saved[k];
    g.route=saved.route.slice();g.slides=saved.slides||0;
    for(const [i,o] of g.items.entries())o.done=saved.taken[i];
    for(const [i,o] of g.solids.entries())if(saved.broken[i]&&o.type==='crate')o.removed=o.broken=true;
    for(const [i,e] of g.roster.entries()){
      e.hp=min(e.full,saved.hp[i]);
      e.down=e.hp<=0;if(e.down)e.fall=4;
    }
    // Practice continues with enough time for a complete second attempt.
    g.clock=min(saved.clock,max(0,g.c.seconds-([0,114,61,40][saved.stop])));
    g.saved=saved;
  }
  if(p.s>=firstStop){g.stop=1;p.checkpoint=firstStop}
  if(p.s>=secondStop){g.stop=2;p.checkpoint=secondStop}
  if(p.s>=thirdStop){g.stop=3;p.checkpoint=thirdStop}
  barriers(g);
}
export function barriers(g){
  // Leave room to aim at both discs and to read the stripe at the court.
  const p=g.player;
  p.limit=!g.gates[0].open?gateAt-6.7:!g.gates[1].open?courtLimit:finish+.2;
}
function unlock(g,index){
  const gate=g.gates[index];if(gate.open)return;
  gate.removed=gate.open=true;gate.opened=g.t;
  barriers(g);g.emit('unlock',gate);
}
export function discHit(g,e){
  if(e.down)return;
  e.down=true;g.score+=200;g.hitMark=g.c.markTime;g.hitAt=g.t;
  g.emit('disc',e);
  if(g.targets.every(t=>t.down))unlock(g,0);
}
export function checkpoint(g){
  const p=g.player;
  for(let k=0;k<routes.length;k++){
    const [begin,end]=routes[k];
    if(p.s>begin&&p.s<end)g.route[k]=Math.sign(p.x)||g.route[k];
  }
  const stop=p.s>=thirdStop?3:p.s>=secondStop?2:p.s>=firstStop?1:0;
  if(stop<=g.stop)return;
  g.stop=stop;p.checkpoint=stops[stop-1];
  for(const ball of g.bullets)if(ball.rear)ball.gone=true;
  p.hp=min(g.c.hearts,p.hp+2);p.food=min(3,p.food+1);
  g.score+=250;
  g.saved={stop,s:p.checkpoint,score:g.score,clock:g.clock,stars:g.stars,defeated:g.defeated,
    bonus:{...g.bonus,pick:g.bonus.pick?{...g.bonus.pick}:null},
    route:g.route.slice(),slides:g.slides,misses:g.misses,penalties:g.penalties,taken:g.items.map(o=>o.done),
    broken:g.solids.map(o=>o.type==='crate'&&o.removed),hp:g.roster.map(e=>e.hp)};
  g.emit('checkpoint',stop);
}
export function hitCommissioner(g,b,power){
  const e=g.boss;
  if(e.shield>0||g.player.s<court){
    g.emit('deflect',b);return;
  }
  const floor=(2-e.phaseHit)*e.full/3;
  e.hp=max(floor,e.hp-power);e.flash=e.flashLength=g.c.flash;
  e.hitSide=Math.sign(b.x-e.x)||1;e.reaction=g.c.flinch;
  g.hitMark=g.c.markTime;g.hitAt=g.t;
  g.freeze=max(g.freeze,min(.016,g.c.freeze/1000));
  if(e.hp<=0){
    e.down=true;e.fall=e.wind=0;e.outAt=g.t;
    for(const ball of g.bullets)if(ball.kind===1)ball.gone=true;
    for(const stripe of g.tape)stripe.active=false;
    g.defeated++;g.score+=1200;
    g.emit('ko',e,b);unlock(g,1);return;
  }
  g.score+=25;g.emit('hit',e,b);
  if(e.hp!==floor)return;
  e.phaseHit++;e.shield=e.barrierTime=g.c.shieldTime+(e.phaseHit-1)*1.12;
  e.wind=0;e.cd=.36;e.slow=0;
  for(let i=0;i<e.phaseHit;i++)Object.assign(g.tape[i],{
    active:true,x:(g.north?1:-1)*(i?-1:1)*1.84,s:finalGate-3,delay:.45+1.24*i,touched:false
  });
  g.emit('shield',e);
}
export function sweep(g,dt){
  const e=g.boss,p=g.player;
  if(e.shield>0){
    e.shield=max(0,e.shield-dt);
    if(e.shield===0)g.emit('exposed',e);
  }
  for(const a of g.tape){
    if(!a.active)continue;
    if(a.delay>0){
      a.delay-=dt;if(a.delay<=0)g.emit('stripe',a);
      continue;
    }
    a.s-=dt*g.c.tapeSpeed;
    if(!a.touched&&abs(a.s-p.s)<.45){
      a.touched=true;
      if(abs(a.x-p.x)<7.32&&p.y<.81&&p.vault<=0&&p.immune<=0)g.hurt(a);
      else {g.score+=75;g.emit('clear',p)}
    }
    if(a.s<court-3)a.active=false;
  }
}
// Thick syrup puddles share one collision envelope with their drawn ellipses.
// A burst from Q spills at street or roof height and clears after a few seconds.
export function slick(g,b){
  if(!g.north)return;
  const r=clamp(g.c.blast*.51,2,5);
  g.pools.push({x:b.x,s:b.s,rx:r,rs:r*.84,until:g.t+5});
}
export function sticky(g,actor){
  if(!g.north||actor.y>actor.base+.12)return false;
  const d=g.drop;
  if(!d.removed&&d.state==='landed'&&hypot((actor.x-d.x)/(d.w*.5+1.2),(actor.s-d.s)/5.5)<1)return true;
  return g.pools.some(o=>hypot((actor.x-o.x)/o.rx,(actor.s-o.s)/o.rs)<1);
}
