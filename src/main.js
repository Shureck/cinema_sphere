import * as T from 'three'
import { VRButton } from 'three/addons/webxr/VRButton.js'
import '@fontsource-variable/manrope'
import './style.css'
import {createDome} from './dome.js'
import {createRoom} from './room.js'
import {cameraControl} from './camera.js'
import {VIEWS,MODES,eyeAt,RAD} from './geometry.js'
import {setupMedia} from './media.js'
import {transport} from './transport.js'
import {downloadCanvas} from './export.js'
import {shell,icon,paintSeats,$,store,restore,warn} from './ui.js'
import {pwa} from './pwa.js'

const page=document.body.dataset.tool
const defaults={mode:'fit',view:'center',eye:1.2,fov:60,scale:1,turn:0,dx:0,dy:0,marker:false,grid:false,cropZone:false,light:'cinema',led:false,quality:'auto'}
const cfg=restore('viewer',defaults)
if(!VIEWS.some(v=>v.id===cfg.view))cfg.view='center'
if(!MODES[cfg.mode])cfg.mode='fit'
const panel=shell(page,cfg)
pwa()
const canvas=$('dome-canvas')
if(!canvas.getContext('webgl2',{alpha:false,antialias:true,xrCompatible:true})){
  $('notice').hidden=false;$('notice').textContent='Для просмотра включите WebGL 2 и аппаратное ускорение в браузере.'
  throw Error('WebGL2 unavailable')
}
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
renderer.setClearColor(0x040913)
renderer.xr.enabled=page==='index'
renderer.xr.setReferenceSpaceType('local')
const scene=new T.Scene(),eyeRig=new T.Group()
scene.add(eyeRig)
const camera=new T.PerspectiveCamera(cfg.fov,1,.04,150)
eyeRig.add(camera)
const dome=createDome(scene,page==='converter')
const room=createRoom(scene)
let quality,auto=matchMedia('(pointer:coarse)').matches?'medium':'high',compare=false,dirty=true,previous=0
let media,bar,toolUpdate,loader,orbit=false
function changed(){dirty=true}
const ctrl=cameraControl(camera,canvas,cfg,refreshFov)
function refreshFov(){
 $('fov').value=cfg.fov;$('degrees').textContent=Math.round(cfg.fov)+'°';store('viewer',cfg);changed()
}
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h||renderer.xr.isPresenting)return
 camera.aspect=w/h;camera.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(window.devicePixelRatio,{low:1,medium:1.45,high:2}[quality]||1))
 renderer.setSize(w,h,false);changed()
}
new ResizeObserver(resize).observe(canvas)
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();warn('Графический контекст потерян. Ожидаем восстановления.')})
canvas.addEventListener('webglcontextrestored',()=>location.reload())
function apply(){
 document.body.classList.toggle('raw',cfg.mode==='raw'&&!compare)
 const level=cfg.quality==='auto'?auto:cfg.quality
 if(quality!==level){
   quality=level;room.setQuality(level);resize();media?.resize()
 }
 $('qualityHint').textContent='Сейчас · '+({high:'Высокая',medium:'Средняя',low:'Экономная'})[quality]
 room.setLight(cfg.light,cfg.led)
 dome.calibrate(cfg)
 $('mode-label').textContent=MODES[cfg.mode]
 $('modeHint').textContent={
    fit:'Вся площадь круга 180° вписывается в полотно. Рабочий профиль МИРЭА.',
    crop:'За краем полотна остаётся всё, что дальше 72,6% радиуса.',
    pad:'Имитация обрезки с компенсирующими полями для обычного файла 180°. Готовый файл с полями смотрите в режиме обрезки.',
    raw:'Прямая развёртка. Внизу круга — сцена, в центре — вершина.',
    manual:'Сдвиг в долях радиуса. Положительные значения смещают выборку вправо и вниз.'
 }[cfg.mode]
 $('manual').hidden=cfg.mode!=='manual'
 $('mode-label').onclick=()=>panel('projection')
 $('placeName').innerHTML='<span>'+VIEWS.find(v=>v.id===cfg.view).label+'</span>'+icon('ChevronDown')
 for(const id of ['view','mode','light','quality'])for(const b of $(id).children){
    b.classList.toggle('on',b.dataset.value===cfg[id]);b.setAttribute('aria-pressed',b.classList.contains('on'))
 }
 for(const id of ['marker','grid','cropZone','led'])$(id).checked=cfg[id]
 for(const id of ['eye','scale','turn','dx','dy']){
    $(id).value=cfg[id];$(id+'Value').textContent=String(cfg[id]).replace('.',',')+$(id).dataset.unit
 }
 $('compare').classList.toggle('on',compare)
 $('grid-labels').hidden=!compare
 document.body.classList.toggle('comparing',compare)
 $('projection').classList.toggle('marked',cfg.mode!=='fit')
 $('guides').classList.toggle('marked',cfg.grid||cfg.marker||cfg.cropZone)
 paintSeats(cfg.view);refreshFov()
}
for(const id of ['view','mode','light','quality']){
 $(id).onclick=e=>{
   const value=e.target.closest('button')?.dataset.value
   if(!value)return
   cfg[id]=value
   if(id==='view'||id==='mode')stopOrbit()
   if(id==='view'){
     if(cfg.mode==='raw')cfg.mode='fit'
     compare=false;ctrl.aim(value);panel(null)
   }
   if(id==='mode'){compare=false;if(value!=='manual')panel(null)}
   apply()
 }
}
for(const id of ['marker','grid','cropZone','led'])$(id).onchange=e=>{cfg[id]=e.target.checked;apply()}
for(const id of ['eye','scale','turn','dx','dy'])$(id).oninput=e=>{cfg[id]=Number(e.target.value);if(id==='eye')ctrl.aim(cfg.view);apply()}
$('save').onclick=()=>{const {turn,scale,dx,dy}=cfg;store('profile',{turn,scale,dx,dy});warn('Профиль сохранён на устройстве')}
$('recall').onclick=()=>{const saved=restore('profile');if(saved.scale){Object.assign(cfg,saved);apply()}else warn('Нет сохранённого профиля')}
$('reset').onclick=()=>{stopOrbit();Object.assign(cfg,defaults);ctrl.aim(cfg.view);ctrl.fov(cfg.fov);compare=false;apply()}
$('fov').oninput=e=>ctrl.fov(+e.target.value)
function stopOrbit(){
  if(!orbit)return
  orbit=false;ctrl.orbit(false);$('orbit').classList.remove('on')
}
$('compare').onclick=()=>{stopOrbit();compare=!compare;panel(null);apply()}
for(const [id,direction] of [['home','screen'],['up','zenith'],['stage','stage']]){
 $(id).onclick=()=>{stopOrbit();compare=false;if(cfg.mode==='raw')cfg.mode='fit';ctrl.aim(cfg.view,direction);apply()}
}
apply();resize()
const limit=()=>Math.min(renderer.capabilities.maxTextureSize,{low:2048,medium:4096,high:8192}[quality])
const shared={renderer,dome,warn,low:quality==='low'||matchMedia('(pointer:coarse)').matches,
 loaded(name,w,h){$('filename').textContent=name+' · '+w+' × '+h;panel(null);changed()}}
