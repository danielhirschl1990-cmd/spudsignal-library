(function(){
'use strict';
var D=(window.SS_TL||[]).slice().sort(function(a,b){return a.y-b.y;});
if(!D.length)return;
var CHECKED=2026; /* year of the last full check; the slider ends here, not at today's date */
var Y0=D[0].y, Y1=Math.max(D[D.length-1].y,CHECKED);
var NAVY='#0F2A3D', ORANGE='#E97828', GREY='#8A9AA8';
var fmt=function(v){return (Math.round(v*10)/10).toLocaleString('en-GB');};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var TYPE={heat:'Heat plant',chp:'Heat and power plant',power:'Power plant',deep_bhe:'Deep borehole heat exchanger'};
var powOn=function(x,y){return !!(x.p&&x.ps&&x.ps<=y&&!(x.pe&&y>=x.pe));};
var shut=function(x){return x.st==='shut_down';};
var gone=function(x,y){return x.e?y>=x.e:shut(x);};

/* header stat */
var states={};D.forEach(function(x){states[x.s]=1;});
var nowN=D.filter(function(x){return !gone(x,Y1);}).length;
document.getElementById('hstat').textContent=D.length+' plants in '+Object.keys(states).length+' states since '+Y0+', '+nowN+' of them in operation today.';

/* map */
var m=L.map('tlmap',{scrollWheelZoom:false,zoomSnap:0.25}).setView([50.6,10.4],5.75);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:12,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(m);
var b=L.latLngBounds(D.map(function(x){return [x.lat,x.lon];}));m.fitBounds(b.pad(0.15));
function info(x){
  var cap=[];if(x.h!=null)cap.push(fmt(x.h)+' MW heat');
  if(x.p!=null){cap.push(x.ps?fmt(x.p)+' MW power (gross), since '+x.ps+(x.pe?', shut down '+x.pe:''):'Former power unit '+fmt(x.p)+' MW'+(x.pe?', dismantled '+x.pe:''));}
  var st=x.e?'Shut down in '+x.e:(shut(x)?'Shut down (year not published)':'');
  return '<b>'+esc(x.n)+'</b><br>'+esc(TYPE[x.t]||'')+', '+esc(x.s)+'<br>In operation since '+x.y+(cap.length?'<br>'+cap.join(', '):'')+(st?'<br>'+st:'')+(x.c?'<br><i>'+esc(x.c)+'</i>':'')+(x.u?'<br><a href="'+esc(x.u)+'" target="_blank" rel="noopener">Source'+(x.sn?': '+esc(x.sn):'')+'</a>':'');
}
/* plants at the same coordinates share one popup listing all of them up to the shown year */
var cur=Y1;
D.forEach(function(x){
  var k=x.lat+','+x.lon;
  x._m=L.circleMarker([x.lat,x.lon],{radius:6,weight:2}).bindPopup(function(){
    return D.filter(function(o){return o.lat+','+o.lon===k&&o.y<=cur;}).map(info).join('<hr style="border:0;border-top:1px solid #D5DEE6;margin:6px 0">');
  },{maxWidth:280,maxHeight:320});
});
function style(x,y){
  var off=gone(x,y);
  var c=powOn(x,y)?ORANGE:NAVY;
  if(off)return {color:GREY,fillColor:'#fff',fillOpacity:1,radius:5};
  return {color:x.y===y?'#fff':c,fillColor:c,fillOpacity:0.9,radius:x.y===y?8:6};
}
var sl=document.getElementById('sl'),yr=document.getElementById('yr'),btn=document.getElementById('play');
sl.min=Y0;sl.max=Y1;sl.step=1;sl.value=Y1;
function show(y){
  y=+y;cur=y;yr.textContent=y;var n=0,h=0,p=0,nw=[];
  D.forEach(function(x){
    if(x.y<=y){
      if(!m.hasLayer(x._m))x._m.addTo(m);
      x._m.setStyle(style(x,y));x._m.setRadius(style(x,y).radius);
      if(!gone(x,y)){n++;h+=x.h||0;}if(powOn(x,y))p+=x.p;
      if(x.y===y)nw.push(x.n.replace(/\s*\(.*$/,''));
    }else if(m.hasLayer(x._m))m.removeLayer(x._m);
  });
  document.getElementById('s-n').textContent=n;
  document.getElementById('s-h').textContent=fmt(h);
  document.getElementById('s-p').textContent=fmt(p);
  document.getElementById('s-new').textContent=nw.length?'New in '+y+': '+nw.join(', '):'';
  hl(y);
}
var timer=null;
function stop(){clearInterval(timer);timer=null;btn.textContent='Play';btn.setAttribute('aria-pressed','false');yr.setAttribute('aria-live','polite');}
btn.addEventListener('click',function(){
  if(timer){stop();return;}
  if(+sl.value>=Y1){sl.value=Y0;show(Y0);}
  btn.textContent='Pause';btn.setAttribute('aria-pressed','true');yr.setAttribute('aria-live','off');
  timer=setInterval(function(){var v=+sl.value+1;if(v>Y1){stop();return;}sl.value=v;show(v);},650);
});
sl.addEventListener('input',function(){stop();show(sl.value);});

/* tooltip */
var tip=document.getElementById('tip');
function tipOn(e,t){tip.innerHTML=t;tip.style.display='block';var r=tip.getBoundingClientRect();var X=Math.min(e.clientX+12,window.innerWidth-r.width-8);tip.style.left=X+'px';tip.style.top=(e.clientY-r.height-10)+'px';}
function tipOff(){tip.style.display='none';}

/* per year */
var years=[],cnt={},cum=[];for(var y=Y0;y<=Y1;y++){years.push(y);cnt[y]=[];}
D.forEach(function(x){cnt[x.y].push(x);});
var run=0;years.forEach(function(y){cnt[y].forEach(function(x){run+=x.h||0;});cum.push(run);});
var W=760,H=220,L0=34,R0=8,T0=10,B0=24,pw=W-L0-R0,ph=H-T0-B0,bw=pw/years.length;
function axis(max,step,unit){var s='';for(var v=0;v<=max;v+=step){var yy=T0+ph-ph*v/max;s+='<line class="g" x1="'+L0+'" x2="'+(W-R0)+'" y1="'+yy+'" y2="'+yy+'"/><text x="'+(L0-6)+'" y="'+(yy+4)+'" text-anchor="end">'+v+(unit&&v===max?unit:'')+'</text>';}
  years.forEach(function(y,i){if(y%5===0)s+='<text x="'+(L0+i*bw+bw/2)+'" y="'+(H-6)+'" text-anchor="middle">'+y+'</text>';});return s;}
var maxN=0;years.forEach(function(y){maxN=Math.max(maxN,cnt[y].length);});var mN=Math.max(2,Math.ceil(maxN/2)*2);
var s='<svg class="ch" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Bar chart of new plants per year">'+axis(mN,mN>6?2:1,'');
years.forEach(function(y,i){var n=cnt[y].length;var x=L0+i*bw;if(n){var hh=ph*n/mN;s+='<path class="bar" data-y="'+y+'" d="M'+(x+1)+','+(T0+ph)+'v'+(-(hh-3))+'q0,-3 3,-3h'+(bw-8)+'q3,0 3,3v'+(hh-3)+'z"/>';}
  s+='<rect class="hit" data-y="'+y+'" x="'+x+'" y="'+T0+'" width="'+bw+'" height="'+ph+'"/>';});
s+='</svg>';var cy=document.getElementById('c-y');cy.innerHTML=s;
cy.querySelectorAll('.hit').forEach(function(r){var y=+r.getAttribute('data-y');
  r.addEventListener('mousemove',function(e){var l=cnt[y];tipOn(e,'<b>'+y+'</b>: '+l.length+' new'+(l.length?'<br>'+l.map(function(x){return esc(x.n.replace(/\s*\(.*$/,''));}).join('<br>'):''));});
  r.addEventListener('mouseleave',tipOff);
  r.addEventListener('click',function(){stop();sl.value=y;show(y);document.getElementById('tlmap').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});});});
function hl(y){
  /* the charts grow with the time-lapse: later years fade out, the line stops at the shown year */
  cy.querySelectorAll('.bar').forEach(function(p){var b=+p.getAttribute('data-y');p.classList.toggle('on',b===y);p.classList.toggle('fut',b>y);});
  var c=document.getElementById('c-c');if(!c||!c.querySelector('#tlcr'))return;
  var i=Math.max(0,Math.min(years.length-1,y-Y0)),x=L0+i*bw+bw/2,yy=T0+ph-ph*cum[i]/mC;
  c.querySelector('#tlcr').setAttribute('width',x+1);
  var dot=c.querySelector('#tldot');dot.setAttribute('cx',x);dot.setAttribute('cy',yy);
  var lab=c.querySelector('#tllab');lab.textContent=fmt(cum[i])+' MW';
  var right=x>W-120;lab.setAttribute('x',right?x-8:x+8);lab.setAttribute('y',yy-8);lab.setAttribute('text-anchor',right?'end':'start');
}
var t='<table class="tl-t"><thead><tr><th>Year</th><th class="n">New</th><th>Plants</th></tr></thead><tbody>';
years.forEach(function(y){if(cnt[y].length)t+='<tr><td>'+y+'</td><td class="n">'+cnt[y].length+'</td><td>'+cnt[y].map(function(x){return esc(x.n);}).join('; ')+'</td></tr>';});
document.getElementById('t-y').innerHTML=t+'</tbody></table>';

/* cumulative heat */
var mC=Math.ceil(run/100)*100;var s2='<svg class="ch" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Line chart of summed heat capacity by year">'+axis(mC,100,'');
var d='';years.forEach(function(y,i){var x=L0+i*bw+bw/2,yy=T0+ph-ph*cum[i]/mC;d+=(i?'L':'M')+x.toFixed(1)+','+yy.toFixed(1);});
s2+='<defs><clipPath id="tlclip"><rect id="tlcr" x="0" y="0" width="'+W+'" height="'+H+'"/></clipPath></defs><path class="ln" clip-path="url(#tlclip)" d="'+d+'"/><circle id="tldot" r="4" fill="#0F2A3D"/><text id="tllab" style="fill:#0F2A3D;font-weight:600"></text><line class="xh" id="xh" y1="'+T0+'" y2="'+(T0+ph)+'" style="display:none"/><rect class="hit" id="ch2" x="'+L0+'" y="'+T0+'" width="'+pw+'" height="'+ph+'"/></svg>';
var cc=document.getElementById('c-c');cc.innerHTML=s2;
var t3='<table class="tl-t"><thead><tr><th>Year</th><th class="n">Added, MW heat</th><th class="n">Running sum, MW heat</th></tr></thead><tbody>';
years.forEach(function(y,i){var a=cnt[y].reduce(function(z,x){return z+(x.h||0);},0);if(a)t3+='<tr><td>'+y+'</td><td class="n">'+fmt(a)+'</td><td class="n">'+fmt(cum[i])+'</td></tr>';});
document.getElementById('t-c').innerHTML=t3+'</tbody></table>';
var hit=cc.querySelector('#ch2'),xh=cc.querySelector('#xh'),svg=cc.querySelector('svg');
hit.addEventListener('mousemove',function(e){var r=svg.getBoundingClientRect();var px=(e.clientX-r.left)*W/r.width;var i=Math.max(0,Math.min(years.length-1,Math.floor((px-L0)/bw)));var x=L0+i*bw+bw/2;xh.setAttribute('x1',x);xh.setAttribute('x2',x);xh.style.display='';tipOn(e,'<b>'+years[i]+'</b>: '+fmt(cum[i])+' MW heat');});
hit.addEventListener('mouseleave',function(){xh.style.display='none';tipOff();});

/* by state */
var S={};D.forEach(function(x){var o=S[x.s]||(S[x.s]={n:0,h:0,p:0,first:x.y});o.n++;o.h+=x.h||0;if(powOn(x,Y1))o.p+=x.p;o.first=Math.min(o.first,x.y);});
var keys=Object.keys(S).sort(function(a,c){return S[c].n-S[a].n||S[c].h-S[a].h;});var mx=S[keys[0]].n;
var t2='<table class="tl-t"><thead><tr><th>State</th><th class="n">Plants</th><th class="barc" aria-hidden="true"></th><th class="n">MW heat</th><th class="n">MW power</th><th class="n">First</th></tr></thead><tbody>';
keys.forEach(function(k){var o=S[k];t2+='<tr><td>'+esc(k)+'</td><td class="n">'+o.n+'</td><td class="barc" aria-hidden="true"><span style="width:'+(100*o.n/mx)+'%"></span></td><td class="n">'+(o.h?fmt(o.h):'')+'</td><td class="n">'+(o.p?fmt(o.p):'')+'</td><td class="n">'+o.first+'</td></tr>';});
document.getElementById('t-s').innerHTML=t2+'</tbody></table>';

var q=(location.hash.match(/year=(\d{4})/)||[])[1];
var y0=q&&+q>=Y0&&+q<=Y1?+q:Y1;sl.value=y0;show(y0);
})();
