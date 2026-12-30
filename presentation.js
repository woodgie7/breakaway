// The game simulates every 10 ms. A 60 Hz display needs a pose in between
// those ticks. Keep object identities for Three's mesh, fade and trail pools.
// Only the synchronous drawing call sees these blended positions.
import {step} from './race.js';
import {launchLift,launchWindow,pendingLift} from './movement.js';
const runner=['x','s','y','base','launchBase','angle','phase','slidePose','airPose','roofPose','gaitX','gaitS','surge','sway','land','kick','localSide','speed','vx','vs','vy','shake','hurt','wind','shot','dash','vault'];
const defender=['x','s','y','base','angle','step','fall','gaitX','gaitS','speed','surge','sway'];
const projectile=['x','y','s','age'];
const wildlife=['x','s','y','age','time'];
const falling=['time','visualY'];
export function motionFrames(){
 const poses=[];
 let count=0,previous=0,displayed=0;
 function reset(g){
  count=0;poses.length=0;previous=displayed=g.t;
 }
 function save(body,fields){
  const item=poses[count]??={start:[],end:[]};count++;
  item.body=body;item.fields=fields;
  for(let n=0;n<fields.length;n++)item.start[n]=body[fields[n]];
 }
 function remember(g){
  previous=g.t;count=0;
  save(g.player,runner);
  for(const e of g.enemies)if(Math.abs(e.s-g.player.s)<56&&(!e.down||e.fall<.79))save(e,defender);
  for(const a of g.wild||[])if(a.state==='warn'||a.state==='charge')save(a,wildlife);
  for(const stripe of g.tape||[])if(stripe.active)save(stripe,['x','s']);
  for(const b of g.bullets)save(b,projectile);
  if(g.drop.state==='warning')save(g.drop,falling);
 }
 function show(g,fraction,draw,pressed=false){
  const blend=count&&previous<g.t&&!g.result&&!g.player.waiting;
  const f=blend?Math.min(1,Math.max(0,fraction)):1;
  const t=previous+(g.t-previous)*f,dt=Math.max(0,t-displayed);
  displayed=t;
  // A fast display can refresh before the next 10 ms tick. Start a
  // legal jump on that draw, then blend into the first simulated pose.
  // Keep collisions, aim, scoring and the game clock on the fixed step.
  const lift=pressed?pendingLift(g,step,Math.min(1,Math.max(0,fraction))):0;
  const n=f===1?0:count;
  // New shots and resolved impacts appear immediately. Never interpolate
  // through solid walls after a large knockback or a collision correction.
  for(let i=0;i<n;i++){
   const item=poses[i],{body,fields,start,end}=item;
   item.skip=body.gone||(fields===falling?body.state!=='warning':
    fields!==projectile&&(Math.abs(body.x-start[0])>1||Math.abs(body.s-start[1])>1));
   if(item.skip)continue;
   for(let j=0;j<fields.length;j++){
    const key=fields[j],now=end[j]=body[key];
    let from=start[j];
    // Countdown starts are edges. Interpolating from zero would show the
    // last pose of a new action first, especially on a 144 Hz display.
    if(fields===runner&&(key==='wind'||key==='shot'||key==='dash'||key==='vault')&&
      (now>from||key==='wind'&&now===0))from=now;
    if(fields===runner&&key==='y'&&body.launchTime===launchWindow){
     from=Math.min(now,(from+launchLift+now)*.5);
    }
    body[key]=from+(now-from)*f;
   }
  }
  const y=g.player.y;
  if(lift)g.player.y+=lift;
  try{draw(dt,false,t)}finally{
   if(lift)g.player.y=y;
   for(let i=0;i<n;i++){
    const {body,fields,skip,end}=poses[i];
    if(!skip)for(let j=0;j<fields.length;j++)body[fields[j]]=end[j];
   }
  }
 }
 return {reset,remember,show};
}
