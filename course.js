import {clamp} from './settings.js';

export const finish=728, forkStart=70, forkEnd=139, median=5.1, dropAt=178, trigger=145;
export const split=258, merge=338, summit=5.6, firstStop=206;
// The second fork has a single sloping roof, high on the ramp side.
export const roofPitch=.235,roofCentre=3.42;
export const roofTop=x=>roofCentre-clamp(x,-median,median)*roofPitch;
export const channel=420, bank=508, secondStop=532, gapStart=564, gapEnd=567.2;
export const gateAt=finish-71, thirdStop=gateAt+3, court=finish-38, finalGate=finish-7;
export const courtLimit=finish-19.6;
export const stops=[firstStop,secondStop,thirdStop];
export const routes=[[forkStart,forkEnd],[split,merge],[channel,bank]];
export const routeNames=north=>north?['Main Street','Frozen River','Log Walk','Mill Road','Saw Shed','Snowbanks']:['Market','Riverbed','Rooftops','Canal Road','Aqueduct','Floodway'];
export const inGap=(s,c)=>c.gap&&c.damage&&s>gapStart&&s<gapEnd;
export function sectionsFor(north){
  const [left,right,high,low,tunnel,stream]=routeNames(north);
  // Keep the original jump menu IDs usable in earlier exports.
  return [
    ['Start',0,0],['First defender',12,0],['Fork',50,0],[left,76,-10.7],
    [right,76,10.7],['Rejoin',135,9],[north?'Syrup drop':'Burrito drop',149,0],
    [north?'Lake ice':'Underpass',190,0],['Ambush',214,0],['First checkpoint',200,0],
    ['Second fork',235,0],[high,264,-10.7],[low,264,10.7],['High lookout',304,-10.7],
    ['Bullseyes',gateAt-26,0],['Third checkpoint',gateAt+.9,0],['Commissioner',court-6,0],['Final gate',finish-18,0],
    ['Animal crossing',342,0],['Low bridge',374,0],['Third fork',401,0],
    [tunnel,425,-10.7],[stream,426,10.7],['Second checkpoint',514,0],
    [north?'Ice break':'River jump',540,0],['Far bank',572,0],['Last slide',601,0]
  ];
}
export const sections=sectionsFor(false);
// Metres above the street. Physics, camera, scenery and aiming share the same grade.
export function groundAt(x,s){
  return x< -median?clamp(Math.min((s-260)/17,(336-s)/17),0,1)*summit:0;
}
export function gradeAt(x,s){
  return (groundAt(x,s+3)-groundAt(x,s-3))/6;
}
// The first four columns give the home spot, role and range of the HD patrol.
// Tier 1 and tier 2 add independent opponents. Keep IDs stable across difficulty changes.
const regulars=[
  [-2.5,33,'Scout'],[4.8,52,'Guard'],[-11.1,105,'Guard'],[10.6,98,'Scout'],
  [-8.6,137,'Scout'],[7.7,143,'Guard'],
  [-4.6,157,'Charger'],[4.4,165,'Scout'],[-2.9,182,'Guard'],[4.8,188,'Sniper'],[-3,199,'Charger'],
  [3.6,227,'Charger'],[-3,242,'Sniper'],[-10.3,299,'Scout'],[10,313,'Charger'],
  [-10.3,328,'Guard'],[11.4,273,'Guard'],[3.8,gateAt-22,'Guard'],[-3.8,gateAt+19,'Guard']
];
const reinforcements=[
  [3.7,29,'Guard'],[-4.6,61,'Scout'],[8.7,84,'Guard'],[-14,108,'Scout'],[13.7,121,'Charger'],
  [3,151,'Scout'],[-5.7,168,'Guard'],[2.9,181,'Charger'],[-3.4,192,'Sniper'],
  [-3.1,216,'Guard'],[5.5,252,'Sniper'],[-9.4,271,'Guard'],[13.2,301,'Scout'],
  [8,333,'Guard'],[-4.7,gateAt-16,'Scout'],[4.6,gateAt+14,'Scout']
];
const swarm=[
  [-5.2,12,'Guard'],[.1,19,'Scout'],[6.1,40,'Charger'],[-2.2,48,'Sniper'],
  [-8.9,65,'Guard'],[12.1,74,'Sniper'],[-10,79,'Scout'],[-8.55,98,'Guard'],
  [8.5,112,'Sniper'],[-11.2,126,'Charger'],[12.6,132,'Scout'],
  [-1.8,148,'Sniper'],[5.2,155,'Guard'],[1.2,160,'Charger'],[-2,162,'Scout'],
  [6.3,172,'Sniper'],[-.3,175,'Scout'],[1,184,'Guard'],[-5.5,186,'Scout'],[.9,197,'Sniper'],
  [3.9,211,'Charger'],[-1.6,220,'Scout'],[-4.6,236,'Charger'],[6,240,'Guard'],
  [-8,256,'Scout'],[-13.6,275,'Sniper'],[12.7,262,'Charger'],[8,285,'Guard'],
  [-10,291,'Charger'],[-14.1,309,'Scout'],[7.9,306,'Scout'],[13.1,318,'Sniper'],
  [-12.1,323,'Scout'],[-6.6,341,'Charger'],[7.1,345,'Guard'],
  [5.8,gateAt-29,'Sniper'],[-1.5,gateAt-25,'Scout'],[-5.1,gateAt-9,'Guard'],
  [-2.8,gateAt+11,'Sniper'],[4.8,gateAt+27,'Guard']
];
regulars.push(
 [4.1,356,'Charger'],[-3.1,374,'Scout'],[3.3,386,'Guard'],[-4.2,408,'Sniper'],
 [-10,428,'Scout'],[10,436,'Guard'],[-11.4,459,'Charger'],[12.5,482,'Sniper'],
 [-9.6,497,'Guard'],[1,516,'Scout'],[-4,544,'Charger'],
 [4,582,'Guard'],[-2.7,598,'Scout'],[5.7,614,'Charger']
);
reinforcements.push(
 [-5.4,353,'Scout'],[2.3,365,'Sniper'],[-5,389,'Guard'],[4,401,'Scout'],
 [8.6,422,'Scout'],[-14,449,'Guard'],[8,464,'Charger'],[-13,477,'Sniper'],
 [9.2,499,'Charger'],[-6.9,525,'Guard'],[5.4,548,'Sniper'],[-5.2,578,'Scout'],
 [2.8,588,'Charger'],[-4.4,610,'Guard']
);
swarm.push(
 [2.3,349,'Guard'],[-4,361,'Charger'],[6.4,370,'Sniper'],[1.8,377,'Scout'],
 [-4.1,382,'Charger'],[6,390,'Scout'],[-1.2,403,'Scout'],[5.4,413,'Charger'],
 [-12.2,414,'Guard'],[12.2,427,'Scout'],[-7.1,432,'Charger'],[13,442,'Sniper'],
 [-8.3,449,'Scout'],[11,454,'Charger'],[-14,462,'Guard'],[13,464,'Scout'],
 [-10.2,474,'Guard'],[9,478,'Charger'],[14.5,487,'Guard'],[-12.1,491,'Scout'],
 [12,505,'Sniper'],[-7.7,506,'Charger'],[5.8,513,'Charger'],[-5,520,'Sniper'],
 [5.2,529,'Scout'],[2.4,538,'Sniper'],[-2.2,549,'Guard'],[1,575,'Guard'],
 [-5,587,'Sniper'],[6.3,598,'Charger'],[3.5,603,'Scout'],[-2.1,607,'Guard'],
 [1.5,616,'Charger'],[-4,626,'Guard'],[5.1,640,'Scout']
);
const ranges={Scout:1.49,Guard:1.66,Charger:2.3,Sniper:1.4,Commissioner:4.95};
export const spawns=[...[regulars,reinforcements,swarm].flatMap((rows,tier)=>
 rows.map(([x,s,role])=>[x,s,role,ranges[role],tier])),[0,finalGate-5,'Commissioner',4.95,0]];
