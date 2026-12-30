// Runtime rig for the authored armatures. Kinematics are visual only.
// Ball positions in the 100 Hz game are authoritative for every throw.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from './vendor/meshoptimizer/meshopt_decoder_reference.js';
import {strideAt,footTrack,bodyScale} from './gait.js';
const cache=new Map(),loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),textures=new T.TextureLoader();
const path=(file)=>new URL(file,import.meta.url).href;
const {sin,cos,min,max,abs,sqrt,PI}=Math, TAU=PI*2;
const mix=(a,b,f)=>a+(b-a)*f, sat=t=>min(1,max(0,t));
const smooth=f=>{const u=sat(f);return u*u*(3-2*u)};
const vec=(...v)=>new T.Vector3(...v),quat=()=>new T.Quaternion();
const down=vec(0,-1,0),euler=new T.Euler();
function once(name,fn){
 if(!cache.has(name))cache.set(name,fn().catch(e=>{cache.delete(name);throw e}));
 return cache.get(name)
}
async function load(name){
 return once(name,async()=>{
  const {scene}=await loader.loadAsync(path('./models/'+name+'.glb'));
  const fur=name==='wildlife'?new T.MeshLambertMaterial({vertexColors:true}):null;
  if(fur)fur.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 toward=normalize(vViewPosition);
      float edge=1.-abs(dot(normal,toward));
      vec3 bounce=vec3(.36,.29,.28)*(.76+.24*normal.y);
      outgoingLight+=diffuseColor.rgb*bounce+vec3(.2,.159,.072)*edge*edge*edge;
      #include <opaque_fragment>
    `);
  };
  scene.traverse(node=>{
   if(!node.isMesh)return;
   node.geometry.userData.keep=true;
   const old=node.material;
   node.material=node.isSkinnedMesh?kit(old):fur||new T.MeshLambertMaterial({vertexColors:true});
   old.dispose();
   node.material.userData.keep=true;
   node.castShadow=node.receiveShadow=true;
  });
  scene.updateMatrixWorld(true);
  return scene
 });
}
export async function loadDelivery(north=false){
 const model=await load(north?'maplejar':'delivery');
 return model.getObjectByName(north?'MapleRidgeDelivery':'LasPalmasDelivery')
}
export async function loadCast(north){
 const region=north?'ridge':'palmas';
 const [hero,marshal,distant,boss,props,ball,animals,sky,shops]=await Promise.all([
   load(north?'mayhem':'rebote'), load('marshal'),load('marshal-far'),load('commissioner'),load(region),load('matchball'),load('wildlife'),
   once(region+'-sky',async()=>{
    const tex=await textures.loadAsync(path('./textures/'+region+'.webp'));
    tex.colorSpace=T.SRGBColorSpace;tex.userData.keep=true;return tex
   }),
   once(region+'-shops',async()=>{
    const tex=await textures.loadAsync(path('./textures/'+region+'-shops.webp'));
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.userData.keep=true;return tex
   })
 ]);
 const special=props.getObjectByName(north?'Syrup':'Burrito');
 const far=distant.getObjectByProperty('isSkinnedMesh',true).geometry;
 return {hero,marshal,far,boss,props,north,sky,shops,animals,special,ball:ball.getObjectByName('Dodgeball')}
}

function kit(old){
 const mat=new T.MeshLambertMaterial({map:old.map,vertexColors:true});
 if(mat.map){mat.map.anisotropy=4;mat.map.userData.keep=true}
 mat.customProgramCacheKey=()=> 'league-knit';
 mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 woven;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n woven=position;');
   s.fragmentShader='varying vec3 woven;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 nW=inverseTransformDirection(normal,viewMatrix);
    vec3 V=normalize(vViewPosition);
    vec3 L=normalize(vec3(-.45,.52,-1.));
    float edge=pow(clamp(1.-dot(normal,V),0.,1.),3.2);
    float roll=smoothstep(-.38,.69,dot(nW,L));
    vec2 knit=woven.xy+vec2(.58,.82)*woven.z;
    float fine=1.-smoothstep(.002,.008,length(fwidth(knit)));
    float fold=sin(knit.y*93.+sin(knit.x*47.)*1.86)*.037;
    float rib=sin(knit.x*1137.)*sin(knit.y*987.)*.13*fine;
    float glow=pow(max(0.,dot(normal,normalize(V+mat3(viewMatrix)*L))),19.);
    float rim2=max(0.,dot(nW,normalize(vec3(.91,.8,.08))));
    float ao=clamp(.74+.28*smoothstep(.09,.49,woven.y),.72,1.);
    outgoingLight=outgoingLight*(1.+fold+rib)*ao+diffuseColor.rgb*.143;
    outgoingLight+=vec3(1.,.56,.214)*(.31*glow+edge*(.038+.74*roll));
    outgoingLight+=vec3(.32,.64,.92)*rim2*(.028+edge*.29);
    #include <opaque_fragment>`);
 };
 return mat
}
const rubber=[];
function ballSurface(foe){
 const m=new T.MeshPhongMaterial({color:foe?0x6235df:0xed251a,shininess:28,specular:0x734746});
 m.userData.keep=true;
 m.customProgramCacheKey=()=>foe?'violet':'scarlet';
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 rubber;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n rubber=position;');
  s.fragmentShader='varying vec3 rubber;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 n=normalize(rubber);
    float d=abs(abs(n.y)-.168);
    float pip=1.-smoothstep(.043,.056,d);
    float pebble=sin(n.x*267.+n.y*139.)*sin(n.y*257.-n.z*152.)*(1.-smoothstep(.017,.064,length(fwidth(n))));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.947,.774),pip)*(1.+.19*pebble);
   `).replace('#include <opaque_fragment>',`
    outgoingLight+=diffuseColor.rgb*`+(foe?'.39':'.17')+`+vec3(.37,.22,.18)*pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.);
    #include <opaque_fragment>`)
 };
 return m
}
export function makeBall(parent,cast,foe=false,r=.42){
 const m=cast.ball.clone();
 m.material=rubber[+foe]??=ballSurface(foe);
 parent.add(m);m.scale.setScalar(r);m.rotation.z=-.54;
 return m;
}
export function makeSpecial(parent,cast){
 const m=cast.special.clone();
 m.rotation.z=-.4;parent.add(m);return m
}

