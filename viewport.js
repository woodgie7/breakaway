// Two thumbs are independent controls. A browser can still change its
// visual viewport even when the canvas opts out of native gestures.
export function watchViewport(frame,app,input,resize){
 const view=window.visualViewport;
 const fingers={capture:true,passive:false};
 const playing=()=>app.mode==='play';
 const prevent=e=>{if(playing()&&e.cancelable)e.preventDefault()};
 for(const name of ['gesturestart','gesturechange','gestureend'])
  document.addEventListener(name,prevent,fingers);
 function multi(e){
  if(e.touches.length>1)prevent(e);
 }
 document.addEventListener('touchstart',multi,fingers);
 document.addEventListener('touchmove',multi,fingers);
 // The field and pad act on pointer events. Suppress the extra double-tap
 // action there, keeping native clicks for Pause, sound and menu controls.
 document.addEventListener('touchend',e=>{
  if(e.target.closest?.('#field,#touch'))prevent(e);
 },fingers);

 let width=innerWidth,height=innerHeight,last='';
 function fit(){
  const w=innerWidth,h=innerHeight;
  if(w<=0||h<=0)return;
  const changed=w!==width||h!==height;
  const turned=w!==width&&(w>h)!==(width>height);
  width=w;height=h;
  // When a phone overrides the zoom limit, cover exactly the visible
  // rectangle. The WebGL buffer stays at its normal resolution while
  // the browser pans. Leave ordinary desktop and menu zoom alone.
  const scaled=view&&view.scale>1.005&&view.width>0&&view.height>0&&
   (input.touch||navigator.maxTouchPoints>0)&&(playing()||last);
  const transform=scaled?'translate('+view.offsetLeft+'px,'+view.offsetTop+'px) scale('+view.width/w+','+view.height/h+')':'';
  const moved=last!==transform;
  if(moved)frame.style.transform=transform;
  last=transform;
  if(turned)input.clear();
  else if(changed||moved)input.rebase();
  if(changed)resize();
 }
 // The fixed game frame uses offsets relative to the layout viewport.
 addEventListener('resize',fit);
 addEventListener('pageshow',fit);
 view?.addEventListener('resize',fit);
 view?.addEventListener('scroll',fit);
 app.subscribe(kind=>{if(kind==='play')fit()});
 fit();
}
