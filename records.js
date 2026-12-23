import {routeNames,finish} from './course.js';
const $=id=>document.getElementById(id);
export function routeText(g){
 const names=routeNames(g.north);
 return g.route.map((r,i)=>r?names[2*i+(r>0?1:0)]:'').filter(Boolean).join(' + ');
}
const key=(north,difficulty,classic=false)=>'breakaway-v3/scores-'+(classic?'1':'2')+'/'+(north?'CA':'MX')+'/'+difficulty;
const tagKey='breakaway-v3/tag';
const clean=v=>String(v??'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,3);
let current='P1';
try{current=clean(localStorage.getItem(tagKey))||current}catch{}
export function initials(){return current}
export function setInitials(value,entry){
 const tag=clean(value);if(!tag)return false;
 current=tag;
 try{
  localStorage.setItem(tagKey,tag);
  if(entry?.rank){
   const rows=scores(entry.north,entry.difficulty);
   const row=rows.find(r=>r.id===entry.id&&r.seed===entry.seed);
   if(row){
    row.tag=tag;
    localStorage.setItem(key(entry.north,entry.difficulty),JSON.stringify(rows));
   }
  }
  return true;
 }catch{return false}
}
const compare=(a,b)=>b.points-a.points||a.seconds-b.seconds;
export function scores(north,difficulty,classic=false){
 try{
  const rows=JSON.parse(localStorage.getItem(key(north,difficulty,classic))||'[]');
  return rows.filter(r=>r&&Number.isSafeInteger(r.points)&&Number.isFinite(r.seconds)&&r.seconds>0&&
    r.metres===(classic?452:finish)&&Number.isInteger(r.seed)&&r.seed>=0&&r.seed<=4294967295&&
    Array.isArray(r.route)&&r.route.length===(classic?2:3)&&r.route.every(v=>v===-1||v===1))
   .map(r=>({tag:classic?'V3':clean(r.tag)||'P1',points:r.points,seconds:r.seconds,metres:r.metres,seed:r.seed,
    id:Number.isSafeInteger(r.id)&&r.id>0&&r.id<1e13?r.id:0,route:r.route}))
   .sort(compare).slice(0,classic?5:10);
 }catch{return []}
}
export function record(g){
 // Returning to the results from the scoreboard must never enter twice.
 if(Object.hasOwn(g,'entry'))return g.entry;
 if(g.practice||g.resumed||g.result!=='win'||g.player.s<finish||
    g.route.length!==3||g.route.some(v=>v!==-1&&v!==1))return null;
 const {north,seed}=g,difficulty=g.c.difficulty;
 const rows=scores(north,difficulty);
 const id=1+Math.max(0,...rows.map(row=>row.id));
 const now={id,tag:current,points:g.score,seconds:+g.clock.toFixed(2),metres:finish,seed,route:g.route.slice()};
 rows.push(now);rows.sort(compare);
 const rank=rows.indexOf(now)+1;
 try{
  localStorage.setItem(key(north,difficulty),JSON.stringify(rows.slice(0,10)));
  return g.entry={best:rows[0].points,newBest:rank===1,rank:rank<=10?rank:0,north,difficulty,id,seed};
 }catch{return g.entry=null}
}

// The local scorecard uses the game's built-in cover and fonts. Nothing is posted.
export function saveCard(race){
 const {north,score,clock,misses,player,practice,c}=race;
 const country=()=>north?'Canada':'Mexico',min=Math.min;
 const card=document.createElement('canvas'),g=card.getContext('2d');
 card.width=1200;card.height=630;
 g.drawImage($('art'),0,-15,1200,675);
 let shadow=g.createLinearGradient(0,0,714,0);
 shadow.addColorStop(0,'#041624f7');shadow.addColorStop(.51,'#061725da');shadow.addColorStop(1,'#0b1d2d00');
 g.fillStyle=shadow;g.fillRect(0,0,715,630);
 let ground=g.createLinearGradient(0,447,0,630);
 ground.addColorStop(0,'#04142500');ground.addColorStop(1,'#041425ce');
 g.fillStyle=ground;g.fillRect(0,447,1200,183);
 function words(str,font,x,y,c,maxW){g.fillStyle=c;g.font=font;g.fillText(str,x,y,maxW)}
 const yellow='#ffcb2d',ivory='#fff2d4',ink='#061520',mint='#76ffcd';
 g.save();g.translate(53,44);g.rotate(-.06);g.transform(1,0,-.083,1,0,0);
 g.lineJoin='round';g.lineWidth=12;g.strokeStyle=ink;
 g.font='78px League';g.strokeText('BORDER BALL',0,83,436);words('BORDER BALL','78px League',0,83,ivory,436);
 g.font='61px Brush';g.strokeText('BREAKAWAY',4,134,400);words('BREAKAWAY','61px Brush',4,134,yellow,400);
 g.restore();
 g.fillStyle=north?'#c32538':'#008065';g.fillRect(52,218,142,48);
 g.textAlign='center';words(country().toUpperCase(),'30px Cond',123,253,'#fff',125);
 g.textAlign='left';words('GRANTED!','33px Cond',213,254,mint,166);
 words((practice?'V3':current),'33px League',405,253,yellow,105);
 words(score.toLocaleString('en-US'),'127px League',47,402,ivory,372);
 let offset=min(372,g.measureText(score.toLocaleString('en-US')).width);
 words('PTS','39px League',64+offset,399,yellow,79);
 g.fillStyle='#fff3da59';g.fillRect(54,432,420,2);
 words(clock.toFixed(1)+'s     /     '+misses+(misses===1?' MISS':' MISSES')+'     /     '+player.hp+(player.hp===1?' HEART':' HEARTS'),'31px Cond',53,478,ivory,449);
 g.save();g.transform(1,0,-.105,1,0,0);g.fillStyle=yellow;g.fillRect(99,534,443,59);g.restore();
 words((practice?'PRACTICE':c.difficulty.toUpperCase())+'  /  '+finish+' M  /  '+race.story.name.toUpperCase(),'27px Cond',54,519,mint,438);
 words(routeText(race).toUpperCase(),'28px League',61,577,ink,404);
 const link=document.createElement('a');
 link.href=card.toDataURL('image/jpeg',.94);
 link.download='Breakaway-V3-'+country()+'-'+score+'.jpg';
 document.body.appendChild(link);link.click();link.remove()
}
