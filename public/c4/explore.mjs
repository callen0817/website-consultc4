import {quote,examples,services} from './pricing.mjs';
import {offices} from './pricing.mjs';
import {route,fit} from './trip.mjs';
import {documentPreview,breakdown} from './proposal.mjs';
const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)];
const {project,aim,zoomBy,drawEarth}=window.c4Map;
const params=new URLSearchParams(location.search);
const sample={name:'Biscayne House',address:'Miami Beach, FL · Sample',xy:[-80.13,25.797],status:'sample'};
const publicWork=[
 ['Fisher Island','Miami, FL',[-80.14,25.76],'fisher-island-luxury-residential-scan-to-bim'],
 ['Woodward Camp','Campus capture · Pennsylvania',[-77.36,40.9],'woodward-camp-campus-reality-capture'],
 ['Shattuck Hospital','Boston, MA',[-71.1,42.3],'shattuck-hospital-mep-scan-to-bim'],
 ['Bel Air Bay Club','Los Angeles, CA',[-118.55,34.04],null]
].map(([name,address,xy,slug])=>({name,address,xy,status:'archived',href:slug?'/projects/'+slug:'/work'}));
const blue=offices.map(o=>({...o,status:'blue',address:'Office · City center'}));
let personal=[],pending=null,inFlight=null,estimate=false,where=null,bill=null,scope=null,markers=[],sequence=0,ref='',terms='',signed=false;
const post=body=>parent.postMessage({channel:'c4-explorer',...body},location.origin);
function demo(mode='compare'){
  $('player').firstElementChild.src='sample.html?mode='+mode;
  $('player').showModal();
}
$('player').onclose=()=>{$('player').firstElementChild.src='about:blank'};
$('demo').onclick=()=>demo();
all('[data-view]').forEach(b=>b.onclick=()=>demo(b.dataset.view));
function preview(p){
  if(!p.xy)return;
  const [x,y]=project(p.xy),t=$('tip'); 
  t.textContent=p.name+'\n'+p.address;
  t.hidden=false;
  t.style.left=Math.max(7,Math.min(x-t.offsetWidth/2,$('sphere').clientWidth-t.offsetWidth-8))+'px';
  t.style.top=(y<90?y+20:y-t.offsetHeight-16)+'px'
}
function openSite(p){
  if(p===sample)return demo();
  if(p.href)return window.top.location.assign(p.href);
  if(p.viewer&&/^https:\/\//.test(p.viewer))return window.open(p.viewer,'_blank','noopener,noreferrer');
  if(p.xy){aim(...p.xy,2.8);setTimeout(()=>preview(p),670)}
}
function item(row,parent){
  const b=document.createElement('button');
  b.className='item';
  b.style.setProperty('--pin','var(--'+row.status+')');
  b.innerHTML='<i></i><span><strong></strong><em></em></span><span class="arrow">↗</span>';
  b.querySelector('strong').textContent=row.name;
  b.querySelector('em').textContent=row.address+(row.href?'':' · '+row.status);
  b.onpointerenter=b.onfocus=()=>preview(row);
  b.onpointerleave=b.onblur=()=>$('tip').hidden=true;
  b.onclick=()=>openSite(row);
  $(parent).appendChild(b);
}
publicWork.forEach(p=>item(p,'cases'));
function pins(){
  $('tip').hidden=true;
  $('pins').replaceChildren();
  const list=estimate? (where?[...blue,{xy:where.xy,status:'pending',name:'Project site',address:where.address}]:blue)
    :[...blue,...publicWork,sample,...personal,...(pending&&!personal.some(p=>p.name===pending.name)?[pending]:[])];
  markers=list.filter(p=>p.xy).map(p=>{
    const pin=document.createElement('button');
    pin.className='pin'+(p.status==='blue'?' office':'');
    pin.style.setProperty('--pin','var(--'+p.status+')');
    pin.setAttribute('aria-label',p.name+' · '+p.address);
    pin.onpointerenter=pin.onfocus=()=>preview(p);
    pin.onpointerleave=pin.onblur=()=>$('tip').hidden=true;
    pin.onclick=()=>openSite(p);
    $('pins').appendChild(pin);
    const tag=document.createElement('span');
    tag.className='cityName';
    tag.textContent=p.status==='blue'?p.name:(where?.city||where?.address.split(',')[0]||'Site');
    tag.hidden=true;$('pins').appendChild(tag);
    return {pin,p,tag}
  });
  const labels={blue:'Office',sample:'Sample',pending:'Pending',won:'Won',lost:'Lost',archived:'Historical'};
  $('legend').innerHTML=Object.entries(labels).filter(([s])=>s==='blue'||list.some(p=>p.status===s))
    .map(([s,name])=>'<span><i style="--pin:var(--'+s+')"></i>'+name+'</span>').join('');
  redrawMap()
}
function redrawMap(){
  drawEarth();
  const used=[];
  for(const {pin,p,tag} of markers){
    let [x,y,z]=project(p.xy);
    pin.hidden=z<=.02;
    tag.hidden=pin.hidden||!estimate||!bill||!(p.status==='pending'||p.name===bill.trip?.office);
    if(!tag.hidden){
      tag.style.left=Math.max(64,Math.min($('sphere').clientWidth-64,x))+'px';
      tag.style.top=(y>($('sphere').clientHeight*.79)?y-64:y)+'px';
      if(x<0||y<0||x>$('sphere').clientWidth||y>$('sphere').clientHeight)tag.hidden=true;
      if(bill.trip?.distance<.2&&p.status==='blue')tag.hidden=true;
    }
    if(pin.hidden)continue;
    // Fan out coincident portfolio pins. The travel endpoints stay registered.
    if(!estimate)while(used.some(([a,b])=>Math.hypot(x-a,y-b)<19)){x+=17;y-=10}
    used.push([x,y]);pin.style.left=x+'px';pin.style.top=y+'px'
  }
}
window.addEventListener('mapchange',()=>{$('tip').hidden=true;redrawMap()});
$('zin').onclick=()=>zoomBy(1.45);$('zout').onclick=()=>zoomBy(1/1.45);
$('reset').onclick=()=>estimate?fit(bill,where?.xy):aim();
function tab(active){
  estimate=active;
  $('sites').hidden=active;$('estimate').hidden=!active;
  $('priceTab').classList.toggle('selected',active);
  $('sitesTab').classList.toggle('selected',!active);
  $('panel').scrollTop=0;
  pins();
  if(active&&bill&&where){route(bill);fit(bill,where.xy)}
  else if(active)calculate(true);
  else{route(null);aim()}
}
$('sitesTab').onclick=()=>tab(false);$('priceTab').onclick=()=>tab(true);
$('login').onclick=()=>post({type:signed?'logout':'signin'});
const campaign=params.get('service')||'';
const single=({'3d-laser-scanning':'lidar','drone-photogrammetry':'drone','reality-capture':'lidar'})[campaign]||campaign;
const defaults=Object.hasOwn(services,single)?[single]:['lidar','model'];
for(const [key,name] of Object.entries(services)){
  const label=document.createElement('label');
  label.innerHTML='<input type="checkbox" value="'+key+'">'+name;
  label.firstElementChild.checked=defaults.includes(key);
  $('services').appendChild(label)
}
let routeKey;
function calculate(force=false){
  scope=all('#services input:checked').map(i=>i.value);
  $('daysLabel').hidden=!scope.some(x=>x!=='model');
  $('sfLabel').hidden=!scope.includes('model');
  ref='';terms='';
  $('contact').querySelectorAll('input').forEach(i=>i.readOnly=false);
  $('send').disabled=false;
  $('result').textContent='Print a draft anytime. Submit to save the request for C4 review.';
  $('summary').replaceChildren();
  $('proposal').disabled=true;
  $('proposal').firstChild.textContent="Review proposal ";
  if(!where)routeKey="";
  $('timing').textContent='';
  const input=selection();
  try{
    bill=quote(input,where);
    const {trip,weeks,fieldDays,calendarDays}=bill;
    $('timing').textContent=[
      trip?trip.office+' · '+trip.distance.toFixed(1)+' mi one way · '+trip.mode+' · '+fieldDays+(fieldDays===1?' billed day':' billed days')+(trip.overnight?' including 1 overnight day':''):'Remote · No site visit',
      weeks?weeks+(weeks===1?' modeling week':' modeling weeks'):''
    ].filter(Boolean).join(' / ');
    $('summary').innerHTML=breakdown(bill);
    $('proposal').disabled=false;
    $('hint').textContent=trip?(trip.review?'Airport and transfers need review. ':'')+
      'Illustrative round trip from the nearest office. '+(trip.routed?'Routed':'Estimated')+' drive time sets the 2-hour cutoff. C4 confirms dates and connections.':'Modeling starts once C4 receives usable files.';
    const key=[trip?.office,trip?.mode,calendarDays].join('|');
    if(estimate&&(force||key!==routeKey)){route(bill);fit(bill,where.xy);routeKey=key}
  }catch(e){bill=null;routeKey='';route(null);redrawMap();$('hint').textContent=e.message;if(!where&&force)aim()}
}
function selection(){return {scope,sf:Number($('sf').value),days:Number($('days').value)}}
$('scope').oninput=()=>calculate();
$('scope').onsubmit=e=>e.preventDefault();
function invalidate(){
  sequence++;where=null;pins();calculate();$('find').disabled=false;
  $('match').textContent='Locate to confirm the site. US street lookup uses the Census Geocoder.'
}
$('address').oninput=invalidate;
async function locate(){
  const id=++sequence;
  const address=$('address').value.trim();
  $('find').disabled=true;$('match').textContent='Finding the site…';
  try{
    const example=Object.keys(examples).find(x=>x.toLowerCase()===address.toLowerCase());
    const data=example?{address:example,xy:examples[example],example:true}:
      await (await fetch('/functions/v1/project-location',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({address})})).json();
    if(id!==sequence)return;
    if(!data.xy)throw Error(data.error||'Check the address and try again.');
    where=data;
    $('match').textContent=where.example?'City example · Use your address to refine travel.':'Matched · '+where.address;
    pins();calculate(true)
  }catch(e){if(id===sequence){invalidate();$('match').textContent=e instanceof SyntaxError?'Lookup unavailable. Try a sample city.':e.message}}
  finally{if(id===sequence)$('find').disabled=false}
}
$('search').onsubmit=e=>{e.preventDefault();locate()};
all('.examples button').forEach(b=>b.onclick=()=>{$('address').value=b.textContent;invalidate();locate()});
function previewProposal(){documentPreview(bill,selection(),where,ref,terms)}
$('proposal').onclick=()=>{previewProposal();$('review').showModal();$('review').scrollTop=0};
$('dismiss').onclick=()=>$('review').close();
$('print').onclick=()=>window.print();
$('contact').oninput=()=>previewProposal();
let submitting=false;
$('contact').onsubmit=e=>{
  e.preventDefault();
  if(submitting||ref)return;
  if(parent===window){$('result').textContent='Open this page through C4 Projects to submit.';return}
  submitting=true;
  inFlight=where;
  $('send').disabled=true;$('dismiss').disabled=true;
  $('result').textContent='Saving your request…';
  const request={...selection(),address:$('address').value.trim(),name:$('client').value.trim(),
    email:$('email').value.trim(),notes:$('notes').value.trim(),expectedCents:bill.total};
  post({type:'request',request,honeypot:$('website').value});
};
$('review').oncancel=e=>{if(submitting)e.preventDefault()};
function access(rows,error){
  const hadSession=signed;
  personal=rows.filter(r=>!r.expires||Date.parse(r.expires)>Date.now()).map(r=>({
    name:r.reference,address:r.address||'Assigned project',status:r.status,viewer:r.viewer,
    xy:Array.isArray(r.xy)&&r.xy.length===2&&r.xy.every(Number.isFinite)?r.xy:null
  }));
  if(pending&&personal.some(p=>p.name===pending.name))pending=null;
  $('personal').hidden=!hadSession&&!pending; 
  $('private').replaceChildren();
  personal.forEach(p=>item(p,'private'));
  if(pending&&!personal.some(p=>p.name===pending.name))item(pending,'private');
  if(!$('private').childElementCount)$('private').textContent=error?'Project access is temporarily unavailable.':'No assignments yet.';
  pins()
}
window.addEventListener('message',e=>{
  if(e.origin!==location.origin)return;
  if(e.source===$('player').firstElementChild.contentWindow&&e.data?.type==='closeSample')return $('player').close();
  if(e.source!==parent||e.data?.channel!=='c4-host')return;
  const msg=e.data;
  if(msg.type==='clear'){signed=false;access([],false);pending=null;location.reload();return}
  if(msg.type==='access'){
    if(signed&&!msg.signed){
      submitting=false;$('dismiss').disabled=false;
      pending=null;
      $('review').close();$('contact').reset();$('address').value='';$('paper').replaceChildren();invalidate()
    }
    signed=msg.signed;$('login').textContent=signed?'Sign out':'Client login';
    access(msg.rows,msg.error)
  }
  if(msg.type==='result'&&submitting){
    submitting=false;$('dismiss').disabled=false;
    if(!msg.reference){$('result').textContent=msg.error;$('send').disabled=false;return}
    if(!where||where!==inFlight)return;
    ref=msg.reference;terms=msg.terms||'';
    $('proposal').firstChild.textContent="View submitted draft ";
    pending={name:ref,address:where.address,xy:where.xy,status:'pending'};
    $('result').textContent='Request '+ref+' saved. '+(msg.assigned?'It is in My projects.':'C4 can link this request to a confirmed account.');
    $('contact').querySelectorAll('input').forEach(i=>i.readOnly=true);
    previewProposal();access(personal.map(p=>({...p,reference:p.name})),false)
  }
});
tab(params.get('tab')==='price');
if(estimate){$('address').value='Miami';locate()}
 
post({type:'ready'});
