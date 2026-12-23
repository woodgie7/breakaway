// The last 71 metres use the HD inspection plaza with its original proportions.
import {gateAt,finalGate,finish,firstStop,groundAt,routeNames,roofTop,roofCentre,roofPitch} from './course.js';
const {PI,sin,cos,abs,min,max,atan2,hypot}=Math;
const navy='#112337',white='#fff3dc',red='#e82026',gold='#ffb527';
const sat=a=>max(0,min(1,a));
const smooth=a=>sat(a)**2*(3-2*sat(a));
export function makeJourney(api){
 const {T,world,north,grp,box,drum,oval,tube,signMat,decal,bake,surface,unit,geo,rounded,block}=api;
 const offset=finish-226;
 const row=(s,r)=>api.row(s+offset,r);
 const arch=(s,name,end)=>api.arch(s+offset,name,end);
 const gates=[],targets=[];
 const names=routeNames(north);
function gate(s,kind){
 let o=block(0,s,18.8,.652,4.96,'gate'),p=o.mesh;
 for(let j=0;j<4;j++)box(p,j%2?white:red,0,.666+j*.248,0,18.6,.251,.271);
 for(let j of [-1,1]){
  box(p,navy,8.42*j,.94,0,.583,1.895,.56);
  drum(p,'!#ff3424',8.42*j,1.994,0,.354,.203)
 }
 o.plate=box(p,navy,0,1.191,-.15,4.32,1.221,.214);o.plate.removeFromParent();
 o.sign=decal(p,kind===1?'HIT BOTH TARGETS':'GATE CLOSED','#a12a23',white,0,1.21,-.265,4.147,.964);
 o.stop=o.sign.material;o.pass=signMat(kind===1?'GATE OPEN':'GRANTED!','#057958',white);
 bake(p);p.add(o.plate);o.open=false;o.kind=kind;gates.push(o);
 if(kind===1){
  for(let j of [-1,1]){
   let x=j*5.24,y=2.39,m=grp(world,x,y,s-1.19);
   drum(m,navy,0,-1.25,.13,.181,2.41);
   for(let k=0;k<5;k++)drum(m,[navy,'!#fff9cc','!#f3252e','!#fff9cc','!#ff2836'][k],0,0,-.069*k,1.994-.407*k,.144,1.994-.407*k,28,1,PI/2);
   bake(m);targets.push({x,y,s:s-1.19,mesh:m,done:false,disc:true})
  }
 }
}
function border(){
 let p=row(222,157);
 for(let j of [-1,1]){
  for(let i=0;i<27;i++){
   let x=j*(9.18+i*.595);
   box(p,'#516375',x,2.566,0,.439,5.13,.547);
  }
  for(let k of [1,4.58])box(p,navy,j*16.96,k,0,16.629,.249,.636);
  for(let a of [-1,1])for(let b of [-1,1])box(p,'#293c51',j*10.95+a*1.56,4,2.331*b,.31,8,.315);
  box(p,'#d6c8a8',j*10.95,7.114,0,4.225,1.49,5.218);box(p,'#28485f',j*10.95,8.481,0,4.152,1.337,5.151);
  box(p,navy,j*10.95,9.321,0,4.828,.337,5.855);
  for(let k=-1;k<=1;k++)box(p,white,j*10.95+k*1.783,8.471,-2.564,.137,1.377,.09);
  drum(p,'#d5dfd9',j*9,9.991,0,.123,4.173);
  for(let k=0;k<13;k++)box(p,k%2?white:red,j*7.554,11.95-k*.12,0,2.911,.123,.057);
  box(p,'#153975',j*7.554-.797,11.589,-.064,1.319,.849,.038);
  for(let k=0;k<3;k++)for(let i=0;i<4;i++)box(p,white,j*7.554-.797+.275*(i-1.5),11.852-.254*k,-.095,.098,.103,.022)
 }
 bake(p);
 arch(222,'UNITED STATES',true);gate(finalGate,2);makeCourt()
 for(let j of [-1,1]){
  let g=row(193);
  box(g,navy,j*8.42,3.966,0,.188,7.94,.193);
  box(g,navy,j*7.24,6.062,0,3.712,2.429,.182);
  decal(g,j<0?'EXPRESS LANE':'QUICK LANE','#174368',white,j*7.24,6.52,-.106,3.575,.85);
  decal(g,j<0?'3–5 DAYS':'12–15 DAYS','#96302a',white,j*7.24,5.47,-.106,3.575,.759);bake(g)
 }
}
let tape=[];
function makeCourt(){
 let p=row(208,19);
 for(let z of [191.7,206.85,217.7])box(p,'#ffe497',0,.021,z-208,17.28,.018,.17);
 for(let j of [-1,1]){
  box(p,white,j*8.535,.02,-3.4,.166,.02,26.238);
  if(j===1)for(let k=-7;k<=7;k++){
   box(p,k%2?navy:gold,k*1.084,.023,-.82,.82,.013,.318,0,-.39*j)
  }
  let x=j*8.496;
  for(let s of [-1.162,3.42]){
   box(p,navy,x,.068,s,.631,.124,.647);
   drum(p,'#ef5e18',x,.478,s,.511,.845,.511,12,.178);
   drum(p,white,x,.518,s,.31,.141,.31,12,.816)
  }
 }
 bake(p,false);
 tape=[];
 for(let i=0;i<2;i++){
  let m=grp(world),w=14.17;
  box(m,'#ac091e',0,.641,0,w,.53,.135);
  box(m,'!#ff2c3b',0,.64,-.076,w,.427,.061);
  for(let j=-6;j<=6;j++)if(abs(j)>1)box(m,'!#ffdbad',j,.64,-.116,.351,.411,.026,0,0,-.563);
  decal(m,'RED TAPE','#be0a25','#fff4e8',0,.647,-.14,2.71,.46);
  for(let j of [-1,1]){
   box(m,navy,j*6.992,.569,0,.231,1.076,.27);
   drum(m,'!#ffbc2f',j*6.992,1.176,0,.253,.191);
   box(m,'!#ff4e3d',0,.648+j*.24,-.084,w,.04,.06);
  }
  bake(m);m.visible=false;tape.push({mesh:m,active:false})
 }
}
 function upperRoad(){
  const p=api.row(298,47),wood=north?'#80503b':'#ad5135',trim=north?'#443634':'#f5c17a';
  for(const [a,b] of [[260,277],[277,319],[319,336]]){
   const start=groundAt(-10,a),end=groundAt(-10,b);
   const span=hypot(b-a,end-start);
   const deck=grp(p,-10.87,(start+end)/2,(a+b)/2-298);
   deck.rotation.x=atan2(end-start,b-a);
   box(deck,wood,0,-.29,0,11.54,.54,span+.02);
   const count=Math.ceil(span/(north?.53:1.52)),unit=span/count;
   for(let i=0;i<count;i++){
    const z=unit*(i+.5)-span/2;
    if(north){
     box(deck,['#bc8459','#c49875','#aa7456','#c48e63'][i%4],0,-.063,z,11.48,.119,unit-.025);
     for(const side of [-1,1])box(deck,'#573f38',side*4.58,.002,z,.083,.013,.083);
    }else{
     for(let j=-3;j<=3;j++){
      const color=['#d88658','#e08b62','#b85b43','#ca7050','#e28354'][(i*14+j*7+31)%5];
      box(deck,color,1.64*j,-.062,z,1.617,.118,unit-.028);
     }
    }
   }
   for(const side of [-1,1]){
    const x=side*5.61;
    box(deck,trim,x,.06,0,.22,.175,span);
    box(deck,north?'#e7f4f6':'#fad664',x,.155,0,.28,.07,span);
    if(side===-1){
     box(deck,wood,x,.7,0,.127,.15,span);
     for(let i=0;i<span;i+=2.5)box(deck,wood,x,.42,i-span/2,.167,.84,.2);
    }
   }
   if(a!==277)for(let k=-1;k<=1;k++)for(const side of [-1,1]){
    box(deck,'!#fff4ad',side*.4,.027,k*5,.21,.016,1.23,0,side*.79);
   }
  }
  for(let z=-30;z<=30;z+=5){
   const h=groundAt(-10,298+z)-.37;
   if(north){
    for(let k of [1,-1]){
     box(p,wood,-10.8+k*4.8,h/2,z,.41,h,.45);
     if(h>3)tube(p,wood,-10.8+k*4.8,.2,z,-10.8-k*4.8,h,z,.23);
    }
   }else{
    box(p,z%2?'#cd6547':'#e9ac77',-10.84,h*.5,z,11.44,h,5.01);
   }
  }
  bake(p);
 }
 function forkSign(o){
  const g=o.mesh,trim=north?'#423634':'#8c3f30';
  // Shear just the upper four corners. The walls stay vertical and the
  // visible snow or tiles meet the collision plane across the whole width.
  const shell=unit.box.clone(),v=shell.attributes.position;
  for(let i=0;i<v.count;i++){
   if(v.getY(i)>0)v.setY(i,roofTop(v.getX(i)*o.w)-.12);
   else v.setY(i,0);
  }
  shell.computeVertexNormals();
  geo(g,shell,north?'#92513d':'#fac887',0,0,0,o.w,1,o.d);
  for(let z=-36;z<=36;z+=6){
   for(const side of [-1,1]){
    const x=side*5.13,h=roofTop(x)-.2;
    box(g,north?'#693f32':'#b35435',x,h*.5,z,.11,h,5.95);
    box(g,'#1a3a4d',x+side*.073,1.06,z,.065,1.18,3.64);
    for(let k=-1;k<=1;k++)box(g,trim,x+side*.119,1.06,z+k*1.83,.07,1.32,.1);
    box(g,'#ffbd59',x+side*.123,1.78,z,.08,.14,4.06);
   }
  }
  const roof=grp(g,0,roofCentre,0),span=o.w*hypot(1,roofPitch);
  roof.rotation.z=-Math.atan(roofPitch);
  box(roof,trim,0,-.2,0,span+.32,.19,o.d+.24);
  box(roof,north?'#d8effc':'#d67349',0,-.076,0,span+.42,.152,o.d+.3);
  for(let j=-39;j<=39;j+=north?3:1.5)
   box(roof,north?'#accfdf':'#a34d37',0,.003,j,span+.4,.028,north?.072:.11);
  for(const side of [-1,1]){
   box(roof,north?'#ffffff':'#ffb868',side*span*.5,.012,0,.22,.071,o.d+.32);
   // Repeated downhill chevrons, visible from the approach on either end.
   for(let j=-35;j<=35;j+=10)for(let k of [-1,1]){
    const x=k*2.15;
    box(roof,north?'#086582':'#71302a',x,.025,j+side*.55,.56,.029,1.71,0,side*.74);
    box(roof,'!#ffd458',x,.045,j+side*.5,.27,.022,1.47,0,side*.74);
   }
  }
  for(let j of [-1,1]){
   const name=names[j<0?2:3].toUpperCase();
   box(g,navy,j*2.44,1.32,-40.22,4.8,2.15,.198);
   decal(g,j<0?'← '+name:name+' →',j<0?'#056459':'#964023',white,j*2.44,1.7,-40.34,4.67,1.22);
   decal(g,j<0?'HIGH • VAULT':north?'LOW • WEAVE':'LOW • SLIDE',navy,white,j*2.44,.72,-40.34,4.5,.72);
  }
  bake(g);
 }
 const pools=[];
 function spill(i,o,fade=1){
  if(!pools[i]){
   const layer=grp(world);
   for(let j=0;j<3;j++){
    const m=new T.MeshBasicMaterial({color:[0x882111,0xe56c11,0xffb52f][j],transparent:true,opacity:.75,depthWrite:false});
    const d=1-j*.09;
    geo(layer,unit.coin,m,0,.056+j*.004,0,d,d,1,-PI*.5);
   }
   for(let j=0;j<14;j++){
    const ang=j*2.397,r=.31+(j%3)*.071;
    oval(layer,j%2?'!#ffd472':'#c34116',r*cos(ang),.075,r*sin(ang),.05,.044,.03);
   }
   pools.push(layer);
  }
  const layer=pools[i];
  layer.visible=true;layer.position.set(o.x,groundAt(o.x,o.s),-o.s);
  layer.scale.set(o.rx*2*fade,1,o.rs*2*fade);
 }
 function build(){
  api.arch(firstStop,north?'MAPLE RIDGE':'EL MERCADO');
  upperRoad();
  arch(158,'BORDER CONTROL',true);gate(gateAt,1);border();
  const p=api.row(finalGate+4,172);
  box(p,'!#ffcb41',0,.045,4.45,17,.025,.18);
  // A second, high sign is visible above customs from the summit.
  for(const j of [-1,1]){
   box(p,'#1c3452',j*8.85,10.7,0,.78,21.4,.73);
   drum(p,'#c7e0dd',j*8.85,21.66,0,.61,.86);
   oval(p,'!#ff4137',j*8.85,22.36,0,.78,.78,.78);
   for(let k=0;k<3;k++)box(p,navy,j*8.85,10.65+k*1.1,0,1.01,.16,1.01);
  }
  box(p,navy,0,17.53,0,20.12,6.34,.72);
  const board=signMat('USA skyline',navy,white,3.4,false,(g,w,h)=>{
   g.fillStyle=gold;g.fillRect(0,0,w,h*.044);g.fillRect(0,h*.956,w,h*.044);
   g.fillStyle=white;g.textAlign='center';g.textBaseline='middle';
   g.font=h*.88+'px League';g.fillText('USA',w*.5,h*.566,w*.53);
   for(const j of [-1,1]){
    const x=w*(.5+j*.39),r=h*.241;
    g.fillStyle=red;g.beginPath();g.arc(x,h*.5,r*1.31,0,PI*2);g.fill();
    g.strokeStyle=white;g.lineWidth=h*.027;g.stroke();
    g.fillStyle=white;g.beginPath();
    for(let i=0;i<10;i++){
     const a=i*PI/5,d=r*(i%2?.46:1);
     g.lineTo(x+d*sin(a),h*.5-d*cos(a));
    }
    g.fill();
   }
  });
  board.fog=false;
  surface(p,board,0,17.53,-.375,19.86,6.09);
  bake(p);
 }
 function update(g,t,cinema=null){
  for(const [k,gate] of g.gates.entries()){
   const model=gates[k],mesh=model.mesh;
   const loss=k===1&&cinema&&cinema.kind!=='intro'&&cinema.kind!=='win';
   const lift=loss?1-smooth((cinema.t-.11)/.49):cinema?1:gate.open?smooth((t-gate.opened)/.54):0;
   mesh.visible=lift<1&&abs(gate.s-g.player.s)<85;
   mesh.position.y=-4.04*lift;
   model.plate.visible=model.sign.visible=!loss;
   model.sign.material=gate.open&&!loss?model.pass:model.stop;
  }
  for(const [i,o] of g.targets.entries())targets[i].mesh.visible=!o.down&&abs(o.s-g.player.s)<85;
  for(const [i,a] of g.tape.entries()){
   const mesh=tape[i].mesh;
   mesh.visible=!!a.active&&a.s>=g.player.s-.84&&!cinema;
   if(mesh.visible){
    mesh.position.set(a.x,0,-a.s);
    mesh.scale.y=a.delay>0?.12:.99;
   }
  }
  let i=0;
  if(north&&g.drop.state==='landed'&&abs(g.player.s-g.drop.s)<62){
   const d=g.drop;
   spill(i++,{x:d.x,s:d.s,rx:d.w*.5+1.2,rs:5.5},.36+.64*smooth(d.age/.35));
  }
  for(const o of g.pools)spill(i++,o,sat((o.until-g.t)*3.6));
  for(;i<pools.length;i++)pools[i].visible=false;
 }
 return {build,forkSign,update};
}
