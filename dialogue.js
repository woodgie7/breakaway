import {storyFor} from './stories.js';
import {lengths} from './lines.js';

// Dialogue follows the route. A call takes priority over a passing joke.
// Timing is based on recorded clip lengths so rewritten lines have room to finish.
export function cueFor(g,id,o){
 const north=g.north,high=g.player.x<0;
 const story=g.story||storyFor(g.seed,north);
 const pick=(options,bits=3)=>options[(g.seed>>>bits)%options.length];
 switch(id){
  case 'street':return north?'rink':'taco';
  case 'branch':return north?(high?'cones':'ice'):(high?'salsa':'sand');
  case 'delivery':return north?pick(['about','pancakes','about','splashLine'],5):pick(['bike','small','tortilla','guac']);
  case 'passed':return pick({Bear:['goalie','honey'],Moose:['antlers','licence'],
    Chupacabra:['puppy','goats'],Scorpion:['foul','tongs']}[o.kind],o.index?8:6);
  case 'channel':return north?(high?'haircut':'toes'):(high?'hat':'soup');
  case 'lookout':return north?(high?'beams':'mill'):(high?'tiles':'canal');
  case 'checkpoint':return story.key+'Call'+[null,1,'River',2][o];
  case 'court':return 'forms';
  case 'shield':return o.phaseHit===2?'tape':'';
  case 'unlock':return o.index?'granted':'';
  default:return '';
 }
}
export function makeFilm(g,kind){
 const c=g.c,region=(g.story||storyFor(g.seed,g.north)).key,intro=kind==='intro',win=kind==='win';
 const first=region+(intro?'Open':win?'Win':'Loss'),second=region+(intro?'Answer':'Reply');
 const gap=intro?c.openingHold:.43;
 const at=intro?.38:win?1.24:.61;
 const cut=at+lengths[first]+gap;
 const end=win?cut+lengths[second]+c.reunionHold:intro?min20(cut+lengths[second]+gap+.38):cut;
 return {kind,t:0,cut,end,first,second,at,spoken:'',slam:false};
}
const min20=value=>Math.min(19.8,value);
