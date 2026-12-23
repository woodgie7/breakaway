// Runtime parameters. The local editor and its ranges live outside web/.
export const normal=Object.freeze({
  movement:'Momentum', speed:7.82, strafe:8.33, reverse:5.98, accel:34, brake:27, turn:48,
  air:14, gravity:23.5, jump:9.35, buffer:310, grace:145, grip:1, sandGrip:.66, iceGrip:.19,
  sandSpeed:.62, waterSpeed:.4, driftSpeed:.49, slideTime:.73, slideKick:2.6, slideDrag:5.6, slideTurn:10, minSlide:3,
  dashSpeed:15.3, dashTime:.22, dashRest:.94, dodgeSafe:.27, carry:.76, vault:'Auto', vaultSpeed:3.6,
  vaultHeight:1.03, vaultLift:7.25, stride:1.79,
  camera:'Shoulder', fov:63, distance:3.86, shoulder:0.8, height:2.13, pitch:-6.1, rise:0.58,
  follow:18, roll:1.1, widen:4.7, motion:'Full',
  mouse:'Look', sensitivity:.09, invert:true, swipe:.19, drag:9, assist:'Light', cone:3.1,
  reach:25, lead:.78, idle:2.72,
  sight:'HD', size:20, color:'Cyan', weight:3.2, outline:2.6, dot:2.1, markTime:.23, ready:true,
  throwing:'Aimed', wind:.13, reload:.22, ballSpeed:36, arc:7, specialWind:.16, specialSpeed:28,
  specialArc:17, specialRest:.63, blast:7.5, ballRadius:.68, trail:7, hand:.47,
  reactions:'Directional', freeze:46, knock:3.8, flinch:.19, stumble:.38, recover:.32, flash:.19,
  shake:.48, recoil:.63, particles:1, popups:.73, healDelay:1.36,
  enemies:'Tactical', notice:32, alert:.43, enemySpeed:3.55, cover:1.15, rethink:.83,
  evasion:.68, sidestep:6.2, tell:.85, interval:1.24, jitter:.35, enemyBall:14.75, error:.78,
  predict:.65, throwers:2, chase:7, density:'Normal', rearRange:14, separation:.45, wave:1, enemyHP:2,
  hazard:true, dropStyle:'Intercept', warning:1.5, dropSide:'Seeded', hazardWidth:11.4, dropHeight:9.5, shadow:.87,
  shock:4.8, wreckage:1, dropShake:1,
  surface:'Course', wildlife:'Random', animalWarning:1.32, gap:true, pickup:1, damage:true, difficulty:'Normal', hearts:5, seconds:168, penalty:10,
  syrupGrip:.42, bossHP:9, shieldTime:2.35, tapeSpeed:11.4,
  hitWidth:.57, speedScale:1, graphics:'Auto', renderScale:1, fog:0.0162, sunlight:4.84, sky:.86,
  rim:.47, shadows:true, contrast:.85, saturation:.84, cueScale:1, dust:.67,
  soundtrack:'By country', music:37, voices:82, captions:true, effects:88, muted:false, impactVolume:1.12, warningVolume:1, steps:0.76, tempo:1,
  story:true, openingHold:.57, reunionHold:1.16, callTime:3.75, quipDelay:.62, intro:2.4, routeCue:2.6, message:1.7, urgent:12
});
export const challenge=Object.freeze({
  difficulty:'Hard', density:'Hard', hearts:4, seconds:132, healDelay:.98, tell:.64, interval:1.12,
  jitter:.25, enemyBall:15.4, error:.61, predict:.71, throwers:3, evasion:.71,
  bossHP:12, shieldTime:3.12, tapeSpeed:13.7, rearRange:17,
  hitWidth:.661, penalty:25, alert:.28, separation:.19
});
export const insane=Object.freeze({...challenge,
  difficulty:'Insane', density:'Insane', seconds:124, healDelay:1.02, tell:.53, interval:.94,
  enemyBall:16.6, error:.54, predict:.76, throwers:5, evasion:.75, rearRange:20,
  bossHP:15, shieldTime:3.25, tapeSpeed:14.4, hitWidth:.69, alert:.17, separation:.105
});
export function difficulty(base,mode){
  const profile=mode==='Insane'?insane:mode===true||mode==='Hard'?challenge:normal;
  const v={...base};
  for(const key of Object.keys(challenge))v[key]=profile[key];
  return v;
}
export const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
export const mix=(a,b,u)=>a+(b-a)*u;
export const approach=(v,goal,delta)=>v+clamp(goal-v,-delta,delta);
export const damp=(v,goal,rate,dt)=>mix(v,goal,1-Math.exp(-rate*dt));
export const radians=Math.PI/180;
