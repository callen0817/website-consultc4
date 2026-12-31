const dpr=()=>Math.min(1.75,devicePixelRatio),sites=[{title:"Miami Beach · Sample data",name:"Biscayne House"}];let chosen=0,siteOpen=true,flown=0;
function program(g,vs,fs){let p=g.createProgram();for(let [k,t] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){let s=g.createShader(k);g.shaderSource(s,'#version 300 es\nprecision highp float;precision highp int;\n'+t);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));g.attachShader(p,s)}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));return p}
function size(c,g){let w=Math.round(c.clientWidth*dpr()),h=Math.round(c.clientHeight*dpr());if(c.width!=w||c.height!=h){c.width=w;c.height=h}g.viewport(0,0,w,h)}
function gestures(el,move,zoom){let pts=new Map;el.addEventListener('pointerdown',e=>{if(e.target.closest('button,.hud,.tools,#mapbox,.compass'))return;pts.set(e.pointerId,[e.clientX,e.clientY]);el.setPointerCapture(e.pointerId)});let dist=()=>{let [a,b]=pts.values();return Math.hypot(a[0]-b[0],a[1]-b[1])};el.onpointermove=e=>{if(!pts.has(e.pointerId))return;let [x,y]=pts.get(e.pointerId),pre=pts.size>1?dist():0;pts.set(e.pointerId,[e.clientX,e.clientY]);if(pre)zoom(dist()/pre,e);else move(e.clientX-x,e.clientY-y,e)};el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>pts.delete(e.pointerId);el.oncontextmenu=e=>e.preventDefault();el.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-240,240)*.0017),e)},{passive:false})}

function tools(id,zoom,reset){btn(id,icon('plus'),()=>zoom(1.32),'ic','Zoom in');btn(id,icon('minus'),()=>zoom(.76),'ic','Zoom out');btn(id,icon('home'),reset,'ic','Reset view')}

// Coordinates in metres. X east, Y elevation, Z south.
const H=3.4,white='f3f1e9',stone='cfcac0',trim='30393c',wood='b37a4d',oak='d3a16d',glazing='345867',mist='a0babb',textile='b9c2bd',coal='243139';
let seed=87178;function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
const rooms=[null,[['LOUNGE',-4.8,2.4],['DINING',1,3.55],['KITCHEN',.75,-2.15],['STUDIO',5.5,-2.8],['ENTRY',5.6,2.1],['STAIR',-4.7,-3.6]],[['PRIMARY',-5.25,-1.45],['BATH',-.6,-2.05],['BEDROOM',3.04,-1.6],['GALLERY',.1,2.2],['STAIR',-4.8,-3.6]]];
const walls=[null,[
[-8,-5,8,-5],[-8,-5,-8,5],[8,-5,8,5],[-8,5,-7.32,5],[-2.3,5,-1.86,5],[3.4,5,4.92,5],[6.5,5,8,5],
[-8,-2.42,-3.75,-2.42],[3,-5,3,-1.85],[3,-.65,3,0],[3,0,5,0],[6.1,0,8,0],[3,0,3,2.05],[-1.9,-2.42,-1.9,-.7]],
[[-8,-5,5,-5],[-8,-5,-8,3.4],[5,-5,5,3.4],[-8,3.4,-7.3,3.4],[-2.4,3.4,-1.8,3.4],[.7,3.4,1.68,3.4],[4.55,3.4,5,3.4],
[-8,-2.42,-3.2,-2.42],[-2.35,-5,-2.35,-2.45],[-2.35,-1.38,-2.35,3.4],
[-.95,-5,-.95,-1.5],[-.95,-.45,-.95,.22],[-.95,.22,1.12,.22],[1.12,-5,1.12,.22],[1.12,.22,2.12,.22],[3.15,.22,5,.22]]];
const glass=[null,[[-7.32,5,-2.3,5],[-1.86,5,3.4,5],[4.92,5,6.5,5]], [[-7.3,3.4,-2.4,3.4],[-1.8,3.4,.7,3.4],[1.68,3.4,4.55,3.4]]];
const doors=[null,[[5,0,1.1],[4.92,5,1.58]],[[2.12,.22,1.03]]];
const bounds=[null,[-8,-5,8,5],[-8,-5,5,3.4]],objects=[],furniture=[[],[],[]];
let L=0,B=0;
function box(x,y,z,w,h,d,c=white,m=0,rot=0){objects.push([x,y+B,z,w,h,d,c,L,m,rot])}
function furn(x,y,z,w,h,d,c=white,m=0){box(x,y,z,w,h,d,c,m);furniture[L].push([x,z,w,d,c,y+h])}
function bed(x,z){furn(x,.03,z,2.1,.36,2.32,wood);furn(x,.39,z,2.06,.25,2.28,'ebe5d9');furn(x,.63,z+.67,2.1,.13,1.65,'88a4a5');furn(x-.02,0,z-.12,2.14,1.24,.15,oak);for(let i of [0,1]){furn(x+.1+i,.64,z+.08,.86,.16,.44,white);furn(x-.68+i*2.84,0,z,.55,.54,.53,wood)}}
function stairRail(x,z,w,y){for(let i=0;i<=Math.ceil(w/.16);i++)box(x+i*w/Math.ceil(w/.16),y,z,.027,1,.027,trim);box(x,y+1,z,w,.048,.06,trim)}
function planter(x,z,w,d,h,trees=0){box(x,0,z,w,h,d,stone);box(x+.06,h,z+.06,w-.12,.025,d-.12,'584536');for(let i=0;i<w*d*19;i++){let a=x+.1+rnd()*(w-.2),b=z+.1+rnd()*(d-.2),q=.18+rnd()*.38;box(a-.06,h,b-.05,.11,q,.15,['497159','7c955d','527f63','9ba75a'][i%4],0,rnd()*Math.PI)}if(trees){let cx=x+w*.5,cz=z+d*.5;box(cx-.065,h,cz-.065,.13,2.6,.13,'73533b');for(let i=0;i<125;i++){let a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*.88,S=.14+rnd()*.31;box(cx+r*Math.cos(a)-S/2,2.45+h+rnd()*1.25-r*.6,cz+r*Math.sin(a)-S/2,S,S*.73,S,['38624a','769551','537752','92a65d'][i%4],0,a)}}}
function table(x,z){furn(x-.18,0,z-.9,.36,.71,1.8,trim);furn(x-.59,.71,z-1.4,1.18,.09,2.8,oak);for(let i of [-1,1])for(let j of [-1,0,1]){let a=x+.91*i-.24,b=z+j*.89-.24;furn(a,0,b,.48,.46,.48,'64665b');furn(a+(i==1?.42:0),.46,b,.06,.48,.48,wood)}}
// The field wall stays on Grid 3. The design face is 300 mm east of the field face.
const CUT=1.524,CEILING=3.15,SHIFT=.30;
function designWalls(l){
 return walls[l].map(([x,z,u,v])=>l===1&&x===3?[x+SHIFT,z,u===3?u+SHIFT:u,v]:[x,z,u,v]);
}
const vents=[[-6.4,1.14],[1.64,-3],[2.1,2.6]];
function downlights(l){
 let [x0,z0,x1,z1]=bounds[l],arr=[];
 for(let x=x0+1.4;x<x1;x+=2.6)for(let z=z0+1.48;z<z1;z+=2.63){
 if(l===1&&z<-2.45&&x<-1.98)continue;
 arr.push([l===2&&Math.abs(x-1.2)<.01&&z<0?x+.72:x,z])}
 return arr
}
function cabinets(l){
 return l===1?Array.from({length:6},(_,j)=>[-1.43+j*.69,-4.83,.682,.47]):Array.from({length:7},(_,j)=>[1.22,-4.83+j*.54,.39,.53])
}
function makeScene(){
L=0;box(-9.55,-.66,-6.36,19.05,.38,15.6,'777e7e');box(-9.5,-.28,-6.31,18.95,.19,15.5,'9eaa94');
for(let i=0;i<18;i++)for(let j=0;j<4;j++){if(i<10&&j>0)continue;box(-9+i,-.13,5+j,.992,.13,.992,'ccc6b6')}
box(-8.8,-.16,6,9.8,.155,3,'368e9c',4);box(-8.97,-.05,5.91,.18,.09,3.16,stone);box(-8.97,-.05,8.97,10.1,.09,.13,stone);box(.96,-.05,5.94,.14,.09,3.1,stone);
for(let i=0;i<5;i++)box(4.67,-.09,5.1+i*.92,2.05,.13,.86,'e0d9c8');
for(let j=0;j<2;j++){let x=1.47+j*1.28;box(x,0,6.25,.85,.16,2.16,wood);box(x,.16,6.25,.85,.12,2.16,white);box(x,.28,6.25,.85,.18,.55,white)}
planter(-9.4,3.64,1.18,2.16,.34,1);planter(7.1,5.27,2.04,2.4,.35,1);planter(8.35,-4.8,.98,7,.34);planter(-9.35,-5.6,1.2,2,.36,1);
for(L=1;L<=2;L++){
B=(L-1)*H;
let [x0,z0,x1,z1]=bounds[L];
if(L==1)box(-8.16,-.24,-5.15,16.31,.24,10.29,'d9d2c3',5);
else{box(-8.28,-.25,-2.45,16.55,.25,7.83,white,5);box(-1.98,-.25,-5.25,10.25,.25,2.8,white,5);box(-8.28,-.25,-5.25,.78,.25,2.8,white,5);box(-7.5,-.25,-5.25,5.52,.25,.64,white,5)}
for(let [x,z,u,v] of walls[L]){let a=x==u,ext=(x==x0&&a)||(x==x1&&a)||z==z0||z==z1;box(x-.099,0,z-.099,u-x+.198,H-.24,v-z+.198,ext?white:'dfdcd1');}
for(let [x,z,u,v] of glass[L]){
let w=u-x,n=Math.ceil(w/1.36);
box(x,.05,z-.03,w,H-.35,.06,glazing,1);for(let i=0;i<=n;i++)box(x+i*w/n-.035,0,z-.089,.07,H-.25,.18,trim);for(let h of [.01,2.59,3.07])box(x,h,z-.076,w,.07,.158,trim);
}
if(L===1){
for(let i=0;i<18;i++)box(-7.42+i*.3,i*H/18,-4.52,.302,H/18,1.35,oak);
for(let j=0;j<3;j++){let z=.52+j*1.32;furn(-7.45,.04,z,1.14,.41,1.29,'c3c4b9');furn(-7.45,.45,z,.32,.47,1.29,textile)}
furn(-6.3,.05,.52,1.8,.4,1.18,'c3c4b9');furn(-6.36,.008,.36,3.54,.025,3.95,'aca89a');furn(-5.69,.06,2.09,1.69,.34,.87,wood);
// Lounge wall, millwork and framed prints
box(-7.8,0,-2.305,3.74,2.98,.09,'886449');
for(let i=0;i<35;i++)box(-7.79+i*.106,.05,-2.21,.065,2.91,.048,'b27d50');
box(-7.55,.15,-2.13,3.18,.41,.5,oak);box(-7.64,.55,-2.17,3.32,.07,.61,white);
box(-7.19,.96,-2.135,2.39,1.31,.07,'142632');box(-7.14,1.01,-2.064,2.29,1.21,.015,'203e4a');
for(let i=0;i<3;i++){let x=-7.29+i*1.34;box(-7.88,1.04,.15+i*1.24,.073,1.46,1.02,trim);box(-7.79,1.09,.20+i*1.24,.035,1.36,.92,white);box(-7.74,1.24,.3+i*1.24,.022,1.06,.72,['426b6a','bc815a','365266'][i])}
for(let side of [-1,1]){let x=side<0?-7.2:2.54,z=side<0?-1.05:-3.32;box(x-.24,0,z-.24,.48,.55,.48,stone);for(let i=0;i<14;i++){let a=2*Math.PI*i/14,h=.5+(i%4)*.242;box(x+Math.cos(a)*.18-.045,.5,z+Math.sin(a)*.18-.03,.09,h,.06,['5e8062','416448','86a26b'][i%3],0,a)}}
for(let j=0;j<3;j++){let z=1.43+j*.79;box(.578,2.16,z,.024,.99,.024,trim);box(.403,2.04,z-.175,.374,.155,.374,trim);box(.414,2.025,z-.16,.352,.021,.341,'ffebbb',6)}
for(let j=0;j<6;j++){let x=-1.43+j*.69;box(x,1.72,-4.83,.682,1.29,.47,wood,9);box(x+.02,1.71,-4.48,.64,.018,.08,'ffefba',6);box(x,0,-4.03,.68,.975,.021,'be9064')}
box(-1.45,1.07,-4.89,4.25,.64,.067,'5d7779');box(.48,1.12,-4.36,.055,.37,.1,trim);box(.48,1.45,-4.36,.055,.05,.23,trim);
for(let k=0;k<3;k++){box(-.81+k*.91,.03,-1.13,.41,.66,.37,trim);box(-.84+k*.91,.69,-1.16,.48,.06,.43,oak)}
box(-5.25,.41,2.48,.57,.043,.31,'536565');box(-5.22,.455,2.45,.52,.042,.38,white);
furn(-1.44,0,-4.8,4.22,1,.75,oak);furn(-1.49,1,-4.8,4.3,.05,.8,white);furn(-.98,0,-2.4,3.26,1,1.08,wood);furn(-1.02,1,-2.45,3.36,.075,1.17,white);furn(.15,1.08,-2.32,.66,.03,.46,trim);table(.59,2.24);
furn(3.62,0,-4.14,3.61,.78,.76,wood);furn(5.1,0,-3.04,.65,.6,.65,trim);furn(5,.78,-3.9,.95,.61,.085,coal);furn(7.23,0,.96,.48,.99,3.1,oak);
for(let i=0;i<13;i++)box(3.46+i*.113,0,5.105,.061,3.14,.125,wood);
for(let j=0;j<2;j++){let z=j*4.06-4.5;box(8.108,.18,z,.034,2.75,3.2,glazing,7);for(let i=0;i<18;i++)box(8.15,.2,z+i*.18,.13,2.73,.072,oak)}
for(let i=0;i<2;i++){let x=i*10.9-7.68;box(x,0,5.15,.18,3.2,.18,trim)}
}else{
bed(-6.36,-2.12);bed(2.46,-4.53);
for(let j=0;j<3;j++){box(2.47+j*.72,1.45,-4.88,.59,.88,.061,trim);box(2.5+j*.72,1.49,-4.806,.53,.8,.01,['517673','c48855','859392'][j])}
for(let j=0;j<7;j++)box(1.22,.012,-4.83+j*.54,.39,2.66,.53,oak,9);
box(2.11,.006,-3.54,2.69,.021,2.3,'918879');box(2.42,.38,-3.42,2.13,.36,1.18,'738c8e');furn(-.76,0,-4.68,1.65,.63,1.14,white);furn(-.82,.04,-2.9,.51,1,1.22,wood);furn(-7.8,.03,.98,.51,1.2,1.67,wood);
stairRail(-7.86,-2.69,5.64,0);
for(let i=0;i<12;i++)box(.72+i*.084,0,3.51,.045,3.14,.12,wood);
for(let i=0;i<18;i++)box(5.11,.04,-1.53+i*.24,.17,3.08,.081,wood);
box(-8.23,.015,3.58,16.43,.04,1.64,'b79e82');stairRail(-8.12,5.24,16.18,.04);
for(let i=0;i<32;i++)box(8.04,0,-4.89+i*.32,.039,1.05,.04,trim);
box(8.04,1.04,-4.89,.06,.05,10.14,trim);
planter(6.76,-4.26,1.09,4.7,.44);planter(-1.82,4.08,2.33,.79,.32);box(-8.29,0,3.34,.2,3.18,1.9,white);
}
for(let [x,z] of downlights(L)){
box(x-.14,3.108,z-.14,.28,.04,.28,trim,8);
box(x-.10,3.086,z-.10,.20,.024,.20,'ffefba',6)}
for(let [x,z] of vents){
box(x,3.118,z,.98,.03,.21,trim,8);
for(let j=0;j<4;j++)box(x+.03,3.101,z+.024+j*.046,.92,.02,.02,stone,8)
}
}
L=3;B=6.8;box(-8.48,-.25,-5.33,13.91,.25,10.66,white,5);box(-8.25,0,-5.12,13.36,.035,8.67,'c8c6bd');for(let z of [-5.13,3.52])box(-8.21,.03,z,13.35,.16,.13,white);for(let x of [-8.21,5])box(x,.03,-5.09,.13,.16,8.66,white);
for(let i=0;i<3;i++){let x=-6.96+1.42*i;box(x,.03,-4.26,1.38,.18,1.57,trim);box(x+.08,.21,-4.18,1.22,.024,1.41,glazing,7)}
for(let i=0;i<9;i++)box(5.43+i*.286,-.19,1.06,.12,.19,4.26,oak);box(7.84,-.2,1.06,.15,.22,4.26,trim);box(7.84,-3.4,5.13,.15,3.21,.15,trim);
}
makeScene();
function faces(callback){
for(let [x,y,z,w,h,d,c,l,m,rot] of objects){
let C=Math.cos(rot),S=Math.sin(rot),P=(a,b,k)=>[x+w*.5+C*(a-.5)*w+S*(k-.5)*d,y+h*b,z+d*.5+C*(k-.5)*d-S*(a-.5)*w];
let p=[P(0,0,0),P(1,0,0),P(1,0,1),P(0,0,1),P(0,1,0),P(1,1,0),P(1,1,1),P(0,1,1)];
for(let [a,b,k,e] of [[0,1,3,2],[7,6,4,5],[3,2,7,6],[1,0,5,4],[2,1,6,5],[0,3,4,7]])callback(p[a],p[b],p[k],p[e],c,l,m)
}}
const sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x],unit=a=>a.map(x=>x/Math.hypot(...a)),mul=(a,t)=>a.map(x=>x*t),add=(a,b)=>a.map((x,i)=>x+b[i]),rgb=c=>[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)/255);
let tris=[],pts=[];
faces((a,b,c,d,color,l,m)=>{
let u=sub(b,a),v=sub(c,a),n=unit(cross(u,v)),r=rgb(color);
for(let p of [a,b,c,b,d,c])tris.push(...p,...n,...r,l,m);
let count=Math.floor(Math.hypot(...u)*Math.hypot(...v)*(m===1?80:m===6||m===8?1300:207)+rnd());
for(let i=0;i<count;i++){
let aa=rnd(),bb=rnd(),lum=.73+.48*rnd(),jitter=(rnd()-.5)*.029;
for(let k=0;k<3;k++)pts.push(a[k]+aa*u[k]+bb*v[k]+n[k]*jitter);
pts.push(...n,r[0]*lum,r[1]*lum,r[2]*lum,l,m)
}
});
tris=new Float32Array(tris);pts=new Float32Array(pts);
if(typeof module!=='undefined')module.exports={tris,pts};

