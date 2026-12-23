// Story and gameplay share one replay seed. Cycle the three relatives for each
// country without advancing the random streams for squads, drops or wildlife.
export const people=[
 [
  ['mx','Luz','El Rebote found Luz by the point she folded wrong.'],
  ['abu','Abuela','Abuela saved two tamales. They split the first one.'],
  ['nico','Nico','The cousins made the tag. Abuela wants an autograph.']
 ],[
  ['ca','Dad','Maple and Dad have time for one more lap.'],
  ['jo','Aunt Jo','Maple and Aunt Jo have a curling final to win.'],
  ['pip','Pip','Maple and Pip get one last sled run before dark.']
 ]
].map(list=>list.map(([key,name,ending],index)=>({key,name,ending,index})));
export function storyFor(seed,north){
 return people[Number(!!north)][(seed>>>0)%3];
}
// Only the order of relatives is remembered. A blocked store still gets a
// full rotation in memory. Explicit seeds always override the rotation.
export function rotation(storage){
 const id='breakaway-v3/cast-1';
 let used=[0,0];
 try{
  const state=JSON.parse(storage()?.getItem(id));
  if(Array.isArray(state)&&state.length===2&&state.every(v=>Number.isInteger(v)&&v>=0&&v<=15))used=state;
 }catch{}
 return {
  pick(seed,north){
   let s=seed>>>0;
   for(let n=0;n<5;n++){
    if(!(used[+north]&1<<storyFor(s,north).index))break;
    s=(s+1)>>>0;
   }
   return s;
  },
  remember(seed,north){
   const bit=1<<storyFor(seed,north).index;
   used[+north]=used[+north]&8?bit:used[+north]|bit;
   // Exclude the most recent relative from the next first pick.
   if(used[+north]===7)used[+north]=8|bit;
   try{storage()?.setItem(id,JSON.stringify(used))}catch{}
  }
 };
}
