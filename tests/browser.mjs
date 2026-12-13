import {chromium} from '@playwright/test'
import {preview} from 'vite'
import fs from 'node:fs'
import path from 'node:path'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {VIEWS} from '../src/geometry.js'
fs.mkdirSync('qa',{recursive:true})
const artifact='qa/transport.mp4'
execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=size=1080x1080:rate=30','-f','lavfi','-i','sine=frequency=353:sample_rate=44100','-t','8','-c:v','libx264','-preset','ultrafast','-threads','3','-c:a','aac',artifact])
execFileSync('ffmpeg',['-v','error','-y','-i',artifact,'-c:v','copy','-c:a','ac3','-ac','2','qa/transport-ac3.mp4'])
const srv=await preview({preview:{host:'127.0.0.1',port:0}})
const url=srv.resolvedUrls.local[0]
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const errors=[]
try{
const ctx=await browser.newContext({viewport:{width:1280,height:782}})
const page=await ctx.newPage()
const click=selector=>page.locator(selector).click()
const open=async key=>{await click('#menu');await click('#'+key)}
const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
const set=async (sel,val)=>page.locator(sel).evaluate((o,x)=>{o.value=x;o.dispatchEvent(new Event('input',{bubbles:true}))},val)
const snap=async n=>{await frame();await page.screenshot({path:'qa/'+n+'.jpg',quality:90})}
const upload=async f=>{await page.locator('#file').setInputFiles(path.resolve(f));await page.waitForFunction(t=>document.getElementById('filename').textContent.includes(t),path.basename(f));await frame()}
async function dl(action,name){
 const [d]=await Promise.all([page.waitForEvent('download',{timeout:65000}),action()])
 await d.saveAs('qa/'+name+'.png')
 const p=fs.readFileSync('qa/'+name+'.png')
 return [p.readUInt32BE(16),p.readUInt32BE(20)]
}
page.setDefaultTimeout(12500)
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_INTERNET')){errors.push(m.text());console.log(m.text().slice(0,180))}})
await page.addInitScript(()=>{
 window.packets=0;window.amplitude=0
 const start=AudioBufferSourceNode.prototype.start
 AudioBufferSourceNode.prototype.start=function(...args){
  window.packets++
  for(const x of this.buffer.getChannelData(0))window.amplitude=Math.max(window.amplitude,Math.abs(x))
  return start.apply(this,args)
 }
 const orig=document.createElement.bind(document)
 document.createElement=(n,...args)=>{const a=orig(n,...args);if(n==='video')window.movie=a;return a}
})
await page.goto(url)
await page.waitForFunction(()=>navigator.serviceWorker.controller&&document.querySelector('#degrees')?.textContent)
assert.equal(await page.locator('header').count(),0)
await snap('desktop')
await page.setViewportSize({width:2558,height:1297});await snap('large')
await page.setViewportSize({width:1280,height:782})
await open('files');await click('#demo');await page.waitForFunction(()=>document.querySelector('#filename').textContent.includes('Орбита'))
await open('lighting');await click('[data-value=presentation]');await page.check('#led');await page.keyboard.press('Escape')
await snap('presentation')
for(const v of VIEWS){
 await click('#placeName');await click('[data-value="'+v.id+'"]')
 assert.equal(await page.locator('#placeName').innerText(),v.label)
 await page.waitForTimeout(740)
 await snap('v-'+v.id)
}
await click('#placeName');await click('#centerSeat')
await open('projection');await click('[data-value=manual]');await set('#turn',34);await click('#save')
await set('#turn',20);await click('#recall');assert.equal(await page.inputValue('#turn'),'34')
await click('#reset');await page.keyboard.press('Escape')
for(const m of ['raw','crop','pad','fit']){
 await open('projection');await click('[data-value='+m+']');await snap(m)
}
await open('guides');for(const id of ['grid','marker','cropZone'])await page.check('#'+id)
await page.keyboard.press('Escape');await snap('guide')
await open('projection');await click('#reset');await page.keyboard.press('Escape')
await open('compare');await snap('six')
assert.deepEqual(await dl(()=>open('capture'),'capture'),[1280,782])
await open('compare')
console.log('PASS 11 seats, overlays, modes and screenshot')
await ctx.setOffline(true)
await page.reload()
await page.waitForSelector('#menu')
await open('files');await click('#photo');await page.waitForFunction(()=>document.getElementById('filename').textContent.includes('Тестовое'))
await open('files');await click('#testGrid');await page.waitForFunction(()=>document.getElementById('filename').textContent.includes('сетка'))
await upload(artifact)
await page.waitForFunction(()=>window.movie?.currentTime>.18&&!movie.muted&&movie.webkitAudioDecodedByteCount>0)
await click('#play')
await set('#seek',1);await click('#next')
const now=await page.evaluate(()=>movie.currentTime)
assert.ok(now>1.031&&now<1.04)
await click('#prev');await page.selectOption('#speed','1.5')
await click('#loop');await click('#a');await set('#seek',2.24);await click('#b')
await page.keyboard.press('Escape');await click('#play');await page.waitForTimeout(1700)
assert.ok(await page.evaluate(()=>movie.currentTime<2.31&&movie.currentTime>=.99))
await click('#mute');assert.equal(await page.evaluate(()=>movie.muted),true)
await upload('qa/transport-ac3.mp4')
await page.waitForFunction(()=>window.packets>3&&window.amplitude>.001&&movie.currentTime>.2)
await set('#seek',2.4)
await page.waitForFunction(()=>movie.currentTime>2.42)
await page.mouse.move(312,280)
await page.waitForFunction(()=>document.body.classList.contains('idle'),null,{timeout:5000})
assert.ok(await page.locator('body').evaluate(o=>o.classList.contains('idle')))
await page.mouse.move(282,383)
await click('#play')
console.log('PASS offline test assets, AAC, AC-3, seeking, A–B and controls')
await page.goto(url+'converter.html')
await page.waitForSelector('.conv-btn-render')
await page.locator('#toolControls input[type=file]').setInputFiles(path.resolve('public/orbit.jpg'))
await page.waitForFunction(()=>document.querySelector('#filename').textContent.includes('orbit.jpg'))
await open('tool')
const sizes=process.env.FULL_TEST?[2048,4096,8192]:[2048]
for(const size of sizes){
 await page.getByText(String(size),{exact:true}).first().click()
 const shape=await dl(()=>click('.conv-btn-render'),'render-'+size)
 assert.deepEqual(shape,[size,size])
 console.log('PASS export',size)
}
const png=PNG.sync.read(fs.readFileSync('qa/render-2048.png'))
assert.equal(png.data[0]+png.data[1]+png.data[2],0)
await page.goto(url+'perspective.html')
await page.waitForSelector('#orbit')
await click('#orbit');await page.waitForTimeout(350)
await open('tool')
await page.locator('#toolControls input[type=checkbox]').first().uncheck()
await set('#toolControls .conv-slider[type=range]:first-of-type >> nth=0',13)
await snap('room')
assert.deepEqual(await dl(()=>click('.conv-btn-render'),'room-output'),[2048,2048])
await page.getByText('Каркас 12 × 8 × 6 м',{exact:true}).click()
assert.deepEqual(await dl(()=>page.getByText('Экспорт каркаса 170° · PNG',{exact:true}).click(),'plain'),[2048,2048])
console.log('PASS offline tools')
await ctx.setOffline(false)
await page.goto(url+'?media='+encodeURIComponent(url+'test-grid.png'))
await page.waitForFunction(()=>document.querySelector('#filename').textContent.includes('test-grid.png'))
await page.setViewportSize({width:390,height:844});await snap('phone')
await click('#placeName');await snap('phone-seats');await click('[data-value=innerLeft]')
await page.setViewportSize({width:844,height:390});await snap('landscape')
assert.deepEqual(errors,[])
console.log('PASS links and responsive layouts')
}finally{await browser.close();srv.httpServer.close()}
