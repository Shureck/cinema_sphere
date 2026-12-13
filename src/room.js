import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { HALL as H, TILT, RIM_Y, FALL, chairs, tier, rowR, aisleAngle, point, boundary, centreZ } from './geometry.js'

const tau = Math.PI*2
const {sin,cos} = Math
const dark=0x101524, silver=0x58647c, blue=0x377abc, black=0x0b111c
const up = new T.Vector3(0,1,0)
const v=([x,y,z])=>new T.Vector3(x,y,z)
function textile(){
  const data=new Uint8Array(128*128*4)
  for(let i=0;i<data.length;i+=4){
    const val=202+Math.random()*44+((i>>2)%2?8:0)
    data.set([val,val,val,255],i)
  }
  const map=new T.DataTexture(data,128,128)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}
function ledMap(main){
  const c=document.createElement('canvas');c.width=main?1760:960;c.height=main?400:480
  const g=c.getContext('2d'), w=c.width,h=c.height
  const grad=g.createLinearGradient(0,0,w,h)
  ;['#081144','#163cbd','#1b72e9','#1533ae','#081341'].forEach((col,i)=>grad.addColorStop(i/4,col))
  g.fillStyle=grad;g.fillRect(0,0,w,h)
  for(let j=0;j<57;j++){
    g.beginPath();g.strokeStyle='rgba(103,218,255,.28)';g.lineWidth=1.6
    for(let i=0;i<=w;i+=5)g.lineTo(i,h*(.46+.33*sin(i/w*7+j*.026)+j*.004+.086*cos(i/w*13-j*.01)))
    g.stroke()
  }
  const logo=new Image()
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  logo.onload=()=>{
    g.filter='brightness(0) invert(1)'
    g.drawImage(logo,(w-342)/2,(h-240)/2,342,240)
    map.needsUpdate=true
  }
  if(main)logo.src='./mirea.png'
  return map
}
function surface(verts,indices,uv){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals();return g
}
export function createRoom(scene){
  const group=new T.Group();scene.add(group)
  const detail=new T.Group(), lights=new T.Group(), leds=[]
  group.add(detail,lights)
  const batches=new Map()
  const cloth=textile()
  function mesh(geo,mat,parent=group){
    const o=new T.Mesh(geo,mat);parent.add(o);return o
  }
  const solid=color=>new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.83})
  // Structural parts and luminaires share draw calls.
  function part(type,pos,size,col,rot=[0,0,0],kind='ordinary'){
    const key=type+kind
    if(!batches.has(key))batches.set(key,{type,kind,items:[]})
    const q=rot.isQuaternion?rot:new T.Quaternion().setFromEuler(new T.Euler(...rot,'YXZ'))
    batches.get(key).items.push([new T.Matrix4().compose(v(pos),q,v(size)),new T.Color(col)])
  }
  function beam(a,b,r,color=silver,kind='fine'){
    const d=v(b).sub(v(a))
    part('box',v(a).lerp(v(b),.5).toArray(),[r,d.length(),r],color,new T.Quaternion().setFromUnitVectors(up,d.normalize()),kind)
  }
  const flat=new T.MeshStandardMaterial({color:0x404963,map:cloth,side:T.DoubleSide})
  function strip(a,b,n,mat,parent=group){
    const positions=[],indices=[],uv=[]
    for(let i=0;i<=n;i++){
      const t=i/n,k=i*2
      positions.push(...a(t),...b(t));uv.push(t,0,t,1)
      if(i)indices.push(k-2,k-1,k,k,k-1,k+1)
    }
    return mesh(surface(positions,indices,uv),mat,parent)
  }
  function arc(r,y,left,right){return t=>point(r,left+(right-left)*t,y)}
  const shadeGeo = new T.PlaneGeometry(1,1)
  const shadeImage=document.createElement('canvas')
  shadeImage.width=shadeImage.height=96
  const sh=shadeImage.getContext('2d')
  const falloff=sh.createRadialGradient(48,48,1,48,48,48)
  falloff.addColorStop(0,'rgba(0,0,0,.95)');falloff.addColorStop(.52,'rgba(0,0,0,.64)');falloff.addColorStop(1,'rgba(0,0,0,0)')
  sh.fillStyle=falloff;sh.fillRect(0,0,96,96)
  const shades=new T.InstancedMesh(shadeGeo,new T.MeshBasicMaterial({transparent:true,opacity:.83,depthWrite:false,map:new T.CanvasTexture(shadeImage)}),chairs.length)
  group.add(shades)
  const base=mesh(new T.PlaneGeometry(43,39),flat)
  base.rotation.x=-Math.PI/2;base.position.set(0,-.013,1.28)
  const darkWall=solid(0x222836)
  // 11 intervals at 1.4 m, plus the rear landing and intermediate steps.
  for(let i=0;i<=12;i++){
    const r=rowR(i)-.7,y=tier(i)
    const span=Math.asin(19.365/r)
    const bounds=(rr,yy)=>arc(rr,yy,-span,span)
    strip(bounds(r,y),bounds(r+(i===12?3.9:1.401),y),100,flat)
    if(i>0)strip(bounds(r,y-H.rise),bounds(r,y),100,darkWall)
    for(const k of [-1,1]){
      const a=k*aisleAngle(Math.min(11,i))
      const half=.65/r
      if(i>0){
        const edge=(rr,yy)=>arc(rr,yy,a-half,a+half)
        strip(edge(r-.7,y-.1625),edge(r,y-.1625),5,flat)
        strip(edge(r-.7,y-.325),edge(r-.7,y-.1625),5,darkWall)
        for(let j=0;j<2;j++){
          const rr=r-.7*j, yy=y-.1625*j
          part('box',point(rr,a,yy-.019),[1.26,.027,.063],silver,[0,-a,0])
          for(const d of [-.53,0,.53]){
            part('box',point(rr-.036,a+d/r,yy-.022),[.068,.022,.021],0x57caff,[0,-a,0],'glow')
          }
        }
      }
    }
  }
  // Light and contact shading baked into the repeated upholstery.
  let cursor=0
  for(const {a,xyz:[x,y,z],row,slot} of chairs){
    shades.setMatrixAt(cursor++,new T.Matrix4().compose(v([x,y+.012,z]),new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,-a,0,'YXZ')),v([1.13,1.32,1])))
    function seat(type,dx,dy,dz,size,col,pitch=0,kind='ordinary'){
      part(type,[x+dx*cos(a)-dz*sin(a),y+dy,z+dx*sin(a)+dz*cos(a)],size,col,[pitch,-a,0],kind)
    }
    const tint=new T.Color(blue).lerp(new T.Color(0x55b9d1),.59+.24*cos(a*14+row*.43))
      .multiplyScalar((.62+.38*cos(row*.29))*(.91+.08*sin(slot*34+row)))
    seat('box',0,.009,-.038,[.293,.015,.473],0x161921)
    seat('box',0,.226,0,[.29,.413,.264],black)
    seat('seat',0,.422,.023,[.501,.118,.487],tint,0,'cloth')
    seat('back',0,.733,-.22,[.503,.667,.128],tint,.125,'cloth')
    seat('back',0,.724,-.284,[.466,.571,.043],new T.Color(tint).multiplyScalar(.7),.125,'fine')
    seat('box',0,.482,-.269,[.446,.035,.041],dark,0,'fine')
    seat('box',0,.393,-.207,[.458,.089,.092],black,0,'fine')
    seat('seat',0,.782,-.173,[.455,.448,.081],new T.Color(tint).multiplyScalar(1.09),.125,'fine')
    for(const k of [-1,1]){
      seat('box',.257*k,.416,-.02,[.045,.466,.205],dark)
      seat('cap',.257*k,.635,.016,[.054,.06,.403],0x202534)
      seat('box',.258*k,.665,.118,[.046,.009,.155],0x8c2631,0,'fine')
      seat('box',.256*k,.179,-.103,[.035,.345,.051],silver,.17,'fine')
    }
  }

  // Stage deck arcs toward the audience. Centre screen is free-standing, two wings sit on the wall.
  const stageArc=t=>{const a=(t-.5)*1.13;return [24*sin(a),H.stage,H.stageZ+24*(1-cos(a))]}
  const wood=solid(0xae815e)
  const unlitDeck=new T.MeshBasicMaterial({color:0x05070c,side:T.DoubleSide})
  const deck=strip(stageArc,t=>[stageArc(t)[0],H.stage,18.75],96,wood)
  strip(t=>[stageArc(t)[0],0,stageArc(t)[2]],stageArc,96,solid(0x39303a))
  for(let j=-9;j<=9;j++){
    const a=j*.055
    part('box',[24*sin(a),.432,H.stageZ+24*(1-cos(a))-.027],[.93,.44,.066],black,[0,-a,0])
    for(const k of [-1,1])part('cone',[24*sin(a)+k*.222*cos(a),.43,H.stageZ+24*(1-cos(a))-.069+k*.222*sin(a)],[.156,.027,.156],0x1d202c,[Math.PI/2,-a,0],'fine')
  }
  for(const k of [-1,1]){
    for(let i=0;i<5;i++)part('box',[k*11.64,(i+1)*.095,6.43+.335*i],[1.75,.19*(i+1),.37],0x525061)
    for(const i of [1,2]){
      const x=k*(6+i*.97)
      part('box',[x,1.183,7.53],[.83,.41,.552],black,[-.3,-k*.42,0])
      part('box',[x+k*.105,1.205,7.281],[.716,.278,.032],0x33394d,[-.3,-k*.42,0])
    }
  }
  for(const k of [0,-1,1]){
    const {width,height,r}=H.led[k?1:0]
    const path=(t,y)=>{
      const a=k*.612+(.5-t)*width/r
      return [r*sin(a),y,(k?18.68:13.45)-r*(1-cos(a))]
    }
    const lower=k?.48:1.004
    const mat=new T.MeshBasicMaterial({map:ledMap(!k),side:T.DoubleSide})
    leds.push(mat)
    strip(t=>path(t,lower),t=>path(t,lower+height),56,mat)
    for(const h of [lower-.052,lower+height+.052]){
      for(let j=0;j<20;j++)beam(path(j/20,h),path((j+1)/20,h),.094,black,'ordinary')
    }
  }
  // Acoustic wall, rear equipment booth and door recesses
  const perimeter=(a,y)=>{const [x,z]=boundary(a);return [x,y,z]}
  strip(t=>perimeter(t*tau,-.1),t=>perimeter(t*tau,11),144,darkWall)
  for(let j=0;j<144;j++){
    const a=tau*j/144, p=perimeter(a,3.8)
    part('box',p,[.785,7.5,.117],j%4===0?0x51566d:0x3c415a,[0,a,0],'fine')
    if(j%8===0)part('box',perimeter(a,3.25),[.68,6.5,.46],black,[0,a,0])
  }
  part('box',[0,4.36,-14.861],[6.36,.98,.732],dark)
  for(let j=-2;j<=2;j++){
    part('box',[j*1.04,5.096,-14.931],[.84,.438,.064],black,[.21,0,0])
    part('box',[j*1.04,5.10,-14.889],[.765,.38,.014],0x163663,[.21,0,0],'glow')
  }
  const ring=new T.Group()
  group.add(ring);ring.rotation.x=TILT;ring.position.y=RIM_Y
  const rim=(r,y)=>t=>[r*sin(t*tau),y,r*cos(t*tau)]
  strip(rim(H.aperture,0),rim(H.aperture+.283,-.283),192,new T.MeshBasicMaterial({color:0x050608,side:T.DoubleSide}),ring)
  strip(rim(H.aperture+.281,-.28),rim(15.96,-.28),192,solid(black),ring)
  strip(rim(15.96,-.28),rim(20.3,1.2),192,solid(0x101323),ring)
  // The geodesic axes, measured base and fabric are separate surfaces.
  const shell=mesh(new T.SphereGeometry(H.frameRadius,48,13,0,tau,0,Math.asin(H.frameBase/H.frameRadius)),new T.MeshBasicMaterial({wireframe:true,color:0x2a2d37}),ring)
  shell.position.y=H.frameHeight-H.frameRadius
  for(const r of [14.672,15.46]){
    const tube=mesh(new T.TorusGeometry(r,.046,6,144),solid(silver),ring)
    tube.rotation.x=Math.PI/2;tube.position.y=-.32
  }
  function ringPos(a,r,h){
    const z=r*cos(a)
    return [r*sin(a),RIM_Y+h*cos(TILT)-z*sin(TILT),z*cos(TILT)+h*sin(TILT)]
  }
  for(const [x,z] of H.supports){
    const bottom=z>10?H.stage:Math.max(0,Math.floor((Math.hypot(x,centreZ-z)-rowR(0)+.7)/H.tread)*H.rise)
    const top=RIM_Y-z*Math.tan(TILT)-.26
    for(const k of [-1,1])for(const j of [-1,1]){
      part('box',[x+k*.356,(top+bottom)/2,z+j*.356],[.079,top-bottom,.079],silver)
      for(let y=bottom;y<top-.05;y+=.84){
        const hi=Math.min(y+.84,top)
        beam([x+k*.356,y,z+j*.356],[x-k*.356,hi,z+j*.356],.043)
        beam([x+k*.356,y,z+j*.356],[x+k*.356,hi,z-j*.356],.043)
        beam([x+k*.356,y,z+j*.356],[x-k*.356,y,z+j*.356],.034)
      }
    }
    part('box',[x,bottom+.07,z],[.85,.14,.85],black)
  }
  for(let j=0;j<120;j++){
    const a=tau*j/120
    beam(ringPos(a,14.7,-.31),ringPos(a+tau/120,15.45,-.328),.044)
    part('box',ringPos(a,14.93,-.429),[.55,.226,.398],black,[TILT,a,0])
    if(j%3===0){
      part('cone',ringPos(a,14.79,-.652),[.137,.35,.137],0x20253a,[.73,a,0])
      part('cone',ringPos(a,14.653,-.788),[.10,.026,.10],j%4===0?0xffcd86:0x9ecfff,[.73,a,0],'glow')
    }else{
      part('box',ringPos(a,14.699,-.461),[.385,.066,.094],0x699efb,[0,a,0],'glow')
    }
  }
  // Warm and cold practical lights on the rig. Halos face the viewer but stay below the fabric.
  const halo=document.createElement('canvas');halo.width=halo.height=96
  const hc=halo.getContext('2d')
  const gradient=hc.createRadialGradient(48,48,0,48,48,48)
  for(const [at,opacity] of [[0,1],[.09,.86],[.19,.38],[.38,.115],[1,0]]){
    gradient.addColorStop(at,'rgba(255,255,255,'+opacity+')')
  }
  hc.fillStyle=gradient;hc.fillRect(0,0,96,96)
  const tex=new T.CanvasTexture(halo)
  const halos=[0xffb665,0x88baff].map(color=>new T.SpriteMaterial({map:tex,color,blending:T.AdditiveBlending,depthWrite:false}))
  for(let i=0;i<40;i++){
    const l=new T.Sprite(halos[+(i%4!==0)])
    l.position.fromArray(ringPos(tau*i/40,14.57,-.895));l.scale.setScalar(i%4?.95:1.53)
    lights.add(l)
  }
  const box=new T.BoxGeometry()
  const geometries={box,cone:new T.CylinderGeometry(1,1,1,12),seat:new RoundedBoxGeometry(1,1,1,1,.20),back:new RoundedBoxGeometry(1,1,1,1,.139),cap:new RoundedBoxGeometry(1,1,1,1,.172)}
  const glowing=new T.MeshBasicMaterial({color:0xffffff})
  const ordinary=new T.MeshStandardMaterial({roughness:.55,metalness:.27})
  const fabric=new T.MeshStandardMaterial({roughness:.91,map:cloth})
  const rounded=[]
  for(const {type,kind,items} of batches.values()){
    const inst=new T.InstancedMesh(geometries[type],kind==='cloth'?fabric:kind==='glow'?glowing:ordinary,items.length)
    items.forEach(([m,color],i)=>{inst.setMatrixAt(i,m);inst.setColorAt(i,color)})
    ;(kind==='fine'?detail:kind==='glow'?lights:group).add(inst)
    if(['seat','cap','back'].includes(type))rounded.push([inst,type])
  }
  const ambient=new T.HemisphereLight(0xc9dcff,0x646887,1)
  group.add(ambient)
  const key=new T.DirectionalLight(0xe4f2ff,1)
  key.position.set(-5,9,4);group.add(key)
  const spots=[[-9,5,0],[9,5,0],[0,3.34,8],[0,6,-9]].map(([x,y,z],i)=>{
    const l=new T.PointLight(i===2?0xffd0a6:0x628aff,1,16,2)
    l.position.set(x,y,z);group.add(l);return l
  })
  return {group, setQuality(level){
      detail.visible=level!=='low'
      for(const [o,key] of rounded)o.geometry=level==='low'?box:geometries[key]
    },
    setLight(mode,screen){
      const f=mode==='presentation'?1:mode==='cinema'?.081:.003
      ambient.intensity=1.46*f;key.intensity=1.37*f
      deck.material=mode==='presentation'?wood:unlitDeck
      unlitDeck.color.setHex(mode==='dark'?0:0x05070c)
      spots.forEach((s,i)=>s.intensity=i===2?(mode==='presentation'?46:0):68*f)
      for(const m of halos)m.opacity=f*1.68
      glowing.color.setScalar(mode==='dark'?0:mode==='cinema'?.042:2.02)
      leds.forEach(m=>m.color.setScalar(screen&&mode!=='dark'?(mode==='cinema'?.06:.85):0))
    }}
}