export const walls=[
 // type, x, s, width, depth, height, bottom clearance
 ['car',6.5,15,2.15,4.88,2.2],['stall',-6.7,18,3.31,1.64,2.81],
 ['rail',-.8,23,7,.48,.864],['crate',-4.5,30,1.42,1.42,1.34],
 ['crate',2,36.8,1.42,1.42,1.34],['car',-6,44,2.15,4.88,2.2],
 ['island',0,(forkStart+forkEnd)/2,2*median,forkEnd-forkStart,6.8],
 ['stall',-7.2,80,3.31,1.64,2.81],['low',-11.1,87,9.98,.54,.92],
 ['crate',-13.8,101,1.42,1.42,2.69],['crate',-8.3,105,1.42,1.42,1.34],
 ['awning',-11.4,117,6.7,2.85,4.3,1.26],['stall',-7.1,128,3.31,1.64,2.81],
 ['car',13.8,95,2.15,4.88,2.2],['crate',7.9,107,1.42,1.42,1.34],
 ['low',12.9,128,5,.54,.75],['crate',-7.5,149,1.42,1.42,2.69],
 ['stall',-6.75,193,3.31,1.64,2.81],['car',7.05,198,2.15,4.88,2.2],
 ['crate',5.2,222,1.42,1.42,1.34],['stall',-5.1,230,3.31,1.64,2.81],
 ['crate',-1.5,239,1.42,1.42,1.34],['car',6.4,246,2.15,4.88,2.2],
 ['low',0,251,6,.54,.93],
 ['island',0,(split+merge)/2,2*median,merge-split,roofTop(-median)],
 ['low',-10.6,284,10.94,.53,.87],['crate',-14.2,293,1.42,1.42,2.69],
 ['crate',-7.3,303,1.42,1.42,1.34],['low',-12.3,315,7.4,.53,.88],
 ['car',8.3,272,2.15,4.88,2.2],['crate',13.8,283,1.42,1.42,2.69],
 ['awning',9.9,293,7.4,2.85,4.3,1.26],['car',14,306,2.15,4.88,2.2],
 ['crate',8.2,321,1.42,1.42,2.69],['stall',14,329,3.31,1.64,2.81],
 ['crate',-6.35,359,1.42,1.42,2.69],['crate',6.2,377,1.42,1.42,1.34],
 ['beam',0,394,18,2.6,4.65,1.3],
 ['pier',0,(channel+bank)/2,2*median,bank-channel,4.25],
 ['beam',-10.8,441,11.4,3.35,4.9,1.3],['crate',-14.2,454,1.42,1.42,1.34],
 ['low',-10.8,466,11.4,.62,.84],['beam',-10.8,487,11.4,3.35,4.9,1.3],
 ['low',10.8,449,11.4,.63,.89],['beam',10.8,470,11.4,2.8,4.72,1.3],
 ['low',11,493,11.2,.58,.85],['crate',5.2,524,1.42,1.42,1.34],
 ['crate',-6,541,1.42,1.42,2.69],['crate',6,581,1.42,1.42,1.34],
 ['crate',-6,605,1.42,1.42,2.69],['beam',0,620,18,2.6,4.65,1.3],
 ['crate',-3.8,gateAt-27,1.42,1.42,2.69],['rail',4.7,gateAt-15,5.7,.48,.85],
 ['crate',-6,gateAt+15,1.42,1.42,1.34],['crate',6,gateAt+22,1.42,1.42,1.34]
];
// Leading face, allowing for the runner's radius.
const roof=walls.find(([type])=>type==='awning');
export const awning={entry:roof[2]-roof[4]/2-.35,x:roof[1],half:roof[3]/2+.35};
export const pickups=[
  [0,6],[-.4,9],[-.85,12],[-1.2,15],[-1.4,18],[2,48,'food'],
  [-2,55],[-4,58],[-6,61],[-8,64],[-10,67],[2,55],[4,58],[6,61],[8,64],[10,67],
  [-11,92],[-11,95],[-11,98],[-11,112],[-11,117],[-11,122],[-11,128,'food'],
  [11,88],[11,92],[11,96],[11,100],[11,104],[11,114,'health'],
  [-6,152],[6,152],[0,159,'health'],[0,190,'food'],[0,197],[0,201],[0,205],
  [0,209],[-4,219,'health'],[1,235,'food'],...[-1,1].flatMap(k=>[0,1,2,3,4].map(i=>[k*(3+i*1.96),240+i*3.7])),
  [-11,266],[-11,271],[-11,276],[-11,281],[-11,289],[-11,295,'food'],[-11,303],[-11,309],[-11,320],[-11,325],[-11,330],
  [12,268],[12,272],[11,276],[10,286],[10,293],[10,302,'health'],[9,310],[11,318],[11,326],[11,331],
  [-6,345],[6,345],[0,353,'food'],[0,363],[0,369],[0,384,'health'],[0,390],[0,394],[0,398],
  ...[-1,1].flatMap(k=>[0,1,2,3,4].map(i=>[k*(3+i*1.96),403+i*3.6])),
  [-11,432],[-11,441],[-11,446],[-11,455,'health'],[-11,477,'food'],[-11,470],[-11,482],[-11,487],[-11,492],[-11,499],
  [11,433],[11,442,'food'],[11,453,'health'],[11,460],[11,465],[11,470],[11,482],[11,490],[11,501,'food'],
  [-5,516],[5,516],[0,525],[0,530],[0,539,'health'],[0,550,'food'],[0,555],[0,558],
  [0,562],[0,565.6],[0,569],[0,573],[0,577],[0,585,'food'],[0,609,'health'],[0,616],[0,620],[0,624],
  [0,gateAt-28,'food'],[0,gateAt-18],[0,gateAt-12],[0,gateAt-8],[0,gateAt+8,'health'],[0,court-13,'food'],[0,court-7,'food'],
  [-4.6,court+10,'health'],[4.6,court+10,'food'],[0,finalGate-9],[0,finalGate-5]
];
export function widthAt(s){
  return 8.5+7.6*clamp(Math.max(Math.min((s-43)/26,(167-s)/26),Math.min((s-231)/26,(366-s)/26),Math.min((s-395)/23,(534-s)/23)),0,1);
}
export const plankSpans=[[440,450],[464,475],[491,500]];
export const onPlanks=s=>plankSpans.some(([a,b])=>s>=a&&s<=b);
export function surfaceAt(x,s,c,north=false){
  if(c.surface!=='Course')return c.surface.toLowerCase();
  if(x>median&&s>=forkStart&&s<forkEnd)return north?'ice':'sand';
  if(north&&s>=194&&s<214&&Math.abs(x)<=5.5)return 'ice';
  if(x< -median&&s>=260&&s<=336)return north?'timber':'tile';
  if(x>median&&s>=channel+3&&s<bank-3){
    // Raised trail markers give the runner three short, quick strips.
    if(onPlanks(s))return north?'timber':'tile';
    return north?'drift':'water';
  }
  if(x< -median&&s>=channel&&s<bank)return north?'timber':'tile';
  return north?'snow':'concrete';
}
export function activeWalls(north=false){
  const level=walls.map(([type,x,s,w,d,h,bottom=0])=>{
    // Timber chicanes on Mill Road. Main Street keeps a clear outside line.
    if(north){
      if(type==='stall'){w=3.96;d=1.95;h=1.94}
      if(s===87){w=6.4;x=-9}
      if(s===117){w=6.5;x=-12.8}
      if(s===293){type='low';x=11.9;w=8.1;d=.66;h=.91;bottom=0}
      if(s===315){x=-9;w=7.6}
      if(s===321){x=9.35}
    }
    const base=groundAt(x,s);
    return {type,x,s,w,d,base,roof:type==='island'&&s===(split+merge)/2,h:h+base,bottom:bottom?bottom+base:0,removed:false};
  });
  // The shock knocks down both curb stacks. They are real cover before it hits.
  for(const x of [-7.52,7.52])level.push({type:'crate',x,s:dropAt+2.7,w:1.42,d:1.42,h:2.69,bottom:0,cargo:true,removed:true});
  return level;
}
export function overlaps(p,o,r=.35){
  return Math.abs(p.x-o.x)<o.w*.5+r&&Math.abs(p.s-o.s)<o.d*.5+r;
}
export function roll(seed){
  let a=seed>>>0;
  return ()=>((a=Math.imul(a,1664525)+1013904223>>>0)/4294967296);
}
// The drop commits before the warning. It never steers after the runner.
export function dropPlan(seed,c,north=false){
  const rng=roll(seed^0x7f36cb79);
  for(let i=0;i<4;i++)rng();
  const rolled=Math.floor(rng()*3)-1;
  const side=c.dropSide==='Seeded'?rolled:['Left','Centre','Right'].indexOf(c.dropSide)-1;
  const early=c.dropStyle==='Early';
  const w=c.hazardWidth,s=dropAt+(early?0:(Math.floor(rng()*5)-2)*2.3);
  return {type:'drop',s,x:side*(8.4-w/2),w,d:2.8,h:north?3.02:1.72,bottom:0,removed:true,early,
    side,time:0,state:'waiting',duration:c.warning,visualY:c.dropHeight,age:0,impact:''};
}
export function stepDrop(o,p,dt,c,event){
  if(!c.hazard){o.removed=true;o.state='waiting';o.time=0;return}
  if(o.state==='landed'){o.age+=dt;return}
  if(o.state==='waiting'){
    const approach=clamp(p.vs||0,c.speed*.55,c.speed*1.08);
    // Keep the warning length independent of distance left after the slam.
    // The front of the shock should reach a runner who holds straight ahead.
    const start=o.early?trigger:o.s-approach*c.warning-Math.min(3.75,c.shock*.77);
    if(p.s<start)return;
    o.state='warning';o.time=0;o.duration=c.warning;event('warning',o);
    return;
  }
  o.time+=dt;
  const f=clamp(o.time/o.duration,0,1);
  o.visualY=c.dropHeight*(1-(o.early?f*f*f:f*(.24+.76*f)));
  if(o.time+1e-7<o.duration)return;
  o.state='landed';o.removed=false;o.visualY=0;o.age=0;
  if(overlaps(p,o)&&p.y<o.h){
    p.s=o.s+(p.s>o.s?1:-1)*(o.d/2+.39);p.vs=0;
    o.impact='crush';event('crush',o);
  }else if(!o.early&&p.y<1.05&&Math.abs(p.s-o.s)<c.shock&&Math.abs(p.x-o.x)<o.w/2+.35){
    o.impact='shock';event('shock',o);
  }else o.impact='clear';
  event('land',o);
}
// Slab intersection against raised as well as floor-level obstacles.
// x, y, s are all world metres. The return value is a segment fraction.
export function segmentBox(a,b,o,pad=0){
  let lo=0,hi=1;
  const floor=o.bottom||0;
  for(const key of ['x','y','s']){
    const origin=a[key],delta=b[key]-origin;
    const x=key==='y'?(o.h+floor)*.5:o[key];
    const r=.5*(key==='x'?o.w:key==='s'?o.d:o.h-floor)+pad;
    if(Math.abs(delta)<1e-8){if(Math.abs(origin-x)>r)return Infinity;continue}
    const u=(x-r-origin)/delta,v=(x+r-origin)/delta;
    lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
    if(lo>hi)return Infinity;
  }
  if(o.roof){
    // Clip the bounding box against the same plane that carries the runner.
    const height=a.y+a.x*roofPitch-roofCentre-pad;
    const delta=b.y-a.y+(b.x-a.x)*roofPitch;
    if(Math.abs(delta)<1e-8){if(height>0)return Infinity}
    else if(delta<0)lo=Math.max(lo,-height/delta);
    else hi=Math.min(hi,-height/delta);
    if(lo>hi)return Infinity;
  }
  return lo;
}
export function obstructed(a,b,solids,pad=0){
  for(const o of solids){
    if(o.removed||Math.abs(o.s-(a.s+b.s)/2)>(o.d+Math.abs(b.s-a.s))/2+pad)continue;
    if(segmentBox(a,b,o,pad)<1)return true;
  }
  return false;
}
