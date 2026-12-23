// Las Palmas landing. Geometry is pooled. Each piece uses fixed initial
// conditions and the same simulation clock as the runner, including slow time.
import * as T from 'three';
import {roll} from './course.js';
const {sin,cos,min,max,abs,PI}=Math,TAU=PI*2;
const clamp=n=>max(0,min(1,n));

function fracture(ctx,w,h){
 const rand=roll(157),r=(a,b)=>a+(b-a)*rand();
 ctx.translate(w/2,h/2);
 const stain=ctx.createRadialGradient(0,0,12,0,0,228);
 stain.addColorStop(0,'#211627bd');stain.addColorStop(.6,'#3025329a');stain.addColorStop(1,'#38243000');
 ctx.save();ctx.scale(2.12,1);ctx.fillStyle=stain;ctx.fillRect(-230,-230,460,460);ctx.restore();
 // Individual cracks run out from each point of contact. Bright top edges
 // on the broken asphalt let the player read them from a low camera.
 for(let j=0;j<27;j++){
  const a=r(0,TAU),dx=cos(a),dy=sin(a);
  let x=r(-246,246),y=r(-28,28);
  const points=[[x,y]];
  for(let i=0;i<8;i++){
   x+=r(15,36)*dx+r(-16,16);y+=r(12,26)*dy+r(-12,12);
   points.push([x,y]);
  }
  for(const [offset,color] of [[3,'#ebb77899'],[0,'#180f21']]){
   ctx.strokeStyle=color;ctx.lineCap='round';
   for(let i=1;i<points.length;i++){
    const [ax,ay]=points[i-1],[bx,by]=points[i];
    ctx.beginPath();ctx.moveTo(ax,ay+offset);ctx.lineTo(bx,by+offset);
    ctx.lineWidth=1.32*(points.length-i);ctx.stroke();
   }
  }
 }
 for(let i=0;i<145;i++){
  const a=r(0,TAU),x=r(-250,250)+r(30,160)*cos(a),y=r(48,163)*sin(a);
  const s=r(2,11);ctx.beginPath();ctx.ellipse(x,y,s*1.65,s,a,0,TAU);
  ctx.fillStyle=['#cf4b16','#ed9934','#ffc74c','#539544','#342134aa'][i%5];ctx.fill();
 }
}
function dustStamp(ctx,w,h){
 const rand=roll(89);
 for(let i=0;i<45;i++){
  const x=w*(.26+rand()*.48),y=h*(.26+rand()*.48),r=w*(.08+.17*rand());
  const m=ctx.createRadialGradient(x,y,0,x,y,r);
  m.addColorStop(0,'#fff3df81');m.addColorStop(.45,'#ffe3bf44');m.addColorStop(1,'#ffd19900');
  ctx.fillStyle=m;ctx.fillRect(x-r,y-r,r*2,r*2);
 }
}
export function createCrash(world,paintTexture,north){
 const root=new T.Group(),pose=new T.Object3D();world.add(root);
 const stain=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
  map:paintTexture(1024,512,fracture),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
 }));
 stain.rotation.x=-PI/2;stain.position.y=.058;root.add(stain);
 const rand=roll(4280240202),r=(a,b)=>a+(b-a)*rand();
 function batch(geometry,total){
  const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),total);
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.count=0;root.add(mesh);return mesh;
 }
 const planks=batch(new T.BoxGeometry(),72),stone=batch(new T.DodecahedronGeometry(.5,0),96),
       food=batch(new T.IcosahedronGeometry(.5,1),160);
 const parts=[];
 for(let j=0;j<320;j++){
  const wood=j%5===0,slab=!wood&&j%3===0;
  const obj=wood?planks:slab?stone:food;
  const colors=wood?['#ac5933','#e6a75d','#8d431e','#f5c583']:
    slab?['#332c38','#5a5359','#746877','#473944']:
    north?['#ffe494','#df5d10','#f99c0a','#ffcf59','#b83912','#e7faff']:
    ['#f43d0c','#ffbc12','#56ad26','#eb531e','#86ce35','#ffde71','#f9e1ac'];
  const size=wood?r(.47,1.34):slab?r(.28,.83):r(.078,.282);
  const side=rand()>.5?1:-1,dir=r(0,TAU),v=r(2,8.6);
  const from=r(-.46,.46);
  parts.push({obj,side,wood,slab,from,size,
    color:new T.Color(colors[Math.floor(rand()*colors.length)]),
    height:wood?r(.5,2.45):slab?.12:r(.35,1.6),
    width:wood?r(.11,.25):slab?size*r(.55,1.13):size*r(.7,1.68),
    thick:wood?r(.05,.11):slab?size*r(.18,.54):size*r(.52,1.2),
    offset:wood?r(-.6,.6):r(-1.16,1.16),
    vx:wood?-side*r(1.9,7.5):cos(dir)*v+from*3,
    vz:wood?r(-5.3,1.85):sin(dir)*v,vy:slab?r(2.2,6.7):r(3,10.7),
    spin:r(-11,11),angle:r(0,TAU),delay:r(0,.078),
    grit:r(.19,.39)});
 }
 const powder=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
  map:paintTexture(128,128,dustStamp),transparent:true,depthWrite:false,opacity:.68
 }),26);
 powder.frustumCulled=false;powder.count=0;root.add(powder);
 const puffs=Array.from({length:26},(_,j)=>({
  x:((j*.618)%1-.5)*1.08,z:r(-1.2,1.2),drift:r(-2.8,2.8),
  v:r(.72,2.48),d:r(2.1,4.5),age:r(-.085,0)
 }));
 const tint=new T.Color();
 const meshes=[planks,stone,food,powder];
 function draw(o,c,cam,simple,reduced,near){
  root.visible=o.state==='landed'&&!o.early&&near;
  if(!root.visible)return;
  const t=o.age;
  root.position.set(o.x,0,-o.s);
  stain.scale.set(o.w*1.64,10,1);
  for(const mesh of meshes)mesh.count=0;
  const n=min(parts.length,Math.round(206*c.wreckage*c.particles*(simple?.66:1)*(reduced?.32:1)));
  for(let i=0;i<n;i++){
   const b=parts[i],mesh=b.obj;
   if(b.wood&&!(o.stacks&(b.side<0?1:2)))continue;
   const age=max(0,t-b.delay),a=reduced?2.4:min(2.45,age);
   if(age===0&&!reduced)continue;
   // Solve first contact analytically. Subsequent hops lose height and
   // horizontal speed. Boards settle flat and produce rolls a little farther.
   const g=22,land=(b.vy+Math.sqrt(b.vy*b.vy+2*g*b.height))/g;
   const air=min(a,land),startY=b.thick*.5;
   let rest=max(0,a-land),dist=air,y=b.height+b.vy*air-g*air*air/2;
   let u=(g*land-b.vy)*b.grit,slip=b.wood?.33:b.slab?.26:.59;
   for(let k=0;k<3&&rest>0;k++){
    const dt=min(rest,2*u/g);
    y=u*dt-g*dt*dt/2;dist+=dt*slip;
    rest-=dt;u*=b.grit;slip*=.52;
   }
   const x0=b.wood?b.side*7.52-o.x:b.from*o.w;
   const x=x0+dist*b.vx,z=b.offset+dist*b.vz+(b.wood?2.7:0);
   // Keep large pieces below the view once they reach the chase camera.
   const nearCam=Math.hypot(x+o.x-cam.position.x,z+o.s+cam.position.z);
   const scale=clamp((nearCam-.68)/.91);
   if(!scale||abs(x+o.x)>10.8||mesh.count>=mesh.instanceMatrix.count)continue;
   pose.position.set(x,startY+max(0,y),-z);
   const tumble=clamp(1-(a-land+.085)*3.75);
   pose.rotation.set(tumble*(b.angle+b.spin*dist),b.angle+dist*b.spin*.83,tumble*b.spin*dist*.64);
   pose.scale.set(b.size*scale,b.thick*scale,b.width*scale);pose.updateMatrix();
   mesh.setMatrixAt(mesh.count,pose.matrix);mesh.setColorAt(mesh.count++,b.color);
  }
  if(t<1.13&&!reduced&&n>0){
   const count=min(puffs.length,Math.ceil(n*.15));
   for(let i=0;i<count;i++){
    const b=puffs[i],a=t+b.age;
    if(a<0||a>1)continue;
    const x=b.x*o.w+b.drift*a,z=b.z*(1+2.45*a);
    if(Math.hypot(x+o.x-cam.position.x,z+o.s+cam.position.z)<2.8)continue;
    pose.position.set(x,.2+b.v*a,-z);pose.quaternion.copy(cam.quaternion);
    const size=b.d*(.27+1.2*Math.sqrt(a))*(1-a**3);
    pose.scale.set(size*1.32,size,1);pose.updateMatrix();
    powder.setMatrixAt(powder.count,pose.matrix);
    powder.setColorAt(powder.count++,tint.setRGB(.86+a*.11,.48+a*.29,.25+a*.28));
   }
   powder.material.opacity=.73*(1-clamp((t-.11)/.82));
  }
  for(const mesh of meshes){
   mesh.visible=mesh.count>0;
   if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
  }
 }
 // Initialise instance colours before Three compiles the material variants.
 for(const mesh of meshes){mesh.setColorAt(0,tint);mesh.instanceColor.setUsage(T.DynamicDrawUsage)}
 return {draw};
}
