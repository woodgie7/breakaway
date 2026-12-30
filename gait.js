// Shared step timing. The simulation advances the phase and the rig places the
// feet from the same numbers, so a planted foot stays still on the ground.
const {sin,cos,min,max,PI}=Math,TAU=PI*2;
export const sprint=7.4;
// Rig sizes. Speeds are divided by these before asking for a step length.
export const bodyScale={hero:1,boss:1.35,agent:.985};
// Steps get longer with speed up to a sprint, then only the rate increases.
// `cadence` is radians of phase per metre at a full sprint.
export function strideAt(speed,cadence=1.89){
  const part=min(1,max(.07,speed/sprint))**.6,length=TAU/cadence*part;
  // Keep the foot within reach of the hip. Slow steps stay down for longer.
  return {part,length,plant:min(.62,.825/length)};
}
export const phaseRate=(speed,cadence,scale=1)=>TAU/(strideAt(speed/scale,cadence).length*scale);
// Cyclic foot track. In the plant interval, dZ/d(distance) is exactly one.
// The take-off and recovery follow a cubic Hermite curve back to contact.
// Writes the foot offset and returns the heel angle.
export function footTrack(u,out,{length,plant,part}){
  const reach=length*plant*.5;
  if(u<plant){out.y=.112;out.z=length*u-reach;return 0}
  const t=(u-plant)/(1-plant),drift=length*(1-plant),e=t*t*(3-2*t);
  out.z=reach-2*reach*e+drift*(t-3*t*t+2*t*t*t);
  const lift=sin(t*PI),high=.24+.76*part*part;
  out.y=.112+high*(lift*lift*(.373+.151*cos(t*PI))+.086*max(0,sin(TAU*t))**2);
  return (-.93*lift*lift-.37*sin(TAU*t))*(.45+.55*part);
}
