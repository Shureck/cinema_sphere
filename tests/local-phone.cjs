const assert=require('node:assert/strict')
const http=require('node:http'),https=require('node:https')
const path=require('node:path')
const {spawn}=require('node:child_process')
const app=path.resolve(process.argv[2]||'scripts/server.cjs')
const child=spawn(process.execPath,[app,'--no-open','--phone','--loopback-test'],{
  windowsHide:true,env:{...process.env,SPHERE_PORT:'14825'},
})
const base='http://127.0.0.1:14825'
const receive=(url,options={})=>new Promise((resolve,reject)=>{
  const protocol=url.startsWith('https')?https:http
  protocol.get(url,options,r=>{
    const chunks=[]
    r.on('data',c=>chunks.push(c))
    r.on('end',()=>resolve([r.statusCode,Buffer.concat(chunks)]))
  }).on('error',reject)
})
child.stderr.on('data',buf=>console.error(buf.toString()))
async function test(){
 let html
 for(let i=0;i<60;i++){
    try{html=(await receive(base+'/phone'))[1].toString();break}catch{await new Promise(r=>setTimeout(r,200))}
 }
 assert.ok(html);assert.equal(html.match(/data:image\/png;base64/g).length,2)
 const cert=new (require('node:crypto').X509Certificate)((await receive(base+'/ca.cer'))[1])
 assert.ok(html.includes(cert.fingerprint256))
 const opts={ca:cert.toString()}
 for(const file of ['/','/sw.js','/converter.html','/perspective.html','/app.webmanifest']){
    const [status,buf]=await receive('https://127.0.0.1:8443'+file,opts)
    assert.equal(status,200);assert.ok(buf.length>100)
 }
 for(const file of ['/.env','/phone','/ca.cer','/scripts/server.cjs','/phone.json']){
   assert.equal((await receive('https://127.0.0.1:8443'+file,opts))[0],404)
 }
 console.log('PASS QR x2, TLS with local CA, 3 entries, manifest, SW, restricted LAN paths')
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>child.kill())