const cv=$('world'),g=cv.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true});
const proj=`layout(location=0) in vec3 P; layout(location=1) in vec3 N; layout(location=2) in vec3 RGB;layout(location=3) in float L;layout(location=4) in float mat;
uniform vec3 eye,rt,up,center;uniform int reflect; uniform vec2 factor,shift;uniform float pix; uniform int walk,level,cloud;
out vec3 p,n,clr;out float m,l;out float distanceToEye;
void main(){p=P;n=N;m=mat;l=L;clr=RGB;vec3 q=P-center;
float h=dot(q,eye);float w=walk==1?-h:1.;distanceToEye=w;vec2 v=vec2(dot(q,rt),dot(q,up));
gl_Position=vec4(factor*v+shift*w,walk==1?w*1.002-.10:(reflect==1?h:-h)/45.,w);
gl_PointSize=walk==1?clamp(pix/max(w,.1),2.,cloud==2?85.:24.):pix;
}`;
const cut=`uniform int level,walk,cloud,plan,overhead;in vec3 p,n,clr; in float m,l,distanceToEye;
bool hide(){if(walk==1)return m==1.&&n.z<-.5; if(level==0)return false;
float h=p.y-(float(level)-1.)*3.4;
if(overhead==1){
 if((h<=1.524&&m!=10.)||h>3.18)return true;
 // Keep only the underside of the next slab in 3D. It is the ceiling of the selected level.
 if(int(l)==level+1&&m==5.)return plan>0||n.y>-.98||p.x< -8.1||p.z< -5.1||p.x>(level==1?8.1:5.1)||p.z>(level==1?5.1:3.5);
 return int(l)!=level||m==5.;
}
return int(l)!=level||(h>1.524&&m!=10.)||(plan>0&&(m==5.||h<.055));}`;
const shadowSrc=cut+`void main(){if(hide()||m==1.)discard;}`;
const paint=cut+`uniform sampler2D depthTex;uniform vec3 sun,sx,sy,eye;uniform float edge;
uniform int tint;out vec4 outcol;
float noise(vec2 f){return fract(52.982*fract(dot(f,vec2(.06711,.00583))));}
float grid(vec2 u){vec2 v=abs(fract(u-.5)-.5)/max(fwidth(u),vec2(.0001));return 1.-min(min(v.x,v.y),1.);}
void main(){
if(hide())discard;
if(walk==0&&plan==0&&((cloud==1&&gl_FragCoord.x>edge)||(cloud==0&&gl_FragCoord.x<edge)))discard;
float alpha=1.;
if(cloud>0){vec2 t=gl_PointCoord-.5;float rr=dot(t,t);if(rr>.25)discard;if(cloud==2)alpha=exp(-13.*rr)*.85;}
vec3 q=p+n*.014;vec2 st=vec2(dot(sx,q),dot(sy,q))/32.+.5;
float dz=-dot(q,sun)/90.+.5-.00013;
float visibility=0.;
for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)visibility+=step(dz,texture(depthTex,st+vec2(float(i),float(j))/1536.).r)/9.;
float diffuse=max(dot(n,sun),0.);
float I=.59+.115*n.y+.047*n.x+visibility*(.065+.39*diffuse);
vec3 base=clr;
if(tint>0&&base.r>base.g*1.19&&base.b<.7)base=mix(base,vec3(.32,.40,.43),.11*float(tint));
if(m==1.||m==7.){if(walk==1)discard;float f=fract(p.x*.6);base=mix(vec3(.08,.14,.18),vec3(.41,.58,.65),.37+.2*cos(p.x*1.96+p.y*.5)+.14*sin(p.y*2.));I=.73+visibility*.29;}
if(m==4.){base=vec3(.08,.54,.63)+.08*sin(p.x*24.+p.z*12.+sin(p.z*30.))*.8;I=.89+.2*visibility;}
if(m==5.&&n.y>.9){base=mix(base,vec3(.76,.65,.5),.44);base*=1.-.09*grid(p.xz*vec2(1.,5.));}
if(overhead==1&&plan==0){
 I=.67-.17*n.y+.072*n.x+.05*n.z;
 if(m==5.){base=vec3(.80,.855,.865);I=.89+.07*smoothstep(0.,.6,min(8.-abs(p.x),5.-abs(p.z)));}
 if(m==8.)base=vec3(.13,.24,.31);
 if(m==9.)I=.99;
}
if(m==10.)I=1.12;if(m==6.)I=1.1;
vec3 c=base*I+vec3(.013,.026,.039)*(1.-visibility);
if(walk==1){
float h=mod(p.y+.001,3.4);
vec3 sn=normalize(vec3(1.0,.7,.5));
float oc=1.-.23*exp(-5.*h)-.13*exp(-4.*max(0.,3.15-h));
if(n.y>.9&&m==5.){oc=1.-.20*exp(-3.*abs(abs(p.x)-7.84))-.18*exp(-3.*abs(abs(p.z)-4.86));}
float daylight=.7+.28*smoothstep(-4.,4.7,p.z);
float light=0.;for(int i=0;i<6;i++)for(int j=0;j<4;j++){
vec2 delta=p.xz-vec2(-6.6+float(i)*2.6,-3.52+float(j)*2.63);float dy=3.13-h;
light+=max(0.,dot(normalize(vec3(-delta.x,dy,-delta.y)),n))/(.8+dot(delta,delta)+dy*dy);}
if(n.y<-.8&&h>3.){vec2 delta=mod(p.xz-vec2(-6.6,-3.52)+vec2(1.3,1.315),vec2(2.6,2.63))-vec2(1.3,1.315);light+=.56*exp(-6.*dot(delta,delta));}
c=pow(max(vec3(0),c),vec3(.88))*(daylight+.26+.24*dot(n,sn))*oc+vec3(.29,.22,.15)*light*base;
if(m==6.)c=vec3(1.,.96,.78);
if(base.r>base.b*1.4&&m!=6.)c*=.92+.055*sin(p.x*78.+p.z*44.+3.*sin(p.z*16.+p.y*4.))+.03*noise(p.xy*330.);
if(cloud==2)c*=vec3(.82,1.02,1.07)*(.77+.33*noise(gl_FragCoord.xy));}
if(cloud==1){
float lum=dot(clr,vec3(.23,.54,.23));
vec3 scan=mix(vec3(.06,.43,.59),vec3(.53,1.,.93),smoothstep(.22,.99,lum))*(.66+.4*I);
if(clr.r>clr.b*1.25)scan=mix(scan,vec3(1.,.74,.39),.84);
if(m==1.)scan=vec3(.19,.60,.81);
if(overhead==1&&m==5.)scan*=.57;
if(overhead==1&&(m==6.||m==9.))scan=vec3(1.,.73,.34);
c=scan*(.82+.24*noise(gl_FragCoord.xy));}
if(plan>0){if(cloud>0){c=vec3(.01,.43,.51)*(.72+clr.g*.5);alpha=.89;}else{c=vec3(.99,.42,.10);alpha=abs(n.y)>.7?.32:.62;}}
if(plan==2&&cloud==1){alpha=.72;if(m==6.||m==8.){c=vec3(.045,.27,.34);alpha=.94;}}
if(plan==2&&m==6.&&cloud==0){c=vec3(.98,.35,.02);alpha=.8;}
if(plan==2&&m==8.&&cloud==0){c=vec3(.35,.28,.21);alpha=.5;}
outcol=vec4(c*alpha,alpha);
}`;
const modelProg=program(g,proj,paint),shadowProg=program(g,proj,shadowSrc);
function vao(data){let a=g.createVertexArray();g.bindVertexArray(a);let b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW);let offset=0;[3,3,3,1,1].forEach((n,i)=>{g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,44,offset);offset+=4*n});return a}
let model=vao(tris),scan=vao(pts);
const caps=[];
for(let [x,y,z,w,h,d,c,l,m,rot] of objects){
 if(l!==1&&l!==2)continue;
 const b=(l-1)*H+CUT;
 if(y>=b||y+h<=b)continue;
 for(let [i,j] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
 let dx=w*(i-.5),dz=d*(j-.5);
 caps.push(x+w/2+dx*Math.cos(rot)+dz*Math.sin(rot),b,z+d/2+dz*Math.cos(rot)-dx*Math.sin(rot),0,1,0,.22,.30,.34,l,10)
 }}
