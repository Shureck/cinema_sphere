import test from 'node:test'
import assert from 'node:assert/strict'
import {HALL as H,CAP,RAD,ORIGIN,TILT,RIM_Y,chairs,eyeAt,VIEWS,sampleUV,scaleFor,surface} from '../src/geometry.js'
import {pose} from '../src/camera.js'
import {videoFps} from '../src/media.js'
import {readFileSync,existsSync} from 'node:fs'

const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,[a,b].join(' vs '))
test('physical screen section, not geodesic axes',()=>{
 close(CAP*2/RAD,130.692164,1e-5)
 close(TILT/RAD,5);close(H.steps*H.rise,3.9)
 close(H.radius*(1-Math.cos(CAP)),H.height,.001)
 close(2*CAP*H.radius,36.108,.001)
 for(let t=0;t<=100;t++){
  for(const a of [0,Math.PI/2,Math.PI,4.7]){
   const p=surface(t/100*CAP,a)
   close(Math.hypot(...p.map((x,i)=>x-ORIGIN[i])),H.radius)
   if(t===100)close(Math.hypot(p[0],p[1]-RIM_Y,p[2]),14.387)
  }
 }
 assert.ok(surface(CAP,0)[1]<surface(CAP,Math.PI)[1])
})
test('centre, front, right, clipping and compensation',()=>{
 assert.deepEqual(sampleUV(0,0),[.5,.5])
 assert.deepEqual(sampleUV(CAP,0),[.5,0])
 close(sampleUV(CAP,Math.PI/2)[0],1)
 close(sampleUV(CAP,Math.PI)[1],1)
 close(sampleUV(CAP,-Math.PI/2)[0],0)
 close(scaleFor('crop'),.7260676,.00001)
 close(scaleFor('pad'),1,.001)
 close(scaleFor('manual',1.125),1.125)
 const lower=.7546
 assert.ok(scaleFor('crop')<lower&&scaleFor('fit')>lower)
})
test('seats, eye level and clearances',()=>{
 assert.equal(chairs.length,608);assert.equal(VIEWS.length,11)
 assert.equal(new Set(VIEWS.map(v=>eyeAt(v.id).join('/'))).size,VIEWS.length)
 for(const {xyz:[x,y,z]} of chairs){
   assert.ok((Math.abs(x)/19.9)**3.3+(Math.abs(z-1.689)/17.359)**3.3<.95)
   for(const [a,b] of H.supports)assert.ok(Math.hypot(x-a,z-b)>.97)
 }
 for(const v of VIEWS){
    const p=pose(v.id,1.2)
    assert.ok(Number.isFinite(p.yaw)&&Number.isFinite(p.pitch))
    if(v.seat)close(p.pos.y-v.seat.xyz[1],1.2)
 }
 assert.ok(eyeAt('front')[2]>eyeAt('near')[2]&&eyeAt('near')[2]>eyeAt('center')[2])
 assert.ok(eyeAt('left')[0]>eyeAt('innerLeft')[0]&&eyeAt('innerLeft')[0]>0)
})
test('MP4 frame interval, no full file read',async t=>{
 if(!existsSync('qa/sample.mp4'))return t.skip('No optional sample')
 const stats=await videoFps(new Blob([readFileSync('qa/sample.mp4')]))
 close(stats.fps,30,.1)
})
