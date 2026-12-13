import {chromium} from '@playwright/test'
import {preview} from 'vite'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const service=process.env.CS_PUBLIC?null:await preview({preview:{host:'127.0.0.1',port:0}})
const url=service?.resolvedUrls.local[0]||'https://shureck.github.io/cinema_sphere/'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
for(const [width,height,touch] of [[1280,590,true],[390,844,true],[1280,800,false]]){
 const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const shot=async n=>{await p.waitForTimeout(300);await p.screenshot({path:'qa/'+n+width+'x'+height+'.jpg',quality:90})}
 const click=async selector=>touch?p.tap(selector):p.click(selector)
 p.setDefaultTimeout(12000)
 await p.goto(url)
 await p.locator('#file').setInputFiles(path.resolve('qa/transport.mp4'))
 await p.waitForSelector('#video')
 await p.mouse.move(110,110)
 await shot('transport')
 assert.equal(await p.isVisible('#vr'),true)
 if(touch){
    assert.equal(await p.isVisible('#fov'),false)
    await click('#loop')
    assert.ok(await p.isVisible('#next'))
    await click('#panel-loop .close')
 }
 await click('#full')
 await p.waitForSelector('body.clean',{state:'attached'})
 await shot('full')
 assert.equal(await p.isVisible('#menu'),false)
 assert.equal(await p.isVisible('#video'),false)
 await click('#dome-canvas')
 await p.waitForSelector('#full')
 await click('#full')
 await p.waitForSelector('body:not(.immersive)',{state:'attached'})
 await click('#vr')
 await p.waitForSelector('#pair')
 await shot('vr')
 await click('#pair')
 await p.waitForSelector('body.stereo.clean',{state:'attached'})
 await shot('stereo')
 await click('#dome-canvas')
 await click('#vr')
 await p.waitForSelector('body:not(.stereo)',{state:'attached'})
 assert.deepEqual(errors,[])
 console.log('PASS',width,height,'touch',touch,'video, full, restore, VR, stereo, exit')
 await p.close()
}
}finally{await browser.close();service?.httpServer.close()}
