// Two country courses. Static meshes are built once and reused on every replay.
import * as T from 'three';
import {loadCast,loadDelivery,createAthlete,animateAthlete,makeBall,makeSpecial} from './athletes.js';
import {makeImpacts} from './impacts.js';
import {createCrash} from './smash.js';
import {createDistrict,roundedBox,skyPlate} from './district.js';
import {family} from './family.js';
import {makeAnimals} from './wildlife-view.js';
import {makeRiver} from './river.js';
import {makeJourney} from './journey-view.js';
import {finish,groundAt,gradeAt,widthAt,median,forkStart,forkEnd,gapStart,gapEnd,activeWalls,segmentBox,pickups} from './course.js';
import {hand} from './ballistics.js';
import {radians} from './settings.js';
let district,cast,strafe=0,delivery,c,fill,rim,reduced=false;
const $=id=>document.getElementById(id),{sin,cos,abs,PI,min,max,sqrt,atan2,hypot}=Math,TAU=2*PI;
const clamp=(n,a,b)=>max(a,min(n,b)),lerp=(a,b,t)=>a+(b-a)*t,damp=(a,b,f,dt)=>lerp(a,b,1-Math.exp(-f*dt));
const vec=(x=0,y=0,s=0)=>new T.Vector3(x,y,-s);
let seed=121,random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),rr=(a,b)=>lerp(a,b,random()),pick=a=>a[Math.floor(random()*a.length)];
const portable=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
let north=false,journey,river,animals,game,relative;
let w=innerWidth,h=innerHeight,aspect=w/h,dpr=1,quality=1,scene,renderer,cam,sun,sky,materials,labels,roadMat,litVertex,unlitVertex,shadowMat;
let player,enemies,solids,items,impacts,spray,scenery,world,fx,runner,t=0;
let perfCount=0,perfWindow=0,weakWindows=0,steadyTime=0,settle=0,restored=false;
let weakRate=0,priorRate=0;
let visualMode='auto',simple=false,patina,film;
function resetTiming(){
 perfCount=perfWindow=weakWindows=steadyTime=settle=weakRate=priorRate=0;
 restored=false;
}
const field=$('field'),hud=$('paint'),projector=vec();
// Request a software-backed overlay on touch. Sharing the GPU between
// high-DPI 2D cues and the course led to repeated resets on the rooftops.
// The separate WebGL canvas continues to render the full 3D scene.
const ctx=hud.getContext('2d',portable?{willReadFrequently:true}:undefined);
const pool=[],actors=[];
const unit={
 box:new T.BoxGeometry(),sphere:new T.SphereGeometry(.5,14,10), oval:new T.SphereGeometry(.5,9,7),
 pebble:new T.IcosahedronGeometry(.5,0),stone:new T.IcosahedronGeometry(.5,1),
 ring:new T.TorusGeometry(.45,.05,6,24),plane:new T.PlaneGeometry(1,1),coin:new T.CircleGeometry(.5,24)
};
const cyl=(sides,k=1)=>unit['c'+sides+'-'+k]??=new T.CylinderGeometry(k*.5,.5,1,sides);
const grp=(p,x=0,y=0,s=0)=>{let m=new T.Group();p.add(m);m.position.set(x,y,-s);return m};
function mat(c){
 if(c?.isMaterial)return c;
 return materials[c]??=c[0]==='!'?new T.MeshBasicMaterial({color:c.slice(1)}):new T.MeshLambertMaterial({color:c});
}
function geo(p,g,c,x,y,s,a=1,b=1,d=1,rx=0,ry=0,rz=0){
 const m=new T.Mesh(g,mat(c));m.position.set(x,y,-s);m.scale.set(a,b,d);if(rx||ry||rz)m.rotation.set(rx,ry,rz);p.add(m);
 m.castShadow=m.receiveShadow=!m.material.isMeshBasicMaterial;return m;
}
const box=(p,c,...a)=>geo(p,unit.box,c,...a),egg=(p,c,...a)=>geo(p,unit.sphere,c,...a),oval=(p,c,...a)=>geo(p,unit.oval,c,...a),rock=(p,c,...a)=>geo(p,unit.stone,c,...a);
function drum(p,c,x,y,s,wide,high,depth=wide,n=12,k=1,rx=0,ry=0,rz=0){return geo(p,cyl(n,k),c,x,y,s,wide,high,depth,rx,ry,rz)}
function tube(p,c,x1,y1,s1,x2,y2,s2,r,top=1,n=7){
 const dir=vec(x2-x1,y2-y1,s2-s1),m=drum(p,c,(x1+x2)/2,(y1+y2)/2,(s1+s2)/2,r,dir.length(),r,n,top);
 m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return m;
}
function surface(p,c,x,y,s,a,b,rx=0,ry=0,rz=0){return geo(p,unit.plane,c,x,y,s,a,b,1,rx,ry,rz)}
function vertices(p,c,pts,ids){
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(ids);g.computeVertexNormals();return geo(p,g,c,0,0,0);
}
// Collapse hundreds of small solid-color pieces into a single indexed draw per material family.
function bake(root,cast=true){
 root.updateWorldMatrix(true,true);
 const inv=root.matrixWorld.clone().invert(),groups=new Map(),matrix=new T.Matrix4();
 root.traverse(m=>{
  if(!m.isMesh||m.material.map||m.material.transparent||m.material.vertexColors||m.material.isShaderMaterial)return;
  let k=m.material.isMeshBasicMaterial?unlitVertex:litVertex;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(m)
 });
 for(let [material,arr] of groups){
  let count=0,ic=0;
  for(let m of arr){const g=m.geometry;count+=g.attributes.position.count;ic+=g.index?g.index.count:g.attributes.position.count}
  let pos=new Float32Array(count*3),norm=new Float32Array(pos.length),col=new Float32Array(pos.length),idx=count>65534?new Uint32Array(ic):new Uint16Array(ic);
  let off=0,ii=0,point=vec(),normal=vec(),nx=vec(),ny=vec(),nz=vec();
  for(let m of arr){
   const g=m.geometry,pa=g.attributes.position,na=g.attributes.normal,c=m.material.color;
   matrix.multiplyMatrices(inv,m.matrixWorld);
   let e=matrix.elements;
   nx.set(e[0],e[1],e[2]);nx.multiplyScalar(1/nx.lengthSq());ny.set(e[4],e[5],e[6]);ny.multiplyScalar(1/ny.lengthSq());nz.set(e[8],e[9],e[10]);nz.multiplyScalar(1/nz.lengthSq());
   for(let j=0;j<pa.count;j++){
    let a=3*(off+j);point.fromBufferAttribute(pa,j).applyMatrix4(matrix).toArray(pos,a);
    normal.set(0,0,0).addScaledVector(nx,na.getX(j)).addScaledVector(ny,na.getY(j)).addScaledVector(nz,na.getZ(j)).normalize().toArray(norm,a);
    col[a]=c.r;col[a+1]=c.g;col[a+2]=c.b
   }
   if(g.index){let a=g.index.array;for(let j=0;j<a.length;j++)idx[ii++]=a[j]+off}
   else for(let j=0;j<pa.count;j++)idx[ii++]=off+j;
   off+=pa.count;m.removeFromParent()
  }
  let g=new T.BufferGeometry();
  for(let [name,a] of [['position',pos],['normal',norm],['color',col]])g.setAttribute(name,new T.Float32BufferAttribute(a,3));
  // The index is already packed. Avoid a second large JS array and let
  // culling use a precomputed sphere on the first frame of each street.
  g.setIndex(new T.BufferAttribute(idx,1));g.computeBoundingSphere();
  let m=new T.Mesh(g,material);m.castShadow=cast&&material===litVertex;m.receiveShadow=material===litVertex;m.matrixAutoUpdate=false;root.add(m)
 }
 return root
}
function paintTexture(width,height,draw){
 let c=document.createElement('canvas');c.width=width;c.height=height;draw(c.getContext('2d'),width,height);
 let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
}
function signMat(words,bg,ink,ratio=4,transparent=false,paint=null){
 let key=[words,bg,ink,ratio,transparent].join('~');
 if(!labels[key]){
  let th=paint?512:ratio>3?128:256;
  let tex=paintTexture(Math.ceil(th*ratio),th,(g,W,H)=>{
   if(bg){g.fillStyle=bg;g.fillRect(0,0,W,H)}
   if(paint){paint(g,W,H);return}
   g.textAlign='center';g.textBaseline='middle';g.fillStyle=ink;g.font=H*.75+'px League, sans-serif';g.fillText(words,W/2,H*.54,W*.91);
  });labels[key]=new T.MeshBasicMaterial({map:tex,transparent,alphaTest:transparent?.1:0})
 }return labels[key]
}
function decal(p,text,bg,ink,x,y,z,a,b,ry=0,rz=0){return surface(p,signMat(text,bg,ink,clamp(Math.round(a/b),1,7),!bg),x,y,z,a,b,0,ry,rz)}
function shade(p,x,s,a,d,y=.032){
 if(!shadowMat)shadowMat=new T.MeshBasicMaterial({map:paintTexture(64,64,g=>{let grad=g.createRadialGradient(32,32,1,32,32,32);grad.addColorStop(0,'#180f29bd');grad.addColorStop(.55,'#21122b65');grad.addColorStop(1,'#21122b00');g.fillStyle=grad;g.fillRect(0,0,64,64)}),transparent:true,depthWrite:false});
 return surface(p,shadowMat,x,y,s,a,d,-PI/2)
}
// Resizing a canvas discards the buffer, even when setting the same size.
// Reapplying a preference should leave the current image intact.
let bufferW=0,bufferH=0,bufferRatio=0,baseFov=0;
function setSize(){
 w=innerWidth;h=innerHeight;aspect=w/h;
 const uiRatio=min(devicePixelRatio||1,2,sqrt(3240000/(w*h)));
 const hw=Math.round(w*uiRatio),hh=Math.round(h*uiRatio);
 if(hud.width!==hw)hud.width=hw;
 if(hud.height!==hh)hud.height=hh;
 ctx.setTransform(uiRatio,0,0,uiRatio,0,0);
 if(!renderer)return;
 const high=visualMode==='high';
 dpr=min(max(devicePixelRatio||1,high&&!portable?1.35:1),sqrt((portable?(high?1980000:1480000):high?3980000:2200000)/(w*h)),portable?(high?2:1.65):1.5)*quality*c.renderScale;
 if(bufferW!==w||bufferH!==h||bufferRatio!==dpr){
  renderer.setDrawingBufferSize(w,h,dpr);bufferW=w;bufferH=h;bufferRatio=dpr;
 }
 if(cam&&(cam.aspect!==aspect||baseFov!==fov())){
  cam.aspect=aspect;cam.fov=baseFov=fov();cam.updateProjectionMatrix();
 }
}

