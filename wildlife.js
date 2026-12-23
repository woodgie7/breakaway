// This roll never advances the opponent or delivery stream. A replay and a
// checkpoint continue with the same animals, order and approach distances.
import {roll} from './course.js';
import {clamp} from './settings.js';
const {min,max,abs,round,sin,PI}=Math;
const species={
 Moose:[2.06,17.1,2.09,'Moose'],Bear:[1.44,14.2,1.92,'Bear'],
 Chupacabra:[1.24,19.2,1.79,'Chupacabra'],Scorpion:[2.28,15.3,2.23,'Giant scorpion']
};
export function wildlife(seed,north,start){
 const rand=roll(seed^(north?0xc1d9b923:0x84ad7c05));
 rand();rand();
 const pair=north?['Moose','Bear']:['Chupacabra','Scorpion'];
 if(rand()<.5)pair.reverse();
 const extra=rand()<.46;
 return pair.map((kind,i)=>{
  const [radius,speed,reach,label]=species[kind],trigger=(i?579:349)+round(rand()*5);
  const s=trigger+25.5+rand()*2;
  return {kind,label,trigger,s,origin:s,speed,reach,radius,index:i,bonus:!!i&&!extra,
    state:start>trigger+6?'gone':'idle',time:0,age:0,lane:0,x:0,y:0,vs:0,vx:0,contact:false,cleared:false};
 });
}
function slam(g,a){
 const p=g.player;
 // The leading edge hits once. A dodge through the exact impact also counts.
 if(!a.contact&&abs(a.s-p.s)<a.reach&&abs(a.x-p.x)<a.radius+.29){
  a.contact=true;
  if(p.immune<=0&&g.c.damage){
   g.hurt(a);p.vx=p.x>=a.x?5.3:-5.3;p.vs=-2.2;
   p.shake=g.c.shake*1.31;a.tagged=true;
  }
 }
 for(const e of g.enemies){
  if(e.down||e.big||abs(e.s-a.s)>a.reach||abs(e.x-a.x)>a.radius+.24)continue;
  g.hit(e,a,e.hp);
 }
 for(const o of g.solids)if(o.type==='crate'&&!o.removed&&abs(a.s-o.s)<a.reach+.21&&abs(a.x-o.x)<a.radius+.49)g.shatter(o);
}
export function rush(g,dt){
 const {c,player:p}=g;
 for(const a of g.wild){
  if(a.state==='gone')continue;
  if(a.state==='idle'){
   if(p.s<a.trigger)continue;
   if(c.wildlife==='Off'||a.bonus&&c.wildlife!=='Both'&&c.density!=='Insane'){
    a.state='gone';continue;
   }
   a.lane=a.x=clamp(p.x+p.vx*.165,-5.4,5.4);
   a.state='warn';a.prep=c.animalWarning;g.emit('animal',a);
  }
  a.time+=dt;
  if(a.state==='warn'){
   a.prep=c.animalWarning;
   // A short paw at the ground and a fixed stripe. Never home in on a dodge.
   a.s=a.origin-.86*a.time/a.prep;
   if(a.time<a.prep&&p.s<a.s-a.reach-2.4)continue;
   a.state='charge';a.beat=0;g.emit('rush',a);
  }
  if(a.state==='charge'){
   a.age+=dt;
   a.vs=-a.speed*min(1,.44+a.age*2.71);
   a.s+=dt*a.vs;
   const ds=a.s-p.s;
   const leap=a.kind==='Chupacabra'?1.14:a.kind==='Bear'?.45:0;
   a.y=leap*sin(PI*clamp((8.8-ds)/11,0,1));
   a.beat-=dt;
   if(a.beat<0){a.beat=a.kind==='Scorpion'?.122:.179;g.emit('pound',a)}
   if(!a.cleared){
    slam(g,a);
    if(g.result)return;
    if(ds < -a.reach||a.s<a.trigger-4){
     a.cleared=true;a.exit=a.s;
     if(!a.tagged){g.score+=200;g.emit('wildClear',p)}
     g.emit('passed',a);
    }
   }else{
    // Turn off the road before the river or the previous fork.
    const bend=max(0,a.exit-a.s-1)*.125;
    a.vx=(a.lane>=0?1:-1)*17*min(1,bend*2);
    a.x+=a.vx*dt;
    if(abs(a.x)>11||ds< -18||a.s<a.trigger-9)a.state='gone';
   }
  }
 }
}
