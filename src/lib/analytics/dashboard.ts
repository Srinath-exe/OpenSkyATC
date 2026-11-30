/* The /stats page: one self-contained HTML page (no React), fed by /api/stats. Everything a visitor sent is escaped. */
export const DASHBOARD_HTML = String.raw`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>OpenATC stats</title>
<link rel="icon" href="/icon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
:root{--bg:#0b0b0c;--panel:#131315;--panel2:#18181b;--line:rgba(255,255,255,.07);--line2:rgba(255,255,255,.12);--text:#f3efe6;--text2:rgba(243,239,230,.62);--text3:rgba(243,239,230,.4);--accent:#f5933f;--accent-soft:rgba(245,147,63,.16);--live:#4ade80;--bad:#f87171;--mono:'JetBrains Mono',ui-monospace,monospace}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--text);font:14px/1.45 'DM Sans',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
a{color:inherit}
.wrap{max-width:1320px;margin:0 auto;padding:20px 16px 64px}
header{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:18px}
.brand{display:flex;align-items:center;gap:10px;font-weight:600;font-size:17px;letter-spacing:-.01em}.brand img{width:22px;height:22px}
.brand span{color:var(--text3);font-weight:400}
.seg{display:flex;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:3px;margin-left:auto}
.seg button{background:none;border:0;color:var(--text2);font:inherit;font-size:13px;padding:6px 12px;border-radius:7px;cursor:pointer}
.seg button[aria-pressed=true]{background:var(--panel2);color:var(--text);box-shadow:inset 0 0 0 1px var(--line2)}
.live{display:inline-flex;align-items:center;gap:8px;font-size:13px;color:var(--text2);background:var(--panel);border:1px solid var(--line);border-radius:999px;padding:6px 12px}
.dot{width:8px;height:8px;border-radius:50%;background:var(--live);box-shadow:0 0 0 0 rgba(74,222,128,.6);animation:pulse 2s infinite}
@keyframes pulse{70%{box-shadow:0 0 0 8px rgba(74,222,128,0)}100%{box-shadow:0 0 0 0 rgba(74,222,128,0)}}
.updated{font-size:12px;color:var(--text3);font-family:var(--mono)}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px}
.kpi{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:14px 16px}
.kpi .l{font-size:12px;color:var(--text2)}.kpi .v{font-size:28px;font-weight:600;letter-spacing:-.02em;margin-top:2px;font-variant-numeric:tabular-nums}.kpi .s{font-size:12px;color:var(--text3)}
.grid{display:grid;gap:12px;grid-template-columns:repeat(12,1fr)}
.card{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px;min-width:0}
.c12{grid-column:span 12}.c8{grid-column:span 8}.c6{grid-column:span 6}.c4{grid-column:span 4}.c3{grid-column:span 3}
@media(max-width:1000px){.c8,.c6,.c4,.c3{grid-column:span 12}}
h2{font-size:13px;font-weight:600;margin:0 0 12px;display:flex;align-items:center;gap:8px}h2 small{font-weight:400;color:var(--text3)}
.chart{position:relative;height:200px}.chart svg{width:100%;height:100%;display:block;overflow:visible}
.tip{position:absolute;pointer-events:none;background:#202024;border:1px solid var(--line2);border-radius:8px;padding:8px 10px;font-size:12px;white-space:nowrap;opacity:0;transform:translate(-50%,-100%);transition:opacity .1s}
.tip b{font-weight:600}
.bl{display:flex;flex-direction:column;gap:2px}
.br{position:relative;display:flex;align-items:center;gap:10px;padding:6px 8px;border-radius:7px;font-size:13px}
.br i{position:absolute;inset:0 auto 0 0;background:var(--accent-soft);border-radius:7px;z-index:0}
.br span{position:relative;z-index:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}.br b{position:relative;z-index:1;font-weight:500;font-variant-numeric:tabular-nums}
.br:hover{background:rgba(255,255,255,.03)}
table{width:100%;border-collapse:collapse;font-size:13px}th{font-weight:500;color:var(--text3);text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);font-size:12px;white-space:nowrap}
td{padding:7px 8px;border-bottom:1px solid var(--line);vertical-align:top}tr:last-child td{border-bottom:0}
td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
.mono{font-family:var(--mono);font-size:12px}.muted{color:var(--text2)}.faint{color:var(--text3)}
.scroll{overflow-x:auto}.tall{max-height:520px;overflow:auto}
.fn{display:flex;flex-direction:column;gap:8px}
.fr{display:grid;grid-template-columns:170px 1fr 80px;align-items:center;gap:10px;font-size:13px}
.fr .bar{height:22px;background:var(--panel2);border-radius:6px;overflow:hidden}.fr .bar i{display:block;height:100%;background:var(--accent);border-radius:0 4px 4px 0}
.fr .pct{text-align:right;font-variant-numeric:tabular-nums}.fr .pct small{color:var(--text3)}
.sc{display:inline-flex;gap:2px;vertical-align:middle}.sc i{width:26px;height:8px;border-radius:2px;background:var(--panel2);position:relative;overflow:hidden}.sc i b{position:absolute;inset:0 auto 0 0;background:var(--accent)}
select{background:var(--panel2);color:var(--text);border:1px solid var(--line2);border-radius:8px;padding:5px 8px;font:inherit;font-size:12px;max-width:260px}
tr.click{cursor:pointer}tr.click:hover td{background:rgba(255,255,255,.025)}
.step{display:inline-block;font-size:11px;padding:2px 7px;border-radius:999px;background:var(--panel2);color:var(--text2);white-space:nowrap}.step.s3,.step.s4{background:var(--accent-soft);color:var(--accent)}.step.s5,.step.s6{background:var(--accent);color:#1a1006}
.drawer{position:fixed;inset:0 0 0 auto;width:min(560px,100%);background:#101012;border-left:1px solid var(--line2);transform:translateX(100%);transition:transform .2s ease;z-index:10;display:flex;flex-direction:column}
.drawer.open{transform:none}.drawer header{padding:16px;border-bottom:1px solid var(--line);margin:0}.drawer .body{overflow:auto;padding:8px 16px 32px}
.drawer button.x{margin-left:auto;background:var(--panel2);border:1px solid var(--line2);color:var(--text);border-radius:8px;padding:5px 10px;cursor:pointer;font:inherit}
.ev{display:grid;grid-template-columns:72px 1fr;gap:10px;padding:7px 0;border-bottom:1px solid var(--line);font-size:13px}.ev .tm{font-family:var(--mono);font-size:11px;color:var(--text3);padding-top:2px}
.ev .k{display:inline-block;min-width:52px;font-size:11px;color:var(--text3);text-transform:uppercase;letter-spacing:.04em}
.empty{color:var(--text3);font-size:13px;padding:8px}
.err{color:var(--bad)}
</style></head><body>
<div class="wrap">
<header>
  <div class="brand"><img src="/icon.svg" alt="">OpenATC <span>stats</span></div>
  <span class="live"><span class="dot"></span><span id="liveN">0</span>&nbsp;here now</span>
  <span class="updated" id="upd"></span>
  <div class="seg" id="range" role="group" aria-label="Period">
    <button data-d="1">Today</button><button data-d="7" aria-pressed="true">7 days</button><button data-d="30">30 days</button><button data-d="90">90 days</button>
  </div>
</header>
<div class="kpis" id="kpis"></div>
<div class="grid">
  <section class="card c12"><h2>Visitors per day <small>hover a day for page views, shifts and calls</small></h2><div class="chart" id="daily"></div></section>
  <section class="card c6"><h2>How far people get <small>share of visitors who reached each step</small></h2><div class="fn" id="funnel"></div></section>
  <section class="card c6"><h2>Here now <small>active in the last 5 minutes</small></h2><div class="scroll tall" id="live"></div></section>
  <section class="card c12"><h2>Pages <small>time is active time; scroll shows the share who reached 25 / 50 / 75 % and the end</small></h2><div class="scroll" id="pages"></div></section>
  <section class="card c12"><h2>Clicks <select id="clickPage" aria-label="Page"></select></h2><div class="scroll tall" id="clicks"></div></section>
  <section class="card c6"><h2>Came from</h2><div id="sources"></div></section>
  <section class="card c6"><h2>Campaigns <small>utm_source / medium / campaign, ?ref=</small></h2><div id="campaigns"></div></section>
  <section class="card c6"><h2>Countries</h2><div class="tall" id="countries"></div></section>
  <section class="card c6"><h2>Cities</h2><div class="tall" id="cities"></div></section>
  <section class="card c3"><h2>Devices</h2><div id="devices"></div></section>
  <section class="card c3"><h2>Browsers</h2><div id="browsers"></div></section>
  <section class="card c3"><h2>Systems</h2><div id="os"></div></section>
  <section class="card c3"><h2>Languages</h2><div id="languages"></div></section>
  <section class="card c4"><h2>Airports played</h2><div id="airports"></div></section>
  <section class="card c4"><h2>Seats</h2><div id="seats"></div></section>
  <section class="card c4"><h2>Window sizes</h2><div id="screens"></div></section>
  <section class="card c6"><h2>Calls the game did not understand <small>what was said</small></h2><div class="tall" id="failed"></div></section>
  <section class="card c6"><h2>Why calls failed</h2><div id="failCodes"></div></section>
  <section class="card c12"><h2>Visitors <small>newest first; click one for everything they did</small></h2><div class="scroll tall" id="visitors"></div></section>
</div>
<p class="faint" style="font-size:12px;margin-top:18px">A visitor is one browser on one day (no cookies; the id changes daily). Places from IP addresses by <a href="https://db-ip.com">DB-IP</a>; IP addresses are not stored.</p>
</div>
<aside class="drawer" id="drawer" aria-label="Visitor journey"><header><div><div style="font-weight:600" id="jTitle">Visitor</div><div class="muted" style="font-size:12px" id="jSub"></div></div><button class="x" id="jClose">Close</button></header><div class="body" id="jBody"></div></aside>
<script>
(function(){
var days=7,data=null,timer=null;
try{localStorage.setItem('atc-notrack','1')}catch(e){}
var $=function(id){return document.getElementById(id)};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fmtN(n){return n==null?'–':n>=10000?(n/1000).toFixed(1)+'k':String(n)}
function dur(s){if(s==null)return '–';s=Math.round(s);if(s<60)return s+' s';var m=Math.floor(s/60);if(m<60)return m+' min '+(s%60?s%60+' s':'');return Math.floor(m/60)+' h '+(m%60)+' min'}
function ago(iso){var s=(Date.now()-Date.parse(iso))/1000;if(s<60)return Math.max(0,Math.round(s))+' s ago';if(s<3600)return Math.round(s/60)+' min ago';if(s<86400)return Math.round(s/3600)+' h ago';return Math.round(s/86400)+' d ago'}
function flag(cc){if(!cc||cc.length!==2)return '';return String.fromCodePoint(127397+cc.charCodeAt(0),127397+cc.charCodeAt(1))+' '}
var STEPS=['Visited','Opened game','Started shift','Made a call','5 calls','10 min played'];
function bars(el,list,opts){opts=opts||{};if(!list||!list.length){el.innerHTML='<div class="empty">Nothing yet</div>';return}
  var max=Math.max.apply(null,list.map(function(x){return x.n}));
  el.innerHTML='<div class="bl">'+list.map(function(x){var lab=opts.label?opts.label(x):esc(x.k||'(none)');return '<div class="br" title="'+esc(x.k)+'"><i style="width:'+(max?Math.max(2,x.n/max*100):0)+'%"></i><span>'+lab+'</span><b>'+fmtN(x.n)+'</b></div>'}).join('')+'</div>'}
function kpis(t){var k=[['Visitors',fmtN(t.visitors),''],['Page views',fmtN(t.views),t.visitors?(t.views/t.visitors).toFixed(1)+' per visitor':''],['Active time',dur(t.avgActiveS),'per visitor'],['Left at once',t.bounce+'%','one page, no clicks'],['Shifts started',fmtN(t.shifts),'best score '+fmtN(t.bestPts)],['Calls made',fmtN(t.calls),t.callsOkPct==null?'':t.callsOkPct+'% understood']];
  $('kpis').innerHTML=k.map(function(x){return '<div class="kpi"><div class="l">'+x[0]+'</div><div class="v">'+x[1]+'</div><div class="s">'+esc(x[2])+'</div></div>'}).join('')}
function daily(raw){var el=$('daily');var by={};raw.forEach(function(d){by[d.day]=d});var list=[];
  for(var i=days-1;i>=0;i--){var k=new Date(Date.now()-i*864e5).toISOString().slice(0,10);list.push(by[k]||{day:k,visitors:0,views:0,shifts:0,calls:0})}
  var W=el.clientWidth||800,H=200,pl=34,pb=22,pt=8,n=list.length,max=Math.max.apply(null,list.map(function(d){return d.visitors}));
  var step=Math.max(1,Math.ceil(max/4)),top=step*4;var bw=(W-pl)/n,gap=Math.max(2,bw*.3),wMax=56;
  var s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Visitors per day">';
  for(var t=0;t<=4;t++){var y=pt+(H-pt-pb)*(1-t/4);s+='<line x1="'+pl+'" x2="'+W+'" y1="'+y+'" y2="'+y+'" stroke="rgba(255,255,255,.06)"/><text x="'+(pl-8)+'" y="'+(y+4)+'" fill="rgba(243,239,230,.4)" font-size="11" text-anchor="end">'+(step*t)+'</text>'}
  list.forEach(function(d,i){var w=Math.min(wMax,Math.max(1,bw-gap)),x=pl+i*bw+(bw-w)/2,h=(H-pt-pb)*d.visitors/top,y=H-pb-h,r=Math.min(4,w/2,h);
    if(h>0)s+='<path d="M'+x+','+(H-pb)+'V'+(y+r)+'q0,-'+r+' '+r+',-'+r+'h'+(w-2*r)+'q'+r+',0 '+r+','+r+'V'+(H-pb)+'Z" fill="#f5933f"/>';
    s+='<rect class="hit" data-i="'+i+'" x="'+(pl+i*bw)+'" y="'+pt+'" width="'+bw+'" height="'+(H-pt)+'" fill="transparent"/>';
    if(n<=16||i%Math.ceil(n/12)===0)s+='<text x="'+(pl+i*bw+bw/2)+'" y="'+(H-6)+'" fill="rgba(243,239,230,.4)" font-size="11" text-anchor="middle">'+d.day.slice(5)+'</text>'});
  s+='</svg><div class="tip" id="tip"></div>';el.innerHTML=s;var tip=$('tip');
  el.querySelectorAll('.hit').forEach(function(r){r.addEventListener('mouseenter',function(){var d=list[+r.dataset.i];tip.innerHTML='<b>'+d.day+'</b><br>'+d.visitors+' visitors · '+d.views+' views<br>'+d.shifts+' shifts · '+d.calls+' calls';var bx=r.getBBox();tip.style.left=((bx.x+bx.width/2)/W*el.clientWidth)+'px';tip.style.top='8px';tip.style.opacity=1});r.addEventListener('mouseleave',function(){tip.style.opacity=0})})}
function funnel(f){var base=f[0].n||1;$('funnel').innerHTML=f.map(function(st,i){var p=Math.round(st.n/base*100);var prev=i?f[i-1].n:0;
  return '<div class="fr" title="'+st.n+' visitors"><span>'+esc(st.label)+(i&&prev?'<br><small class="faint">'+Math.round(st.n/prev*100)+'% of the step before</small>':'')+'</span><div class="bar"><i style="width:'+(st.n?Math.max(1,p):0)+'%"></i></div><span class="pct">'+st.n+' · '+p+'%</span></div>'}).join('')}
function live(l){$('liveN').textContent=l.length;if(!l.length){$('live').innerHTML='<div class="empty">Nobody right now</div>';return}
  $('live').innerHTML='<table><thead><tr><th>Where</th><th>On</th><th>Doing</th><th class="n">Seen</th></tr></thead><tbody>'+l.map(function(x){var g=x.g;var doing=g&&g.icao?esc(g.icao)+' '+esc(g.pos||'')+' · '+dur(g.st)+' in · '+fmtN(g.calls)+' calls · '+fmtN(g.pts)+' pts':'<span class="faint">browsing</span>';
    return '<tr class="click" data-vis="'+esc(x.vis)+'"><td>'+flag(x.cc)+esc(x.place||'Unknown')+'<div class="faint" style="font-size:12px">'+esc([x.dev,x.br,x.os].filter(Boolean).join(' · '))+'</div></td><td class="mono">'+esc(x.p)+'</td><td>'+doing+'</td><td class="n faint">'+ago(x.at)+'</td></tr>'}).join('')+'</tbody></table>'}
function sc(v){return '<i><b style="width:'+(v||0)+'%"></b></i>'}
function pages(p){if(!p.length){$('pages').innerHTML='<div class="empty">Nothing yet</div>';return}
  $('pages').innerHTML='<table><thead><tr><th>Page</th><th class="n">Views</th><th class="n">Visitors</th><th class="n">Active time</th><th>Scroll 25 · 50 · 75 · end</th><th class="n">Reached end</th></tr></thead><tbody>'+p.map(function(x){return '<tr><td class="mono">'+esc(x.k)+'</td><td class="n">'+x.n+'</td><td class="n">'+x.u+'</td><td class="n">'+dur(x.avgS)+'</td><td><span class="sc" title="'+[x.s25,x.s50,x.s75,x.s100].map(function(v){return v==null?'–':v+'%'}).join(' · ')+'">'+sc(x.s25)+sc(x.s50)+sc(x.s75)+sc(x.s100)+'</span></td><td class="n">'+(x.s100==null?'–':x.s100+'%')+'</td></tr>'}).join('')+'</tbody></table>'}
function clicks(c){var sel=$('clickPage'),cur=sel.value;var ps=[];c.forEach(function(x){if(ps.indexOf(x.p)<0)ps.push(x.p)});
  sel.innerHTML='<option value="">All pages</option>'+ps.map(function(p){return '<option'+(p===cur?' selected':'')+' value="'+esc(p)+'">'+esc(p)+'</option>'}).join('');
  var list=c.filter(function(x){return !sel.value||x.p===sel.value});if(!list.length){$('clicks').innerHTML='<div class="empty">No clicks yet</div>';return}
  var max=list[0].n;$('clicks').innerHTML='<table><thead><tr><th>Clicked</th><th>Page</th><th class="n">Clicks</th><th class="n">People</th></tr></thead><tbody>'+list.map(function(x){return '<tr><td><div class="br" style="padding:0"><i style="width:'+Math.max(2,x.n/max*100)+'%;opacity:.7"></i><span style="padding:3px 6px">'+esc(x.l)+'</span></div></td><td class="mono muted">'+esc(x.p)+'</td><td class="n">'+x.n+'</td><td class="n">'+x.u+'</td></tr>'}).join('')+'</tbody></table>'}
function visitors(v){if(!v.length){$('visitors').innerHTML='<div class="empty">No visitors yet</div>';return}
  $('visitors').innerHTML='<table><thead><tr><th>Last seen</th><th>Where</th><th>Device</th><th>Came from</th><th>Pages</th><th class="n">Clicks</th><th class="n">Active</th><th>Got to</th></tr></thead><tbody>'+v.map(function(x){return '<tr class="click" data-vis="'+esc(x.vis)+'"><td class="faint" style="white-space:nowrap">'+ago(x.last)+'</td><td>'+flag(x.cc)+esc(x.place||'Unknown')+'</td><td class="muted">'+esc([x.dev,x.br].filter(Boolean).join(' · '))+'</td><td class="muted mono">'+esc(x.ref||'direct')+'</td><td class="mono muted" title="'+esc(x.pages.join(' → '))+'">'+esc(x.pages.slice(0,4).join(' → '))+(x.pages.length>4?' …':'')+'</td><td class="n">'+x.clicks+'</td><td class="n">'+dur(x.activeS)+'</td><td><span class="step s'+x.step+'">'+STEPS[x.step-1]+(x.airports.length?' · '+esc(x.airports.join(', ')):'')+'</span></td></tr>'}).join('')+'</tbody></table>'}
function describe(e){switch(e.t){
  case 'view':return '<span class="k">page</span> <b class="mono">'+esc(e.p)+'</b>'+(e.ref?' <span class="faint">from '+esc(e.ref)+'</span>':'')+(e.q?' <span class="faint">'+esc(Object.entries(e.q).map(function(a){return a[0]+'='+a[1]}).join(' '))+'</span>':'')+(e.city||e.country?'<div class="faint">'+flag(e.cc)+esc([e.city,e.region,e.country].filter(Boolean).join(', '))+' · '+esc([e.dev,e.br,e.os].join(' · '))+' · '+e.vw+'×'+e.vh+' · '+esc(e.lang||'')+' · '+esc(e.tz||'')+'</div>':'');
  case 'click':return '<span class="k">click</span> '+esc(e.l)+(e.href?' <span class="faint mono">→ '+esc(e.href)+'</span>':'');
  case 'leave':return '<span class="k">left</span> <span class="mono">'+esc(e.p)+'</span> after '+dur((e.dur||0)/1000)+' ('+dur((e.act||0)/1000)+' active), scrolled '+(e.sc||0)+'%';
  case 'hide':return '<span class="k">away</span> <span class="faint">tab hidden, scrolled '+(e.sc||0)+'%</span>';
  case 'ping':return e.g&&e.g.icao?'<span class="k">shift</span> '+esc(e.g.icao)+' '+dur(e.g.st)+' in · '+fmtN(e.g.calls)+' calls ('+fmtN(e.g.ok)+' ok) · '+fmtN(e.g.dep)+' dep · '+fmtN(e.g.arr)+' arr · '+fmtN(e.g.pts)+' pts':'<span class="k">still</span> <span class="faint">on the page</span>';
  case 'shift':return '<span class="k">start</span> shift at <b>'+esc(e.icao)+'</b> as '+esc(e.pos||'');
  case 'cmd':return '<span class="k">call</span> '+(e.ok?'understood':'<span class="err">not understood</span> '+esc(e.code||'')+(e.text?' · <span class="mono">'+esc(e.text)+'</span>':''));
 }return esc(e.t)}
function openJourney(vis){var v=(data.visitors||[]).concat(data.live||[]).filter(function(x){return x.vis===vis})[0]||{};
  $('jTitle').innerHTML=flag(v.cc)+esc(v.place||'Visitor');$('jSub').textContent=[v.dev,v.br,v.os,v.ref?'from '+v.ref:'direct'].filter(Boolean).join(' · ');
  $('jBody').innerHTML='<div class="empty">Loading…</div>';$('drawer').classList.add('open');
  fetch('/api/stats?days='+days+'&vis='+encodeURIComponent(vis)).then(function(r){return r.json()}).then(function(j){var ev=j.events||[];var pings=0;
    $('jBody').innerHTML=ev.filter(function(e,i){if(e.t!=='ping')return true;return e.g&&e.g.icao&&(++pings%2===1||i===ev.length-1)}).map(function(e){var d=new Date(e.at);return '<div class="ev"><div class="tm">'+d.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})+'<br>'+d.toLocaleDateString([], {day:'numeric',month:'short'})+'</div><div>'+describe(e)+'</div></div>'}).join('')||'<div class="empty">Nothing</div>'})}
document.addEventListener('click',function(e){var tr=e.target.closest('tr[data-vis]');if(tr)openJourney(tr.dataset.vis)});
$('jClose').onclick=function(){$('drawer').classList.remove('open')};document.addEventListener('keydown',function(e){if(e.key==='Escape')$('drawer').classList.remove('open')});
$('clickPage').onchange=function(){clicks(data.clicks)};
$('range').querySelectorAll('button').forEach(function(b){b.onclick=function(){days=+b.dataset.d;$('range').querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',x===b)});load()}});
function render(){var t=data.totals;kpis(t);daily(data.days);funnel(data.funnel);live(data.live);pages(data.pages);clicks(data.clicks);
  bars($('sources'),data.sources);bars($('campaigns'),data.campaigns);bars($('countries'),data.countries,{label:function(x){return esc(x.k)}});bars($('cities'),data.cities);
  bars($('devices'),data.devices);bars($('browsers'),data.browsers);bars($('os'),data.os);bars($('languages'),data.languages);bars($('screens'),data.screens);
  bars($('airports'),data.game.airports);bars($('seats'),data.game.seats);bars($('failed'),data.game.failed,{label:function(x){return '<span class="mono">'+esc(x.k)+'</span>'}});bars($('failCodes'),data.game.failCodes);
  visitors(data.visitors);$('upd').textContent='updated '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'})}
function load(){fetch('/api/stats?days='+days).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(j){data=j;render()}).catch(function(e){$('upd').innerHTML='<span class="err">could not load ('+esc(e.message)+')</span>'})}
load();clearInterval(timer);timer=setInterval(function(){if(document.visibilityState==='visible')load()},15000);
var rt;addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){if(data)daily(data.days)},150)});
})();
</script></body></html>`;
