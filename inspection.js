// The customs gantries are visual only. The two original gate bodies, discs,
// court limit, tape volumes and finish plane stay in the rules module.
import * as T from 'three';
const {PI,cos,sin,min,max,abs}=Math;
const navy='#122441',steel='#445a72',white='#ffefd1',red='#dd2536',yellow='#ffa52c',gold='#ffc339';
const smooth=v=>{const x=min(1,max(0,v));return x*x*(3-2*x)};
export function makePlaza(api,glowAt){
 const offset=api.offset||0;
 const world=api.grp(api.world,0,0,offset);
 const row=(s,r)=>api.row(s+offset,r);
 const glow=(x,y,s,...args)=>glowAt(x,y,s+offset,...args);
 const {cast,north,grp,box,drum,oval,tube,signMat,decal,bake,paintTexture,geo,surface,unit,mat,rounded}=api;
 const doors=[],bulbs=[],scans=[];
 function seal(){
  return signMat('Court seal',null,white,1,true,(c,w,h)=>{
   c.translate(w/2,h/2);c.scale(w/512,h/512);
   const circle=(r,color)=>{c.beginPath();c.arc(0,0,r,0,2*PI);c.fillStyle=color;c.fill()};
   circle(251,navy);circle(237,gold);circle(221,navy);circle(174,white);circle(161,red);
   circle(126,navy);
   for(let i=0;i<24;i++){c.fillStyle=white;c.fillRect(-8,-207,16,17);c.rotate(2*PI/24)}
   c.beginPath();for(let i=0;i<10;i++){let a=i*PI/5,r=i%2?54:114;c.lineTo(r*sin(a),-r*cos(a))}
   c.closePath();c.fillStyle=white;c.fill();
  })
 }
 function status(parent,gate,x,y,z,i,radius=.19){
  const lamp=oval(parent,'!#ff3311',x,y,z,radius,radius*.91,radius*.67);
  bulbs.push({lamp,gate,i})
 }
 function pivot(parent,gate,side){
  const g=grp(parent,side*8.557,1.82,0);
  for(let k=0;k<12;k++){
   box(g,k%2?white:red,-side*(.35+k*.665),0,0,.668,.224,.217)
  }
  box(g,steel,-side*3.96,.141,0,8.003,.041,.237);
  box(g,'!#ffc533',-side*3.97,.023,-.114,7.89,.023,.012);
  for(let k=0;k<5;k++)box(g,navy,-side*(.315+k*1.829),-.126,0,.125,.063,.238);
  bake(g);doors.push({g,side,gate})
 }
 function archway(s,gate,final){
  const p=row(s,14),anchor=s-(final?219:155);
  const arms=grp(world,0,0,s-anchor-.29);
  for(const j of [-1,1]){
   // Lifting booms pivot independently of the sinking full-width barricade.
   pivot(arms,gate,j);
   const x=8.55*j;
   box(p,navy,x,1.229,-anchor-.18,.566,2.451,.913);
   box(p,yellow,x,1.759,-anchor-.232,.59,.481,.94);
   drum(p,steel,x,1.823,-anchor-.714,.419,.16,.419,12,1,PI*.5);
   for(let k=0;k<4;k++)box(p,k%2?white:red,x,.198+.242*k,-anchor-.699,.462,.211,.039);
   status(arms,gate,x,2.616,0,j,.385);
   glow(x,2.66,s-anchor-.49,2.136,'#ff5348',.749,j>0?2:1);
   for(let k=0;k<7;k++)box(p,steel,(8.17+.142*k)*j,4.124,0,.078,1.843,.264);
   for(let k=0;k<5;k++){
    const a=j*(2.065+k*1.34);
    box(p,navy,a,4.911,-.194,1.319,.412,.908);
    box(p,'!#f5edda',a,4.718,-.24,.947,.042,.696)
   }
   for(const a of [4.36,7.284]){
    const x=j*a;
    box(p,navy,x,4.716,-.584,1.274,.629,.412);
    for(const k of [-1,0,1]){
     const bulb=oval(arms,'!#ff3424',x+.341*k,4.702,anchor-.534,.247,.248,.109);
     bulbs.push({lamp:bulb,gate,i:k+j});
    }
   }
   surface(p,seal(),j*5.424,5.871,-.747,1.135,1.135);
  }
  box(p,steel,0,6.859,.256,18.741,.36,3.285);
  box(p,navy,0,6.688,-1.206,18.757,.22,.472);
  box(p,white,0,6.799,-1.459,18.722,.055,.041);
  for(let j=-11;j<=11;j++)box(p,steel,j*.804,6.402,-.947,.106,.154,1.162,.428);
  for(let j of [-1,1])for(let k=0;k<4;k++){
   const x=j*(8.88+k*.85);
   box(p,'#466074',x,3.337,-anchor*.5,.134,6.675,1.26);
   box(p,yellow,x,1.82,-anchor*.5,.169,.646,1.283)
  }
  bake(p);
 }
 function awning(s){
  const p=row(s,19);
  box(p,navy,0,7.419,.011,27.54,.731,12.54);
  box(p,steel,0,7.844,0,28.11,.236,12.847);
  box(p,white,0,7.654,-6.379,27.958,.077,.105);
  box(p,'!#ffe0a1',0,7.112,-6.283,27.518,.083,.084);
  const panel=signMat('Inspection plaza',navy,white,7,false,(c,w,h)=>{
   c.fillStyle='#132f49';c.fillRect(0,0,w,h);c.strokeStyle='#8bacbd';c.lineWidth=6;c.strokeRect(5,5,w-10,h-10);
   c.fillStyle='#ffeed7';c.textBaseline='middle';c.textAlign='center';c.font=(h*.704)+'px Cond';
   c.fillText('U.S.   INSPECTION',w*.5,h*.512,w*.852)
  });
  surface(p,panel,0,6.546,-6.434,7.811,1.088);
  for(let j of [-1,1]){
   box(p,navy,4.733*j,6.548,-6.346,1.475,1.194,.21);
   surface(p,seal(),4.733*j,6.548,-6.478,1.081,1.081);
   for(const k of [-1,1]){
    const x=9.34*j;
    box(p,'#93a3ab',x,3.53,k*5.61,.838,7.06,.791);
    for(let i=0;i<5;i++)box(p,i%2?navy:yellow,x,.312+i*.372,k*5.61,.886,.369,.843);
    tube(p,steel,x,5.44,k*5.61,x-1.676*j,7.012,k*5.61,.209,1.12);
    box(p,'#263550',j*6.996,6.661,k*5.69,2.06,.823,.323);
    for(let a of [-1,1])box(p,'!#51ffab',j*6.996+a*.27,6.661,k*5.69-.181,.671,.131,.036,0,0,.72*a)
   }
  }
  for(let j=-3;j<=3;j++){
   const x=j*2.477;
   box(p,'#566177',x,6.952,0,.146,.19,12.264);
   for(let k of [-1,1])box(p,'!#fff3cf',x,6.803,k*2.82,.263,.148,3.378);
  }
  for(let z of [-4.2,.3,4.8])box(p,steel,0,6.972,z,19.274,.27,.19);
  for(let j of [-1,1]){
   for(let i=0;i<17;i++)box(p,i%2?navy:yellow,j*8.169,.017,-7.452+i*.924,.486,.024,.713,0,j*.59);
   for(let z of [-3.106,3.106])glow(j*4.91,6.697,s+z,3.434,'#fff2be',.44);
  }
  bake(p);
 }
 // Stage lights swing in from the watchtowers, leaving the centre free.
 function stageLight(j){
  const pivot=grp(world,j*8.906,9.591,214.34);
  const head=grp(pivot);drum(head,navy,0,0,0,.924,1.214,.924,16);
  drum(head,'!#fff0ba',0,-.674,0,.794,.146,.794,18);bake(head);
  const g=new T.CylinderGeometry(.332,1.939,12.058,20,1,true);
  const m=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{strength:{value:0}},
   vertexShader:`varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform float strength;varying float h;
    void main(){
     gl_FragColor=vec4(1.,.873,.591,strength*(.29+.71*h*h)*smoothstep(.0,.35,h));
     #include <colorspace_fragment>
    }`
  });
  const beam=new T.Mesh(g,m);beam.position.y=-6.679;pivot.add(beam);
  const base=row(214);
  drum(base,navy,j*8.906,4.743,.34,.296,9.481);
  box(base,navy,j*8.918,8.503,.34,1.48,.212,1.62);
  bake(base);scans.push({pivot,j,m})
 }
 const haloMat=new T.MeshBasicMaterial({transparent:true,opacity:0,map:
  paintTexture(128,128,(g,w,h)=>{
   const fill=g.createRadialGradient(64,64,0,64,64,64);fill.addColorStop(0,'#fff1ca');fill.addColorStop(.58,'#ffd4799a');fill.addColorStop(1,'#ff914000');
   g.fillStyle=fill;g.fillRect(0,0,w,h)
  }),blending:T.AdditiveBlending,depthWrite:false});
 const pool=surface(world,haloMat,0,.058,214,6.6,4.88,-PI/2);
 let confetti;
 const paper=new T.Object3D(),foil=new T.Color();
 function build(){
  archway(158,0,false);archway(222,1,true);
  awning(175.78);stageLight(-1);stageLight(1);
  // Fairway after the gate, with an actual striped finish at the finish line.
  const p=row(226,32);
  for(let j of [-1,1]){
   for(let i=0;i<13;i++){
    const x=j*(7.56+.03*i);
    const z=4.8+i*1.42;
    box(p,i%2?red:white,x,.428,z,.37,.855,1.442);
    if(i%3===1)tube(p,navy,x,.678,z,x,3.38,z,.067);
   }
   for(let k=0;k<3;k++){
    const x=j*11.69,z=-.62-k*7.24;
    box(p,'#37506a',x,1.77,z,3.76,3.53,5.85);
    box(p,'#d5c3a6',x,1.236,z,3.85,.182,5.94);
    box(p,'#182f43',x,3.48,z,4.36,.194,6.45);
    box(p,'#a4aca9',x,3.603,z,4.206,.063,6.298);
    box(p,'!#ff9a34',x,3.25,z,3.849,.082,5.938);
    // Vertical blinds, filing cabinets and split panes catch the tower lights.
    for(let i=-2;i<=2;i++){
     const q=z+i*1.085,X=x-j*1.895;
     box(p,navy,X,2.245,q,.142,1.501,1.053);
     box(p,(i+k)%2?'!#f1b06a':'!#ffe6af',X-j*.079,2.249,q,.041,1.239,.929);
     box(p,steel,X-j*.139,2.48,q,.077,.046,1.022);
     for(let a=0;a<3;a++)box(p,'#805334',X-j*.126,2.858-a*.082,q,.059,.038,1.01);
     if(!(i%2))box(p,steel,X-j*.159,1.752,q,.15,.301,.712);
     if(i===-1)box(p,navy,X-j*.154,1.917,q,.119,.618,.531)
    }
    for(let i=-1;i<=1;i++){
     const u=x+i*1.11;
     box(p,navy,u,2.245,z-2.959,1.075,1.511,.134);
     box(p,'!#ffc580',u,2.247,z-3.036,.944,1.238,.034);
     box(p,steel,u,2.483,z-3.062,.988,.063,.049)
    }
    box(p,'#496583',x,3.94,z,1.92,.647,1.63);
    for(let a=0;a<5;a++)box(p,navy,x-.68+a*.34,3.965,z-.829,.136,.422,.046)
   }
   for(let i=-1;i<6;i++){
    const x=j*8.284;
    box(p,'!#47ffe1',x,.065,i*3.64,.171,.031,.807);
   }
  }
  for(let i=-15;i<15;i++)for(let k=0;k<3;k++)box(p,(i+k)%2?white:navy,(i+.5)*.56,.038,(k-1)*.56,.563,.037,.563);
  bake(p,false);
  confetti=new T.InstancedMesh(new T.BoxGeometry(.21,.012,.287),new T.MeshLambertMaterial({side:T.DoubleSide}),108);
  confetti.name='Paperwork';confetti.frustumCulled=false;confetti.visible=false;world.add(confetti);
  for(let i=0;i<108;i++)confetti.setColorAt(i,foil.set([white,'#eeeafa',white,'#f34a49',white,'#ffcd47'][i%6]))
 }
 function update(t,p,boss,fast,reduced,gates){
  for(const {g,gate,side} of doors){
   const door=gates[gate];
   g.visible=abs(door.s-p.s)<66;
   if(g.visible)g.rotation.z=-side*1.496*smooth(-door.mesh.position.y*.252)
  }
  for(const {lamp,gate,i} of bulbs){
   lamp.material=gates[gate].open?mat('!#4dffd0'):mat(!reduced&&cos(t*10+PI*i)<-.23?'!#841632':'!#ff423e')
  }
  const elapsed=boss.arrival===undefined?-1:t-boss.arrival;
  const active=p.s>151+offset&&!boss.down,show=elapsed>=0&&elapsed<1.51&&active;
  for(const {pivot,j,m} of scans){
   pivot.visible=active;
   if(!active)continue;
   const sweep=reduced?0:show?.264*(1-smooth(elapsed)):.078*sin(t*1.67);
   pivot.rotation.z=-j*(.741+sweep)+.037*boss.x;
   pivot.rotation.x=.061*j;
   m.uniforms.strength.value=reduced?.027:show?.22:.062
  }
  pool.visible=active;
  if(active){pool.position.x=boss.x;haloMat.opacity=show?.572:.21}
  const win=gates[1].open;
  const age=win?t-boss.outAt:elapsed-.528;
  confetti.visible=!reduced&&age>0&&age<2.7&&p.s>170+offset;
  if(confetti.visible){
   confetti.count=fast?44:108;
   for(let i=0;i<confetti.count;i++){
    const time=age-.31*(i%13)/13;
    const x=(win?0:boss.x)+sin(i*17.7)*(1.4+time*5.2);
    paper.position.set(x,time<0?-2:1.76+time*(3.13+4.4*sin(i*9.5))-time*time*4.12,-214+cos(i*3.37)*time*6.4);
    paper.rotation.set(7*time+i,2*time+i*.74,time*4+i*3.32);
    paper.updateMatrix();confetti.setMatrixAt(i,paper.matrix)
   }
   confetti.instanceMatrix.needsUpdate=true
  }
 }
 // Still airborne at the celebratory finish photograph. No timer or simulation work.
 function photograph(x,fast,t=0){
  confetti.visible=true;confetti.count=fast?48:108;
  for(let i=0;i<confetti.count;i++){
   paper.position.set(x+sin(i*17.41)*(1.1+i%11*.4),(4.9+(i*173%111)*.037-t*(.93+.21*(i%4)))%4.93,-229.3-(i*7%13)*.51);
   paper.rotation.set(t+i*.54,t*2+i*.78,i*1.81+t);
   paper.scale.setScalar(.29+i%7*.057);paper.updateMatrix();confetti.setMatrixAt(i,paper.matrix)
  }
  paper.scale.setScalar(1);confetti.instanceMatrix.needsUpdate=true
 }
 return {build,update,photograph}
}