let capMesh=vao(new Float32Array(caps));
const dep=g.createTexture();g.bindTexture(g.TEXTURE_2D,dep);g.texImage2D(g.TEXTURE_2D,0,g.DEPTH_COMPONENT24,1536,1536,0,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null);
for(let key of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,key,g.NEAREST);
const fb=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,dep,0);g.drawBuffers([g.NONE]);g.readBuffer(g.NONE);g.bindFramebuffer(g.FRAMEBUFFER,null);
let pr;const un=k=>g.getUniformLocation(pr,k),int=(k,x)=>g.uniform1i(un(k),x),flt=(k,x)=>g.uniform1f(un(k),x),v3=(k,x)=>g.uniform3fv(un(k),x);
const sun=unit([-.66,1,.77]),sx=unit(cross([0,1,0],sun)),sy=cross(sun,sx);
let foreground=false,alphaCAD=.85,activeCut='Plan',highlight=false;
let lastShadow='',view='orbit',level=0,kind='Plan',sheet=1,overlay=0,share=.49,mode=1,az=.49,el=.43,magn=1,pan=[0,0],yaw=0,pitch=.02,player=[.1,1.55,4.25],splat=false,remember=null,anim=0;
let viewEl=$('view'),paper=$('paper');
function orient(eye,r,u,cen,fx,fy,x,y){v3('eye',eye);v3('rt',r);v3('up',u);v3('center',cen);g.uniform2f(un('factor'),fx,fy);g.uniform2f(un('shift'),x,y)}
function orthoScale(){let w=cv.clientWidth,h=cv.clientHeight;return Math.min(w/(w<550?26.6:24.7),h/19.2)*magn}
function planScale(){return Math.min((cv.clientWidth-52)/21.4,(cv.clientHeight-96)/15.4)*magn}
function draw(){
if(!siteOpen||xrSession)return;let walk=view==='walk',plan=view==='plan',L=plan||walk?sheet:level,pk=plan?(kind==='RCP'?2:1):0;
let above=!walk&&L>0&&(plan?kind:activeCut)==='RCP';
let key=[L,pk,walk,above].join();if(!(walk&&finishMode&&finishAssets)&&lastShadow!==key){lastShadow=key;g.useProgram(pr=shadowProg);g.enable(g.DEPTH_TEST);g.depthMask(true);g.bindFramebuffer(g.FRAMEBUFFER,fb);g.viewport(0,0,1536,1536);g.clear(g.DEPTH_BUFFER_BIT);g.bindVertexArray(model);int('walk',0);int('level',walk?0:L);int('plan',pk);int('overhead',+above);int('reflect',0);orient(sun,sx,sy,[0,0,0],1/16,1/16,0,0);g.drawArrays(g.TRIANGLES,0,tris.length/11);g.bindFramebuffer(g.FRAMEBUFFER,null)}
size(cv,g);let w=cv.clientWidth,h=cv.clientHeight;g.clearColor(0,0,0,0);g.depthMask(true);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
let angle=walk?yaw:plan?0:az,e=walk?pitch:plan?pi/2:el,r=[Math.cos(angle),0,-Math.sin(angle)],eye=[Math.sin(angle)*Math.cos(e),Math.sin(e),Math.cos(angle)*Math.cos(e)],u=cross(eye,r),scale=plan?planScale():orthoScale(),center=walk?player:plan?[0,0,0]:[L===2&&above?-1.5:0,L?(L-1)*H+(above?2.39:.8):2.8,L?(L===2&&above?-.8:0):1.42];
projectDrawing(!plan&&!walk&&L&&foreground,L,above,center,scale,w,h,r,u);
if(plan){let svg=paper.firstElementChild;svg.style.width=22*scale+'px';svg.style.height=16*scale+'px';svg.style.left=w*.5-11*scale+pan[0]+'px';svg.style.top=h*.5-8*scale+pan[1]+'px';if(!overlay)return;let labels=$('labels').firstElementChild;if(labels)labels.style.cssText=svg.style.cssText}
g.useProgram(pr=modelProg);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.disable(g.BLEND);
let f=(w<h?.87:1.21)*magn;if(walk&&finishMode&&finishAssets){drawFinish(eye,r,u,f,w,h);return}orient(eye,r,u,center,walk?f*h/w:scale*2/w,walk?f:scale*2/h,walk?0:pan[0]*2/w,walk?0:-pan[1]*2/h);
v3('sun',sun);v3('sx',sx);v3('sy',sy);int('level',L);int('plan',pk);int('overhead',+above);int('reflect',+(plan&&above));int('walk',+walk);int('tint',chosen);flt('edge',cv.width*share);int('depthTex',0);
if((walk||plan?walk||overlay>=2:share<1)){
g.bindVertexArray(model);int('cloud',0);g.drawArrays(g.TRIANGLES,0,tris.length/11);
if(!walk&&L){g.bindVertexArray(capMesh);g.drawArrays(g.TRIANGLES,0,caps.length/11)}}
if((walk?splat:plan?(overlay===1||overlay===3):share>0)){
if(plan||walk){if(!walk)g.clear(g.DEPTH_BUFFER_BIT);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA)}
g.bindVertexArray(scan);int('cloud',walk?2:1);flt('pix',walk?cv.height*f*.089:clamp(scale*.047,1.65,4)*dpr());g.drawArrays(g.POINTS,0,pts.length/11);g.disable(g.BLEND)}
$('north').style.transform='rotate('+(plan?0:Math.atan2(-r[2],-u[2]))+'rad)';
if(walk)updateBeacon()
}
let queued=false;function redraw(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;draw()})}}