const tools=$('toolControls')
if(page==='index'){
  media=setupMedia(dome,{limit,warn,dirty:changed,change:item=>{bar.change(item);changed()}})
  bar=transport(media,panel)
  loader=file=>media.loadFile(file)
  const src=new URLSearchParams(location.search).get('media')
  $('filename').textContent='Разметка 180°'
  if(src)media.loadMediaFromURL(src)
  const vr=VRButton.createButton(renderer)
  vr.title='Войти в VR';vr.setAttribute('aria-label','Виртуальная реальность')
  $('xr').append(vr)
  $('xr').hidden=true
  const hint=document.createElement('p')
  hint.textContent='VR доступен при подключении совместимого шлема через WebXR и доверенный HTTPS или localhost.'
  $('panel-help').append(hint)
  navigator.xr?.isSessionSupported('immersive-vr').then(ok=>$('xr').hidden=!ok).catch(()=>{})
  renderer.xr.addEventListener('sessionstart',()=>{
    eyeRig.position.fromArray(eyeAt(cfg.view,cfg.eye))
    eyeRig.rotation.y=cfg.view==='stage'?0:Math.PI
    camera.position.set(0,0,0);camera.rotation.set(0,0,0)
    room.group.visible=cfg.view!=='optic'
  })
  renderer.xr.addEventListener('sessionend',()=>{
    eyeRig.position.set(0,0,0);eyeRig.rotation.y=0;ctrl.aim(cfg.view,undefined,true);resize()
  })
}else{
  const initialize=async()=>{
    if(page==='converter'){
      loader=(await import('./converter-main.js')).converter(tools,shared)
      $('filename').textContent='Панорама 360°'
    }else{
      toolUpdate=(await import('./perspective-main.js')).perspective(tools,shared)
      $('filename').textContent='Модель комнаты'
      const button=document.createElement('button')
      button.textContent='Орбита вокруг купола';button.id='orbit'
      button.onclick=()=>{
        if(orbit)stopOrbit()
        else{orbit=true;cfg.mode='fit';compare=false;ctrl.orbit(true);button.classList.add('on')}
        apply();panel(null)
      }
      tools.prepend(button)
    }
    if(innerWidth>=760)panel('tool')
    changed()
  }
  initialize().catch(e=>warn(e.message))
}
let drag=0
document.addEventListener('dragenter',e=>{e.preventDefault();if(loader&&++drag>0)$('drop').hidden=false})
document.addEventListener('dragleave',()=>{if(--drag<1){drag=0;$('drop').hidden=true}})
document.addEventListener('dragover',e=>e.preventDefault())
document.addEventListener('drop',e=>{
  e.preventDefault();drag=0;$('drop').hidden=true;panel(null)
  const f=e.dataTransfer.files[0]
  if(f)loader?.(f)
})
function render(){
 toolUpdate?.()
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(compare){
    const cols=w>h?3:2,rows=6/cols
    $('grid-labels').style.gridTemplateColumns='repeat('+cols+',1fr)'
    renderer.setScissorTest(true)
    for(let i=0;i<6;i++){
      const rect=[(i%cols)*w/cols,(rows-1-Math.floor(i/cols))*h/rows,w/cols,h/rows]
      renderer.setViewport(...rect);renderer.setScissor(...rect)
      const aspect=rect[2]/rect[3]
      room.group.visible=true
      if(i===5)dome.drawFlat(renderer,aspect)
      else renderer.render(scene,ctrl.viewCamera(VIEWS[i].id,aspect))
    }
    renderer.setScissorTest(false);renderer.setViewport(0,0,w,h)
 }else if(cfg.mode==='raw'){
   const clear=document.body.classList.contains('clean')
   const top=0
   const bottom=clear||$('video').hidden?0:$('video').offsetHeight+16
   const height=Math.max(1,h-top-bottom)
   renderer.setViewport(0,bottom,w,height)
   dome.drawFlat(renderer,w/height)
   renderer.setViewport(0,0,w,h)
 }
 else{
    room.group.visible=!orbit&&cfg.view!=='optic'
    dome.mesh.material.side=orbit?T.DoubleSide:T.BackSide
    renderer.render(scene,camera)
 }
}
$('capture').onclick=()=>{
  render()
  const c=document.createElement('canvas')
  c.width=canvas.width;c.height=canvas.height
  const g=c.getContext('2d');g.drawImage(canvas,0,0)
  if(compare){
    const cols=c.width>c.height?3:2,rows=6/cols
    g.font='bold '+Math.max(14,c.width/82)+'px sans-serif'
    ;[...$('grid-labels').children].forEach((el,i)=>{
       const x=i%cols*c.width/cols+8,y=Math.floor(i/cols)*c.height/rows+10
       g.fillStyle='#061022dd';g.fillRect(x,y,g.measureText(el.textContent).width+18,Math.max(26,c.width/52))
       g.fillStyle='white';g.textBaseline='middle';g.fillText(el.textContent,x+8,y+Math.max(13,c.width/104))
    })
  }
  panel(null)
  downloadCanvas(c,'MIREA-'+(compare?'compare':cfg.view)+'.png').catch(e=>warn(e.message))
}
let slow=0,hold=0
document.addEventListener('pointermove',e=>{if(e.buttons||e.pointerType==='touch')changed()})
document.addEventListener('input',changed)
document.addEventListener('click',changed)
document.addEventListener('visibilitychange',changed)
const lastPos=new T.Vector3(),lastQ=new T.Quaternion()
renderer.setAnimationLoop(time=>{
 const dt=Math.min(.1,(time-previous)*.001||.016);previous=time
 bar?.update()
 if(renderer.xr.isPresenting){renderer.render(scene,camera);return}
 ctrl.update(dt)
 if(camera.position.distanceToSquared(lastPos)>1e-8||camera.quaternion.angleTo(lastQ)>.0001)dirty=true
 if(dirty)hold=3
 const video=media?.video
 if(!document.hidden&&(dirty||hold>0||video&&!video.paused)){
    if(cfg.quality==='auto'&&video&&!video.paused&&dt>.05&&dt<.1)slow++
    else slow=Math.max(0,slow-1)
    if(slow>45&&auto!=='low'){auto=auto==='high'?'medium':'low';slow=0;apply()}
    lastPos.copy(camera.position);lastQ.copy(camera.quaternion)
    render();dirty=false;hold--
 }
})
T.DefaultLoadingManager.onLoad=changed
document.addEventListener('keydown',changed)
