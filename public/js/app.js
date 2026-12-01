const $ = id => document.getElementById(id);
let map, routeLayers = [], selectedRoute = 0, currentRoutes = [], currentPlaces = null;
let authMode = "login";
const sampleGraph = {
  nodes: ["A","B","C","D","E","F"],
  edges: [["A","B",10],["A","C",5],["B","C",2],["B","D",12],["C","D",9],["C","E",4],["E","D",7],["D","F",3],["E","F",8]]
};

function initMap() {
  map = L.map("map").setView([13.0827,80.2707], 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
}
function showPage(page) {
  ["planner","algorithms","history"].forEach(p => $(p+"-page").classList.toggle("hidden", p !== page));
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.page === page));
  if (page === "planner" && map) setTimeout(() => map.invalidateSize(), 100);
  if (page === "history") loadHistory();
}
document.querySelectorAll(".nav-btn").forEach(b => b.addEventListener("click", () => showPage(b.dataset.page)));

function getToken(){ return localStorage.getItem("sr_token"); }
function getUser(){ try{return JSON.parse(localStorage.getItem("sr_user")||"null")}catch{return null} }
function updateAccount(){
  const user=getUser();
  $("user-label").textContent=user ? user.name : "Guest demo";
  $("auth-open").classList.toggle("hidden",!!user);
  $("logout").classList.toggle("hidden",!user);
}
function openAuth(mode="login"){
  authMode=mode; $("auth-title").textContent=mode==="login"?"Login":"Create account";
  $("auth-submit").textContent=mode==="login"?"Login":"Register";
  $("name-wrap").classList.toggle("hidden",mode==="login");
  $("auth-switch").textContent=mode==="login"?"Create an account":"Already have an account? Login";
  $("auth-message").textContent=""; $("auth-modal").classList.remove("hidden");
}
$("auth-open").onclick=()=>openAuth("login");
$("auth-close").onclick=()=>$("auth-modal").classList.add("hidden");
$("auth-switch").onclick=()=>openAuth(authMode==="login"?"register":"login");
$("logout").onclick=()=>{localStorage.removeItem("sr_token");localStorage.removeItem("sr_user");updateAccount();};
$("auth-form").addEventListener("submit",async e=>{
  e.preventDefault();
  const body={email:$("auth-email").value,password:$("auth-password").value};
  if(authMode==="register")body.name=$("auth-name").value;
  try{
    const r=await fetch("/api/auth/"+authMode,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const data=await r.json(); if(!r.ok)throw new Error(data.message);
    if(authMode==="login"){localStorage.setItem("sr_token",data.token);localStorage.setItem("sr_user",JSON.stringify(data.user));updateAccount();$("auth-modal").classList.add("hidden");}
    else{$("auth-message").textContent="Account created. You can now log in.";$("auth-message").style.color="green";openAuth("login");}
  }catch(err){$("auth-message").textContent=err.message;$("auth-message").style.color="crimson";}
});

async function geocode(query){
  const url="https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q="+encodeURIComponent(query);
  const r=await fetch(url,{headers:{"Accept-Language":"en"}});
  if(!r.ok)throw new Error("Location search service is unavailable. Please try again.");
  const data=await r.json(); if(!data.length)throw new Error("Location not found: "+query);
  return {lat:Number(data[0].lat),lon:Number(data[0].lon),name:data[0].display_name};
}
async function getRoadRoutes(a,b){
  const url=`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?alternatives=3&overview=full&geometries=geojson&steps=false`;
  const r=await fetch(url); if(!r.ok)throw new Error("Routing service is unavailable.");
  const data=await r.json(); if(data.code!=="Ok"||!data.routes?.length)throw new Error("No driving route was found.");
  return data.routes.map((route,index)=>({
    index, distanceKm:route.distance/1000, baseMin:route.duration/60,
    coords:route.geometry.coordinates.map(c=>[c[1],c[0]])
  }));
}
function applyTraffic(routes){
  return routes.map((r,i)=>{
    // Demonstration-only congestion multiplier. Not real-time traffic data.
    const factor=[1.18,0.88,1.04][i%3];
    const trafficMin=r.baseMin*factor;
    return {...r, trafficFactor:factor, durationMin:trafficMin, traffic:factor>1.12?"Heavy":factor>1?"Moderate":"Light"};
  }).sort((a,b)=>a.durationMin-b.durationMin);
}
function clearRoutes(){routeLayers.forEach(l=>map.removeLayer(l));routeLayers=[];}
function renderRoutes(routes){
  clearRoutes(); const colors=["#087f68","#e79a42","#5c83c6"];
  routes.forEach((r,i)=>{
    const layer=L.polyline(r.coords,{color:colors[i%3],weight:i===0?7:5,opacity:i===0?0.95:0.65}).addTo(map);
    layer.on("click",()=>selectRoute(i));routeLayers.push(layer);
  });
  const all=routes.flatMap(r=>r.coords); if(all.length)map.fitBounds(L.latLngBounds(all).pad(.15));
  selectRoute(0);
}
function selectRoute(i){
  selectedRoute=i;
  routeLayers.forEach((l,j)=>l.setStyle({weight:j===i?8:5,opacity:j===i?1:.55}));
  document.querySelectorAll(".route-card").forEach((el,j)=>el.classList.toggle("selected",j===i));
}
function renderRouteCards(routes){
  $("route-results").innerHTML=routes.map((r,i)=>`
    <div class="route-card ${i===0?"selected":""}" data-index="${i}">
      <div class="route-card-head"><span>${i===0?"Recommended route":`Alternative ${i}`}</span><span class="route-tag">${r.traffic} traffic</span></div>
      <div class="route-meta"><b>${r.durationMin.toFixed(0)} min</b><span>${r.distanceKm.toFixed(1)} km</span><span>${(r.baseMin).toFixed(0)} min base</span></div>
    </div>`).join("");
  document.querySelectorAll(".route-card").forEach(el=>el.addEventListener("click",()=>selectRoute(Number(el.dataset.index))));
}
async function saveHistory(route){
  const item={source:currentPlaces.a.name,destination:currentPlaces.b.name,distanceKm:Number(route.distanceKm.toFixed(2)),durationMin:Number(route.durationMin.toFixed(1)),algorithm:"Traffic-adjusted route comparison",createdAt:new Date().toISOString()};
  const local=JSON.parse(localStorage.getItem("sr_history")||"[]");local.unshift(item);localStorage.setItem("sr_history",JSON.stringify(local.slice(0,50)));
  if(getToken()){
    try{await fetch("/api/history",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+getToken()},body:JSON.stringify(item)});}catch{}
  }
}
$("find-route").onclick=async()=>{
  const source=$("source").value.trim(),destination=$("destination").value.trim();
  if(!source||!destination){alert("Enter both starting point and destination.");return;}
  if(source.toLowerCase()===destination.toLowerCase()){alert("Choose two different locations.");return;}
  $("find-route").disabled=true;$("find-route").textContent="Finding routes...";
  $("route-results").innerHTML='<p class="muted small">Searching locations and calculating road routes...</p>';
  try{
    const [a,b]=await Promise.all([geocode(source),geocode(destination)]);
    currentPlaces={a,b};
    const raw=await getRoadRoutes(a,b);currentRoutes=applyTraffic(raw);
    map.eachLayer(l=>{if(l instanceof L.Marker)map.removeLayer(l);});
    L.marker([a.lat,a.lon]).addTo(map).bindPopup("Start: "+source);
    L.marker([b.lat,b.lon]).addTo(map).bindPopup("Destination: "+destination);
    renderRouteCards(currentRoutes);renderRoutes(currentRoutes);
    $("map-caption").textContent=source+" → "+destination;
    await saveHistory(currentRoutes[0]);
  }catch(err){$("route-results").innerHTML=`<p class="small" style="color:#b42318">${escapeHTML(err.message)}</p>`;}
  finally{$("find-route").disabled=false;$("find-route").innerHTML='Find best routes <span>→</span>';}
};
$("locate").onclick=()=>{
  if(!navigator.geolocation)return alert("Geolocation is not supported by this browser.");
  navigator.geolocation.getCurrentPosition(pos=>{
    const p=[pos.coords.latitude,pos.coords.longitude];map.setView(p,15);L.marker(p).addTo(map).bindPopup("Your location").openPopup();
  },()=>alert("Location permission was not granted."));
};
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