function drawing(l,rcp=false,mini=false){
let [x0,z0,x1,z1]=bounds[l],ink='#233544',fine='#687681',thin='#a8b0b0',s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+(mini?'-8.42 -5.5 16.84 11':'-11 -8 22 16')+'" font-family="Arial" fill="none">';
function line(x,y,u,v,c=fine,w=.021,d=''){s+='<path d="M'+x+' '+y+'L'+u+' '+v+'" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+(d||'none')+'"/>'}
function rect(x,y,w,h,c=fine,f='none',v=.018){s+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" stroke-width="'+v+'" stroke="'+c+'" fill="'+f+'"/>'}
function circ(x,y,r,c,f='none',w=.025){s+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="'+c+'" stroke-width="'+w+'" fill="'+f+'"/>'}
function text(x,y,t,c=ink,z=.26,b=500,r=0){s+='<text x="'+x+'" y="'+y+'" text-anchor="middle" dominant-baseline="central" font-size="'+z+'" font-weight="'+b+'" fill="'+c+'" transform="rotate('+r+' '+x+' '+y+')" stroke="'+(mini?'none':'#eaece9')+'" stroke-width=".095" paint-order="stroke">'+t+'</text>'}
function dim(x,y,u,v,t){let h=y===v;line(x,y,u,v);for(let [a,b] of [[x,y],[u,v]]){line(a-.095,b+.095,a+.095,b-.095,ink,.034);line(a-(h?0:.16),b-(h?.16:0),a+(h?0:.16),b+(h?.16:0))}text((x+u)/2-(h?0:.2),(y+v)/2-(h?.23:0),t,ink,.25,500,h?0:-90)}
if(mini){rect(-8,-5,16,10,'none','#72858a');rect(x0,z0,x1-x0,z1-z0,'none','#e8ede9')}
if(!mini){
let grid=l===1?[-8,-2,3,8]:[-8,-2.35,1.12,5],letters=l===1?[-5,0,5]:[-5,.22,3.4];
grid.forEach((x,i)=>{line(x,-6.58,x,5.64,thin,.018,'.32 .08 .05 .08');circ(x,-6.98,.31,ink);text(x,-6.98,i+1,ink,.3,600);if(i)dim(grid[i-1],-5.79,x,-5.79,Math.round((x-grid[i-1])*1000).toLocaleString('en-US'))});
letters.forEach((z,i)=>{line(-9.28,z,8.47,z,thin,.018,'.32 .08 .05 .08');circ(-9.66,z,.31,ink);text(-9.66,z,'ABC'[i],ink,.29,600);if(i)dim(-8.71,letters[i-1],-8.71,z,Math.round((z-letters[i-1])*1000).toLocaleString('en-US'))});
dim(-8,5.95,x1,5.95,l==1?'16,000':'13,000');dim(8.88,-5,8.88,z1,l==1?'10,000':'8,400');
line(-8,z1,-8,6.1);line(x1,z1,x1,6.1);line(x1,-5,9,-5);line(x1,z1,9,z1);
if(l===2&&!rcp){rect(-8.2,-5.22,16.4,10.52);rect(-8.13,-5.15,16.26,10.38);text(1.5,4.46,'TERRACE',fine,.26);for(let i=0;i<9;i++)line(5.38+i*.28,1.06,5.38+i*.28,5.2,thin)}
}
if(!rcp){
for(let [x,z,w,d,c] of furniture[l])rect(x,z,w,d,mini?'#acb7b6':'#819094',mini?'#c6cfca':'#e1e5e1',.016);
for(let i=0;i<18;i++)rect(-7.42+i*.3,-4.52,.30,1.35,fine);
line(-7.3,-3.82,-2.18,-3.82);line(-2.18,-3.82,-2.48,-4.03);line(-2.18,-3.82,-2.48,-3.61);
for(let [x,z,w] of doors[l])s+='<path d="M'+x+' '+z+'v-'+w+'a'+w+' '+w+' 0 0 1 '+w+' '+w+'" stroke="'+fine+'" stroke-width=".027"/>';
if(l==1){rect(-1.06,-4.76,.77,.54);for(let i=0;i<4;i++)circ(.32+.31*(i%2),-2.2+.21*(i>>1),.082,fine);circ(-4.8,2.5,.23,fine)}
}else{
s+='<g class="overheadSymbols">';
for(let [x,z] of downlights(l)){circ(x,z,.118,ink,'none',.028);line(x-.071,z-.071,x+.071,z+.071,ink);line(x-.071,z+.071,x+.071,z-.071,ink)}
s+='</g>';for(let [x,z,w,d] of cabinets(l)){rect(x,z,w,d,ink,'#d5dcda',.026);line(x,z,x+w,z+d,fine,.018)}
s+='<g class="overheadSymbols">';if(l===1)for(let j=0;j<3;j++){let z=1.43+j*.79;rect(.403,z-.175,.374,.35,ink,'none',.028);circ(.59,z,.085,ink)}
for(let [x,z] of vents){rect(x,z,.98,.21);for(let j=1;j<5;j++)line(x,z+j*.04,x+.98,z+j*.04)}s+='</g>'
}
for(let [x,z,u,v] of (mini?walls[l]:designWalls(l)))line(x-(x===u?0:.095),z-(z===v?0:.095),u+(x===u?0:.095),v+(z===v?0:.095),ink,mini?.24:.19);
for(let [x,z,u,v] of glass[l]){for(let off of [-.073,0,.073])line(x,z+off,u,z+off,ink,.022);let n=Math.ceil((u-x)/1.36);for(let i=0;i<=n;i++)line(x+i*(u-x)/n,z-.079,x+i*(u-x)/n,z+.079,ink,.04)}
if(!mini){
rooms[l].forEach(([name,x,z],i)=>{if(l===2&&i===1)x=0;if(l===2&&i===0)z=rcp?-.43:.82;if(l===1&&i===0)z=1.92;if(rcp&&l===1&&i===1)x=1.76;if(l===1&&i===2)z=-1.03;text(x,z,name,ink,.276,600);text(x,z+.37,rcp?'CL 3,150':l+'0'+(i+1),fine,.22)});
line(-8,6.96,-6,6.96,ink,.066);for(let i=0;i<=2;i++){line(-8+i,6.86,-8+i,7.05,ink);text(-8+i,7.28,i+(i==2?' m':''),ink,.21)}
if(rcp){circ(-1.92,6.99,.118,ink);line(-2,6.91,-1.84,7.07);line(-1.84,6.91,-2,7.07);rect(.12,6.89,.32,.2,ink);line(.12,6.99,.44,6.99,ink)}
text(6.36,6.99,(rcp?'A20':'A10')+l+'   /   '+(rcp?'REFLECTED CEILING':'FLOOR PLAN'),ink,.28,600);if(rcp){text(-1.02,6.99,'DOWNLIGHT',fine,.215);text(1.22,6.99,'DIFFUSER',fine,.215)}else text(0,6.99,'DIMENSIONS IN MILLIMETERS',fine,.215);
}
return s+'</svg>'}
function printSet(){let html='<style>@page{size:A3 landscape;margin:0}body{margin:0;color:#22303b;font-family:Arial}section{width:420mm;height:297mm;box-sizing:border-box;padding:11mm 15mm;break-after:page}section:last-child{break-after:auto}header,footer{height:13mm;display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #142432}footer{border-top:1px solid #142432;border-bottom:none;font-size:14px}svg{height:244mm;display:block;margin:auto}</style>';for(let rcp of [false,true])for(let l of [1,2])html+='<section><header><b>C4 CONSULTING &nbsp; / &nbsp; SAMPLE RESIDENCE</b><b>Level '+l+' &nbsp; · &nbsp; '+(rcp?'Reflected ceiling plan':'Floor plan')+'</b></header>'+drawing(l,rcp)+'<footer><span>Concept study &nbsp; / &nbsp; Not for construction</span><span>All dimensions in mm &nbsp; · &nbsp; Use graphic scale</span><b>'+(rcp?'A20':'A10')+l+'</b></footer></section>';return html}

// Foreground linework shares the WebGL camera, with no depth test against either half of the wipe.
function projectDrawing(on,l,above,center,scale,w,h,right,up){
 const canvas=$('cad');canvas.hidden=!on;
 if(!on)return;
 let ctx=canvas.getContext('2d'),k=dpr();
 if(canvas.width!==cv.width||canvas.height!==cv.height){canvas.width=cv.width;canvas.height=cv.height}
 ctx.setTransform(k,0,0,k,0,0);ctx.clearRect(0,0,w,h);
 function xy(x,z,y=CUT){
 const a=x-center[0],b=(l-1)*H+y-center[1],c=z-center[2];
 return [w*.5+pan[0]+scale*(a*right[0]+c*right[2]),h*.5+pan[1]-scale*(a*up[0]+b*up[1]+c*up[2])]
 }
 ctx.lineJoin='round';ctx.lineCap='round';ctx.globalAlpha=alphaCAD;
 function path(points,weight=1.5,opacity=1,dash=[],color='#ff597d'){
 ctx.beginPath();for(let p of points)ctx.lineTo(...p);
 ctx.setLineDash(dash);ctx.strokeStyle='#1d1425';ctx.lineWidth=weight+1.7;ctx.globalAlpha=alphaCAD*opacity*.60;ctx.stroke();
 ctx.lineWidth=weight;ctx.strokeStyle=color;ctx.globalAlpha=alphaCAD*opacity;ctx.stroke();ctx.setLineDash([])}
 function rect(x,z,a,b,y,weight,opacity,dash,color){path([[x,z],[x+a,z],[x+a,z+b],[x,z+b],[x,z]].map(([u,v])=>xy(u,v,y)),weight,opacity,dash,color)}
 function crossAt(x,z,r,y){
 let points=Array.from({length:19},(_,i)=>xy(x+r*Math.cos(i*pi/9),z+r*Math.sin(i*pi/9),y));path(points,1.7);
 for(let j of [-1,1])path([xy(x-.68*r,z-.68*r*j,y),xy(x+.68*r,z+.68*r*j,y)],1.1)}
 // Project symbols at their scheduled heights, so even oblique views hold registration.
 if(above){
 for(let [x,z] of downlights(l))crossAt(x,z,.145,3.09);
 for(let [x,z] of vents){rect(x,z,.98,.21,3.10,1.4);path([xy(x,z+.10,3.10),xy(x+.98,z+.10,3.10)],1.15)}
 for(let [x,z,a,b] of cabinets(l))rect(x,z,a,b,l===1?1.72:CUT,1.45);
 if(l===1)for(let i=0;i<3;i++)rect(.403,1.255+i*.79,.374,.35,2.025,1.6);
 }else{
 for(let [x,z,a,b,_,top] of furniture[l])if(top<=CUT)rect(x,z,a,b,top,.95,.80,[],'#ff91a7');
 for(let i=0;i<18;i++)if(l===2||(i+1)*H/18<CUT)rect(-7.42+i*.3,-4.52,.30,1.35,l===1?(i+1)*H/18:.03,.9,.70);
 for(let [x,z,a] of doors[l]){
 let p=[xy(x,z,.025)];for(let i=0;i<=16;i++)p.push(xy(x+a*Math.sin(i*pi/32),z-a*Math.cos(i*pi/32),.025));
 path(p,1.7,.94,[5,3])}}
 for(let [x,z,u] of glass[l])path([xy(x,z),xy(u,z)],1.8,1,[6,3]);
 for(let [x,z,u,v] of designWalls(l))rect(x-.099,z-.099,u-x+.198,v-z+.198,CUT,1.9);
 if(highlight&&l===1){
 const p=xy(3,-2.95),q=xy(3+SHIFT,-2.95),mid=[(p[0]+q[0])/2,(p[1]+q[1])/2];
 if(mid[0]<-20||mid[0]>w+20||mid[1]<-20||mid[1]>h+20)return;
 const tx=clamp(mid[0]+(mid[0]>w*.74?-145:128),84,w-84),ty=clamp(mid[1]+(above?75:-78),77,h-112);
 ctx.globalAlpha=1;ctx.lineWidth=2;ctx.strokeStyle='#ffbd64';ctx.beginPath();ctx.moveTo(...mid);ctx.lineTo(tx,ty);ctx.stroke();
 for(let a of [p,q]){ctx.fillStyle='#ffbf68';ctx.beginPath();ctx.arc(...a,4,0,pi*2);ctx.fill();ctx.strokeStyle='#242831';ctx.lineWidth=1.4;ctx.stroke()}
 ctx.beginPath();ctx.roundRect(tx-76,ty-17,152,34,7);ctx.fillStyle='#15202a';ctx.fill();ctx.strokeStyle='#ffbd64';ctx.stroke();ctx.fillStyle='#ffca7a';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 14px Segoe UI, Arial';ctx.fillText('300 mm offset',tx,ty);
 }
}

// Decorative geometry belongs only to the visual presentation scene.
function finishedGeometry(){
const tiles=[],lights=[],W=2048,pi=Math.PI,TAU=pi*2;
let sd=2712;function random(){sd=sd*16807%2147483647;return sd/2147483647}
const linen='f2eadf',cream='f4efe7',espresso='44362c',brass='c99452',chalk='f5f3ed',graphite='2b2a29',moss='526c58';
function quad(a,b,c,d,col,mat=0,normals=null){
 let U=sub(b,a),V=sub(c,a),N=unit(cross(U,V)),sz=q=>Math.max(1,Math.ceil(Math.hypot(...q)*17.5));
 if(!isFinite(N[0]))return;
 let w=sz(U),h=sz(V);tiles.push({vs:[a,b,c,d],n:normals||[N,N,N,N],color:rgb(col),mat,w,h});
}
function block(x,y,z,w,h,d,c=chalk,m=0,rot=0){
 const C=Math.cos(rot),S=Math.sin(rot),P=(a,b,k)=>[x+w*.5+C*(a-.5)*w+S*(k-.5)*d,y+h*b,z+d*.5+C*(k-.5)*d-S*(a-.5)*w];
 let p=[P(0,0,0),P(1,0,0),P(1,0,1),P(0,0,1),P(0,1,0),P(1,1,0),P(1,1,1),P(0,1,1)];
 for(let [a,b,k,e] of [[0,1,3,2],[7,6,4,5],[3,2,7,6],[1,0,5,4],[2,1,6,5],[0,3,4,7]])quad(p[a],p[b],p[k],p[e],c,m)
}
function turn(x,y,z,profile,c,m=0,N=18){
 for(let j=0;j<profile.length-1;j++){let [r,h]=profile[j],[R,H]=profile[j+1],a=H-h,b=r-R;
 const v=(t,d,l)=>[x+d*Math.cos(t),y+l,z+d*Math.sin(t)],n=t=>unit([a*Math.cos(t),b,a*Math.sin(t)]);
 for(let i=0;i<N;i++){
 let t=i*TAU/N,k=(i+1)*TAU/N;
 quad(v(t,r,h),v(t,R,H),v(k,r,h),v(k,R,H),c,m,[n(t),n(t),n(k),n(k)])}}
}
function rod(x,y,z,r,h,c=graphite,m=0,N=10){turn(x,y,z,[[.0001,0],[r,0],[r,h],[.0001,h]],c,m,N)}
function pillow(x,y,z,w,h,d,c,m=4,pitch=0,spin=0,ex=.27){
 let rot=(u,v,q)=>{let j=v*Math.cos(pitch)-q*Math.sin(pitch),k=q*Math.cos(pitch)+v*Math.sin(pitch);return [u*Math.cos(spin)+k*Math.sin(spin),j,k*Math.cos(spin)-u*Math.sin(spin)]};
 let power=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);
 function p(a,b,normal){let k=normal?2-ex:ex,v=power(Math.cos(b),k),X=v*power(Math.cos(a),k),Y=power(Math.sin(b),k),Z=v*power(Math.sin(a),k);
 if(normal)return unit(rot(X/w,Y/h,Z/d));
 let point=add([x,y,z],rot(w*X*.5,h*Y*.5,d*Z*.5));
 if(Math.abs(Math.cos(b))<.0002)point.pole=add([x,y,z],rot(0,h*Y*.5,0));
 return point}
 let n=16,K=8;for(let j=0;j<K;j++)for(let i=0;i<n;i++){let a=(i+.5)*TAU/n,b=-pi/2+.0001+(pi-.0002)*j/K,A=a+TAU/n,B=b+(pi-.0002)/K;
 quad(p(a,b),p(a,B),p(A,b),p(A,B),c,m,[p(a,b,true),p(a,B,true),p(A,b,true),p(A,B,true)])}
}
function vase(x,y,z,sc,c){
 turn(x,y,z,[[.001,0],[.084,0],[.14,.064],[.16,.17],[.138,.244],[.07,.304],[.057,.36],[.043,.36],[.046,.31]].map(([r,h])=>[r*sc,h*sc]),c,0,22)
}
function leafpot(x,y,z,s,planter=true){
 if(planter)turn(x,y,z,[[.001,0],[.18*s,0],[.25*s,.44*s],[.235*s,.45*s],[.22*s,.39*s],[.001,.39*s]],'afa89a',0,24);
 y+=s*(planter?.39:0);
 for(let i=0;i<22;i++){let a=i*2.4,r=(.16+.47*random())*s,h=(1.82-r/s*1.4)*s*(.73+random()*.39),w=(.038+.08*random())*s;
 let pos=(v,o)=>{let R=.076*s+r*v*v,D=w*Math.pow(Math.max(.0002,Math.sin(Math.max(.0,v-.30)/.7*pi)),.6)*o;
 return [x+R*Math.cos(a)+D*Math.sin(a),y+h*(1.58*v-.69*v*v)+.11*s*Math.sin(v*4.5),z+R*Math.sin(a)-D*Math.cos(a)]};
 let c=['3c6141','61804b','234c35','617646','89944b'][i%5];
 for(let j=0;j<7;j++){let t=j/7,u=(j+1)/7;quad(pos(t,-1),pos(u,-1),pos(t,1),pos(u,1),c,12)}
 }
}
function light(x,y,z,str,color=[1,.81,.61]){lights.push([x,y,z,...mul(color,str),0])}
// Preserve all wall, stair, opening, slab and millwork coordinates.
for(let [x,y,z,w,h,d,c,l,m,angle] of objects){
 if(m===1)continue;
 if(!l&&h<.7&&w<.55&&y>.16)continue;
 if(l===1){
 if((x<-3&&z>=.35&&z<4.65&&y<.9)||(x>=-.62&&x<1.9&&z>=.7&&z<3.84&&y<1.3))continue;
 if(x===.578||x===.403||x===.414||y===.5&&d===.06||w===.48&&h===.55||y===.03&&d===.37||y===.69&&h===.06)continue;
 if(y===1.12&&w===.055||y===1.45&&w===.055)continue;
 }
 if(l===2&&y<4.82&&x>-6.99&&x<4.76&&(z===-2.12||z===-4.53||c==='88a4a5'||c==='ebe5d9'||w===2.14||w===.86||w===2.13))continue;
 if(m===6&&y%3.4>3||m===8&&d===.28)continue;
 let mat=0,color=c;
 if(m===5){mat=5;color='e3dfd9'}
 if(c===wood||c===oak||c==='886449'||c==='be9064'){mat=c===oak?1:2;color=c===oak?'caa37f':'916447'}
 if(m===9){mat=l===1?1:2;color=l===1?'b8906c':'9b755c'}
 if(l===1&&x>=-1.55&&x<=2.8&&z<=-1.13&&c===white&&d<1.25){mat=3;color='f2ede7'}
 if(c==='5d7779'){mat=3;color='d6cebf'}
 if(c==='203e4a'||c==='243139'){mat=8;color='171e20'}
 if(m===6){mat=7;color='fff2d4'}
 if(m===4){mat=11}
 if(!l&&['38624a','769551','537752','92a65d','497159','7c955d','527f63','9ba75a'].includes(c))mat=14;
 if(m===7)color='4a5d60';
 if(l===2&&c==='918879'){mat=10;color='b4aa9b'}
 if(['426b6a','bc815a','365266','517673','c48855','859392'].includes(c))mat=9;
 block(x,y,z,w,h,d,color,mat,angle)
}
for(let floor=1;floor<=2;floor++){
 let y0=(floor-1)*3.4;
 for(let [x,z] of downlights(floor)){
 rod(x,y0+3.127,z,.108,.024,'46403a',0,14);
 rod(x,y0+3.121,z,.078,.009,'fffaf2',7,14);
 light(x,y0+3.07,z,.45)
 }
 for(let [x,z,u,v] of walls[floor])block(x-.112,y0,z-.112,u-x+.224,.088,v-z+.224,'d7d2c9');
}
// Seating, dining and lighting
block(-6.47,.005,.18,3.78,.023,4.22,'c6bcab',10);
block(-7.38,.082,.47,.98,.22,3.92,'856143',2);
for(let i=0;i<3;i++){
 let z=1.15+i*1.27;
 pillow(-6.88,.39,z,1.1,.27,1.265,linen);
 pillow(-7.312,.695,z,.34,.78,1.25,linen,4,0,0,.33);
 pillow(-7.02,.717,z+.12,.25,.53,.59,['48605d','c47f55','bfb09a'][i],4,0,.1,.51)
}
pillow(-5.51,.35,1.05,1.72,.37,1.09,linen);
pillow(-5.5,.66,.63,1.74,.71,.35,linen);
pillow(-5.89,.77,.86,.66,.54,.23,'69786d',4,-.27,.18,.52);
turn(-4.86,.027,2.61,[[.37,0],[.40,.317],[.72,.317],[.73,.39],[.0001,.4]],'a18368',2,36);
block(-5.07,.43,2.46,.42,.039,.31,'e6e5db',0,.13);vase(-5.21,.43,2.48,.7,'d7c5a8');
leafpot(-7.17,0,-1.13,1.05);leafpot(2.53,0,-3.3,.89);
block(-.002,.719,.84,1.18,.068,2.80,'ae8969',1);
for(let z of [1.28,3.16]){block(.206,.015,z,.76,.71,.083,graphite,6);block(.163,.013,z-.027,.84,.028,.14,graphite)}
function chair(x,z,dir){
 for(let a of [-1,1])for(let b of [-1,1])rod(x+.19*a,0,z+.18*b,.023,.464,'674632',2,8);
 pillow(x,.464,z,.5,.104,.50,'bb9171',4,0,0,.25);
 let X=x+dir*.217;
 for(let j of [-1,1])rod(X,.44,z+.19*j,.021,.4,'815b3c',2,9);
 pillow(X,.793,z,.088,.262,.53,'946d52',2,0,0,.35)
}
for(let a of [-1,1])for(let j of [-1,0,1])chair(.59+.92*a,2.24+.88*j,a);
for(let i=0;i<3;i++){
 let x=.59,z=1.43+i*.79;
 rod(x,2.16,z,.009,.99,graphite);
 rod(x,3.084,z,.063,.066,graphite);
 turn(x,2.03,z,[[.23,.0],[.236,.01],[.19,.07],[.104,.12],[.029,.15],[.026,.216],[.002,.22]],'433831',6,32);
 rod(x,2.028,z,.207,.009,'ffebb6',7,28);
 light(x,1.994,z,.25,[1,.68,.38])
}
vase(.6,.79,2.20,.94,'716354');vase(.571,.79,2.46,.55,'caab83');
turn(.622,.79,1.59,[[.05,0],[.16,.078],[.165,.084],[.137,.063],[.05,.022],[.001,.022]],'e2d5bd',0,28);
// Kitchen
for(let i=0;i<3;i++){let x=-.62+i*.91;
 for(let a of [-1,1])for(let b of [-1,1])rod(x+a*.163,0,-.95+b*.14,.017,.67,graphite,6,8);
 rod(x,.664,-.95,.238,.056,'9d7250',1,22);
 block(x-.175,.25,-.81,.35,.015,.016,graphite)
}
for(let i=0;i<8;i++)light(-1.21+i*.488,1.68,-4.47,.066,[1,.74,.46]);
block(-1.027,.002,-2.445,.065,1.015,1.161,'eee6d9',3);block(2.273,0,-2.445,.065,1.015,1.16,'eee6d9',3);
for(let i=0;i<4;i++)block(.193+i*.153,1.108,-2.329,.005,.004,.467,'868686');
rod(.573,1.05,-4.66,.024,.409,brass,6);block(.552,1.447,-4.68,.042,.041,.303,brass,6);rod(.572,1.388,-4.39,.022,.088,brass,6);
block(.16,1.05,-4.62,.795,.026,.428,'343433',6);
vase(-.83,1.053,-4.52,1.17,'efe7d7');vase(-.56,1.053,-4.48,.665,'886748');
for(let x of [1.83,2.029,2.239])rod(x,1.051,-4.52,.082,.23,'c4ac8a',1,16);
turn(1.83,1.078,-1.72,[[.13,0],[.245,.123],[.247,.134],[.19,.083],[.001,.01]],'544737',2,24);
for(let j=0;j<5;j++)rod(1.74+j*.04,1.125,-1.71+.08*Math.sin(j*2.4),.05,.05,'ba9c39');
// Level two
for(let [x,z] of [[-6.36,-2.12],[2.46,-4.53]]){
 let y=3.4;
 block(x+.05,y+.04,z,2,.3,2.27,'71513c',2);
 pillow(x+1.05,y+.49,z+1.14,2.074,.347,2.285,'e9e2d4');
 pillow(x+1.05,y+.75,z+1.49,2.185,.244,1.72,'eae6dc',4,0,0,.21);
 pillow(x+1.05,y+.68,z-.08,2.18,1.36,.15,'a18b73');
 pillow(x+1.05,y+.876,z+1.795,2.21,.106,.7,'506d6d',4,0,0,.22);
 for(let j=0;j<2;j++){
 let a=x+.56+j*.98;
 pillow(a,y+.899,z+.29,.975,.499,.29,cream,4,-.28,.05,.5);
 pillow(a,y+.848,z+.585,.72,.44,.243,j?'b57454':'465a57',4,-.27,.14,.5)
 let X=x-.385+j*2.85;
 block(X-.255,y+.09,z,.51,.48,.53,'836045',2);
 rod(X,y+.57,z+.24,.096,.034,brass,6);rod(X,y+.606,z+.24,.02,.39,brass,6);
 turn(X,y+.887,z+.24,[[.202,0],[.131,.28],[.0001,.28]],'ffe6c3',7,24);light(X,y+.868,z+.24,.127,[1,.66,.36])
 }
}
leafpot(-1.68,3.4,2.64,.9);
for(let i=0;i<11;i++){let x=1.636,z=-4.72+i*.34;block(x,3.6,z,.015,2.32,.018,'ad8356',6)}
// Upper and lower window curtains
for(let [x,z,h] of [[-7.35,4.81,0],[-2.82,4.81,0],[-1.86,4.80,0],[2.74,4.8,0],[-7.36,3.18,H],[-2.96,3.18,H],[1.67,3.18,H],[4.0,3.18,H]]){
 for(let j=0;j<32;j++){let p=i=>[x+i*.018,h+.022,z+Math.sin(i*.85)*.055];let a=p(j),b=p(j+1),n=i=>unit([Math.cos(i*.85)*2.6,0,-1]);quad(a,add(a,[0,3.12,0]),b,add(b,[0,3.12,0]),'d6cabe',13,[n(j),n(j),n(j+1),n(j+1)])}}
let tx=0,ty=0,mh=0;tiles.sort((a,b)=>b.h-a.h);
for(let t of tiles){
 if(tx+t.w+2>=W){tx=0;ty+=mh;mh=0}
 t.x=tx+1;t.y=ty+1;tx+=t.w+2;mh=Math.max(mh,t.h+2)
}
return {W,Ht:ty+mh,tiles,lights}
}

// Rendered walkthrough. Resources are decoded only on first use.
let finishMode=false,finishAssets=null,finishLoading=false;
const imageSources=['light.webp','surfaces.webp','bay.webp'];
const motionGL=`
uniform float seconds,wind;
uniform vec3 contactPoint;
uniform vec3 sunDir,hAxis,vAxis;
vec3 bent(vec3 p,int m){
 if(m==13){
   float loose=1.-smoothstep(.01,3.11,mod(p.y,3.4));
   float touch=1.-smoothstep(.03,.92,length((p-contactPoint).xz));
   touch*=1.-smoothstep(1.7,2.4,abs(p.y-contactPoint.y));
   float flutter=sin(seconds*2.3+2.*p.x)+.31*sin(seconds*5.3+p.x*9.);
   p.z+=loose*(.37*touch+.068*wind*flutter);
   p.x+=loose*(.28*touch*tanh((p.x-contactPoint.x)*8.)+.044*wind*sin(seconds*1.45+p.x));
 }else if(m==12||m==14){
   float amount=m==14?.093*clamp(p.y*.34,0.,1.):.027;
   p.x+=amount*wind*(sin(seconds*1.67+p.z)+.27*sin(seconds*4.6+p.x*1.8));
   p.z+=amount*.32*wind*cos(seconds*1.3+p.x*2.);
 }
 return p;
}
vec3 sunClip(vec3 world){
 return vec3(dot(world,hAxis)/14.,dot(world,vAxis)/14.,-dot(world,sunDir)/20.);
}
`;
const sunVertex=motionGL+`layout(location=0) in vec3 position;layout(location=3) in float surface;
void main(){gl_Position=vec4(sunClip(bent(position,int(surface+.5))),1.);}`;
const finishVS=motionGL+`layout(location=0) in vec3 position;layout(location=1) in vec3 normal;layout(location=2) in vec3 color;
layout(location=3) in float surface;layout(location=4) in vec2 sampleUV;layout(location=5) in vec2 local;
out vec2 luv,uv;out vec3 p,n,c;flat out int mat;
uniform vec3 eye,rt,up,cam;
uniform vec2 factor;
uniform vec2 shift;
void main(){p=bent(position,int(surface+.5));vec3 q=p-cam;float w=-dot(eye,q);gl_Position=vec4(factor*vec2(dot(q,rt),dot(q,up)),w*1.002-.10,w);
gl_Position.xy+=w*shift;n=normal;c=color;mat=int(surface+.5);luv=sampleUV;uv=local;}`;
const finishFS=motionGL+`in vec3 p,n,c;in vec2 luv,uv;flat in int mat;
uniform float day,warm;uniform bool castSun;uniform sampler2D shade;
uniform sampler2D lighting,swatches,bay;uniform vec3 cam;uniform vec2 extent;out vec4 frag;
float saturate(float u){return clamp(u,0.,1.);}
float hash(vec2 st){return fract(52.982*fract(dot(st,vec2(.06711,.00583))));}
vec3 sw(vec2 v,vec2 cell){vec2 q=1.-abs(mod(v,2.)-1.);return texture(swatches,cell*.5+.003+.494*q).rgb;}
vec3 vista(vec3 v){return texture(bay,vec2(.5+.465*v.x,clamp(.492-.83*v.y,.002,.998))).rgb;}
vec3 curve(vec3 x){
 x=max(vec3(0),x);x=(x*(2.18*x+.082))/(x*(2.08*x+.70)+.175);
 return pow(clamp(x,vec3(0),vec3(1)),vec3(.4545));}
vec3 art(vec2 q,float seed){
 float k=p.y>3.4?floor((p.x-2.42)/.72)+5.:floor((p.z-.15)/1.24);
 vec3 a=mix(vec3(.92,.83,.68),vec3(.78,.71,.57),q.y);
 float family=mod(k,3.);
 q.x=family==2.?1.-q.x:q.x;
 if(family==1.)a=mix(vec3(.12,.25,.25),vec3(.42,.56,.54),q.y);
 if(length(q-vec2(.32+.31*fract(k*.65),.72+.044*cos(k*2.)))<.139+.065*family)a=family==1.?vec3(1.,.85,.61):vec3(.83,.36,.17);
 for(int i=0;i<5;i++){float j=float(i);
 float h=.51-j*.091+.057*cos(k)+.052*sin(q.x*4.+k+1.2*j)+.025*sin(q.x*9.+j);
 if(q.y<h)a=mix(vec3(.43,.55,.53),vec3(.08,.20,.22),.23*j);
 }
 return a*(.93+.09*hash(q*1579.));
}
void main(){
 vec3 N=normalize(n),V=normalize(cam-p);if(dot(N,V)<0.)N=-N;
 vec3 an=abs(N);vec2 q=an.y>.68?p.xz:vec2(an.x>.65?p.z:p.x,p.y);
 vec3 tex=c;float rough=.87,spec=.05;
 if(mat==1||mat==2||mat==5){
 vec2 f=vec2(q.x*.97,q.y*.39);
 if(mat==5&&N.y>.75){
 float plank=floor(q.x/.204);float u=fract(q.x/.204),v=fract(q.y*.44+fract(plank*.713));
 f=vec2(q.x*.40+plank*.281,q.y*.42+plank*.243);
 float seam=min(min(u,1.-u)*.204,min(v,1.-v)*2.27);
 tex=vec3(.89,.86,.80)*(.91+.12*fract(plank*.42+floor(q.y*.44+fract(plank*.713))*.548))*(.67+.33*smoothstep(.0002,.0025,seam+fwidth(seam)*.23));rough=.46;spec=.20;
 }else if(mat==5)tex=vec3(.963,.953,.94);
 else if(mat==2){tex=vec3(1.14,1.16,1.18);rough=.52;spec=.13;}
 else {tex=vec3(.94,.88,.81);rough=.62;spec=.125;}
 if(mat!=5||N.y>.75){vec3 wood=sw(f,vec2(mat==2?1.:0.,0.));
 tex*=mix(wood,vec3(dot(wood,vec3(.25,.65,.10))),.22);
 rough+=.08*(wood.x-.7);}
 }else if(mat==3){tex=sw(q*vec2(.37,.52),vec2(0,1))*.985;rough=.29;spec=.33;}
 else if(mat==4||mat==10||mat==13){vec3 linen=sw(q*(mat==4?2.4:1.72),vec2(1));
 tex*=.55+.53*linen.r;tex+=vec3(.06)*pow(1.-saturate(dot(N,V)),3.);
 if(mat==10){vec2 f=abs(p.xz-vec2(-4.58,2.29));float border=min(1.89-f.x,2.11-f.y);tex*=.91+.035*sin(q.y*230.)-.22*float(border>.072&&border<.093);}}
 else if(mat==6){rough=.26;spec=.78;}
 else if(mat==7){float a=.8+.23*dot(V,N);frag=vec4(vec3(1.,.939,.78)*a,1.);return;}
 else if(mat==8){rough=.18;spec=.62;tex=vec3(.09,.115,.123);}
 else if(mat==9){tex=art(uv,c.x);}
 else if(mat==11){float wave=sin(p.x*19.+seconds*2.+sin(p.z*9.-seconds*.68))+cos(p.z*24.-seconds*1.6+p.x*5.);N=normalize(N+vec3(.076*wave,0.,.077*cos(p.z*17.+seconds)));tex=vec3(.125,.62,.70)*(.94+.08*wave);spec=.92;rough=.135;}
 else if(mat==12){tex*=.82+.22*uv.x+.29*uv.y;}
 vec3 lm=texture(lighting,luv).rgb*2.276786;
 vec3 irr=lm*lm;
 if(mat==0||mat==5||mat==3){
 float y=mod(p.y,3.4);
 if(N.y<-.98&&y>3.11&&y<3.185){
 vec2 t=mod(p.xz+vec2(6.60,3.52)+vec2(1.30,1.315),vec2(2.60,2.63))-vec2(1.30,1.315);
 float z2=dot(t,t);
 float a=p.y<3.4&&p.x<-1.98&&p.z<-2.45?0.:1.;
 if(p.y>3.4&&p.x>.22&&p.x<2.4&&p.z<0.)z2=dot(t-vec2(.72,0.),t-vec2(.72,0.));
 irr+=a*vec3(.18,.131,.074)*(.7*exp(-z2*12.)+2.*exp(-z2*65.));
 }
 if(p.y>1.06&&p.y<1.725&&p.z<-4.68&&p.x>-1.42&&p.x<2.67)irr+=vec3(.87,.53,.29)*exp(-4.*(1.73-p.y));
 }
 if((mat==10||mat==5)&&p.y<.04){
 vec2 d=max(abs(p.xz-vec2(-5.50,1.05))-vec2(.782,.438),vec2(0.));
 irr*=1.-.69*exp(-dot(d,d)*23.);
 }
 if(mat==4)irr*=.83+.21*(.5+.5*N.y)+.055*dot(N,vec3(-.5,0.,.8));
 if(mat==12)irr+=.16;
 vec3 direct=vec3(0.);
 float nl=max(0.,dot(N,sunDir));
 if(day>.002&&nl>0.){
   vec3 lightCoord=sunClip(p+N*.014)*.5+.5;
   float visible=0.;
   if(castSun){
     for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){
       float depth=texture(shade,lightCoord.xy+vec2(a,b)/1536.).r;
       visible+=step(lightCoord.z-.0005,depth)/9.;
     }
   }else visible=.12;
   direct=nl*visible*day*mix(vec3(3.18,2.78,2.25),vec3(3.84,1.23,.36),warm);
 }
 vec3 night=irr*vec3(.53,.345,.208);
 if(p.z>4.95||mat==11||mat==14)night=irr*vec3(.038,.081,.168);
 float top=cam.y<3.25?3.13:6.53;
 vec2 dd=mod(p.xz+vec2(6.60,3.52)+vec2(1.30,1.315),vec2(2.60,2.63))-vec2(1.30,1.315);
 if(p.z<4.92&&p.y<top)night+=vec3(.29,.17,.074)*exp(-dot(dd,dd)*1.28)*(.25+max(N.y,0.));
 irr=mix(night,irr*mix(vec3(1.15,1.13,1.12),vec3(1.17,.79,.66),warm),day)+direct;
 if(mat==11)irr+=vec3(.016,.102,.24)*(.58+.28*sin(p.x*28.+seconds*3.+p.z));
 vec3 base=pow(max(vec3(.001),tex),vec3(2.16));vec3 rgb=irr*base;
 vec3 R=reflect(-V,N);float fres=pow(1.-saturate(dot(N,V)),4.);
 float front=cam.y<3.25?5.:3.4;
 vec3 hit=p+R*(front-p.z)/max(R.z,.0001);
 vec2 pos=vec2(hit.x,hit.y-(cam.y>3.25?3.4:0.));
 float env=0.;
 if(R.z>.01&&p.z<front){
 float s=.02+rough*rough*2.;
 float dy=smoothstep(-s,s,pos.y)*(1.-smoothstep(3.15-s,3.15+s,pos.y));
 float w=cam.y<3.25?3.4:4.5;
 float dx=smoothstep(-7.4-s,-7.4+s,pos.x)*(1.-smoothstep(w-s,w+s,pos.x));
 float frame=1.-.53*(1.-smoothstep(.0,.035+s*.21,abs(fract((hit.x+.36)*.79)-.5)));
 env=dx*dy*frame*(.10+.9*day);
 if(mat==8)rgb+=env*.116*vista(R);
 }
 vec3 lamp=vec3(0.);
 if(R.y>.06){
 vec3 a=p+R*((cam.y>3.25?6.5:3.1)-p.y)/R.y;
 vec2 delta=mod(a.xz+vec2(6.6,3.52)+vec2(1.3,1.315),vec2(2.6,2.63))-vec2(1.30,1.315);
 float m=.05+rough*rough*.92;
 lamp=vec3(1.,.82,.58)*exp(-dot(delta,delta)/(m*m))*(.08/(m+.02));
 }
 rgb+=(lamp+env*vec3(.86,.99,1.18)*(.59+.74*fres)+vec3(.042))*spec*(.26+fres*.67)*(.3+.7*lm.g);
 float vign=1.-.17*dot(gl_FragCoord.xy/extent-.5,gl_FragCoord.xy/extent-.5);
 vec3 result=curve(rgb*1.18*vign);
 result+=(hash(gl_FragCoord.xy)-.5)*.011;frag=vec4(result,1.);
}`;
const skyV=`out vec2 screen;void main(){screen=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(screen,1.,1.);}`;
const skyF=`in vec2 screen; uniform vec3 eye,rt,up;uniform vec2 factor,shift;uniform float seconds,wind,day,warm;uniform sampler2D bay;out vec4 outColor;
void main(){vec3 ray=normalize(-eye+(screen.x-shift.x)/factor.x*rt+(screen.y-shift.y)/factor.y*up);float v=clamp(.49-.9*ray.y,0.,.999);float x=.5+.49*ray.x;
 float w=smoothstep(.54,.6,v);
 float sway=wind*.005*(1.-smoothstep(.05,.31,x))*(1.-smoothstep(.24,.5,v))*sin(seconds*1.8+v*12.);
 vec3 c=texture(bay,vec2(x+sway,v+w*.006*sin(158.*v+seconds*1.44+sin(x*66.)))).rgb;
 vec3 night=c*vec3(.043,.094,.21);
 float spark=step(.91,fract(sin(dot(floor(vec2(x*890.,v*260.)),vec2(14.6,117.21)))*42865.));
 night+=vec3(.98,.77,.41)*spark*smoothstep(.47,.513,v)*(1.-smoothstep(.53,.545,v));
 vec3 sunset=mix(c,vec3(1.,.50,.19),.76*exp(-abs(v-.49)*6.));
 outColor=vec4(mix(night,mix(mix(c,vec3(1.,.992,.944),.15),sunset,warm),sqrt(day)),1.);}`;
async function prepareFinish(){
 if(finishLoading||finishAssets)return;finishLoading=true;
 $('notice').textContent='Preparing materials…';$('notice').hidden=false;
 try{
 let imgs=await Promise.all(imageSources.map(async source=>{let image=new Image();image.src=source;await image.decode();return image}));
 let {tiles,W,Ht}=finishedGeometry();
 if(W!==imgs[0].naturalWidth||Ht!==imgs[0].naturalHeight)throw Error('Lighting atlas size mismatch');
 let plinth=tiles.filter(t=>t.mat===2&&t.vs.every(([x,y,z])=>x>=-7.39&&x<=-6.391&&y>.08&&y<=.303&&z>.46&&z<4.4));
 for(let t of plinth)tiles.push({...t,vs:t.vs.map(([x,y,z])=>[-6.4+(z-.47)*.437,.035+y*.64,1.48-(x+7.38)*.92]),n:t.n.map(([x,y,z])=>[z,y,-x])});
 let data=new Float32Array(tiles.length*6*14),i=0;
 for(let t of tiles)for(let j of [0,1,2,1,3,2]){
 let u=j%2,v=j>>1;data.set([...(t.vs[j].pole||t.vs[j]),...t.n[j],...t.color,t.mat,(t.x+.5+(t.w-1)*u)/W,(t.y+.5+(t.h-1)*v)/Ht,u,v],i);i+=14}
 let vao=g.createVertexArray();g.bindVertexArray(vao);let buf=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,buf);g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW);
 let off=0;[3,3,3,1,2,2].forEach((n,j)=>{g.enableVertexAttribArray(j);g.vertexAttribPointer(j,n,g.FLOAT,false,56,off);off+=4*n});
 let textures=imgs.map((image,j)=>{let t=g.createTexture();g.activeTexture(g.TEXTURE1+j);g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,image);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,j?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);if(j)g.generateMipmap(g.TEXTURE_2D);return t});
 g.activeTexture(g.TEXTURE0);finishAssets={sunShader:program(g,sunVertex,'void main(){}'),vao,textures,n:tiles.length*6,shader:program(g,finishVS,finishFS),sky:program(g,skyV,skyF)};
 $('notice').hidden=true;$('vr').disabled=false;redraw()
 }catch(e){console.error(e);finishMode=false;$('notice').textContent='Rendered view unavailable on this device';setTimeout(()=>$('notice').hidden=true,3700);sync();draw()}
 finally{finishLoading=false}
}

