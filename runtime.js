// Border Ball Breakaway V3. Scores stay in this browser.
import * as stage from './stage.js';
import {normal,difficulty,radians} from './settings.js';
import {timePlan} from './extra-time.js';
import {Race,step} from './race.js';
import {motionFrames} from './presentation.js';
import {finish,sectionsFor,routeNames,court,courtLimit,gateAt,gapStart,thirdStop} from './course.js';
import {scoreboard,tagField} from './scoreboard.js';
import {record,saveCard,routeText} from './records.js';
import {storyFor,rotation} from './stories.js';
import {cueFor,makeFilm} from './dialogue.js';
import {lines,cast,lengths} from './lines.js';
import {target} from './ballistics.js';
import {createSound} from './sound.js';
import {controls} from './input.js';
import {watchViewport} from './viewport.js';
import {createHud} from './hud.js';

const $=id=>document.getElementById(id);
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const defaults={...normal,motion:matchMedia('(prefers-reduced-motion: reduce)').matches?'Reduced':'Full'};
const c={...defaults};
let north=/^(ca|canada)$/i.test(new URLSearchParams(location.search).get('country')||'');
let practice=false,scene=null,speechUntil=0,pending=null;
const place=()=>north?'Maple Ridge':'Las Palmas';
const runner=()=>north?'Maple Mayhem':'El Rebote';
const stories=rotation(()=>localStorage);
let specificSeed=false;
const loved=()=>storyFor(seed,north).name;
const food=()=>north?'syrup':'burritos';
function choose(canada){
 if(!['home','overlay'].includes(mode))return;
 north=canada;
 if(!specificSeed&&mode==='home')seed=stories.pick(seed,north);
 updateMenu();broadcast('country');
}
const prefs=['soundtrack','music','voices','captions','effects','muted','motion','graphics','sensitivity','invert','assist','size','color','mouse'];
try{
 const saved=JSON.parse(localStorage.getItem('breakaway-v3/options')||'{}');
 for(const k of prefs)if(typeof saved[k]===typeof defaults[k])c[k]=saved[k];
}catch{}
const sound=createSound(c),hud=createHud(c);
let mode='home',priorMode='home',race=null,frameId=0,accumulator=0,last=0,section=0;
let seed=0,showingResult=false,loadingId=0,ready=false;
const subscribers=new Set();
const newSeed=()=>stories.pick(Math.floor(Math.random()*4294967296),north);
seed=newSeed();