// Rebind a new bone hierarchy to the shared geometry and atlas.
function instance(source){
 const scene=source.clone(true);
 const nodes=new Map(),bones={};
 scene.updateMatrixWorld(true);
 scene.traverse(n=>{nodes.set(n.name,n);if(n.isBone)bones[n.name]=n});
 let skin;
 source.traverse(n=>{
  if(!n.isSkinnedMesh)return;
  skin=nodes.get(n.name);
  const sk=n.skeleton;
  skin.bind(new T.Skeleton(sk.bones.map(b=>bones[b.name]),sk.boneInverses),n.bindMatrix);
  skin.frustumCulled=false;
 });
 for(const b of Object.values(bones)){
  b.rest=b.getWorldQuaternion(quat());
  b.pose=quat();b.inverse=quat();b.initial=b.position.clone();
 }
 return {scene,bones,skin}
}
function orient(b,q){
 // Desired rotation in character coordinates, corrected for Blender bone axes.
 b.pose.copy(q).multiply(b.rest);
 b.inverse.copy(b.pose).invert();
 b.quaternion.copy(b.pose);
 if(b.parent.isBone)b.quaternion.premultiply(b.parent.inverse)
}
const tmpQ=quat(),from=vec(),axis=vec(),normal=vec(),elbow=vec(),other=vec(),ori=quat();
function angles(b,x=0,y=0,z=0){
 tmpQ.setFromEuler(euler.set(x,y,z,'YXZ'));orient(b,tmpQ)
}
function chain(a,b,c,base,dest,pole,r1,r2,end){
 axis.subVectors(dest,base);
 const d=min(r1+r2-.0002,max(abs(r1-r2)+.001,axis.length()));
 axis.normalize();
 const h=(r1*r1-r2*r2+d*d)/(2*d);
 normal.copy(pole).addScaledVector(axis,-axis.dot(pole)).normalize();
 elbow.copy(base).addScaledVector(axis,h).addScaledVector(normal,sqrt(max(0,r1*r1-h*h)));
 from.subVectors(elbow,base).normalize();
 other.copy(base).addScaledVector(axis,d).sub(elbow).normalize();
 orient(a,ori.setFromUnitVectors(down,from));
 orient(b,ori.setFromUnitVectors(down,other));
 orient(c,end||ori)
}
export function createAthlete(cast,world,type,id,shade){
 const hero=type==='canada'||type==='mexico',boss=type==='boss';
 const a=instance(hero?cast.hero:boss?cast.boss:cast.marshal);
 const root=new T.Group(),body=new T.Group(),scale=bodyScale[boss?'boss':hero?'hero':'agent'];
 root.add(body);world.add(root);
 body.add(a.scene);body.scale.setScalar(scale);
 a.skin.material=a.skin.material.clone();
 a.skin.material.userData.keep=false;
 a.skin.material.onBeforeCompile=kitShader(hero?cast.hero:boss?cast.boss:cast.marshal);
 a.skin.material.customProgramCacheKey=()=> 'league-knit';
 const shadow=shade(root,0,0,1.62,1.12);
 const contacts=hero?[shade(root,0,0,.53,.81,.043),shade(root,0,0,.53,.81,.043)]:[];
 const orb=makeBall(body,cast,!hero,hero?.414:.465);
 const alt=hero?makeSpecial(body,cast):null;
 const spare=hero?makeSpecial(body,cast):null;
 if(alt)alt.scale.setScalar(1.13);
 if(spare)spare.scale.setScalar(.88);
 const limbs=['L','R'].map((side,i)=>{
  const [leg,knee,boot,arm,fore,hand]=['Thigh','Shin','Foot','Arm','Forearm','Hand'].map(key=>a.bones[key+side]);
  return {leg,knee,boot,arm,fore,hand,sign:i?1:-1,foot:vec(),shadow:contacts[i]}
 });
 return {...a,root,body,orb,alt,spare,shadow,limbs,hero,boss,scale,id,phaseOffset:id*5.17}
}
function kitShader(scene){let f;scene.traverse(n=>{if(n.isSkinnedMesh)f=n.material.onBeforeCompile});return f}

