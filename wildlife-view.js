// The exported Blender characters have independent joint pivots, not flipbooks.
const {sin,cos,abs,max,min,PI}=Math;
export function makeAnimals(api){
 const {T,cast,north,world,grp,shade,box,bake}=api;
 const troupe=grp(world),actors={},trail=grp(world);
 for(const key of north?['Moose','Bear']:['Scorpion','Chupacabra']){
  const root=cast.animals.getObjectByName(key).clone(true);
  root.position.set(0,0,0);troupe.add(root);
  const part={};
  root.traverse(n=>{
   if(n.isMesh){part[n.name.slice(key.length+1)]=n;n.userData.rest=n.position.clone()}
  });
  const blob=shade(troupe,0,0,key==='Scorpion'?5.25:3.87,4.94);
  actors[key]={root,part,blob};
 }
 // Both edges of the danger area stay legible under the player and guards.
 const stripe=new T.MeshBasicMaterial({color:'#ff3522',transparent:true,depthWrite:false,opacity:.24});
 box(trail,stripe,0,.046,0,2,.007,1);
 for(const j of [-1,1]){
  box(trail,'!#4c1925',j,.059,0,.128,.013,1);
  for(let k=0;k<20;k++)box(trail,k%2?'!#ff651a':'!#fff2aa',j,.071,(k-9.5)*.05,.091,.012,.047);
 }
 bake(trail,false);
 const stamps=grp(world);
 for(let k=0;k<8;k++){
  const z=k*3.3;
  for(const j of [-1,1]){
   box(stamps,'!#ffbd22',j*.391,.077,z,.947,.014,.161,0,j*.491);
   box(stamps,'!#552538',j*.391,.068,z,.99,.014,.258,0,j*.491);
  }
 }
 bake(stamps,false);
 function clear(){
  for(const {root,blob} of Object.values(actors))root.visible=blob.visible=false;
  stamps.visible=trail.visible=false;
 }
 function update(g,dt,quiet){
  clear();
  const a=g.wild.find(x=>x.state==='warn'||x.state==='charge');
  if(!a)return;
  const {root,part:b,blob}=actors[a.kind];
  const charging=a.state==='charge';
  const phase=charging?a.age*(a.kind==='Bear'?14.3:a.kind==='Scorpion'?23.5:17.6):a.time*5.65;
  const p=g.player,fade=min(1,a.time*5.8);
  const near=a.s-p.s;
  const prep=charging?0:sin(PI*a.time/a.prep);
  const k=quiet?.46:1;
  root.visible=blob.visible=true;
  root.position.set(a.x,a.y,-a.s);
  root.rotation.y=Math.atan2(a.vx,-a.vs||1)+(charging?.047*sin(phase):.131*sin(phase))*k;
  const r=min(fade,a.cleared?min(1,(12-abs(a.x))*.37):1);
  root.scale.setScalar(max(.001,r));
  blob.position.set(a.x,.065,-a.s);
  if(!a.cleared&&near>0){
   const start=max(a.trigger-6,p.s-3),length=max(.1,a.s-start);
   trail.visible=true;trail.position.set(a.lane,0,-start-length*.5);
   trail.scale.set(a.radius+.29,1,length);
   stripe.opacity=.226+k*.084*sin(a.time*12);
   stamps.visible=length>23;
   stamps.position.set(a.lane,0,-a.s+23.45+(a.time*8%3.3));
  }
  const spring=charging?1:.19,bulk=b.Body;
  const rest=bulk.userData.rest;
  bulk.position.y=rest.y+k*(abs(sin(phase))*.132*spring-prep*.167);
  bulk.rotation.x=k*(.083*spring*cos(phase)+prep*.167);
  bulk.rotation.z=k*spring*.065*sin(phase);
  b.Head.rotation.set(k*(.125*spring*sin(phase+.6)-prep*.284),-.061*sin(phase)*k,-bulk.rotation.z*.71);
  if(a.kind==='Scorpion'){
   for(const j of [-1,1]){
    const side=j===1?'R':'L';
    const snap=charging?max(0,cos(phase*.54)):.49+.39*sin(phase);
    b['Arm'+side].rotation.y=-j*k*(.065+.201*snap);
    b['Arm'+side].rotation.x=-k*(.271*prep+.102*spring*sin(phase+j));
    b['Pincer'+side].rotation.z=-j*(.09+.89*snap)*k;
    for(let i=0;i<4;i++){
     const beta=phase+i*PI+(j>0?0:PI);
     const leg=b['Leg'+side+i];
     leg.rotation.set(-.083*spring*cos(beta),.284*spring*cos(beta)*j,.23*spring*max(0,sin(beta))*j);
    }
   }
   for(let i=0;i<7;i++){
    const tail=b['Tail'+i];
    tail.rotation.x=k*(.042*cos(phase*.46-i*.63)+.064*(charging?max(0,1-abs(near-2)*.17):.38));
    tail.rotation.z=k*.044*sin(phase*.29+i*.32);
   }
  }else{
   if(b.Tail)b.Tail.rotation.y=.29*sin(phase*.53);
   for(const name of ['FL','FR','HL','HR']){
    const front=name[0]==='F',left=name[1]==='L';
    const beat=phase+(left?.36:0)+(front?0:PI)+(charging?0:left?PI:0);
    const hip=b[name],paw=b[name+'Paw'];
    const planted=cos(beat);
    const sweep=sin(beat)*spring;
    hip.rotation.x=.616*sweep-(front?.24:-.18)*a.y;
    paw.rotation.x=(front?.81:-.62)*max(0,planted)*spring-.225*sweep;
    const y=hip.userData.rest.y;
    hip.position.y=y+k*(.094*spring*abs(sin(phase))-.084*prep)
     -y*(1-cos(hip.rotation.x))*.77*max(0,-planted);
   }
  }
 }
 return {clear,update};
}
