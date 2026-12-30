// Gate-side family, matching keepsakes and the three short acted scenes.
// Dimensions are in metres. The relatives look down the street toward the player.
import {phaseRate} from './gait.js';
import {finalGate,finish} from './course.js';
import {people} from './stories.js';
import {syllables} from './lines.js';
const {sin,cos,min,max,PI}=Math;
const sat=x=>min(1,max(0,x)),smooth=x=>sat(x)**2*(3-2*sat(x)),mix=(a,b,x)=>a+(b-a)*x;
const red='#e72230',wine='#931830',cream='#fff4ce',black='#191829',teal='#007d83',yellow='#ffbd27';

export function family(api,runner){
 const variants=people[+api.north].map(person=>relative(api,runner,person.key));
 let active;
 function select(g){
  const next=variants[g.story.index];
  if(next===active)return active;
  for(const v of variants){
   v.keepsake.neck.visible=v===next;
   v.root.visible=false;
  }
  runner.keepsake=next.keepsake;
  active=next;return active;
 }
 return {wait(g,...args){select(g).wait(g,...args)},direct(g,...args){return select(g).direct(g,...args)}};
}
function relative(api,runner,who){
 const {T,north,world,grp,egg,oval,shade,geo,unit,drum,box,tube,rounded,bake}=api;
 const abu=who==='abu',jo=who==='jo',nico=who==='nico',pip=who==='pip';
 const adult=abu||jo||who==='ca';
 const skin=jo?'#944227':north?'#e39d77':'#be7049';
 const face=jo?'#b96640':abu?'#d98c60':north?'#ffba8c':'#e39163';
 const hair=abu?'#605668':jo?'#2d1b26':pip?'#914426':north?'#654136':'#362131';
 const jacket=({abu:'#8e295f',nico:'#422382',jo:'#03769e',pip:'#e73333',ca:'#124863'})[who]||teal;
 const blue='#158cff',navy='#143051';
 function star(parent,r){
  const f=grp(parent);
  for(let i=0;i<10;i++){
   const v=k=>{
    const t=k*PI/5,d=(k%2?.47:1)*(k===2?.78:1);
    return [r*sin(t)*d,r*cos(t)*d,k%2?-.034*r:.058*r];
   };
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute([0,0,r*.26,...v(i+1),...v(i)],3));
   geo.setIndex([0,1,2,2,1,0]);geo.computeVertexNormals();
   const m=new T.Mesh(geo,api.mat(i%2?'!#ffcb31':'!#fff1a2'));f.add(m);
  }
  bake(f,false);return f;
 }
 function scarf(root,front=false){
  const neck=grp(root);
  oval(neck,wine,0,0,0,.596,.243,.53);
  oval(neck,red,0,.042,0,.607,.203,.55,0,0,.1);
  oval(neck,cream,0,.026,0,.608,.068,.558,0,0,.119);
  const tail=grp(neck,front?.139:.221,0,front?-.241:.173);
  const slip=grp(tail);
  rounded(slip,red,0,-.266,0,.177,.618,.094,.036);
  for(let i=0;i<2;i++)box(slip,cream,0,-.44-.076*i,0,.18,.035,.098);
  for(let i=-2;i<=2;i++)box(slip,i%2?wine:red,i*.034,-.602,0,.025,.109,.064);
  bake(slip);
  bake(neck,false);
  return {neck,tail};
 }
 // The cloth and the pin follow the athlete's chest pose, including slides and vaults.
 function sled(p,q=1){
  const v=grp(p);
  v.scale.setScalar(q);
  rounded(v,red,0,0,0,.402,.764,.092,.046);
  for(let i=-1;i<2;i++)rounded(v,i?'#a41d24':'#ff7450',i*.118,0,-.056,.069,.645,.025,.011);
  for(const j of [-1,1]){
   tube(v,cream,j*.19,.34,0,j*.19,-.33,0,.026);
   tube(v,yellow,j*.19,.32,0,j*.19,.388,-.108,.055);
   tube(v,cream,j*.19,.388,-.108,j*.19,.38,-.181,.032);
  }
  tube(v,yellow,-.19,.388,-.108,.19,.388,-.108,.049);
  tube(v,cream,-.19,.38,-.181,.19,.38,-.181,.031);
 }
 function mask(p){
  egg(p,yellow,0,.03,0,.604,.586,.544);
  oval(p,jacket,0,.226,-.169,.142,.153,.081,0,0,.779);
  for(const j of [-1,1]){
   egg(p,jacket,j*.116,.011,-.238,.203,.189,.049,0,.343*j);
   oval(p,cream,j*.116,.009,-.244,.142,.157,.054,0,.361*j);
   tube(p,jacket,j*.026,.084,-.261,j*.256,.184,-.105,.056);
   tube(p,'#d64232',j*.201,-.066,-.201,j*.127,-.193,-.18,.048);
   oval(p,red,j*.147,.182,-.182,.141,.038,.06,0,.29*j,.53*j);
  }
  oval(p,face,0,-.133,-.217,.246,.177,.065);
  tube(p,jacket,0,.275,-.105,0,.098,-.268,.049);
 }
 function basket(p){
  const sack=grp(p);
  for(let j of [-1,1]){
   tube(sack,'#cc8044',0,0,0,j*.225,-.23,.011,.032);
   tube(sack,'#ffcb68',0,-.009,0,j*.229,-.23,-.017,.019);
  }
  drum(sack,'#06649c',0,-.335,0,.452,.245,.419,16,1.18);
  for(let i=0;i<3;i++)drum(sack,i===1?cream:'#3fa7f2',0,-.404+i*.059,0,.5+i*.019,.029,.45+i*.02,16);
  for(let j=-2;j<=2;j++){
   oval(sack,j%2?'#f5d99a':'#e79747',j*.08,-.211,j%2*.071,.137,.234,.144,0,.31,-j*.208);
   tube(sack,cream,j*.08,-.163,j%2*.071-.062,j*.102,-.092,j%2*.071-.028,.03);
  }
 }
 function pin(parent){
  const f=grp(parent);
  if(abu){
   egg(f,yellow,0,0,0,.181,.31,.081);
   for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++)oval(f,'!#fff3a1',j*.048,i*.049,.039,.036,.036,.017);
   for(const j of [-1,1])oval(f,'#36be39',j*.066,-.067,.04,.092,.24,.07,0,0,-j*.66);
  }else if(jo){
   drum(f,navy,0,-.01,0,.351,.159,.233,18,.94);
   drum(f,cream,0,-.016,0,.359,.049,.237,18,.988);
   oval(f,blue,0,.081,0,.3,.102,.227);
   tube(f,'!#79feff',-.096,.146,0,.093,.146,0,.04);
   tube(f,'!#79feff',.093,.146,0,.101,.089,0,.04);
  }else if(nico){
   const faceplate=grp(f);faceplate.scale.setScalar(.56);faceplate.rotation.y=PI;
   mask(faceplate);
   for(const j of [-1,1])oval(faceplate,black,j*.102,0,-.272,.092,.101,.019);
  }else{
   const board=grp(f);board.rotation.set(.08,PI,-.51);sled(board,.46);
  }
  bake(f,false);
  return {neck:f};
 }
 function apron(coat){
  drum(coat,'#6c254a',0,.644,0,.923,.794,.723,20,.591);
  for(let k=0;k<3;k++)drum(coat,[yellow,cream,'#e24b79'][k],0,.286+k*.054,0,.919-k*.026,.045,.725-k*.026,20,.99);
  rounded(coat,cream,0,.983,-.264,.514,.829,.114,.057);
  rounded(coat,'#db6778',0,.844,-.327,.317,.182,.027,.013);
  for(const j of [-1,1]){
   tube(coat,cream,j*.218,1.33,-.206,j*.155,1.519,-.153,.068);
   for(let i=0;i<6;i++)oval(coat,red,j*.113+.045*cos(i*PI/3),1.172+.045*sin(i*PI/3),-.322,.055,.056,.037);
   oval(coat,yellow,j*.113,1.172,-.344,.061,.062,.03);
  }
 }
 function junior(coat){
  if(nico){
   for(let j of [-1,1])tube(coat,yellow,0,.806,-.215,j*.191,.932,-.146,.067);
   drum(coat,black,0,.591,0,.558,.113,.468,16);
   rounded(coat,yellow,0,.593,-.237,.251,.134,.047,.023);
   egg(coat,red,0,.592,-.261,.124,.104,.028);
   rounded(coat,'#cf1845',0,.664,.206,.487,.67,.067,.032,-.211);
  }else{
   for(let i=0;i<4;i++){
    oval(coat,i===2?cream:jacket,0,.552+i*.114,0,.542,.225,.471);
    egg(coat,yellow,0,.565+i*.096,-.217,.039,.042,.031);
   }
   oval(coat,'#491137',0,.971,0,.604,.153,.456);
   oval(coat,'#f8ab1a',0,1.015,0,.608,.101,.461);
  }
 }
 const keepsake=who==='ca'?scarf(runner.body):who==='mx'?{neck:star(runner.body,.166)}:pin(runner.body);
 keepsake.neck.visible=false;
 if(!runner.phone){
  const phone=runner.phone=grp(runner.body);
  const shell=grp(phone);
  rounded(shell,north?wine:teal,0,0,0,.136,.236,.039,.016);
  rounded(shell,black,0,0,.021,.121,.222,.008,.013);
  box(shell,'!#8efcef',0,0,.026,.112,.184,.004);
  for(let j=0;j<2;j++)oval(shell,black,-.035,.084-j*.035,-.023,.025,.025,.009);
  bake(shell,false);phone.visible=false;
 }
 const root=grp(world);root.visible=false;
 shade(root,0,0,1.68,1.01);
 const body=grp(root),hip=adult?.92:.57,shoulder=adult?1.473:.919,neckY=adult?1.565:1.016;
 const depth=adult?.41:.328,wide=adult?.574:.411;
 const coat=grp(body);
 egg(coat,jacket,0,(hip+shoulder)*.5,0,wide*1.26,shoulder-hip+.33,depth*1.24);
 drum(coat,skin,0,neckY,0,.209,.246);
 if(abu){
  apron(coat);
 }else if(adult){
  // Quilted jacket and checked yoke.
  rounded(coat,jacket,0,1.169,0,.619,.558,.447,.118);
  for(let i=-2;i<=2;i++)box(coat,i%2?'#415a65':'#1f354b',i*.106,1.396,-.207,.103,.182,.03);
  for(let i=0;i<2;i++)box(coat,'#587778',0,1.32+i*.086,-.23,.53,.021,.015);
  rounded(coat,cream,0,1.17,-.243,.026,.581,.032,.01);
  for(let k of [-1,1])rounded(coat,'#0a354d',k*.19,1.087,-.222,.15,.158,.042,.023);
 }else if(nico||pip){
  junior(coat);
 }else{
  // A two-layer skirt with contrasting woven trim.
  drum(coat,'#ce2653',0,.564,0,.666,.373,.548,20,.54);
  drum(coat,yellow,0,.43,0,.64,.041,.522,20,.956);
  drum(coat,cream,0,.382,0,.685,.042,.564,20,.929);
  drum(coat,red,0,.722,0,.456,.085,.368,20,.956);
  for(let i=-2;i<=2;i++)egg(coat,i%2?cream:yellow,i*.067,.869+i*i*.018,-.186+.012*i*i,.044,.055,.043);
 }
 bake(coat);
 if(who==='ca'){const knit=scarf(body,true);knit.neck.position.y=neckY;knit.tail.rotation.z=.238;knit.tail.rotation.x=-.09}
 const boots=[];
 for(let j of [-1,1]){
  const leg=grp(root,j*(adult?.169:.119),hip,0);
  const length=hip-.125;
  drum(leg,nico?'#331d6e':pip?'#382e67':adult?'#24324c':'#f5dcb8',0,-length*.47,0,adult?.225:.121,length,adult?.25:.145,12,1.07);
  rounded(leg,adult?'#753f2a':red,0,.136-hip,-.049,adult?.26:.18,.198,adult?.395:.271,.072);
  rounded(leg,adult?black:cream,0,.044-hip,-.047,adult?.267:.193,.071,adult?.415:.294,.034);
  if(!adult)drum(leg,cream,0,.251-hip,0,.155,.084,.151,12);
  for(let i=0;i<2;i++)box(leg,cream,0,.152-hip+i*.045,adult?-.236:-.161,adult?.134:.115,.017,.032);
  bake(leg);boots.push({j,leg});
 }
 const head=grp(body,0,neckY+(adult?.268:.229),0);
 const skull=grp(head),eyes=[],smile=grp(head,0,adult?-.117:-.113,-.229);
 egg(skull,face,0,0,0,adult?.547:.575,adult?.571:.533,.51);
 for(const j of [-1,1]){
  egg(skull,skin,j*.263,-.024,0,.108,.131,.093);
  egg(skull,adult?'#d37659':'#db7049',j*.154,-.085,-.184,.085,.042,.033,0,j*.53);
  const eye=grp(head,j*.106,.003,-.236);
  eye.rotation.y=.391*j;
  egg(eye,cream,0,0,0,.094,.116,.049);
  egg(eye,black,-j*.006,0,-.017,.073,.102,.052);
  egg(eye,'!#fffcef',-.016,.026,-.043,.021,.026,.011);
  bake(eye);eyes.push(eye);
  oval(skull,hair,j*.108,.081,-.228,.116,.032,.043,0,.37*j,-j*.161);
 }
 egg(skull,adult?'#e99271':'#cf714e',0,-.049,-.243,adult?.113:.067,adult?.089:.061,adult?.118:.066);
 egg(smile,'#642335',0,-.013,0,.107,.041,.027);
 for(let j of [-1,1])tube(smile,'#6f3431',0,-.022,-.009,j*.061,0,.004,.014);
 bake(smile);
 if(abu){
  egg(skull,hair,0,.115,.075,.589,.476,.546);
  egg(skull,'#817687',-.061,.334,.171,.398,.327,.316);
  for(let j of [-1,1]){
   oval(skull,'#aaa2a0',j*.129,.185,-.131,.323,.168,.197,0,0,-j*.447);
   oval(skull,yellow,j*.282,-.116,0,.047,.082,.05);
   geo(skull,unit.ring,navy,j*.108,0,-.282,.19,.191,.102,0,.367*j);
  }
  tube(skull,navy,-.038,.018,-.284,.038,.018,-.284,.015);
  tube(skull,red,-.117,.292,-.023,.099,.291,-.031,.031);
 }else if(jo){
  egg(skull,hair,0,.061,.134,.669,.693,.541);
  for(let j of [-1,1]){
   for(let i=0;i<5;i++)egg(skull,i%2?hair:'#402439',j*(.248+.036*sin(i)),.159-i*.077,.051,.179,.197,.225);
   egg(skull,yellow,j*.301,-.103,-.072,.056,.09,.044);
  }
  for(let k=-2;k<=2;k++)egg(skull,hair,k*.104,.24+.041*cos(k),-.061,.217,.223,.271);
  drum(skull,blue,0,.159,0,.723,.103,.62,20);
  drum(skull,cream,0,.141,0,.733,.022,.631,20);
  oval(skull,blue,0,.129,-.291,.636,.054,.26);
 }else if(nico){
  mask(skull);
  for(const eye of eyes)eye.position.z+=.03;
  smile.position.z+=.025;
 }else if(pip){
  egg(skull,hair,0,.022,.112,.626,.532,.539);
  for(let j of [-1,1]){
   for(let k=0;k<5;k++)oval(skull,k%2?'#8c4628':'#aa552d',j*(.251+.023*sin(k)),.013-.054*k,.056,.119,.13,.116);
   egg(skull,yellow,j*.25,-.23,.057,.125,.108,.106);
   oval(skull,'#ff713e',j*.097,.108,-.189,.232,.106,.144,0,0,-j*.35);
  }
  egg(skull,'#ff9713',0,.211,0,.646,.45,.626);
  drum(skull,cream,0,.169,0,.672,.106,.611,24);
  drum(skull,red,0,.195,0,.68,.043,.627,24);
  for(let i=-3;i<=3;i++)tube(skull,'#fed07c',i*.076,.242,-.298+.009*i*i,i*.046,.379,-.16+.01*i*i,.017);
  egg(skull,red,0,.464,0,.241,.242,.231);
  for(let j=0;j<8;j++)egg(skull,j%2?red:'#f55a41',.099*sin(j*PI/4),.47+.09*cos(j*PI/4),-.044,.106,.097,.116);
 }
 else if(adult){
  // Worn toque, ears, moustache and a soft grey edge on the beard.
  egg(skull,hair,0,.021,.073,.566,.579,.479);
  egg(skull,'#49343a',0,-.139,.003,.53,.317,.441);
  for(let j of [-1,1]){
   egg(skull,hair,.071*j,-.098,-.224,.182,.064,.067,0,j*.18,-j*.209);
   oval(skull,'#906f5d',j*.211,-.112,-.095,.097,.197,.163,0,0,-.39*j);
  }
  egg(skull,'#17314d',0,.202,0,.595,.388,.56);
  drum(skull,red,0,.162,0,.618,.096,.571,24,.98);
  drum(skull,cream,0,.178,0,.621,.025,.579,24);
  egg(skull,cream,0,.393,0,.141,.138,.136);
  for(let i=-3;i<=3;i++)tube(skull,'#475976',i*.063,.217,-.259+.006*i*i,i*.035,.336,-.15+.007*i*i,.013);
 }else{
  egg(skull,hair,0,.055,.091,.626,.596,.538);
  for(let j of [-1,1]){
   egg(skull,hair,.14*j,.19,-.123,.315,.202,.249,0,0,-.35*j);
   for(let k=0;k<6;k++)egg(skull,k%2?hair:'#452436',j*(.264+.019*sin(k*1.53)),.087-.066*k,.026,.144-.009*k,.14,.171);
   oval(skull,red,j*.261,-.263,.029,.124,.054,.132);
   egg(skull,hair,.275*j,-.321,.026,.107,.124,.093);
  }
  const pin=star(skull,.08);pin.position.set(-.231,.171,.213);
 }
 bake(skull);
 const arms=[];
 for(const j of [-1,1]){
  const length=adult?.305:.201,width=adult?.171:.123;
  const arm=grp(body,j*(adult?.301:.199),shoulder,0);
  const sleeve=grp(arm);
  egg(sleeve,jacket,0,-length/2,0,width*1.18,length+width,width*1.26);
  drum(sleeve,adult?'#426476':yellow,0,-length*.68,0,width*1.21,.055,width*1.277,12);
  bake(sleeve);
  const fore=grp(arm,0,-length,0);
  const wrist=grp(fore);
  egg(wrist,adult?jacket:face,0,-length*.42,0,width*1.028,length*1.39,width*1.13);
  drum(wrist,adult?red:yellow,0,-length*.765,0,width*1.12,.058,width*1.171,12);
  egg(wrist,adult?'#97362a':face,0,-length,0,width*1.075,width*1.33,width*1.134);
  oval(wrist,adult?'#812b24':face,-j*.043,-length*.909,-.048,.084,.079,.083);
  bake(wrist);
  const token=grp(fore,0,-length,-.043);
    if(abu&&j===-1){
   basket(token);bake(token);
  }else if(jo&&j===-1){
   tube(token,navy,0,-.587,0,0,.744,0,.054);
   tube(token,blue,0,.165,0,0,.711,0,.061);
   tube(token,cream,0,-.566,0,0,-.173,0,.064);
   rounded(token,blue,0,-.621,0,.391,.108,.128,.042);
   rounded(token,cream,0,-.681,0,.346,.072,.124,.036);
   rounded(token,red,0,.755,0,.082,.124,.082,.04);
   bake(token);
  }else if(pip&&j===-1){
   const board=grp(token,0,-.275,.012);sled(board,.81);bake(token);
  }else if(nico&&j===1){
   token.name='Nico glove';
   egg(token,jacket,0,-.027,.019,.206,.241,.208);
   drum(token,yellow,0,.073,.012,.178,.076,.189,12);
   oval(token,cream,.012,-.046,-.073,.091,.084,.055);
   bake(token);
  }
  else if(j===1&&who==='mx'){
   tube(token,'#784533',0,.04,0,0,-.226,0,.032);
   const paper=star(token,.213);paper.position.set(0,-.344,.021);
   paper.rotation.z=PI;
  }else if(j===-1&&who==='ca'){
   // Two ice skates hang from the laces.
   for(let i of [-1,1]){
    const skate=grp(token,i*.071,-.358,i*.053);
    skate.rotation.y=.37*i;
    tube(skate,cream,-i*.071,.355,-i*.053,0,.064,0,.013);
    rounded(skate,black,0,.024,0,.146,.213,.149,.039);
    rounded(skate,black,0,-.054,-.058,.157,.129,.311,.048);
    box(skate,cream,0,-.128,-.048,.154,.042,.309);
    box(skate,'#a5bfd6',0,-.177,-.059,.042,.057,.316);
    for(let k=0;k<3;k++)box(skate,cream,0,-.008+k*.026,-.077,.108,.016,.013);
   }
   bake(token);
  }
  arms.push({j,arm,fore,token});
 }
 const stripe=finish+1.45;
 function lips(f){
  const data=syllables[f.spoken];
  if(!data)return 0;
  const pos=(f.t-(f.spoken===f.first?f.at:f.cut))*20,j=Math.floor(pos);
  return mix(data[j]||0,data[j+1]||0,pos-j)/9;
 }
 function act(x,s,turn,t,quiet,talk=0,hug=0,sad=0,walk=0,tag=0){
  const wave=(1-hug)*(1-sad),a=quiet?.17:1;
  root.visible=true;root.position.set(x,0,-s);root.rotation.y=turn;
  body.position.y=sin(t*3.2)*.009*a+Math.abs(walk)*.043;
  body.rotation.x=hug*(adult?.061:-.042)+sad*.034;
  head.rotation.set(.023*sin(t*3)*a+sad*.151-hug*(adult?.01:.16),.084*cos(t*2)*a-hug*.26,.035*sin(t*4.1)*a+hug*.076);
  for(const eye of eyes)eye.scale.y=1-.91*max(smooth((sin(t*2.84)-.98)*52),hug*.94);
  smile.scale.y=(1+talk*1.29)*(1-.63*sad);
  smile.rotation.z=sad*PI;
  smile.position.y=(adult?-.117:-.113)-sad*.023;
  for(const {j,leg} of boots)leg.rotation.x=j*walk;
  for(const {j,arm,fore,token} of arms){
   const high=j===1;
   arm.rotation.set(-.12-hug*1.03-(high?.34:0)*sad,0,j*(.16+.33*hug+(high?wave*(2.02+sin(t*5.8)*.14*a):.14)));
   fore.rotation.set(-.34-hug*.36,0,-j*(.1+.61*hug-(high?wave*(.51+sin(t*7.12)*.214*a):0)));
   if(high&&nico&&tag){
    // Present the padded glove at shoulder height, then draw the arm back.
    arm.rotation.x=mix(arm.rotation.x,-1.813,tag);
    arm.rotation.z=mix(arm.rotation.z,.12,tag);
    fore.rotation.x=mix(fore.rotation.x,-.276,tag);
    fore.rotation.z=mix(fore.rotation.z,-.098,tag);
   }
   if(high&&!adult&&!pip){
    token.rotation.x=wave*.39-1.42*(1-wave);
    token.rotation.z=wave*.21-hug*.57;
   }
   if(!high&&(adult||pip)){
    // Raise the object above the dialogue. Let the basket, sled and skates
    // hang from the hand even when the arm folds around the runner.
    arm.rotation.z-=wave*(pip?1.09:.926);
    fore.rotation.z-=wave*(pip?.949:.843);
    token.quaternion.copy(arm.quaternion).multiply(fore.quaternion).invert();
    token.rotateZ(jo?PI+.18:.081+wave*.037);
    token.rotateY(jo?.14:.28);
    if(hug>0)token.rotateX(.31*hug);
   }
  }
 }
 function wait(g,t,quiet){
  root.visible=g.player.s>finish-57;
  if(root.visible){
   const x=1.73;
   const turn=Math.atan2(g.player.x-x,max(1,stripe-g.player.s));
   act(x,stripe,turn,t,quiet);
  }
 }
 function direct(g,f,cam,quiet){
  const t=f.t,wide=cam.aspect>=1,still=quiet?0:1;
  const talking=lips(f),intro=f.kind==='intro',win=f.kind==='win',second=t>=f.cut;
  const a=runner,p={x:0,s:0,y:0,angle:0,vx:0,vs:0,hand:{x:0,y:1.4,s:.2},cinema:true,hurt:0,food:0};
  let focus,from,at,rate=0,phase=0;
  a.root.visible=true;
  if(intro&&!second){
   focus=stripe;
   a.root.visible=false;
   act(.48,stripe,-.21,t,quiet,talking);
   const z=smooth(t/f.cut)*still;
   from=[-.47,1.37,stripe-(wide?3.06:max(4.49,2.11/cam.aspect))+.38*z];
   at=[who==='mx'||nico?.49:.393,adult?1.35:1.04,stripe];
   if(adult||pip)from[2]-=wide?.364:jo?.99:.69;
  }else if(intro){
   focus=0;root.visible=false;
   const u=smooth((t-f.cut)/(f.end-f.cut))*still;
   const ready=still*smooth((t-f.end+.76)/.63);
   p.angle=-.69+.31*ready;p.talk=talking;p.greet=1;
   p.listen=quiet?1:smooth((t-f.cut+.13)/.48)*(1-ready);
   p.nod=still*sin(smooth((t-f.cut-.21)/.58)*PI);
   from=[wide?1.98-.45*u:2.39-.27*u,1.53,wide?1.54-.28*u:2.87];
   at=[0,wide?1.46:1.31,0];
  }else if(win){
   focus=finish+1.7;
   // Nico's call starts with "Tag!". Meet the glove on that first syllable
   // before the final half-step. The other five reunions flow into the hug.
   const match=nico&&!quiet;
   const hug=quiet?1:smooth((t-(match?1.79:1.01))/.53);
   const join=smooth((t-1.69)/.66);
   const tag=match?smooth((t-.77)/.46)*(1-smooth((t-1.49)/.34)):0;
   const u=match?.786*smooth((t-.11)/1.13)+.214*join:smooth((t-.11)/1.21);
   const r=quiet?1:u;
   p.x=mix(-1.97,adult?-.31:-.235,r);p.s=focus+.072;
   p.angle=-PI/2;p.hug=hug;p.child=!adult;p.cheer=true;p.talk=second?talking:0;
   const step=quiet?0:match?sin(PI*smooth((t-.11)/1.13))+.46*sin(PI*join):sin(PI*u);
   // Tie the steps to the ground covered on the way in.
   rate=4.05*step;p.pace=p.gaitX=2;p.gaitS=0;phase=(p.x+1.97)*phaseRate(p.pace);
   p.reachOut=quiet?0:smooth((t-.46)/.64);
   p.approach=step;p.tag=tag;p.pair=match;
   const stride=quiet?0:match?sin(PI*smooth((t-.11)/1.13)*2)+.49*sin(PI*join):sin(u*PI*2);
   act(mix(1.18,adult?.248:.208,r),focus,-PI/2,t,quiet,second?0:talking,hug,0,stride*.48,tag);
   const z=still*smooth(t/(f.end-.41));
   const portraitDistance=max(4.21,((1.53*(1-r))+.81)/(.422*cam.aspect));
   from=[match?.63-.58*z:wide?-.93+.998*z:p.x*.5+.59*(1-r),1.53+.072*z,focus-(wide?4.33-1.16*z:portraitDistance)];
   at=[wide?0:-.395*(1-r),adult?1.14:1.016,focus];
  }else{
   focus=finalGate;
   p.x=.09;p.s=focus-1.08;p.angle=-.16;p.loss=smooth((t-.41)/.46);
   act(.12,focus+1.05,.14,t,quiet,talking,0,smooth((t-.37)/.62));
   from=[wide?4.16:max(7.44,3.37/cam.aspect),wide?3.21:4.66,focus-.038];
   at=[0,1.057,focus];
  }
  cam.fov=wide?42:46;
  cam.position.set(from[0],from[1],-from[2]);
  cam.lookAt(at[0],at[1],-at[2]);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  return {p,focus,rate,phase};
 }
 return {root,keepsake,wait,direct};
}
