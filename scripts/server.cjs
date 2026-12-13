// Local static server. No source tree access and no uploads.
// LAN delivery is opt-in. The signing key of the per-IP CA is never persisted.
const http=require('node:http'),https=require('node:https'),fs=require('node:fs'),path=require('node:path')
const {networkInterfaces,homedir}=require('node:os')
const crypto=require('node:crypto')
const {spawn}=require('node:child_process')
const QR=require('qrcode'),forge=require('node-forge')
const root=path.resolve(__dirname,'../dist')
function ips(){
  return Object.entries(networkInterfaces()).flatMap(([name,addrs])=>
    addrs.filter(a=>a.family==='IPv4'&&!a.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address))
      .map(a=>({name,ip:a.address}))).sort((a,b)=>score(b.name)-score(a.name))
}
function score(n){return /wi-?fi|беспровод/i.test(n)?3:/ethernet|lan/i.test(n)?1:/virtual|vpn|docker|wsl/i.test(n)?-1:0}
function identity(ip,store){
  const dir=path.join(store,ip)
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const file=path.join(dir,'identity.json')
  if(fs.existsSync(file)){
    const info=JSON.parse(fs.readFileSync(file,'utf8'))
    if(info.until>Date.now()+86400000)return info
  }
  const pki=forge.pki,ca=pki.rsa.generateKeyPair(2048),leaf=pki.rsa.generateKeyPair(2048)
  const now=Date.now(),until=now+90*86400000
  function issue(pair,label,extensions,parent){
    const c=pki.createCertificate()
    c.publicKey=pair.publicKey;c.serialNumber='01'+crypto.randomBytes(15).toString('hex')
    c.validity.notBefore=new Date(now-600000);c.validity.notAfter=new Date(until)
    c.setSubject([{name:'commonName',value:label}])
    c.setIssuer((parent||c).subject.attributes)
    c.setExtensions(extensions)
    c.sign(ca.privateKey,forge.md.sha256.create())
    return c
  }
  const authority=issue(ca,'Cinema Sphere Local '+ip,[
    {name:'basicConstraints',cA:true,critical:true,pathLenConstraint:0},
    {name:'keyUsage',keyCertSign:true,cRLSign:true,critical:true},{name:'subjectKeyIdentifier'}
  ])
  const server=issue(leaf,ip,[
    {name:'basicConstraints',cA:false,critical:true},
    {name:'keyUsage',digitalSignature:true,keyEncipherment:true,critical:true},
    {name:'extKeyUsage',serverAuth:true},
    {name:'subjectAltName',altNames:[{type:7,ip}]},
    {name:'subjectKeyIdentifier'}
  ],authority)
  const info={key:pki.privateKeyToPem(leaf.privateKey),cert:pki.certificateToPem(server),ca:pki.certificateToPem(authority),until}
  fs.writeFileSync(file,JSON.stringify(info),{mode:0o600})
  return info
}
function send(res,code,content,type='text/plain; charset=utf-8'){
  res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
  res.end(content)
}
const mimes={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'}
function page(req,res){
  if(!['GET','HEAD'].includes(req.method))return send(res,405,'GET only')
  let name
  try{name=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{return send(res,400,'Bad URL')}
  if(name==='/')name='/index.html'
  if(!/^\/(assets\/)?[a-zA-Z0-9._-]+$/.test(name)||!mimes[path.extname(name)])return send(res,404,'Not found')
  const file=path.join(root,name)
  if(!fs.existsSync(file)||!fs.realpathSync(file).startsWith(fs.realpathSync(root)+path.sep))return send(res,404,'Not found')
  res.writeHead(200,{'Content-Type':mimes[path.extname(file)],'Content-Length':fs.statSync(file).size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'})
  fs.createReadStream(file).pipe(res)
}
async function run(){
  if(!fs.existsSync(path.join(root,'index.html')))throw Error('Сначала выполните npm run build')
  let setup='',url=''
  const lan=process.argv.includes('--phone')
  const pick=process.argv.find(a=>a.startsWith('--ip='))?.slice(5)
  const port=Number(process.env.SPHERE_PORT||(lan?4174:4173))
  const local='http://127.0.0.1:'+port+(lan?'/phone':'/')
  const open=()=>{if(process.platform==='win32'&&!process.argv.includes('--no-open'))spawn('explorer.exe',[local],{windowsHide:true})}
  const existing=await fetch(local,{signal:AbortSignal.timeout(1200),redirect:'error'}).catch(()=>null)
  if(existing){
    if((await existing.text()).includes('Cinema Sphere')){console.log(local);open();return}
    throw Error('Порт '+port+' занят. Закройте другую программу или задайте SPHERE_PORT.')
  }
  if(lan){
    const seen=ips()
    const test=process.argv.includes('--loopback-test')
    const ip=test?'127.0.0.1':pick?seen.find(a=>a.ip===pick)?.ip:seen[0]?.ip
    if(!ip)throw Error('Нужна частная сеть Wi-Fi. Подключитесь к ней и повторите запуск.')
    const auth=identity(ip,path.join(test?path.resolve('qa','tls-test'):process.env.LOCALAPPDATA||homedir(),'CinemaSphere','https'))
    const ca=new crypto.X509Certificate(auth.ca)
    const token=crypto.randomBytes(16).toString('hex')
    url='https://'+ip+':8443/'
    const certificate='http://'+ip+':8181/'+token+'/CinemaSphere.cer'
    const qr=async u=>QR.toDataURL(u,{width:246,errorCorrectionLevel:'M'})
    setup=`<!DOCTYPE html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cinema Sphere · Телефон</title>
    <style>body{margin:5% auto;padding:0 24px;max-width:900px;background:#0b1421;color:#f1f7ff;font:16px/1.6 "Segoe UI",sans-serif}section{display:flex;flex-wrap:wrap;gap:25px}article{background:#152336;padding:16px 25px;flex:1;border-radius:20px}a,b{color:#70e1ff}p{color:#c1d6e5}code{overflow-wrap:anywhere}img{border-radius:8px;max-width:100%}</style>
    <h1>Cinema Sphere на телефоне</h1>
    <p>Подключитесь к одной доверенной сети Wi-Fi. Не закрывайте окно сервера до завершения установки. В локальной сети раздаются только файлы приложения и открытый сертификат.</p>
    <section><article><h2>1. Доверие HTTPS</h2><img src="${await qr(certificate)}" alt="QR сертификата"><p>Для первого подключения отсканируйте код. Сверьте SHA-256 файла по данным этого компьютера до установки. Если не удаётся сверить, передайте открытый файл <a href="/ca.cer">CinemaSphere.cer</a> с этого ПК по доверенному каналу.</p>
    <code>${ca.fingerprint256}</code>
    <p>Установка центра сертификации меняет доверие устройства. Устанавливайте только свой сертификат. Удалите его из доверенных, когда локальная установка больше не нужна. Срок до ${new Date(auth.until).toLocaleDateString('ru-RU')}.</p></article>
    <article><h2>2. Установка PWA</h2><img src="${await qr(url)}" alt="QR приложения">
    <p><b>${url}</b></p>
    <p>Android · В установке сертификатов выберите сертификат ЦС. Откройте второй код в Chrome и выберите установку приложения.</p>
    <p>iPhone · Установите загруженный профиль, затем включите доверие к нему в «Основные → Об этом устройстве → Доверие сертификатам». Откройте второй код в Safari и выберите «Поделиться → На экран Домой».</p>
    <p>При предупреждении браузера остановитесь и проверьте сертификат и адрес. Запустите с иконки онлайн и дождитесь сообщения о готовности без сети в разделе установки.</p></article></section>
    <p><a href="/">Открыть на этом компьютере</a></p></html>`
    http.createServer((req,res)=>{
      if(req.url!=='/'+token+'/CinemaSphere.cer')return send(res,404,'Not found')
      send(res,200,ca.raw,'application/x-x509-ca-cert')
    }).listen(8181,ip)
    https.createServer({key:auth.key,cert:auth.cert,minVersion:'TLSv1.2'},page).listen(8443,ip)
    console.log('Телефон',url)
    console.log('SHA-256',ca.fingerprint256)
    setup={markup:setup,raw:ca.raw}
  }
  http.createServer((req,res)=>{
    if(req.headers.host!=='127.0.0.1:'+port&&req.headers.host!=='localhost:'+port)return send(res,403,'Local access only')
    if(req.url==='/phone.json')return send(res,200,JSON.stringify({url}),'application/json')
    if(setup&&req.url==='/phone')return send(res,200,setup.markup,'text/html; charset=utf-8')
    if(setup&&req.url==='/ca.cer')return send(res,200,setup.raw,'application/x-x509-ca-cert')
    page(req,res)
  }).listen(port,'127.0.0.1',()=>{
    const address='http://127.0.0.1:'+port+(lan?'/phone':'/')
    console.log(address,'   Ctrl+C — остановить сервер')
    open()
  })
}
module.exports={identity,ips,page,run}
if(require.main===module)run().catch(e=>{console.error(e.message);process.exitCode=1})