const fov=()=>aspect<1?min(96,c.fov+3+35*(1-aspect)):c.fov;
function freeWorld(){
 if(!scene)return;
 district?.dispose();
 const dispose=new Set(),shared=new Set(Object.values(unit));
 scene.traverse(m=>{if(m.geometry&&!shared.has(m.geometry)&&!m.geometry.userData.keep)dispose.add(m.geometry);if(m.material&&!m.material.userData.keep)dispose.add(m.material);if(m.skeleton)dispose.add(m.skeleton);if(m.isInstancedMesh)dispose.add(m)});
 for(let m of [...Object.values(materials),...Object.values(labels),litVertex,unlitVertex,shadowMat])if(m)dispose.add(m);
 for(let o of dispose){if(o.map&&!o.map.userData.keep)o.map.dispose();o.dispose()}
 sun?.shadow?.dispose();shadowMat=null;scene=null;
}
function createWorld(){
 if(!renderer){
  // High multisamples its scene target. The canvas receives a full-screen
  // quad. Do not multisample that rectangle a second time.
  renderer=new T.WebGLRenderer({canvas:field,antialias:false,alpha:false,powerPreference:'high-performance'});
  renderer.info.autoReset=false;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 }
 materials={};labels={};
 patina??=grainMap();adjustMode();
 litVertex=finishMaterial(new T.MeshLambertMaterial({vertexColors:true}),'painted');
 unlitVertex=new T.MeshBasicMaterial({vertexColors:true});
 seed=north?581:142;
 scene=new T.Scene();world=grp(scene);fx=grp(scene);
 // These three identity transforms never move. Dynamic children still
 // update normally, without forcing every baked mesh to follow them.
 scene.matrixAutoUpdate=world.matrixAutoUpdate=fx.matrixAutoUpdate=false;
 cam=new T.PerspectiveCamera(fov(),aspect,.06,330);setSize();
 scene.fog=new T.FogExp2(north?0x96b2e2:0xefa9a0,north?.0147:.0122);
 fill=new T.HemisphereLight(north?0xb1d1ff:0xc0d2ff,north?0x7991c0:0xe48d88,north?1.51:1.29);
 sun=new T.DirectionalLight(north?0xffd6ac:0xffba73,north?4.12:4.53);
 sun.castShadow=true;sun.shadow.mapSize.set(portable?1024:1536,portable?1024:1536);
 Object.assign(sun.shadow.camera,{left:-22,right:22,top:23,bottom:-21,near:.5,far:108});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.024;sun.shadow.bias=-.00016;
 rim=new T.DirectionalLight(north?0x9fd6ff:0x8cdfff,.71);rim.position.set(6,5,4);
 scene.add(sun,sun.target,fill,rim);
 scenery=[];solids=[];enemies=[];items=[];
 const api={T,field,cam,journey:true,offset:finish-226,c,world,scene,cast,north,grp,shade,box,drum,oval,egg,tube,row,signMat,decal,bake,paintTexture,geo,surface,unit,mat,litVertex,unlitVertex,rounded,block,arch};
 district=createDistrict(api);journey=makeJourney(api);river=makeRiver(api);animals=makeAnimals(api);
 makeSky();makeStreet();makeTown();makeCourse();
 district.build(solids);
 impacts=makeImpacts(fx,north,rr,pick);spray=impacts.spray;
 runner=athlete(north?'canada':'mexico');relative=family(api,runner);
 seed=2867185319;
}
// Prime the shader variants used by throws, fades and the inspection plaza.
// This pass creates no game objects with collision and never advances game time.
async function prepareGraphics(){
 const examples=[enemies[0]];
 for(const type of ['rail','stall','stack','truck','crate','car']){
  const o=solids.find(o=>o.type===type);
  if(o)examples.push(o)
 }
 for(const o of examples)district.fade(o,true,0,true);
 try{
  // Match the actual output colour space of the scene pass.
  setupFilm();renderer.setRenderTarget(film.target);
  await renderer.compileAsync(scene,cam);
 }finally{
  renderer.setRenderTarget(null);
  for(const o of examples)district.fade(o,false,0,true)
 }
}
export function project(x,y,s){
 projector.set(x,y,-s).project(cam);return {x:(.5+.5*projector.x)*w,y:(.5-.5*projector.y)*h,on:projector.z<1&&projector.z>-1,depth:projector.z}
}


