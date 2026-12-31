const sphere=document.getElementById('sphere'),earth=document.getElementById('globe');
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
const dpr=()=>Math.min(1.75,devicePixelRatio);
function program(g,vs,fs){let p=g.createProgram();for(let [k,t] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){let s=g.createShader(k);g.shaderSource(s,'#version 300 es\nprecision highp float;precision highp int;\n'+t);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));g.attachShader(p,s)}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));return p}
function size(c,g){let w=Math.round(c.clientWidth*dpr()),h=Math.round(c.clientHeight*dpr());if(c.width!=w||c.height!=h){c.width=w;c.height=h}g.viewport(0,0,w,h)}
function gestures(el,move,zoom){let pts=new Map;el.addEventListener('pointerdown',e=>{if(e.target.closest('button,.hud,.tools,#mapbox,.compass'))return;pts.set(e.pointerId,[e.clientX,e.clientY]);el.setPointerCapture(e.pointerId)});let dist=()=>{let [a,b]=pts.values();return Math.hypot(a[0]-b[0],a[1]-b[1])};el.onpointermove=e=>{if(!pts.has(e.pointerId))return;let [x,y]=pts.get(e.pointerId),pre=pts.size>1?dist():0;pts.set(e.pointerId,[e.clientX,e.clientY]);if(pre)zoom(dist()/pre,e);else move(e.clientX-x,e.clientY-y,e)};el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>pts.delete(e.pointerId);el.oncontextmenu=e=>e.preventDefault();el.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-240,240)*.0017),e)},{passive:false})}

const glb=earth.getContext('webgl2',{alpha:true,premultipliedAlpha:false});
if(glb){
let eprog=program(glb,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}',`uniform vec2 size;uniform vec3 camera;uniform sampler2D map;out vec4 col;
void main(){float r=camera.z;vec2 xy=(gl_FragCoord.xy-size*.5)/r;float d=length(xy);
if(d>1.){col=vec4(.83,.68,.41,.26*exp(-23.*(d-1.))+.45*exp(-200.*(d-1.)));return;}
float z=sqrt(max(0.,1.-d*d)),c=cos(camera.y),s=sin(camera.y);
float lo=atan(xy.x,z*c-xy.y*s)+camera.x,la=asin(clamp(xy.y*c+z*s,-1.,1.));
vec2 uv=vec2(lo/6.283185+.5,.5-la/3.14159265);
float a=texture(map,uv).r;
vec3 n=vec3(xy,z);float l=clamp(.52+.52*dot(n,normalize(vec3(-.65,.85,.58))),0.,1.);
vec2 f=uv*vec2(500,250);float dotgrid=(1.-smoothstep(.13,.35,length(fract(f)-.5)))*(1.-smoothstep(.95,3.45,r/size.y));
dotgrid+=.28*(1.-smoothstep(.5,1.6,length(mod(gl_FragCoord.xy,18.)-9.)))*smoothstep(1.,3.,r/size.y);
vec2 grid=abs(fract(uv*vec2(24,12)+.5)-.5);float line=(1.-smoothstep(.0001,.005,min(grid.x,grid.y)))*.13*(1.-smoothstep(1.,3.,r/size.y));
vec3 ocean=mix(vec3(.043,.044,.045),vec3(.117,.119,.126),l);
vec3 coast=mix(vec3(.13,.13,.126),vec3(.30,.29,.26),l)+dotgrid*vec3(.30,.26,.177)*l;
vec3 rgb=mix(ocean,coast,smoothstep(.02,.77,a))+vec3(.62,.47,.23)*max(a-.73,0.)+vec3(.67,.56,.42)*line;
rgb+=vec3(.35,.30,.22)*pow(1.-z,4.)+vec3(.82,.69,.45)*pow(1.-z,20.);
col=vec4(rgb,1.);}`);
glb.useProgram(eprog);
window.earthShader=eprog;
{let c=document.createElement('canvas');c.width=4096;c.height=2048;let g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);
const arcs=land.arcs.map(a=>{let x=0,y=0;return a.map(([u,v])=>[(180+land.transform.translate[0]+(x+=u)*land.transform.scale[0])*4096/360,(90-land.transform.translate[1]-(y+=v)*land.transform.scale[1])*2048/180])});
g.lineWidth=1.7;g.fillStyle='#bbb';g.strokeStyle='#fff';
for(let poly of land.objects.land.geometries[0].arcs){g.beginPath();for(let ring of poly){let first=true;for(let k of ring){for(let [x,y] of k<0?arcs[~k].slice().reverse():arcs[k]){if([16,18,92,115,95].includes(k)&&x<2048)x+=4096;if(first)g.moveTo(x,y);else g.lineTo(x,y);first=false}}g.closePath()}g.fill('evenodd');g.stroke()}
let t=glb.createTexture();glb.bindTexture(glb.TEXTURE_2D,t);glb.texImage2D(glb.TEXTURE_2D,0,glb.RGBA,glb.RGBA,glb.UNSIGNED_BYTE,c);glb.generateMipmap(glb.TEXTURE_2D);glb.texParameteri(glb.TEXTURE_2D,glb.TEXTURE_MIN_FILTER,glb.LINEAR_MIPMAP_LINEAR)}

}
let lon=-95,lat=34,mag=1;
const rad=Math.PI/180;
const radius=()=>Math.min(sphere.clientWidth*.455,sphere.clientHeight*.417)*mag;
function drawEarth(){
  if(glb){
    size(earth,glb);
    glb.uniform2f(glb.getUniformLocation(window.earthShader,'size'),earth.width,earth.height);
    glb.uniform3f(glb.getUniformLocation(window.earthShader,'camera'),lon*rad,lat*rad,radius()*dpr());
    glb.drawArrays(glb.TRIANGLES,0,3);
  }else{
    earth.style.cssText='background:radial-gradient(circle,#434343 0%,#111 70%)';
    document.getElementById('credit').textContent='Map unavailable · Select projects from the list';
  }
}
function project([x,y]){
  const r=radius(),c=Math.cos(lat*rad),s=Math.sin(lat*rad);
  const u=(x-lon)*rad,v=y*rad,a=Math.cos(v)*Math.cos(u);
  return [sphere.clientWidth/2+r*Math.cos(v)*Math.sin(u),
    sphere.clientHeight/2-r*(Math.sin(v)*c-a*s),a*c+Math.sin(v)*s];
}
let raf=0;
function aim(x=-95,y=34,zoom=1){
  cancelAnimationFrame(raf);
  const dx=((x-lon+540)%360+360)%360-180,ax=lon,ay=lat,az=mag,start=performance.now();
  const frame=t=>{
    const k=matchMedia('(prefers-reduced-motion: reduce)').matches?1:1-(1-clamp((t-start)/650,0,1))**3;
    lon=ax+k*dx;lat=ay+k*(y-ay);mag=az+k*(zoom-az);renderMap();
    if(k<1)raf=requestAnimationFrame(frame)
  };
  raf=requestAnimationFrame(frame);
}
function zoomBy(n){
  cancelAnimationFrame(raf);mag=clamp(mag*n,.72,1800);renderMap()
}
gestures(sphere,(dx,dy)=>{
  cancelAnimationFrame(raf);lon-=dx/radius()/rad;lat=clamp(lat+dy/radius()/rad,-89,89);
  renderMap()
},zoomBy);
window.c4Map={aim,project,zoomBy,drawEarth};
function renderMap(){window.dispatchEvent(new Event('mapchange'))}
window.addEventListener('resize',renderMap);