let xrSession=null,clock=0,contact=[0,0,0],lastTick=0,previousPlayer=null;
function daylight(){
  const hour=Number($('time').value);
  const a=(hour-6)*pi/12;
  const dir=unit([Math.cos(a),Math.sin(a)*.77,.76]);
  const axis=unit(cross([0,1,0],dir));
  return {dir,axis,vertical:cross(dir,axis),day:clamp(Math.sin(a)*3.25+.08,0,1),warm:clamp(1.24-Math.sin(a)*1.9,0,1)};
}
function bindEnvironment(pp,lights){
  g.useProgram(pr=pp);
  v3('sunDir',lights.dir);v3('hAxis',lights.axis);v3('vAxis',lights.vertical);
  flt('day',lights.day);flt('warm',lights.warm);flt('seconds',clock);
  flt('wind',$('wind').checked?Number($('breeze').value)/100:0);
  v3('contactPoint',contact);
}
function sunPass(lights,t){
 const {vao,n,sunShader}=finishAssets;
 const dt=clamp((t-lastTick)*.001,0,.1);lastTick=t;
 if($('wind').checked)clock+=dt;
 if(!previousPlayer||Math.hypot(...sub(previousPlayer,player))>1.6||!$('wind').checked)contact=player.slice();
 else contact=add(contact,mul(sub(player,contact),1-Math.exp(-dt*9)));
 previousPlayer=player.slice();
 const animated=$('wind').checked?Math.floor(clock*6):0;
 const key='sun/'+$('time').value+'/'+animated+'/'+contact.map(n=>n.toFixed(1)).join(',');
 if(!$('shadows').checked||lights.day===0||lastShadow===key)return;
 lastShadow=key;
 bindEnvironment(sunShader,lights);
 g.enable(g.DEPTH_TEST);g.depthMask(true);g.bindFramebuffer(g.FRAMEBUFFER,fb);
 g.viewport(0,0,1536,1536);g.clear(g.DEPTH_BUFFER_BIT);
 g.bindVertexArray(vao);g.drawArrays(g.TRIANGLES,0,n);
 g.bindFramebuffer(g.FRAMEBUFFER,null)
}
function renderEye(eye,right,up,cam,factors,shift,lights,w,h){
 const {vao,shader,sky,n}=finishAssets;
 for(const pp of [sky,shader]){
   bindEnvironment(pp,lights);
   v3('eye',eye);v3('rt',right);v3('up',up);g.uniform2fv(un('factor'),factors);g.uniform2fv(un('shift'),shift);
   int('bay',3);
   if(pp===sky){g.disable(g.DEPTH_TEST);g.bindVertexArray(null);g.drawArrays(g.TRIANGLES,0,3)}
   else{
    g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.bindVertexArray(vao);
    v3('cam',cam);int('lighting',1);int('swatches',2);int('shade',0);int('castSun',+$('shadows').checked);
    g.uniform2f(un('extent'),w,h);g.drawArrays(g.TRIANGLES,0,n)
   }
 }
}
function drawFinish(eye,right,up,f,w,h){
 const lights=daylight();
 sunPass(lights,performance.now());
 g.viewport(0,0,cv.width,cv.height);
 renderEye(eye,right,up,player,[f*h/w,f],[0,0],lights,cv.width,cv.height);
 updateBeacon()
}
function updateTime(){
 const time=+$('time').value;
 $('stamp').textContent=(Math.floor(time)%12||12)+':'+String(Math.round((time%1)*60)).padStart(2,'0')+(time<12?' AM':' PM');
 if(view==='walk'&&finishMode)redraw()
}
for(let id of ['time','wind','shadows','breeze'])$(id).oninput=updateTime;
if(matchMedia('(prefers-reduced-motion:reduce)').matches)$('wind').checked=false;
updateTime();
let lastDraw=0;
function environmentLoop(t){
 if(!document.hidden&&!xrSession&&view==='walk'&&finishMode&&finishAssets&&$('wind').checked&&t-lastDraw>41){
  lastDraw=t;draw()
 }
 requestAnimationFrame(environmentLoop)
}
requestAnimationFrame(environmentLoop);
async function enterVR(){
 let session;
 try{
  session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor']});
  xrSession=session;keys.clear();
  session.addEventListener('end',()=>{xrSession=null;g.bindFramebuffer(g.FRAMEBUFFER,null);redraw()},{once:true});
  if(g.makeXRCompatible)await g.makeXRCompatible();
  const layer=new XRWebGLLayer(session,g,{alpha:false,antialias:true});
  session.updateRenderState({baseLayer:layer,depthNear:.05,depthFar:100});
  const ref=await session.requestReferenceSpace('local');
  let start,prev=0;
  const transform=([x,y,z])=>[Math.cos(yaw)*x+Math.sin(yaw)*z,y,Math.cos(yaw)*z-Math.sin(yaw)*x];
  function stereo(t,frame){
    session.requestAnimationFrame(stereo);
    const pose=frame.getViewerPose(ref);
    if(!pose)return;
    const {x,y,z}=pose.transform.position;
    if(!start)start=[x,y,z];
    const dt=clamp((t-prev)/1000,0,.05);prev=t;
    for(const source of session.inputSources){
      const axes=source.gamepad?.axes;
      if(!axes||axes.length<2)continue;
      const strafe=axes[axes.length-2],forward=axes[axes.length-1];
      if(Math.hypot(strafe,forward)<.19)continue;
      const a=pose.transform.matrix;
      const [dx,,dz]=transform([a[0]*strafe+a[8]*forward,0,a[2]*strafe+a[10]*forward]);
      if(inside(player[0]+dx*dt*1.5,player[2]+dz*dt*1.5)){
        player[0]+=dx*dt*1.5;player[2]+=dz*dt*1.5
      }
    }
    const lights=daylight();g.disable(g.BLEND);sunPass(lights,t);
    g.bindFramebuffer(g.FRAMEBUFFER,layer.framebuffer);
    g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    for(const v of pose.views){
      const vp=layer.getViewport(v),m=v.transform.matrix,P=v.projectionMatrix;
      g.viewport(vp.x,vp.y,vp.width,vp.height);
      const cam=add(player,transform(sub([m[12],m[13],m[14]],start)));
      renderEye(transform(m.slice(8,11)),transform(m.slice(0,3)),transform(m.slice(4,7)),cam,
        [P[0],P[5]],[-P[8],-P[9]],lights,layer.framebufferWidth,layer.framebufferHeight);
    }
    g.bindFramebuffer(g.FRAMEBUFFER,null)
  }
  session.requestAnimationFrame(stereo)
 }catch{
  if(session)await session.end().catch(()=>{});
  $('vr').textContent='VR unavailable';
 }
}
$('vr').onclick=enterVR;
if(navigator.xr)navigator.xr.isSessionSupported('immersive-vr').then(ok=>$('vr').hidden=!ok).catch(()=>{});