function rounded(p,c,x,y,s,a,b,d,r=.045,rx=0,ry=0,rz=0,quality=1){
 let id=['rounded',a,b,d,r,quality].join('/');
 let g=unit[id]??=roundedBox(a,b,d,quality,r);
 return geo(p,g,c,x,y,s,1,1,1,rx,ry,rz)
}
function grainMap(){
 let st=seed;seed=532;
 let tex=paintTexture(512,512,(g,W,H)=>{
  let img=g.createImageData(W,H),buf=img.data;
  let field=new Float32Array(W*H);
  for(let res of [8,16,32,64,128,256,512]){
   let n=Float32Array.from({length:res*res},()=>rr(-1,1)),mask=res-1;
   for(let y=0;y<H;y++){
    let a=y*res/H,b=a|0,v=a-b;v*=v*(3-2*v);let row=b*res,row2=((b+1)&mask)*res;
    for(let x=0;x<W;x++){
     let u=x*res/W,i=u|0,j=(i+1)&mask;u-=i;u*=u*(3-2*u);
     field[y*W+x]+=lerp(lerp(n[row+i],n[row+j],u),lerp(n[row2+i],n[row2+j],u),v)*Math.pow(8/res,.37)
    }
   }
  }
  for(let i=0;i<field.length;i++){
   let f=field[i];buf[i*4]=128+f*55;buf[i*4+1]=rr(0,256);buf[i*4+2]=127+75*f+rr(-40,40);buf[i*4+3]=255
  }g.putImageData(img,0,0)
 });seed=st;tex.colorSpace='';tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex
}
function finishMaterial(m,kind){
 m.customProgramCacheKey=()=>kind+'-bb2';
 m.onBeforeCompile=s=>{
  s.uniforms.grainMap={value:patina};
  s.uniforms.winter={value:north?1:0};
  s.vertexShader='varying vec3 vLocal;varying vec3 vWorld;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLocal=position;\n#ifdef USE_INSTANCING\n vWorld=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;\n#else\n vWorld=(modelMatrix*vec4(position,1.)).xyz;\n#endif\n');
  let effects={
   street:`
    vec2 tile=vWorld.xz;
    vec3 n1=texture2D(grainMap,tile*vec2(.074,.051)).rgb-.5;
    vec3 n2=texture2D(grainMap,tile*vec2(.54,.31)).rgb-.5;
    vec3 n3=texture2D(grainMap,tile*vec2(.093,1.7)).rgb-.5;
    float pools=smoothstep(.08,.38,n1.r+n2.r*.38);
    float chalk=1.+n1.r*.64+n2.r*.31+n2.g*.26;
    float shoulder=smoothstep(5.7,8.8,abs(tile.x));
    float ice=smoothstep(.32,.72,n1.r*.51+n2.r*.29+shoulder);
    outgoingLight*=chalk*(1.-pools*.31);
    float fres=pow(1.-abs(V.y),3.);
    vec3 reflected=reflect(-V,wn);
    float stripe=pow(max(dot(normalize(vec3(-.21,.17,-1.)),reflected),0.),47.);
    float ripple=clamp(n3.r*1.77+n3.g*.66+.51,0.,1.);
    float wet=mix(.14,.31,winter)+pools*.55;
    outgoingLight=mix(outgoingLight,skyTint,wet*fres*.45);
    outgoingLight+=sunTint*stripe*wet*ripple*1.52;
    outgoingLight=mix(outgoingLight,vec3(.63,.79,.92),ice*winter*.47);
   `,
   painted:`
    vec3 q=vLocal;
    vec2 uv=vec2(q.x+.647*q.z,q.y+.435*q.z);
    vec3 n1=texture2D(grainMap,uv*.146).rgb-.5;
    vec2 n2=texture2D(grainMap,uv*1.28).rg-.5;
    float ao=.71+.29*smoothstep(-.03,.59+n1.r*.42,vWorld.y);
    float pat=1.+n1.r*.31+n2.x*.24+n1.g*.14;
    float rims=pow(1.-nv,4.);
    float gloss=pow(max(0.,dot(wn,normalize(L+V))),32.);
    outgoingLight*=ao*pat;
    outgoingLight+=sunTint*(rims*.061+gloss*.12)*(.5+n1.g)*ao;
    float glass=(1.-smoothstep(.028,.085,diffuseColor.r))*smoothstep(.038,.118,diffuseColor.b)*(1.-smoothstep(.12,.55,abs(wn.y)));
    float split=smoothstep(.39,.53,fract(q.y*1.16+q.x*.21+.13*q.z));
    outgoingLight+=glass*(skyTint*(.029+split*.045+rims*.18)+vec3(.001,.009,.013));
   `
  }[kind];
  s.fragmentShader='varying vec3 vLocal;varying vec3 vWorld;uniform float winter;uniform sampler2D grainMap;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 V=normalize(cameraPosition-vWorld);
    vec3 wn=inverseTransformDirection(normal,viewMatrix);
    vec3 L=normalize(vec3(-.47,.57,-.81));
    vec3 skyTint=mix(vec3(.39,.58,.82),vec3(.34,.62,.91),winter);
    vec3 sunTint=mix(vec3(1.,.55,.21),vec3(1.,.81,.55),winter);
    float nv=clamp(dot(wn,V),0.,1.);
    ${effects}
    #include <opaque_fragment>
   `)
 };
 return m
}
// A depth-aware pass adds contact shadows, a soft edge to silhouettes, shafts of light and colour grading.
function setupFilm(){
 if(film)return;
 let target=new T.WebGLRenderTarget(1,1,{depthBuffer:true,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
 target.texture.colorSpace=T.SRGBColorSpace;
 const uniforms={quick:{value:false},detailed:{value:false},grade:{value:new T.Vector2()},screenMap:{value:target.texture},depthMap:{value:target.depthTexture},pixel:{value:new T.Vector2()},lightUV:{value:new T.Vector2()},winter:{value:0},camScale:{value:1}};
 const mat=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms,
 vertexShader:`
 varying vec2 v;
 void main(){v=uv;gl_Position=vec4(position.xy*2.,0.,1.);}`,
 fragmentShader:`
 varying vec2 v;
 uniform sampler2D screenMap,depthMap;
 uniform vec2 pixel,lightUV,grade;
 uniform bool detailed,quick;
 uniform float winter,camScale;
 float Z(vec2 p){return .06/(1.-texture2D(depthMap,p).r*.99981818);}
 float lum(vec3 a){return dot(a,vec3(.299,.587,.114));}
 float horizon(float d,float r){
  return d*inversesqrt(d*d+r*r)*(1.-smoothstep(.27,.86,abs(d)));
 }
 vec3 lightScene(vec3 center){
  float aspect=pixel.y/pixel.x;
  vec3 w=texture2D(screenMap,v-vec2(pixel.x,0.)).rgb;
  vec3 e=texture2D(screenMap,v+vec2(pixel.x,0.)).rgb;
  vec3 n=texture2D(screenMap,v+vec2(0.,pixel.y)).rgb;
  vec3 s=texture2D(screenMap,v-vec2(0.,pixel.y)).rgb;
  float z=Z(v);
  vec3 avg=(w+e+n+s)*.25;
  float edges=smoothstep(.06,.26,abs(lum(center-avg)));
  vec3 col=mix(center,avg,edges*.29);
  float dark=0.;
  if(z<54.){
   float rpp=max(.00005,z*camScale*pixel.y);
   float d=0.;
   vec2 dir=vec2(.982,.189);
   int taps=detailed?7:5;
   for(int i=0;i<taps;++i){
    float f=float(i)/float(taps-1);
    float radius=min(35.,.48/rpp)*(.059+.94*f*f)+.65;
    vec2 off=dir*pixel*radius;
    float a=z-Z(v+off),b=z-Z(v-off);
    float r=radius*rpp;
    d+=max(0.,horizon(a,r)+horizon(b,r)-.144);
    dir=mat2(.389,-.921,.921,.389)*dir;
   }
   dark=clamp(d*(.616/float(taps)),0.,.54)*(1.-smoothstep(28.,54.,z));
   col*=1.-dark*vec3(1.,.89,.69);
  }
  vec2 delta=lightUV-v;
  float l=length(delta*vec2(aspect,1.));
  float sun=0.;
  if(l<.94){
   float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
   int rays=detailed?10:6;
   for(int i=0;i<rays;++i){
    float f=(float(i)+jitter)*(.96/float(rays));
    vec2 uv=v+delta*f;
    sun+=smoothstep(48.,116.,Z(uv))/float(rays);
   }
  }
  vec3 glow=mix(vec3(1.,.49,.15),vec3(1.,.8,.49),winter);
  col+=glow*sun*exp(-l*5.3)*(.2-winter*.09);
  col+=glow*exp(-l*10.)*.075;
  float vign=dot(v-.5,v-.5);
  col*=1.05-vign*.39;
  col*=mix(vec3(1.017,1.009,1.006),vec3(1.01,1.025,1.019),winter);
  col=mix(vec3(lum(col)),col,1.072);
  col=clamp(col,0.,1.);
  col=pow(col,vec3(1.094,1.059,1.019));
  col+=vec3(.003,.006,.013)*(1.-col);
  col=mix(col,vec3(1.)-exp(-col*1.54),smoothstep(.50,1.,col)*.24);
  return col;
 }
 void main(){
  vec3 center=texture2D(screenMap,v).rgb;
  // Fast reads one pixel and skips the depth and light kernels.
  if(!quick)center=lightScene(center);
  gl_FragColor=vec4(center,1.);
  #include <colorspace_fragment>
  // Contrast and saturation are display-space controls. This replaces
  // extra full-canvas CSS filters, including when Auto reduces detail.
  vec3 rgb=(gl_FragColor.rgb-.5)*grade.x+.5;
  gl_FragColor.rgb=mix(vec3(dot(rgb,vec3(.213,.715,.072))),rgb,grade.y);
 }`
 });
 const screen=new T.Scene(),quad=new T.Mesh(unit.plane,mat),fixed=new T.Camera();
 quad.frustumCulled=false;screen.add(quad);film={target,uniforms,screen,fixed}
}
let shadowTime=-1;
function displayFrame(){
 renderer.info.reset();
 renderer.shadowMap.autoUpdate=visualMode==='high';
 const refresh=simple||quality<.99?.029:.012;
 if(t<shadowTime||t-shadowTime>=refresh||shadowTime<0){
  renderer.shadowMap.needsUpdate=true;shadowTime=t
 }
 setupFilm();
 const {target,uniforms:u,screen,fixed}=film;
 const samples=visualMode==='high'&&!portable?min(4,renderer.capabilities.maxSamples):0;
 if(samples!==target.samples){target.dispose();target.samples=samples}
 if(target.width!==field.width||target.height!==field.height)target.setSize(field.width,field.height);
 u.pixel.value.set(1/field.width,1/field.height);u.winter.value=north?1:0;
 u.quick.value=simple;u.detailed.value=visualMode==='high';u.grade.value.set(c.contrast,c.saturation);
 u.camScale.value=2*Math.tan(cam.fov*PI/360);
 let v=projector.set(north?-45:-46,north?32:23,-189).add(cam.position).project(cam);u.lightUV.value.set(.5+.5*v.x,.5+.5*v.y);
 renderer.setRenderTarget(target);renderer.render(scene,cam);renderer.setRenderTarget(null);renderer.render(screen,fixed)
}
function adjustMode(){
 simple=visualMode==='fast';quality=simple?.82:1;shadowTime=-1;
 if(renderer)setSize();
 resetTiming();
}
const red='#e82026',navy='#112337',white='#fff3dc',gold='#ffb527',green='#008057',dark='#131a29';

function athlete(type,id=0){return createAthlete(cast,world,type,id,shade)}
const special=parent=>makeSpecial(parent,cast);
function flowerBox(g,x,y,z,w,plant=true){
 if(north){
  box(g,'#d4e8ec',x,y,z,w,.132,.41);return
 }
 let st=seed;seed=(abs(x*4562+y*323+st)|0);
 if(plant)box(g,'#8a4737',x,y,z,w,.182,.31);
 let color=pick(['#e81d66','#e13245','#ab2285','#ff5f39']);
 for(let j=0;j<ceilN(w*7);j++){
  let o=x+rr(-.49,.49)*w,Y=y+rr(-.004,.23),Z=z+rr(-.099,.039),r=rr(.24,.54);
  geo(g,unit.pebble,pick(['#166440','#386632','#437c34']),o,Y,Z,r,r*.82,r*.93);
  for(let q=0;q<3;q++)geo(g,unit.pebble,q===2?'#ff6392':color,o+rr(-.143,.143),Y+rr(-.19,.17),Z-.153,.16,.156,.127)
 }
 seed=st
}
const ceilN=Math.ceil;
function villageDetail(g,len,height,index,wood,trim,glass){
 const st=seed;
 if(!north){
  // Terracotta cap tiles and hanging bougainvillea.
  for(let x=-len*.5;x<len*.5;x+=.263)drum(g,pick(['#b2432f','#8c3327','#dc6745']),x,height+.415,-.023,.264,.826,.264,7,1,PI*.5+.09);
  if(index%3!==1){
   const k=index%2===0?1:-1;
   let x=k*len*.31;flowerBox(g,x,height+.416,-.21,len*.36,false);
   for(let j=0;j<9;j++)flowerBox(g,x+k*(.84+.24*sin(j*.71)),height+.3-j*.335,-.25,1.02-j*.081,false);
  }
  for(let j of [-1,1]){
   let x=j*len*.31;
   box(g,'#fff0c1',x,.744,-.245,2,.15,.437);
   if(height>5.22)flowerBox(g,x,3.47,-.731,1.55);
   for(let m=0;m<11;m++){
    let a=m*PI/10;
    box(g,'#f7c785',x+.91*cos(a),2.213+.671*sin(a),-.178,.268,.262,.23,0,0,a);
   }
   drum(g,glass,x,2.196,-.148,1.657,.191,1.156,19,1,PI*.5)
  }
 }else{
  for(let j of [-1,1]){
   for(let x=0;x<17;x++){
    let a=x/16;drum(g,'#dcedf8',j*len*.475*a,height+.071+min(2.7,len*.3)*(1-a)-.12,-.646,.015,rr(.197,.567),.015,5,7.1)
   }
   box(g,'#b3d0d8',j*len*.31,.728,-.283,2,.184,.48);box(g,'#e2f0f7',j*len*.31,.816,-.312,1.883,.13,.461);
   for(let i=0;i<4;i++)rock(g,'#d9e9f3',j*(len*.26+.223*i),.05,-.41,1.44,rr(.35,.74),1.11);
  }
 }
 for(let j of [-1,1]){
  let x=j*.99;
  box(g,navy,x,2.251,-.245,.073,.047,.56);
  drum(g,navy,x,2.125,-.499,.381,.133,.381,7,.353);
  drum(g,'!#ffda88',x,1.896,-.499,.226,.351,.226,7,1.12);
  drum(g,'#492d29',x,1.706,-.499,.293,.06,.293,7);
  box(g,'#412931',x,1.887,-.627,.032,.34,.033)
 }
 if(index%3===1&&-g.parent.position.z>24){
  let x=len*.361;
  box(g,navy,x,4.926,-.962,.122,.131,1.937);
  for(let j of [-1,1])box(g,navy,x,4.712,-1.401+j*.38,.061,.45,.053);
  rounded(g,trim,x,4.051,-1.407,.21,1.147,1.269,.082);
  const name=(north?['SKI','EATS','ICE','INN','CAFÉ','LOGS','RINK','PIE']:['PAN','SOL','CINE','MAR','LUZ','CAFÉ','TAXI','BAR'])[index%8];
  for(let j of [-1,1])decal(g,name,north?'#8b332e':'#00645c',white,x+.11*j,4.069,-1.403,1.157,.926,j*PI*.5)
 }
 seed=st
}
function makeSky(){sky=skyPlate(scene,cast.sky,north)}
function row(s,size=8){
 let mesh=grp(world,0,0,s);scenery.push({mesh,s,size});return mesh;
}
const shopNames=['TACOS','PANADERÍA','HOTEL SOL','LA PLAZA','MERCADO','CAFÉ','FARMACIA','CANTINA','POSTAL','LA LUNA'];
function house(p,side,len,index){
 let height=north?pick([4.1,5.25,6.15]):pick([3.85,4.6,5.85,7.25]),wall=north?pick(['#93533e','#b8664d','#3f7274','#275475','#915742','#995338']):pick(['#f4c170','#e58a53','#35b6b2','#ea6954','#ffcb98','#e4b45e','#e88f8d']);
 const g=grp(p,side*10.65,.07,0);g.rotation.y=side<0?PI/2:-PI/2;
 const trim=north?'#ffebc5':pick(['#087d83','#a03736','#fef0c7','#2a524b']),glass=north?'#244255':'#143243',wood=north?'#61392e':'#9c5440',lit=north?'!#ffbc53':'#305765';
 box(g,wall,0,height*.5,3.1,len,height,6.2);
 box(g,wood,0,.26,-.029,len,.51,.12);
 for(let j of [-1,1])box(g,trim,j*(len*.5-.12),height*.5,-.055,.205,height,.156);
 if(north){
  let peak=min(len*.3,2.7),ang=Math.atan2(peak,len*.5),rafter=hypot(peak,len*.5);
  for(let i=1;i<height/.305;i++)box(g,'#4b312a',0,i*.305,-.004,len,.024,.045);
  for(let j of [-1,1]){
   box(g,wood,j*len*.25,height+peak*.5,3,rafter+.7,.33,7.35,0,0,-j*ang);
   box(g,'#ecf4fd',j*len*.25,height+peak*.5+.23,3,rafter+.79,.19,7.51,0,0,-j*ang);
  }
  vertices(g,trim,[-len*.5,height,.042,len*.5,height,.042,0,height+peak,.042],[0,1,2]);
  box(g,wood,len*.23,height+1.6,3,.71,2.9,.8);
  box(g,white,len*.23,height+3.1,3,.9,.15,.89);
  geo(g,unit.coin,glass,0,height+peak*.38,-.087,.83,.83,1);
 }else{
  box(g,wood,0,height+.036,3.1,len+.38,.25,6.68);
  box(g,'#f3c492',0,height+.268,3.1,len+.18,.26,6.38);
  if(index%3===0){
   drum(g,'#364354',-len*.27,height+1.06,3,1.45,1.62);drum(g,navy,-len*.27,height+1.93,3,1.57,.16);
   tube(g,dark,len*.31,height,2,len*.31,height+2.55,2,.041);
   for(let k=0;k<3;k++)box(g,dark,len*.31,height+2.52-k*.18,2,1.06,.026,.029)
  }
 }
 villageDetail(g,len,height,index,wood,trim,glass);district.shop(g,len,height,index,side);
 const offset=len*.31;
 for(let j of [-1,0,1]){
  let x=j*offset,door=!j,wid=door?1.37:1.65,high=door?2.58:1.61,y=door?1.29:1.61;
  box(g,trim,x,y,-.09,wid+.22,high+.23,.23);
  box(g,glass,x,y,-.224,wid,high,.065);
  box(g,door?wood:lit,x,y,-.269,wid-.15,high-.162,.035);
  box(g,trim,x,y,-.303,.071,high,.043);box(g,trim,x,y+.19,-.305,wid,.078,.04);
  if(door)box(g,gold,x+.42,1,-.317,.089,.119,.114);
  if(height>5.22){
   box(g,trim,x,4.22,-.079,1.49,1.64,.21);
   box(g,glass,x,4.22,-.203,1.28,1.45,.083);
   box(g,trim,x,4.22,-.25,.052,1.47,.12);
   box(g,wood,x,3.45,-.235,1.77,.13,.75);
   box(g,navy,x,4,-.6,1.7,.052,.057);
   for(let k=-3;k<=3;k++)box(g,navy,x+k*.255,3.725,-.597,.048,.53,.048)
  }
 }
 if(index%3!==2){
  for(let j=0;j<12;j++){
   let x=(j-5.5)*len/13,c=north?(j%2?'#395658':'#466666'):(j%2?trim:'#ffedbc');
   box(g,c,x,2.996,-.69,len/13+.004,.106,1.39,.33);
   box(g,c,x,2.655,-1.32,len/13+.004,.29,.075)
  }
  if(north)box(g,white,0,3.11,-.69,len*.94,.12,1.44,.33);
  const name=north?['NORTH LODGE','RINK','SYRUP CO.','DINER','TIMBER','BAKERY','FROST INN','COFFEE'][index%8]:shopNames[index%10];
  box(g,wood,0,3.23,-1.27,3.86,.86,.13);
  decal(g,name,north?'#2e474b':'#973632','#fff1c6',0,3.23,-1.344,3.69,.704);
 }
 if(!north){
  for(let x of [-len*.418,len*.417]){
   drum(g,'#b05e3c',x,.355,-.89,.516,.711,.516,9,1.38);
   for(let j=0;j<7;j++)rock(g,j%3?'#3b8847':'#ce2359',x+rr(-.27,.27),rr(.747,1.16),-.89+rr(-.23,.23),.412,.451,.4)
  }
 }
}
function tree(p,x,s,h){
 district.tree(x,-p.position.z+s,h);
}
function cactus(p,x,s,h){
 const c=pick(['#438557','#2d845e','#5e9158']);
 drum(p,c,x,h*.5,s,.35,h,.35,9,.805);oval(p,c,x,h,s,.284,.28,.28);
 for(let m of [-1,1]){let y=h*(.39+.15*m);tube(p,c,x,y,s,x+m*.447,y+.15,s,.227);tube(p,c,x+m*.447,y+.15,s,x+m*.447,y+h*.36,s,.23,.9);oval(p,c,x+m*.447,y+h*.36,s,.209,.21,.209)}
}
function lamp(p,x,s){
 const side=Math.sign(x);
 drum(p,'#273647',x,2.67,s,.126,5.34,.126,8,.71);
 drum(p,'#1c2937',x,.41,s,.275,.82,.275,8,.76);
 tube(p,'#273647',x,5,s,x-1.32*side,5.77,s,.098);
 box(p,navy,x-1.389*side,5.731,s,.826,.124,.402);
 box(p,'!#ffeca1',x-1.389*side,5.649,s,.704,.07,.32);
}
function block(x,s,w,d,h,type='wall',geometry=true){
 let mesh=geometry?grp(world,x,0,s):null,o={x,s,w,d,h,type,mesh,removed:false};solids.push(o);return o
}
function hurdle(x,s,width,full=false){
 let o=block(x,s,width,.48,.864,full?'jump':'rail'),p=o.mesh;
 const steel='#536477',c=full?'#078e89':'#e73c25';
 for(let j of [-1,1]){
  let X=j*(width*.5-.16);
  box(p,steel,X,.459,0,.16,.916,.17);box(p,navy,X,.109,0,.344,.2,.69);
  drum(p,'!#ffb827',X,.994,0,.185,.159)
 }
 box(p,c,0,.601,0,width,.429,.23);
 box(p,white,0,.827,0,width,.042,.235);
 for(let j=-Math.floor(width*.5)+.5;j<width*.5-.14;j++)box(p,white,j,.597,-.119,.43,.449,.021,0,0,-.46);
 if(full){
  for(let k of [-1,0,1]){
   box(p,navy,5.89*k,.62,-.142,2.08,.623,.099);
   decal(p,'↑  JUMP  ↑','#08363d','#fff4c7',5.89*k,.62,-.196,1.98,.55)
  }
 }
 bake(p);return o
}
function crate(x,s,tall=false){
 let o=block(x,s,1.42,1.42,tall?2.69:1.34,'crate'),p=o.mesh;
 for(let i=0;i<(tall?2:1);i++){
  let h=.686+1.344*i;
  box(p,'#b6723d',0,h,0,1.31,1.236,1.31);
  for(let k=-2;k<=2;k++)box(p,'#955332',k*.248,h,-.656,.022,1.174,.021);
  for(let j of [-1,1]){
   box(p,'#e7a761',0,h+j*.58,0,1.412,.174,1.412);
   box(p,'#d28f4f',j*.61,h,0,.163,1.07,1.373)
  }
  box(p,'#f1bc7b',0,h,-.676,.158,1.452,.079,0,0,-.8);
  box(p,'#d49a5d',0,h,-.691,.153,1.434,.07,0,0,.799);
 }
 bake(p);return o
}
function market(x,s){
 const p=north?block(x,s,3.96,1.95,1.94,'stack').mesh:block(x,s,3.31,1.64,2.81,'stall').mesh;
 district.cart(p,x,s);
}
function pickup(x,s,horizontal=false,moving=0){
 let o=block(x,s,horizontal?4.88:2.151,horizontal?2.151:4.88,2.215,moving?'truck':'car'),p=o.mesh;
 let g=grp(p);if(horizontal)g.rotation.y=PI*.5*(moving<0?1:-1);
 let c=moving?'#ffd029':pick(['#de402d','#347690','#f8deaa','#228b7f','#db5639']);
 const trim='#243044',chrome='#bac9cb',glass='#193549';
 rounded(g,trim,0,.552,0,1.96,.361,4.721,.138);
 rounded(g,c,0,.951,0,2.121,.748,4.8,.155,0,0,0,2);
 // Ribbed bed liner, coloured rails and the tailgate.
 rounded(g,'#293346',0,1.322,-1.356,1.855,.079,1.815,.036);
 for(let k=-5;k<=5;k++)box(g,'#414c59',k*.146,1.37,-1.39,.045,.031,1.686);
 for(let j of [-1,1]){
  rounded(g,c,.973*j,1.342,-1.438,.198,.432,1.865,.075);
  rounded(g,trim,.968*j,1.546,-1.445,.192,.072,1.843,.033);
  rounded(g,c,.982*j,1.327,.316,.148,.347,1.741,.045);
  rounded(g,'#8e9eaa',1.066*j,.594,-.007,.183,.088,1.911,.04);
  box(g,white,j*1.063,1.116,-.044,.015,.047,4.381);
  box(g,trim,j*1.063,1.068,-.044,.015,.034,4.381);
 }
 rounded(g,c,0,1.284,-2.295,2.071,.536,.213,.086);
 rounded(g,trim,0,1.511,-2.297,1.86,.073,.182,.035);
 rounded(g,trim,0,1.221,-2.398,1.465,.403,.057,.028);
 decal(g,moving?'PATROL':'B I S O N','#1c2a3c','#f1e6c0',0,1.163,-2.43,1.24,.196);
 rounded(g,chrome,0,1.348,-2.438,.368,.067,.036,.017);
 rounded(g,glass,0,1.669,.3,1.987,.823,1.618,.152,0,0,0,2);
 rounded(g,'#46758a',0,1.699,1.183,1.899,.841,.232,.105,.483);
 rounded(g,'#385873',0,1.721,-.498,1.805,.579,.093,.041,-.09);
 rounded(g,c,0,1.29,1.801,2.067,.207,1.103,.092,.07);
 for(let j of [-1,1]){
  rounded(g,c,j*.92,1.727,-.436,.162,.753,.203,.059,-.101);
  rounded(g,trim,j*.988,1.701,.018,.083,.757,.076,.03);
  rounded(g,c,j*.923,1.712,1.158,.14,.883,.143,.051,.483);
  rounded(g,dark,j*1.094,1.616,1.076,.364,.213,.186,.067);
  rounded(g,chrome,j*1.131,1.611,.977,.236,.12,.027,.013);
  rounded(g,trim,0,.665,j*2.363,2.182,.285,.226,.086);
  rounded(g,chrome,0,.559,j*2.408,2.195,.169,.192,.067);
  for(let k of [-1,1]){
   let s0=k*1.528;
   drum(g,'#191e29',j*1.016,.472,s0,.964,.312,.964,24,1,0,0,PI/2);
   drum(g,'#2b3040',j*1.163,.472,s0,.772,.038,.772,22,1,0,0,PI/2);
   drum(g,chrome,j*1.18,.472,s0,.559,.043,.559,20,1,0,0,PI/2);
   drum(g,trim,j*1.192,.472,s0,.424,.035,.424,18,1,0,0,PI/2);
   for(let a=0;a<5;a++){
    let q=a*TAU/5;
    box(g,chrome,j*1.212,.472+.142*cos(q),s0+.142*sin(q),.024,.204,.063,-q)
   }
   drum(g,'#687586',j*1.222,.472,s0,.173,.093,.173,10,1,0,0,PI/2);
   for(let a=0;a<9;a++){
    let q=PI*(a+.5)/9;
    box(g,trim,j*1.069,.464+.544*sin(q),s0+.544*cos(q),.186,.118,.209,PI*.5-q)
   }
  }
  rounded(g,'#451127',j*.865,1.163,-2.39,.311,.589,.084,.04);
  rounded(g,'!#fd302a',j*.865,1.219,-2.44,.246,.383,.072,.034);
  rounded(g,'!#ffa222',j*.865,.957,-2.44,.238,.069,.064,.029);
  box(g,'#fcd8aa',j*.865,1.101,-2.484,.236,.047,.013);
  rounded(g,trim,j*.823,1.065,2.375,.41,.321,.092,.043);
  rounded(g,'!#fff4bc',j*.823,1.102,2.429,.371,.154,.074,.036);
  rounded(g,'!#ffaa21',j*.82,.965,2.432,.339,.057,.051,.024);
  drum(g,trim,j*.767,.412,-2.336,.152,.25,.152,14,1,PI/2);
  drum(g,'#0c1123',j*.767,.412,-2.467,.114,.03,.114,14,1,PI/2);
  box(g,trim,j*.279,1.744,-.566,.041,.557,.026);
  rounded(g,trim,j*1.064,1.291,.293,.05,.079,.258,.022);
 }
 rounded(g,navy,0,1.064,2.383,1.289,.497,.114,.054);
 for(let k=-1;k<=1;k++)box(g,chrome,0,1.07+k*.123,2.446,1.157,.031,.026);
 rounded(g,c,0,2.065,.268,2.048,.178,1.784,.081);
 if(north)rounded(g,'#e1ebed',0,2.144,.284,1.989,.093,1.638,.044);
 rounded(g,'!#ff3027',0,2.045,-.623,.439,.074,.05,.022);
 rounded(g,navy,0,.776,-2.46,.702,.284,.084,.04);
 decal(g,moving?'VIP 01':'BB  26','#f6d693','#142639',0,.777,-2.507,.564,.195);
 if(moving){box(g,navy,0,2.231,.435,1.282,.11,.368);for(let j of [-1,1])box(g,j<0?'!#ff3221':'!#387dff',j*.328,2.343,.436,.601,.143,.364);o.speed=moving;o.start=x}
 bake(p);shade(p,0,0,horizontal?6:3.36,horizontal?3.36:6);
 return o
}
function supply(x,s){
 const mesh=grp(world,x,1.05,s),tool=special(mesh);
 tool.scale.setScalar(2.1);tool.rotation.z=-.36;
 geo(mesh,unit.ring,'!#47ffcf',0,0,0,1.5,1.5,.96);
 geo(mesh,unit.ring,'!#fff3c0',0,0,0,1.27,1.27,.44);
 let pad=grp(world,x,.058,s);
 drum(pad,'#166959',0,0,0,1.72,.063,1.72,32);
 geo(pad,unit.ring,'!#67ffcc',0,.045,0,1.722,1.722,.88,PI*.5);
 bake(pad,false);items.push({mesh,pad,x,s,food:true,done:false})
}
function reward(x,s,health=false){
 let mesh=grp(world,x,1,s);
 if(health){
  box(mesh,'#f03838',0,0,0,.814,.742,.354);
  for(let j of [-1,1]){
   box(mesh,'!#fffce2',0,0,.184*j,.503,.151,.036);box(mesh,'!#fffce2',0,0,.187*j,.155,.519,.037)
  }
  box(mesh,white,0,.433,0,.354,.106,.139);
 }else{
  drum(mesh,'#f6a422',0,0,0,.694,.122,.694,20,1,PI/2);
  for(let j of [-1,1]){
   geo(mesh,unit.ring,'!#ffdf54',0,0,j*.062,.678,.678,.689);
   let star=[];
   for(let i=0;i<10;i++){
    let a=i*PI/5,r=i%2?.134:.264;
    star.push(r*sin(a),r*cos(a),j*.076)
   }
   star.push(0,0,j*.076);let ix=[];for(let i=0;i<10;i++)ix.push(i,(i+1)%10,10,10,(i+1)%10,i);
   vertices(mesh,'!#fff7a0',star,ix)
  }
 }
 bake(mesh);items.push({mesh,x,s,health,done:false})
}
function arch(s,name,end=false){
 let p=row(s,10);
 for(let j of [-1,1]){
  box(p,end?navy:'#056967',j*8.874,3.28,0,.558,6.563,1.247);
  for(let k=0;k<4;k++)box(p,k%2?red:white,j*8.874,k*.424+.293,-.014,.614,.429,1.289)
 }
 box(p,end?navy:'#07554e',0,5.807,0,18.21,1.48,1.267);
 box(p,white,0,5.127,0,18.24,.105,1.294);
 box(p,end?red:gold,0,6.565,0,18.41,.183,1.42);
 decal(p,name,end?'#102440':'#064c49',white,0,5.884,-.647,11.53,1.278);
 for(let j of [-1,1])for(let k=0;k<3;k++){
  let x=(6.44+k*.599)*j;
  box(p,gold,x,6.01,-.672,.169,.561,.12,0,0,-.72*j);
  box(p,gold,x,5.638,-.672,.169,.551,.12,0,0,.72*j)
 }
 for(let i=-16;i<16;i++)for(let k of [0,1])box(p,(k+i)%2?white:navy,(i+.5)*.554,.019,k*.549,.556,.02,.551);
 bake(p)
}
// Use the same boundaries for paving, shop setbacks and collision.
function makeStreet(){
 const make=(color,mark)=>{
  const tex=paintTexture(512,512,(g,W,H)=>{
   g.fillStyle=color;g.fillRect(0,0,W,H);
   for(let j=0;j<12500;j++){
    g.fillStyle=pick(['#29133121','#fffadd28','#74312326']);
    g.fillRect(rr(0,W),rr(0,H),rr(1,mark==='ice'?12:3),rr(.6,2.4));
   }
   if(mark==='ice'){
    for(let j=0;j<44;j++){
     g.strokeStyle='#e4ffff61';g.lineWidth=rr(1,4);g.beginPath();
     let x=rr(0,W),y=rr(0,H);g.moveTo(x,y);g.lineTo(x+50,y-16);g.lineTo(x+113,y+11);g.stroke();
    }
   }else{
    for(let x of [111,135,372,396]){
     g.fillStyle='#27102a17';g.fillRect(x,0,12,H);
     for(let j=0;j<56;j++)g.fillRect(x,j*9,12,2);
    }
   }
  });
  tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex;
 };
 function pave(x,a,b,width,base,kind,y){
  const tex=make(base,kind);tex.repeat.set(width/9,(b-a)/9);
  const m=finishMaterial(new T.MeshLambertMaterial({map:tex}),'street');
  surface(world,m,x,y,(a+b)/2,width,b-a,-PI/2).castShadow=false;
 }
 for(const [a,b] of [[-54,gapStart],[gapEnd,finish+88]]){
  pave(0,a,b,40,north?'#859fb4':'#786d70','asphalt',0);
  surface(world,north?'#deeeff':'#d29562',0,-.053,(a+b)/2,335,b-a,-PI/2).castShadow=false;
 }
 pave(10.85,forkStart,forkEnd,11.5,north?'#67c4d8':'#dcaa68',north?'ice':'sand',.014);
 pave(-10.85,forkStart,forkEnd,11.5,north?'#7c91a6':'#ae7159','market',.014);
 if(north)pave(0,194,214,11,'#80cddd','ice',.019);
 let group;
 for(let s=-20;s<finish+28;s+=2){
  if(!group||(s+20)%44===0){
   if(group)bake(group,false);
   group=row(s+22,24);
  }
  if(s>=gapStart&&s<gapEnd)continue;
  const local=s+1+group.position.z;
  const a=widthAt(s),b=widthAt(s+2),length=hypot(2,b-a),half=(a+b)/2;
  for(const side of [-1,1]){
   const angle=-side*atan2(b-a,2);
   box(group,north?'#ebfaff':'#efd2a3',side*(half+.46),.068,local,.23,.176,length+.1,0,angle);
   box(group,north?'#cbdfee':'#ca946c',side*(half+2.1),.034,local,3.2,.14,length+.23,0,angle);
   box(group,'#ffefc2',side*(half-.46),.024,local,.084,.009,length+.04,0,angle);
   if(s%6===0&&(s<48||s>163&&s<192||s>214&&s<239||s>350&&s<388||s>gapEnd&&s<finish-41))box(group,'#efb44d',side*.15,.012,local-1,.081,.012,3.66);
  }
 }
 // Painted arrows show both entries and the return to the main street.
 bake(group,false);
 group=grp(world);
 for(const offset of [0,188,350])for(const k of [-1,1])for(const end of [false,true]){
  for(let i=0;i<4;i++){
   const x=k*(2+i*2.05),s=offset+(end?(offset===350?173:offset?168:158)-3.1*i:51+3.1*i);
   const g=grp(group,x,.026,s);g.rotation.y=(end?1:-1)*k*.575;
   for(let a of [-1,1])box(g,end?'#fff0bb':k<0?'#63ffd4':'#ffcd46',a*.364,0,0,.24,.015,1.03,0,a*.79);
  }
 }
 bake(group,false);
}
function makeTown(){
 for(let side of [-1,1]){
  let s=-15,index=side>0?2:0;
  while(s<finish-30){
   if(s>344&&s<625)s=626;
   const len=rr(8.1,11.2),center=s+len*.5,p=row(center,10);
   const outer=max(widthAt(s),widthAt(s+len),widthAt(center));
   p.position.x=side*(outer-8.5);
   if(index%5!==4||center<53){
    house(p,side,len,index);
   }else{
    box(p,'#c99366',side*10.65,1.62,0,.45,3.24,len+.53);
    for(let k=-3;k<=3;k++)box(p,'#8c4a35',side*10.34,1.74,k*len/7,.32,3.47,.28);
    box(p,'#edc07c',side*14.2,3.28,0,6.3,6.56,len);
   }
   if(index%2===0)district.tree(side*(outer+1.21),s+.43,rr(6.2,8.4));
   else lamp(p,side*9.64,-len*.39);
   if(index%4===0){
    const block=row(center,15);
    box(block,index%8?'#ca8768':'#56969b',side*(outer+11),6,0,6.5,12,10);
    for(let j=0;j<3;j++)for(let k=-2;k<=2;k++)
     box(block,k%2?'#ffe98e':'#493f59',side*(outer+7.72),6+j*2.24,k*1.7,.11,1.34,1.03);
    bake(block,false);
   }
   bake(p);s+=len+rr(.2,.76);index++;
  }
 }
 for(let s of [5,19,38,54,74,90,128,146,158,188,211,225,252,350,401,418,502,592,638,650]){
  const p=row(s);district.flags(p,6.15,widthAt(s)+1.83,rr(-.18,.18),s);bake(p);
 }
}
function island(o){
 if(o.s>200){journey.forkSign(o);return}
 const g=o.mesh,olive=north?'#184960':'#086959',umber=north?'#9e283b':'#94432e';
 box(g,north?'#784638':'#d68b54',0,3.2,0,o.w,6.4,o.d);
 box(g,north?'#e9fcff':'#ffdd9c',0,6.43,0,o.w+.4,.36,o.d+.22);
 for(let k of [-1,1]){
  const x=k*(median+.04);
  box(g,umber,x,.4,0,.16,.8,o.d);
  for(let z=-30;z<=30;z+=6){
   box(g,'#235063',x,2.18,z,.12,2.41,3.7);
   box(g,'#ecad55',x,4.02,z,.18,.35,5.86);
   for(let a=0;a<8;a++)box(g,a%2?'#fff3c3':k<0?olive:umber,x,3.3,z+(a-3.5)*.63,.92,.25,.63,0,0,-k*.44);
  }
  const z=k*(o.d/2+.14);
  box(g,'#472d3e',0,1.76,z,8.28,3.52,.17);
  for(let j=-3;j<=3;j++)box(g,'#8f5a47',j*1.1,1.72,z+.11*k,.13,3.45,.15);
  decal(g,north?k>0?'MAPLE RIDGE':'RIVER RINK':k>0?'LAS PALMAS':'PLAZA DEL SOL',olive,white,0,5.24,z+.22*k,9.32,1.54,k>0?PI:0);
 }
 const dir=grp(g,0,3.32,-o.d/2-.38);
 for(const side of [-1,1]){
  decal(dir,north?side<0?'← MAIN ST':'RIVER →':side<0?'← MARKET':'RIVERBED →',side<0?olive:umber,white,side*2.39,.34,0,4.61,1.06);
  decal(dir,north?side<0?'TIMBER':'THIN ICE':side<0?'VAULT + SLIDE':'LOOSE SAND',navy,white,side*2.39,-.55,0,4.58,.67);
 }
 bake(g);
}
function lowWall(o){
 const p=o.mesh;
 rounded(p,'#077f78',0,o.h*.5,0,o.w,o.h,o.d,.095);
 box(p,'#eaffdd',0,o.h-.06,0,o.w,.1,o.d+.023);
 for(let j=-1;j<=1;j++){
  const x=j*o.w*.32;
  for(let side of [-1,1])box(p,'#ffda53',x+side*.14,o.h*.51,-.28,.117,.41,.04,0,0,side*.79);
 }
 bake(p);
}
function awning(o){
 const g=o.mesh;
 box(g,navy,0,2.32,0,o.w,2.12,o.d);
 for(let i=0;i<16;i++){
  const x=o.w*((i+.5)/16-.5);
  box(g,i%2?'#f2d297':'#d33531',x,3.73,0,o.w/16,.47,o.d+.1,-.22);
  box(g,i%2?'#fff5c8':'#d33531',x,1.43,-o.d/2,o.w/16,.34,.14);
 }
 decal(g,'↓   SLIDE   ↓','#154351','#fff6d3',0,2.47,-o.d*.5-.041,5.3,1.25);
 bake(g);
}
let shadow,warningRing,obstacle,smash,watch;
function makeWatch(){
 // Reuse one baked stopwatch. The dial always faces the camera, while
 // the ground ring marks the exact lane to run through.
 const root=grp(fx),dial=grp(root),pad=grp(root);
 const dark='!#07233a',mint='!#41ffce',gold='!#ffbc39',face='!#fff6d3';
 geo(dial,unit.coin,dark,0,0,0,1.23,1.23);
 geo(dial,unit.ring,mint,0,0,-.04,1.13,1.13,.9);
 geo(dial,unit.coin,face,0,0,-.08,.89,.89);
 box(dial,dark,0,.64,0,.28,.19,.14);
 box(dial,gold,0,.69,-.03,.23,.12,.17);
 for(const k of [-1,1])box(dial,gold,k*.46,.43,0,.19,.135,.16,0,0,-k*.76);
 for(let j=0;j<12;j++){
  const a=TAU*j/12;
  box(dial,dark,.38*sin(a),.38*cos(a),-.094,.031,j%3?.045:.089,.015,0,0,-a);
 }
 box(dial,dark,0,.145,-.11,.067,.337,.037);
 box(dial,dark,.095,.046,-.112,.063,.25,.035,0,0,-1.13);
 geo(dial,unit.coin,'!#f24137',0,0,-.14,.135,.135);
 geo(pad,unit.ring,dark,0,.06,0,1.66,1.66,.49,PI/2);
 geo(pad,unit.ring,mint,0,.079,0,1.61,1.61,.52,PI/2);
 bake(dial,false);bake(pad,false);
 root.visible=false;
 return {root,dial,pad};
}
function showWatch(o){
 watch.root.visible=!!o;
 if(!o)return;
 watch.root.position.set(o.x,o.y,-o.s);
 const u=reduced?0:sin(t*5.8);
 watch.dial.position.y=1.12+.09*u;
 watch.dial.quaternion.copy(cam.quaternion);
 watch.dial.scale.setScalar(reduced?1:clamp(.4+(10-o.life)*5,.4,1.05));
 watch.pad.rotation.x=Math.atan(gradeAt(o.x,o.s));
 watch.pad.scale.setScalar(1+.08*u);
}

function makeCourse(){
 const entries=activeWalls(north);
 for(const o of entries){
  const {x,s,type,w,d}=o,h=o.h-(o.base||0);
  if(type==='car')pickup(x,s);
  else if(type==='stall')market(x,s);
  else if(type==='rail')hurdle(x,s,w);
  else if(type==='crate')crate(x,s,h>2);
  else{
   const a=block(x,s,w,d,h,type);
   if(type==='island')island(a);
   if(type==='low')lowWall(a);
   if(type==='awning')awning(a);
   if(type==='beam')river.beam(a);
   if(type==='pier')river.pier(a);
  }
  solids.at(-1).mesh.position.y=o.base||0;
 }
 watch=makeWatch();
 obstacle=block(0,178,10.4,2.8,1.72,'drop');
 const food=delivery.clone();
 obstacle.mesh.add(food);
 food.castShadow=food.receiveShadow=true;
 shadow=shade(world,0,178,13,5,.048);
 shadow.material=shadow.material.clone();
 warningRing=grp(world,0,.052,178);
 for(let j of [-1,1]){
  box(warningRing,'!#ff5338',0,0,1.52*j,10.55,.035,.136);
  box(warningRing,'!#ff5338',5.22*j,0,0,.17,.035,3.08);
 }
 for(let j=-5;j<=5;j++)box(warningRing,'!#ffd444',j*.911,.003,0,.39,.038,2.52,0,-.44);
 bake(warningRing,false);
 smash=createCrash(world,paintTexture,north);
 for(let [x,s,type] of pickups)type==='food'?supply(x,s):reward(x,s,type==='health');
 for(const item of items)if(item.pad)item.pad.position.y=.058+groundAt(item.x,item.s);
 journey.build();river.build();
 for(let i=0;i<10;i++)addRig(false);
 addRig(true);
}
// Render only the local squad. A patrol keeps its rig while visible. A free rig
// is reused on the next block, so Insane doesn't carry a whole town of skeletons.
function addRig(boss){
 const model=athlete(boss?'boss':'agent',actors.length);
 const slot={model,mesh:model.root,boss,owner:null,full:model.skin.geometry,distant:false};
 slot.mesh.visible=false;
 actors.push(slot);enemies.push(slot);return slot;
}
function releaseRig(slot){
 if(slot.owner){
  district.fade(slot,false,0,true);
  slot.owner.rig=null;slot.owner=null;
 }
 slot.mesh.visible=false;
}
const squadFrustum=new T.Frustum(),squadMatrix=new T.Matrix4(),bodyBounds=new T.Sphere();
function showSquad(g,view,dt,snap){
 squadFrustum.setFromProjectionMatrix(squadMatrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
 const shadowRadius=visualMode==='high'?45:simple?15:23;
 const p=g.player,s=sin(view.yaw),z=cos(view.yaw),limit=simple?41:53;
 for(const slot of actors){
  const e=slot.owner;
  if(e&&(e.tier>g.tier||e.fall>=.73||abs(e.s-p.s)>limit||
     (e.s-p.s)*z+(e.x-p.x)*s< -6.4))releaseRig(slot);
 }
 for(const e of g.enemies){
  const ds=e.s-p.s,dx=e.x-p.x;
  if(e.fall>=.73||abs(ds)>limit||ds*z+dx*s< -6.4)continue;
  if(!e.rig){
   const slot=actors.find(a=>!a.owner&&a.boss===!!e.big)||addRig(!!e.big);
   e.rig=slot;slot.owner=e;
   slot.model.phaseOffset=e.id*5.17;
  }
  const slot=e.rig;
  // Use a conservative bound around the body. Do not reskin every vertex to
  // compute bounds. Keep nearby casters even if only the shadow is visible.
  bodyBounds.center.set(e.x,e.y+(e.big?1.49:1.07),-e.s);
  bodyBounds.radius=e.big?3.05:2.18;
  const close=ds*ds+dx*dx<shadowRadius*shadowRadius;
  slot.mesh.visible=close||squadFrustum.intersectsSphere(bodyBounds);
  if(!slot.mesh.visible)continue;
  if(!slot.boss){
   // Both meshes use the same joint order. Swap only vertex data and
   // keep the pose, aim, blend and collision unchanged. Two metres of
   // hysteresis prevent a sidestepping guard from flickering at the cut.
   const radius=(visualMode==='high'?36:simple?12:quality<.99?15:19)+(slot.distant?-1:1);
   slot.distant=ds*ds+dx*dx>radius*radius;
   slot.model.skin.geometry=slot.distant?cast.far:slot.full;
   slot.model.orb.geometry=slot.distant?unit.sphere:cast.ball.geometry;
  }
  slot.model.skin.castShadow=close&&!slot.model.skin.material.transparent;
  // Guard against a defender passing between the follow camera and the runner.
  const cp=cam.position,ax=cp.x-p.x,az=-cp.z-p.s;
  const u=clamp((dx*ax+ds*az)/max(.001,ax*ax+az*az),0,1);
  district.fade(slot,hypot(ds-u*az,dx-u*ax)<1.15,dt,snap);
  e.hand=hand(e,c,true);
  animateAthlete(slot.model,e,hypot(e.vx,e.vs)*.62,e.step,e.wind>0?1-e.wind/e.charge:0,e.shot,min(1,e.fall*2.7),t,reduced);
 }
}
let followY=0,followGrade=0,followCrouch=0,camDistance=0;
function orient(view,dt,snap){
 const p=player,q=aspect<1,cp=cam.position;
 const a=rate=>snap?1:1-Math.exp(-dt*rate);
 const shake=reduced?0:(p.shake||0)**2;
 const side=p.localSide??p.vx,alt=p.y-p.base;
 const grade=followGrade=lerp(followGrade,Math.atan(gradeAt(p.x,p.s))*.79,a(11));
 strafe=lerp(strafe,side,a(8.8));
 const v=reduced?0:strafe,legacy=c.camera==='HD';
 cam.rotation.order='YXZ';
 if(legacy){
  const offset=(q?.71:1.08)-p.x*(q?.095:.082);
  cp.x=lerp(cp.x,p.x+offset-v*.022,a(reduced?15:10.4));
  cp.y=lerp(cp.y,(q?3.37:c.height)+p.base+alt*(reduced?.21:c.rise),a(10));
  cp.z=lerp(cp.z,-p.s+(q?5.42:c.distance)+(reduced?0:p.dash*.87),a(22));
  cam.rotation.y=clamp(cp.x*(q?.063:.037)-.021,-.414,.414)-v*.004;
  cam.rotation.x=(q?-.21:c.pitch*radians)+grade-alt*.024+(reduced?0:p.kick*.009)+shake*.012*sin(t*96);
  cam.rotation.z=-v*.00187+shake*.008*cos(t*76);
 }else{
  const angle=view.yaw,s=sin(angle),x=cos(angle),pitch=clamp(view.pitch+grade*x,-1.14,1.14);
  const d=c.distance*(q?1.22:1),shift=c.shoulder*(q?.76:1);
  // Follow the feet in world space, softening only the upward part of a
  // leap. The support under them can fall by several metres in one tick.
  const lift=max(0,p.y-(p.launchBase??p.base));
  const target=p.y-lift*(1-c.rise);
  followY=lerp(followY,target,a(c.follow));
  const low=followCrouch=lerp(followCrouch,p.slidePose,a(14));
  const anchor={x:p.x,s:p.s,y:followY+lerp(c.height+(q?.22:0),.94,low)};
  const desired={x:p.x+x*shift-s*cos(pitch)*d,s:p.s-s*shift-x*cos(pitch)*d,y:anchor.y-sin(pitch)*d};
  let f=1;
  for(const o of solids){
   if(o.removed||abs(o.s-p.s)>o.d*.5+d+1)continue;
   // Low beams pass between the camera and the player. Fade the beam
   // until the lens is clear instead of catapulting the camera forward.
   if(o.bottom)continue;
   const u=segmentBox(anchor,desired,o,.18);
   if(u>0)f=min(f,max(.19,u-.055));
  }
  if(desired.y<.37)f=min(f,(anchor.y-.37)/max(.001,anchor.y-desired.y));
  const edge=widthAt(desired.s)+.82;
  if(abs(desired.x)>edge)f=min(f,(edge-Math.sign(desired.x)*p.x)/max(.01,abs(desired.x-p.x)));
  f=clamp(f,.16,1);
  camDistance=lerp(camDistance,f,a(f<camDistance?17:10));
  cp.set(lerp(p.x,desired.x,camDistance),max(.34,lerp(anchor.y,desired.y,camDistance)),-lerp(p.s,desired.s,camDistance));
  cp.y=max(cp.y,min(p.y,groundAt(cp.x,-cp.z))+.35);
  cam.rotation.y=-angle;
  cam.rotation.x=pitch+(reduced?0:.008*p.kick)+shake*.012*sin(t*96);
  cam.rotation.z=-v/9*c.roll*radians+shake*.008*cos(t*76);
 }
 const goal=fov()+(reduced?0:(legacy?p.dash*6+min(1,abs(p.vs)*.14)*1.37:
   c.widen*clamp((p.speed-5)/10,0,1)));
 if(snap||abs(cam.fov-goal)>.021){cam.fov=lerp(cam.fov,goal,a(8));cam.updateProjectionMatrix()}
 cam.updateMatrixWorld();
}
export function aimRay(view,px,py,touch,manual,painted=false){
 if(!painted)orient(view,0,false);
 const v=projector.set(2*px/w-1,1-2*py/h,.4).unproject(cam).sub(cam.position).normalize();
 return {x:cam.position.x,y:cam.position.y,s:-cam.position.z,dx:v.x,dy:v.y,ds:-v.z,touch,manual};
}
function camera(view,dt,snap){
 orient(view,dt,snap);
 const p=player,cp=cam.position;
 const urgent=clamp((c.urgent-game.timeLeft)/max(1,c.urgent),0,1);
 scene.fog.density=c.fog*(1-.68*clamp(p.base/5.6,0,1));
 sun.intensity=c.sunlight*(1-.48*urgent);fill.intensity=c.sky*(1-.29*urgent);
 sun.color.set(north?0xffd6ac:0xffba73);sun.color.g*=1-.47*urgent;
 rim.intensity=c.rim*(1+.39*urgent);
 const center=Math.round((p.s+6*cos(view.yaw))*20)/20;
 sun.target.position.set(p.x*.55,p.base,-center);sun.position.set(p.x*.55-19,18+p.base,-center-36);
 sky.position.copy(cp);
 for(const o of scenery){
  const d=o.s-p.s;
  o.mesh.visible=abs(d)<o.size+(simple?65:93)&&(abs(d)<o.size+12||d*cos(view.yaw)>-o.size-4||abs(sin(view.yaw))>.35);
 }
 const origin={x:cp.x,y:cp.y,s:-cp.z},end={x:p.x,y:p.y+1.18-.48*p.slidePose,s:p.s};
 for(const o of solids){
  if(!o.mesh||o.type==='gate')continue;
  if(o.type==='drop'){
   if(o.mesh.visible)district.fade(o,!o.removed&&segmentBox(origin,end,o,.1)<1,dt,snap);
   continue;
  }
  if(o.cargo)o.mesh.position.z=-o.s;
  o.mesh.visible=!o.removed&&abs(o.s-p.s)<o.d*.5+(simple?59:86);
  if(o.mesh.visible){
   const near=abs(o.s-p.s)<o.d*.5+8;
   const crossing=o.bottom&&abs(cp.x-o.x)<o.w*.5+.35&&abs(-cp.z-o.s)<o.d*.5+.6;
   district.fade(o,near&&(crossing||segmentBox(origin,end,o,.09)<1),dt,snap);
  }
 }
 journey.update(game,t);river.update(game,t,reduced,false);
 district.update(t,p,game.boss,simple,reduced,game.gates,portable||quality<.99);
}
export function resize(){setSize()}
export function settings(cfg){
 const changed=!c||cfg.graphics.toLowerCase()!==visualMode;
 c=cfg;reduced=c.motion==='Reduced';visualMode=c.graphics.toLowerCase();
 if(!renderer||!scene)return;
 if(changed)adjustMode();
 scene.fog.density=c.fog;sun.intensity=c.sunlight;fill.intensity=c.sky;rim.intensity=c.rim;
 renderer.shadowMap.enabled=c.shadows;renderer.shadowMap.needsUpdate=true;shadowTime=-1;
 setSize();
}
export async function init(cfg,canada=false){
 if(scene&&canada!==north){
  freeWorld();pool.length=actors.length=0;player=game=null;
 }
 north=canada;
 settings(cfg);
 if(!scene){
  await document.fonts.ready;
  [cast,delivery]=await Promise.all([loadCast(north),loadDelivery(north)]);
  createWorld();settings(cfg);
  for(let k=0;k<3;k++){const b=shotMesh(k);b.visible=false}
  await prepareGraphics();
  return true;
 }
 return false;
}
// CompileAsync prepares materials, but the first visible draw still uploads textures,
// vertex buffers, shadow maps and the final pass. Allow the GPU to finish those
// behind the loader before the phone rings or the clock can start.
export async function finishLoad(){
 const gl=renderer.getContext();
 const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
 if(!fence)return;
 const until=performance.now()+1600;
 try{
  gl.flush();
  while(!document.hidden&&performance.now()<until&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED){
   await new Promise(resolve=>requestAnimationFrame(resolve));
  }
 }finally{gl.deleteSync(fence)}
}
function shotMesh(kind){
 const mesh=kind===2?special(fx):makeBall(fx,cast,kind===1,kind===1?.52:.414);
 if(kind===2)mesh.scale.setScalar(2.07);
 pool.push({kind,mesh,owner:null});
 return mesh;
}
function shots(bullets){
 for(const entry of pool)if(entry.owner?.gone){entry.mesh.visible=false;entry.owner=null}
 for(const b of bullets){
  if(!b.mesh){
   let free=pool.find(a=>a.kind===b.kind&&!a.owner);
   if(!free){shotMesh(b.kind);free=pool.at(-1)}
   free.owner=b;b.mesh=free.mesh;
  }
  b.mesh.visible=true;
  if(b.kind!==2)b.mesh.geometry=abs(b.s-player.s)>14?unit.sphere:cast.ball.geometry;
  b.mesh.position.set(b.x,b.y,-b.s);
  b.mesh.rotation.x=b.kind===2?-b.age*6.28:-t*12;b.mesh.rotation.y=b.age*(b.kind===2?4:9);
 }
}
export function bind(g){
 resetTiming();
 game=g;player=g.player;t=0;strafe=0;camDistance=1;seed=(g.seed^0x432bf017)>>>0;
 impacts.reset();shadowTime=-1;
 for(const a of pool){a.mesh.visible=false;a.owner=null}
 for(const slot of actors)releaseRig(slot);
 for(let [i,o] of g.solids.entries()){
  district.fade(solids[i],false,0,true);o.mesh=solids[i].mesh;
 }
 solids=g.solids;
 for(let [i,o] of g.items.entries()){
  o.mesh=items[i].mesh;o.pad=items[i].pad;
 }
 items=g.items;
}
function animateDrop(o){
 const f=clamp(o.time/o.duration,0,1),active=o.state!=='waiting';
 o.mesh.visible=active&&abs(player.s-o.s)<74;
 shadow.visible=active;warningRing.visible=o.state==='warning';
 if(!active)return;
 o.mesh.position.set(o.x,o.visualY,-o.s);
 const squash=o.state==='landed'&&!o.early&&!reduced?.19*Math.sin(min(1,o.age/.16)*PI):0;
 o.mesh.scale.set(o.w/10.4*(1+squash*.37),1-squash,1+squash*.41);
 o.mesh.rotation.x=o.state==='warning'&&!reduced?(1-f)*PI*1.53:0;
 o.mesh.rotation.z=o.state==='warning'&&!reduced?(1-f)*.27:0;
 shadow.position.x=warningRing.position.x=o.x;
 shadow.position.z=warningRing.position.z=-o.s;
 warningRing.scale.x=o.w/10.4;
 shadow.scale.set(o.w*(1.3+.53*f),4.2+2.8*f,1);
 shadow.material.opacity=c.shadow*(.43+.57*f);
 const reach=o.early?1.52:max(1.52,c.shock);
 warningRing.scale.z=reach/1.52*(reduced?1:1+.033*sin(t*17));
 shadow.scale.y=max(shadow.scale.y,reach*2.36);
}
export function effect(id,o){
 if(!impacts||!o)return;
 const n=(k)=>Math.floor(c.particles*k);
 if(id==='pound'||id==='animal'||id==='wade'){
  const colors=id==='wade'&&o.surface==='water'?['#53ecff','#adffff']:north?['#d2ebff','#fffefa']:['#f4c071','#ffe4b1'];
  const amount=id==='animal'?22:id==='wade'?11:6;
  for(const j of [-1,1])spray(o.x+j*(o.radius||.85)*.43,.14,o.s,colors,n(amount),id==='animal'?1.47:.82);
 }else if(id==='disc'||id==='clear'){
  spray(o.x,o.y||.65,o.s,['#ffbf2f','#fff9ec','#ff2930'],n(26),1.31);
 }else if(id==='blast'){
  impacts.spill(o,c.blast);spray(o.x,o.y,o.s,north?['#ffc12e','#ff9122','#de5212']:['#dc231b','#ffdd91','#40b64f','#e6a047'],n(66),1.7,'blast');
 }else if(id==='hit'||id==='ko'){
  spray(o.x,o.y+(o.big?1.78:1.31),o.s,['#8bfffc','#fff5d7','#37f1de'],n(id==='ko'?21:12),.92);
 }else if(id==='splinter'){
  spray(o.x,1.5,o.s,['#fdf0bb','#984020','#faa854'],n(35*c.wreckage),1.7,'timber');
 }else if(id==='crash'&&!o.early){
  impacts.spill(o,max(2,c.shock));
  for(const j of [-.41,-.24,0,.24,.41]){
   const x=o.x+j*o.w;
   spray(x,.35,o.s,north?['#f99919','#d45112','#ffea8a']:['#ffdb48','#e14608','#91c234','#fcf1c9','#ff992b'],n(13*c.wreckage),1.9,'blast');
  }
  shadowTime=-1;
 }else if(id==='crate'||id==='crash'){
  spray(o.x,.69+(o.base||0),o.s,['#ffda8b','#81452d','#bd7042'],n(id==='crash'?55:17),1.6,'timber');
 }else if(id==='impact'&&o.kind!==2){
  spray(o.x,max(.18,o.y),o.s,o.kind?['#ad85ff','#fbf8ff']:['#ff3e35','#fff8da'],n(6));
 }else if(id==='extraTime')spray(o.x,1+o.y,o.s,['#42ffd2','#fff8ba'],n(14),.84);
 else if(['star','food','health'].includes(id))spray(o.x,1+o.y,o.s,['#ffef6e','#fff9df'],n(7),.7);
 else if(id==='land'||id==='slide')spray(o.x,.08+o.y,o.s,['#f1e5ce','#ffd785'],n(7),.56);
}
export function frame(g,view,dt,snap=false,displayTime=g.t){
 player=g.player;t=displayTime;
 animateDrop(g.drop);camera(view,dt,snap);
 smash.draw(g.drop,c,cam,simple,reduced,abs(player.s-g.drop.s)<44);
 const p=player;
 if(p.waiting&&c.camera!=='HD')p.angle=-view.yaw;
 p.hand=hand(p,c);p.edge=widthAt(p.s);p.gravity=c.gravity;p.stride=c.stride;
 runner.root.visible=true;fx.visible=true;relative.wait(g,t,reduced);
 animateAthlete(runner,p,p.speed,p.phase,p.wind/p.windTime,p.shot,0,t,reduced);
 showSquad(g,view,dt,snap);animals.update(g,dt,reduced);
 for(const a of items){
  const behind=(a.s-p.s)*cos(view.yaw)+(a.x-p.x)*sin(view.yaw);
  a.mesh.visible=!a.done&&behind>-.46&&abs(a.s-p.s)<(simple?36:53)&&!(a.type==='food'&&p.food===3&&hypot(a.x-p.x,a.s-p.s)<2.85);
  if(a.pad)a.pad.visible=!a.done&&abs(a.s-p.s)<42;
  if(a.mesh.visible){a.mesh.position.y=a.y+.965+(reduced?0:.13*sin(t*3.5+a.s));a.mesh.rotation.y=reduced?0:sin(t*2.57+a.s)*(a.type==='food'?.37:.77)}
 }
 showWatch(g.bonus.pick);
 shots(g.bullets);impacts.update(dt);impacts.draw(t,g.boss,reduced,simple,p,solids);
 displayFrame();
}
// Draw the film from an independent pose. No simulated time, items or scores change.
export function cinematic(g,f){
 const {p,focus,rate,phase}=relative.direct(g,f,cam,reduced);
 const t=f.t;
 for(const o of scenery)o.mesh.visible=abs(o.s-focus)<o.size+67;
 for(const o of solids)if(o.type!=='gate')o.mesh.visible=!o.removed&&abs(o.s-focus)<o.d*.5+51;
 for(const a of items){a.mesh.visible=false;if(a.pad)a.pad.visible=false}
 for(const e of enemies)e.mesh.visible=false;
 fx.visible=shadow.visible=warningRing.visible=false;animals.clear();
 smash.draw(g.drop,c,cam,simple,reduced,false);
 if(runner.root.visible)animateAthlete(runner,p,rate,phase,0,0,0,t,reduced);
 sun.target.position.set(0,1.3,-focus);
 sun.position.set(6,14,-focus+(focus?13:-13));
 sky.position.copy(cam.position);
 const lost=f.kind!=='win'&&f.kind!=='intro';
 scene.fog.density=c.fog;
 sun.color.set(lost?0xff8658:0xffddaa);
 sun.intensity=c.sunlight*(lost?.64:.827);fill.intensity=c.sky*1.38;rim.intensity=c.rim;
 shadowTime=-1;
 const focusPlayer={x:0,y:0,s:focus};
 journey.update({...g,player:focusPlayer},g.t,f);river.update(g,g.t,reduced,true);
 district.update(t,focusPlayer,{down:true},simple,reduced,g.gates,portable||quality<.99);
 if(f.kind==='win'&&!reduced)district.photograph?.(0,simple,t);
 displayFrame();
}
export function adapt(sec){
 if(visualMode!=='auto'||player.waiting||sec<=0)return;
 // A browser stall can outlast many frames. Measuring it as sustained GPU
 // load would resize the drawing buffer just as play is recovering.
 if(settle>0){settle-=min(sec,.05);return}
 perfWindow+=min(.05,sec);perfCount++;
 if(perfCount<32&&perfWindow<=.86)return;
 const fps=perfCount/perfWindow,elapsed=perfWindow;
 perfCount=perfWindow=0;
 const old=quality;
 if(fps<(portable?38:51)){
  steadyTime=0;
  // A stable 30 Hz display is a common limit, including in Firefox.
  // Require a clear miss of that rate for the emergency reduction.
  const severe=fps<(portable?25:29);
  if(!severe&&++weakWindows<2){weakRate=fps;return}
  weakWindows=0;
  // A steady display cadence can cap fps even on an empty page. After
  // cutting pixel count by 25%, look for an actual improvement before
  // dropping detail again. A severe slowdown can always override this.
  const measured=severe?fps:(fps+weakRate)*.5;
  if(!severe&&priorRate&&measured<priorRate*1.08)return;
  priorRate=measured;
  if(!simple&&(severe||quality<=.78)){
   simple=true;quality=min(.82,quality);shadowTime=-1;
  }else if(simple){
   // Keep a usable floor when the bottleneck is outside the scene.
   if(severe&&quality>.65)quality=max(.64,quality*.866);
  }else if(quality>.77)quality=max(.76,quality*.866);
 }else{
  weakWindows=0;
  // Try one step back up after sustained headroom. If the extra pixels
  // prove too expensive, keep the next reduction for the rest of this run.
  if(restored||quality>=1)return;
  steadyTime=fps>=(portable?52:56)?steadyTime+elapsed:0;
  if(steadyTime<6)return;
  if(simple){simple=false;shadowTime=-1}
  else quality=min(1,quality/.866);
  priorRate=0;restored=true;
 }
 // Reserve a short quiet period for buffer reallocation, so its cost
 // cannot feed back into another quality change on the next frame.
 if(quality!==old){settle=portable?1.65:.94;setSize()}
}