const game={
 get north(){return north},choose,
 markPractice(){practice=true;if(race)race.practice=true},
 get mode(){return mode},get time(){return race?.t||0},get winding(){return !!race?.player.wind},
 get autoWinding(){return !!(race?.player.wind&&race.player.auto)},
 get settings(){return {...c}},
 get standardRules(){
  // Cover difficulty and pause preferences are part of normal play.
  const standard=difficulty(defaults,c.difficulty);
  return Object.keys(standard).every(k=>prefs.includes(k)||c[k]===standard[k]);
 },
 setPracticeSeed(n){if(mode==='home'&&Number.isInteger(n)&&n>=0&&n<=4294967295){specificSeed=true;seed=n}},get seed(){return seed},get section(){return section},
 get at(){return race?{x:race.player.x,s:race.player.s,part:race.player.s/finish}: {x:0,s:0,part:0}},
 get touch(){return input.touch},
 apply,pause,resume,home,cycleGraphics,toggleMute,note,start,overlay,redraw,
 subscribe(fn){subscribers.add(fn);return ()=>subscribers.delete(fn)}
};
const input=controls(c,game),motion=motionFrames();
function broadcast(kind){for(const fn of subscribers)fn(kind)}
function savePrefs(){
 try{localStorage.setItem('breakaway-v3/options',JSON.stringify(Object.fromEntries(prefs.map(k=>[k,c[k]]))))}catch{}
}
function apply(patch,save=false){
 const prev={...c};
 Object.assign(c,patch);
 if(save)savePrefs();
 sound.apply();updateMenu();
 input.changed(prev);
 if(ready){
  race?.configure(prev);stage.settings(c);
  if(mode!=='loading'&&mode!=='home')redraw();
 }
 broadcast('settings');
}
function updateMenu(){
 for(const id of ['mexico','canada']){
  const on=(id==='canada')===north;
  $(id).classList.toggle('sel',on);$(id).setAttribute('aria-pressed',String(on));
 }
 $('play').querySelector('span').textContent='Run '+place();
 for(const id of ['normal','hard','insane']){
  const on=c.difficulty.toLowerCase()===id;
  $(id).classList.toggle('sel',on);$(id).setAttribute('aria-pressed',String(on));
  const opt=on?c:difficulty(c,id==='insane'?'Insane':id==='hard');
  $(id).querySelector('small').textContent=opt.hearts+' hearts · '+opt.seconds+' s';
 }
 $('sound').innerHTML=icon(c.muted?'silent':'snd');
 $('sound').setAttribute('aria-label',c.muted?'Enable sound':'Mute sound');
}
function note(value,duration){if(race)hud.note(race.t,value,duration)}
function toggleMute(){game.apply({muted:!c.muted},true);if(!c.muted)sound.unlock()}
function cycleGraphics(){
 game.apply({graphics:c.graphics==='Auto'?'High':c.graphics==='High'?'Fast':'Auto'},true);
 note('Graphics  ·  '+c.graphics);
}
function say(id){
 if(!id)return;
 if(race.t<speechUntil){
  if(/Call/.test(id))pending=id;
  else if(id!=='granted')return;
  if(pending)return;
 }
 hud.event(race,id);
 sound.speak(id);speechUntil=race.t+(lengths[id]||1)+.045;
}
function reaction(id,o){
 const p=race.player;
 const line=cueFor(race,id,o);
 if(line)say(line);
 stage.effect(id,o||p);hud.event(race,id,o);
 const pan=o&&Number.isFinite(o.x)?(o.x-p.x)*Math.cos(input.view.yaw)-(o.s-p.s)*Math.sin(input.view.yaw):0;
 let sfx=id;
 switch(id){
  case 'channel':case 'street':case 'branch':case 'delivery':case 'lookout':return;
  case 'win':case 'time':case 'hearts':case 'river':case 'impact':case 'notice':return;
  case 'stuck':
   // The landed obstacle already has a directional prompt by the timer.
   if(race.drop.state==='landed'&&Math.abs(p.s-race.drop.s)<2.6)return;
   // The live objective switches immediately between the shield, tape and throw.
   if(!race.gates[0].open&&p.s>gateAt-7||!race.boss.down&&p.s>=courtLimit-.4)return;
   if(race.solids.some(o=>o.bottom&&Math.abs(o.s-p.s)<o.d*.5+1.4&&Math.abs(o.x-p.x)<=o.w*.5+.4))note(c.movement==='HD'&&p.s<370?'Go around the awning':input.touch?'Push forward and tap Slide':'Hold forward and press C');
   else if((p.s>68&&p.s<71)||(p.s>256&&p.s<259)||(p.s>418&&p.s<421))note('Choose the left or right lane');
   else note('Jump a low wall or steer around it');
   return;
  case 'ready':if(o.behind)return;break;
  case 'animal':sfx=o.kind;break;
  case 'wildClear':sfx='coin';break;
  case 'passed':return;
  case 'rear':sfx='rear';break;
  case 'court':race.boss.arrival=race.t;sfx='boss';break;
  case 'clockReady':sfx='coin';break;
  case 'extraTime':case 'checkpoint':sfx='ring';break;
  case 'exposed':sfx='swap';break;
  case 'clear':case 'under':case 'leap':sfx='coin';break;
  case 'plunge':sfx='splash';break;
  case 'wade':sfx=p.surface==='water'?'splash':p.surface==='drift'?'snow':'foot';break;
  case 'blast':if(north)sfx='flood';break;
  case 'empty':note('Out of '+food()+'  ·  Find a green pad');return;
  case 'foot':sfx=p.surface==='sand'?'foot':p.surface==='drift'?'snow':p.surface;break;
  case 'vault':sfx='jump';break;
  case 'food':sfx='stock';note(north?'+1 syrup':'+1 burrito');break;
  case 'star':sfx='coin';break;
  case 'health':sfx='heal';break;
  case 'block':sfx='disc';break;
  case 'warning':sfx='warning';break;
  case 'crash':p.shake=Math.min(1.3,c.shake*2*c.dropShake);break;
 }
 sound.play(sfx,pan);
}
function ray(painted=false){
 const a=input.aim();
 return stage.aimRay(input.view,a.px,a.py,a.touch,a.manual,painted);
}
function draw(dt,snap=false,displayTime=race.t){
 stage.frame(race,input.view,dt,snap,displayTime);
 const a=input.aim(),r=ray(true),lock=target(race,r,a.automatic);
 hud.draw(race,r,a,lock,input.view);
 input.drawn();
}
function redraw(){
 if(ready&&race){
  if(scene)stage.cinematic(race,scene);
  else draw(0,true);
 }
}
function stop(){
 if(frameId)cancelAnimationFrame(frameId);
 frameId=0;last=0;
}
function frame(now){
 frameId=0;if(mode!=='play')return;
 const seconds=last?(now-last)/1000:1/60;
 last=now;stage.adapt(seconds);
 const dt=Math.max(0,Math.min(.095,seconds))*c.speedScale;
 accumulator+=dt;
 while(accumulator>=step&&mode==='play'&&!race.result){
  motion.remember(race);
  race.tick(input.read(),input.view.yaw,ray);accumulator-=step;
 }
 if(pending&&race.t>=speechUntil){const line=pending;pending=null;say(line)}
 if(!race.result)motion.show(race,accumulator/step,draw,input.jumpPending);
 if(race.result){result();return}
 sound.update(race.clock,race.player.s>=court&&!race.boss.down?2:Math.min(1,race.stop),race.player.waiting,north,race.boss.down,race.timeLeft);
 frameId=requestAnimationFrame(frame);
}
function showPlay(){
 stop();mode='play';showingResult=false;scene=null;
 $('story').hidden=true;
 $('cover').hidden=$('curtain').hidden=$('loader').hidden=true;
 $('hud').hidden=$('tools').hidden=$('pause').hidden=false;
 $('field').focus({preventScroll:true});
 sound.resume();input.capture();
 frameId=requestAnimationFrame(frame);broadcast('play');
}
async function start(where=0,value=newSeed(),options={}){
 const sections=sectionsFor(north);
 if(mode==='loading'||restoring.open)return;
 const load=++loadingId;section=sections[where]?Number(where):0;seed=Number(value)>>>0;
 stop();scene=pending=null;speechUntil=0;input.clear();input.resetView();hud.reset(north);sound.stop();sound.unlock();
 $('story').hidden=true;
 mode='loading';showingResult=false;input.capture();
 $('cover').hidden=$('curtain').hidden=$('hud').hidden=$('tools').hidden=true;
 $('loadingName').textContent=place();$('loader').hidden=false;broadcast('loading');
 try{
  const [fresh]=await Promise.all([stage.init(c,north),sound.prepare()]);
  if(load!==loadingId)return;
  ready=true;race=new Race(c,seed,sections[section],reaction,north,options.saved);
  race.practice=!!(practice||section||options.saved||options.practice||!c.damage||c.speedScale!==1);
  if(!race.practice&&!options.quick)stories.remember(seed,north);
  stage.bind(race);motion.reset(race);
  accumulator=0;
  const opening=c.story&&!section&&!options.quick&&!options.saved;
  if(fresh){
   stage.frame(race,input.view,0,true);
   if(opening)stage.cinematic(race,makeFilm(race,'intro'));
   await stage.finishLoad();
   if(load!==loadingId)return;
  }
  if(opening)beginScene('intro');
  else {sound.start(north);draw(0,true);showPlay()}
  if(document.hidden||restoring.open)pause();
 }catch(e){
  console.error(e);mode='error';input.dropLock();$('loader').hidden=true;
  modal(place(),'3D unavailable','<p>Open the local preview in a browser with WebGL 2. Reload to try again.</p>',['Back',home]);
 }
}
function modal(kicker,title,html,primary,second,third){
 stop();input.clear();input.dropLock();
 $('tools').hidden=true;$('curtain').hidden=false;$('curtain').dataset.mode=mode;
 $('kicker').textContent=kicker;$('modalTitle').textContent=title;$('bodyText').innerHTML=html;
 for(const [id,action] of [['primary',primary],['second',second],['third',third]]){
  const b=$(id);b.hidden=!action;
  if(!action)continue;
  b.innerHTML=action[0]+(id==='primary'?' '+icon('next'):'');b.onclick=action[1];
 }
 $('curtain').firstElementChild.scrollTop=0;$('primary').focus({preventScroll:true});
 broadcast(mode);
}
const stat=(label,value)=>'<div class="line"><span>'+label+'</span><b>'+value+'</b></div>';
function pause(){
 if(!['play','intro','ending'].includes(mode))return;
 mode='pause';sound.pause();
 const goal=race.boss.down?'Cross the line':race.stop===3?'Beat the Commissioner':
  race.stop===2?(race.player.s<gapStart?'Jump the river':'Hit both bullseyes'):
  race.stop===1?'Reach the river checkpoint':'Reach the first checkpoint';
 modal(place()+'   /   '+c.difficulty,'Time out',
  '<div id="controls">'+stat('Next objective',goal)+'<details id="moreOptions"><summary>Controls, sound and graphics</summary></details></div>',
  ['Resume',resume],['How to play',()=>help(true)],['Restart',()=>start(section,seed,{quick:true})]);
 const settings=document.createElement('div');settings.className='settings';
 function control(key,label,options){
  const row=document.createElement('label');row.className='line';
  const name=document.createElement('span');name.textContent=label;row.append(name);
  const el=document.createElement(Array.isArray(options)?'select':'input');
  el.id='option-'+key;
  if(Array.isArray(options)){
   for(const s of options)el.add(new Option(s,s));
   el.value=c[key];
  }else if(typeof c[key]==='boolean'){el.type='checkbox';el.checked=c[key]}
  else{
   el.type='range';Object.assign(el,options);el.value=c[key];
  }
  row.append(el);
  const out=document.createElement('output');
  const sync=()=>{out.textContent=key==='sensitivity'?Number(c[key]).toFixed(3):key==='size'?c[key]+' px':c[key]+'%'};
  if(el.type==='range'){row.append(out);sync()}
  el.oninput=()=>{
   game.apply({[key]:el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value},true);sync();
  };
  settings.append(row);
 }
 control('mouse','Mouse',c.mouse==='HD'?['Look','Pointer','HD']:['Look','Pointer']);
 control('sensitivity','Sensitivity',{min:.025,max:.45,step:.001});
 control('invert','Invert up and down');
 control('assist','Aim assist',['Off','Light','Strong']);
 control('size','Reticle size',{min:10,max:38,step:1});
 control('color','Reticle color',['Cyan','White','Lime','Pink','Orange']);
 control('motion','Motion',['Full','Reduced']);control('graphics','Graphics',['Auto','High','Fast']);
 control('soundtrack','Music style',['By country','Mariachi','Canada drums','HD']);
 control('music','Music',{min:0,max:100,step:1});control('effects','Effects',{min:0,max:100,step:1});
 control('voices','Voices',{min:0,max:100,step:1});control('captions','Dialogue captions');
 control('muted','Mute');
 $('moreOptions').append(settings);
 const back=document.createElement('button');back.className='quiet';back.textContent='Main menu';back.onclick=home;
 if(scene||c.camera==='HD')$('bodyText').append(back);
 else{
  const shortcuts=document.createElement('div');shortcuts.id='resumeActions';
  const reset=document.createElement('button');reset.id='resetView';reset.className='quiet';
  reset.textContent=input.touch?'Reset view & resume':'Reset view & resume  (R)';
  reset.onclick=()=>{input.resetView();resume()};
  shortcuts.append(reset,back);$('bodyText').append(shortcuts);
 }
}
function resume(){
 if(restoring.open)return;
 input.clear();
 if(scene){
  mode=scene.kind==='intro'?'intro':'ending';
  $('curtain').hidden=true;$('story').hidden=false;$('tools').hidden=false;
  if(mode==='intro')input.capture();sound.resume();
  stop();frameId=requestAnimationFrame(sceneFrame);broadcast(mode);
 }else{
  // Escape and Resume also recover a camera left pointing at sky or ground.
  if(input.steep())input.resetView();
  showPlay();
 }
}
function overlay(open){
 if(open){
  if(['loading','overlay','intro','ending'].includes(mode))return false;
  priorMode=mode;mode='overlay';stop();sound.pause();input.clear();input.dropLock();broadcast('overlay');
 }else if(mode==='overlay'){
  mode=priorMode;
  if(mode==='play')resume();
  else if(mode==='pause'){mode='play';pause()}
  else if(mode==='home')home();
  else broadcast(mode);
 }
 return true;
}
function home(){
 $('cover').inert=false;
 if(race&&!practice){specificSeed=false;seed=newSeed()}
 loadingId++;scene=null;$('story').hidden=true;stop();sound.stop();input.clear();input.dropLock();mode='home';race=null;
 $('cover').hidden=$('tools').hidden=false;
 $('loader').hidden=$('curtain').hidden=$('hud').hidden=$('pause').hidden=true;
 $('paint').getContext('2d').clearRect(0,0,innerWidth,innerHeight);updateMenu();broadcast(mode);
}
function help(inGame=false){
 mode=inGame?'guide':'help';
 const list=input.touch?[['Move / look','Stick / drag'],['Throw / auto-aim','Tap / hold Throw'],['Vault','Run at a low wall'],['Jump, dodge or slide','Right buttons'],['Special',north?'Syrup':'Burrito']]:
  [['Move / look','WASD / Mouse'],['Throw / auto-aim','Click / Hold F'],['Dodge / slide','Shift / C'],['Jump / vault','Space or E / Run at a wall'],['Special','Q or right click'],['Face the arch','R'],['Pause / mute / graphics','Esc or P / M / G']];
 const bonus=timePlan(c);
 modal(place()+'   /   '+runner(),'How to play',
 '<p>Reach '+loved()+' before time runs out. '+
 (c.difficulty==='Insane'?'Throw as you run to stay alive. ':'You can run past agents. ')+
 'Knock out '+bonus.goal+' agents to reveal a clock. Grab it for '+bonus.seconds+' extra seconds, up to '+bonus.limit+' per run. Slide under beams and jump the river from the yellow strip.</p><div id="controls">'+
 list.map(([k,v])=>stat(k,v)).join('')+'</div><p class="small">Hit both bullseyes to open the first gate. Throw when the Commissioner’s shield drops. Jump the red tape or dodge to an edge. Cross the line after “Granted!”</p>',
 [inGame?'Resume':'Got it',inGame?resume:home],inGame?['Main menu',home]:null);
}
function beginScene(kind){
 const intro=kind==='intro',win=kind==='win';
 stop();if(!intro)input.clear();sound.stop();sound.start(north);
 scene=makeFilm(race,kind);mode=intro?'intro':'ending';
 if(!intro)input.dropLock();
 $('hud').hidden=$('loader').hidden=$('cover').hidden=$('curtain').hidden=true;
 $('story').hidden=$('tools').hidden=$('pause').hidden=false;
 $('skip').hidden=!intro;$('dialogue').hidden=true;
 $('sceneName').hidden=win;
 $('sceneName').textContent=intro?'Gate closes at sundown':kind==='time'?'Time’s up':kind==='river'?'Missed the jump':'Out of hearts';
 $('paint').getContext('2d').clearRect(0,0,innerWidth,innerHeight);
 $('field').focus({preventScroll:true});
 if(intro)sound.play('ring');
 else sound.play(win?'win':'lose');
 stage.cinematic(race,scene);frameId=requestAnimationFrame(sceneFrame);broadcast(mode);
}
function sceneFrame(now){
 frameId=0;if(!scene||mode!=='intro'&&mode!=='ending')return;
 const f=scene,intro=f.kind==='intro',win=f.kind==='win';
 f.t+=last?Math.min(.118,Math.max(0,(now-last)*.001)):0;last=now;
 if(!win&&!intro&&!f.slam&&f.t>.555){f.slam=true;sound.play('slam')}
 const line=f.t>=f.cut&&(intro||win)?f.second:f.t>=f.at?f.first:'';
 if(line&&line!==f.spoken){
  f.spoken=line;sound.speak(line);
  const card=$('dialogue');
  card.querySelector('b').textContent=cast[line];
  card.querySelector('span').textContent=lines[line];
 }
 $('dialogue').hidden=!c.captions||!line;
 stage.cinematic(race,f);
 if(f.t>=f.end){
  if(intro)skip();else score();
 }else frameId=requestAnimationFrame(sceneFrame);
}
function skip(){
 if(mode!=='intro')return;
 sound.hush();scene=null;draw(0,true);showPlay();
}
function result(){
 if(showingResult)return;
 showingResult=true;beginScene(race.result);
}
function score(){
 const g=race,win=g.result==='win';
 scene=null;mode=win?'win':'out';$('story').hidden=true;sound.stop();
 const entry=record(g);
 const title=win?'Granted!':g.result==='time'?'Time’s up':g.result==='river'?'Missed the jump':'Out of hearts';
 const retry=()=>start(section,seed,{quick:true,saved:g.saved});
 const again=()=>start(section,seed,{quick:true});
 const route=routeText(g);
 const summary=win?g.story.ending:
  g.result==='river'?'Run at the striped edge and '+(input.touch?'tap Jump':'press Space')+' in the yellow zone.':
  g.result==='time'?'Run past agents or take out '+timePlan(c).goal+' and grab the clock for '+timePlan(c).seconds+' more seconds.':
  g.saved?'Retry from checkpoint '+g.saved.stop+' for practice, or start over for a full score.':'Try a different lane or dodge when the warning appears.';
 modal(place()+'   /   '+c.difficulty,title,
  '<p>'+summary+'</p>'+(win?'<div id="resultScores"><button id="resultBoard">'+icon('cup')+
    (entry?.rank?'#'+entry.rank+'  ·  ':'')+'Scoreboard</button></div>':'')+'<div id="controls">'+
  stat('Points '+(win?'<button id="cardBtn">↓ Save scorecard</button>':''),g.score.toLocaleString('en-US'))+
  stat('Run time',g.clock.toFixed(2)+' s')+stat('Distance',Math.min(finish,Math.floor(g.player.s))+' m')+
  (route?stat('Route',route):'')+stat('Stars',g.stars)+stat('Low crossings',g.slides)+stat('Agents out',g.defeated-Number(g.boss.down))+stat('Extra time','+'+g.bonus.earned+' s')+
  stat('Misses',g.penalties?g.misses+'  ·  −'+g.penalties+' pts':String(g.misses))+
  '</div><p class="small">'+(g.practice?'Practice only':entry?.newBest?'New device best':entry?'Device best  '+entry.best.toLocaleString('en-US'):win?'Storage unavailable':'Run ended')+'  ·  Seed '+g.seed+'</p>',
  win?['New run',()=>start(0,newSeed())]:[g.saved?'Retry checkpoint '+g.saved.stop:'Retry',retry],
  [!win&&g.saved?'Restart':'Same seed',!win&&!g.saved?()=>start(0,newSeed()):again],['Main menu',home]);
 if(!win&&!g.saved)$('second').textContent='New run';
 if(win){
  $('cardBtn').onclick=()=>saveCard(g);
  $('resultBoard').onclick=()=>showBest(true);
  if(!g.practice)$('resultScores').prepend(tagField(entry));
 }
}
let closeBoard=home;
function showBest(fromWin=false){
 mode='scores';
 closeBoard=fromWin?score:home;
 modal('On this device','Scoreboard','',[fromWin?'Results':'Back',closeBoard],fromWin?['Main menu',home]:null);
 scoreboard(north,c.difficulty,fromWin?race.entry:undefined);
 // A hidden cover must not take tab focus while the board is open.
 $('cover').inert=true;
}
$('mexico').onclick=()=>choose(false);$('canada').onclick=()=>choose(true);
$('best').onclick=()=>showBest();
$('skip').onclick=skip;
$('field').addEventListener('click',skip);
addEventListener('keydown',e=>{
 if(mode==='intro'&&['Space','Enter'].includes(e.code)&&!e.repeat){
  e.preventDefault();skip();
 }else if(mode==='scores'&&e.code==='Escape')closeBoard();
});
$('play').onclick=()=>start(0,seed);
$('normal').onclick=()=>game.apply(difficulty(c,false));
$('hard').onclick=()=>game.apply(difficulty(c,true));
$('insane').onclick=()=>game.apply(difficulty(c,'Insane'));
$('help').onclick=()=>help();$('pause').onclick=pause;$('sound').onclick=toggleMute;
$('fs').hidden=!document.fullscreenEnabled;
$('fs').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{note('Fullscreen unavailable')}
};
document.addEventListener('fullscreenchange',()=>{
 const text=document.fullscreenElement?'Exit full screen':'Full screen';
 $('fs').title=text;$('fs').setAttribute('aria-label',text);
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();sound.visibility(document.hidden)});
addEventListener('blur',pause);
watchViewport($('gameFrame'),game,input,()=>{
 stage.resize();
 if(race&&!frameId)redraw();
});
// A GPU reset can last longer than an impatient tap on Resume. Keep the
// clock frozen until Three has rebuilt the scene and a frame is on screen.
const restoring=$('restoring');
let resetId=0,restoreHelp;
restoring.oncancel=e=>e.preventDefault();
addEventListener('keydown',e=>{if(restoring.open)e.stopImmediatePropagation()},{capture:true});
$('field').addEventListener('webglcontextlost',e=>{
 e.preventDefault();resetId++;pause();
 if(!restoring.open)restoring.showModal();
 $('restoreHelp').hidden=true;
 clearTimeout(restoreHelp);
 restoreHelp=setTimeout(()=>$('restoreHelp').hidden=false,10000);
});
$('field').addEventListener('webglcontextrestored',()=>{
 const id=resetId;
 requestAnimationFrame(async()=>{
  if(id!==resetId)return;
  if(ready&&race&&mode!=='loading'){
   stage.settings(c);redraw();
   await stage.finishLoad();
  }
  requestAnimationFrame(()=>{
   if(id!==resetId||$('field').getContext('webgl2').isContextLost())return;
   clearTimeout(restoreHelp);restoring.close();
  });
 });
});
addEventListener('keydown',e=>{
 if(mode==='home'&&e.key==='Enter'&&document.activeElement===document.body)start(0,seed);
});
// Worn ink on the supplied title.
{
 const rr=(lo,hi)=>lo+Math.random()*(hi-lo);
 let tile=document.createElement('canvas');tile.width=tile.height=256;
 let ink=tile.getContext('2d');ink.fillStyle='#4d241a40';
 for(let i=0;i<2197;i++)ink.fillRect(rr(0,256),rr(0,256),rr(.27,1.57),rr(.31,1.37));
 $('logo').style.setProperty('--wear','url('+tile.toDataURL()+')')
}

// Only the single entry point that starts the game receives its controls.
let launched=false;
export function launch(){
 if(launched)return;
 launched=true;
 stage.resize();sound.apply();home();
 return game;
}
