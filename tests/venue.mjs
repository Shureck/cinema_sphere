import {chromium} from '@playwright/test'
import {preview} from 'vite'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pose} from '../src/camera.js'
import {RAD} from '../src/geometry.js'
const file=process.argv[2]
fs.mkdirSync('qa',{recursive:true})
const service=await preview({preview:{host:'127.0.0.1',port:0}})
const url=service.resolvedUrls.local[0]
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const shot=async n=>{await page.waitForTimeout(330);await page.screenshot({path:'qa/'+n+'.jpg',quality:94})}
 const visit=async (view,mode,light,fov,eye=1.2)=>{
    await page.evaluate(cfg=>localStorage.setItem('cinema-sphere:v2:viewer',JSON.stringify(cfg)),{view,mode,light,fov,eye,quality:'high',led:light==='presentation'})
    await page.reload()
    await page.waitForFunction(()=>document.querySelector('#degrees')?.textContent)
 }
 const show=async f=>{
    await page.locator('#file').setInputFiles(path.resolve(f))
    await page.waitForFunction(v=>document.querySelector('#filename').textContent.includes(v),path.basename(f))
    await page.keyboard.press('h')
 }
 await page.goto(url)
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
 for(const [index,view,yaw,pitch,angle] of [
   [1,'stage',-16,16,75],[2,'left',112,10,77],[3,'left',88,13,90]
 ]){
    await visit(view,'fit','presentation',angle)
    const p=pose(view,1.2)
    const dx=Math.atan2(Math.sin(yaw*RAD-p.yaw),Math.cos(yaw*RAD-p.yaw))*800/(angle*RAD)
    const dy=(pitch*RAD-p.pitch)*800/(angle*RAD)
    const x=dx>0?50:1210
    await page.mouse.move(x,330);await page.mouse.down()
    await page.mouse.move(x+dx,330+dy,{steps:5});await page.mouse.up()
    await show('public/orbit.jpg');await shot('angle'+index)
 }
 if(file&&fs.existsSync(file)){
    for(const seconds of [37,100,118,161]){
      const f='qa/ref'+seconds+'.jpg'
      // Four stills only. No audio, playback or external transfer.
      execFileSync('ffmpeg',['-v','error','-y','-ss',String(seconds),'-threads','2','-i',file,'-an','-sn','-frames:v','1','-q:v','2',f])
      await visit('center','fit','cinema',78)
      await show(f)
      await shot('mirea'+seconds)
      if(seconds===100){
        await visit('center','crop','cinema',78)
        await show(f);await shot('mireaCrop')
      }
    }
 }
 for(const size of [1080,1440,2048,4096,5120]){
    const f='qa/square'+size+'.jpg'
    execFileSync('ffmpeg',['-v','error','-y','-i','public/orbit.jpg','-vf','scale='+size+':'+size,'-frames:v','1','-q:v','3',f])
    await visit('center','fit','cinema',65)
    await show(f)
    await page.waitForTimeout(300)
    const pixel=await page.evaluate(()=>{
      const c=document.querySelector('canvas'),g=c.getContext('webgl2')
      const a=new Uint8Array(4)
      g.readPixels(c.width/2,c.height/2,1,1,g.RGBA,g.UNSIGNED_BYTE,a)
      return [document.querySelector('#filename').textContent,g.getError()]
    })
    assert.ok(pixel[0].includes(size+' × '+size));assert.equal(pixel[1],0)
    console.log('PASS',pixel)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();service.httpServer.close()}
