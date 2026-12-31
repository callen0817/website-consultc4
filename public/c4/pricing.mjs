// The browser and the Worker share one schedule. All monetary math is in cents.
// Dispatch origins are city-level markers, never staff home addresses.
export const offices = [
  {name:"Washington, DC", xy:[-77.0365,38.8977], hub:["DCA",-77.04,38.85], rail:["Union Station",-77.006,38.898]},
  {name:"Houston", xy:[-95.3698,29.7604], hub:["IAH",-95.34,29.99]},
  {name:"Orlando", xy:[-81.3792,28.5383], hub:["MCO",-81.31,28.43], rail:["Orlando Station",-81.308,28.418]},
  {name:"Miami", xy:[-80.1918,25.7617], hub:["MIA",-80.287,25.796], rail:["MiamiCentral",-80.195,25.781]},
  {name:"Los Angeles", xy:[-118.2437,34.0522], hub:["LAX",-118.408,33.942], rail:["Union Station",-118.236,34.056]},
  {name:"New York City", xy:[-73.9857,40.7484], hub:["LGA",-73.874,40.777], rail:["Penn Station",-73.994,40.75]}
];
export const examples = {
  "Miami": [-80.130,25.797],
  "San Francisco": [-122.405,37.792],
  "Chicago": [-87.623,41.881],
  "Philadelphia": [-75.164,39.951],
  "Washington, DC": [-77.036,38.898],
  "Orlando": [-81.379,28.538],
  "Los Angeles": [-118.251,34.042],
  "New York": [-74.01,40.711]
};
export const services = {
  lidar:"Laser scan", matterport:"Matterport", drone:"Drone capture", model:"BIM modeling"
};
// Curated example gateways. A job beyond this coverage stays subject to routing review.
const airports = [
  ["SFO",-122.375,37.619],["ORD",-87.907,41.974],["SEA",-122.309,47.45],
  ["BOS",-71.005,42.365],["DFW",-97.04,32.90],["DEN",-104.67,39.86],
  ["ATL",-84.43,33.64],["IAH",-95.34,29.99],["LAS",-115.15,36.08],
  ["PHX",-112.01,33.44],["MCO",-81.31,28.43],["CLT",-80.94,35.21],
  ["AUS",-97.67,30.19],["DCA",-77.04,38.85],["MSP",-93.22,44.88],
  ["TPA",-82.53,27.98],["SLC",-111.98,40.79],["SAN",-117.19,32.73],
  ["PDX",-122.60,45.59],["BNA",-86.68,36.13],["DTW",-83.35,42.21],
  ["PHL",-75.24,39.87],["MSY",-90.26,29.99],["PIT",-80.23,40.49],
  ["RDU",-78.79,35.88],["STL",-90.37,38.75],["MCI",-94.71,39.30]
];
const corridors = {
  "New York City":[["Washington Union",-77.006,38.898],["30th Street",-75.182,39.956],["Baltimore Penn",-76.615,39.307],["Boston South",-71.055,42.352],["Providence",-71.414,41.83]],
  "Washington, DC":[["30th Street",-75.182,39.956],["Richmond Main",-77.429,37.534]],
  "Orlando":[["West Palm Beach",-80.054,26.713],["Boca Raton",-80.085,26.354]],
  "Miami":[["Orlando Station",-81.308,28.418],["West Palm Beach",-80.054,26.713]],
  "Los Angeles":[["Santa Fe Depot",-117.17,32.716],["Santa Barbara",-119.692,34.413]]
};
export function miles([u,v],[x,y]){
  const d=Math.PI/180;
  const a=Math.sin((y-v)*d/2)**2+Math.cos(y*d)*Math.cos(v*d)*Math.sin((x-u)*d/2)**2;
  return 7917.6*Math.asin(Math.min(1,Math.sqrt(a)));
}
export function nearest(xy){
  return offices.reduce((a,b)=>miles(a.xy,xy)<=miles(b.xy,xy)?a:b);
}
export function travel(xy, minutes){
  const office=nearest(xy);
  const distance=miles(office.xy,xy);
  const driveMin=Number.isFinite(minutes)?minutes:distance*1.18/52*60+Math.min(distance,8);
  const station=corridors[office.name]?.find(h=>miles(h.slice(1),xy)<32);
  const mode=driveMin<120?"drive":station?"train":"flight";
  const closest=airports.reduce((a,b)=>miles(a.slice(1),xy)<miles(b.slice(1),xy)?a:b);
  const dest=mode==="train"?station:miles(xy,closest.slice(1))<=95?closest:null;
  const start=mode==="train"?office.rail:office.hub;
  // Heuristic until operations confirms access and timetables.
  const overnight=mode==="flight"&&(distance>550||!dest||miles(dest.slice(1),xy)>50)
    ||mode==="train"&&distance>200;
  const stops=[[office.name,...office.xy]];
  if(mode!=="drive"){
    stops.push(start);
    if(dest)stops.push(dest);
  }
  stops.push(["Site",...xy]);
  const legs=stops.slice(1).map((to,i)=>({from:stops[i],to,kind:i===1?mode:"drive"}));
  return {office:office.name,distance,driveMin,routed:Number.isFinite(minutes),mode,
    overnight,review:mode==="flight"&&!dest,legs};
}
export const travelCharge=miles=>miles<=50?0:miles<=100?50000:100000;
export const usd=n=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n/100);
export function quote(input, location){
  const {scope,sf,days}=input;
  if(!Array.isArray(scope)||!scope.length||!scope.every(x=>typeof x==="string"&&Object.hasOwn(services,x))||
    new Set(scope).size!==scope.length)throw Error("Select at least one service.");
  const field=scope.some(x=>x!=="model"),bim=scope.includes("model");
  if(bim&&(!Number.isSafeInteger(sf)||sf<1||sf>1e7))throw Error("Enter a whole number from 1 to 10,000,000 square feet.");
  if(field&&(!Number.isInteger(days*2)||typeof days!=="number"||days<.5||days>90))throw Error("Use half-day increments from 0.5 to 90 days.");
  if(!location||!Array.isArray(location.xy)||location.xy.length!==2||!location.xy.every(Number.isFinite)||
     Math.abs(location.xy[0])>180||Math.abs(location.xy[1])>90)throw Error("Locate the site first.");
  const trip=field?travel(location.xy,location.minutes):null;
  const lines=[];
  function line(label,cents,rate,qty){lines.push({label,cents,rate,qty})}
  const extra=trip?.overnight?1:0;
  if(field)line(scope.filter(k=>k!=="model").map(k=>services[k]).join(" + "),days*200000,"$2,000/day",days);
  if(extra)line("Overnight travel day",200000,"$2,000/day",1);
  if(bim)line("Existing conditions model",sf*75,"$0.75/sf",sf);
  const fee=travelCharge(trip?.distance||0);
  if(fee)line(fee===50000?"Travel · over 50 to 100 miles":"Travel · over 100 miles",fee,usd(fee),1);
  if(scope.includes("matterport")||scope.includes("lidar"))line("Tour hosting · 1 year",0,"Included",1);
  const subtotal=lines.reduce((a,l)=>a+l.cents,0);
  const percent=c=>Math.floor((c*15+50)/100);
  const admin=percent(subtotal),total=subtotal+admin,deposit=percent(total);
  return {trip,lines,subtotal,admin,total,deposit,balance:total-deposit,fieldDays:field?days+extra:0,
    calendarDays:field?Math.ceil(days)+extra:0, weeks:bim?Math.ceil(sf/2000):0};
}
