import {fullscreen} from './immersive.js'
import {createElement, ArrowUpFromLine, ChevronDown, Image, Grid2X2, Link2, Share2, Aperture, Orbit, PanelsTopLeft, Box, Settings2, SlidersHorizontal, Camera, Columns2, Armchair, Focus, Sun, ArrowUp, ArrowDown, Crosshair, EyeOff, Eye, Maximize, Download, Glasses, HelpCircle, X, Menu, Pause, Play, Volume2, VolumeX, StepBack, StepForward, Repeat, Grid3X3, Film, Smartphone, Check, Monitor, RotateCcw, PanelRight, FileImage, Radius, MousePointer2, Plus, Scan, FolderOpen, Layers, Circle, Move3d, Info, Save, CircleDot} from 'lucide'
import { VIEWS, MODES, chairs } from './geometry.js'
const art={ArrowUpFromLine,ChevronDown,Image,Grid2X2,Link2,Share2,Aperture,Orbit,PanelsTopLeft,Box,Settings2,SlidersHorizontal,Camera,Columns2,Armchair,Focus,Sun,ArrowUp,ArrowDown,Crosshair,EyeOff,Eye,Maximize,Download,Glasses,HelpCircle,X,Menu,Pause,Play,Volume2,VolumeX,StepBack,StepForward,Repeat,Grid3X3,Film,Smartphone,Check,Monitor,RotateCcw,PanelRight,FileImage,Radius,MousePointer2,Plus,Scan,FolderOpen,Layers,Circle,Move3d,Info,Save,CircleDot}
export const $=id=>document.getElementById(id)
export function icon(name){
  const node=createElement(art[name]);node.setAttribute('aria-hidden','true')
  return node.outerHTML
}
export const key='cinema-sphere:v2:'
export function restore(name,def={}){
  try{return {...def,...JSON.parse(localStorage.getItem(key+name)||'{}')}}catch{return {...def}}
}
export function store(name,obj){try{localStorage.setItem(key+name,JSON.stringify(obj))}catch{}}
let delay
export function warn(msg){
  $('notice').textContent=msg;$('notice').hidden=false
  clearTimeout(delay);delay=setTimeout(()=>$('notice').hidden=true,5400)
}
export function shell(page,cfg){
 const btn=(id,i,label,show=true,cls='')=>`<button type="button" class="${cls}" id="${id}" title="${label}" aria-label="${label}">${icon(i)}${show?'<span>'+label+'</span>':''}</button>`
 const tabs=[['index','Monitor','Просмотр'],['converter','Orbit','360° → Dome'],['perspective','Box','Перспектива']]
 const links=tabs.map(([id,i,t])=>`<a href="./${id}.html" ${id===page?'aria-current="page"':''}>${icon(i)}${t}</a>`).join('')
 const toggle=(id,t)=>`<label class="tick"><span>${t}</span><input type="checkbox" id="${id}"></label>`
 const range=(id,t,a,b,s,unit='')=>`<label class="scale"><span>${t}</span><output id="${id}Value"></output><input type="range" min="${a}" max="${b}" step="${s}" id="${id}" data-unit="${unit}"></label>`
 const pane=(id,label,content)=>`<section class="pane" id="panel-${id}" aria-label="${label}" hidden><div class="heading"><h2>${label}</h2><button class="close" aria-label="Закрыть">${icon('X')}</button></div>${content}</section>`
 const choices=(id,options)=>`<div class="choices" id="${id}">${Object.entries(options).map(([v,t])=>`<button data-value="${v}">${t}${icon('Check')}</button>`).join('')}</div>`
 $('ui-overlay').innerHTML=`
  <header>
    <div class="mark"><img src="./symbol.svg" alt=""><b>Cinema <em>Sphere</em></b></div>
    <nav>${links}</nav>
    <div class="end">
      ${btn('install','Download','Установить приложение',false)}
      <span id="xr">${page==='index'?btn('vr','Glasses','VR'):''}</span>
      ${btn('help','HelpCircle','Справка',false)}
      ${btn('menu','Menu','Разделы',false)}
      ${page==='index'?`<div class="split">${btn('open','FolderOpen','Открыть файл') }${btn('files','ChevronDown','Источники',false)}</div>`:btn('tool','Settings2',page==='converter'?'Панорама':'Комната',true,'primary')}
    </div>
  </header>
  <div class="badge"><div class="venue"><i></i> РТУ МИРЭА</div><div class="filename" id="filename"></div></div>
  <div class="rail glass">
    ${btn('projection','Orbit','Проекция',false)}
    ${btn('guides','Grid3X3','Разметка',false)}
    ${btn('lighting','Sun','Освещение и графика',false)}
    <div class="rule"></div>
    ${btn('compare','Columns2','Сравнение мест',false)}
    ${btn('capture','Camera','Снимок PNG',false)}
  </div>
  ${pane('vr','Открыть в VR',`<p id="xrStatus"></p>${btn('webxr','Glasses','Войти в шлеме WebXR',true,'primary')}
    <h3>Два изображения</h3><p>Для очков с телефоном поверните экран горизонтально. Стереопара использует две виртуальные камеры без коррекции линз.</p>
    ${btn('pair','Columns2','Стереопара')}${btn('gyro','Move3d','Стереопара с гироскопом')}
    <p>Коснитесь экрана, чтобы увидеть выход из VR. На ПК можно нажать Esc.</p>`)}
  <div id="grid-labels" hidden>${VIEWS.slice(0,5).map(v=>`<span>${v.label}</span>`).join('')}<span>Исходный круг</span></div>
  <div id="lower">
    <div class="dock glass">
      ${btn('places','Armchair','Точки обзора',false)}<button id="placeName"></button>
      <div class="rule"></div>
      ${btn('home','Focus','На полотно',false)}${btn('up','ArrowUp','Зенит',false)}${btn('stage','ArrowDown','На сцену',false)}
      <div class="rule"></div>
      <label class="fov" title="Вертикальный угол обзора">FOV<input aria-label="Угол обзора" type="range" min="30" max="120" id="fov"><output id="degrees"></output></label>
      <div class="rule"></div>
      ${btn('hide','EyeOff','Скрыть интерфейс',false)}${btn('full','Maximize','На весь экран',false)}
    </div>
    <div class="video glass" id="video" hidden>
      ${btn('play','Play','Пуск / пауза',false)}${btn('prev','StepBack','Кадр назад',false)}${btn('next','StepForward','Кадр вперёд',false)}
      <time id="clock"></time><input type="range" min="0" max="1" step="any" id="seek" aria-label="Позиция видео">
      <select aria-label="Скорость" id="speed">${[.25,.5,.75,1,1.25,1.5,2].map(n=>`<option value="${n}" ${n===1?'selected':''}>${n}×</option>`).join('')}</select>
      ${btn('loop','Repeat','Повтор фрагмента',false)}${btn('mute','VolumeX','Звук',false)}
    </div>
  </div>
  <div id="mode-label"></div>
  ${pane('menu','Разделы',links+btn('mInstall','Smartphone','Установить приложение')+btn('mHelp','HelpCircle','Справка'))}
  ${pane('places','Точка обзора',`<canvas id="seatmap" width="520" height="286"></canvas>${choices('view',Object.fromEntries(VIEWS.map(v=>[v.id,v.label])))}${range('eye','Глаза над полом ряда',.95,1.6,.01,' м')}`)}
  ${pane('projection','Проекция',`<p>Полотно МИРЭА · 130,69°</p>${choices('mode',MODES)}<p id="modeHint"></p>
    <div id="manual">${range('scale','Масштаб выборки',.5,1.5,.001)}${range('turn','Поворот',-180,180,.5,'°')}${range('dx','По горизонтали',-.5,.5,.001)}${range('dy','По вертикали',-.5,.5,.001)}
    ${btn('save','Save','Сохранить профиль')}${btn('recall','RotateCcw','Загрузить профиль')}</div>
    ${btn('reset','RotateCcw','Сбросить настройки')}`)}
  ${pane('guides','Разметка',`${toggle('grid','Сетка и окружности')}${toggle('marker','Метка центра')}${toggle('cropZone','Показать зону обрезки')}
    <p>Шаг сетки 15° в исходном круге. Бирюзовые линии отмечают 50 и 90% радиуса. Янтарная — 72,6%.</p>`)}
  ${pane('lighting','Зал и графика',`${choices('light',{presentation:'Презентация',cinema:'Киносеанс',dark:'Проверка проекции'})}
    ${toggle('led','Сценические экраны')}<h3>Детализация</h3>${choices('quality',{auto:'Авто',high:'Высокая',medium:'Средняя',low:'Экономная'})}
    <p id="qualityHint"></p>`)}
  ${pane('files','Файлы и ссылки',`${btn('open2','FolderOpen','Открыть файл')}${btn('url','Link2','По URL')}
    <h3>Примеры</h3>${btn('demo','Orbit','Орбита')}${btn('photo','Image','Тестовое фото')}${btn('testGrid','Grid2X2','Тестовая сетка')}
    <h3>Общий доступ</h3><button id="publish">Опубликовать</button><p>Загрузка в хранилище выполняется только по кнопке публикации.</p>`)}
  ${pane('tool',page==='converter'?'Панорама 360°':'Перспектива','<div id="toolControls"></div>')}
  ${pane('loop','Повтор фрагмента',`<div id="mobileTools"></div><div id="interval"></div>${btn('a','StepBack','Начало здесь')}${btn('b','StepForward','Конец здесь')}${toggle('loopActive','Повторять отрезок')}${btn('clearAB','RotateCcw','Весь ролик')}
    <label class="tick">Кадров в секунду<select id="fps"><option value="0">Авто</option>${[23.976,24,25,29.97,30,50,59.94,60].map(f=>`<option>${f}</option>`).join('')}</select></label><p id="fpsInfo"></p>`)}
  ${pane('help','Cinema Sphere',`<p>Перетаскивайте мышью или пальцем для обзора. Колесо и щипок меняют угол. Вертикальный регулятор FOV справа меняет угол обзора.</p>
    <p>Пробел — пауза. Стрелки — 5 секунд. Запятая и точка — по кадру. F — полный экран. H — скрыть панели. В полном экране коснитесь изображения для временного возврата кнопок. Esc завершает просмотр.</p>
    <h3>Конференц-зал РТУ МИРЭА</h3><p>Радиус полотна 15,83 м, наклон 5°. Расстановка кресел приблизительна. В режиме «Весь круг» файл 180° целиком занимает полотно. Центр проекции находится под полом, поэтому интерьер там скрыт.</p>
    <p>Загрузите квадратный domemaster или откройте «360° → Dome» для панорамы. Для роликов 5120 × 5120 требуется поддержка декодирования устройством.</p>`)}
  ${pane('install','Установка на телефон',`<p id="offlineStatus">Проверяем готовность…</p>
  ${btn('installNow','Download','Установить Cinema Sphere',true,'primary')}
  <h3>Android</h3><p>В Chrome откройте меню и выберите «Добавить на главный экран» → «Установить».</p>
  <h3>iPhone</h3><p>В Safari нажмите «Поделиться» → «На экран Домой». Выберите открытие как веб-приложение.</p>
  <p>После первого запуска с доверенного HTTPS-адреса инструменты и локальные файлы доступны без сети. Ссылки и публикация требуют подключения.</p><div id="lan"></div>`)}
  <input hidden id="file" type="file" accept="image/*,video/*">
  <div hidden id="drop">Перетащите файл сюда</div>
  <div hidden id="notice" role="status"></div>
  <button id="reveal" aria-label="Вернуть интерфейс" hidden>${icon('Eye')}</button>`
 // Keep the entire work area clear. Move controls, preserving unique IDs and bindings.
 const menu=$('panel-menu')
 if(page!=='index')$('xr').hidden=true
 const small=matchMedia('(max-width: 850px), (pointer:coarse)')
 function arrange(){
  const mobile=small.matches
  const parent=mobile?$('mobileTools'):$('video')
  for(const id of ['prev','next'])parent.insertBefore($(id),mobile?null:$('clock'))
  parent.insertBefore($('speed'),mobile?null:$('loop'))
  $('loop').title=mobile?'Скорость, кадры и повтор':'Повтор фрагмента'
  $('loop').innerHTML=icon(mobile?'SlidersHorizontal':'Repeat')
 }
 arrange();small.addEventListener('change',arrange)

 const line=(id,t)=>{
   const b=$(id)
   if(!b)return
   if(!b.querySelector('span'))b.insertAdjacentHTML('beforeend','<span>'+t+'</span>')
   menu.append(b)
 }
 const group=t=>menu.insertAdjacentHTML('beforeend','<h3>'+t+'</h3>')
 const logo=document.querySelector('.mark')
 menu.querySelector('.heading h2').replaceWith(logo)
 const nav=menu.querySelectorAll('a')
 group('Материал')
 if(page==='index'){
   line('open');line('url');line('files','Тестовые материалы');line('publish')
 }else{line('tool')}
 menu.append($('filename'))
 group('Просмотр')
 for(const [id,t] of [['projection','Проекция'],['guides','Разметка'],['lighting','Освещение и графика'],['compare','Сравнение мест'],['capture','Снимок PNG'],['hide','Скрыть интерфейс']])line(id,t)
 group('Направление взгляда')
 const aims=document.createElement('div')
 aims.className='aims'
 for(const [id,t] of [['home','Полотно'],['up','Зенит'],['stage','Сцена']]){
   const b=$(id)
   b.insertAdjacentHTML('beforeend','<span>'+t+'</span>');aims.append(b)
 }
 menu.append(aims)
 group('Инструменты');for(const link of nav)menu.append(link)
 menu.append($('mInstall'),$('mHelp'))
 $('panel-files').querySelectorAll('h3,p,#open2').forEach(el=>el.hidden=true)
 $('panel-files').querySelector('h2').textContent='Примеры'
 const dock=document.querySelector('.dock')
 const map=document.createElement('canvas');map.id='mini';map.width=300;map.height=226
 const pick=$('places')
 pick.replaceChildren(map);pick.title='Сменить точку обзора'
 $('placeName').title='Сменить точку обзора'
 dock.append(pick,$('placeName'))
 $('ui-overlay').append($('full'),$('xr'),document.querySelector('.fov'))
 $('ui-overlay').append($('menu'))
 document.querySelector('header').remove()
 const zoom=document.createElement('label')
 zoom.className='scale mobile-zoom'
 zoom.innerHTML='<span>Угол обзора</span><output id="phoneDeg"></output><input type="range" min="30" max="120" id="phoneFov">'
 $('panel-places').append(zoom)
 $('phoneFov').oninput=e=>{$('fov').value=e.target.value;$('fov').dispatchEvent(new Event('input',{bubbles:true}))}
 $('vr')?.setAttribute('aria-label','Открыть в VR')
 if($('vr'))$('vr').title='Открыть в VR'
 // Installation/help actions still use the same pane handlers.
 for(const id of ['help','install']){const trigger=document.createElement('button');trigger.hidden=true;trigger.id=id;menu.append(trigger)}
 $('panel-places').insertAdjacentHTML('beforeend','<button id="centerSeat">В центр</button>')
 $('centerSeat').onclick=()=>$('view').querySelector('[data-value=center]').click()
 let current=null
 function panel(id){
   if(current){$('panel-'+current).hidden=true;$(current)?.classList.remove('on')}
   current=current===id?null:id
   document.body.classList.toggle('panelOpen',!!current)
   if(current){$('panel-'+id).hidden=false;$(id)?.classList.add('on')}
 }
 document.querySelectorAll('.pane').forEach(p=>{
   const id=p.id.slice(6)
   if($(id))$(id).onclick=()=>panel(id)
   p.querySelector('.close').onclick=()=>panel(null)
 })
 $('mInstall').onclick=()=>panel('install')
 $('mHelp').onclick=()=>panel('help')
 $('placeName').onclick=()=>panel('places')
 fullscreen(panel,()=>!!current)
 return panel
}

