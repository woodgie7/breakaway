import {timePlan} from './extra-time.js';
import {lines,cast,lengths} from './lines.js';
import {project} from './stage.js';
import {clamp,radians} from './settings.js';
import {finish,obstructed,median,roofTop,split,merge,routeNames,firstStop,court,channel,bank,gateAt,gapStart,gapEnd} from './course.js';
const $=id=>document.getElementById(id),ctx=$('paint').getContext('2d');
const {min,max,hypot,PI,cos,sin}=Math,TAU=2*PI;
let w=0,h=0;
const colors={Cyan:'#52ffff',White:'#ffffff',Lime:'#bdff26',Pink:'#ff77db',Orange:'#ff9f29'};
const ink='#081324';
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const set=(id,value)=>{const el=$(id);if(el.textContent!==String(value))el.textContent=value};
function label(x,y,text,color='#fff4c9',size=17){
 ctx.font=size+'px Cond, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.lineWidth=4;ctx.strokeStyle=ink;ctx.lineJoin='round';
 ctx.strokeText(text,x,y);ctx.fillStyle=color;ctx.fillText(text,x,y);
}
function stroke(g,draw,width,edge,color){
 g.beginPath();draw();
 g.lineWidth=width+edge*2;g.strokeStyle=ink;g.stroke();
 g.lineWidth=width;g.strokeStyle=color;g.stroke();
}
export function crosshair(g,c,x,y,locked,hit,ready,charging=0){
 const r=c.size,edge=c.outline,weight=c.weight,color=colors[c.color]||colors.Cyan;
 g.save();g.translate(Math.round(x)+.5,Math.round(y)+.5);
 g.lineCap='round';g.lineJoin='round';
 const radius=r*(locked?.83:1)*(1-.14*charging);
 for(let j=0;j<4;j++){
  stroke(g,()=>{
   if(c.sight==='HD'){
    if(locked)g.arc(0,0,radius,.18,PI/2-.18);
    else{g.moveTo(.44*radius,0);g.lineTo(radius,0)}
   }else if(locked){
    g.moveTo(.36*radius,-radius);g.lineTo(radius,-radius);g.lineTo(radius,-.36*radius);
   }else{
    g.moveTo(.53*radius,0);g.lineTo(radius,0);
   }
  },weight,edge,color);
  if(hit>0){
   const out=r*(c.motion==='Reduced'?1.34:1.12+.44*hit);
   stroke(g,()=>{g.moveTo(out*.74,out*.74);g.lineTo(out,out)},weight+.52,edge,'#fff');
  }
  g.rotate(PI/2);
 }
 if(ready&&c.ready){
  const a=r*1.42+weight;
  stroke(g,()=>{g.moveTo(-.41*r,a);g.lineTo(0,a+.24*r);g.lineTo(.41*r,a)},weight,edge,'#fff');
 }
 g.beginPath();g.arc(0,0,c.dot+edge,0,TAU);g.fillStyle=ink;g.fill();
 g.beginPath();g.arc(0,0,c.dot,0,TAU);g.fillStyle=hit?'#fff':color;g.fill();
 g.restore();
}
function warning(x,y,progress,size){
 const g=ctx;
 g.save();g.translate(x,y);
 g.beginPath();g.moveTo(0,-size);g.lineTo(size,size*.71);g.lineTo(-size,size*.71);g.closePath();
 g.fillStyle='#c21f3a';g.fill();g.lineJoin='round';g.lineWidth=5;g.strokeStyle=ink;g.stroke();
 g.lineWidth=2;g.strokeStyle='#fff8d9';g.stroke();
 label(0,1,'!','#fff',size*1.26);
 g.fillStyle=ink;g.fillRect(-size-1,size+1,size*2+2,6);
 g.fillStyle='#fff1b9';g.fillRect(-size,size+2,2*size*progress,4);g.restore();
}
export function createHud(c){
 let message='',until=0,missEnd=0,hearts='',food=-1,route='',routeEnd=0;
 const floats=[];
 let gained=null,lastMeter='';
 function clockMeter(g,view,scale,ray){
  const {player:p,bonus:b,t}=g,rule=timePlan(c),o=b.pick;
  const track=$('clockTrack'),timer=$('timer');
  const age=gained?t-gained.at:Infinity,got=age<1.52;
  const capped=b.earned>=rule.limit;
  track.hidden=(!got&&!o&&(p.s>=gateAt-7||capped))||p.plunge>0;
  timer.classList.toggle('gained',got);
  if(track.hidden)return;
  let target='Agent bonus',arrow='→';
  if(o){
   // The label belongs to the visible watch. The arrow also works when
   // the runner or camera has turned away from its lane.
   const dx=o.x-p.x,ds=o.s-p.s;
   const side=dx*cos(view.yaw)-ds*sin(view.yaw);
   const front=ds*cos(view.yaw)+dx*sin(view.yaw);
   arrow=front<0?'↓':Math.abs(side)<.85?'↑':side>0?'→':'←';
   target='Grab the clock';
   const a=project(o.x,o.y+2.18,o.s);
   if(a.on&&a.x>0&&a.x<w&&a.y>0&&a.y<h&&!obstructed(ray,{x:o.x,y:o.y+1.1,s:o.s},g.solids)){
    label(a.x,a.y,'+'+rule.seconds+' s','#70ffdc',scale*1.06);
   }
  }else if(got){
   target=capped?'All clocks collected':'Time added';
   arrow='';
  }else if(b.progress>=rule.goal){
   target='Clock ready';arrow='';
  }
  const marks=Math.min(rule.goal,b.progress);
  const value='+'+(got&&!o?(capped?b.earned:gained.seconds):rule.seconds)+' s';
  const state=target+arrow+value+marks+'/'+rule.goal+got;
  if(state!==lastMeter){
   lastMeter=state;
   track.classList.toggle('ready',!!o);track.classList.toggle('gained',got);
   set('clockLabel',target);set('clockValue',value);set('clockArrow',arrow);
   const dots=$('marks');dots.hidden=!!o||got||marks===rule.goal;
   dots.innerHTML=Array.from({length:rule.goal},(_,n)=>'<i'+(n<marks?' class="lit"':'')+'></i>').join('');
   track.setAttribute('aria-label',target+(dots.hidden?'':' '+marks+' of '+rule.goal)+' '+value);
  }
  if(age<.56&&c.motion!=='Reduced'){
   const f=age/.56,u=1-(1-f)**2;
   const x=gained.x+(gained.endX-gained.x)*u,y=gained.y+(gained.endY-gained.y)*u;
   ctx.save();ctx.globalAlpha=min(1,4*(1-f));ctx.translate(x,y);
   const r=scale*(.77-.43*f);
   stroke(ctx,()=>ctx.arc(0,0,r,0,TAU),3,2,'#6affcc');
   ctx.fillStyle=ink;ctx.fill();
   ctx.beginPath();ctx.moveTo(0,-r*.59);ctx.lineTo(0,0);ctx.lineTo(r*.45,-r*.16);
   ctx.strokeStyle='#fff8cb';ctx.lineWidth=2;ctx.stroke();ctx.restore();
  }
 }
 let spokenUntil=0,celebrate=0,lanes=routeNames(false);
 function reset(north=false){
  lanes=routeNames(north);celebrate=0;gained=null;lastMeter='';
  $('clockTrack').hidden=true;$('timer').classList.remove('gained');
  const itemName=north?'Syrup':'Burrito',symbol=icon(north?'syrup':'burrito');
  $('ammo').innerHTML=symbol+'<span>'+itemName+' <b id="stock"></b><small id="ammoText"></small></span><kbd>Q</kbd><i id="recharge"></i>';
  $('fire').innerHTML=icon('ballIcon')+'Throw';
  $('swap').innerHTML=symbol+itemName+'<b id="stockMobile"></b>';
  message=route=hearts='';until=routeEnd=missEnd=0;floats.length=0;food=-1;
  spokenUntil=0;$('lineCaption').hidden=true;
  $('banner').hidden=true;$('notice').hidden=true;
 }
 function note(t,value,duration=c.message){message=value;until=t+duration}
 function event(g,id,o){
  if(Object.hasOwn(lines,id)){
   const card=$('lineCaption');
   const call=id.includes('Call');
   card.classList.toggle('phone',call);
   card.querySelector('b').textContent=(call?'☎  ':'')+cast[id];
   card.querySelector('span').textContent=lines[id];
   spokenUntil=g.t+(call?c.callTime:max(1.85,lengths[id]+.24));
  }
  if(id==='unlock'||id==='checkpoint'){
   celebrate=g.t+(id==='unlock'&&o.index?1.68:1.12);
   set('banner',id==='checkpoint'?'Checkpoint '+o+'  +250':o.index?'Granted!':'Gate open!');
  }
  if(id==='extraTime'){
   const origin=project(o.x,o.y+1.1,o.s),r=$('timer').getBoundingClientRect();
   gained={at:g.t,seconds:o.seconds,x:clamp(origin.x,0,w),y:clamp(origin.y,0,h),endX:r.right-r.width*.4,endY:r.top+r.height*.5};
  }
  if(id==='miss')missEnd=g.t+.72;
  const text={wildClear:'DODGE +200',under:'SLIDE +100',leap:'JUMP +300',hit:'+25',ko:o?.big?'+1,200':'+125',disc:'+200',clear:'CLEAR +75',block:'BLOCK +50',health:'+1 HEART',food:g.north?'+1 SYRUP':'+1 BURRITO',star:'+75',crate:'+40'}[id];
  if(text&&o)floats.push({x:o.x,s:o.s,y:((o.y??o.base)||0)+(id==='disc'?.5:o.big?3.24:id==='hit'||id==='ko'?2.47:1.55),text,t:g.t});
 }
 function draw(g,ray,aim,lock,view){
  const p=g.player,t=g.t;
  w=innerWidth;h=innerHeight;ctx.clearRect(0,0,w,h);
  ctx.lineCap='round';ctx.lineJoin='round';
  const scale=clamp(min(w,h)*.032,15,25)*c.cueScale;
  for(const b of g.bullets){
   const a=project(b.x,b.y,b.s);
   if(!a.on)continue;
   const foe=b.kind===1,d=hypot(b.x-ray.x,b.s-ray.s,b.y-ray.y);
   const r=clamp((foe?.24:.197)*h/max(1,d),3,62);
   ctx.beginPath();ctx.moveTo(a.x,a.y);
   for(const point of b.tail){const q=project(...point);if(q.on)ctx.lineTo(q.x,q.y)}
   ctx.lineWidth=min(13,r*.76);ctx.strokeStyle=foe?'#bc95ffb3':b.kind===2?'#ffac26d1':'#fff9c7bb';ctx.stroke();
   if(foe)stroke(ctx,()=>ctx.arc(a.x,a.y,r+3,0,TAU),2,1.6,'#fb718c');
  }
  // One arrow per side keeps a crowd of trailing throwers readable.
  const back=[0,0];
  function rear(x,s,progress){
   const dx=x-p.x,ds=s-p.s,z=cos(view.yaw),a=Math.sin(view.yaw);
   if(z*ds+a*dx>-.5)return;
   const j=dx*z-ds*a<0?0:1;
   back[j]=max(back[j],progress);
  }
  for(const b of g.bullets)if(b.rear&&b.kind===1&&(p.s-b.s)*b.vs>0&&Math.abs(p.s-b.s)<23)rear(b.x,b.s,1);
  for(const e of g.enemies){
   if(!e.down&&e.wind>0)rear(e.x,e.s,1-e.wind/e.charge+.02);
   if(e.down||Math.abs(e.s-p.s)>c.notice+5)continue;
   const d=hypot(e.x-p.x,e.s-p.s);
   if(d>c.notice+5)continue;
   const a=project(e.x,e.y+(e.big?3.21:2.35),e.s);
   if(!a.on||a.x<0||a.x>w||obstructed(ray,{x:e.x,y:e.y+(e.big?2.92:2.16),s:e.s},g.solids))continue;
   const l=clamp(700/(d+4),24,50)*c.cueScale*(e.big?2:1);
   ctx.fillStyle=ink;ctx.fillRect(a.x-l/2-2,a.y-5,l+4,8);
   ctx.fillStyle=e.flash>0?'#fff':e.shield?'#4ef0ff':'#ff6258';ctx.fillRect(a.x-l/2,a.y-3,l*e.hp/e.full,4);
   ctx.fillStyle=ink;
   for(let j=1;j<e.full;j++)ctx.fillRect(a.x-l/2+j*l/e.full-1,a.y-4,2,6);
   if(e.shield>0)label(a.x,a.y-scale*1.05,'SHIELD','#a6ffff',scale*.71);
   else if(e.wind>0)warning(a.x,a.y-scale*1.23,1-e.wind/e.charge,scale*.73);
   else if(e.state==='notice')label(a.x,a.y-17,'!','#fff',scale);
  }
  for(let j=0;j<2;j++)if(back[j]>0){
   // Leave room for the runner, including the camera's shoulder offset.
   const x=w*.5+(j?1:-1)*min(w*.37,h*.4),y=h*(h<460?.45:.56);
   const hot=back[j]>=1,dir=j?1:-1;
   ctx.save();ctx.translate(x,y);ctx.rotate(-dir*.51);
   ctx.beginPath();ctx.moveTo(-12,-6);ctx.lineTo(0,10);ctx.lineTo(12,-6);ctx.lineTo(0,-2);ctx.closePath();
   ctx.lineWidth=5;ctx.strokeStyle=ink;ctx.stroke();
   ctx.fillStyle=hot?'#ff5760':'#ffca39';ctx.fill();
   ctx.restore();label(x,y+22,hot?'DODGE':'REAR',hot?'#ffcc96':'#fff5be',min(16,scale*.9));
  }
  for(const o of g.items){
   if(o.type!=='food'||o.done||p.food===3||hypot(o.x-p.x,o.s-p.s)>22)continue;
   const a=project(o.x,o.y+2.06,o.s);
   if(a.on&&!obstructed(ray,{x:o.x,y:o.y+2,s:o.s},g.solids))label(a.x,a.y,'+1','#58ffcb',scale);
  }
  for(let j=floats.length-1;j>=0;j--){
   const f=floats[j],age=(t-f.t)/c.popups;
   if(age>=1){floats.splice(j,1);continue}
   const a=project(f.x,f.y+age*.76,f.s);
   if(a.on){ctx.globalAlpha=min(1,(1-age)*3);label(a.x,a.y,f.text,'#ffdf5f',scale*.96)}
  }
  ctx.globalAlpha=1;
  const mark=lock?project(lock.x,lock.disc?lock.y:lock.y+(lock.big?1.65:1.18),lock.s):null;
  // A single aim point, including with the circular HD lock.
  const follow=aim.automatic&&mark?.on;
  const x=follow?mark.x:aim.px,y=follow?mark.y:aim.py;
  crosshair(ctx,c,x,y,!!lock,g.hitMark/c.markTime,p.food>0&&p.refill<=0&&!p.spec,p.wind?1-p.wind/p.windTime:0);
  const hp=p.hp+'/'+c.hearts;
  if(hearts!==hp){
   hearts=hp;
   $('lives').innerHTML=Array.from({length:c.hearts},(_,k)=>'<svg style="color:'+(p.hp>k?'#ff5561':'#685367')+'"><use href="#heart"/></svg>').join('');
   $('lives').setAttribute('aria-label',p.hp+' of '+c.hearts+' hearts');
  }
  if(food!==p.food){
   food=p.food;set('stock','×'+food);set('stockMobile',food);
   $('recharge').style.setProperty('--charges',food);
   for(const id of ['swap','ammo'])$(id).classList.toggle('cool',food===0);
  }
  set('ammoText',food?p.refill>0?'Refilling':g.north?'Slow a group':'Blast a group':'Find a green +1');
  $('swap').classList.toggle('cool',!food||p.refill>0);
  $('dash').style.opacity=p.dashCD>0?.48:1;
  $('slide').hidden=c.movement==='HD'&&(p.s<370||p.s>=627);
  $('hurt').style.opacity=p.hurt.toFixed(3);
  set('score',g.score.toLocaleString('en-US'));set('miss','Miss −'+c.penalty);
  $('miss').hidden=missEnd<=t||!c.penalty;
  clockMeter(g,view,scale,ray);
  const left=Math.ceil(g.timeLeft);
  set('timer',Math.floor(left/60)+':'+String(left%60).padStart(2,'0'));
  $('timer').classList.toggle('urgent',left<=c.urgent);
  set('number','0'+(g.stop+1));set('stage',p.s>=court?'Border':p.s>=gateAt-25?'Customs':g.north?'Maple Ridge':'Las Palmas');set('metres',Math.ceil(max(0,finish-p.s))+' m');
  $('bar').style.width=100*min(1,p.s/finish)+'%';
  const surface=p.surface.charAt(0).toUpperCase()+p.surface.slice(1);
  set('speed',surface+'  ·  '+p.speed.toFixed(1)+' m/s');
  if($('speed').dataset.surface!==p.surface)$('speed').dataset.surface=p.surface;
  const branch=p.s>=70&&p.s<139?0:p.s>=split&&p.s<merge?2:p.s>=channel&&p.s<bank?4:-1;
  const lane=branch<0?'':lanes[branch+(p.x<0?0:1)];
  if(lane!==route){route=lane;routeEnd=t+c.routeCue}
  const lip=g.solids.find(o=>o.bottom&&p.s>o.s-15&&p.s<=o.s-o.d*.5-.34&&Math.abs(p.x-o.x)<o.w*.5+.35);
  const wild=g.wild.find(a=>!a.cleared&&(a.state==='warn'||a.state==='charge'));
  const drop=g.drop,urgent=drop.state==='warning';
  const river=c.gap&&c.damage&&p.s>=gapStart-24&&p.s<gapEnd;
  const launch=p.s>=gapStart-4.95;
  $('objective').classList.toggle('warn',urgent||river||!!wild);
  let text='';
  if(p.waiting)text=aim.touch?'Move with the stick  ·  Drag to look':aim.refused?'Pointer aim  ·  Click to throw':'WASD to move  ·  Hold F to throw';
  else if(p.plunge)text='Missed the jump';
  else if(p.roofSlide||branch===2&&Math.abs(p.x)<=median&&p.y>=roofTop(p.x)-.01){
   const right=cos(view.yaw);
   text=(right<-.4?'←  ':'')+(p.roofSlide?'Sliding to ':'Roof slides to ')+lanes[3]+(right>.4?'  →':'');
  }
  else if(river)text=p.s>=gapStart&&p.y>.03?'Keep going!':launch?(aim.touch?'Jump now!':'Space  ·  Jump now!'):'River gap  ·  Jump on yellow';
  else if(wild){
   const dx=p.x-wild.lane;
   const way=Math.abs(dx)>wild.radius+.61?'Lane clear':dx>.42?'Dodge right →':dx<-.42?'← Dodge left':'← Dodge →';
   text=wild.label+'!  ·  '+way;
  }else if(urgent){
   const way=drop.side<0?'Go right':drop.side>0?'Go left':'Use either side';
   text=drop.early?(g.north?'Syrup falling  ·  ':'Burrito falling  ·  ')+way+'  ·  '+max(0,drop.duration-drop.time).toFixed(1)+' s':
    drop.side>0?'←  Dodge left':drop.side<0?'Dodge right  →':'←  Dodge  →';
  }else if(c.camera!=='HD'&&!aim.touch&&Math.abs(view.pitch-c.pitch*radians)>.40)text='R to reset the view';
  else if(c.camera!=='HD'&&cos(view.yaw)<-.39)text=aim.touch?'Turn back toward the arch':'R to face the checkpoint';
  else if(p.s<16&&g.clock<c.intro)text='Reach '+g.story.name+' before time runs out';
  else if(p.s>13&&p.s<23&&p.x>-4.45&&p.x<2.7)text=c.vault==='Auto'&&c.movement!=='HD'?'Run to vault the wall':aim.touch?'Tap Jump':'Space to jump';
  else if(p.s>=24&&p.s<41&&!g.bonus.pick){
   if(c.difficulty==='Insane')text=aim.touch?'Hold Throw on the run':'Hold F on the run';
   else text=aim.touch?'Run past or hold Throw':'Run past or hold F to throw';
  }
  else if(p.s>41&&p.s<70)text='← '+lanes[0]+'     /     '+lanes[1]+' →';
  else if(p.s>230&&p.s<258)text='← '+lanes[2]+'     /     '+lanes[3]+' →';
  else if(p.s>399&&p.s<channel)text='← '+lanes[4]+'     /     '+lanes[5]+' →';
  else if(lip&&!p.duck){
   const v=hypot(p.vx,p.vs);
   const drag=c.slideDrag*(p.surface==='ice'?c.iceGrip:p.surface==='sand'?c.sandGrip:c.grip);
   const start=min(c.dashSpeed+2,v+c.slideKick);
   const duration=min(c.slideTime-.02,start/drag);
   const reach=(start-.5*duration*drag)*duration*max(0,p.vs)/max(.01,v);
   const gap=lip.s-lip.d/2-.35-p.s;
   const now=gap<.24||v>=c.minSlide&&reach>=gap;
   text=c.movement==='HD'&&lip.type!=='beam'?'Pass on either side':now?(aim.touch?'Slide now':'C  ·  Slide now'):lip.type==='beam'?'Low bridge ahead':'Low awning ahead';
  }
  else if(g.bonus.pick&&route)text=route;
  else if(branch===4&&routeEnd>t)text=route+(p.x<0?'  ·  Slide twice':g.north?'  ·  Deep snow':'  ·  Shallow water');
  else if(route&&routeEnd>t)text=route+(p.x>0?(branch===2?'  ·  Keep low':g.north?'  ·  Steer early':'  ·  Softer grip'):'  ·  Vault the wall');
  else if(p.s>drop.s-16&&p.s<drop.s+1&&drop.state==='landed')text=drop.side<0?'Pass on the right':drop.side>0?'Pass on the left':'Pass on either side';
  // Stay focused on targets, red tape and the reunion in the final stretch.
  // The speed readout continues to identify syrup underfoot.
  else if(p.s<=gateAt-38&&(p.surface==='water'||p.surface==='drift'||p.surface==='sand'))text=(p.surface==='water'?'Water':p.surface==='sand'?'Sand':'Deep snow')+(aim.touch?'  ·  Tap Dodge to burst through':'  ·  Shift to burst through');
  else if(p.s<=gateAt-38&&p.surface==='syrup')text=aim.touch?'Sticky! Tap Dodge':'Sticky! Shift to dodge';
  else if(g.north&&p.s>187&&p.s<204&&c.surface==='Course')text=p.surface==='ice'?'Ice  ·  Steer early':'Ice ahead  ·  Steer early';
  else if(!g.north&&p.s>188&&p.s<firstStop)text='Checkpoint ahead';
  else if(p.s>gateAt-38&&!g.gates[0].open){
   const count=g.targets.filter(e=>e.down).length;
   text=(count?'One bullseye left':'Hit both bullseyes')+(aim.touch?'  ·  Hold Throw':'  ·  Hold F');
  }else if(p.s>gateAt-38&&p.s<gateAt+14)text='Run through customs';
  else if(p.s>=gateAt+14&&p.s<court)text='Enter the court';
  else if(p.s>=court){
   const incoming=g.tape.find(o=>o.active&&!o.touched&&o.s>p.s);
   if(g.boss.down)text='Cross the line to '+g.story.name;
   else if(incoming)text='Jump the tape or dodge '+(incoming.x<0?'right →':'left ←');
   else if(g.boss.shield>0)text='Wait for the shield  ·  '+g.boss.shield.toFixed(1)+' s';
   else text=aim.touch?'Hold Throw  ·  Beat the Commissioner':'Hold F  ·  Beat the Commissioner';
  }
  $('banner').hidden=celebrate<=t;
  set('objective',text);
  $('lineCaption').hidden=!c.captions||t>=spokenUntil||urgent||river&&launch;
  $('notice').hidden=until<=t||urgent;
  if(until>t)set('notice',message);
 }
 return {draw,reset,note,event};
}
