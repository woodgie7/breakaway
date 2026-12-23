import * as T from 'three';
import {makeAvenue} from './avenue.js';
import {makePlaza} from './inspection.js';
const {min,max,cos,sin,abs,PI}=Math;
// Rounded edges on the original pickup trucks. Subdivide only the bevel.
export function roundedBox(w,h,d,segments,radius){
 const r=min(w*.499,h*.499,d*.499,radius);
 const n=segments*2+1;
 const g=new T.BoxGeometry(2,2,2,n,n,n);
 const p=g.attributes.position,norm=g.attributes.normal;
 const v=new T.Vector3(),k=new T.Vector3(),delta=new T.Vector3(),half=new T.Vector3(w*.5-r,h*.5-r,d*.5-r);
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i);
  k.set(Math.sign(v.x),Math.sign(v.y),Math.sign(v.z));
  delta.copy(v).addScaledVector(k,-1/n).normalize();
  k.multiply(half).addScaledVector(delta,r);
  p.setXYZ(i,k.x,k.y,k.z);norm.setXYZ(i,delta.x,delta.y,delta.z)
 }
 return g
}
export function skyPlate(scene,map,north){
 const mat=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,fog:false,uniforms:{plate:{value:map},winter:{value:+north}},
  vertexShader:`varying vec3 dir;
   void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 dir;
   uniform sampler2D plate;uniform float winter;
   void main(){
    vec3 p=normalize(dir);
    float u=mix(.46,.409,winter)+atan(p.x,max(.0001,abs(p.z)))/2.51;
    float v=mix(.026,.104,winter)+asin(p.y)*mix(1.96,1.24,winter);
    vec3 c=texture2D(plate,vec2(1.-abs(mod(u,2.)-1.),v)).rgb;
    c=mix(c,mix(vec3(.013,.19,.27),vec3(.042,.12,.25),winter),smoothstep(.87,1.13,v));
    c=mix(c,mix(vec3(1.,.38,.18),vec3(.22,.38,.72),winter),.42*(1.-smoothstep(-.1,.12,v)));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 });
 map.userData.keep=true;
 const sky=new T.Mesh(new T.SphereGeometry(229,48,24),mat);
 sky.frustumCulled=false;sky.renderOrder=-500;scene.add(sky);return sky
}

export function createDistrict(api){
 const {world,scene,cast,north,grp,shade,box,drum,oval,tube,row,signMat,decal,bake,paintTexture,geo,surface,unit,mat,litVertex,unlitVertex,rounded}=api;
 const avenue=makeAvenue(api),plaza=makePlaza(api,avenue.glow),faded=new Map(),spares=new Map();
 let dust;
 function fade(o,hide,dt,snap){
  if(!hide&&!faded.has(o))return;
  let entry=faded.get(o);
  if(!entry){
   const parts=[];
   o.mesh.traverse(n=>{
    if(!n.isMesh)return;
    const original=n.material;
    if(!spares.has(original))spares.set(original,[]);
    const ghost=spares.get(original).pop()||original.clone();
    if(ghost.emissive)ghost.emissive.copy(original.emissive);
    ghost.onBeforeCompile=original.onBeforeCompile;
    ghost.customProgramCacheKey=original.customProgramCacheKey;
    ghost.transparent=true;ghost.depthWrite=false;
    parts.push({n,original,ghost,cast:n.castShadow});n.material=ghost;n.castShadow=false
   });
   entry={parts,fade:1};faded.set(o,entry)
  }
  const desired=hide?.09:1;
  entry.fade+=(desired-entry.fade)*(snap?1:1-Math.exp(-dt*(hide?36:17)));
  for(const {ghost,original} of entry.parts)ghost.opacity=entry.fade*original.opacity;
  if(!hide&&entry.fade>.986)restore(o,entry)
 }
 function restore(o,entry){
  for(const {n,original,ghost,cast} of entry.parts){n.material=original;n.castShadow=cast;spares.get(original).push(ghost)}
  faded.delete(o)
 }
 function build(solids){
  avenue.build();plaza?.build();avenue.buildGlows();
  const points=new T.BufferGeometry();
  const count=north?2210:547;
  const positions=new Float32Array(count*3);
  let seed=83;
  const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  for(let i=0;i<count;i++){
   positions[i*3]=random()*33-16.5;positions[i*3+1]=random()*(north?17:7);
   positions[i*3+2]=random()*49-43
  }
  points.setAttribute('position',new T.BufferAttribute(positions,3));
  const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{time:{value:0},winter:{value:+north},origin:{value:0}},
   vertexShader:`uniform float time,winter,origin;
    varying float alpha;
    void main(){
     vec3 p=position;
     p.y=mod(p.y+time*mix(.21,-1.17,winter),mix(7.,17.,winter));
     p.x+=1.06*sin(time*.73+p.x*2.+p.z*.27)+cos(time*.4+p.y);
     p.z=mod(p.z+origin+43.+sin(time*.42+p.y*1.49)*.94,49.)-43.;
     vec4 mv=modelViewMatrix*vec4(p,1.);
     float d=-mv.z;
     alpha=smoothstep(1.5,5.,d)*(1.-smoothstep(28.,39.,d))*mix(.58,.84,winter);
     gl_Position=projectionMatrix*mv;
     gl_PointSize=clamp(mix(13.,37.,winter)/max(1.,d),1.,7.);
    }`,
   fragmentShader:`varying float alpha;uniform float winter;
    void main(){
     float r=distance(gl_PointCoord,vec2(.5));
     gl_FragColor=vec4(mix(vec3(1.,.58,.192),vec3(.85,.96,1.),winter),alpha*(1.-smoothstep(.12,.5,r)));
     #include <colorspace_fragment>
    }`
  });
  dust=new T.Points(points,material);dust.frustumCulled=false;scene.add(dust);
  for(const o of solids){
   if(['stall','stack','crate'].includes(o.type))shade(o.mesh,0,0,o.w*1.64,o.d*1.79,.037);
  }
 }
 function update(t,p,boss,fast,reduced,gates,lightweight){
  avenue.update(t,p,fast,reduced,api.field.height,lightweight);
  plaza?.update(t,p,boss,fast,reduced,gates);
  dust.position.z=-p.s;
  dust.material.uniforms.origin.value=p.s;
  dust.material.uniforms.time.value=reduced?0:t;
  dust.geometry.setDrawRange(0,Math.round((fast?(north?1100:265):(north?2210:547))*(api.c?.dust??1)));
  for(const [o,entry] of faded)if(!o.mesh.visible)restore(o,entry)
 }
 function dispose(){
  for(const [o,e] of faded)restore(o,e);
  for(const group of spares.values())for(const ghost of group)ghost.dispose();
  spares.clear()
 }
 return {fade,build,update,dispose,photograph:plaza?.photograph,...{shop:avenue.shop,tree:avenue.tree,flags:avenue.string,cart:avenue.cart}}
}
