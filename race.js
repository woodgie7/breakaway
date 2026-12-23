import {newBonus,creditAgent,stepBonus} from './extra-time.js';
import {storyFor} from './stories.js';
import {wildlife,rush} from './wildlife.js';
import {mix} from './settings.js';
import {defend,lineup,react,tierOf} from './defenders.js';
import {hand,muzzle,projectile,advanceBall,contact,playerAim} from './ballistics.js';
import {activeWalls,overlaps,finish,groundAt,dropPlan,roll,stepDrop,gapStart,gapEnd,pickups,segmentBox} from './course.js';
import {runnerAt,actorHeight,move} from './movement.js';
import {crossing,checkpoint,discHit,hitCommissioner,slick,sticky,sweep} from './crossing.js';
const {max,min,abs,hypot,sign}=Math;
export const step=.01;
export const neutral=()=>({up:0,right:0,jump:0,dodge:false,slide:false,fire:false,tap:false,autoTap:false,auto:false,special:false,heldJump:false});

function discContact(a,b,e){
  // A swept circle in the face of the gate, including the incoming ball radius.
  const ds=b.s-a.s;
  if(abs(ds)<1e-8)return Infinity;
  const f=(e.s-a.s)/ds;
  if(f<0||f>1||hypot(mix(a.x,b.x,f)-e.x,mix(a.y,b.y,f)-e.y)>1.12)return Infinity;
  return f;
}
function resizeHealth(actor,was,now){
  if(!actor.hp||was===now)return;
  // A living actor keeps one heart even if the new ceiling is lower than
  // the damage already taken. Switching back must not heal them.
  const lost=was-actor.hp+(actor.overflow||0);
  actor.hp=max(1,now-lost);
  actor.overflow=max(0,lost-now+1);
}