const base=vec(),goal=vec(),pole=vec(),headQ=quat(),tip=quat(),pelvisQ=quat(),chestQ=quat(),
      chest=vec(),target=vec(),shoulder=vec(),handTarget=vec(),aim=vec(),ankle=vec(),forward=vec(),up=vec(0,1,0);
export function animateAthlete(a,o,speed,phase,wind,shot,downed,time,reduced){
 const {hero,boss,root,body,limbs,bones:B,orb,spare,alt,scale}=a;
 const s=time+a.phaseOffset, breath=sin(3.39*s), run=smooth(speed/(hero?6.4:2.5)), fall=smooth(downed);
 const hug=o.hug||0,talk=o.talk||0,child=o.child?hug:0,loss=o.loss||0;
 const slide=o.slidePose||0, vault=hero&&!o.legacy&&o.vault>0?sin(PI*sat(o.vault/.29)):0;
 const ground=o.base||0,height=(o.y||0)-ground;
 const air=smooth(o.airPose??height*1.96), leap=smooth(((o.vy||0)+9)/18);
 const dodge=o.dash?sin(PI*sat(o.dash/(o.dashLength||.265))):0;
 const hurt=hero?sat(o.hurt||0):sat((o.flash||0)/(o.flashLength||.18));
 const sideHit=(o.hitSide||0)*hurt;
 const stagger=hero?0:smooth(sat((o.stun||0)*2))*(1-.56*hurt);
 const windup=wind>0?sat(hero?1-wind:wind):0;
 const after=shot>0?1-shot/.34:0;
 // A new wind-up can start before the last follow-through has finished.
 // Let the arm come back, then sweep through to the exact launch point.
 const release=wind>0?smooth((windup-.32)/.68):shot>0?1-smooth(after/.29):0;
 const drawBack=wind>0?smooth(windup/.59):0,cock=drawBack*(1-release);
 const follow=shot>0?smooth(after/.28)*(1-smooth((after-.28)/.56))*(1-smooth(windup/.6)):0;
 const angle=(o.angle||0)*(hero&&!o.hand?.83:1),facing=(hero?0:PI)+angle;
 // Step timing in body-sized units. A cutscene fixes the pace so its phase
 // can follow distance directly.
 const pace=(o.pace??speed)/scale,step=strideAt(pace,o.stride);
 const mid=phase-PI*step.plant,pitch=sin(mid),pulse=cos(mid),strideRun=run*(1-air)*(1-slide);
 // Feet reach a full step almost at once. Fading them in with speed made
 // slow runners and every defender skate.
 const walk=smooth(speed/.55)*(1-air)*(1-slide)*(1-fall);
 // Travel direction in the actor's own frame. Allow forward running and
 // sidesteps without turning either character's back away from the camera.
 forward.set(o.gaitX??o.vx,0,-(o.gaitS??o.vs)).applyAxisAngle(up,-facing);
 const side=hero?(o.localSide??o.vx)/7.42:forward.x/5.4;
 forward.divideScalar(max(.3,o.pace??speed)).clampLength(0,1);
 // Open the hips toward a sidestep, and the other way when backing off.
 const open=-.62*forward.x*(1-2*smooth((forward.z-.15)/.75))*run*(1-air)*(1-slide);
 const surge=(o.surge||0)*(1-air),bank=(o.sway||0)*(1-air);
 // A thrower with set feet steps through the ball. A runner keeps running.
 const settled=(hero?.45:1)*(1-run)*(1-air)*(1-slide)*(o.cinema?0:1);
 const back=shot>0&&wind<=0?smooth((after-.45)/.55):0;
 const brace=settled*(wind>0?drawBack:shot>0?1-back:0);
 const stepUp=settled*(wind>0?sin(PI*drawBack):sin(PI*back)*.6);
 const buckle=hero?0:sin(PI*fall);
 const hipY=.948-.228*child-.041*loss+breath*.009+(.036*pitch*pitch-.054)*strideRun-.187*dodge-(.14-.1*(1-leap))*air-.049*hurt-.18*fall-.3*buckle-.51*slide-.14*stagger-.05*brace;
 const weight=(.043*pulse*strideRun+sin(s*1.85)*.016*(1-run))*(hero?1:-1);
 const hipYaw=.151*pulse*strideRun+open+brace*(.3*release+.12*follow-.4*cock);
 const landing=o.land||0;
 const lean=o.cheer?-.107:(-.083*side-.36*dodge*(o.dx||0))*(hero?1:.87)-.1*bank-sideHit*.48+.22*slide;
 root.position.set(o.x,ground,-o.s);
 // Rest a knocked-out body on its side, not halfway through the road.
 const settle=hero?0:.055*sin(PI*sat(((o.fall||0)-.37)/.21));
 body.position.set(0,height+(hero?0:(.6*fall+settle)*scale),0);
 body.rotation.order='YXZ';
 body.rotation.set(-.43*fall,facing,fall*1.41*(o.hitSide||1)+.28*sideHit,'YXZ');
 B.Hips.position.set(weight,hipY-.12*landing,brace*(.06*cock-.13*release));
 pelvisQ.setFromEuler(euler.set(-.04,hipYaw,-.052*pulse*strideRun+lean*.34,'YXZ'));
 orient(B.Hips,pelvisQ);
 chest.copy(B.Chest.initial).applyQuaternion(pelvisQ).add(B.Hips.position);
 const twist=o.cheer?.037:(hero?-.115:-.042)-.203*pulse*run+.32*sideHit+.15*slide-.56*cock+.28*release+.69*follow+.19*hurt+.35*open;
 const tilt=-.066-.241*child-.118*hug-.093*loss-.197*run-.307*dodge+.14*cock-.185*follow+.221*hurt-.08*air-.12*landing+.97*slide-.21*(o.roofPose||0)-.33*stagger-.38*vault-.15*surge;
 chestQ.setFromEuler(euler.set(tilt,twist,lean+.024*breath+.116*cock-.102*follow,'YXZ'));
 orient(B.Chest,chestQ);
 if(a.keepsake){
  const {neck,tail}=a.keepsake;
  neck.position.set(tail?0:.216,tail?.555:.36,tail?0:.212).applyQuaternion(chestQ).add(chest);
  neck.quaternion.copy(chestQ);
  if(tail){
   tail.rotation.x=-.13-.62*run+.16*pulse*run;
   tail.rotation.z=.36+.072*breath+.26*pulse*run;
  }else neck.rotation.y+=.27;
 }
 headQ.setFromEuler(euler.set(.012*breath+.24*tilt-.14*hurt,twist*.24-(o.hand?0:angle)*.42+sin(s*1.42)*.066*(1-run),lean*.33,'YXZ'));
 if(o.cheer)headQ.setFromEuler(euler.set(-.091,.146,.071,'YXZ'));
 if(o.cinema){
  headQ.setFromEuler(euler.set(-.077-.29*loss-.27*child+.065*talk-.123*(o.nod||0),.148+.108*breath-.47*hug-.32*(o.listen||0),.127*hug+.044*breath+.142*(o.listen||0),'YXZ'));
 }
 orient(B.Head,headQ);
 if(B.Tie)angles(B.Tie,-.37*run+sin(time*21)*.21*run+.041*breath,.29*side,.11*pitch);
 if(B.Pony){
  angles(B.Pony,-.34*run+sin(phase*2)*.115*run+.041*breath+.23*air,-.18+.42*side,-.19*pulse*run);
  angles(B.Tail,-.28*run+.19*sin(phase*2-.76)*run-.084*breath+.32*air*(1-2*leap),-.57+.27*side,.31*sin(phase-.73)*run)
 }
 if(B.Eyes)B.Eyes.scale.y=1-.92*max(hurt,smooth((cos(s*1.77)-.988)*88));
 if(B.Brow)B.Brow.position.y=B.Brow.initial.y+cock*.012+hurt*.009+breath*.002+(o.cheer?.009:0);
 if(B.SmileL){
  const smile=o.cheer?1:follow*.38+run*.091;
  B.SmileL.position.y=B.SmileL.initial.y+.016*smile;
  B.SmileR.position.y=B.SmileR.initial.y+.024*smile
 }
 if(B.Jaw)angles(B.Jaw,-.018-.144*talk-.057*run-.094*follow-.128*hurt);
 a.skin.material.emissive.setRGB(hurt*.56,hurt*.085,hurt*.052);
 const shadowScale=1-.29*min(1,height*.65);
 a.shadow.scale.set(1.62*shadowScale*scale,1.13*shadowScale*scale,1);

 // Tuck at the top of a leap, then reach for the ground on the way down.
 const tuck=1-(2*leap-1)**2,reach=1-leap,lead=o.lead||1;
 for(const limb of limbs){
  const {leg,knee,boot,foot,shadow,sign:j}=limb;
  const u=(phase/TAU+(j>0?0:.5))%1;
  let heel=footTrack(u,foot,step)*walk*(forward.z>.3?-.3:1);
  const travel=foot.z*walk,wide=j*(.19-.044*run+.149*dodge),stand=.087*j*(1-walk),front=j===lead;
  foot.x=wide*cos(open)+stand*sin(open)-travel*forward.x;
  foot.z=stand*cos(open)-wide*sin(open)-travel*forward.z;
  foot.y=mix(.112,foot.y,walk);
  foot.y=mix(foot.y,front?.2+.2*leap+.22*tuck:.16+.13*leap+.2*tuck,air);
  foot.z=mix(foot.z,front?-.27-.1*leap-.06*tuck:.12+.45*leap,air);
  heel+=air*(front?.16*reach-.1*leap:-.25-.6*leap-.3*tuck);
  foot.z+=brace*(j<0?-.36:.2);foot.x+=j*.05*brace;
  if(j<0)foot.y+=.13*stepUp;else heel-=.5*brace*release;
  if(fall){foot.z+=j*.2*fall;foot.y+=(j>0?.2:.05)*fall}
  foot.y=mix(foot.y,j>0?.193:.106,slide)+vault*(j>0?.28:.13);
  foot.z=mix(foot.z,j>0?-.71:.42,slide)-vault*(j>0?.22:-.18);
  foot.x+=j*(.17*slide+.1*stagger);
  heel=mix(heel,.78,slide);
  base.copy(leg.initial).applyQuaternion(pelvisQ).add(B.Hips.position);
  pole.set(j*.217,0,-1).applyAxisAngle(up,open);
  tip.setFromEuler(euler.set(heel,open-j*.08,0,'YXZ'));
  chain(leg,knee,boot,base,foot,pole,.445,.409,tip);
  if(shadow){
   ankle.copy(foot).applyAxisAngle(up,body.rotation.y);
   shadow.position.x=ankle.x;shadow.position.z=ankle.z-.045;
   shadow.visible=foot.y+height<.294;
   const l=max(.18,1-(foot.y-.112+height)*3.9);
   shadow.scale.set(.56*l,.79*l,1)
  }
 }
 if(a.phone)a.phone.visible=!!o.greet;
 // Drive the hand and the held prop to exactly the simulation's launch centre.
 // The next tick already advances the released projectile by its flight velocity.
 const sway=sin(s*3.39)*.016;
 target.set(.583+.036*run*pitch,hipY+.206+.082*run*pulse+sway,-.201-.149*run*pitch);
 target.lerp(goal.set(.719,1.767-.81*slide,.281),drawBack);
 target.y-=.15*slide*(1-drawBack);
 aim.set(o.hand?.x??(hero?.41:-.36),o.hand?.y??(hero?1.62:boss?1.92:1.48),o.hand?-o.hand.s:hero?-.25:.32)
  .applyAxisAngle(up,-body.rotation.y).multiplyScalar(1/scale);
 target.lerp(aim,release);
 if(o.cheer)target.set(.532,1.826,-.285);
 orb.position.copy(target);orb.rotation.x=-.78+pitch*.17*run;
 orb.visible=!o.cinema&&!o.spec&&shot<=.08&&!downed;
 if(alt){alt.visible=!!o.spec&&shot<=.08;alt.position.copy(target);alt.rotation.x=.07+run*pitch*.27}
 if(spare){
  spare.visible=!o.spec&&o.food>0;
  spare.position.set(-.294,.057,.173).applyQuaternion(pelvisQ).add(B.Hips.position);
  spare.rotation.set(.087+.1*run*sin(2*phase),-.21,.223+.11*pitch*run);
 }
 for(const {arm,fore,hand,sign:j} of limbs){
  shoulder.copy(arm.initial).applyQuaternion(chestQ).add(chest);
  if(j>0){
   // Blend the grip offset once, along the same path as the ball.
   goal.set(.047,-.204,.156).lerp(other.set(-.094,-.30,.062),drawBack).lerp(other.set(.078,-.079,.275),release);
   handTarget.copy(target).add(goal);
   handTarget.lerp(goal.set(.055,1.357-.76*slide,-.702),follow);
   pole.set(.99,.04+.16*cock,.745-.33*follow);
   if(o.cheer){handTarget.set(.627,1.632,-.177);pole.set(1,.012,.53)}
   tip.setFromEuler(euler.set(1.13+1.126*(1-follow)-.63*release,-.232+.237*cock,-.18,'YXZ'))
  }else{
   handTarget.set(-.51,hipY-.007+sway+.121*run+.231*pulse*run,-.238-.383*pulse*run);
   handTarget.lerp(goal.set(-.61,1.407,-.541),cock);
   handTarget.lerp(goal.set(-.52,1.123,.147),follow);
   handTarget.x-=.21*air+.204*dodge;handTarget.y+=(.12+.2*reach)*air;
   handTarget.lerp(goal.set(-.46,.12,-.23),vault);
   pole.set(-.65,-.64,.95);
   if(o.cheer){handTarget.set(-.353,1.132,-.113);pole.set(-1,-.36,.79)}
   tip.setFromEuler(euler.set(.51+.938*run+.372*pulse*run,.13,-.131))
  }
  if(fall)handTarget.lerp(goal.set(j*.66,1.3+.1*j,-.24),fall*.75);
  if(o.cinema){
   handTarget.set(j*.41,hipY+.012+.043*breath,-.146);
   if(o.greet&&j===-1){
    const v=o.listen;
    handTarget.set(-.412+.129*v,1.012+.699*v+.018*breath,-.243+.092*v);
    tip.setFromEuler(euler.set(-1.38*v,.15,.32*v,'YXZ'));
    if(a.phone){
     a.phone.position.copy(handTarget).add(goal.set(.044,.064+.051*v,.009));
     a.phone.rotation.set(.23,.89+.59*v,-.27+.11*v,'YXZ');
    }
   }
   if(o.approach){
    handTarget.z-=j*.24*o.approach*pulse;
    handTarget.y+=.13*o.approach;
   }
   if(o.reachOut)handTarget.lerp(goal.set(j*.44,o.pair?1.04:1.275,-.54),o.reachOut);
   if(o.tag){
    if(j===1){
     handTarget.lerp(goal.set(.307,1.128,-.554),o.tag);
     tip.slerp(ori.setFromEuler(euler.set(.905,-.04,-.123,'YXZ')),o.tag);
    }else handTarget.lerp(goal.set(-.428,1.114,-.143),o.tag);
   }
   if(o.loss&&j===1)handTarget.set(.269,1.49-.44*loss,-.641);
   if(hug)handTarget.lerp(goal.set(j*(o.child?.202:.29),1.404-.42*child+j*.074,-.672),hug);
   if(o.greet&&j===-1)pole.set(-.92,-1,-.205);
   else pole.set(j,-.12-hug*.21,-.176);
  }
  chain(arm,fore,hand,shoulder,handTarget,pole,.345,.315,tip)
 }
}
