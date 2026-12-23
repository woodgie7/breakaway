// The aqueduct and sawmill share the same street geometry as their collision.
// Local coordinates follow the race (+s forward) and are negated once by stage.
import {channel,bank,gapStart,gapEnd,plankSpans,routeNames,secondStop,roll,widthAt} from './course.js';
const {PI,abs,sin,cos,min,max}=Math;
const ink='#102b40',cream='#fff4d7',red='#db3029',gold='#ffbb29',glow='!#ffe599';
export function makeRiver(api){
 const {T,north,world,box,drum,oval,grp,row,geo,bake,tube,unit,decal,rounded,signMat,surface}=api;
 const dice=roll(81118),rand=(a,b)=>a+(b-a)*dice();
 const pick=list=>list[Math.floor(dice()*list.length)];
 const wood=north?'#6c3c2b':'#ad4a2b',shade=north?'#452c2b':'#963329',edge=north?'#eecc9c':'#ffc87e';
 const rocks=north?['#697587','#4a5c6e','#365262']:['#c57644','#a65839','#95432f'];
 const cap=north?'#e2f4ff':'#ffb452',green=north?'#1e5358':'#078975';
 const flow={value:0};
 const crossing=grp(world,0,0,(gapStart+gapEnd)*.5);
 const training=grp(world,0,0,(gapStart+gapEnd)*.5);
 const markers=grp(world,0,0,gapStart);
 const windmills=[];
 function water(root,x,s,y,w,d){
  // Moving bands of shallow water, narrow ripples and reflected evening light.
  const wave=new T.ShaderMaterial({uniforms:{uTime:flow,uSize:{value:new T.Vector2(w,d)},uSnow:{value:+north}},
   vertexShader:`varying vec2 riverUv;
    void main(){riverUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
   fragmentShader:`uniform float uTime;uniform float uSnow;uniform vec2 uSize;varying vec2 riverUv;
    void main(){
     vec2 p=riverUv*uSize;
     float a=sin(7.4*p.y+uTime*2.1+sin(p.x*1.81-uTime*.83));
     float b=sin(13.1*p.y+cos(p.x*3.37+uTime)+uTime*1.51);
     float c=cos(p.x*3.9-uTime*2.2+p.y*.8+sin(4.2*p.y));
     float w=a*.62+b*.26+.12*c;
     float foam=smoothstep(.72,.94,w)*smoothstep(-.3,.53,c);
     vec3 deep=mix(vec3(.004,.149,.227),vec3(.031,.128,.23),uSnow);
     vec3 col=mix(deep,vec3(.042,.48,.566),.49+.29*w);
     col+=vec3(.45,.28,.105)*pow(max(0.,.42+.48*c+.1*w),6.)*.63;
     float sides=(.5-abs(riverUv.x-.5))*uSize.x;
     col=mix(col,vec3(.77,1.,.96),clamp(foam+(1.-smoothstep(.08,.28,sides))*.64,0.,.95));
     gl_FragColor=vec4(col,1.);
     #include <colorspace_fragment>
    }`
  });
  const mesh=surface(root,wave,x,y,s,w,d,-PI/2);mesh.castShadow=mesh.receiveShadow=false;
 }
 function lumber(p,x,y,z,w,r=.37){
  drum(p,wood,x,y,z,r*2,w,r*2,10,1,PI/2);
  for(const j of [-1,1]){
   drum(p,'#e9b269',x,y,z+j*w*.502,r*1.77,.029,r*1.77,10,1,PI/2);
   drum(p,'#ba763e',x,y,z+j*(w*.502+.02),r*.95,.014,r*.95,10,1,PI/2);
  }
 }
 function arrows(p,x,h,z,dir=1,color=cream){
  for(const j of [-1,1])box(p,color,x+j*.38,h,z,.99,.022,.19,0,-dir*j*.51);
 }
 function stripes(g,w,y,s){
  for(let i=-w*.5+.34;i<w*.5-.1;i+=.64)box(g,cream,i,y,s,.2,.46,.035,0,0,-.52);
 }
 function truss(g,x,y,s,len){
  for(const v of [-1,1])box(g,wood,x,y+.67*v,s,.22,.17,len);
  const n=Math.max(1,Math.round(len/1.7));
  for(let i=0;i<n;i++){
   const a=s-len*.5+len*i/n;
   tube(g,i%2?ink:shade,x,y+(i%2?-.67:.67),a,x,y+(i%2?.67:-.67),a+len/n,.163);
  }
 }
 function beam(o){
  const g=o.mesh,w=o.w,z=-o.d*.5;
  // Open beneath the deck, matching 1.3 m clearance on the low path.
  box(g,ink,0,1.59,0,w,.58,o.d);
  box(g,north?'#bf541f':'#cc4134',0,1.59,z-.01,w,.48,.055);
  stripes(g,w,1.59,z-.05);
  if(north){
   for(let j=-1;j<=1;j++)for(let k=-2;k<=2;k++){
    lumber(g,k*(w-.9)/5+j*.16,2.31+(j+1)*.7,0,o.d+.21,.39);
   }
   for(let j of [-.46,-.24,.24,.46]){
    box(g,'#325461',w*j,3.01,0,.19,2.85,o.d+.49);
    box(g,'#afbfc3',w*j,3.98,z-.27,.278,.3,.069);
   }
  }else{
   box(g,'#a64331',0,3.04,0,w,2.34,o.d);
   for(let i=0;i<3;i++)for(let j=-5;j<=5;j++){
    box(g,pick(['#eb8441','#e59150','#cb6739']),(j+(i%2?.15:-.08))*w/11,2.33+.734*i,z-.047,w/11-.055,.682,.106);
   }
   for(let j=-4;j<=4;j++){
    const x=j*(w-1)/10;
    box(g,j%2?'#117e79':'#ffe3a4',x,3.98,z-.16,.69,.62,.13);
    box(g,'#f75c45',x,3.98,z-.235,.342,.345,.075,0,0,PI/4);
   }
  }
  box(g,cap,0,4.42,0,w+.19,.36,o.d+.63);
  for(const j of [-1,1]){
   box(g,ink,j*(w/2-.03),2.15,0,.15,4.28,o.d);
   box(g,'!#fff7b2',j*w*.32,1.31,0,1.5,.021,.12);
   box(g,ink,j*3.41,2.76,z-.39,.86,1.64,.17);
   for(let k=-1;k<=1;k++)for(const side of [-1,1]){
    box(g,'!#73ffea',j*3.41+side*.156,2.78+k*.42,z-.49,.396,.119,.046,0,0,side*.69);
   }
  }
  box(g,ink,0,2.78,z-.38,5.81,1.66,.19);
  decal(g,'SLIDE',green,cream,0,2.78,z-.49,5.46,1.36);
  // A second read on the reverse side for players retracing a section.
  decal(g,'SLIDE',green,cream,0,2.78,-z+.32,5.46,1.36,PI);
  bake(g);
  const paint=row(o.s-4.2,6);
  for(let j=-1;j<=1;j++)for(let k=0;k<3;k++)arrows(paint,o.x+j*(w*.31),.076,-k*1.5,1,'!#8bffdf');
  bake(paint,false);
 }
 function pier(o){
  const g=o.mesh,labels=routeNames(north);
  box(g,wood,0,2.06,0,o.w,4.12,o.d);
  const side=o.w*.5;
  for(let j of [-1,1]){
   for(let k=0;k<11;k++){
    const z=k*8-40,x=j*(side+.045);
    if(north){
     box(g,'#314555',x,2.17,z,.1,3.11,7.7);
     for(let i=0;i<4;i++)lumber(g,x+j*.08,1+i*.691,z,6.54,.307);
     box(g,edge,x+j*.11,2,z+3.76,.15,4,.41);
    }else{
     box(g,'#542b39',x,1.77,z,.16,3.41,6.43);
     for(let i=0;i<11;i++){
      const angle=(i-5)*.26;
      box(g,i%2?'#fcac5e':'#f9c275',x+j*.124,.57+2.62*cos(angle),z+2.62*sin(angle),.34,.51,.654,angle);
     }
     box(g,edge,x+j*.14,1.84,z+3.5,.46,3.64,.94);
    }
   }
  }
  box(g,cap,0,4.14,0,o.w+.21,.232,o.d+.3);
  for(const j of [-1,1]){
   const z=-o.d*.5;
   box(g,ink,j*2.49,2.14,z-.12,4.97,3.26,.292);
   decal(g,(j<0?'← ':'')+labels[j<0?4:5].toUpperCase()+(j>0?' →':''),j<0?green:'#aa4024',cream,j*2.49,2.66,z-.28,4.69,1.32);
   decal(g,j<0?'2 LOW BRIDGES':north?'DEEP SNOW':'SLOW WATER',ink,gold,j*2.49,1.39,z-.287,4.63,.92);
  }
  bake(g);
 }
 function paths(){
  const g=row(464,52);
  for(let i=0;i<88;i++){
   const z=i-43.5;
   box(g,north?pick(['#975237','#b76e37','#ad6550']):pick(['#c17e5c','#ce7454','#c88554']),-10.83,-.027,z,11.41,.12,.98);
   if(!(i%3))for(const k of [-1,1])box(g,ink,-10.8+k*4.94,.04,z,.106,.01,.106);
  }
  const r=row(464,52);
  if(north){
   box(r,'#c6eaf5',10.86,-.025,0,11.53,.118,82);
   for(let i=0;i<255;i++){
    const z=rand(-40,40);
    if(plankSpans.some(([a,b])=>z+464>a-1&&z+464<b+1))continue;
    const x=rand(5.63,16);
    geo(r,unit.stone,i%3?'#d9f1ff':'#b7daee',x,.016,z,rand(.85,2.99),rand(.148,.56),rand(1.06,3.64));
   }
   for(let i=0;i<19;i++){
    const z=i*4-37;for(const j of [-1,1])box(r,'#8eb4c9',10.74+j*.78,.042,z,.12,.007,2.5);
   }
  }else water(r,10.84,0,.038,11.5,82);
  for(const [a,b] of plankSpans){
   for(let i=0;i<b-a;i++){
    box(g,north?'#8b5031':'#e3a055',10.8,.013,a+i+.5-464,11.42,.097,.954);
    for(const j of [-1,1])box(g,ink,10.8+j*5.35,.066,a+i+.5-464,.099,.021,.13);
   }
  }
  for(let j=0;j<7;j++)for(const k of [-1,1]){
   const z=j*13-39,x=k*16.64;
   box(g,wood,x,1.18,z,.22,2.36,.26);
   box(g,'!#ffdb62',x,2.09,z,.241,.22,.28);
   box(g,edge,x,.89,z+4,.156,.23,9.32);
  }
  bake(r,false);bake(g,false);
 }
 function river(){
  const d=gapEnd-gapStart;
  water(crossing,0,0,-1.43,88,10);
  for(const sign of [-1,1]){
   const z=sign*(d*.5+.32);
   box(crossing,ink,0,-1.29,z,19.1,2.57,.64);
   box(crossing,north?'#c1e1f0':'#e58242',0,-.25,z,19,.49,.66);
   for(let i=-8;i<=8;i++){
    box(crossing,wood,i,-1.05,z-sign*.24,.32,2.14,.28);
    box(crossing,'#ffd372',i,-.35,z-sign*.34,.23,.26,.16);
   }
   for(let j=0;j<50;j++)geo(crossing,unit.stone,north?'#ccf6ff':'!#95f7ea',rand(-25,25),-1.41,sign*rand(.75,1.56),rand(.5,2.55),rand(.06,.31),rand(.11,.89));
  }
  for(let k=-1;k<=1;k+=2){
   for(let i=0;i<8;i++){
    const z=k*(d*.5+1.5+i*1.57);
    for(let j of [-1,1]){
     const x=j*8.97;
     box(crossing,ink,x,.58,z,.21,1.2,.26);
     box(crossing,i%2?cream:red,x,1.02,z,.256,.32,1.59);
     box(crossing,glow,x,1.31,z,.1,.21,.12);
    }
   }
  }
  for(let i=-6;i<=6;i++){
   const x=i*1.35;
   for(const z of [-.23,d+.23])box(markers,i%2?cream:red,x,.039,z,1.345,.04,.426);
  }
  box(markers,'#ffb209',0,.029,-2.725,17.23,.044,4.61);
  for(let j=-2;j<=2;j++)for(let k=0;k<2;k++)arrows(markers,j*3.2,.066,-1.43-k*1.76,1,ink);
  for(const j of [-1,1]){
   for(let k=0;k<4;k++)arrows(markers,j*(1.62+k*2.1),.054,5.35,1,'!#baffcb');
   const x=j*7.37;
   box(markers,ink,x,1.73,4.98,.19,3.46,.2);
   box(markers,ink,x,3.13,4.98,3.82,1.62,.242);
   decal(markers,'JUMP','#b62928',cream,x,3.13,4.85,3.58,1.4);
   for(let k=-1;k<=1;k++)box(markers,'!#ffcf51',x+k*.68,4.16,4.98,.24,.24,.2);
   const board=grp(markers,j*6.88,3.16,-10.8);
   box(board,ink,0,0,0,3.41,1.48,.17);
   decal(board,'GAP','#aa2825',cream,0,0,-.103,3.2,1.28);
   box(board,ink,j*1.86,-1.26,0,.206,4,.206);
  }
  for(let j=0;j<8;j++)box(training,j%2?'#a2765b':'#9e6849',0,-.092,-d*.5+(j+.5)*d/8,18,.22,d/8-.015);
  bake(crossing,false);bake(markers,false);bake(training);
 }
 function mill(p,j,x){
  const hub=grp(p,x-j*4.83,4.27,0);
  const wheel=grp(hub);
  for(let k=0;k<16;k++){
   const a=k*PI/8;
   const blade=grp(wheel,0,3.31*cos(a),-3.31*sin(a));
   blade.rotation.x=a;
   box(blade,wood,0,0,0,2.31,.127,1.36);
   for(const v of [-1,1])box(blade,edge,v*1.06,-.074,0,.14,.41,1.35);
   if(k%2===0)tube(wheel,wood,0,0,0,0,3.32*cos(a),-3.32*sin(a),.21);
  }
  drum(wheel,'#354755',0,0,0,1.05,3,1.05,14,1,0,0,PI/2);
  bake(wheel,false);windmills.push(hub);
 }
 function district(){
  for(const j of [-1,1]){
   for(let z=349;z<632;z+=12){
    const outer=max(widthAt(z-6),widthAt(z),widthAt(z+6));
    const p=row(z,18);
    const x=j*(outer+10.4);
    for(let k=0;k<5;k++){
     const h=rand(3.5,11);
     const color=pick(rocks),v=j*(outer+rand(11,18));
     geo(p,unit.stone,color,v,h*.28,rand(-5,5),rand(7,15),h*1.36,rand(6,13),0,rand(-1,1));
     if(north)geo(p,unit.stone,'#bfd9e8',v,h*.76,rand(-2,2),7,h*.44,7);
    }
    if(abs(z-565)<9){bake(p,false);continue}
    if((z-349)%36===0||z===469){
     const h=north?5.24:6.25;
     box(p,wood,x,h*.5,0,8.21,h,10);
     for(let i=0;i<5;i++){
      const side=x-j*4.15,off=(i-2)*1.93;
      box(p,edge,side,2.47,off,.12,4.85,.23);
      box(p,ink,side,3.06,off+.84,.14,2.19,1.49);
      for(const a of [-1,1])box(p,glow,side-j*.09,3.06,off+.84+.294*a,.15,1.84,.495);
     }
     for(const sign of [-1,1]){
      box(p,cap,x+j*sign*2.25,h+.88,0,5.51,.32,11,0,0,-j*sign*.33);
      truss(p,x+j*sign*4.17,h-.19,0,10.35);
     }
     if(north)mill(p,j,x);
     else{
      const tank=grp(p,x,h+2.91,.55);
      drum(tank,'#efbe6b',0,0,0,3.28,3.65,3.28,18);
      drum(tank,green,0,2.14,0,3.66,.81,3.66,18,.41);
      for(let k=-1;k<=1;k++)drum(tank,'#7e3929',0,k*1.51,0,3.36,.176,3.36,18);
     }
    }else{
     for(let k=0;k<5;k++){
      const h=rand(1.3,4.2),v=j*(outer+rand(1.98,7.24)),s=rand(-6,6);
      if(north){
       drum(p,wood,v,1.48,s,.38,3,.38,7,.7);
       for(let i=0;i<3;i++){
        drum(p,i%2?green:'#144458',v,1.45+h*.55+i*h*.49,s,h*(1.14-i*.14),h*1.52,h*(1.14-i*.14),7,.06);
        drum(p,cap,v,1.68+h*.55+i*h*.49,s,h*(1.06-i*.14),h*1.38,h*(1.06-i*.14),7,.06);
       }
      }else{
       drum(p,'#278b5a',v,h/2,s,.56,h,.56,8,.91);
       oval(p,'#289c65',v,h,s,.52,.48,.52);
       for(const side of [-1,1]){
        const l=h*(side===1?.46:.28);
        tube(p,'#258a5e',v,h*.53,s,v,h*.62,s+.61*side,.34);
        drum(p,'#299461',v,h*.62+l*.5,s+.61*side,.34,l,.34);
        oval(p,'#fb4054',v,h*.62+l,s+.61*side,.36,.29,.36);
       }
      }
     }
    }
    bake(p,false);
   }
  }
 }
 function build(){paths();river();district();api.arch(secondStop,north?'RIVER CAMP':'RÍO BRAVO')}
 function update(g,t,quiet,film){
  const near=!film&&abs(g.player.s-gapStart)<84;
  training.visible=near&&(!g.c.gap||!g.c.damage);
  markers.visible=near&&!training.visible;
  crossing.visible=near;
  flow.value=quiet?0:t;
  for(const x of windmills)if(x.parent.visible)x.rotation.x=quiet?0:-t*.45;
 }
 return {build,update,pier,beam};
}
