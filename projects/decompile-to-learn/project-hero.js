import {loadVideoSource, retryVideoSource} from './video-source.js?v=20261204-web-v2';
import {heroThumbnail} from './image-previews.js?v=20261204-previews';

// The visible film and one prepared successor use two bounded video slots.
const $=s=>document.querySelector(s),stage=$('#hero-viewport'),frame=$('.cinema-frame');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const dialog=$('#image-dialog'),connection=navigator.connection;
const slots=[$('#hero-video'),$('#hero-video-buffer')].map(el=>({el,index:-1,version:0,decoded:false}));
let active=slots[0],standby=slots[1],pending=null,scenes=[],selected=0,requested=0;
let visible=frame.getBoundingClientRect().bottom>0&&frame.getBoundingClientRect().top<innerHeight,wantsPlay=!reduced;
let blocked=false,failed=false,generation=0,nativeFullscreen=false,deferredIndex=null;
const copy={
 play:'Play video',pause:'Pause video',replay:'Replay',fullscreen:'Full screen',
 loading:'Loading video…',failed:'Video unavailable. Select another video or replay to retry.'
};
const t=k=>copy[k]||k;
const isExposed=()=>!document.hidden&&!dialog.open&&(visible||nativeFullscreen);
const canPlay=()=>isExposed()&&wantsPlay&&!blocked&&!failed;
const currentRequest=request=>pending===request&&request.token===generation;
function updateControls(){
 for(const [i,b] of [...document.querySelectorAll('[data-film-choice]')].entries()){
  b.querySelector('span').textContent=scenes[i].name;b.setAttribute('aria-label',scenes[i].name);b.setAttribute('aria-pressed',String(i===requested));
 }
 $('#scene-tour').textContent=t(wantsPlay&&!blocked&&!failed?'pause':'play');
 $('#scene-tour').setAttribute('aria-pressed',String(wantsPlay&&!blocked&&!failed));
 $('#film-replay').textContent=t('replay');$('#film-fullscreen').textContent=t('fullscreen');
 const scene=scenes[selected];
 active.el.setAttribute('aria-label',(scene?.name||'')+' — 3D reconstruction video');
 $('#scene-loading').textContent=t(failed?'failed':'loading');
}
function cancelReveal(request){
 if(!request)return;
 if(request.frameCallback!==undefined)request.slot.el.cancelVideoFrameCallback?.(request.frameCallback);
 clearTimeout(request.fallback);cancelAnimationFrame(request.animation);
}
function loadSlot(slot,index,retry=false){
 if(slot.index===index&&slot.el.hasAttribute('src')&&!slot.el.error&&!retry)return;
 const scene=scenes[index],video=slot.el;
 if(slot.index!==index||retry)slot.resumeTime=0;
 slot.version++;slot.index=index;slot.decoded=false;video.pause();video.loop=false;
 video.dataset.scene=scene.id;video.dataset.fit=scene.fit||'cover';
 video.dataset.bufferReady='false';video.poster=scene.poster;video.preload='auto';
 loadVideoSource(video,scene.video);video.load();
}
function unloadSlot(slot){
 if(slot===active||pending?.slot===slot)return;
 const video=slot.el;
 slot.version++;slot.index=-1;slot.decoded=false;video.pause();video.preload='none';
 video.removeAttribute('src');video.removeAttribute('poster');
 delete video.dataset.scene;delete video.dataset.fit;
 video.dataset.bufferReady='false';video.load();
}
function activeBufferedToEnd(){
 const video=active.el;
 if(!Number.isFinite(video.duration)||video.duration<=0)return false;
 for(let i=0;i<video.buffered.length;i++){
  if(video.buffered.start(i)<=video.currentTime+.05&&video.buffered.end(i)>=video.duration-.1)return true;
 }
 return false;
}
function warmNext(){
 if(!scenes.length||!canPlay()||pending||!active.decoded||nativeFullscreen||connection?.saveData||/2g/.test(connection?.effectiveType||'')||!activeBufferedToEnd())return;
 const index=(active.index+1)%scenes.length;
 stage.dataset.bufferedScene=scenes[index].id;loadSlot(standby,index);
}
function commit(request){
 if(!currentRequest(request)||request.slot.el.readyState<2)return;
 cancelReveal(request);
 const previous=active,incoming=request.slot;
 previous.el.pause();previous.el.classList.remove('is-active');previous.el.setAttribute('aria-hidden','true');
 previous.el.id='hero-video-buffer';incoming.el.id='hero-video';
 active=incoming;standby=slots.find(slot=>slot!==active);selected=requested=request.index;
 incoming.decoded=true;incoming.el.classList.add('is-active');incoming.el.removeAttribute('aria-hidden');
 standby.el.id='hero-video-buffer';standby.el.classList.remove('is-active');standby.el.setAttribute('aria-hidden','true');
 pending=null;
 // The former visible film is now obsolete. Stop its fetch before warming the
 // next film so a slow connection can finish buffering the active one first.
 unloadSlot(standby);
 const scene=scenes[selected],fallback=$('.scene-fallback');
 fallback.src=scene.poster;fallback.alt=scene.name;fallback.dataset.fit=scene.fit||'cover';
 stage.dataset.scene=scene.id;stage.dataset.fit=scene.fit||'cover';
 delete stage.dataset.pendingScene;delete stage.dataset.bufferedScene;
 stage.classList.add('ready');stage.setAttribute('aria-busy','false');$('#scene-loading').hidden=true;
 updateControls();
 if(!canPlay())incoming.el.pause();else{syncPlayback();warmNext();}
}
function revealIncoming(request){
 if(!currentRequest(request)||request.revealing||request.slot.el.readyState<2)return;
 request.revealing=true;
 const video=request.slot.el,reveal=()=>{if(currentRequest(request))commit(request);};
 // Prefer a presented frame; HAVE_CURRENT_DATA also guarantees a decoded frame.
 // A bounded fallback handles hidden-video frame callback throttling.
 if(video.requestVideoFrameCallback)request.frameCallback=video.requestVideoFrameCallback(reveal);
 const afterPaint=()=>{request.animation=requestAnimationFrame(()=>{request.animation=requestAnimationFrame(reveal);});};
 if(video.paused||!video.requestVideoFrameCallback)afterPaint();else request.fallback=setTimeout(afterPaint,120);
}
function playIncoming(request){
 if(!currentRequest(request))return;
 const video=request.slot.el;
 if(!canPlay()){video.pause();request.starting=false;revealIncoming(request);return;}
 if(request.starting){if(!video.paused)revealIncoming(request);return;}
 request.starting=true;
 const version=request.slot.version;
 video.play().then(()=>{
  if(!currentRequest(request)||request.slot.version!==version)return;
  if(!canPlay()){video.pause();request.starting=false;}
  revealIncoming(request);
 }).catch(error=>{
  if(!currentRequest(request)||request.slot.version!==version||error.name==='AbortError')return;
  request.starting=false;blocked=true;video.pause();updateControls();revealIncoming(request);
 });
 if(video.readyState>=2&&!video.paused)revealIncoming(request);
}
function choose(index,{retry=false,restart=false}={}){
 if(!scenes[index])return;
 if(nativeFullscreen){deferredIndex=index;return;}
 cancelReveal(pending);pending=null;generation++;
 slots.forEach(slot=>slot.el.pause());requested=index;failed=blocked=false;
 if(index===active.index&&active.el.hasAttribute('src')&&stage.classList.contains('ready')&&!retry){
  unloadSlot(standby);
  if(restart)active.el.currentTime=0;
  delete stage.dataset.pendingScene;stage.setAttribute('aria-busy','false');$('#scene-loading').hidden=true;
  updateControls();syncPlayback();return;
 }
 const incoming=active.index<0||(!active.el.hasAttribute('src')&&active.index===index)?active:standby;
 if(restart)incoming.resumeTime=0;
 loadSlot(incoming,index,retry);
 if(restart&&incoming.el.readyState>=1)incoming.el.currentTime=0;
 const request={slot:incoming,index,token:generation,starting:false,revealing:false};pending=request;
 stage.dataset.pendingScene=scenes[index].id;stage.setAttribute('aria-busy','true');
 $('#scene-loading').hidden=stage.classList.contains('ready');updateControls();playIncoming(request);
}
function advance(){
 if(pending||!scenes.length||!canPlay()||!active.el.ended)return;
 if(nativeFullscreen){active.el.currentTime=0;syncPlayback();return;}
 choose((active.index+1)%scenes.length);
}
function syncPlayback(){
 if(!isExposed()){
  // Pausing alone still downloads an auto-preloaded film. Release those requests
  // while a modal or another section is visible, then restore the playhead.
  cancelReveal(pending);pending=null;generation++;
  unloadSlot(standby);
  if(active.el.hasAttribute('src')){
   active.resumeTime=active.el.currentTime;active.version++;active.decoded=false;
   active.el.pause();active.el.removeAttribute('src');active.el.preload='none';active.el.load();
  }
  return;
 }
 if(!canPlay()){
  slots.forEach(slot=>slot.el.pause());
  unloadSlot(standby);
  if(pending){pending.starting=false;revealIncoming(pending);}return;
 }
 if(pending){playIncoming(pending);return;}
 if(active.index<0||!active.el.hasAttribute('src')){if(scenes.length)choose(requested);return;}
 if(active.el.ended){advance();return;}
 const version=active.version,slot=active;
 active.el.play().then(()=>{
  if(slot===active&&version===slot.version&&canPlay())warmNext();
 }).catch(error=>{
  if(slot!==active||version!==slot.version||error.name==='AbortError')return;
  blocked=true;updateControls();
 });
}
slots.forEach(slot=>{
 const video=slot.el;video.muted=true;video.playbackRate=1;
 video.addEventListener('loadedmetadata',()=>{
  if(slot.resumeTime>0){video.currentTime=Math.min(slot.resumeTime,video.duration);slot.resumeTime=0;}
 });
 video.addEventListener('loadeddata',()=>{
  if(video.readyState<2||slot.index<0)return;
  slot.decoded=true;video.dataset.bufferReady='true';
  if(pending?.slot===slot)playIncoming(pending);
 });
 video.addEventListener('playing',()=>{
  if(!canPlay()||(slot!==active&&pending?.slot!==slot)){video.pause();return;}
  if(pending?.slot===slot)revealIncoming(pending);else if(slot===active)warmNext();
 });
 for(const event of ['progress','canplaythrough'])video.addEventListener(event,()=>{if(slot===active)warmNext();});
 video.addEventListener('ended',()=>{if(slot===active)advance();});
 video.addEventListener('error',()=>{
  slot.decoded=false;video.dataset.bufferReady='false';
  if(retryVideoSource(video)){
   slot.version++;
   if(pending?.slot===slot){cancelReveal(pending);pending.starting=false;pending.revealing=false;}
   if(slot===active||pending?.slot===slot){failed=blocked=false;syncPlayback();}
   return;
  }
  if(slot!==active&&pending?.slot!==slot)return;
  failed=true;slots.forEach(item=>item.el.pause());cancelReveal(pending);
  stage.setAttribute('aria-busy','false');$('#scene-loading').hidden=false;updateControls();
 });
 video.addEventListener('webkitbeginfullscreen',()=>{nativeFullscreen=true;video.loop=true;video.controls=true;});
 video.addEventListener('webkitendfullscreen',()=>finishNativeFullscreen());
});
$('#scene-tour').addEventListener('click',()=>{
 wantsPlay=blocked||failed?true:!wantsPlay;blocked=false;
 if(failed){choose(requested,{retry:true});return;}updateControls();syncPlayback();
});
$('#film-replay').addEventListener('click',()=>{
 wantsPlay=true;blocked=false;
 if(failed||pending)choose(requested,{retry:failed,restart:true});else{active.resumeTime=0;active.el.currentTime=0;updateControls();syncPlayback();}
});
$('#film-fullscreen').addEventListener('click',async()=>{
 try{
  if(frame.requestFullscreen)await frame.requestFullscreen();
  else if(active.el.webkitEnterFullscreen)active.el.webkitEnterFullscreen();
  else if(active.el.requestFullscreen)await active.el.requestFullscreen();
 }catch{active.el.controls=true;}
});
function finishNativeFullscreen(){
 nativeFullscreen=false;slots.forEach(slot=>{slot.el.loop=false;slot.el.controls=false;});
 if(deferredIndex!==null){const index=deferredIndex;deferredIndex=null;choose(index);}else{advance();syncPlayback();}
}
document.addEventListener('fullscreenchange',()=>{
 const native=slots.some(slot=>document.fullscreenElement===slot.el);
 if(native){nativeFullscreen=true;active.el.loop=true;active.el.controls=true;}else if(nativeFullscreen)finishNativeFullscreen();
});
document.addEventListener('visibilitychange',()=>{advance();syncPlayback();});
new MutationObserver(()=>{syncPlayback();}).observe(dialog,{attributes:true,attributeFilter:['open']});
new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;advance();syncPlayback();}).observe(frame);
addEventListener('pagehide',()=>{visible=false;syncPlayback();});
addEventListener('pageshow',()=>{visible=frame.getBoundingClientRect().bottom>0&&frame.getBoundingClientRect().top<innerHeight;syncPlayback();});
updateControls();
try{
 const response=await fetch('assets/tours/scenes.json?v=20261204-perf');if(!response.ok)throw Error('Scene list unavailable');
 scenes=await response.json();
 const rail=$('.scene-choices');rail.style.setProperty('--scene-count',scenes.length);
 scenes.forEach((scene,i)=>{
  const b=document.createElement('button');b.type='button';b.dataset.filmChoice=scene.id;b.dataset.fit=scene.fit||'cover';
  const image=document.createElement('img');image.alt='';image.width=128;image.height=60;image.loading='lazy';image.decoding='async';
  image.addEventListener('error',()=>{image.src=scene.poster;},{once:true});
  image.src=heroThumbnail(scene.poster);
  const label=document.createElement('span'),number=document.createElement('small');number.textContent=String(i+1).padStart(2,'0');
  b.append(image,label,number);b.addEventListener('click',()=>{if(i!==requested||failed)choose(i,{retry:failed});});rail.append(b);
 });
 updateControls();stage.setAttribute('aria-busy','false');$('#scene-loading').hidden=true;
 syncPlayback();
}catch{failed=true;stage.setAttribute('aria-busy','false');$('#scene-loading').hidden=false;updateControls();}
