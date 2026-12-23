import {samples,prepareSamples} from './audio-bank.js';
import {lines} from './lines.js';
// Breakaway • local instrumental loops, speech, synthesised Foley and HD score.
// A short scheduling horizon locks the groove to audio time through frame jitter.
const {max,min,pow,random}=Math;
const hz=n=>440*pow(2,(n-69)/12);
const clamp=n=>min(100,max(0,n));
const store='breakaway-v3/mix';
export function createSound(cfg=null){
 let ac,master,limiter,noise,song,fx,duck,send,delay,speech,speechDuck,fxDuck,alerts;
 let paused=false,hidden=false,running=false,winter=false,step=0,next=0,section=-1;
 const active=new Set(),tones={};
 let musicClip=null;
 const mix={effects:88,music:55,muted:false};
 try{
  const saved=JSON.parse(localStorage.getItem(store));
  if(saved){for(const k of ['effects','music'])if(Number.isFinite(saved[k]))mix[k]=clamp(saved[k]);mix.muted=saved.muted===true}
 }catch{}
 function save(){try{localStorage.setItem(store,JSON.stringify(mix))}catch{}}
 function levels(initial=false){
  if(!ac)return;
  for(const [node,v] of [[song,pow(mix.music*.01,1.45)],[fx,pow(mix.effects*.01,1.35)],[alerts,pow(mix.effects*.01,1.35)],[speech,pow((cfg?.voices??0)*.01,1.2)],[master,mix.muted?0:.817]]){
   if(initial)node.gain.value=v;
   else node.gain.setTargetAtTime(v,ac.currentTime,.009)
  }
 }
 function buildTimbres(){
  // Band-limited spectra. Keep the harmonics of the lower register audible
  // through a phone speaker without raising the sub-bass.
  const colors={
   bass:[1,.54,.21,.13,.104,.038],reed:[1,.32,.29,.06,.145,.06,.04,.02],
   brass:[1,.64,.51,.22,.14,.073,.076,.065,.024,.031],
   bell:[1,.21,.45,.012,.009,.158,.031,.012,.074],
   pad:[1,.235,.083,.152,.063,.012,.025],pluck:[1,.39,.155,.27,.36,.11,.02,.055]
  };
  for(const [name,partials] of Object.entries(colors)){
   tones[name]=ac.createPeriodicWave(new Float32Array(partials.length+1),new Float32Array([0,...partials]))
  }
  // Short outdoor reflections. Generate a stereo impulse locally, including
  // distinct returns from both pavements, then roll the low end off the send.
  const seconds=.592,ir=ac.createBuffer(2,Math.floor(ac.sampleRate*seconds),ac.sampleRate);
  for(const ch of [0,1]){
   const a=ir.getChannelData(ch);let prev=0;
   for(let i=Math.round(ac.sampleRate*.016);i<a.length;i++){
    const x=i/a.length;
    prev=prev*.49+(random()-.5);
    a[i]=prev*Math.exp(-5.76*x)*.028
   }
   for(const [j,delay] of [.021,.047,.093,.163].entries())
    a[Math.floor((delay+(j%2===ch?.003:.009))*ac.sampleRate)]+=.571/(1+.56*j)
  }
  const room=ac.createConvolver();room.normalize=false;room.buffer=ir;
  const band=ac.createBiquadFilter();band.type='highpass';band.frequency.value=261;
  const cut=ac.createBiquadFilter();cut.type='lowpass';cut.frequency.value=5312;
  const wet=ac.createGain();wet.gain.value=.17;
  fx.connect(band);duck.connect(band);
  band.connect(room).connect(cut).connect(wet).connect(master);
 }
 function connect(){
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return;
  ac=new AC({latencyHint:'interactive'});
  master=ac.createGain();master.gain.value=0;
  limiter=ac.createDynamicsCompressor();
  limiter.threshold.value=-9;limiter.ratio.value=8;limiter.attack.value=.003;limiter.release.value=.17;limiter.knee.value=8;
  const ceiling=ac.createWaveShaper();
  ceiling.curve=Float32Array.from({length:4097},(_,i)=>{
   const x=i/2048-1,u=Math.abs(x);
   return u<.694?x:Math.sign(x)*(.694+.268*Math.tanh((u-.694)/.268))
  });
  master.connect(limiter).connect(ceiling).connect(ac.destination);
  fx=ac.createGain();fxDuck=ac.createGain();fx.connect(fxDuck).connect(master);
  alerts=ac.createGain();alerts.connect(master);
  speech=ac.createGain();speech.connect(master);speechDuck=ac.createGain();
  song=ac.createGain();duck=ac.createGain();song.connect(duck).connect(speechDuck).connect(master);
  noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);
  const buf=noise.getChannelData(0);
  for(let i=0;i<buf.length;i++)buf[i]=random()*2-1;
  send=ac.createGain();send.gain.value=.235;delay=ac.createDelay(.5);delay.delayTime.value=.31;
  const tap=ac.createBiquadFilter();tap.type='lowpass';tap.frequency.value=2571;
  send.connect(delay).connect(tap).connect(song);
  buildTimbres();
  if(cfg)prepareSamples(ac);
  levels(true)
 }
 function lifecycle(){
  if(!ac)return;
  if(paused||hidden||mix.muted){if(ac.state==='running')ac.suspend().catch(()=>{})}
  else if(ac.state!=='running')ac.resume().catch(()=>{})
 }
 function unlock(){
  if(hidden||paused||mix.muted)return;
  try{if(!ac)connect();lifecycle()}catch{}
 }
 function stopVoices(musicOnly=false){
  if(!ac)return;
  musicClip=null;
  if(!musicOnly){
   for(const bus of [speechDuck,fxDuck]){
    bus.gain.cancelScheduledValues(ac.currentTime);
    bus.gain.setTargetAtTime(1,ac.currentTime,.03);
   }
  }
  for(const v of active){
   if(musicOnly&&!v.music)continue;
   const at=ac.currentTime;
   v.env.gain.cancelScheduledValues(at);v.env.gain.setTargetAtTime(.00001,at,.008);
   try{v.source.stop(at+.025)}catch{}
  }
  next=0
 }
 function toggle(){
  mix.muted=!mix.muted;save();if(!mix.muted)unlock();else stopVoices();
  levels();lifecycle();if(!mix.muted)play('swap')
 }
 function level(key,x){if(!(key==='music'||key==='effects'))return;mix[key]=clamp(x);save();levels()}
 function voice(bus,at,f,end,len,amp,type='sine',pan=0,attack=.004,q=1,echo=false){
  let src,node,pitch;
  if(type==='noise'||type==='air'||type==='hiss'){
   src=ac.createBufferSource();src.buffer=noise;
   node=ac.createBiquadFilter();node.type=type==='noise'?'lowpass':type==='hiss'?'highpass':'bandpass';
   node.Q.value=q;pitch=node.frequency;
   src.connect(node);src.start(at,random()*.56)
  }else{
   node=src=ac.createOscillator();
   if(tones[type])src.setPeriodicWave(tones[type]);else src.type=type;
   pitch=src.frequency;
   src.start(at)
  }
  pitch.setValueAtTime(f,at);pitch.exponentialRampToValueAtTime(max(10,end),at+len*(f/end>1.38&&f<310?.236:.86));
  const env=ac.createGain(),start=at+min(len*.43,attack);
  env.gain.value=.00001;
  env.gain.setValueAtTime(.00001,at);
  env.gain.linearRampToValueAtTime(amp,start);
  if(tones[type]){
   env.gain.exponentialRampToValueAtTime(amp*(type==='pad'?.85:type==='pluck'?.31:.58),at+len*.48);
   env.gain.exponentialRampToValueAtTime(amp*.11,at+len*.86);
  }else if(type==='air'||type==='noise'||type==='hiss'){
   env.gain.exponentialRampToValueAtTime(amp*(bus===song?.16:.091),at+len*.56)
  }else if(bus===song&&f<250&&f/end>1.5){
   env.gain.exponentialRampToValueAtTime(amp*.26,at+len*.51)
  }
  env.gain.exponentialRampToValueAtTime(.00001,at+len);
  node.connect(env);
  if(pan&&ac.createStereoPanner){
   const p=ac.createStereoPanner();p.pan.value=pan;
   env.connect(p).connect(bus)
  }else env.connect(bus);
  if(echo)env.connect(send);
  const v={source:src,env,music:bus===song};active.add(v);
  src.onended=()=>{active.delete(v);src.disconnect();node.disconnect();env.disconnect()};
  src.stop(at+len+.013)
 }
 function duckMusic(amount=.48,len=.29){
  const now=ac.currentTime;
  duck.gain.cancelScheduledValues(now);
  duck.gain.setTargetAtTime(amount,now,.008);
  duck.gain.setTargetAtTime(1,now+len,.085)
 }
 function hush(){
  if(!ac)return;
  const at=ac.currentTime;
  for(const n of active)if(n.spoken){
   n.env.gain.setTargetAtTime(.0001,at,.007);
   try{n.source.stop(at+.027)}catch{}
  }
  for(const bus of [speechDuck,fxDuck]){
   bus.gain.cancelScheduledValues(at);
   bus.gain.setTargetAtTime(1,at,.052);
  }
 }
 // Dialogue has its own entry point. The "ice" joke and ice footfalls
 // use the same word, but only a scripted line can interrupt a caller.
 function speak(id){
  if(mix.muted||!ac||paused||hidden||!Object.hasOwn(lines,id))return;
  const buffer=samples.get(id);
  if(!buffer||!cfg?.voices)return;
  const at=ac.currentTime+.01,source=ac.createBufferSource(),env=ac.createGain();
  hush();
  source.buffer=buffer;env.gain.value=.91;
  const phone=/Call/.test(id);
  if(phone){
   const lo=ac.createBiquadFilter(),hi=ac.createBiquadFilter();
   lo.type='highpass';lo.frequency.value=315;hi.type='lowpass';hi.frequency.value=3660;
   source.connect(lo).connect(hi).connect(env);
   env.gain.value=1.06;
  }else source.connect(env);
  env.connect(speech);
  const node={source,env,spoken:true,music:false};active.add(node);
  source.onended=()=>{active.delete(node);source.disconnect();env.disconnect()};
  for(const [bus,level] of [[speechDuck,.36],[fxDuck,phone?.36:.61]]){
   bus.gain.cancelScheduledValues(ac.currentTime);
   bus.gain.setTargetAtTime(level,ac.currentTime,.014);
   bus.gain.setTargetAtTime(1,at+buffer.duration,.109);
  }
  source.start(at);
 }
 function breakSound(id,level,pan){
  const buffer=samples.get(id);
  if(!buffer)return false;
  const at=ac.currentTime+(id==='timber'?(pan<0?.021:.048):.002);
  const source=ac.createBufferSource(),env=ac.createGain();
  source.buffer=buffer;env.gain.value=level;
  if(id==='timber')source.playbackRate.value=pan<0?.91:1.074;
  source.connect(env);
  const place=ac.createStereoPanner?.();
  if(place){place.pan.value=pan;env.connect(place).connect(fx)}else env.connect(fx);
  const node={source,env,music:false};active.add(node);
  source.onended=()=>{active.delete(node);source.disconnect();env.disconnect();place?.disconnect()};
  source.start(at);
  return true;
 }
 function play(id,x=0){
  if(mix.muted||!ac||paused||hidden)return;
  if(!mix.effects)return;
  const bus=['Moose','Bear','Chupacabra','Scorpion','warning','ready','rear','incoming','stripe','near','ouch'].includes(id)?alerts:fx;
  const loudness=cfg?(['hit','ko','blast','ouch','crash','splinter'].includes(id)?cfg.impactVolume:
    ['Moose','Bear','Chupacabra','Scorpion','warning','ready','rear','incoming'].includes(id)?cfg.warningVolume:
    ['snow','foot','ice','concrete','tile','timber','syrup','water','slide','land'].includes(id)?cfg.steps:1):1;
  const t=ac.currentTime+.002,pan=Math.tanh(x*.234)*.93,variation=.953+.094*random();
  const hit=(start,end,len,amp,type='sine',wait=0,p=pan,attack=.003,q=1)=>voice(bus,t+wait,start*variation,end*variation,len,amp*loudness,type,p,attack,q);
  const key=(n,vol=.165,len=.35,when=0,sound='triangle',p=pan)=>voice(bus,t+when,hz(n),hz(n)*1.001,len,vol*loudness,sound,p,.005);
  const notes=(n,spacing=.077,volume=.15,length=.34)=>n.forEach((pitch,i)=>key(pitch,volume,length,spacing*i));
  const slap=(f=169,v=.33)=>{hit(f,53,.188,v);hit(1676,356,.103,v*.84,'air');hit(243,109,.136,v*.39,'triangle',.009);hit(3236,744,.077,v*.267,'noise',.005)};
  const metal=(f,v,wait=0)=>[1,1.38,2.28,3.64].forEach((k,i)=>hit(f*k,f*k*.888,.51-i*.064,v/(1+i),'sine',wait));
  switch(id){
   case 'tap':hit(531,261,.096,.138,'triangle');hit(1700,700,.053,.053,'air');break;
   case 'swap':notes([67,76],.046,.124,.22);hit(733,1924,.093,.115,'air');break;
   case 'ring':notes(winter?[74,78,81]:[76,71,79],.054,.124,.21);break;
   case 'stripe':duckMusic(.38,.2);metal(176,.145);hit(3690,74,.83,.38,'air',0,pan,.09);break;
   case 'shield':metal(376,.178);notes([64,58,47],.072,.155,.21);break;
   case 'deflect':metal(724,.089);break;
   case 'slam':metal(89,.327);slap(121,.46);hit(3311,145,.59,.38,'noise');break;
   case 'syrup':hit(172,591,.132,.083,'sine');hit(362,110,.115,.12,'air');break;
   case 'go':notes(winter?[59,62,66,74]:[64,67,71,76],.067);break;
   case 'timber':
    hit(186,79,.126,.108);hit(339,282,.095,.046,'triangle');hit(2177,558,.082,.062,'noise');break;
   case 'tile':case 'concrete':case 'ice':case 'foot':case 'snow':{
    const soft=id==='snow',hard=id==='concrete'||id==='tile';
    hit(hard?196:122,soft?53:64,.119,.111);hit(soft?833:hard?2831:1335,324,.112,soft?.146:.093,'noise');
    hit(id==='ice'?4710:2149,1046,.138,soft?.086:.041,'air',.024);
    if(soft)for(let i=0;i<4;i++)hit(4281,1994,.044,.031,'hiss',random()*.076);
    if(id==='ice')hit(1650,623,.102,.029,'triangle',.013);
    break
   }
   case 'land':slap(125,.273);hit(1045,319,.34,.23,'noise',.042);break;
   case 'dodge':hit(3256,215,.331,.35,'air',0,pan,.034);hit(106,46,.21,.19);break;
   case 'slide':hit(2650,104,.62,.28,'noise');hit(1280,242,.55,.27,'air',.04);break;
   case 'warning':{
    const d=min(2.7,cfg?.warning||2.55);
    duckMusic(.24,d+.04);notes([81,88,81],.082,.155,.14);
    hit(1634,85,d,.135,'triangle',0,pan,d*.54);
    hit(3462,302,d,.34,'air',0,pan,d*.81);
    break;
   }
   case 'splinter':breakSound('timber',loudness*.29,pan*.84);break;
   case 'crash':{
    duckMusic(.14,.84);
    if(winter){
     breakSound('paving',loudness*.43,pan*.22);
     metal(436,.144);play('flood',x);break;
    }
    if(cfg?.dropStyle==='Intercept'&&breakSound('paving',loudness*.65,pan*.22))break;
    slap(119,.32);hit(147,37,.82,.59);
    hit(1519,123,.72,.31,'noise',.02);hit(126,48,.46,.32,'triangle',.097);
    for(const sign of [-1,1])for(let i=0;i<6;i++){
     const when=.021+.032*i*i+random()*.038;
     hit(202+random()*213,72+random()*70,.14,.17/(1+i*.46),'triangle',when,.78*sign);
     hit(2499+random()*900,222,.071,.18/(1+i*.37),'noise',when,.72*sign);
    }
    break;
   }
   case 'water':case 'splash':{
    const a=id==='splash'?1:.26;
    hit(480,98,.4,.18*a,'air',0,pan,.02,1.4);
    hit(1920,401,.53,.27*a,'hiss',0,pan,.013,.75);
    for(let j=0;j<4;j++)hit(227+j*61,641+j*173,.12,.075*a,'sine',.045+j*.028,pan);
    break;
   }
   case 'jump':hit(175,437,.235,.143,'triangle');hit(770,2624,.188,.189,'air');break;
   case 'grip':hit(697,421,.058,.044,'triangle');hit(952,2123,.087,.098,'air',.013,pan,.009,5);hit(2712,844,.072,.083,'noise');break;
   case 'throw':case 'spec':
    hit(156,69,.131,.196);hit(481,263,.071,.049,'triangle');hit(2381,244,.263,.33,'air',.007,pan,.033);hit(3441,1521,.132,.087,'hiss',.001);
    if(id==='spec'){hit(417,89,.371,.19,'sawtooth');hit(1680,230,.417,.28,'noise',.026)}
    break;
   case 'Moose':
    duckMusic(.43,.86);
    for(let j=1;j<5;j++){hit(136*j,237*j,.32,.27/j,'triangle',0,pan,.108);hit(237*j,152*j,.57,.226/j,'triangle',.23)}
    hit(791,388,.54,.142,'air');break;
   case 'Bear':
    duckMusic(.43,.82);
    for(let i=0;i<7;i++){
     hit(196-i*10,58,.25,.19,'sawtooth',i*.091,pan,.034);
     hit(494-i*17,168,.21,.21,'air',i*.091);
    }
    break;
   case 'Chupacabra':
    duckMusic(.48,.75);hit(246,1370,.41,.29,'triangle',0,pan,.102);
    hit(1371,383,.44,.25,'triangle',.346);hit(2740,571,.4,.149,'air',.37);break;
   case 'Scorpion':
    duckMusic(.48,.66);
    for(const delay of [0,.12,.41,.53]){
     hit(1524,273,.074,.219,'triangle',delay);hit(6539,976,.079,.28,'air',delay);
    }break;
   case 'pound':hit(126,51,.134,.241);hit(777,273,.103,.187,'air');break;
   case 'rush':hit(632,86,.493,.257,'air',0,pan,.142);break;
   case 'rear':duckMusic(.61,.23);hit(780,418,.13,.18,'triangle',0,pan);hit(612,294,.18,.16,'triangle',.115,pan);break;
   case 'ready':duckMusic(.51,.22);notes([81,85],.062,.159,.198);break;
   case 'incoming':duckMusic(.53,.17);hit(426,161,.214,.108,'triangle');hit(2789,755,.415,.248,'air',.025,pan,.051);break;
   case 'near':duckMusic(.56,.094);hit(4460,268,.243,.38,'air',0,Math.sign(x)*.89,.012,1.65);hit(440,82,.14,.126);break;
   case 'ouch':duckMusic(.33);slap(183,.54);hit(139,39,.323,.146,'sawtooth');hit(2525,419,.26,.27,'noise');break;
   case 'coin':notes([79,86],.041,.14,.24);key(98,.047,.27,.04,'sine');break;
   case 'heal':notes([76,79,83]);break;
   case 'stock':notes([71,76,83,88],.051);hit(259,1310,.36,.097,'sine');break;
   case 'disc':metal(556,.138);notes([82,87,94],.063,.12);break;
   case 'bounce':slap(266,.182);hit(513,172,.185,.102,'triangle',.042);break;
   case 'miss':hit(267,178,.135,.106,'triangle');hit(175,132,.147,.091,'triangle',.065);break;
   case 'blast':
    duckMusic(.34,.26);hit(223,41,.631,.548);hit(5948,166,.531,.513,'noise');hit(7251,1122,.094,.349,'air',.002,pan,.002,1.9);
    hit(117,36,.47,.271,'triangle',.038);hit(3202,202,.781,.379,'air',.081);
    for(let i=0;i<11;i++)hit(1932+random()*3150,379,.092,.137,'noise',.068+random()*.316,random()*2-1);
    break;
   case 'flood':
    duckMusic(.37,.29);hit(123,35,.738,.52);hit(447,5010,.59,.47,'air',0,0,.065);
    hit(4118,165,.941,.36,'noise',.076);
    for(let i=0;i<14;i++){let f=189+random()*558;hit(f,f*2.77,.149,.099,'sine',.041+random()*.559,random()*2-1,.009)}
    break;
   case 'crate':slap(136,.251);hit(3130,385,.24,.37,'noise');
    for(let i=0;i<10;i++)hit(695+random()*877,177,.091,.118,'triangle',.011+random()*.222,random()*1.48-.74);
    break;
   case 'hit':case 'ko':slap();if(cfg?.reactions==='Directional'){hit(126,41,.19,.27);duckMusic(.55,.14)}if(id==='ko'){notes([64,71],.079,.133);hit(1978,66,.38,.222,'air')}break;
   case 'flag':notes([67,72,76,79]);break;
   case 'unlock':metal(228,.221);hit(1103,79,.72,.47,'noise');hit(117,46,.366,.343);metal(177,.16,.47);notes([65,69,72,77]);break;
   case 'boss':duckMusic(.29,.413);metal(121,.254);notes([47,50,47,35],.157,.201,.7);hit(418,49,.829,.277,'sawtooth');break;
   case 'win':
    notes([64,67,71,76,74,76,79,83,88],.119,.198,.6);
    for(const n of [40,47,52,59,67,71,76])key(n,.126,1.393,.966,'triangle',Math.sin(n)*.58);
    for(let i=0;i<4;i++)hit(183,46,.319,.244,'sine',.238*i);
    hit(11655,5549,1.15,.096,'hiss',.96);break;
   case 'lose':notes([67,66,62,59,52],.155,.159,.517);break;
  }
 }
 // Three original eight-bar loops. The brass hook answers the bass across
 // the bar line. Winter trades congas for a bright, delayed FM-like bell.
 const sequences=[
  {tempo:118,bass:[40,36,43,38,40,36,45,35],quality:[0,1,1,1,0,1,0,2],
   hook:[[0,76],[3,79],[6,78],[8,76],[11,71],[14,74],[19,72],[22,76],[25,79],[28,83],[33,86],[36,83],[39,79],[46,78],[51,76],[54,74],[57,71],[62,74]]},
  {tempo:123,bass:[35,43,38,45,35,43,40,42],quality:[0,1,1,1,0,1,0,2],
   hook:[[0,78],[2,81],[6,83],[10,86],[15,90],[18,88],[21,86],[25,83],[29,81],[34,78],[38,74],[42,78],[46,81],[50,76],[54,81],[59,78]]},
  {tempo:139,bass:[35,35,36,35,43,42,40,36],quality:[0,0,1,0,1,2,0,1],
   hook:[[0,71],[2,71],[5,78],[6,77],[10,74],[12,71],[14,66],[18,72],[21,79],[23,78],[26,74],[29,72],[32,71],[35,71],[37,74],[40,78],[43,81],[46,83],[48,84],[51,83],[54,81],[58,78],[61,72]]}
 ];
 function arrange(at,i,ix,urgent){
  if(!mix.music)return;
  const seq=sequences[ix],bar=(i>>4)%8,b=i%16,root=seq.bass[bar],key=seq.quality[bar];
  const speed=15/seq.tempo/(cfg?.tempo||1),boss=ix===2,ca=ix===1;
  const v=(f,end,d,a,type='sine',p=0,attack=.004,echo=false,offset=0)=>voice(song,at+offset,f,end,d,a,type,p,attack,1,echo);
  const note=(n,d,a,p=0,type='reed',echo=false,wait=0)=>v(hz(n),hz(n)*1.0006,d,a,type,p,type==='pad'?.075:.008,echo,wait);
  if((boss?[0,3,6,8,10,14]:ca?[0,4,8,12]:[0,6,8,11]).includes(b)){
   v(152,46,.264,.328);v(1022,161,.06,.114,'noise')
  }
  if(b===4||b===12){
   v(187,126,.137,.144,'triangle');v(2332,340,.214,.19,'air',-.14);
   v(3310,1541,.173,.13,'noise',.157,.004,false,.019)
  }
  if(b%2===0||urgent||boss){
   v(7441,4182,b%4===2?.124:.056,b%2?.028:.058,'hiss',b%4===2?.42:-.34)
  }
  if(!ca&&!boss&&[3,7,10,15].includes(b)){
   v(b===7?450:341,b===7?302:229,.181,.119,'sine',-.41);
   v(2244,966,.081,.071,'air',-.46)
  }
  if(urgent){
   if(b===3||b===11||b===14){v(886,376,.127,.127,'triangle',.42);v(3317,1270,.092,.17,'air',-.26)}
   if(b===0||b===8)v(191,68,.24,.206)
  }
  if((boss?[0,2,3,6,7,8,11,12,14]:[0,3,6,8,10,14]).includes(b)){
   const n=root+(b===6||b===14?12:b===10?7:0);
   note(n,boss?.242:.36,.218,0,'bass');note(n+12,.168,.079,-.1,boss?'brass':'pluck')
  }
  if(b===(boss?0:2)||b===9||b===14){
   const chord=[root+24,root+(key?28:27),root+31,root+(key===1?35:34)];
   chord.forEach((n,k)=>note(n,b===2?.732:.321,.061-k*.005,(k-1.5)*.33,ca?'bell':boss?'brass':'pluck',true,k*.009))
  }
  if(b===0){
   // Sustained, lightly detuned chord under the syncopated rhythm.
   const pad=[root+12,root+(key?16:15),root+19,root+26];
   pad.forEach((n,k)=>{
    const f=hz(n)*(1+.0018*(k-1.5));
    v(f,f*1.002,16*speed,.049,'pad',k%2?.44:-.44,.141,false,.004*k)
   })
  }
  if([1,5,7,12,15].includes(b)){
   const offset=[0,7,key?4:3,14,7][[1,5,7,12,15].indexOf(b)];
   note(root+24+offset,2.04*speed,ca?.069:.083,b%2?.47:-.49,ca?'bell':'pluck',true)
  }
  const melody=seq.hook.find(pair=>pair[0]===i%64);
  if(melody){
   let n=melody[1]+(bar===7?-2:bar===6&&b<8?3:0);
   note(n,boss?.292:.46,.141,.13,ca?'bell':boss?'brass':'reed',true);
   v(hz(n)*.994,hz(n)*.999,.398,.051,'pad',-.28,.031,true);
   note(n+12,ca?.525:.225,ca?.047:.027,-.28,'sine',true);
   if(ca)note(n+19,.176,.032,.28,'sine',true);
   if(boss)note(n-12,.239,.053,-.19,'sawtooth')
  }
  if(bar%4===3&&b===15)v(4615,1263,.32,.112,'air',-.22,.065)
 }
 // Buffer playback uses the audio clock. Pause suspends the whole graph.
 // Re-enter a score at the current point in the race after a track change.
 function instrumental(id,buffer,clock,urgent){
  const rate=(cfg.tempo||1)*(urgent?1.095:1);
  if(musicClip?.id===id){
   if(musicClip.rate!==rate){
    musicClip.rate=rate;
    musicClip.source.playbackRate.setTargetAtTime(rate,ac.currentTime,.14);
   }
   return;
  }
  stopVoices(true);section=-1;step=0;
  const at=ac.currentTime+.004,source=ac.createBufferSource(),env=ac.createGain();
  source.buffer=buffer;source.loop=true;source.playbackRate.value=rate;
  env.gain.value=.00001;env.gain.setTargetAtTime(1,at,.014);
  source.connect(env).connect(song);
  const node={id,source,env,rate,music:true};active.add(node);musicClip=node;
  source.onended=()=>{
   active.delete(node);source.disconnect();env.disconnect();
   if(musicClip===node)musicClip=null;
  };
  source.start(at,Math.max(0,clock*(cfg.tempo||1))%buffer.duration);
 }
 function update(clock,stage,waiting,north,won,timeLeft){
  winter=north;
  if(!ac||mix.muted||hidden||paused||!running||waiting)return;
  const sectionNow=won?+north:stage===2?2:+north;
  const urgent=timeLeft===undefined?clock>=(cfg?cfg.seconds-cfg.urgent:53):timeLeft<=(cfg?.urgent??12);
  const drums=cfg?.soundtrack==='By country'?north:cfg?.soundtrack==='Canada drums';
  const id=cfg&&cfg.soundtrack!=='HD'&&sectionNow!==2?(drums?'canada':'mexico'):'';
  const buffer=id&&samples.get(id);
  if(buffer){instrumental(id,buffer,clock,urgent);return}
  if(musicClip)stopVoices(true);
  if(section!==sectionNow){section=sectionNow;step=0;next=0}
  const now=ac.currentTime;
  if(next<now-.07)next=now+.012;
  while(next<now+.139){
   arrange(max(now+.001,next),step,section,urgent);
   step=(step+1)%128;next+=15/sequences[section].tempo/(cfg?.tempo||1)
  }
 }
 function start(north){winter=north;paused=false;running=true;next=step=0;section=-1;unlock()}
 function stop(){running=false;paused=false;stopVoices();lifecycle()}
 function pause(){paused=true;lifecycle()}
 function resume(){paused=false;unlock()}
 function visibility(value){hidden=value;lifecycle()}
 function apply(){
  if(!cfg)return;
  // Mute lets the race carry on. Retire the old line and restart the
  // music at the current race time. Pause alone keeps the playhead.
  if(cfg.muted&&!mix.muted)stopVoices();
  else if(!cfg.voices&&!mix.muted)hush();
  mix.music=cfg.music;mix.effects=cfg.effects;mix.muted=cfg.muted;levels();lifecycle();
 }
 return {prepare:()=>prepareSamples(ac),apply,play,speak,hush,toggle,unlock,level,start,stop,pause,resume,update,visibility,
  get muted(){return mix.muted},get music(){return mix.music},get effects(){return mix.effects}}
}
