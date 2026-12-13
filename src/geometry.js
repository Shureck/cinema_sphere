// Metres. +Y up, +Z toward the stage, +X to the audience's left.
// Экраны.pdf, pp. 1,3,6,8–10. Dimensions with star are nominal.
export const HALL = Object.freeze({
  radius: 15.83, aperture: 14.387, height: 9.226, tilt: 5, skirt: .40,
  frameRadius: 17, frameBase: 14.7, frameHeight: 10, truss: 15.5,
  stage: .97, stageZ: 21.208 - 15.670, rear: -15.67, front: 19.048,
  rise: .325, tread: 1.4, steps: 12, aisle: 3.5, seatHeight: 1.2,
  led: [{width:14.08,height:3.20,r:19}, {width:7.68,height:3.84,r:22}],
  supports: [[5.908,13.885],[14.074,5.306]].flatMap(([x,z]) =>
    [[x,z],[-x,z],[x,-z],[-x,-z]]),
})
export const RAD = Math.PI / 180
export const CAP = Math.asin(HALL.aperture/HALL.radius)
export const TILT = HALL.tilt*RAD
export const CROP = CAP/(Math.PI/2)
export const FALL = HALL.radius*Math.cos(CAP)
// Resolve the two section dimensions symmetrically at the specified 5°.
export const RIM_Y = (HALL.stage + HALL.steps*HALL.rise)/2 + 2.50 + .283
export const ORIGIN = [0,RIM_Y-FALL*Math.cos(TILT),-FALL*Math.sin(TILT)]
export function surface(theta,az) {
  const x = -HALL.radius*Math.sin(theta)*Math.sin(az)
  const z = HALL.radius*Math.sin(theta)*Math.cos(az)
  const y = HALL.radius*Math.cos(theta)-FALL
  return [x,RIM_Y+y*Math.cos(TILT)-z*Math.sin(TILT),z*Math.cos(TILT)+y*Math.sin(TILT)]
}
export const MODES = {fit:'Весь круг',crop:'Обрезка 130,7°',pad:'С полями',raw:'Исходный круг',manual:'Калибровка'}
export function scaleFor(mode,scale=1){
  if(mode==='crop')return CROP
  if(mode==='pad')return CROP*(Math.round(2048/CROP/4)*4/2048)
  return mode==='manual'?scale:1
}
export function sampleUV(theta,az,mode='fit',scale=1){
  const r=.5*theta/CAP*scaleFor(mode,scale)
  return [.5+r*Math.sin(az),.5-r*Math.cos(az)]
}
// Estimated seating plan. Twelve arcs between two radial stairways.
const counts=[47,49,51,53,55,57,57,55,51,49,43,41]
const middle=[21,21,23,23,25,25,25,27,27,29,29,29]
export const frontZ=HALL.stageZ-HALL.aisle
export const centreZ=47
export const rowR=i=>centreZ-frontZ+(i+.5)*HALL.tread
export const aisleAngle=i=>(middle[Math.max(0,Math.min(11,i))]*.565/2+.705)/rowR(i)
export const point=(r,a,y)=>[r*Math.sin(a),y,centreZ-r*Math.cos(a)]
export const tier=i=>i*HALL.rise
export const chairs=counts.flatMap((n,i)=>{
  const seats=[], r=rowR(i)
  for(let j=-(n-1)/2;j<=(n-1)/2;j++){
    const side=Math.abs(j)>middle[i]/2
    const a=(j*.565+(side?Math.sign(j)*1.41:0))/r
    seats.push({row:i,slot:j,a,xyz:point(r,a,tier(i))})
  }
  // Route the outer ends around the columns; keep the two stairs unobstructed.
  for(const sign of [-1,1]){
    let prev=-.565
    for(const c of seats.filter(c=>c.slot*sign>0).sort((a,b)=>Math.abs(a.slot)-Math.abs(b.slot))){
      let u=Math.max(Math.abs(c.a*r),prev+.565)
      while(HALL.supports.some(([x,z])=>{
        const p=point(r,sign*u/r,0)
        return Math.hypot(x-p[0],z-p[2])<.98
      }))u+=.05
      c.a=sign*u/r;c.xyz=point(r,c.a,tier(i));prev=u
    }
  }
  return seats
})
const seat=(id,label,row,slot)=>({id,label,seat:chairs.find(c=>c.row===row&&c.slot===slot)})
export const VIEWS=[
 seat('center','Центр',5,0), seat('front','Первый ряд',0,0),seat('back','Последний ряд',11,0),
 seat('left','Левый сектор',5,18),seat('right','Правый сектор',5,-18),
 seat('near','Ближе к сцене',3,0),seat('far','Дальше от сцены',7,0),
 seat('innerLeft','Центр слева',5,6),seat('innerRight','Центр справа',5,-6),
 {id:'stage',label:'Сцена',xyz:[0,HALL.stage+1.65,HALL.stageZ+1.65]},
 {id:'optic',label:'Центр проекции',xyz:ORIGIN}
]
export function eyeAt(id,eye=HALL.seatHeight){
  const v=VIEWS.find(v=>v.id===id)??VIEWS[0]
  if(v.xyz)return [...v.xyz]
  const [x,y,z]=v.seat.xyz
  return [x,y+eye,z]
}


export function boundary(angle) {
  // Symmetric plan approximation of the faceted side walls and the rear stalls.
  const x = Math.sin(angle), z = Math.cos(angle)
  const k = 1 / (Math.abs(x)**3.3 + Math.abs(z)**3.3)**(1/3.3)
  return [19.9*k*x, 1.689 + 17.359*k*z]
}
