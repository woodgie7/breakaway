import {radians,clamp} from './settings.js';
import {neutral} from './race.js';
import {launchPair} from './movement.js';
const $=id=>document.getElementById(id);
const {hypot,min,max}=Math;
const field=$('field'),frame=$('gameFrame');
export function controls(c,app){
 const i=neutral(),keys=new Set();
 const directions=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
 const key=(a,b)=>Number(keys.has(a)||keys.has(b));
 const horizontal=()=>key('KeyD','ArrowRight')-key('KeyA','ArrowLeft');
 const forward=()=>key('KeyW','ArrowUp')-key('KeyS','ArrowDown');
 let jumpRight=0,jumpUp=0,skipUntil=0;
 const view={yaw:0,pitch:c.pitch*radians};
 let turnX=0,turnY=0,relockingUntil=0;
 function drawn(){turnX=turnY=0}
 function guardLock(){drawn();relockingUntil=performance.now()+120}
 function steep(){return Math.abs(view.pitch-c.pitch*radians)>.40}
 let touch=matchMedia('(pointer:coarse)').matches,px=0,py=0,manual=false,until=0;
 let hadLock=false,refused=false,requested=false,release=false;
 let stick=null,look=null,trigger=null,fireId=null,jx=0,jy=0,tapLeft=0;
 const active=()=>app.mode==='play';
 const wanted=()=>!touch&&c.mouse==='Look'&&c.camera!=='HD';
 // Chrome exposes the captured element before the pointerlockchange
 // callback runs. Use the live element for the very first move and click.
 const captured=()=>wanted()&&document.pointerLockElement===field;
 const pointer=()=>!captured();
 function setTouch(on){
  touch=on;$('hud').classList.toggle('touch',on);
  field.style.cursor=on?'auto':'none';
 }
 function resetView(){
  guardLock();
  view.yaw=0;view.pitch=c.pitch*radians;
  px=innerWidth/2;py=innerHeight/2;manual=false;until=0;
 }
 function clear(){
  guardLock();
  keys.clear();jumpRight=jumpUp=skipUntil=0;Object.assign(i,neutral());stick=trigger=look=fireId=null;jx=jy=tapLeft=0;
  $('knob').style.transform='';$('fire').classList.remove('pressed');
 }
 function dropLock(){
  requested=false;
  if(document.pointerLockElement===field){release=true;document.exitPointerLock()}
  hadLock=false;
 }
 function fallback(){
  if(!requested||document.pointerLockElement===field)return;
  refused=true;requested=hadLock=false;manual=true;px=innerWidth/2;py=innerHeight/2;
  if(active())app.note('Pointer aim  ·  Click to throw');
 }
 function capture(){
  if(!wanted()){dropLock();return}
  if(document.pointerLockElement===field||requested)return;
  release=false;refused=false;requested=true;guardLock();
  if(!field.requestPointerLock){fallback();return}
  try{field.requestPointerLock()?.catch(fallback)}catch{fallback()}
 }
 document.addEventListener('pointerlockerror',fallback);
 document.addEventListener('pointerlockchange',()=>{
  requested=false;
  if(document.pointerLockElement===field){
   if(!wanted()||!['play','loading','intro'].includes(app.mode)){dropLock();return}
   hadLock=true;manual=refused=release=false;relockingUntil=performance.now()+120;
  }else{
   const lost=hadLock&&!release,again=release&&active()&&wanted();
   hadLock=release=false;
   if(lost&&(active()||app.mode==='intro'))app.pause();
   else if(again)capture();
  }
 });
 function rotate(x,y,k){
  view.yaw+=x*k*radians;
  view.pitch=clamp(view.pitch-y*k*radians*(c.invert?-1:1),-1.07,.85);
  manual=false;
 }
 // Ignore single screen-sized cursor jumps, especially after capture.
 // Limit bursts to one frame's turn. Do not queue or smooth ordinary aim.
 document.addEventListener('mousemove',e=>{
  if(!active()||!captured())return;
  const x=e.movementX,y=e.movementY;
  if(!Number.isFinite(x)||!Number.isFinite(y))return;
  const fresh=performance.now()<relockingUntil;
  if(Math.abs(x)>(fresh?190:380)||Math.abs(y)>(fresh?130:245))return;
  const dx=x*c.sensitivity,dy=y*c.sensitivity;
  if(Math.abs(dx)>40||Math.abs(dy)>26)return;
  const u=clamp(turnX+dx,-22,22),v=clamp(turnY+dy,-10,10);
  rotate(u-turnX,v-turnY,1);turnX=u;turnY=v;
  // Keep the course in reach even if several bad packets slip through.
  view.pitch=clamp(view.pitch,min(-.68,c.pitch*radians),max(.41,c.pitch*radians));
 });
 function local(e){
  if(!frame.style.transform)return {x:e.clientX,y:e.clientY};
  const r=field.getBoundingClientRect();
  return {x:(e.clientX-r.left)*innerWidth/r.width,y:(e.clientY-r.top)*innerHeight/r.height};
 }
 function rebase(){
  guardLock();
  // Changes to phone browser chrome must not release a held stick,
  // cancel a throw or turn the next camera movement into a jump.
  if(stick)stick.rebase=true;
  if(look)look.rebase=true;
 }
 function point(e){
  const q=local(e);
  manual=true;px=q.x;py=q.y;
  until=app.time+(touch?.7:c.idle);
 }
 function aim(){
  const automatic=i.auto||i.autoTap||app.autoWinding||keys.has('KeyF');
  const hd=c.mouse==='HD',locked=captured();
  if(hd&&!i.fire&&app.time>until)manual=false;
  const aimed=!automatic&&manual&&(pointer()||touch);
  return {px:aimed?px:innerWidth*.5,py:aimed?py:innerHeight*.5,manual:aimed||locked,
   touch,automatic:automatic||hd&&!aimed,locked,refused};
 }
 function read(){
  i.right=jx+horizontal();i.up=jy+forward();
  // Even a complete press and release between ticks gets one sample.
  if(i.jump>0&&!i.right&&!i.up){i.right=jumpRight;i.up=jumpUp}
  jumpRight=jumpUp=0;
  i.heldJump=!!key('Space','KeyE');
  i.auto=keys.has('KeyF')||fireId!==null;
  if(touch&&manual&&tapLeft>0&&app.time>tapLeft&&!i.tap&&!app.winding)manual=false;
  return i;
 }
 function rememberDirection(){jumpRight=horizontal();jumpUp=forward()}
 function pressJump(){i.jump=c.buffer/1000;rememberDirection()}
 function steer(e){
  const {x,y}=local(e);
  if(stick.rebase){
   stick.x=x-jx*stick.radius;stick.y=y+jy*stick.radius;stick.rebase=false;
  }
  const dx=(x-stick.x)/stick.radius,dy=(stick.y-y)/stick.radius;
  const n=max(1,hypot(dx,dy));
  jx=absSmall(dx/n);jy=absSmall(dy/n);
  $('knob').style.transform='translate('+(jx*stick.width*.304)+'px,'+(-jy*stick.width*.304)+'px)';
 }
 const absSmall=a=>Math.abs(a)<.11?0:a;
 function button(id,fn){
  const b=$(id);
  b.onpointerdown=e=>{
   if(!active()||e.button!==0)return;
   e.preventDefault();b.setPointerCapture(e.pointerId);fn(e);
  };
  b.onclick=e=>{if(!e.detail&&active())fn(e)};
 }
 button('stick',e=>{
  if(stick||e.pointerId==null)return;
  const r=$('stick').getBoundingClientRect();
  const center=local({clientX:r.left+r.width*.5,clientY:r.top+r.height*.5});
  const width=frame.style.transform?$('stick').offsetWidth:r.width;
  stick={id:e.pointerId,...center,width,radius:width*.43};steer(e);
 });
 $('stick').onpointermove=e=>{if(e.pointerId===stick?.id)steer(e)};
 button('jump',pressJump);button('dash',()=>i.dodge=true);button('slide',()=>i.slide=true);
 button('swap',()=>i.special=true);button('ammo',()=>i.special=true);
 button('fire',e=>{
  if(fireId!==null)return;
  manual=false;i.tap=i.autoTap=true;
  if(e.type==='pointerdown'){
   fireId=e.pointerId;i.auto=true;$('fire').classList.add('pressed');
  }
 });
 field.onpointerdown=e=>{
  if(!active())return;
  e.preventDefault();field.focus({preventScroll:true});
  if(e.pointerType==='touch'){
   setTouch(true);
   if(look){look.cancelled=true;return}
   field.setPointerCapture(e.pointerId);
   const {x,y}=local(e);
   look={id:e.pointerId,startX:x,startY:y,x,y,drag:false};return;
  }
  if(touch){setTouch(false);capture()}
  if(pointer())point(e);
  if(e.button===2)i.special=true;
  else if(e.button===1)pressJump();
  else if(e.button===0){
   if(!captured())field.setPointerCapture(e.pointerId);
   i.autoTap=false;i.tap=i.fire=true;trigger=e.pointerId;
  }
 };
 field.onpointermove=e=>{
  if(!active())return;
  if(e.pointerType==='touch'){
   if(!look||look.cancelled||look.id!==e.pointerId)return;
   const {x,y}=local(e);
   if(look.rebase){look.x=x;look.y=y;look.drag=true;look.rebase=false;return}
   if(!look.drag&&hypot(x-look.startX,y-look.startY)>c.drag)look.drag=true;
   if(look.drag&&c.camera!=='HD')rotate(x-look.x,y-look.y,c.swipe);
   look.x=x;look.y=y;
  }else{
   if(pointer())point(e);
   if(e.button===2&&(e.buttons&2))i.special=true;
   if(e.button===1&&(e.buttons&4))pressJump();
   if(e.button===0&&!(e.buttons&1)&&trigger===e.pointerId){i.fire=false;trigger=null}
  }
 };
 function up(e){
  if(stick?.id===e.pointerId){stick=null;jx=jy=0;$('knob').style.transform=''}
  if(fireId===e.pointerId){fireId=null;i.auto=false;$('fire').classList.remove('pressed')}
  if(look?.id===e.pointerId){
   if(active()&&!look.drag&&!look.cancelled&&e.type==='pointerup'){
    point(e);tapLeft=app.time+.55;i.autoTap=false;i.tap=true;
   }
   look=null;
  }
  if(trigger===e.pointerId){trigger=null;i.fire=false}
 }
 addEventListener('pointerup',up);addEventListener('pointercancel',up);
 addEventListener('lostpointercapture',up);
 // Chromium can dispatch only the mouse event while locked.
 field.addEventListener('mousedown',e=>{
  if(!active()||!captured())return;
  if(e.button===0){i.autoTap=false;i.tap=true;i.fire=true}
  if(e.button===2)i.special=true;
 });
 addEventListener('mouseup',e=>{if(e.button===0)i.fire=false});
 field.addEventListener('contextmenu',e=>e.preventDefault());
 const moves=[...directions,'KeyF','Space','KeyE','ShiftLeft','ShiftRight','KeyC','KeyQ','KeyR'];
 addEventListener('keydown',e=>{
  if(e.defaultPrevented||app.mode==='overlay'||e.ctrlKey||e.altKey||e.metaKey)return;
  const k=e.code;
  if(e.target.id==='initials'&&k!=='Escape')return;
  if((k==='Escape'||k==='KeyP')&&!e.repeat){
   e.preventDefault();
   if(active()||app.mode==='intro'||app.mode==='ending')app.pause();else if(['guide','pause'].includes(app.mode))app.resume();else if(app.mode==='help')app.home();
   return;
  }
  if(e.target.matches?.('textarea,input,select'))return;
  if(k==='KeyR'&&!e.repeat&&app.mode==='pause'&&$('resetView')){e.preventDefault();$('resetView').click();return}
  if(k==='KeyM'&&!e.repeat){app.toggleMute();return}
  // Keep held directions across the opening. Space alone still skips
  // the film and leaves the clock stopped until the player acts.
  if(app.mode==='loading'||app.mode==='intro'){
   if(directions.includes(k)){keys.add(k);e.preventDefault()}
   if(app.mode==='intro'&&k==='Space'&&!e.repeat){
    if(forward()||horizontal())pressJump();
    else skipUntil=e.timeStamp+launchPair*1000;
   }
   return;
  }
  if(!active())return;
  if(k==='KeyG'&&!e.repeat){app.cycleGraphics();return}
  if(!moves.includes(k))return;
  e.preventDefault();if(touch)setTouch(false);
  keys.add(k);if(e.repeat)return;
  if(k==='KeyR'){resetView();if(wanted()&&!captured())capture();app.note('Facing the checkpoint',.8)}
  if(k==='KeyQ')i.special=true;
  if(k==='KeyF'){manual=false;i.auto=i.autoTap=i.tap=true}
  if(k==='Space'||k==='KeyE')pressJump();
  else if(directions.includes(k)){
   if(skipUntil&&e.timeStamp<=skipUntil)pressJump();
   else if(i.jump>0)rememberDirection();
   skipUntil=0;
  }
  if(k.startsWith('Shift'))i.dodge=true;
  if(k==='KeyC')i.slide=true;
 });
 addEventListener('keyup',e=>{
  keys.delete(e.code);
  if(e.code==='KeyF')i.auto=false;
  if(e.code==='Space')skipUntil=0;
 });
 addEventListener('pointerdown',e=>{if(e.pointerType==='touch')setTouch(true)},{capture:true});
 function changed(prev){
  if(c.pitch!==prev.pitch)view.pitch=c.pitch*radians;
  if(c.mouse!==prev.mouse||c.camera!==prev.camera){
   manual=false;
   if(!wanted())dropLock();else if(active())capture();
  }
 }
 setTouch(touch);resetView();
 return {read,view,clear,rebase,drawn,steep,capture,dropLock,aim,changed,resetView,get jumpPending(){return i.jump>0},get touch(){return touch},get locked(){return captured()}};
}
