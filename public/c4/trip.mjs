const {project,aim}=window.c4Map;
const el=id=>document.getElementById(id);
const paths={
  drive:'M3 16v-4l2-5h14l2 5v4H3zm2 0v2h2v-2m10 0v2h2v-2M4 12h16M6 14h1m10 0h1',
  flight:'M3 10l7 1L17 3h3l-4 8h4l2 1-2 1h-4l4 8h-3l-7-8-7 1-2 2H0l1-4-1-4h1z',
  train:'M5 16V6q0-3 3-3h8q3 0 3 3v10H5zm0-6h14m-7-7v7M8 13h1m6 0h1M8 16l-4 5m12-5 4 5M6 19h12'
};
let animation,started,elapsed=0,paused=false,trip=null,stages=[],days;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function place(elem,[x,y]){elem.style.left=x+'px';elem.style.top=y+'px'}
function line(leg){
  const a=project(leg.from.slice(1)),b=project(leg.to.slice(1));
  const h=Math.min(el('sphere').clientHeight*.31,Math.hypot(a[0]-b[0],a[1]-b[1])*(leg.kind==='flight'?.48:.22));
  const p=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*t*(1-t)*h];
  return {length:Math.hypot(a[0]-b[0],a[1]-b[1]),p,d:'M'+a.slice(0,2).join(' ')+' Q'+(a[0]+b[0])/2+' '+((a[1]+b[1])/2-2*h)+' '+b.slice(0,2).join(' '),visible:a[2]>0&&b[2]>0}
}
function travelFrame(t){
  if(!trip)return;
  let now=paused?elapsed:t-started;
  const segment=stages.find(s=>now<s.end)||stages.at(-1);
  const end=now>=stages.at(-1).end;
  let k=Math.min(1,Math.max(0,1-(segment.end-now)/segment.ms));
  const lines=trip.legs.map(line),active=lines[segment.index],main=lines[lines.length>1?1:0];
  const path=lines.filter(l=>l.visible).map(l=>l.d).join(' ');
  el('future').setAttribute('d',path);el('flown').setAttribute('d',path);
  const length=el('flown').getTotalLength();
  const signed=segment.back?1-k:k;
  const before=lines.slice(0,segment.index).reduce((s,l)=>s+l.length,0);
  const progress=segment.stay?1:(before+signed*active.length)/Math.max(.01,lines.reduce((s,l)=>s+l.length,0));
  el('flown').style.strokeDasharray=(length*progress)+' '+(length+1);
  const [cx,cy]=main.p(.5);
  el('count').hidden=!main.visible;
  place(el('count'),[cx,cy-30]);
  const vehicle=el('vehicle');
  vehicle.hidden=!active.visible||segment.stay;
  place(vehicle,active.p(signed));
  const leg=trip.legs[segment.index]; 
  if(vehicle.dataset.icon!==leg.kind){
    vehicle.dataset.icon=leg.kind;
    vehicle.innerHTML='<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="'+paths[leg.kind]+'"/></svg>';
  }
  const a=active.p(signed),b=active.p(signed+(segment.back?-.01:.01));
  const heading=Math.atan2(b[1]-a[1],b[0]-a[0]);
  vehicle.firstChild.style.transform=leg.kind==='flight'?'rotate('+heading+'rad)':(b[0]<a[0]?'scaleX(-1)':'');
  el('dusk').style.opacity=segment.stay&&days>1?String(.83*Math.sin(Math.PI*k)**2):'0';
  const sunset=el('sunrise');
  sunset.hidden=!segment.stay||days<=1;
  sunset.style.top=(9+80*Math.sin(Math.PI*k)**2)+'%';
  sunset.style.opacity=String(Math.max(0,1-1.23*Math.sin(Math.PI*k)**4));
  el('progress').style.width=(100*k)+'%';
  const day=segment.stay?1+Math.min(days-1,Math.floor(k*days)):segment.back?days:1;
  el('stage').textContent='Day '+day+' of '+days+' · '+(end?'Round trip':segment.stay?'On site':leg.kind);
  el('leg').textContent=end?'Back at '+trip.office:segment.stay?(days===1?'Site capture':k<.38?'Site capture':k<.63?'Overnight stay':'Morning departure')
    :segment.back?leg.to[0]+' → '+leg.from[0]:leg.from[0]+' → '+leg.to[0];
  el('pause').hidden=end;
  if(end){paused=true;elapsed=now}
}
function loop(t){travelFrame(t);if(!paused)animation=requestAnimationFrame(loop)}
function play(){
  cancelAnimationFrame(animation);started=performance.now()-elapsed;
  el('pause').textContent=paused?'Play':'Pause';
  travelFrame(performance.now());
  if(!paused)animation=requestAnimationFrame(loop)
}
export function route(q){
  cancelAnimationFrame(animation);
  trip=q?.trip;days=q?.calendarDays;
  for(const id of ['arcs','itinerary','vehicle','count'])el(id).style.display=trip?'':'none';
  el('itinerary').hidden=!trip;el('dusk').style.opacity=0;
  el('sunrise').hidden=true;
  if(!trip)return;
  stages=[];let end=0;
  function step(index,back=false,stay=false){
    const ms=stay?(days>1?3600:1500):trip.legs[index].kind==='drive'?(trip.legs.length===1?3000:1700):3600;
    stages.push({index,back,stay,end:end+=ms,ms});
  }
  trip.legs.forEach((_,i)=>step(i));step(trip.legs.length-1,false,true);
  for(let i=trip.legs.length-1;i>=0;i--)step(i,true);
  el('count').textContent=days;
  elapsed=0;paused=reduced.matches;
  play()
}
export function fit(q,xy){
  if(!q?.trip)return xy?aim(...xy,3.6):aim();
  const [x,y]=q.trip.legs[0].from.slice(1);
  const span=Math.max(.025,Math.abs(x-xy[0])*Math.cos(y*Math.PI/180),Math.abs(y-xy[1])*1.3);
  aim((xy[0]+x)/2,(xy[1]+y)/2,Math.min(1400,Math.max(1.05,57/span)));
}
el('again').onclick=()=>{elapsed=0;paused=false;play()};
el('pause').onclick=()=>{if(!paused)elapsed=performance.now()-started;paused=!paused;play()};
window.addEventListener('mapchange',()=>travelFrame(performance.now()));
