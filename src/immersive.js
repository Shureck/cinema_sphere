import * as T from 'three'
import {$,icon,warn} from './ui.js'

export function fullscreen(panel,isPanelOpen){
 const doc=document,body=doc.body,c=doc.documentElement
 let hideTimer,emulated=false,start
 function visible(on){
   clearTimeout(hideTimer);clearTimeout(idleTimer);body.classList.remove('idle')
   body.classList.toggle('clean',!on)
   if(!on)panel(null)
   else if(full())hideTimer=setTimeout(()=>{if(!isPanelOpen())visible(false)},3000)
   doc.dispatchEvent(new Event('viewer-dirty'))
 }
 const full=()=>Boolean(doc.fullscreenElement||doc.webkitFullscreenElement||emulated)
 function sync(){
    body.classList.remove('idle')
    body.classList.toggle('immersive',full())
    const label=full()?'Выйти из полноэкранного режима':'На весь экран'
    $('full').title=label;$('full').setAttribute('aria-label',label)
    $('full').innerHTML=icon(full()?'X':'Maximize')
    visible(!full())
    if(!full())doc.dispatchEvent(new Event('exit-stereo'))
 }
 function enter(){
   if(full()){visible(false);return}
   const request=c.requestFullscreen||c.webkitRequestFullscreen
   const fallback=()=>{emulated=true;sync()}
   if(!request){fallback();return}
   try{Promise.resolve(request.call(c)).catch(fallback)}catch{fallback()}
 }
 function exit(){
   if(emulated){emulated=false;sync();return}
   const close=doc.exitFullscreen||doc.webkitExitFullscreen
   if(close&&full())close.call(doc)
   else visible(true)
 }
 $('full').onclick=()=>full()?exit():enter()
 doc.addEventListener('fullscreenchange',sync)
 doc.addEventListener('webkitfullscreenchange',sync)
 $('hide').onclick=()=>visible(false)
 const canvas=$('dome-canvas')
 canvas.addEventListener('pointerdown',e=>{
    start=e.isPrimary&&!isPanelOpen()?[e.clientX,e.clientY]:null
    panel(null)
 })
 canvas.addEventListener('pointermove',e=>{
   if(start&&Math.hypot(start[0]-e.clientX,start[1]-e.clientY)>7)start=null
 })
 canvas.addEventListener('pointercancel',()=>start=null)
 canvas.addEventListener('pointerup',()=>{
   if(start&&(body.classList.contains('clean')||full()))visible(body.classList.contains('clean'))
   else if(full()&&!body.classList.contains('clean'))visible(true)
   start=null
 })
 doc.addEventListener('keydown',e=>{
    if(e.key==='Escape'){panel(null);exit()}
    if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return
    if(e.code==='KeyF')$('full').click()
    if(e.code==='KeyH')visible(body.classList.contains('clean'))
 })
 let idleTimer
 function show(e){
    if(full()){
      if(e.type!=='cinema-play'&&e.target!==canvas&&!body.classList.contains('clean'))visible(true)
      return
    }
    body.classList.remove('idle');clearTimeout(idleTimer)
    idleTimer=setTimeout(()=>{
      if(!full()&&!isPanelOpen()&&!$('video').hidden&&$('play').dataset.playing==='1')body.classList.add('idle')
    },2600)
 }
 for(const evt of ['pointermove','pointerdown','keydown','wheel','touchstart','cinema-play'])doc.addEventListener(evt,show,{passive:true})
 doc.addEventListener('enter-stereo',enter)
 doc.addEventListener('close-cinema',exit)
}

export function immersiveViewer(renderer,scene,camera,ctrl,cfg,panel,prepare){
 const stereo=new T.StereoCamera()
 stereo.aspect=.5;stereo.eyeSep=.064
 const body=document.body
 let active=false,session,tracking=false,home=null,latest=null,initial=null
 const gyro=window.DeviceOrientationEvent
 function orient(e){
   if(e.alpha==null||e.beta==null||e.gamma==null)return
   const angle=window.screen.orientation?.angle??window.orientation??0
   latest=new T.Quaternion().setFromEuler(new T.Euler(e.beta*Math.PI/180,e.alpha*Math.PI/180,-e.gamma*Math.PI/180,'YXZ'))
     .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2))
     .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-angle*Math.PI/180))
   if(!initial)initial=latest.clone().invert()
   document.dispatchEvent(new Event('viewer-dirty'))
 }
 function stop(){
   active=false;tracking=false;initial=null;latest=null
   window.removeEventListener('deviceorientation',orient)
   body.classList.remove('stereo')
   $('vr').innerHTML=icon('Glasses')+' VR'
   $('vr').title='Открыть в VR'
   ctrl.aim(cfg.view,undefined,true)
 }
 document.addEventListener('exit-stereo',()=>{if(active)stop()})
 $('vr').onclick=()=>{
    if(active){document.dispatchEvent(new Event('close-cinema'));return}
    panel('vr')
 }
 $('webxr').onclick=async()=>{
    try{
      if(session)return await session.end()
      if(!navigator.xr)throw Error('WebXR')
      prepare()
      session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor']})
      session.addEventListener('end',()=>{session=null},{once:true})
      await renderer.xr.setSession(session)
    }catch{
      if(session)await session.end().catch(()=>{})
      session=null;panel('vr');warn('Нет доступного шлема WebXR. Можно включить стереопару.')
    }
 }
 async function start(motion){
    prepare()
    active=true
    home=camera.quaternion.clone()
    body.classList.add('stereo')
    $('vr').innerHTML=icon('X')+' VR';$('vr').title='Закрыть стереопару'
    const permission=motion&&gyro?.requestPermission?gyro.requestPermission():null
    document.dispatchEvent(new Event('enter-stereo'))
    if(motion){
      try{
        if(permission&&await permission!=='granted')throw Error()
        if(!active)return
        tracking=true
        window.addEventListener('deviceorientation',orient)
      }catch{tracking=false}
    }
 }
 $('pair').onclick=()=>start(false)
 $('gyro').hidden=!gyro
 $('gyro').onclick=()=>start(true)
 const check=async()=>{
    let ok=false
    try{ok=await navigator.xr?.isSessionSupported('immersive-vr')}catch{}
    $('xrStatus').textContent=ok?'Шлем доступен. Для выхода используйте системную кнопку VR.':
      'Браузер не обнаружил шлем WebXR. Можно подключить шлем или включить стереопару на телефоне.'
    $('webxr').disabled=!ok
 }
 navigator.xr?.addEventListener('devicechange',check)
 check()
 return {get active(){return active},draw(w,h){
    if(tracking&&initial&&latest)camera.quaternion.copy(home).multiply(initial).multiply(latest)
    camera.updateMatrixWorld()
    stereo.update(camera)
    renderer.setScissorTest(true)
    for(const [i,eye] of [stereo.cameraL,stereo.cameraR].entries()){
      renderer.setViewport(i*w/2,0,w/2,h);renderer.setScissor(i*w/2,0,w/2,h)
      renderer.render(scene,eye)
    }
    renderer.setScissorTest(false);renderer.setViewport(0,0,w,h)
 }}
}
