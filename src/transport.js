import {$,icon,warn} from './ui.js'
import {bindPublish} from './publish.js'
const time=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':')
export function transport(media,panel){
 const refreshPublish=bindPublish($('publish'),media)
 let id=-1,from=0,to=0,prevTime=-1
 const fps=()=>Number($('fps').value)||media.item?.fps||30
 function change(item){
   const v=media.video
   $('video').hidden=!v;refreshPublish()
   const isNew=id!==item.id
   if(isNew){
     id=item.id;prevTime=-1
     $('loopActive').checked=false;$('fps').value='0';$('speed').value='1'
     from=0;to=v?.duration||0
   }
   $('filename').textContent=[item.name,item.audioLabel,item.w+' × '+item.h,item.fps?(item.variable?'≈ ':'')+Number(item.fps.toFixed(2))+' fps':''].filter(Boolean).join('   ·   ')
   $('fpsInfo').textContent=item.fps?(item.variable?'Переменная частота, шаг по средней частоте':'Частота видео')+' '+Number(item.fps.toFixed(3))+' кадр/с':'Частота не указана. Шаг по умолчанию 1/30 с.'
   if(v){
     if(isNew)for(const ev of ['play','pause','volumechange','loadedmetadata','durationchange'])v.addEventListener(ev,sync)
     sync()
   }
 }
 function sync(){
    const v=media.video;if(!v)return
    if(!to&&Number.isFinite(v.duration))to=v.duration
    $('seek').max=v.duration||1
    $('play').dataset.playing=v.paused?'0':'1';document.dispatchEvent(new Event('cinema-play'))
    $('play').innerHTML=icon(v.paused?'Play':'Pause')
    $('mute').innerHTML=icon(v.muted?'VolumeX':'Volume2')
    $('interval').textContent=time(from)+' — '+time(to)
    $('loop').classList.toggle('on',$('loopActive').checked)
    v.loop=!$('loopActive').checked
 }
 function play(){
    const v=media.video;if(!v)return
    media.item?.unlock?.()
    if(!v.paused)v.pause()
    else{if($('loopActive').checked&&(v.currentTime<from||v.currentTime>=to))v.currentTime=from;v.play().catch(()=>warn('Не удалось начать воспроизведение'))}
 }
 function step(n){
    const v=media.video;if(!v)return
    v.pause()
    const f=fps()
    v.currentTime=Math.max(0,Math.min(v.duration-.001,(Math.floor(v.currentTime*f+.0001)+n+.1)/f))
 }
 $('play').onclick=play;$('next').onclick=()=>step(1);$('prev').onclick=()=>step(-1)
 $('seek').oninput=e=>{if(media.video)media.video.currentTime=+e.target.value}
 $('speed').onchange=e=>{if(media.video)media.video.playbackRate=+e.target.value}
 $('mute').onclick=()=>{if(media.video){media.item.unlock?.();media.video.muted=!media.video.muted}}
 $('a').onclick=()=>{from=media.video.currentTime;if(to<=from)to=media.video.duration;sync()}
 $('b').onclick=()=>{to=media.video.currentTime;interval()}
 $('clearAB').onclick=()=>{from=0;to=media.video.duration;$('loopActive').checked=false;sync()}
 function interval(){
    if(to-from<.05){warn('Сначала отметьте начало, затем конец фрагмента');$('loopActive').checked=false}
    else{$('loopActive').checked=true;media.video.currentTime=from}
    sync()
 }
 $('loopActive').onchange=e=>e.target.checked?interval():sync()
 $('open').onclick=$('open2').onclick=()=>{media.unlock();$('file').click()}
 $('file').onchange=e=>{media.loadFile(e.target.files[0]);e.target.value='';panel(null)}
 $('url').onclick=()=>{media.unlock();const url=prompt('Ссылка на изображение или видео')?.trim();if(url){media.loadMediaFromURL(url);panel(null)}}
 for(const [key,file,title] of [['photo','test-image.png','Тестовое фото'],['testGrid','test-grid.png','Тестовая сетка'],['demo','orbit.jpg','Орбита']]){
   $(key).onclick=()=>{media.sample(file,title);panel(null)}
 }
 document.addEventListener('keydown',e=>{
    const v=media.video
    if(!v||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.ctrlKey||e.altKey||e.metaKey)return
    if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();play()}
    if(e.code==='Period'||e.code==='Comma')step(e.code==='Period'?1:-1)
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')v.currentTime+=e.key==='ArrowLeft'?-5:5
 })
 return {change,update(){
    media.update()
    const v=media.video;if(!v||v.readyState<1)return
    if($('loopActive').checked&&(v.ended||(!v.paused&&(v.currentTime>=to||v.currentTime<from-.02)))){
      const ended=v.ended;v.currentTime=from;if(ended)play()
    }
    if(v.currentTime===prevTime)return
    prevTime=v.currentTime;$('seek').value=prevTime
    $('clock').textContent=time(prevTime)+'.'+String(Math.floor(prevTime*100)%100).padStart(2,'0')+' / '+time(v.duration)
 }}
}
