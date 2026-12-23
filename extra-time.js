import {gateAt,groundAt,widthAt,overlaps,obstructed,gapStart,gapEnd} from './course.js';

// Real time drives the score and soundtrack. Only a collected watch extends
// the deadline. Higher densities fill the meter less often per takedown.
const plans={
 Normal:{goal:3,seconds:6,limit:30},
 Hard:{goal:4,seconds:5,limit:25},
 Insane:{goal:6,seconds:4,limit:20}
};
export const timePlan=c=>plans[c.difficulty]||plans.Normal;
export function newBonus(saved){
 return {progress:saved?.progress||0,earned:saved?.earned||0,issued:saved?.issued||0,
  pick:saved?.pick?{...saved.pick}:null,next:0};
}
export function creditAgent(g){
 const b=g.bonus,rule=timePlan(g.c);
 if(b.earned<rule.limit&&g.player.s<gateAt-7)b.progress=Math.min(b.progress+1,rule.goal*Math.ceil((rule.limit-b.earned)/rule.seconds));
}
// Find a free step to the side, within the runner's current lane. Defer in
// danger zones. A pickup should never invite a turn into a wall or a gap.
function place(g){
 const p=g.player;
 if(p.roofSlide||p.duck||p.plunge||g.drop.state==='warning'||g.wild.some(a=>a.state==='warn'||a.state==='charge'))return;
 const first=Math.abs(p.x)>13?-Math.sign(p.x):((g.seed+g.bonus.issued)&1?1:-1);
 const dist=Math.min(11,Math.max(7,p.vs*1.05));
 const from={x:p.x,y:groundAt(p.x,p.s)+.66,s:p.s};
 for(const ahead of [dist,dist+2,6,5]){
  const s=p.s+ahead;
  if(s>gateAt-2||s>gapStart-14&&p.s<gapEnd+1)continue;
  if(g.c.hazard&&g.drop.state!=='landed'&&s>g.drop.s-19&&p.s<g.drop.s+5)continue;
  for(const side of [first,-first]){
   const x=p.x+side*(g.c.difficulty==='Insane'?1.85:2.08);
   if(Math.abs(x)>widthAt(s)-.75)continue;
   const y=groundAt(x,s),at={x,s,y:y+.66};
   if(g.solids.some(o=>!o.removed&&overlaps(at,o,1.18)))continue;
   if(obstructed(from,at,g.solids,.44))continue;
   if(g.items.some(o=>!o.done&&Math.abs(o.s-s)<1.35&&Math.abs(o.x-x)<1.23))continue;
   return {x,y,s,life:10};
  }
 }
}
export function stepBonus(g,dt){
 const p=g.player,b=g.bonus,rule=timePlan(g.c);
 // Preview may switch difficulty while a watch is on the road.
 if(b.earned>=rule.limit){b.pick=null;b.progress=0;return}
 if(b.pick){
  const o=b.pick;
  o.life-=dt;
  if(Math.abs(o.s-p.s)<=2&&Math.hypot(o.x-p.x,o.s-p.s)<Math.min(1.62,1.29*g.c.pickup)&&Math.abs(p.y-o.y)<2.18){
   b.pick=null;b.next=g.t+.85;
   const seconds=Math.min(rule.seconds,rule.limit-b.earned);
   b.earned+=seconds;
   g.emit('extraTime',{...o,seconds});
  }else if(o.life<=0||p.s>o.s+4.5){
   b.pick=null;b.next=g.t+.45;
  }
  return;
 }
 if(b.progress<rule.goal||g.t<b.next||p.s>=gateAt-7)return;
 const o=place(g);
 if(!o){b.next=g.t+.14;return}
 b.progress-=rule.goal;b.issued++;
 b.pick=o;g.emit('clockReady',o);
}