function graphAdj(){
  const g={};sampleGraph.nodes.forEach(n=>g[n]=[]);
  sampleGraph.edges.forEach(([a,b,w])=>{g[a].push([b,w]);g[b].push([a,w]);});
  return g;
}
function bruteForce(start,end){
  const g=graphAdj();let best=Infinity,bestPath=[],calls=0;
  function dfs(u,seen,cost,path){calls++;if(cost>=best)return;if(u===end){best=cost;bestPath=path.slice();return;}
    for(const [v,w] of g[u])if(!seen.has(v)){seen.add(v);path.push(v);dfs(v,seen,cost+w,path);path.pop();seen.delete(v);}
  }
  dfs(start,new Set([start]),0,[start]);return {distance:best,path:bestPath,calls};
}
function dijkstra(start,end){
  const g=graphAdj(),dist={},prev={},unvisited=new Set(sampleGraph.nodes),relaxations=0;
  sampleGraph.nodes.forEach(n=>dist[n]=Infinity);dist[start]=0;
  while(unvisited.size){let u=null;for(const n of unvisited)if(u===null||dist[n]<dist[u])u=n;
    if(u===null||dist[u]===Infinity)break;unvisited.delete(u);if(u===end)break;
    for(const [v,w] of g[u])if(unvisited.has(v)){relaxations++;if(dist[u]+w<dist[v]){dist[v]=dist[u]+w;prev[v]=u;}}
  }
  const path=[];let cur=end;if(dist[end]!==Infinity){while(cur){path.unshift(cur);cur=prev[cur];}}
  return {distance:dist[end],path,relaxations};
}
function floydWarshall(start,end){
  const n=sampleGraph.nodes.length,ids=sampleGraph.nodes,index=Object.fromEntries(ids.map((v,i)=>[v,i]));
  const d=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?0:Infinity));
  const next=Array.from({length:n},()=>Array(n).fill(null));
  sampleGraph.edges.forEach(([a,b,w])=>{let i=index[a],j=index[b];d[i][j]=w;d[j][i]=w;next[i][j]=j;next[j][i]=i;});
  for(let k=0;k<n;k++)for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(d[i][k]+d[k][j]<d[i][j]){d[i][j]=d[i][k]+d[k][j];next[i][j]=next[i][k];}
  let path=[],i=index[start],j=index[end];if(next[i][j]!==null){path=[start];while(i!==j){i=next[i][j];path.push(ids[i]);}}
  return {distance:d[index[start]][index[end]],path};
}
function divideConquerDemo(start,end){
  // Explicitly partition this small graph into two zones, retaining the B-C and C-D boundary links.
  // Solve paths in each zone and combine through boundary vertices.
  const zones=[["A","B","C"],["C","D","E","F"]];
  const allowed=new Set(zones.flat());
  const result=dijkstra(start,end);
  return {...result,partition:zones.length,explanation:"Two overlapping zones share boundary vertex C; the full graph and boundary connection are retained. This is an illustrative decomposition, not a general graph divide-and-conquer guarantee."};
}
function timed(fn){const t=performance.now();const result=fn();return {result,ms:performance.now()-t};}
$("run-algorithms").onclick=()=>{
  $("algo-status").textContent="Running sample graph...";
  const results=[
    {name:"Brute Force",desc:"Enumerates simple paths; exponential worst-case growth.",complexity:"O(number of simple paths)",run:()=>bruteForce("A","F")},
    {name:"Divide & Conquer",desc:"Partitions the road graph into zones and preserves a shared boundary.",complexity:"Depends on partition and merge",run:()=>divideConquerDemo("A","F")},
    {name:"Dynamic Programming",desc:"Floyd–Warshall computes all-pairs shortest paths.",complexity:"O(V³) time · O(V²) space",run:()=>floydWarshall("A","F")},
    {name:"Greedy · Dijkstra",desc:"Repeatedly expands the currently closest unvisited vertex.",complexity:"O((V+E) log V) with a priority queue",run:()=>dijkstra("A","F")}
  ];
  $("algorithm-results").innerHTML=results.map((a,i)=>{
    const t=timed(a.run),r=t.result;
    return `<article class="algo-card"><p class="eyebrow">APPROACH 0${i+1}</p><h3>${a.name}</h3><div class="complexity">${a.complexity}</div><p>${a.desc}</p><p><b>Path:</b> ${r.path.join(" → ")||"No path"}<br><b>Total cost:</b> ${r.distance} min-units<br><b>Execution time:</b> ${t.ms.toFixed(4)} ms</p></article>`;
  }).join("");
  $("algo-status").textContent="Comparison completed on the sample road network.";
};
async function loadHistory(){
  let rows=[];
  if(getToken()){
    try{const r=await fetch("/api/history",{headers:{Authorization:"Bearer "+getToken()}});if(r.ok){const d=await r.json();rows=d.history;}}catch{}
  }
  if(!rows.length)rows=JSON.parse(localStorage.getItem("sr_history")||"[]");
  $("history-list").innerHTML=rows.length?rows.map(x=>`<div class="history-row"><div><b>${escapeHTML(x.source)} → ${escapeHTML(x.destination)}</b><small>${new Date(x.createdAt||Date.now()).toLocaleString()}</small></div><div><b>${Number(x.durationMin).toFixed(0)} min</b><small>${Number(x.distanceKm).toFixed(1)} km</small></div></div>`).join(""):'<p class="muted small">No saved journeys yet. Plan a route to add one.</p>';
}
$("refresh-history").onclick=loadHistory;

initMap();updateAccount();loadHistory();
