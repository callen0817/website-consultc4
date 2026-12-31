import {services,usd} from './pricing.mjs';
const get=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function list(lines){return '<ul>'+lines.filter(Boolean).map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>'}
function money(label,cents,cls=''){return '<div class="cost '+cls+'"><span>'+label+'</span><b>'+usd(cents)+'</b></div>'}
export function breakdown(q){
  return q.lines.map(l=>money(esc(l.label),l.cents)).join('')+
    money('Administration · 15%',q.admin)+money('Total · USD',q.total,'total')+money('Deposit due · 15%',q.deposit,'deposit')
}
export function documentPreview(q,req,place,ref,terms){
  const {scope,days,sf}=req;
  const tour=scope.includes('lidar')||scope.includes('matterport');
  const address=place.address+(place.example?' · City estimate':'');
  const desc=[
    'Site · '+address,
    q.trip&&days+' capture day(s) for '+scope.filter(k=>k!=='model').map(k=>services[k]).join(' and ')+'.',
    scope.includes('lidar')&&'Registered interior laser scan and point cloud in E57 and RCS format.',
    scope.includes('matterport')&&'Matterport virtual tour of the agreed areas.',
    tour&&'One year of hosting for the selected NavVis or Matterport tour. Offline walkthrough available in beta for supported files.',
    scope.includes('drone')&&'Aerial capture of agreed exterior areas, subject to weather and flight approval.',
    q.weeks&&'Existing conditions BIM model · '+sf.toLocaleString('en-US')+' sf. Allow '+q.weeks+' week(s) at 2,000 sf per week after usable source data arrives.',
    q.weeks&&'Revit model of agreed walls, floors, ceilings, doors, windows and stairs. CAD available on request.',
    get('notes').value.trim()
  ];
  const assumptions=[
    q.trip?'One visit from '+q.trip.office+' with one crew. Travel is included as itemized below.':'Client supplies usable registered scan data or reference drawings. All work is remote.',
    q.trip&&'Client prepares the site, provides access and lighting, and arranges equipment for hard-to-reach areas.',
    q.trip&&'Estimated schedule · '+q.calendarDays+' calendar day(s) including '+(q.trip.overnight?'one additional travel day.':'return travel.'),
    'C4 confirms scope, project area, access and schedule before award.'
  ];
  const head='<div class="dochead"><img src="logo-white.png" alt="C4"><div><b>C4 CONSULTING</b><br>Creative Coordinated Construction Consulting LLC<br>consultc4.com &nbsp; · &nbsp; Draft for review</div></div>';
  get('paper').innerHTML=head+'<small>Proposal / Project details and scope of services</small><br>'+
    '<div class="flex"><div><small>Prepared for</small>'+esc(get('client').value||'Prospective client')+'</div><div><small>Proposal date</small>'+new Date().toLocaleDateString('en-US')+'</div><div><small>Proposal number</small>'+esc(ref||'Draft')+'</div></div>'+
    '<h2>Project name</h2>'+esc(address)+'<h2>Scope of services</h2>'+list(desc)+'<h2>Assumptions &amp; coordination</h2>'+list(assumptions)+
    '<h2>Exclusions</h2>'+list(['Concealed areas or elements outside the agreed scope.','Moving fixtures, removing finishes or opening ceilings.','Survey control and coordinate alignment unless agreed in writing.'])+
    '<div class="newpage">'+head+'</div><h2>Proposal / Pricing</h2><table><thead><tr><th>Description</th><th>Rate</th><th>Qty</th><th>Line total</th></tr></thead><tbody>'+
    q.lines.map(l=>'<tr><td>'+esc(l.label)+'</td><td>'+esc(l.rate)+'</td><td>'+l.qty.toLocaleString('en-US')+'</td><td>'+usd(l.cents)+'</td></tr>').join('')+
    '</tbody></table>'+money('Subtotal',q.subtotal)+money('Administration · 15%',q.admin)+money('Proposal total (USD)',q.total,'total')+
    money('Retainer due upfront · 15%',q.deposit)+money('Balance after deposit',q.balance)+
    '<h2>Notes</h2>'+list(['A 15% retainer is required before beginning work and is credited toward the total.',
    'No payment is collected here.',
    'Balance due within 30 days of deliverable submission. This draft is subject to C4 review and confirmation.'])+
    '<h2>Acceptance</h2><p>Authorized signature _______________________ &nbsp; Date ______________</p>'+
    (terms?'<h2 class="newpage">General terms and conditions for services</h2><pre>'+esc(terms)+'</pre>':'<p>Approved terms will accompany the final proposal.</p>');
}
