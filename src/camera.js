import * as T from 'three'
import {RAD,eyeAt,surface,CAP} from './geometry.js'

export function pose(id,eye,dir='screen'){
 const pos=new T.Vector3().fromArray(eyeAt(id,eye))
 const goal=dir==='zenith'?surface(0,0):dir==='stage'?[0,2.4,14.7]:
  id==='stage'?[0,6.1,-13]:id==='optic'?surface(.52*CAP,0):surface(.76*CAP,0)
 const d=new T.Vector3().fromArray(goal).sub(pos)
 return {pos,yaw:Math.atan2(-d.x,-d.z),pitch:Math.atan2(d.y,Math.hypot(d.x,d.z))}
}
export function cameraControl(camera,canvas,cfg,changed){
 let target,yaw,pitch,drag=false
 const points=new Map()
 const fov=x=>{camera.fov=cfg.fov=T.MathUtils.clamp(x,30,120);camera.updateProjectionMatrix();changed()}
 function aim(id=cfg.view,dir,instant=false){
   cfg.view=id;target=pose(id,cfg.eye,dir)
   if(instant||yaw==null||id==='optic'||camera.position.y<0){
     camera.position.copy(target.pos);yaw=target.yaw;pitch=target.pitch
   }
   drag=false;changed()
 }
 const dist=()=>{const [a,b]=points.values();return a.distanceTo(b)}
 canvas.addEventListener('pointerdown',e=>{
   if(e.button!==0)return
   canvas.setPointerCapture(e.pointerId)
   points.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
 })
 canvas.addEventListener('pointermove',e=>{
   const point=points.get(e.pointerId)
   if(!point||cfg.mode==='raw')return
   if(points.size===1){
     const s=camera.fov*RAD/canvas.clientHeight
     drag=true
     yaw+=(e.clientX-point.x)*s
     pitch=T.MathUtils.clamp(pitch+(e.clientY-point.y)*s,-Math.PI/2,Math.PI/2)
     point.set(e.clientX,e.clientY)
   }else{
     const r=dist();point.set(e.clientX,e.clientY)
     if(r>0)fov(camera.fov*r/Math.max(1,dist()))
   }
 })
 for(const key of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(key,e=>points.delete(e.pointerId))
 canvas.addEventListener('wheel',e=>{e.preventDefault();if(cfg.mode!=='raw')fov(camera.fov+e.deltaY*.052)},{passive:false})
 let orbit=false, distance=23
 canvas.addEventListener('wheel',e=>{
   if(orbit){e.stopImmediatePropagation();e.preventDefault();distance=T.MathUtils.clamp(distance+e.deltaY*.019,8,50)}
 },{capture:true,passive:false})
 const delta=(to,from)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))
 function update(dt){
   if(orbit){
     pitch=T.MathUtils.clamp(pitch,-1.47,1.47)
     camera.position.set(distance*Math.cos(pitch)*Math.sin(yaw),5-distance*Math.sin(pitch),distance*Math.cos(pitch)*Math.cos(yaw))
     camera.lookAt(0,5,0)
     return
   }
   const f=1-Math.exp(-8*dt)
   camera.position.lerp(target.pos,f)
   if(!drag){yaw+=delta(target.yaw,yaw)*f;pitch+=(target.pitch-pitch)*f}
   camera.rotation.set(pitch,yaw,0,'YXZ')
 }
 aim(cfg.view,undefined,true);update(1)
 return {aim,update,fov,orbit(on){orbit=on;if(on){yaw=.3;pitch=-.51;distance=23}else aim(cfg.view,undefined,true)},viewCamera(id,aspect){
    const c=new T.PerspectiveCamera(cfg.fov,aspect,.04,150),p=pose(id,cfg.eye)
    c.position.copy(p.pos);c.rotation.set(p.pitch,p.yaw,0,'YXZ');return c
 }}
}
