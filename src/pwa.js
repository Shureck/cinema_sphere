import {$, warn} from './ui.js'

export function pwa(){
  let install
  $('installNow').hidden=true
  addEventListener('beforeinstallprompt',e=>{
    e.preventDefault();install=e;$('installNow').hidden=false
  })
  $('installNow').onclick=async()=>{
    if(!install)return
    await install.prompt()
    await install.userChoice
    install=null;$('installNow').hidden=true
  }
  addEventListener('appinstalled',()=>warn('Приложение установлено'))
  const status=$('offlineStatus')
  if(!isSecureContext)status.textContent='Для установки нужен доверенный адрес HTTPS.'
  else if('serviceWorker' in navigator&&import.meta.env.PROD){
    navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{
      navigator.serviceWorker.ready.then(()=>{
        status.textContent='Готово к работе без сети'
      })
      const existing=navigator.serviceWorker.controller
      navigator.serviceWorker.addEventListener('controllerchange',()=>{
        if(!existing||$('apply-update'))return
        const update=document.createElement('button')
        update.id='apply-update';update.textContent='Перезапустить с обновлением'
        update.onclick=()=>location.reload()
        status.after(update);warn('Есть обновление. Откройте раздел установки.')
      })
    }).catch(()=>status.textContent='Не удалось сохранить приложение. Проверьте сеть и доступное место.')
  }else status.textContent='Автономный режим доступен в готовой сборке с поддержкой Service Worker.'
  if(location.protocol==='https:'){
    const address=new URL('./',location.href)
    import('qrcode').then(async ({default:QR})=>{
      const img=document.createElement('img');img.width=195;img.height=195
      img.alt='QR для открытия Cinema Sphere на телефоне'
      img.src=await QR.toDataURL(address.href,{width:390,margin:2})
      img.style.cssText='display:block;margin:16px auto;border-radius:10px'
      const hint=document.createElement('p');hint.textContent='Откройте этот адрес на телефоне'
      const link=document.createElement('a');link.textContent=address.href;link.href=address.href
      link.style.overflowWrap='anywhere'
      $('lan').append(hint,img,link)
    }).catch(()=>{})
  }
  if(location.hostname==='localhost'||location.hostname==='127.0.0.1'){
    fetch('./phone.json').then(r=>r.ok?r.json():null).then(data=>{
      if(!data?.url)return
      const a=document.createElement('a');a.textContent='Подключить телефон по Wi-Fi';a.href='./phone';a.target='_blank'
      $('lan').append(a)
    }).catch(()=>{})
  }
}
