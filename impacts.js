import {groundAt} from './course.js';
// Small, fixed-capacity particle buffers shared by every impact on the course.
// Simulation keeps V2.1's six random draws per fragment even on reduced settings.
import * as T from 'three';
const {PI,abs,sin,cos,min,max}=Math;
const TAU=2*PI;
const planeVertex=`
 varying vec2 st;
 void main(){
  st=uv*2.-1.;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
const waveFragment=`
 varying vec2 st;
 uniform float age,remaining,winter,quiet;
 void main(){
  float r=length(st),a=atan(st.y,st.x+.0001);
  float ca=cos(a*7.+2.3);
  float noise=.39*ca+.22*sin(a*17.+1.7)+.24*cos(a*23.-1.1)+.15*sin(a*41.);
  float d=r*(1.+.017*noise);
  vec3 color;
  float alpha;
  if(winter>.5){
   // Lobed maple puddle with a rounded, backlit meniscus and travelling ripples.
   float edge=.956+.079*noise+.018*sin(a*8.+age*4.);
   float inside=edge-d;
   float foot=smoothstep(-.012,.02,inside);
   float ripple=.5+.5*cos(32.*d-age*11.+noise*1.6);
   float spec=pow(ripple,9.)*smoothstep(.13,.5,d)*(.45+.55*cos(a*3.+age*.42));
   float gloss=smoothstep(.73,.966,.5+.5*sin(a*4.+.84));
   float rim=1.-smoothstep(.004,.026,abs(inside-.018));
   float lip=1.-smoothstep(.016,.055,abs(inside-.05));
   float flecks=pow(max(0.,sin(a*39.+3.1)),9.)*(1.-smoothstep(.006,.026,abs(inside+.037)));
   color=mix(vec3(.366,.078,.009),vec3(.99,.316,.008),ripple*.36+lip*.6);
   color+=vec3(1.,.65,.23)*(rim*(.47+.7*gloss)+spec*.77+flecks);
   alpha=foot*(.438+.25*lip+.18*rim+spec*.43)+flecks*.95;
   alpha*=smoothstep(.0,.43,remaining);
  }else{
   // The shock front travels the actual blast radius. The centre clears first.
   float gate=.923-.072*noise;
   float spikes=pow(.5+.5*cos(a*27.+ca*4.),10.);
   float outer=gate+.047*spikes;
   float ring=1.-smoothstep(.003,.031,abs(d-outer));
   float ring2=1.-smoothstep(.004,.046,abs(d-.73+.11*noise));
   float fire=max(0.,1.-2.1*abs(d-.55+noise*.17));
   float rays=(.23+.77*spikes)*smoothstep(.12,.52,d)*(1.-smoothstep(outer-.19,outer,d));
   float c=1.-smoothstep(.015,.31,age);
   color=mix(vec3(1.,.067,.009),vec3(1.,.91,.36),min(1.,rays+.74*ring+c));
   alpha=(ring*.89+ring2*.46+rays*.67+.28*fire+c*.32)*(1.-smoothstep(.15,.65,age));
  }
  gl_FragColor=vec4(color,min(.94,alpha)*quiet);
  #include <colorspace_fragment>
 }`;
function shieldBubble(fx){
 const m=new T.ShaderMaterial({
  uniforms:{time:{value:0},fuse:{value:1}},
  transparent:true,depthWrite:false,
  vertexShader:`
   varying vec3 n,v;varying vec2 st;
   void main(){
    n=normalize(normalMatrix*normal);st=uv;
    vec4 p=modelViewMatrix*vec4(position,1.);
    v=-p.xyz;gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec3 n,v;varying vec2 st;
   uniform float time,fuse;
   void main(){
    float edge=1.-max(0.,dot(normalize(n),normalize(v)));
    vec2 p=(st-vec2(0.,.5))*vec2(27.,13.5);
    vec2 k=vec2(1.,1.73205);
    vec2 a=mod(p,k)-k*.5;
    vec2 b=mod(p-.5*k,k)-k*.5;
    vec2 q=abs(dot(a,a)<dot(b,b)?a:b);
    float cell=max(q.x,dot(q,vec2(.5,.866)));
    float line=smoothstep(.451,.498,cell);
    float scan=pow(.5+.5*sin(st.y*22.-time*5.),20.);
    float rim=smoothstep(.28,.91,edge);
    float band=1.-smoothstep(.003,.017,abs(st.y-.214-.56*fuse));
    vec3 col=mix(vec3(.015,.322,.996),vec3(.26,1.,.99),line*.5+scan*.35+rim*.84);
    col+=band*vec3(.4,.55,.43);
    gl_FragColor=vec4(col,min(.91,.092+rim*.74+line*.37+scan*.13+band*.57));
    #include <colorspace_fragment>
   }`
 });
 const sphere=new T.Mesh(new T.SphereGeometry(1,44,28),m);
 sphere.scale.set(1.64,1.73,1.64);sphere.visible=false;fx.add(sphere);
 return (boss,t,quiet)=>{
  sphere.visible=boss.shield>0;
  if(!sphere.visible)return;
  sphere.position.set(boss.x,1.411,-boss.s);
  m.uniforms.time.value=quiet?0:t;
  m.uniforms.fuse.value=boss.shield/(boss.barrierTime||3.13);
 }
}
export function makeImpacts(fx,north,rr,pick){
 const cap=320,slots=Array.from({length:cap},()=>({tint:new T.Color()}));
 const pose=new T.Object3D();
 const shield=shieldBubble(fx);
 const bits=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),cap);
 const drops=new T.InstancedMesh(new T.IcosahedronGeometry(.58,1),new T.MeshPhongMaterial({
  specular:0xffde8d,emissive:0x501500,shininess:14
 }),cap);
 for(const batch of [bits,drops]){
  batch.frustumCulled=false;batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.setColorAt(0,slots[0].tint);batch.instanceColor.setUsage(T.DynamicDrawUsage);
  batch.count=0;batch.visible=false;fx.add(batch)
 }
 const disc=new T.PlaneGeometry(2,2);
 // Use the same gravity as move(). The projected landing follows lateral steering.
 const landing=new T.Mesh(new T.RingGeometry(.495,.557,36),new T.MeshBasicMaterial({color:0xf9fff1,transparent:true,depthWrite:false}));
 landing.rotation.x=-PI*.5;landing.visible=false;fx.add(landing);
 function aimFeet(p,solids){
  const altitude=p.y-(p.base||0);
  landing.visible=altitude>.19&&abs(p.vy)>.001;
  if(!landing.visible)return;
  const gravity=p.gravity||22.19;
  const time=(p.vy+Math.sqrt(p.vy*p.vy+2*gravity*altitude))/gravity;
  const x=min(p.edge||8.5,max(-(p.edge||8.5),p.x+time*p.vx)),s=p.s+time*p.vs;
  let h=groundAt(x,s);
  for(const o of solids){
   if(o.removed||abs(o.s-s)>o.d*.5+.13||abs(o.x-x)>o.w*.5+.13||o.type==='truck'||o.bottom)continue;
   if(o.h-h>2.04){landing.visible=false;return}
   h=max(h,o.h)
  }
  landing.position.set(x,.084+h,-s);landing.material.opacity=min(.64,altitude*.92)
 }
 const waves=[];
 let count=0;
 function spill(b,r){
  let wave=waves.find(w=>!w.mesh.visible);
  if(!wave){
   const uniforms={age:{value:0},remaining:{value:0},winter:{value:+north},quiet:{value:1}};
   const mesh=new T.Mesh(disc,new T.ShaderMaterial({vertexShader:planeVertex,fragmentShader:waveFragment,uniforms,transparent:true,depthWrite:false}));
   mesh.rotation.x=-PI*.5;mesh.renderOrder=-2;fx.add(mesh);
   wave={mesh,uniforms};waves.push(wave)
  }
  const {mesh}=wave;
  wave.age=0;wave.radius=r;wave.total=north?3.6:.68;
  mesh.position.set(b.x,groundAt(b.x,b.s)+.073,-b.s);mesh.visible=true;
 }
 function spray(x,y,s,palette,n=10,size=1,style='chip'){
  for(let i=0;i<n;i++){
   const e=slots[count<cap?count++:i%cap];
   e.x=x;e.y=y;e.s=s;
   e.vx=rr(-3.8,3.8)*size;e.vy=rr(1.1,5.1)*size;e.vs=rr(-3.6,3.6)*size;
   e.tint.set(pick(palette));e.life=rr(.23,.68);e.r=rr(.024,.097)*size;
   e.drop=style==='syrup';e.wood=style==='timber';
   e.blast=style==='blast';e.spin=i*.801;e.age=0;e.landed=false;
   if(e.blast||e.drop){
    e.vx*=1.42;e.vs*=1.42;e.vy*=e.drop?.75:.81;
    e.life*=1.27;
   }
  }
 }
 function update(dt){
  for(let i=count-1;i>=0;--i){
   const e=slots[i];
   e.x+=e.vx*dt;e.s+=e.vs*dt;e.y+=e.vy*dt;e.vy-=(e.blast||e.drop?22:13)*dt;
   const floor=groundAt(e.x,e.s);
   if((e.drop||e.wood||e.blast)&&e.y<floor+.086&&!e.landed){
    e.landed=true;e.y=floor+.086;e.vx*=.35;e.vs*=.35;e.vy=e.drop?.05:abs(e.vy)*.36
   }
   e.age+=dt;e.life-=dt;
   if(e.life<=0||e.y<floor+.004){
    slots[i]=slots[--count];slots[count]=e
   }
  }
  for(const w of waves)if(w.mesh.visible){
   w.age+=dt;if(w.age>=w.total)w.mesh.visible=false
  }
 }
 function draw(t,boss,quiet,fast,p,solids){
  aimFeet(p,solids);
  shield(boss,t,quiet);
  bits.count=drops.count=0;
  for(let i=0;i<count;i+=quiet?3:fast?2:1){
   const e=slots[i],m=e.drop?drops:bits;
   const r=e.r*min(1,e.life*6),a=e.age;
   pose.position.set(e.x,e.y,-e.s);
   if(e.drop){
    pose.rotation.set(-.11*e.vs,0,-.11*e.vx);
    pose.scale.set(r,r*(e.landed?.48:1.17+abs(e.vy)*.11),r)
   }else{
    pose.rotation.set(e.spin+a*(8+e.vs),e.vx*a+e.spin*3.6,a*15-e.vs);
    pose.scale.set(r*(e.wood?2.68:e.blast?1.8:1.48),r*(e.wood?.64:1),r*.49)
   }
   pose.updateMatrix();m.setMatrixAt(m.count,pose.matrix);m.setColorAt(m.count++,e.tint)
  }
  for(const m of [bits,drops]){
   m.visible=m.count>0;
   if(m.visible){m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true}
  }
  for(const {mesh,uniforms,age,radius,total} of waves)if(mesh.visible){
   const r=radius*(1-(1-min(1,age*(north?2.14:3.06)))**3);
   mesh.scale.set(max(.01,r),max(.01,r),1);
   uniforms.age.value=age;uniforms.remaining.value=total-age;uniforms.quiet.value=quiet?.65:1
  }
 }
 function reset(){
  count=0;
  for(const wave of waves)wave.mesh.visible=false;
  bits.visible=drops.visible=false
 }
 // Allocate the first impact before the shader preparation pass.
 spill({x:0,s:0},0);reset();
 return {reset,update,draw,spill,spray}
}
