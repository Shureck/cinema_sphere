import * as T from 'three'
import {createPerspectiveRoom} from './perspective-room.js'
import {createRoomCapture,createCubemapToDomemaster} from './perspective-capture.js'
import {setupPerspectiveUI} from './perspective-ui.js'
import {downloadCanvas} from './export.js'
import {createPerspectiveRoom as createLegacy} from './perspectiveRoom.js'
import {RAD} from './geometry.js'

export function perspective(panel,{dome,renderer,warn,low}){
  const scene=new T.Scene()
  scene.background=new T.Color(0x080f20)
  scene.add(new T.AmbientLight(0xffffff,1.4))
  const room=createPerspectiveRoom(scene)
  const capture=createRoomCapture(renderer,scene,{cubeSize:low?512:1024})
  const dm=createCubemapToDomemaster(renderer,{size:low?1024:2048})
  const state={cameraPos:{x:0,y:3,z:4},cameraPitch:11*RAD,cameraYaw:0,domeFov:Math.PI}
  let dirty=true
  function refresh(output=dm){
    capture.cubeCam.rotation.order='YXZ'
    const {x,y,z}=state.cameraPos
    capture.setPosition(x,y,z);capture.setRotation(state.cameraPitch,state.cameraYaw,0)
    capture.update()
    output.setFov(state.domeFov)
    output.setRimWidth(dm.material.uniforms.rimWidth.value)
    const tex=output.renderFromCubemap(capture.cubeRT.texture)
    if(output===dm)dome.setTexture(tex)
    dirty=false
  }
  async function exportDomemaster(){
    const large=low?createCubemapToDomemaster(renderer,{size:2048}):dm
    try{
      refresh(large)
      const n=large.rt.width
      const bytes=new Uint8Array(n*n*4)
      renderer.readRenderTargetPixels(large.rt,0,0,n,n,bytes)
      const c=document.createElement('canvas');c.width=c.height=n
      const ctx=c.getContext('2d'),img=ctx.createImageData(n,n)
      for(let y=0;y<n;y++)img.data.set(bytes.subarray(y*n*4,(y+1)*n*4),(n-y-1)*n*4)
      ctx.putImageData(img,0,0)
      await downloadCanvas(c,'Perspective-2048.png')
    }catch(e){warn(e.message)}finally{if(low)large.dispose()}
  }
  setupPerspectiveUI(panel,{room,dome,cubemapToDomemaster:dm,exportDomemaster,getCameraState:()=>state,
    setCameraState(changes){Object.assign(state,changes);dirty=true}
  })
  for(const key of ['input','change'])panel.addEventListener(key,()=>dirty=true)
  const preset=document.createElement('button')
  preset.textContent='Каркас 12 × 8 × 6 м'
  preset.onclick=()=>{
    const ranges=panel.querySelectorAll('input[type=range]')
    ;[12,8,6,0,3,0,0,11,180].forEach((value,i)=>{
      ranges[i].value=value;ranges[i].dispatchEvent(new Event('input',{bubbles:true}))
    })
    panel.querySelectorAll('input[type=checkbox]').forEach((b,i)=>{
      b.checked=i<6;b.dispatchEvent(new Event('change',{bubbles:true}))
    })
  }
  panel.querySelector('.conv-controls').appendChild(preset)
  const legacy=document.createElement('button')
  legacy.textContent='Экспорт каркаса 170° · PNG'
  legacy.title='Дополнительная перспективная камера 12 × 8 × 6 м'
  legacy.onclick=()=>{
    const wire=createLegacy(renderer)
    try{
      const p=state.cameraPos
      wire.setPosition(Math.max(-5.95,Math.min(p.x,5.95)),Math.max(.05,Math.min(p.y,5.95)),Math.max(-3.95,Math.min(p.z,3.95)))
      wire.setRotation(state.cameraYaw,state.cameraPitch)
      const opts=[...panel.querySelectorAll('input[type=checkbox]')].map(e=>e.checked)
      wire.setVisible(opts[0],opts.slice(2,6).some(Boolean),opts[1])
      wire.update();wire.exportToPNG(renderer,'Wireframe-170.png')
    }catch(error){warn(error.message)}finally{wire.dispose()}
  }
  panel.querySelector('.conv-controls').append(legacy)
  return ()=>{if(dirty)refresh()}
}
