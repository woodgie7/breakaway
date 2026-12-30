// Run with: node --test 'tests/*.test.js'
import test from 'node:test';
import assert from 'node:assert/strict';
import {strideAt,phaseRate,footTrack,bodyScale} from '../gait.js';
const TAU=Math.PI*2;

test('a planted foot stays still on the ground at every speed',()=>{
  for(const [who,scale] of Object.entries(bodyScale))for(const speed of [.4,1,2,3.5,5,7.82,9,15]){
    const step=strideAt(speed/scale,1.79),dt=.001,foot={y:0,z:0};
    let phase=0,last=null,travelled=0,slip=0;
    for(let i=0;i<4000;i++){
      phase+=speed*dt*phaseRate(speed,1.79,scale);
      const u=phase/TAU%1;
      footTrack(u,foot,step);
      // Positive track z is behind the body, so the ground position is the difference.
      const ground=speed*dt*(i+1)-foot.z*scale;
      if(u<step.plant){if(last!==null){slip+=Math.abs(ground-last);travelled+=speed*dt}last=ground}else last=null;
    }
    assert.ok(travelled>0&&slip/travelled<1e-6,`${who} at ${speed} m/s slides ${slip/travelled}`);
  }
});

test('the foot path has no jumps between contact and recovery',()=>{
  for(const speed of [.5,2,4,8]){
    const step=strideAt(speed),a={},b={};
    for(const u of [0,step.plant]){
      footTrack((u-1e-7+1)%1,a,step);footTrack(u,b,step);
      assert.ok(Math.abs(a.z-b.z)<1e-4&&Math.abs(a.y-b.y)<1e-4);
    }
  }
});

test('steps stay within reach and quicken with speed',()=>{
  let rate=0;
  for(let v=.6;v<16;v+=.2){
    const s=strideAt(v),steps=v*phaseRate(v);
    assert.ok(s.length*s.plant<=.8251);assert.ok(steps>rate);rate=steps;
  }
});
