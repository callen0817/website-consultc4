import { examples, nearest, miles, quote, services, usd } from "../../../public/c4/pricing.mjs";

export async function locate(input, routingURL) {
  if(typeof input!=="string"||input.length>230||!input.trim())throw Error("Enter a US street address or coordinates.");
  const address=input.trim();
  const example=Object.keys(examples).find(a=>a.toLowerCase()===address.toLowerCase());
  let place;
  if(example)place={address:example,xy:examples[example],city:example,example:true};
  else if(/^-?\d{1,3}(?:\.\d+)?\s*,\s*-?\d{1,3}(?:\.\d+)?$/.test(address)){
    const xy=address.split(",").map(Number).reverse();
    if(Math.abs(xy[0])>180||Math.abs(xy[1])>90)throw Error("Use latitude, longitude in decimal degrees.");
    place={address,xy};
  }else{
    const url=new URL("https://geocoding.geo.census.gov/geocoder/locations/onelineaddress");
    url.search=new URLSearchParams({address,benchmark:"Public_AR_Current",format:"json"}).toString();
    let matches;
    try{
      const response=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(7000)});
      if(!response.ok)throw Error();
      matches=(await response.json()).result.addressMatches;
    }catch{throw Error("Address lookup unavailable. Enter latitude, longitude or try a sample city.")}
    if(matches.length!==1)throw Error("No unique match. Include the street, city, state and ZIP or enter latitude, longitude.");
    const {coordinates:{x,y},matchedAddress,addressComponents}=matches[0];
    if(![x,y].every(Number.isFinite))throw Error("Invalid coordinates.");
    place={xy:[x,y],address:matchedAddress,city:addressComponents?.city,state:addressComponents?.state};
  }
  const origin=nearest(place.xy).xy;
  if(routingURL&&miles(origin,place.xy)<210){
    try{
      const route=new URL("/route/v1/driving/"+origin.join(",")+";"+place.xy.join(",")+"?overview=false",routingURL);
      if(route.protocol!=="https:")throw Error();
      const data=await fetch(route,{redirect:"error",signal:AbortSignal.timeout(4000)});
      const seconds=(await data.json()).routes[0].duration;
      if(Number.isFinite(seconds)&&seconds>=0)place.minutes=seconds/60;
    }catch{ /* The client flags estimated road time for review. */ }
  }
  return place;
}

export async function prepareQuote(request, routingURL) {
  const {address,scope,sf,days,expectedCents}=request;
  const place=await locate(address,routingURL);
  const q=quote({scope,sf,days},place);
  if(expectedCents!==q.total)throw Error("The travel estimate changed. Locate your site again to confirm the price.");
  const method=scope.map(k=>services[k]).join(" + ");
  const production=q.lines.filter(l=>l.rate==="$2,000/day"||l.rate==="$0.75/sf").reduce((a,l)=>a+l.cents,0);
  const amount=q.total/100;
  const calculated={
    client_name:request.name, email:request.email, address:place.address,city:place.city||null,state:place.state||null,
    deliverables:scope.map(k=>services[k]), recommended_method:method,
    size_value:q.weeks?sf:null,size_unit:q.weeks?"sqft":null,
    estimate_low:amount, estimate_high:amount,pricing_calculated:amount,
    estimate_breakdown:[...q.lines.map(l=>({label:l.label,amount:l.cents/100,basis:l.rate+" × "+l.qty})),
      {label:"Administration",amount:q.admin/100,basis:"15%"}],
    pricing_geo_minimum:(q.subtotal-production)/100,pricing_processing:q.admin/100,pricing_production:production/100,
    pricing_mode:"PROJECT_STUDIO",pricing_formula:method+" · "+q.fieldDays+" field days · "+q.weeks+" modeling weeks · "+usd(q.deposit)+" deposit",
    pricing_review_flags:["Verify scope and duration",...(q.trip?["Confirm travel and access"]:[])],
    location_review_required:!!q.trip,lead_source:"C4 project explorer",
    notes:request.notes||null, answers:{site:{xy:place.xy,cityExample:!!place.example},scope,fieldDays:q.fieldDays,
      travel:q.trip?.mode||"remote",office:q.trip?.office||null,estimatedWeeks:q.weeks,depositCents:q.deposit}
  };
  return {calculated,context:{mode:q.weeks?(q.trip?"SCAN_TO_BIM_SF":"EXISTING_SCAN_TO_BIM_SF"):"HOURLY_CAPTURE",
    techPresent:q.trip?.mode==="drive",market:q.trip?.office,sf:q.weeks?sf:null}};
}
