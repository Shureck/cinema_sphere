// The file stays in the browser. Read interleaved audio samples on demand, even in a 5K MP4.
import {Input, MP4, BlobSource, UrlSource, AudioBufferSink} from 'mediabunny'
import {registerAc3Decoder} from '@mediabunny/ac3'
let registered=false
export async function inspectAudio(item,ctx,warn){
 const v=item.video
 if(item.disposed)return
 const source=item.file?new BlobSource(item.file):new UrlSource(item.url,{maxCacheSize:4*1024*1024})
 const input=new Input({source,formats:[MP4]})
 item.disposeAudio=()=>input.dispose()
 try{
   const track=await input.getPrimaryAudioTrack()
   if(!track||item.disposed)return
   const codec=await track.getCodec()
   if(!['ac3','eac3'].includes(codec))return
   if(v.canPlayType('audio/mp4; codecs="'+(codec==='ac3'?'ac-3':'ec-3')+'"'))return
   if(!registered){registerAc3Decoder();registered=true}
   const sink=new AudioBufferSink(track)
   const start=await input.getFirstTimestamp()
   if(item.disposed)return
   v.volume=0
   const gain=ctx.createGain();gain.connect(ctx.destination)
   const live=new Set()
   const events=new AbortController()
   let generation=0,iterator=null,anchor=null,timer
   function syncVolume(){gain.gain.value=v.muted?0:1}
   function flush(){
     generation++;clearInterval(timer)
     iterator?.return().catch(()=>{});iterator=null;anchor=null
     for(const node of live){node.stop();node.disconnect()}
     live.clear()
   }
   async function run(){
     flush();syncVolume()
     if(item.disposed||v.paused||v.seeking||v.readyState<2)return
     if(ctx.state!=='running'){
       if(!v.muted){v.muted=true;warn('Нажмите на динамик, чтобы включить AC-3')}
       return
     }
     const token=generation,speed=v.playbackRate
     const it=iterator=sink.buffers(Math.max(0,start+v.currentTime-.07))
     let limit=0,busy=false
     async function pump(){
       if(busy||generation!==token||v.paused||v.seeking)return
       busy=true
       try{
         const offset=ctx.currentTime-v.currentTime/speed
         if(anchor!==null&&Math.abs(offset-anchor)>.14){run();return}
         if(anchor===null)anchor=offset
         while(limit<ctx.currentTime+.44&&token===generation){
           const {value,done}=await it.next()
           if(token!==generation||done){if(done&&token===generation)clearInterval(timer);return}
           const when=anchor+(value.timestamp-start)/speed
           const skip=Math.max(0,(ctx.currentTime-when)*speed)
           if(skip>=value.buffer.duration)continue
           const n=ctx.createBufferSource()
           n.buffer=value.buffer;n.playbackRate.value=speed;n.connect(gain);live.add(n)
           n.onended=()=>{live.delete(n);n.disconnect()}
           n.start(Math.max(ctx.currentTime,when),skip)
           limit=when+value.buffer.duration/speed
         }
       }catch(e){if(token===generation){flush();warn('Ошибка декодирования AC-3. Откройте копию со звуком AAC.')}}finally{busy=false}
     }
     timer=setInterval(pump,95);pump()
   }
   const listen=(e,fn)=>v.addEventListener(e,fn,{signal:events.signal})
   for(const e of ['playing','seeked','ratechange'])listen(e,run)
   for(const e of ['waiting','seeking','pause','ended'])listen(e,flush)
   listen('volumechange',syncVolume)
   item.disposeAudio=()=>{events.abort();flush();gain.disconnect();input.dispose()}
   item.unlock=()=>{if(ctx.state!=='running')ctx.resume().then(run)}
   item.audioLabel=codec==='ac3'?'AC-3':'E-AC-3'
   item.onAudio()
   run()
 }finally{
   if(!item.audioLabel)input.dispose()
 }
}
