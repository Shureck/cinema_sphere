import * as T from 'three'
import { HALL, CAP, ORIGIN, TILT, scaleFor, CROP, RAD } from './geometry.js'

export const projectionGLSL=`
  uniform sampler2D source;
  uniform bool panoramic;
  uniform float yaw, pitch, domeFov;
  const float PI=3.141592653589793;
  vec4 sampleDisc(vec2 p){
    float r=length(p);
    if(r>1.0)return vec4(0.,0.,0.,1.);
    if(!panoramic)return texture2D(source,0.5+p*vec2(.5,-.5));
    float theta=r*domeFov*.5;
    vec2 h=p/max(r,0.000001)*sin(theta);
    vec3 d=vec3(h.x,cos(theta),-h.y);
    float c=cos(pitch),s=sin(pitch);
    vec3 v=vec3(d.x,c*d.y-s*d.z,s*d.y+c*d.z);
    vec2 uv=vec2((atan(v.x,-v.z)+yaw)/(2.*PI)+.5,1.-acos(clamp(v.y,-1.,1.))/PI);
    return texture2D(source,uv);
  }
`
export function createDome(scene, panoramic=false){
  const init=panoramic?generateEquirectDefault():generateDefaultGrid()
  const uniforms={
    source:{value:init}, panoramic:{value:panoramic},domeFov:{value:Math.PI},
    yaw:{value:0},pitch:{value:0},fitScale:{value:1},turn:{value:0},
    offset:{value:new T.Vector2()}, grid:{value:false},cropZone:{value:false},
    marker:{value:false},raw:{value:false},levels:{value:new T.Vector3(1,1,1)}
  }
  const opts={uniforms,side:T.DoubleSide,
    vertexShader:`varying vec3 local;varying vec2 plane;
    void main(){local=position;plane=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:projectionGLSL+`
    varying vec3 local; varying vec2 plane;
    uniform bool grid,marker,raw,cropZone;
    uniform float fitScale,turn;
    uniform vec2 offset;
    uniform vec3 levels;
    float line(float x){return 1.-smoothstep(.0012,.0016+fwidth(x),abs(x));}
    void main(){
      vec3 d=normalize(local);
      float a=acos(clamp(d.y,-1.,1.));
      vec2 p=vec2(-d.x,d.z)/max(length(d.xz),.000001)*a/${CAP.toFixed(9)};
      p=raw?(plane-.5)*vec2(2.,-2.):mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p*fitScale+offset;
      float r=length(p);
      if(raw&&r>1.) discard;
      vec3 rgb=sampleDisc(p).rgb;
      if(cropZone&&r>${CROP.toFixed(9)})rgb=mix(rgb,vec3(.99,.16,.09),.32);
      if(grid){
        float az=atan(p.y,p.x)*12./PI;
        float l=max(line(fract(az+.5)-.5),line((fract(r*6.+.5)-.5)/6.));
        rgb=mix(rgb,vec3(.67,.84,1.),.45*l);
        rgb=mix(rgb,vec3(.1,1.,.88),max(line(r-.5),line(r-.9)));
        rgb=mix(rgb,vec3(1.,.61,.12),line(r-${CROP.toFixed(9)}));
      }
      if(marker)rgb=mix(rgb,vec3(1.,.72,.13),max(line(r-.024),1.-step(.004,r)));
      gl_FragColor=vec4(rgb,1.);
    }`}
  const mesh=new T.Mesh(new T.SphereGeometry(HALL.radius,192,84,0,Math.PI*2,0,CAP),new T.ShaderMaterial({...opts,side:T.BackSide}))
  mesh.position.fromArray(ORIGIN);mesh.rotation.x=TILT;scene.add(mesh)
  const flat=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10)
  camera.position.z=1
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({...opts,uniforms:{...uniforms,raw:{value:true}}}))
  flat.add(quad)
  return {mesh,uniforms,flat,camera,
    setTexture(tex){uniforms.source.value=tex},
    calibrate(cfg){
      const manual=cfg.mode==='manual'
      uniforms.fitScale.value=scaleFor(cfg.mode,cfg.scale)
      uniforms.turn.value=manual?cfg.turn*RAD:0
      uniforms.offset.value.set(manual?cfg.dx:0,manual?cfg.dy:0)
      for(const k of ['marker','grid','cropZone'])uniforms[k].value=cfg[k]
    },
    setYaw(v){uniforms.yaw.value=v},setPitch(v){uniforms.pitch.value=v},setFov(v){uniforms.domeFov.value=v},
    getDefaultFov(){return Math.PI}, getFov(){return uniforms.domeFov.value},
    drawFlat(renderer,aspect){
      quad.scale.set(Math.min(1,1/aspect),Math.min(1,aspect),1)
      renderer.render(flat,camera)
    }
  }
}
function generateEquirectDefault() {
  const w = 2048, h = 1024;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  const cx = w / 2, cy = h / 2;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#1a2a4a');
  grad.addColorStop(0.5, '#4a6a8a');
  grad.addColorStop(1, '#2a3a2a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo((i / 12) * w, 0);
    ctx.lineTo((i / 12) * w, h);
    ctx.stroke();
  }
  for (let i = 0; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(0, (i / 6) * h);
    ctx.lineTo(w, (i / 6) * h);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = 'bold 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FRONT', cx, h * 0.5);
  ctx.fillText('PANORAMA 360°', cx, h * 0.3);
  ctx.fillText('Загрузите панораму', cx, h * 0.7);

  const tex = new T.CanvasTexture(cv);
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.ClampToEdgeWrapping;
  return tex;
}


function generateDefaultGrid() {
  const s = 2048;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const ctx = cv.getContext('2d');
  const cx = s / 2, cy = s / 2, maxR = s * 0.5;

  ctx.fillStyle = '#131522';
  ctx.fillRect(0, 0, s, s);

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 9; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, (maxR * i) / 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let a = 0; a < Math.PI; a += Math.PI / 12) {
    ctx.beginPath();
    ctx.moveTo(cx + maxR * Math.cos(a), cy + maxR * Math.sin(a));
    ctx.lineTo(cx - maxR * Math.cos(a), cy - maxR * Math.sin(a));
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.font = `bold ${s / 34}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FRONT', cx, cy + maxR * 0.88);
  ctx.save();
  ctx.translate(cx, cy - maxR * 0.88);
  ctx.rotate(Math.PI);
  ctx.fillText('BACK', 0, 0);
  ctx.restore();
  ctx.fillText('LEFT',  cx - maxR * 0.88, cy);
  ctx.fillText('RIGHT', cx + maxR * 0.88, cy);

  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  return new T.CanvasTexture(cv);
}
