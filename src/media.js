import * as T from 'three'

// Read only ISO BMFF headers. Skip the mdat payload even on multi-GB local files.
export async function videoFps(file){
  if(!file || file.size<16)return
  const get=async (i,n)=>new DataView(await file.slice(i,i+n).arrayBuffer())
  const name=v=>String.fromCharCode(...new Uint8Array(v.buffer,4,4))
  let length=0
  for(let i=0,k=0;i<file.size-8&&k<100;i+=length,k++){
    const head=await get(i,16)
    length=head.getUint32(0)
    if(length===1)length=Number(head.getBigUint64(8))
    if(length<8||i+length>file.size)return
    if(name(head)!=='moov')continue
    if(length>24*1024*1024)return
    const bytes=await get(i,length)
    function find(start,end,type){
      const res=[]
      for(let j=start;j+8<=end;){
        const len=bytes.getUint32(j)
        if(len<8||j+len>end)break
        if(nameAt(j)===type)res.push([j+8,j+len])
        j+=len
      }
      return res
    }
    function nameAt(j){return String.fromCharCode(...new Uint8Array(bytes.buffer,j+4,4))}
    for(const track of find(8,length,'trak')){
      const child=(node,key)=>node&&find(...node,key)[0]
      const md=child(track,'mdia'),hand=child(md,'hdlr'),hd=child(md,'mdhd')
      if(!hand||!hd||nameAt(hand[0]+4)!=='vide')continue
      const stts=child(child(child(md,'minf'),'stbl'),'stts')
      if(!stts)continue
      const hz=bytes.getUint32(hd[0]+(bytes.getUint8(hd[0])?20:12))
      const [a,b]=stts,n=bytes.getUint32(a+4)
      let count=0,time=0
      if(a+8+8*n>b)continue
      for(let j=0;j<n;j++){
        const num=bytes.getUint32(a+8+j*8)
        count+=num;time+=num*bytes.getUint32(a+12+j*8)
      }
      const fps=count*hz/time
      if(fps>=1&&fps<=240)return {fps,variable:n>1}
    }
    return
  }
}

export function setupMedia(dome,{warn,limit,change,dirty}){
  let pending=null,active=null,revision=0
  let ctx
  function unlock(){
    try{
      ctx??=new AudioContext()
      if(ctx.state==='suspended')ctx.resume().catch(()=>{})
    }catch{}
  }
  function release(item){
    if(!item)return
    item.disposed=true;item.disposeAudio?.()
    if(item.video){
      item.video.pause();item.video.removeAttribute('src');item.video.load()
    }
    item.texture?.dispose()
    if(item.file)URL.revokeObjectURL(item.url)
  }
  function install(item){
    if(item!==pending)return
    const el=item.video||item.img
    const w=el.videoWidth||el.naturalWidth,h=el.videoHeight||el.naturalHeight
    if(!w||!h)return
    item.w=w;item.h=h
    release(active)
    active=item;pending=null
    resize()
    change(item)
    if(item.video&&item.video.paused)item.video.play().catch(()=>warn('Нажмите ▶ для запуска со звуком'))
    if(w!==h)warn('Кадр не квадратный. Для 360° откройте конвертер панорам.')
  }
  function resize(){
    if(!active)return
    const t=active, el=t.video||t.img
    const ratio=Math.min(1,limit()/Math.max(t.w,t.h))
    t.texture?.dispose();t.ctx=null
    if(ratio<1){
      const c=document.createElement('canvas')
      c.width=Math.floor(t.w*ratio);c.height=Math.floor(t.h*ratio)
      t.ctx=c.getContext('2d',{alpha:false})
      t.ctx.drawImage(el,0,0,c.width,c.height)
      t.texture=new T.CanvasTexture(c);t.texture.generateMipmaps=false
      t.texture.minFilter=T.LinearFilter
      warn('Облегчённый просмотр до '+limit()+' px. Исходный файл сохранён без изменений.')
    }else{
      t.texture=t.video?new T.VideoTexture(el):new T.Texture(el)
    }
    t.texture.needsUpdate=true
    dome.setTexture(t.texture)
  }
  function load(url,file,label){
    const isVideo=file?.type.startsWith('video/') || /\.(mp4|mov|webm|m4v|ogg)($|[?#])/i.test(file?.name||url)
    if(!file){
      try{if(!['http:','https:'].includes(new URL(url,location.href).protocol))throw Error()}catch{warn('Укажите ссылку HTTP или HTTPS');return}
    }
    release(pending)
    const item={url,file,name:label||file?.name||url.split(/[?#]/)[0].split('/').pop(),id:++revision,
      source:file||label?null:url, type:isVideo?'video':'image',fps:0}
    pending=item
    const el=isVideo?document.createElement('video'):new Image()
    const fail=()=>{
      if(item!==pending&&item!==active)return
      if(item===pending){pending=null;release(item)}
      warn(isVideo?'Не удалось воспроизвести видео. Проверьте кодек, размер и доступ по CORS. Попробуйте копию 2048 × 2048.':'Не удалось открыть изображение. Проверьте формат, сеть и CORS.')
    }
    el.crossOrigin='anonymous';el.onerror=fail
    if(isVideo){
      if(!ctx)unlock()
      item.video=el;el.loop=true;el.playsInline=true;el.muted=false;el.volume=1;el.preload='auto'
      el.onloadeddata=()=>install(item);el.onseeked=dirty;el.onpause=dirty
      if(ctx&&!el.canPlayType('audio/mp4; codecs="ac-3"')&&(/\.(mp4|mov|m4v)($|[?#])/i.test(file?.name||url))){
        item.onAudio=()=>{if(active===item)change(item)}
        import('./ac3.js').then(m=>m.inspectAudio(item,ctx,warn)).catch(()=>{if(!item.disposed)warn('Не удалось проверить звуковую дорожку')})
      }
      videoFps(file).then(info=>{
        if(!info)return
        Object.assign(item,info)
        if(active===item)change(item)
      }).catch(()=>{})
    }else{item.img=el;el.onload=()=>install(item)}
    el.src=url
    if(isVideo){el.addEventListener('loadedmetadata',()=>{if(item===pending&&el.readyState<2)el.preload='auto'},{once:true});el.play().catch(()=>{if(item===pending)el.preload='auto'})}
  }
  return {
    warn,resize,unlock,
    loadFile(file){if(file)load(URL.createObjectURL(file),file)},
    loadMediaFromURL(url){load(url)},sample(path,name){load(new URL(path,location.href).href,null,name)},
    get currentFile(){return active?.file},get sourceUrl(){return active?.source},
    setSourceUrl(url){active.source=url},get item(){return active},get video(){return active?.video},
    update(){
      const t=active
      if(t?.ctx&&t.video&&t.video.readyState>=2&&t.last!==t.video.currentTime){
        t.ctx.drawImage(t.video,0,0,t.ctx.canvas.width,t.ctx.canvas.height)
        t.texture.needsUpdate=true;t.last=t.video.currentTime
      }
    }
  }
}