export class Race {
  constructor(c,seed,section=[null,0,0],emit=()=>{},north=false,saved=null){
    this.north=!!north;if(saved)section=['Retry',saved.s,0];
    this.c=c;this.seed=seed>>>0;this.rng=roll(this.seed);this.emit=emit;
    this.player=runnerAt(section[2],section[1],c,this.north);
    this.roster=lineup(c,true);this.tier=tierOf(c);
    this.enemies=this.roster.filter(e=>e.tier<=tierOf(c));
    this.saidStreet=this.player.s>=39;
    this.saidFirst=this.player.s>=94;this.saidSecond=this.player.s>=292;
    this.saidDelivery=this.player.s>188;
    this.drop=dropPlan(this.seed,c,this.north);
    if(this.player.s>this.drop.s+2&&c.hazard)Object.assign(this.drop,{state:'landed',removed:false,visualY:0,age:3});
    this.solids=[...activeWalls(this.north),this.drop];
    this.cargo=this.solids.filter(o=>o.cargo);this.placeCargo();
    this.items=pickups.map(([x,s,type='star'])=>({x,s,y:groundAt(x,s)+(s>gapStart-3&&s<gapEnd+3?1.03:0),type,done:false}));
    this.bullets=[];this.score=0;this.clock=0;this.t=0;this.freeze=0;this.hitMark=0;
    this.volley=0;this.misses=0;this.stars=0;this.defeated=0;this.result='';
    this.survived=0;this.penalties=0;this.hitAt=0;
    this.story=storyFor(this.seed,this.north);this.saidThird=this.player.s>=454;
    this.wild=wildlife(this.seed,this.north,this.player.s);
    this.slides=0;this.gapCleared=this.player.s>=gapEnd;
    this.lastDrop=c.dropSide;this.lastWidth=c.hazardWidth;
    this.bonus=newBonus(saved?.bonus);
    crossing(this,saved);
  }
  get timeLeft(){return max(0,this.c.seconds+this.bonus.earned-this.clock)}
  placeCargo(){
    for(const o of this.cargo){
      o.s=this.drop.s+2.7;
      o.removed=!!(o.broken||!this.c.hazard||this.drop.early||this.drop.state==='landed'||overlaps(this.player,o));
    }
    // A checkpoint or a rule change may place the wreck and its crates before
    // the original impact. Resolve a patrol against the new cover immediately.
    for(const e of this.roster){
      if(Math.abs(e.s-this.drop.s)>7)continue;
      for(const o of [this.drop,...this.cargo])if(!o.removed&&overlaps(e,o,.41)){
        e.s=o.s+(e.s<o.s?-1:1)*(o.d*.5+.51);
        e.goalS=e.s;e.timer=0;
      }
    }
  }
  configure(previous){
    const {c,player:p}=this;
    resizeHealth(p,previous.hearts,c.hearts);
    if(c.density!==previous.density){
      const tier=this.tier=tierOf(c);
      this.enemies=this.roster.filter(e=>e.tier<=tier);
      this.aimables=[...this.targets,...this.enemies];
      for(const e of this.roster)if(e.tier>tier){e.active=false;e.wind=0;e.state='watch'}
      for(const b of this.bullets)if(b.kind===1&&b.owner?.tier>tier)b.gone=true;
    }
    for(const e of this.roster){
      if(e.down)continue;
      if(e.big){
        const part=c.bossHP/3;
        e.hp=min((3-e.phaseHit)*part,max((2-e.phaseHit)*part+1,Math.round(c.bossHP*e.hp/e.full)));
        e.full=c.bossHP;
        if(e.shield>0&&previous.shieldTime!==c.shieldTime){
          const extra=(e.phaseHit-1)*1.12;
          e.barrierTime=c.shieldTime+extra;
          e.shield*=(c.shieldTime+extra)/(previous.shieldTime+extra);
        }
      }else {resizeHealth(e,e.full,c.enemyHP);e.full=c.enemyHP}
      if(c.enemies!==previous.enemies){
        e.wind=0;e.legacy=false;e.goalX=e.x;e.goalS=e.s;e.timer=0;e.stun=0;
        e.active=false;e.state='watch';e.vx=e.vs=e.v=0;
      }
      if(e.wind>0&&c.tell!==previous.tell){e.wind*=c.tell/e.charge;e.charge=c.tell}
    }
    if(c.enemies!=='HD'&&c.throwers<previous.throwers){
      const charging=this.enemies.filter(e=>e.wind>0).sort((a,b)=>a.wind-b.wind);
      for(const e of charging.slice(c.throwers)){e.wind=0;e.state='reset';e.cd=c.separation}
    }
    if(c.movement!==previous.movement)p.furthest=p.s;
    if(c.hazard!==previous.hazard||c.dropStyle!==previous.dropStyle||c.hazardWidth!==this.lastWidth||c.dropSide!==this.lastDrop){
      if(this.drop.state==='landed')this.alreadyFell=true;
      const next=dropPlan(this.seed,c,this.north);
      this.lastDrop=c.dropSide;this.lastWidth=c.hazardWidth;
      if(c.hazard&&(this.alreadyFell||p.s>next.s+2)&&(!overlaps(p,next)||p.y>=next.h)){
        Object.assign(next,{state:'landed',removed:false,visualY:0,age:3});
      }
      Object.assign(this.drop,next);this.placeCargo();
    }
    if(this.drop.state==='warning'&&c.warning!==previous.warning){
      this.drop.time*=c.warning/this.drop.duration;this.drop.duration=c.warning;
    }
    p.hand=hand(p,c);
  }
  hurt(source){
    const p=this.player;
    if(!this.c.damage||p.immune>0||this.result)return;
    p.hp--;p.immune=this.c.healDelay;p.hurt=.84;p.shake=this.c.shake;p.stagger=.044;
    this.emit('ouch',source);
    if(p.hp<=0)this.end('hearts');
  }
  end(result){
    if(this.result)return;
    this.result=result;this.emit(result);
  }
  hit(e,b,power=1){
    if(e.down)return;
    const c=this.c;
    if(e.disc){discHit(this,e);return}
    if(e.big){hitCommissioner(this,b,power);return}
    if(this.north&&b.kind===2)e.slow=2.8;
    react(e,b,c);
    e.hp=max(0,e.hp-power);e.down=e.hp===0;
    if(e.down){this.defeated++;e.wind=e.fall=0;creditAgent(this)}
    this.hitMark=c.markTime;this.hitAt=this.t;
    if(c.reactions!=='HD')this.freeze=max(this.freeze,c.freeze/1000);
    this.score+=e.down?125:25;
    this.emit(e.down?'ko':'hit',e,b);
  }
  shatter(o){
    o.removed=true;if(o.cargo)o.broken=true;this.score+=40;this.emit('crate',o);
  }
  detonate(b){
    slick(this,b);
    for(const e of this.targets)if(!e.down&&hypot(e.x-b.x,e.s-b.s)<this.c.blast)discHit(this,e);
    for(const q of this.bullets){
      if(q.kind===1&&!q.gone&&hypot(q.x-b.x,q.s-b.s)<this.c.blast+4){
        q.gone=true;this.score+=50;this.emit('block',q);
      }
    }
    for(const e of this.enemies)if(!e.down&&hypot(e.x-b.x,e.s-b.s)<this.c.blast)this.hit(e,b,4);
    for(const o of this.solids)if(!o.removed&&o.type==='crate'&&hypot(o.x-b.x,o.s-b.s)<this.c.blast)this.shatter(o);
    this.player.shake=this.c.shake*.72;this.emit('blast',b);
  }
  enemyThrow(e){
    const c=this.c,p=this.player,from=muzzle(e,c,true),hd=c.enemies==='HD';
    const rear=!hd&&e.behind;
    const speed=c.enemyBall*(!rear&&hypot(e.x-p.x,e.s-p.s)<6?.77:1);
    const end={x:e.aimX,s:hd?min(from.s-.52,p.s+.12):e.aimS,y:e.aimY};
    if(rear){
      // Aim down the lane. A defender no longer fires at a point the runner
      // passed while the arm was winding up.
      const lead=min(c.speed*1.12,max(0,p.vs));
      const dt=min(2.28,hypot(p.s-from.s,p.x-from.x)/max(3,speed-lead));
      end.s=p.s+lead*dt;
      end.y=p.base+1.05;
    }
    const b=projectile(1,from,end,speed,hypot(end.x-e.x,end.s-e.s)>14?1.08:2.13,e);
    b.rear=rear;this.bullets.push(b);this.emit('incoming',e,b);
    e.shot=.34;e.cd=c.interval*(hd?1:e.trait.rest)+this.rng()*c.jitter;
  }
  arm(input,dt,getRay){
    const {player:p,c}=this;
    p.hand=hand(p,c);
    if(input.special){
      input.special=false;
      if(!p.food)this.emit('empty');
      else if(!p.spec&&p.refill<=0){
        p.spec=true;p.wind=0;p.cd=min(p.cd,.073);input.tap=input.autoTap=false;this.emit('swap');
      }
    }
    if(p.wind>0){
      p.wind=max(0,p.wind-dt);
      if(p.wind<=1e-8){
        const kind=p.spec?2:0,ray=getRay();
        const auto=p.auto||input.auto||c.throwing==='HD'&&!ray.manual;
        const {start,end}=playerAim(this,ray,auto,kind);
        const b=projectile(kind,start,end,kind?c.specialSpeed:c.ballSpeed,kind?c.specialArc:c.arc,p);
        this.bullets.push(b);p.wind=0;p.shot=.34;p.cd=kind?max(.22,c.reload):c.reload;p.kick=c.recoil;
        if(kind){p.food--;p.refill=c.specialRest;p.spec=false}
        this.emit(kind?'spec':'throw',b);
      }
    }else if(p.cd<=0&&(p.spec||input.tap||input.fire||input.auto)){
      p.wind=p.windTime=p.spec?c.specialWind:c.wind;
      p.auto=!!(input.auto||input.autoTap);input.tap=input.autoTap=false;
      this.emit('grip',p);
    }
  }
  fly(dt){
    const {player:p,c}=this;
    for(const b of this.bullets){
      if(b.gone)continue;
      const foe=b.kind===1;
      const a={x:b.x,s:b.s,y:b.y};
      if(b.age===0||Math.floor(b.age*48)!==Math.floor((b.age+dt)*48)){
        b.tail.unshift([b.x,b.y,b.s]);b.tail.length=min(b.tail.length,c.trail);
      }
      advanceBall(b,b.kind===2?max(0,min(dt,b.travel-b.age)):dt);
      let nearest=Infinity,wall=null,body=null;
      for(const o of this.solids){
        if(o.removed||abs(o.s-b.s)>o.d/2+1.5)continue;
        const f=segmentBox(a,b,o,.13);
        if(f<nearest){wall=o;nearest=f}
      }
      if(foe){
        const f=contact(a,b,p,c.hitWidth,actorHeight(p)+.1);
        if(f<nearest){body=p;nearest=f;wall=null}
        else if(!b.passed&&hypot(b.s-p.s,b.x-p.x,b.y-p.y-1)<2.08){
          b.passed=true;this.emit('near',b);
        }
      }else{
        for(const k of this.bullets){
          if(k.gone||k.kind!==1||hypot(b.x-k.x,b.s-k.s,b.y-k.y)>.56)continue;
          k.gone=true;b.connected=true;this.score+=50;this.emit('block',k);
        }
        for(const e of this.aimables){
          if(e.down||abs(e.s-b.s)>abs(b.s-a.s)+max(1.12,c.ballRadius*1.37))continue;
          const f=e.disc?discContact(a,b,e):contact(a,b,e,c.ballRadius*(e.big?1.37:1),e.big?3.3:2.32);
          if(f<nearest){body=e;nearest=f;wall=null}
        }
      }
      if(nearest<=1){
        for(const k of ['x','s','y'])b[k]=mix(a[k],b[k],nearest);
        b.gone=true;
        if(body){
          if(foe)this.hurt(b);
          else if(!b.kind){b.connected=true;this.hit(body,b)}
        }else if(wall){
          if(!foe&&wall.type==='crate'){b.connected=true;this.shatter(wall)}
          else this.emit('bounce',b);
        }
      }
      const ground=groundAt(b.x,b.s)+.17;
      if(b.y<ground||b.kind===2&&b.age>=b.travel-1e-7||b.age>3.27||
        abs(b.x)>32||abs(b.s-p.s)>64||b.y>35){
        if(!b.gone&&b.y<ground&&!foe)this.emit('bounce',b);
        b.gone=true;
      }
      if(b.gone&&b.kind===2)this.detonate(b);
    }
    for(const b of this.bullets)if(b.gone){
      if(!b.kind&&!b.connected){this.misses++;this.score-=c.penalty;this.penalties+=c.penalty;this.emit('miss',b)}
      this.emit('impact',b);
    }
    this.bullets=this.bullets.filter(b=>!b.gone);
  }
  tick(i,yaw,getRay,dt=step){
    if(this.result)return;
    const {player:p,c}=this;
    // Hit feedback holds opponents and projectiles only. The camera, runner,
    // dodge, jump and throw inputs stay on the fixed simulation clock.
    const hold=this.freeze>0;
    this.freeze=max(0,this.freeze-dt);
    this.t+=dt;this.hitMark=max(0,this.hitMark-dt);
    if(p.waiting){
      if(!i.up&&!i.right&&!i.jump&&!i.dodge&&!i.slide&&!i.fire&&!i.tap&&!i.auto&&!i.special)return;
      p.waiting=false;this.emit('go');
    }
    if(p.plunge){
      p.plunge+=dt;p.vy-=c.gravity*dt;p.y+=p.vy*dt;
      p.s=min(gapEnd-.45,max(gapStart+.4,p.s+p.vs*.17*dt));
      if(p.plunge>=.48)this.end('river');
      return;
    }
    this.clock+=dt;
    if(this.timeLeft<=0){this.clock=c.seconds+this.bonus.earned;this.end('time');return}
    if(this.pools.length)this.pools=this.pools.filter(o=>o.until>this.t);
    p.sticky=sticky(this,p);
    const from=p.s;
    move(p,i,yaw,dt,this.solids,c,this.emit);
    if(p.plunge)return;
    for(const o of this.solids){
      if(!o.bottom||o.cleared||!p.duck||from>o.s||p.s<=o.s||abs(p.x-o.x)>o.w/2+.35)continue;
      o.cleared=true;this.slides++;this.score+=100;this.emit('under',p);
    }
    if(!this.gapCleared&&p.s>=gapEnd){
      this.gapCleared=true;
      if(c.gap&&c.damage){this.score+=300;this.emit('leap',p)}
    }
    stepBonus(this,dt);
    checkpoint(this);
    sweep(this,dt);if(this.result)return;
    rush(this,dt);if(this.result)return;
    this.arm(i,dt,getRay);
    if(!hold){defend(this,dt);this.fly(dt)}
    if(this.result)return;
    stepDrop(this.drop,p,dt,c,(id,o)=>{
      if(id==='crush'||id==='shock'){
        if(c.damage&&p.immune<=0){
          p.vs=p.s<o.s?-3.6:3.6;p.vx*=.43;
          this.hurt(o);
        }
      }else if(id==='land'){
        o.stacks=0;
        for(const box of this.cargo)if(!box.removed){
          o.stacks|=box.x<0?1:2;
          box.removed=box.broken=true;this.emit('splinter',box);
        }
        // Opponents caught under the delivery tumble too. Clear the solid
        // before they can be left inside the wreck. Credit the player's trap.
        for(const e of this.enemies)if(!e.big&&!e.down&&abs(e.x-o.x)<o.w*.5+.44&&abs(e.s-o.s)<max(2,c.shock)){
          e.s=o.s+(e.s<o.s?-1:1)*(o.d*.5+.52);
          this.hit(e,{x:o.x,s:o.s,kind:2},e.hp);
        }
        this.emit('crash',o);
      }else this.emit(id,o);
    });
    if(!this.result&&!this.saidStreet&&p.s>=39){
      this.saidStreet=true;this.emit('street',p);
    }
    if(!this.result&&!this.saidFirst&&p.s>=94){this.saidFirst=true;this.emit('branch',p)}
    if(!this.result&&!this.saidSecond&&p.s>=292){this.saidSecond=true;this.emit('lookout',p)}
    if(!this.result&&!this.saidThird&&p.s>=454){this.saidThird=true;this.emit('channel',p)}
    if(!this.result&&!this.saidDelivery&&this.drop.state==='landed'&&this.drop.impact&&this.drop.age>=c.quipDelay){
      this.saidDelivery=true;this.emit('delivery',this.drop);
    }
    for(const o of this.items){
      if(o.done||o.type==='food'&&p.food>=3||o.type==='health'&&p.hp>=c.hearts)continue;
      const r=o.type==='health'?.82:o.type==='food'?1.14:.96;
      if(abs(o.s-p.s)>2||hypot(o.x-p.x,o.s-p.s)>r*c.pickup)continue;
      if(o.type==='star'){this.score+=75;this.stars++}
      if(o.type==='food'){p.food++;p.refill=0}
      if(o.type==='health'){p.hp++;this.score+=50}
      o.done=true;this.emit(o.type,o);
    }
    if(p.s>=finish&&this.gates[1].open)this.end('win');
  }
}