const modeButtons=['Point cloud','Compare','Model'].map((t,i)=>btn('modes',icon(['cloud','compare','cube'][i])+t,()=>{mode=i;share=[1,.5,0][i];sync();draw()}));
let ovButtons=['Drawing only','Point cloud','Model','Both'].map((t,i)=>btn('overlays',t,()=>{overlay=i;sync();draw();sel('.side').classList.remove('open')}));
let walkBtns=['3D model','Rendered','Scan splats'].map((t,i)=>btn('walkmodes',t,()=>{finishMode=i===1;splat=i===2;sync();draw();if(finishMode)prepareFinish()}));
function isoUI(){
 const iso=view==='orbit',on=iso&&level>0&&foreground,rcp=activeCut==='RCP';
 $('isoControls').hidden=!iso;
 $('isoSwitch').setAttribute('aria-pressed',String(!!on));
 $('cadsetting').hidden=!on;$('alpha').value=Math.round(alphaCAD*100);
 $('cadKind').textContent=rcp?'Ceiling plan':'Floor plan';
 $('opacityValue').value=Math.round(alphaCAD*100)+'%';
 $('cutLabel').hidden=!iso||!level;
 $('cutLabel').innerHTML='<b>Level '+level+' · '+(rcp?'RCP':'Floor plan')+'</b>'+(rcp?'Above 5′-0″ · Looking up':'Below 5′-0″ · Looking down');
 $('offset').hidden=!on||level!==1;
 $('offset').classList.toggle('on',highlight);$('offset').textContent=highlight?'Hide wall offset':'Show wall offset';
 $('offset').setAttribute('aria-pressed',String(highlight))
}
$('isoSwitch').onclick=()=>{if(!level){isoCut(sheet||1,'Plan',true)}else{foreground=!foreground;sync();draw()}};
$('alpha').oninput=e=>{alphaCAD=Number(e.target.value)/100;isoUI();redraw()};
$('offset').onclick=()=>{highlight=!highlight;if(highlight&&alphaCAD<.3)alphaCAD=.85;isoUI();draw();sel('.side').classList.remove('open')};
function labelLevel(n){return 'Level '+n}
function sync(){
let plan=view==='plan',walk=view==='walk',orb=view==='orbit',selL=orb?level:sheet;
$('environment').hidden=!walk||!finishMode;$('vr').disabled=!finishAssets;isoUI();viewEl.classList.toggle('plan',plan);viewEl.classList.toggle('walk',walk);
$('paper').style.opacity=plan?1:0;$('paper').hidden=!plan;
$('toggle').innerHTML=plan?icon('cube')+'3D view':icon('plan')+(orb&&level&&activeCut==='RCP'?'RCP view':'Plan view');$('enter').innerHTML=walk?icon('back')+'Exit walk':icon('walk')+'Walkthrough';
$('menu').innerHTML=icon('layers',15)+(plan?'Layers':'Levels');
$('all').hidden=!orb;$('all').classList.toggle('on',!selL);
all('.level').forEach(el=>{[...el.children].forEach((b,j)=>{b.classList.toggle('on',Number(el.dataset.l)===selL&&(j===0||plan&&kind===b.innerText||orb&&level&&activeCut===b.innerText));b.setAttribute('aria-pressed',b.classList.contains('on'))})});
$('overlays').hidden=!plan;sel('#overlays h3').textContent=kind==='RCP'?'RCP overlay':'Plan overlay';$('context').hidden=plan;ovButtons.forEach((b,i)=>b.classList.toggle('on',overlay===i));
$('modes').hidden=!orb;modeButtons.forEach((b,i)=>b.classList.toggle('on',mode===i));
$('compare').hidden=!orb||mode!==1;$('compare').style.left=share*100+'%';$('compare').setAttribute('aria-valuenow',Math.round(share*100));
$('leftcap').hidden=walk;$('rightcap').hidden=!orb||mode!==1;
$('leftcap').innerHTML=plan?labelLevel(sheet)+' · '+(kind==='Plan'?'Floor plan':'Reflected ceiling plan'):mode===2?'BIM model':'Point cloud';
$('leftcap').style.color=plan?'#304451':'';$('walkmodes').hidden=$('walknav').hidden=$('mapbox').hidden=!walk;
walkBtns.forEach((b,i)=>{let on=(finishMode?1:splat?2:0)===i;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))});$('viewTools').hidden=walk;sel('.compass').hidden=walk;
$('ctx').textContent=walk?'Navigation':level?labelLevel(level)+' cutaway':'3D navigation';
$('guide').textContent=walk?'Drag to look around. Use WASD or the arrows to move. Select a point on the key plan to jump there.':mode===1?'Drag the divider to compare. Orbit either side to move both views together.':'Drag to orbit, scroll to zoom or shift-drag to pan. Select a level to see inside.';
if(orb&&level){
 $('ctx').textContent=activeCut==='RCP'?'Ceiling cut':'Floor cut';
 $('guide').textContent=activeCut==='RCP'?'Look up from 5 feet above this floor to check lights, vents and upper cabinets.':'Pink lines show the design at the 5-foot cut. Compare them with the scan and model.';
 if(highlight&&foreground&&level===1)$('guide').textContent='The studio wall sits 300 mm west of the design in this sample.';if(!foreground&&activeCut==='Plan')$('guide').textContent='Turn on the drawing overlay to compare design lines with this level.';
}else if(orb)$('guide').textContent='Choose Plan to look down or RCP to look up. Drag the divider to compare the scan and model.';
$('qty').innerHTML=walk&&finishMode?'Concept finishes · Simulated light':walk&&splat?'Synthetic splat preview':(pts.length/11000000).toFixed(2)+'M points · 4 sheets';
$('address').innerHTML=icon('pin',14)+sites[chosen].title;
$('labels').innerHTML='';if(plan){paper.innerHTML=drawing(sheet,kind==='RCP');if(overlay){let clone=paper.firstElementChild.cloneNode(true);for(let el of [...clone.children])if(el.tagName!=='text'&&!el.classList.contains('overheadSymbols'))el.remove();for(let glyph of clone.querySelectorAll('.overheadSymbols > *')){glyph.setAttribute('fill','none');glyph.setAttribute('stroke','#ffefc4');glyph.setAttribute('stroke-width','.032')}$('labels').append(clone)}}
if(walk){$('maplevel').innerText=labelLevel(sheet);$('map').innerHTML=drawing(sheet,false,true)+'<span id="beacon"></span>';updateBeacon()}
}
function goAtlas(){if(window.parent!==window&&!embedded)parent.postMessage({type:'closeSample'},location.origin);else if(view!=='orbit')orbit()}
function openProject(i){
chosen=i;siteOpen=true;flown++;anim++;$('viewer').hidden=false;$('back').style.pointerEvents='auto';$('back').innerHTML=icon('back',17)+'Projects';$('project').textContent=sites[i].name;
view='orbit';level=0;sheet=1;kind='Plan';activeCut='Plan';foreground=false;highlight=false;alphaCAD=.85;overlay=0;mode=1;share=.49;splat=false;finishMode=false;remember=null;sel('.side').classList.remove('open');resetCam();sync();draw()}
$('back').onclick=goAtlas;$('back').style.pointerEvents='none';
function resetCam(){pan=[0,0];magn=1;if(view==='orbit'){el=level?(activeCut==='RCP'?-.91:.92):.40;az=level?.39:.49;pan=[0,-10];if(level)magn=level===2&&activeCut==='RCP'?1.17:1.06}}
function keepOrbit(){if(view==='orbit'&&!remember)remember={az,el,magn,pan:[...pan],level,share,mode,activeCut,foreground,highlight}}
function restore(){if(remember){({az,el,magn,pan,level,share,mode,activeCut,foreground,highlight}=remember);remember=null}}
function ease(fn,done){let id=++anim,t0=performance.now(),dur=matchMedia('(prefers-reduced-motion:reduce)').matches?0:490;function frame(t){if(id!==anim)return;let a=dur?clamp((t-t0)/dur,0,1):1;fn(a*a*(3-2*a));draw();if(a<1)requestAnimationFrame(frame);else done()}requestAnimationFrame(frame)}
function showPlan(l,k){
anim++;sheet=l;kind=k;keepOrbit();let start=view;
function finish(){view='plan';pan=[0,0];magn=1;sync();draw();if(start!=='plan')paper.animate([{opacity:0},{opacity:1}],{duration:300})}
if(view!=='orbit'){finish();return}
let a=az-2*pi*Math.round(az/(2*pi)),e=el,m=magn,b=pan,fit=planScale()/orthoScale();
level=l;activeCut=k;foreground=false;viewEl.classList.remove('walk');ease(t=>{az=(1-t)*a;el=e+((k==='RCP'?-pi/2:pi/2)-e)*t;pan=b.map(x=>x*(1-t));magn=m+(fit-m)*t},finish)}
function orbit(){let start=view;anim++;restore();view='orbit';
if(start==='plan'&&(kind!==activeCut||level&&level!==sheet)){
 level=sheet;activeCut=kind;foreground=true;highlight=false;resetCam()
}
sync();let a=az,e=el,b=pan,m=magn;if(start==='plan'){let fit=planScale()/orthoScale();ease(t=>{let pole=activeCut==='RCP'?-pi/2:pi/2;el=pole+(e-pole)*t;az=a*t;pan=b.map(x=>x*t);magn=fit+(m-fit)*t},()=>draw())}else draw()}
function walk(l){anim++;keepOrbit();sheet=l;view='walk';magn=1;pan=[0,0];pitch=.05;yaw=l===1?.51:.36;player=l===1?[2.61,1.58,4.58]:[4.39,H+1.6,-.34];sync();draw()}
function isoCut(l,k,on){anim++;remember=null;level=l;sheet=l||1;activeCut=l?k:'Plan';kind=activeCut;foreground=!!(l&&on);highlight=false;if(!alphaCAD)alphaCAD=.85;resetCam();sync();draw()}
function chooseLevel(l){if(view==='orbit'){isoCut(l,activeCut,foreground)}else if(view==='walk')walk(l);else showPlan(l,kind)}
$('all').onclick=()=>{chooseLevel(0);sel('.side').classList.remove('open')};
all('.level').forEach(elm=>{let l=Number(elm.dataset.l);for(let [j,name] of [labelLevel(l),'Plan','RCP'].entries()){let b=document.createElement('button');b.innerText=name;b.title=j?labelLevel(l)+(j==1?' floor plan':' reflected ceiling plan'):labelLevel(l)+' only';b.onclick=()=>{if(j&&view==='orbit')isoCut(l,name,true);else if(j)showPlan(l,name);else chooseLevel(l);sel('.side').classList.remove('open')};elm.append(b)}});
$('toggle').onclick=()=>{if(view==='plan')orbit();else showPlan(view==='orbit'?(level||sheet):sheet,view==='orbit'&&level?activeCut:'Plan')};
$('enter').onclick=()=>{if(view==='walk')orbit();else walk(view==='orbit'?(level||sheet):sheet)};
$('menu').onclick=()=>sel('.side').classList.toggle('open');
viewEl.addEventListener('pointerdown',()=>sel('.side').classList.remove('open'));
function changeShare(n){share=clamp(n,.015,.985);$('compare').style.left=share*100+'%';$('compare').setAttribute('aria-valuenow',Math.round(share*100));redraw()}
let slider=$('compare');slider.onpointerdown=e=>{slider.setPointerCapture(e.pointerId);e.stopPropagation()};slider.onpointermove=e=>{if(slider.hasPointerCapture(e.pointerId))changeShare((e.clientX-viewEl.getBoundingClientRect().left)/viewEl.clientWidth)};slider.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){changeShare(share+(e.key==='ArrowRight'?.045:-.045));e.preventDefault()}};
function zoom(f,e){let prev=magn;magn=clamp(magn*f,view==='walk'?.74:.4,view==='walk'?1.7:9);if(e){let rect=viewEl.getBoundingClientRect();pan=pan.map((v,i)=>{let x=i?e.clientY-rect.top-rect.height/2:e.clientX-rect.left-rect.width/2;return x-(x-v)*magn/prev})}redraw()}
gestures(viewEl,(x,y,e)=>{if(view==='walk'){yaw+=x*.005;pitch=clamp(pitch-y*.004,-1.36,1.36)}
else if(e.shiftKey||e.buttons===2||view==='plan'){pan[0]+=x;pan[1]+=y}
else{az-=x*.008;el=clamp(el+y*.007,level&&activeCut==='Plan'?.08:-pi/2,level&&activeCut==='RCP'?-.08:pi/2)}redraw()},zoom);
tools('viewTools',zoom,()=>{resetCam();redraw()});
function updateBeacon(){let b=$('beacon');if(b){b.style.left=((player[0]+8.42)/16.84*100)+'%';b.style.top=((player[2]+5.5)/11*100)+'%';b.style.transform='translate(-50%,-50%) rotate('+(-yaw)+'rad)'}}
function inside(x,z){let [a,b,c,d]=bounds[sheet];if(x<a+.18||x>c-.18||z<b+.18||z>d-.18)return false;
return !walls[sheet].some(([a,b,c,d])=>x>a-.21&&x<c+.21&&z>b-.21&&z<d+.21)&&!(x<-2&&x>-7.5&&z<-2.5&&z>-4.68)}
function teleport(x,z){let [a,b,c,d]=bounds[sheet];x=clamp(x,a+.3,c-.3);z=clamp(z,b+.3,d-.3);for(let i=0;i<100;i++){let u=x+.22*Math.sqrt(i)*Math.cos(2.4*i),v=z+.22*Math.sqrt(i)*Math.sin(2.4*i);if(inside(u,v)){player=[u,H*(sheet-1)+1.6,v];redraw();break}}}
$('map').onclick=e=>{let b=$('map').getBoundingClientRect();teleport((e.clientX-b.left)/b.width*16.84-8.42,(e.clientY-b.top)/b.height*11-5.5)};
const keys=new Set();let moving=false;
function step(dt){let f=+keys.has('w')-keys.has('s'),r=+keys.has('d')-keys.has('a'),x=player[0]+(r*Math.cos(yaw)-f*Math.sin(yaw))*dt,z=player[2]-(f*Math.cos(yaw)+r*Math.sin(yaw))*dt;
if(inside(x,player[2]))player[0]=x;if(inside(player[0],z))player[2]=z;redraw()}
function startMove(k){keys.add(k);if(moving)return;moving=true;let last=performance.now()-38;function run(t){if(!keys.size||view!=='walk'||!siteOpen){moving=false;keys.clear();return}step(Math.min(.16,(t-last)*.003));last=t;requestAnimationFrame(run)}run(performance.now())}
const movement={ArrowUp:'w',ArrowDown:'s',ArrowRight:'d',ArrowLeft:'a'};
window.addEventListener('keydown',e=>{if(!siteOpen||$('info').open||e.target.tagName==='INPUT'||xrSession)return;if(e.key=='Escape'){if(sel('.side').classList.contains('open'))sel('.side').classList.remove('open');else view==='orbit'?goAtlas():orbit();return}let k=movement[e.key]||e.key.toLowerCase();if(view==='walk'&&['a','s','d','w'].includes(k)){e.preventDefault();startMove(k)}});
window.addEventListener('keyup',e=>keys.delete(movement[e.key]||e.key.toLowerCase()));window.onblur=()=>keys.clear();
for(let d of ['Up','Left','Down','Right']){let k=movement['Arrow'+d],b=btn('walknav',icon(d.toLowerCase()),()=>{},'ic','Move '+d);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);startMove(k)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys.delete(k)}
window.addEventListener('resize',()=>redraw());


