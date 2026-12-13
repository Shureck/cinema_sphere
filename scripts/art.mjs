import fs from 'node:fs'
import jpeg from 'jpeg-js'
import {PNG} from 'pngjs'
// Procedural equidistant sky. Directions use the same local hemisphere as the screen.
let seed=12345678
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const {sin,cos,hypot,exp,max,min,abs,sqrt,PI}=Math
const n=new Float32Array(512*512).map(()=>rand())
function noise(x,y){
 let a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b
 u=u*u*(3-2*u);v=v*v*(3-2*v)
 const i=(b&511)*512,j=(b+1&511)*512,m=a&511,k=a+1&511
 return (n[i+m]*(1-u)+n[i+k]*u)*(1-v)+(n[j+m]*(1-u)+n[j+k]*u)*v
}
function fbm(x,y,num=8){
 let r=0,k=.51
 for(let i=0;i<num;i++){
   r+=k*noise(x,y);let a=x*1.72+y*1.18
   y=y*1.72-x*1.18+13;x=a+21;k*=.52
 }
 return r
}
const W=2048,S=W/2, buf=new Float32Array(W*W*3)
const sky=(x,y)=>(x+y*W)*3
const tint=(i,c,s)=>{buf[i]+=c[0]*s;buf[i+1]+=c[1]*s;buf[i+2]+=c[2]*s}
const cx=.006,cy=.53,pr=.194
const planet=(u,v)=>hypot(u-cx,v-cy)
for(let y=0;y<W;y++)for(let x=0;x<W;x++){
 const i=sky(x,y),u=(x+.5)/S-1,v=(y+.5)/S-1
 const a=u*4+32,b=v*5+13
 const f=fbm(a,b), g=fbm(a+12,b+10)
 const h=fbm(2*a+f*3,2*b+g*3,10)
 const strip=v-.51+u*.36-.125*cos(7*u)+(f-.5)*.49
 const band=exp(-strip*strip*28),spine=exp(-strip*strip*295)
 const broad=exp(-((v-.46+u*.27)**2)*7)
 const bright=max(0,(h-.32)*2.8)**1.85
 const k=bright*band
 tint(i,[2,6,22],1)
 tint(i,[11,17,50],g*broad*1.45)
 tint(i,[5,68,122],k*(1.2-.85*sin(u*6)))
 tint(i,[76,26,152],bright*broad*(1+.79*sin(u*7)))
 tint(i,[121,152,177],(spine*.9+band*.33)*max(0,(g+f+h-1.305)*2.76)**2)
 tint(i,[31,111,185],exp(-((u+.32)**2+(v-.41)**2)*13)*g)
 const dist=planet(u,v)-pr
 const dx=(u-cx)/pr,dy=(v-cy)/pr
 const dusk=exp(-hypot(dx+.64,dy+.72)*1.71)
 if(dist>0){
    tint(i,[11,97,240],exp(-dist*50)*(.5+2*dusk))
    tint(i,[201,218,243],exp(-dist*290)*(.12+dusk))
    tint(i,[190,163,86],dusk*1.6)
 }else{
    const z=sqrt(max(0,1-dx*dx-dy*dy)),d=-.58*dx-.67*dy-.456*z
    const e=fbm(dx*6+z*2,dy*9+z*3)
    const land=fbm(6*dx+e,6*dy+z+e)
    const cloud=max(0,(fbm(dx*11+land*4,dy*19+e*5)-.43)*5)
    buf[i]=5;buf[i+1]=10;buf[i+2]=28
    const f1=max(0,d)
    tint(i,land>.53?[25,120,128]:[7,65,161],(e+.6)*f1*1.75)
    tint(i,[172,203,222],cloud*(.026+.91*f1))
    tint(i,[23,114,244],(1-z)**3*(.51+f1))
    tint(i,[158,206,239],max(0,d+.31)**2*(1-z)**3)
    if(d<-.08&&land>.54&&rand()>.976)tint(i,[236,159,52],rand()**3)
 }
}
for(let j=0;j<62000;j++){
 const x=rand()*W|0,y=rand()*W|0,u=x/S-1,v=y/S-1
 if(planet(u,v)<pr)continue
 const hot=rand()**11, s=.3+hot*rand()**4*1.81
 const col=rand()<.14?[255,192,132]:[173+rand()*65,212,255]
 const a=.1+hot*1.73
 const cut=Math.ceil(s*4)
 for(let dy=-cut;dy<=cut;dy++)for(let dx=-cut;dx<=cut;dx++){
    const d=(dx*dx+dy*dy)/s**2
    tint(sky(x+dx,y+dy),col,a*(exp(-d)+.08*exp(-d*.1)))
 }
}
for(let y=0;y<W;y++)for(let x=0;x<W;x++){
 const dx=(x/S-1-cx+pr*.66),dy=y/S-1-cy+pr*.75,r=hypot(dx,dy)
 tint(sky(x,y),[255,218,151],2.22*exp(-r*85)+.43*exp(-abs(dy)*990-abs(dx)*9))
}
const data=new Uint8ClampedArray(W*W*4)
for(let i=0;i<W*W;i++){
 if(hypot(i%W-S+.5,Math.floor(i/W)-S+.5)<=S)
 for(let j=0;j<3;j++){
   const k=buf[3*i+j];data[4*i+j]=(k<160?k:160+95*(1-exp((160-k)/95)))+rand()*4-2
 }
 data[4*i+3]=255
}
fs.writeFileSync('public/orbit.jpg',jpeg.encode({width:W,height:W,data},94).data)
for(const size of [192,512,180]){
 const png=new PNG({width:size,height:size})
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size-.5,v=y/size-.5
    let color=[9,16,31,255]
    if([.31,.222,.134].some(r=>abs(hypot(u,v-.063)-r)<.019)&&v<.052 || abs(v-.125)<.02&&abs(u)<.325)color=[66,211,255,255]
    if(hypot(u,v-.053)<.046)color=[236,250,255,255]
    png.data.set(color,(x+y*size)*4)
 }
 fs.writeFileSync('public/icon-'+size+'.png',PNG.sync.write(png))
}
