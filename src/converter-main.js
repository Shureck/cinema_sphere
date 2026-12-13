import * as T from 'three'
import { projectionGLSL } from './dome.js'
import { setupConverterUI } from './converter-ui.js'
import { downloadCanvas } from './export.js'

export function converter(panel,{dome,renderer,warn,loaded}){
  let serial=0,texture=null
  function loadPanorama(file){
    const id=++serial,url=URL.createObjectURL(file)
    const img=new Image()
    img.onload=()=>{
      URL.revokeObjectURL(url)
      if(id!==serial)return
      if(img.width>renderer.capabilities.maxTextureSize)warn('Панорама уменьшена до предела GPU')
      texture?.dispose()
      texture=new T.Texture(img);texture.wrapS=T.RepeatWrapping
      texture.needsUpdate=true
      dome.setTexture(texture);loaded(file.name,img.width,img.height)
    }
    img.onerror=()=>{URL.revokeObjectURL(url);warn('Не удалось прочитать панораму')}
    img.src=url
  }
  async function renderDomemaster(size){
    if(!texture){warn('Сначала загрузите панораму 360°');return}
    const scene=new T.Scene()
    const cam=new T.OrthographicCamera(-1,1,1,-1,.1,2);cam.position.z=1
    // Tiles avoid an 8192² colour + depth attachment on phones.
    const tile=1024, rt=new T.WebGLRenderTarget(tile,tile,{depthBuffer:false})
    const start=new T.Vector2()
    const mat=new T.ShaderMaterial({
      uniforms:{...dome.uniforms,start:{value:start},factor:{value:tile/size}},
      vertexShader:`varying vec2 plane;void main(){plane=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:projectionGLSL+`uniform vec2 start; uniform float factor;
        varying vec2 plane;
        void main(){vec2 p=start+vec2(plane.x,1.-plane.y)*factor;
        gl_FragColor=sampleDisc(p*2.-1.);}`
    })
    const plane=new T.PlaneGeometry(2,2)
    scene.add(new T.Mesh(plane,mat))
    try{
      const c=document.createElement('canvas');c.width=c.height=size
      const ctx=c.getContext('2d')
      if(!ctx)throw Error('Недостаточно памяти. Уменьшите разрешение.')
      const pixels=new Uint8Array(tile*tile*4),image=ctx.createImageData(tile,tile)
      for(let y=0;y<size;y+=tile){
        for(let x=0;x<size;x+=tile){
          start.set(x/size,y/size)
          renderer.setRenderTarget(rt);renderer.render(scene,cam)
          renderer.readRenderTargetPixels(rt,0,0,tile,tile,pixels)
          renderer.setRenderTarget(null)
          for(let row=0;row<tile;row++) image.data.set(pixels.subarray(row*tile*4,(row+1)*tile*4),(tile-row-1)*tile*4)
          ctx.putImageData(image,x,y)
        }
        await new Promise(resolve=>requestAnimationFrame(resolve))
      }
      await downloadCanvas(c,'Domemaster-'+size+'.png')
    }catch(e){warn(e.message)}finally{renderer.setRenderTarget(null);plane.dispose();rt.dispose();mat.dispose()}
  }
  setupConverterUI(panel,{dome,loadPanorama,renderDomemaster})
  return loadPanorama
}