const params=new URLSearchParams(location.search),embedded=params.has('embed');
openProject(0);
$('back').hidden=embedded||window===parent;
$('glasses').onclick=()=>{if($('viewer').requestFullscreen)$('viewer').requestFullscreen().catch(()=>$('full').click());else $('full').click()};
$('hideFull').onclick=()=>document.exitFullscreen();
document.addEventListener('fullscreenchange',redraw);
let landing=params.get('mode');
if(landing==='walk'||landing==='render'){
  walk(1);walkBtns[landing==='walk'?2:1].click()
}else if(landing==='plan'||landing==='rcp')showPlan(1,landing==='plan'?'Plan':'RCP');
$('offline').hidden=location.protocol==='file:'||location.protocol==='blob:';
$('offline').onclick=async()=>{
 const button=$('offline');button.disabled=true;button.textContent='Preparing…';
 try{
  const content=(await fetch('sample.html').then(r=>r.text())).replace(/<script src="brand\.js"><\/script>/,'');
  const source=await fetch('sample.js').then(r=>r.text());
  let html=content.replace(/<script src="sample\.js">\s*<\/script>/,()=>'<script>'+source+'<'+'/script>');
  for(const file of ['light.webp','surfaces.webp','bay.webp','C4-Plans.pdf','logo-white.png']){
    const data=await fetch(file);if(!data.ok)throw Error(file);
    const blob=await data.blob();
    const url=await new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(blob)});
    html=file.endsWith('.pdf')?html.replace('href="C4-Plans.pdf"','href="'+url+'"'):html.replace(file,url);
  }
  if(!html.includes('data:image/webp')||!html.includes('href="data:application/pdf'))throw Error('Missing assets');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));link.download='C4-Biscayne-House.html';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);button.textContent='Offline beta ↓';
 }catch{button.textContent='Retry download'}finally{button.disabled=false}
};