export function paintSeats(id){
 const cv=$('seatmap'),g=cv.getContext('2d')
 g.clearRect(0,0,520,286);g.fillStyle='#132434';g.fillRect(0,0,520,286)
 g.beginPath();g.ellipse(260,-5,172,54,0,0,Math.PI);g.fillStyle='#29465e';g.fill()
 g.fillStyle='#b8d7f0';g.font='600 18px Manrope,sans-serif';g.textAlign='center';g.fillText('СЦЕНА',260,15)
 const xy=([x,,z])=>[260-x*12.7,100-z*12]
 for(const s of chairs){const [x,y]=xy(s.xyz);g.fillStyle='#477698';g.fillRect(x-2.7,y-3,5.4,6)}
 const dots=VIEWS.filter(v=>v.id!=='optic').map(v=>{
    const [x,y]=v.seat?xy(v.seat.xyz):[260,39]
    g.beginPath();g.arc(x,y,11,0,Math.PI*2);g.fillStyle=v.id===id?'#52eddd':'#eff7ff';g.fill()
    g.strokeStyle='#072130';g.lineWidth=3;g.stroke()
    return {x,y,id:v.id,label:v.label}
 })
 const thumb=$('mini'),ct=thumb.getContext('2d')
 ct.clearRect(0,0,300,226)
 ct.beginPath();ct.ellipse(150,109,138,106,0,0,2*Math.PI)
 ct.lineWidth=2;ct.strokeStyle='#a7cae45c';ct.stroke()
 for(const chair of chairs){
   const [x,y]=xy(chair.xyz);ct.fillStyle='#5388ac'
   ct.fillRect(150+(x-260)*.47,11+y*.71,2.4,4.6)
 }
 for(const dot of dots){
   const selected=id===dot.id
   ct.fillStyle=selected?'#52eddd':'#e4f2ff'
   ct.beginPath();ct.arc(150+(dot.x-260)*.47,11+dot.y*.71,selected?9:6,0,Math.PI*2);ct.fill()
 }
 function nearest(x,y,r){
   const ranked=dots.map(d=>({...d,dist:Math.hypot(d.x-x,d.y-y)})).sort((a,b)=>a.dist-b.dist)
   return ranked[0].dist<r?ranked[0]:null
 }
 function fromThumb(e){
   const b=thumb.getBoundingClientRect()
   return nearest(260+((e.clientX-b.left)*300/b.width-150)/.47,((e.clientY-b.top)*226/b.height-11)/.71,31)
 }
 thumb.onmousemove=e=>{thumb.title=fromThumb(e)?.label||'Все точки обзора'}
 thumb.onclick=e=>{
   const dot=fromThumb(e)
   if(dot){e.stopPropagation();$('view').querySelector('[data-value="'+dot.id+'"]').click()}
 }
 cv.onclick=e=>{
    const b=cv.getBoundingClientRect()
    const dot=nearest((e.clientX-b.left)*520/b.width,(e.clientY-b.top)*286/b.height,23)
    if(dot)$('view').querySelector('[data-value="'+dot.id+'"]').click()
 }
}
