// Street dressing and route batches. These objects never participate in collisions.
import * as T from 'three';
const {sin,cos,PI,abs,max,min}=Math;
const TAU=PI*2;
const navy='#13263e',yellow='#ffc43f',oat='#fff1c5',red='#e73545';

export function makeAvenue(api){
 const {world,scene,cast,north,grp,shade,box,drum,oval,tube,row,signMat,decal,bake,paintTexture,geo,surface,unit,mat,litVertex,unlitVertex,rounded}=api;
 let seed=7177;const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const sets=new Map(),windows=[],glints=[],flags=[],batches=[],nodes=[];
 const decor=cast.props;
 const time={value:0},light={value:1};
 // Each tree instance has a different lean and phase. The base stays fixed.
 const foliage=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 foliage.onBeforeCompile=s=>{
  s.uniforms.breeze=time;
  s.vertexShader='uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float strength=smoothstep(2.7,8.1,position.y);
    float phase=breeze*1.96+instanceMatrix[3].z+position.z*.67;
    transformed.x+=strength*(.103*sin(phase)+.071*sin(.47*phase));
    transformed.y+=strength*.094*cos(phase*.82+position.x);
  `);
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 N=inverseTransformDirection(normal,viewMatrix);
    float rim=smoothstep(.0,.77,dot(N,normalize(vec3(.45,-.41,1.))));
    outgoingLight+=diffuseColor.rgb*(vec3(.63,.43,.107)*rim+.077);
    #include <opaque_fragment>
  `)
 };
 const sortByZ=(a,b)=>a.s-b.s;
 function prop(name,p,x=0,y=0,z=0,scale=1,ry=0,material=litVertex){
  const obj=decor.getObjectByName(name);
  if(!obj)throw Error('Missing scenery '+name);
  return geo(p,obj.geometry,material,x,y,z,scale,scale,scale,0,ry,0)
 }
 function place(name,x,y,s,scale=1,angle=0,material=litVertex){
  let a=sets.get(name);
  if(!a){a={name,material,instances:[]};sets.set(name,a)}
  const matrix=new T.Matrix4().makeRotationY(angle);
  matrix.scale(new T.Vector3(scale,scale,scale)).setPosition(x,y,-s);
  a.instances.push({matrix,s,x})
 }
 function compileBatches(){
  for(const {name,material,instances} of sets.values()){
   instances.sort(sortByZ);
   const make=(key,shadow)=>{
    const model=decor.getObjectByName(key);
    if(!model)return;
    const m=new T.InstancedMesh(model.geometry,material,instances.length);
    m.name=key+' • corridor';m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.frustumCulled=false;m.castShadow=shadow;m.receiveShadow=true;
    world.add(m);return m
   };
   const near=make(name,true),far=make(name+'Far',false);
   if(!near.geometry.boundingSphere)near.geometry.computeBoundingSphere();
   for(const item of instances){
    item.bounds=near.geometry.boundingSphere.clone().applyMatrix4(item.matrix);
    item.bounds.radius+=.36;item.level=-1;
   }
   batches.push({instances,near,far})
  }
 }
 function tree(x,s,h=7.5){
  if(!north)h*=1.09;
  place(north?'Spruce':'RoyalPalm',x,0,s,h/8,rand()*TAU,foliage)
 }
 // Separate the parallax of the interior from the sky reflected in the glass.
 const glass=new T.MeshBasicMaterial({map:cast.shops});
 glass.onBeforeCompile=s=>{
  s.uniforms.skyPlate={value:cast.sky};s.uniforms.winter={value:+north};
  s.vertexShader='varying vec3 eyeDir;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    eyeDir=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
   `);
  s.fragmentShader='varying vec3 eyeDir;uniform sampler2D skyPlate;uniform float winter;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    vec3 view=normalize(eyeDir);
    vec2 quadrant=floor(vMapUv*2.);
    vec2 local=fract(vMapUv*2.);
    vec2 interior=.5*(quadrant+clamp(local*.71+.145-vec2(view.z*.14,view.y*.126),.011,.989));
    float fres=pow(abs(view.z),3.);
    vec3 warm=texture2D(map,interior).rgb;
    vec3 reflected=texture2D(skyPlate,vec2(.53+view.z*.23,.44+view.y*.75)).rgb;
    diffuseColor.rgb=warm*(.8+winter*.43)+reflected*(.07+.21*fres)+vec3(.009,.018,.043);
   `)
 };
 // Windows in a single indexed draw to keep small stores cheap on phones.
 function windowPane(p,x,y,z,w,h,i){
  p.updateWorldMatrix(true,false);
  const point=new T.Vector3();
  const pane=[];
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
   point.set(x+(u-.5)*w,y+(v-.5)*h,-z).applyMatrix4(p.matrixWorld);
   pane.push(point.x,point.y,point.z,.5*((i&1)+.018+.964*u),.5*((i>>1?0:1)+.018+.964*v))
  }
  windows.push(pane)
 }
 function bakeWindows(){
  const p=[],uv=[],ids=[];
  for(const pane of windows){
   const id=p.length/3;
   for(let j=0;j<20;j+=5){p.push(pane[j],pane[j+1],pane[j+2]);uv.push(pane[j+3],pane[j+4])}
   ids.push(id,id+1,id+2,id,id+2,id+3)
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(ids);const m=new T.Mesh(geometry,glass);
  m.name='Shopfronts';world.add(m)
 }
 function shop(p,len,height,index,side){
  const i=index%4;
  for(let j of [-1,1]){
   const x=j*len*.31;
   windowPane(p,x,1.618,-.291,1.495,1.431,i);
   if(height>5.22&&(index+j)%3!==0)windowPane(p,x,4.221,-.249,1.17,1.35,(3+i)%4);
   if(north){
    for(let k of [-1,1])box(p,'#7b503e',x+.979*k,1.572,-.31,.26,1.841,.117);
    box(p,'#ffcf74',x,2.544,-.313,1.937,.054,.109)
   }else{
    for(let v of [1.17,2.13])box(p,'#286262',x,v,-.312,1.507,.048,.052);
   }
   if(index%2===0&&height>5.32){
    for(let v of [-1,1]){
     box(p,north?'#493b38':'#20676c',x+v*.833,4.212,-.123,.293,1.77,.11);
     for(let k=-4;k<=4;k++)box(p,north?'#835645':'#007f7c',x+v*.833,4.212+.164*k,-.187,.273,.061,.047,-.44)
    }
   }
  }
  // Service hatches, drain pipes, stacked cornices and recessed door lights.
  const c=north?'#4c3027':'#64373a';
  const h=len*.45;
  box(p,c,0,.11,-.109,len,.18,.226);
  if(!north){
   for(let y of [.31,.544,height-.21])box(p,'#ecc599',0,y,-.09,len,.07,.139);
   if(height>5.22)box(p,'#ffe2ad',0,3.31,-.121,len,.133,.247)
  }
  tube(p,navy,h,.08,-.187,h,height+.1,-.187,.093);
  for(let y=.463;y<height;y+=1.396)box(p,c,h,y,-.168,.13,.068,.196);
  const sign=index%3;
  box(p,navy,0,2.02,-.31,.898,.488,.071);
  box(p,'!#ffe5a6',0,2.02,-.358,.796,.375,.033);
  for(const x of [-.226,.226])box(p,c,x,2.02,-.38,.049,.475,.033);
  if(sign===2){
   const w=len*.377;
   for(let k of [-1,1])box(p,navy,w*k,3.121,-.433,.057,.171,.76);
   box(p,north?'#542e29':'#006859',0,3.028,-.641,len*.873,.25,.373);
   box(p,north?'!#ffbb82':'!#68ffe1',0,2.968,-.831,len*.821,.067,.056)
  }
  if(height>4.8&&sign===0){
   box(p,'#ded3bd',-.11*len,height-.764,-.341,1.29,.765,.603);
   for(let i=0;i<8;i++)box(p,'#81726e',-.11*len,height-1.03+i*.07,-.648,1.191,.038,.034)
  }
 }
 // Each festoon is one continuous cable. The perforated paper and triangular
 // hockey pennants below it share a single deforming vertex buffer.
 function string(p,height,span,slope,at){
  const n=19;const y=x=>height+1.49*(x/span)**2;
  const palette=north?['#ec2738','#e1f6ff','#1688a1','#fff8dc']:['#f63876','#05bdaa','#ffcc35','#ff6140','#4884ec','#ffedde'];
  for(let i=0;i<n;i++){
   const x=span*(i*2/n-1),end=x+2*span/n,mid=(x+end)*.5;
   tube(p,'#302338',x,y(x),x*slope,end,y(end),end*slope,.025,1,4);
   if(i%2===0){
    drum(p,navy,x,y(x)-.091,x*slope,.069,.156,.069,6);
    oval(p,'!#fff3a2',x,y(x)-.221,x*slope,.138,.168,.143);
    glow(x,y(x)-.22,at+x*slope,.77,'#ffb750',.59)
   }
   const width=north?.651:.653;
   flags.push({x:mid,y:y(mid)-.015,slope:(y(end)-y(x))/(end-x),z:-at-mid*slope,skew:slope,width,col:new T.Color(palette[(i+Math.floor(at*.31))%palette.length])})
  }
 }
 function stitch(){
  const pos=[],uv=[],cols=[],ids=[];
  for(const f of flags){
   const off=pos.length/3;
   for(let j=0;j<=4;j++)for(let i=0;i<=3;i++){
    const u=i/3,v=j/4;
    const x=(u-.5)*f.width*(north?(1-.991*v):1);
    pos.push(f.x+x,f.y+f.slope*x-(north?.656:.581)*v,f.z-x*f.skew+.051*v*sin(f.x+x*7.81));
    cols.push(f.col.r,f.col.g,f.col.b);uv.push(u,v);
    if(i&&j){const k=off+j*4+i;ids.push(k-4,k-5,k,k-5,k-1,k)}
   }
  }
  const geo=new T.BufferGeometry();
  for(const [key,a,n] of [['position',pos,3],['uv',uv,2],['color',cols,3]])geo.setAttribute(key,new T.Float32BufferAttribute(a,n));
  geo.setIndex(ids);
  const banner=new T.ShaderMaterial({uniforms:{clock:time,north:{value:+north},haze:{value:scene.fog.color}},
   vertexColors:true,side:T.DoubleSide,
   vertexShader:`varying vec2 tex;varying vec3 col;varying float d;uniform float clock;
    void main(){
     vec3 pt=position;
     float a=clock*4.+pt.x*1.717+pt.z*.53;
     float wave=sin(a)+.51*sin(a*1.64+uv.y*2.41);
     pt.z+=uv.y*(.132*wave+.039);
     pt.x+=uv.y*.061*cos(a*.65);
     pt.y+=uv.y*.057*wave;
     vec4 mv=modelViewMatrix*vec4(pt,1.);
     d=-mv.z;col=color*(1.0+wave*.19-.121*uv.y);tex=uv;
     gl_Position=projectionMatrix*mv;
    }`,
   fragmentShader:`varying vec2 tex;varying vec3 col;varying float d;uniform vec3 haze;uniform float north;
    void main(){
     vec2 p=abs(tex-.5);
     vec3 ink=col;
     if(north<.5&&d<58.){
       float lace=length(fract(tex*7.)-.5);
       if(tex.y>.893+.047*cos(tex.x*31.416))discard;
       if((p.x>.344||abs(tex.y-.8)<.071)&&lace<.245)discard;
       if((p.x+p.y<.126)||(abs(p.x-.22)+abs(p.y-.121)<.078))discard;
       if(abs(p.x+p.y-.17)<.025||tex.y<.076)ink=mix(ink,vec3(1.,.8,.36),.64);
     }else if(north>.5&&tex.y<.13)ink=vec3(.98,.88,.69);
     gl_FragColor=vec4(mix(ink,haze,1.-exp(-.000266*d*d)),1.);
     #include <colorspace_fragment>
    }`
  });
  const m=new T.Mesh(geo,banner);m.name='Festival';world.add(m)
 }
 // One draw for all the light halos, with a depth test on the light centres.
 function glow(x,y,s,size,color,strength=1,mode=0){
  glints.push({x,y,s,size,c:new T.Color(color),strength,mode})
 }
 function buildGlows(){
  const pos=[],rgb=[],sizes=[],control=[];
  for(const f of glints){
   pos.push(f.x,f.y,-f.s);rgb.push(f.c.r,f.c.g,f.c.b);sizes.push(f.size);
   control.push(f.strength,f.mode)
  }
  const geo=new T.BufferGeometry();
  for(const [key,a,n] of [['position',pos,3],['size',sizes,1],['color',rgb,3],['control',control,2]])geo.setAttribute(key,new T.Float32BufferAttribute(a,n));
  const m=new T.ShaderMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{clock:time,motion:light,pixels:{value:innerHeight}},
   vertexShader:`uniform float clock,motion,pixels;attribute float size;attribute vec2 control;varying vec3 c;
    void main(){
     vec4 p=modelViewMatrix*vec4(position,1.);
     float d=-p.z;
     float pulse=.49+.51*sin(clock*10.+control.y*3.1415926);
     float gain=control.x*mix(1.,mix(.68,pulse,motion),step(.5,control.y));
     c=color*gain*smoothstep(.6,2.,d)*(1.-smoothstep(28.,72.,d));
     gl_PointSize=clamp(pixels*size/max(d,1.),1.,172.);
     p.z+=.12;gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`varying vec3 c;
    void main(){
     float r=length(gl_PointCoord-.5)*2.;
     float q=max(0.,1.-r);
     gl_FragColor=vec4(c,q*q*q*.47+q*q*.086);
     #include <colorspace_fragment>
    }`
  });
  const mesh=new T.Points(geo,m);mesh.name='Practical lights';nodes.push(m);world.add(mesh)
 }
 function landmark(x,s,name,bottom,palette,wide=3.96,y=5.445){
  const g=row(s,9),rot=x>0?-.37:.37;
  const art=signMat(name+' / landmark',null,oat,1,true,(ctx,W)=>{
   const [neon,accent,back]=palette;
   ctx.scale(W/512,W/512);
   ctx.translate(256,252);
   const bar=(x1,y1,x2,y2,color,w)=>{
    ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=w;ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()
   };
   ctx.lineCap='round';ctx.lineJoin='round';
   ctx.save();
   ctx.rotate(-.09);
   ctx.beginPath();ctx.roundRect(-218,-114,436,258,56);ctx.fillStyle='#0a1226';ctx.fill();
   ctx.strokeStyle='#261e35';ctx.lineWidth=19;ctx.stroke();
   ctx.strokeStyle=neon;ctx.lineWidth=7;ctx.stroke();
   ctx.beginPath();ctx.arc(0,-87,124,0,TAU);ctx.fillStyle=back;ctx.fill();ctx.lineWidth=11;ctx.strokeStyle='#11182b';ctx.stroke();
   ctx.strokeStyle=accent;ctx.lineWidth=6;ctx.stroke();
   const sun=ctx.createLinearGradient(0,-199,0,-52);sun.addColorStop(0,'#ffe852');sun.addColorStop(1,'#fa3565');
   ctx.beginPath();ctx.arc(0,-108,82,0,TAU);ctx.fillStyle=sun;ctx.fill();
   for(let i=0;i<6;i++)bar(-87,-132+i*14,87,-132+i*14,back,2+i*.77);
   if(north){
    for(const j of [-1,1]){
     ctx.beginPath();ctx.moveTo(-109,-58);ctx.lineTo(j*42,-168);ctx.lineTo(j*70,-113);ctx.lineTo(109,-58);
     ctx.fillStyle='#124962';ctx.fill();ctx.strokeStyle='#fcf4cd';ctx.lineWidth=4;ctx.stroke();
    }
   }else{
    for(const j of [-1,1]){
     const x=53*j,h=j>0?-112:-144;
     bar(j*76,-53,x,h,'#071a2f',9);ctx.strokeStyle='#071a2f';ctx.lineWidth=9;
     for(let i=-2;i<=2;i++){
      ctx.beginPath();ctx.moveTo(x,h);ctx.quadraticCurveTo(x+i*21,h-41+abs(i)*9,x+i*27,h-29+abs(i)*19);ctx.stroke()
     }
    }
   }
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='127px Brush';ctx.shadowBlur=18;
   ctx.shadowColor=neon;ctx.lineWidth=28;ctx.strokeStyle='#090f24';ctx.strokeText(name,0,11,451);
   ctx.lineWidth=9;ctx.strokeStyle=neon;ctx.strokeText(name,0,11,451);
   ctx.fillStyle='#fff4d4';ctx.fillText(name,0,11,451);
   ctx.shadowColor=accent;ctx.fillStyle=accent;ctx.font='47px Cond';ctx.fillText(bottom,0,91,281);
   for(let j of [-1,1])for(let i=0;i<3;i++)bar((147+i*15)*j,109,(156+i*15)*j,77,accent,6);
   ctx.restore()
  });
  const pole=Math.sign(x)*(api.journey&&abs(x)>13?17.22:9.57);
  box(g,navy,pole,y*.5,.45,.136,y,.154);
  for(let k of [-.571,.57])box(g,navy,(x+pole)*.5,y+k,.489,abs(x-pole)+.33,.105,.134,0,0);
  surface(g,art,x,y,0,wide,wide,0,rot,-.035);
  for(let i of [-1,1])glow(x+i*.27*wide,y+.31,s-.62,wide*.83,palette[0],.24);
  bake(g)
 }
 function canopy(parent,variant){
  const c=prop('Canvas',parent);
  let m=canopies[variant%4];
  if(!m){
   const g=c.geometry.clone(),col=g.attributes.color;
   g.userData.keep=false;
   const tint=new T.Color(['#ed2747','#009581','#f29c1f','#007a99'][variant%4]);
   for(let i=0;i<col.count;i++)if(col.getX(i)>.6&&col.getY(i)<.17)col.setXYZ(i,tint.r,tint.g,tint.b);
   canopies[variant%4]=m=g
  }
  c.geometry=m
 }
 const canopies=[];
 function cart(root,x,s){
  if(north){prop('Lumber',root);return}
  const index=Math.floor(s*.23)%4;
  prop('Fruteria',root);canopy(root,index);
  decal(root,'2 × 1','#164439','#FFF1C4',0,.53,-.764,1.16,.48)
 }
  function mill(side,s,len,index){
  const p=row(s,16),x=side*18.74;
  box(p,'#763e30',x,3.73,0,7.49,7.49,len+.43);
  for(let j=0;j<16;j++){
   const z=(j/16-.5)*len;
   box(p,'#9c5643',side*14.976,3.76,z,.144,7.44,.121);
   if(j%4===0){
    box(p,navy,side*14.86,3.425,z,.193,6.85,.31);
    box(p,'#e3ae60',side*14.78,1.21,z,.199,1.24,.36)
   }
  }
  const trim='#535c69',roof='#dae6e7';
  box(p,trim,x,7.49,0,8.61,.365,len+.58,0,0,side*.123);
  box(p,roof,x,7.771,0,8.72,.23,len+.684,0,0,side*.123);
  for(let j of [-1,1]){
   const z=j*len*.236;
   box(p,navy,side*14.831,5.274,z,.144,1.579,len*.416);
   box(p,'!#ffbb6a',side*14.74,5.274,z,.031,1.36,len*.388);
   for(let k=-2;k<=2;k++)box(p,navy,side*14.69,5.27,z+k*len*.069,.068,1.42,.094);
   box(p,navy,side*14.69,5.27,z,.071,.091,len*.39)
  }
  if(index%3===0){
   for(const j of [-1,1]){
    drum(p,'#753526',side*17,8.83,j*1.5,.906,7.38,.906,12,.651);
    for(let y of [10.56,11.91,12.34])drum(p,roof,side*17,y,j*1.5,.79,.31,.79);
    drum(p,'!#ff403d',side*17,12.56,j*1.5,.21,.166);
    glow(side*17,12.75,s+j*1.5,2.41,'#ff4212',.76,1)
   }
  }
  if(index%2===0){
   const g=row(s-1.74,8);
   for(let k=0;k<4;k++)box(g,k%2?oat:navy,side*9.45,.394+k*.568,0,.124,.57,.112);
   box(g,navy,side*9.45,2.58,0,1.46,1.46,.104,0,0,.785);
   box(g,yellow,side*9.45,2.58,-.065,1.338,1.338,.068,0,0,.785);
   for(const v of [-1,1])drum(g,navy,side*9.45+.206*v,2.417,-.119,.329,.074,.329,12,1,PI*.5);
   drum(g,navy,side*9.45,2.792,-.119,.326,.074,.326,12,1,PI*.5);bake(g)
  }
  bake(p)
 }
 function promenade(){
  // Corrugated mill sheds on a setback. Loose timber and trailers stay on the verge.
  if(north){
   for(let side of [-1,1]){
    for(let i=0;i<6;i++)mill(side,86+i*12.32,12.28,i);
    for(let s of [79.1,104.71,127.94,148.5]){
     const p=row(s);
     drum(p,navy,side*9.143,3.726,0,.163,7.452);
     box(p,navy,side*9.143,7.137,0,1.411,.936,.236);
     for(let i=0;i<3;i++)for(let j=0;j<2;j++){
      box(p,'!#fff4d9',side*9.143+(i-1)*.432,6.94+.41*j,-.129,.355,.314,.09);
     }
     glow(side*9.14,7.1,s-.35,5.88,'#ffd28d',.68);bake(p)
    }
   }
  }else{
   for(let side of [-1,1])for(let i=0;i<6;i++){
    // Rows of low, pastel holiday apartments with lit balconies.
    const p=row(38+36*i,24),x=side*(20+rand()*7),h=10+rand()*9;
    const c=['#ef987a','#e6c197','#4a8b91'][i%3];
    box(p,c,x,h*.5,0,7,h,8.6);
    box(p,oat,x,h,0,7.43,.37,8.97);
    for(let y=6.61;y+.9<h;y+=2.253){
     box(p,'#663b50',x,y,0,7.85,.16,9.39);
     for(let j=-2;j<=2;j++){
      box(p,rand()>.66?'!#feb464':'#414065',x-side*3.511,y+.9,1.59*j,.05,1.444,1.131);
      box(p,rand()>.63?'!#fa9556':'#414065',x+j*1.303,y+.877,-4.312,1.02,1.466,.063)
     }
    }
    bake(p,false)
   }
  }
 }
 function build(){
  if(api.journey){
   if(north){
    const red=['#d61933','#ffeb9c','#1d3151'],blue=['#67f6fd','#faf4fa','#213549'];
    landmark(-7.51,17.5,'Maple','R I D G E',red,4.71,5.36);
    landmark(7.76,38.3,'Diner','O P E N',blue);
    landmark(-15.25,88,'Arena','H O C K E Y',red,4.65);
    landmark(15.25,122,'Ice','R I V E R',blue,4.27);
    landmark(7.74,238,'Mill','T I M B E R',red);
    landmark(15.25,310,'Lodge','M A P L E',blue);
    landmark(-8.04,351,'Ranger','P A R K',red);
    landmark(-15.25,480,'Timber','S A W M I L L',blue);
    for(let j=0;j<89;j++){
     const s=2+j*4.65;
     for(let k of [-1,1])if(rand()<.64)tree(k*(23+rand()*16),s,12+rand()*10);
    }
   }else{
   const warm=['#fe4579','#66fff1','#132542'],cool=['#03cdd5','#ffd681','#092a48'];
   landmark(-7.51,17.5,'Las Palmas','H O T E L',warm,4.712,5.366);
   landmark(7.76,38.3,'La Luna','C A N T I N A',cool);
   landmark(-15.25,88,'Mercado','2   ×   1',cool,4.65);
   landmark(15.25,122,'Hotel Sol','L A S   P A L M A S',warm,4.27);
   landmark(-7.7,192,'Agua','F R E S C A',cool,4.3);
   landmark(7.74,238,'Cine','P A L M A S',warm);
   landmark(15.25,310,'Canal','R I V E R A',cool);
   landmark(-8.04,351,'Sierra','M I R A D O R',warm);
   landmark(15.25,480,'Río','A G U A',cool);
   }
   bakeWindows();stitch();compileBatches();return;
  }
  promenade();
  // Low rooflines let palms and the distant hotel towers break the skyline.
  for(let side of [-1,1]){
   for(let i=0;i<23;i++){
    const s=2+i*8.2;
    if(north){
     tree(side*((s>79&&s<158?21:12)+rand()*9),s,7+rand()*10);
     if(i%3===1)tree(side*25,s+2.9,13+rand()*8)
    }else{
     if(i%2===1)tree(side*(12+rand()*7),s,10+rand()*6);
     if(i%3===1&&s<90)place('Citrus',side*9.62,.11,s+1.95,.88,side*1.49)
    }
    if(i%2===1){
     const x=side*9.12;
     glow(x,2.91,s,2.46,north?'#ff944a':'#ffb355',.21)
    }
   }
   for(const s of [167.7,180.2,197.3,214.3,232.9])place('Inspection',side*10.79,0,s,1,0);
   if(north){
    for(const s of [92.3,114.5,135,151.81]){place('LogTruck',side*11.996,0,s+side*1.74,1.01,side===1?PI+.22:-.215)}
    for(const s of [107,123,129,141,156])place('Lumber',side*10.42,.1,s,1,PI*.5)
   }else{
    for(let s=93;s<147;s+=4.8){
     place('Citrus',side*9.89,.121,s+side*.593,1.08,PI*.5);
     if(s<119){
      place('Fruteria',side*10.711,.118,s,1,PI*.5);
      place('Canvas',side*10.711,.118,s,1,PI*.5)
     }
    }
   }
  }
  const warm=['#fe4579','#66fff1','#132542'],cool=['#03cdd5','#ffd681','#092a48'];
  if(north){
   landmark(-7.59,17.6,'Pine Ridge','L O D G E',cool,4.36,5.39);
   landmark(7.51,44,'Frost','S K I   I N N',warm,4.04,5.5);
   landmark(-7.82,91,'Timber','Y A R D',cool,4.5,5.5)
  }else{
   landmark(-7.51,17.5,'Las Palmas','H O T E L',warm,4.712,5.366);
   landmark(7.76,38.3,'La Luna','C A N T I N A',cool);
   landmark(-7.65,88,'Mercado','2   ×   1',cool,4.65);
   landmark(7.43,121,'Hotel Sol','L A S   P A L M A S',warm,4.27)
  }
  bakeWindows();stitch();compileBatches()
 }
 const clip=new T.Frustum(),pv=new T.Matrix4();
 function update(t,p,fast,reduced,pixels,lightweight){
  time.value=reduced?0:t;light.value=+!reduced;
  for(const n of nodes)n.uniforms.pixels.value=pixels;
  // The HD comparison has a fixed forward view and no free camera.
  const eye=api.cam,street=Math.floor(p.s*.5)*2;
  if(eye)clip.setFromProjectionMatrix(pv.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
  const high=api.c?.graphics==='High',detail=fast?14:lightweight?18:high?38:25;
  const reach=fast?56:lightweight?74:92;
  for(const b of batches){
   let changed=false;
   for(const item of b.instances){
    // The former test used only the length of the street. It sent whole
    // forests behind the camera or 40 m to one side through both passes.
    const ds=item.s-p.s,dx=item.x-p.x,d2=ds*ds+dx*dx;
    let level=0;
    if(!eye){
     if(item.s>=street-11&&item.s<=street+reach)level=b.far&&item.s>street+(fast?16:lightweight?25:37)?2:1;
    }else if(abs(ds)<=reach&&(d2<18*18||clip.intersectsSphere(item.bounds))){
     level=b.far&&d2>detail*detail?2:1;
    }
    if(level!==item.level){item.level=level;changed=true}
   }
   if(!changed)continue;
   b.near.count=0;if(b.far)b.far.count=0;
   for(const {level,matrix} of b.instances){
    if(!level)continue;
    const m=level===2?b.far:b.near;
    m.setMatrixAt(m.count++,matrix)
   }
   for(const m of [b.near,b.far])if(m){
    m.visible=m.count>0;
    if(m.visible)m.instanceMatrix.needsUpdate=true
   }
  }
 }
 return {tree,shop,string,cart,glow,build,buildGlows,update}
}
