import {scores,routeText,initials,setInitials} from './records.js';
import {storyFor} from './stories.js';
import {finish} from './course.js';
const $=id=>document.getElementById(id);
const levels=['Normal','Hard','Insane'];
export function tagField(entry=null){
 const label=document.createElement('label');
 label.className='playerTag';
 const title=document.createElement('span');
 title.textContent=entry?.rank?'Your initials':'Next run';
 const input=document.createElement('input');
 Object.assign(input,{id:'initials',maxLength:3,autocomplete:'off',autocapitalize:'characters',spellcheck:false,value:initials()});
 input.setAttribute('aria-label',entry?.rank?'Initials for this score':'Initials for the next run');
 input.onfocus=()=>input.select();
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur()}};
 input.oninput=()=>{
  const pos=input.selectionStart;
  input.value=input.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,3);
  input.setSelectionRange(pos,pos);
  if(input.value&&!setInitials(input.value,entry))title.textContent='This session';
 };
 input.onblur=()=>{input.value=initials()};
 label.append(title,input);return label;
}
const time=value=>{
 const ticks=Math.round(value*100);
 return Math.floor(ticks/6000)+':'+String(Math.floor(ticks/100)%60).padStart(2,'0')+'.'+String(ticks%100).padStart(2,'0');
};
function cell(row,cls,text,as='td'){
 const el=document.createElement(as);el.className=cls;el.textContent=text;row.append(el);return el;
}
export function scoreboard(north,level,entry){
 const parent=$('bodyText');
 let classic=false;
 const archived=[true,false].some(c=>levels.some(d=>scores(c,d,true).length));
 const tool=document.createElement('div');tool.className='boardControls';
 const groups=[];
 function options(label,items,set){
  const group=document.createElement('div');
  group.className='scopes';group.setAttribute('role','group');group.setAttribute('aria-label',label);
  groups.push(group);
  for(const [id,value,title] of items){
   const button=document.createElement('button');
   button.id=id;button.textContent=title;button.onclick=()=>{set(value);fill()};
   group.append(button);
  }
  tool.append(group);
 }
 options('Country',[['boardMX',false,'Mexico'],['boardCA',true,'Canada']],value=>north=value);
 options('Difficulty',levels.map(d=>['board'+d,d,d]),value=>level=value);
 parent.append(tool);
 const rows=document.createElement('div');
 rows.id='rows';rows.tabIndex=0;rows.setAttribute('role','region');rows.setAttribute('aria-label','High scores');
 const footer=document.createElement('div');footer.className='boardFooter';
 const message=document.createElement('span');message.id='boardStatus';message.setAttribute('aria-live','polite');
 footer.append(message);
 let archive;
 if(archived){
  archive=document.createElement('button');archive.id='archive';
  archive.onclick=()=>{classic=!classic;fill()};footer.append(archive);
 }
 if(!entry)footer.append(tagField());
 parent.append(rows,footer);
 function fill(){
  const country=north?'Canada':'Mexico';
  const distance=classic?452:finish;
  const data=scores(north,level,classic);
  const position=entry?.rank&&!classic&&north===entry.north&&level===entry.difficulty?
    data.findIndex(item=>item.id===entry.id&&item.seed===entry.seed):-1;
  for(const [i,group] of groups.entries()){
   for(const [j,b] of [...group.children].entries()){
    b.setAttribute('aria-pressed',String(j===(i===0?Number(north):levels.indexOf(level))));
    if(i===1&&j===2)b.disabled=classic;
   }
  }
  if(classic&&level==='Insane'){level='Normal';return fill()}
  $('kicker').textContent=distance+' m   /   '+(classic?'Earlier runs':'On this device');
  if(archive)archive.textContent=classic?'Back to 728 m':'Earlier 452 m';
  rows.replaceChildren();rows.scrollTop=0;
  message.textContent=position>=0?'Your run • #'+(position+1):classic?'Archive • read only':'Top 10 • fastest wins ties';
  if(!data.length){
   const empty=document.createElement('div');empty.className='boardEmpty';
   const trophy=document.createElement('div');
   trophy.innerHTML='<svg aria-hidden="true"><use href="#cup"/></svg>';
   const title=document.createElement('b'),hint=document.createElement('p');
   title.textContent=country+'   /   '+level;
   hint.textContent=classic?'No 452 m finishes here.':'Finish a full run to set the first score.';
   empty.append(trophy,title,hint);rows.append(empty);return;
  }
  const table=document.createElement('table');
  table.setAttribute('aria-label',country+' '+level+' '+distance+' m');
  const header=table.createTHead().insertRow();
  for(const title of ['#','Player / Route','Time','Points'])cell(header,'',title,'th').scope='col';
  const body=table.createTBody();
  for(const [i,o] of data.entries()){
   const row=body.insertRow();
   if(i===position)row.className='personal';
   const rank=cell(row,'rank',String(i+1),'th');rank.scope='row';
   const runner=cell(row,'runnerName','');
   cell(runner,'tagName',o.tag,'b');
   if(!classic)cell(runner,'who',storyFor(o.seed,north).name,'span');
   cell(runner,'way',routeText({north,route:o.route}).replaceAll(' + ',' › '),'small');
   cell(row,'runTime',time(o.seconds));
   cell(row,'total',o.points.toLocaleString('en-US'));
  }
  rows.append(table);
  if(position>0){
   const item=body.rows[position];
   rows.scrollTop=Math.max(0,item.offsetTop-rows.offsetTop-.45*rows.clientHeight);
  }
 }
 fill();
}
