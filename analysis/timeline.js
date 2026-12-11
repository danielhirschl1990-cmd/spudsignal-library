(function(){
'use strict';
var ALL=(window.SS_TL||[]).slice().sort(function(a,b){return a.y-b.y;});
if(!ALL.length)return;
var CHECKED=2026; /* year of the last full check; the slider ends here, not at today's date */
var NAVY='#0F2A3D', ORANGE='#E97828', GREY='#8A9AA8';
var CN={DE:'Germany',AT:'Austria',CH:'Switzerland',NL:'Netherlands'};
var ORDER=['ALL','DE','AT','CH','NL'];
var fmt=function(v){return (Math.round(v*10)/10).toLocaleString('en-GB');};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var TYPE={heat:'Heat plant',chp:'Heat and power plant',power:'Power plant',deep_bhe:'Deep borehole heat exchanger'};
/* power counts from the start of the power unit; a unit without a published capacity is marked but adds nothing to the sums */
var powOn=function(x,y){return !!(x.ps&&x.ps<=y&&!(x.pe&&y>=x.pe));};
var shut=function(x){return x.st==='shut_down';};
var gone=function(x,y){return x.e?y>=x.e:shut(x);};
var cc=function(x){return x.cc||'DE';};
var $=function(id){return document.getElementById(id);};

/* map */
var m=L.map('tlmap',{scrollWheelZoom:false,zoomSnap:0.25}).setView([50.6,10.4],5.75);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:12,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(m);
function info(x){
  var cap=[];if(x.h!=null)cap.push(fmt(x.h)+' MW heat');
  if(x.p==null&&x.ps)cap.push('Power since '+x.ps);
  if(x.p!=null){cap.push(x.ps?fmt(x.p)+' MW power (gross), since '+x.ps+(x.pe?', shut down '+x.pe:''):'Former power unit '+fmt(x.p)+' MW'+(x.pe?', dismantled '+x.pe:''));}
  var st=x.e?'Shut down in '+x.e:(shut(x)?'Shut down (year not published)':'');
  return '<b>'+esc(x.n)+'</b><br>'+esc(TYPE[x.t]||'')+', '+esc(x.s)+(cc(x)!=='DE'?', '+esc(CN[cc(x)]):'')+'<br>In operation since '+x.y+(cap.length?'<br>'+cap.join(', '):'')+(st?'<br>'+st:'')+(x.c?'<br><i>'+esc(x.c)+'</i>':'')+(x.u?'<br><a href="'+esc(x.u)+'" target="_blank" rel="noopener">Source'+(x.sn?': '+esc(x.sn):'')+'</a>':'');
}
/* plants at the same coordinates share one popup listing all of them up to the shown year */
var cur=CHECKED,D=[];
ALL.forEach(function(x){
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

/* tooltip */
var tip=$('tip');
function tipOn(e,t){tip.innerHTML=t;tip.style.display='block';var r=tip.getBoundingClientRect();var X=Math.min(e.clientX+12,window.innerWidth-r.width-8);tip.style.left=X+'px';tip.style.top=(e.clientY-r.height-10)+'px';}
function tipOff(){tip.style.display='none';}

var sl=$('sl'),yr=$('yr'),btn=$('play'),SEL='ALL',Y0,Y1,years,cnt,cum,bw;
var W=760,H=220,L0=34,R0=8,T0=10,B0=24,pw=W-L0-R0,ph=H-T0-B0;
function axis(max,step){var s='';for(var v=0;v<=max;v+=step){var yy=T0+ph-ph*v/max;s+='<line class="g" x1="'+L0+'" x2="'+(W-R0)+'" y1="'+yy+'" y2="'+yy+'"/><text x="'+(L0-6)+'" y="'+(yy+4)+'" text-anchor="end">'+v+'</text>';}
  years.forEach(function(y,i){if(y%5===0)s+='<text x="'+(L0+i*bw+bw/2)+'" y="'+(H-6)+'" text-anchor="middle">'+y+'</text>';});return s;}

function show(y){
  y=+y;cur=y;yr.textContent=y;var n=0,h=0,p=0,nw=[];
  D.forEach(function(x){
    if(x.y<=y){
      if(!m.hasLayer(x._m))x._m.addTo(m);
      var st=style(x,y);x._m.setStyle(st);x._m.setRadius(st.radius);
      if(!gone(x,y)){n++;h+=x.h||0;}if(powOn(x,y))p+=x.p||0;
      if(x.y===y)nw.push(x.n.replace(/\s*\(.*$/,''));
    }else if(m.hasLayer(x._m))m.removeLayer(x._m);
  });
  $('s-n').textContent=n;$('s-h').textContent=fmt(h);$('s-p').textContent=fmt(p);
  $('s-new').textContent=nw.length?'New in '+y+': '+nw.join(', '):'';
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

var LC=[];
function hl(y){
  /* the charts grow with the time-lapse: later years fade out, the lines stop at the shown year */
  $('c-y').querySelectorAll('.bar').forEach(function(p){var b=+p.getAttribute('data-y');p.classList.toggle('on',b===y);p.classList.toggle('fut',b>y);});
  var i=Math.max(0,Math.min(years.length-1,y-Y0)),x=L0+i*bw+bw/2;
  LC.forEach(function(o){
    var yy=T0+ph-ph*o.v[i]/o.max,c=o.el;
    c.querySelector('.cr').setAttribute('width',x+1);
    var dot=c.querySelector('.dot');dot.setAttribute('cx',x);dot.setAttribute('cy',yy);
    var lab=c.querySelector('.lab');lab.textContent=fmt(o.v[i])+o.unit;
    var right=x>W-120;lab.setAttribute('x',right?x-8:x+8);lab.setAttribute('y',yy-8);lab.setAttribute('text-anchor',right?'end':'start');
  });
}
/* line chart: lines[0] is the main line (dot and label), further lines are drawn in grey behind it */
function lineChart(el,key,lines,step,unit,aria,tipFn){
  var top=0;lines.forEach(function(l){l.forEach(function(v){top=Math.max(top,v);});});
  var max=Math.max(step,Math.ceil(top/step)*step);
  var path=function(v){var d='';years.forEach(function(y,i){d+=(i?'L':'M')+(L0+i*bw+bw/2).toFixed(1)+','+(T0+ph-ph*v[i]/max).toFixed(1);});return d;};
  var s='<svg class="ch" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+aria+'">'+axis(max,step)+'<defs><clipPath id="clip-'+key+'"><rect class="cr" x="0" y="0" width="'+W+'" height="'+H+'"/></clipPath></defs>';
  for(var k=lines.length-1;k>=0;k--)s+='<path class="ln'+(k?' ln2':'')+'" clip-path="url(#clip-'+key+')" d="'+path(lines[k])+'"/>';
  s+='<circle class="dot" r="4" fill="#0F2A3D"/><text class="lab" style="fill:#0F2A3D;font-weight:600"></text><line class="xh" y1="'+T0+'" y2="'+(T0+ph)+'" style="display:none"/><rect class="hit" x="'+L0+'" y="'+T0+'" width="'+pw+'" height="'+ph+'"/></svg>';
  el.innerHTML=s;LC.push({el:el,v:lines[0],max:max,unit:unit});
  var hit=el.querySelector('.hit'),xh=el.querySelector('.xh'),svg=el.querySelector('svg');
  hit.addEventListener('mousemove',function(e){var r=svg.getBoundingClientRect();var px=(e.clientX-r.left)*W/r.width;var i=Math.max(0,Math.min(years.length-1,Math.floor((px-L0)/bw)));var x=L0+i*bw+bw/2;xh.setAttribute('x1',x);xh.setAttribute('x2',x);xh.style.display='';tipOn(e,'<b>'+years[i]+'</b>: '+tipFn(i));});
  hit.addEventListener('mouseleave',function(){xh.style.display='none';tipOff();});
}

/* charts for the selected countries */
function charts(){
  years=[];cnt={};cum=[];for(var y=Y0;y<=Y1;y++){years.push(y);cnt[y]=[];}
  bw=pw/years.length;
  D.forEach(function(x){cnt[x.y].push(x);});
  var maxN=0;years.forEach(function(y){maxN=Math.max(maxN,cnt[y].length);});var mN=Math.max(2,Math.ceil(maxN/2)*2);
  var s='<svg class="ch" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Bar chart of new plants per year">'+axis(mN,mN>6?2:1);
  years.forEach(function(y,i){var n=cnt[y].length;var x=L0+i*bw;if(n){var hh=ph*n/mN;s+='<path class="bar" data-y="'+y+'" d="M'+(x+1)+','+(T0+ph)+'v'+(-(hh-3))+'q0,-3 3,-3h'+(bw-8)+'q3,0 3,3v'+(hh-3)+'z"/>';}
    s+='<rect class="hit" data-y="'+y+'" x="'+x+'" y="'+T0+'" width="'+bw+'" height="'+ph+'"/>';});
  var cy=$('c-y');cy.innerHTML=s+'</svg>';
  cy.querySelectorAll('.hit').forEach(function(r){var y=+r.getAttribute('data-y');
    r.addEventListener('mousemove',function(e){var l=cnt[y];tipOn(e,'<b>'+y+'</b>: '+l.length+' new'+(l.length?'<br>'+l.map(function(x){return esc(x.n.replace(/\s*\(.*$/,''))+(SEL==='ALL'?' ('+esc(CN[cc(x)])+')':'');}).join('<br>'):''));});
    r.addEventListener('mouseleave',tipOff);
    r.addEventListener('click',function(){stop();sl.value=y;show(y);$('tlmap').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});});});
  var t='<table class="tl-t"><thead><tr><th>Year</th><th class="n">New</th><th>Plants</th></tr></thead><tbody>';
  years.forEach(function(y){if(cnt[y].length)t+='<tr><td>'+y+'</td><td class="n">'+cnt[y].length+'</td><td>'+cnt[y].map(function(x){return esc(x.n)+(SEL==='ALL'?' ('+esc(CN[cc(x)])+')':'');}).join('; ')+'</td></tr>';});
  $('t-y').innerHTML=t+'</tbody></table>';

  /* plants in operation per year: the selection, and all four countries for comparison */
  LC=[];
  var opN=function(list,y){return list.filter(function(x){return x.y<=y&&!gone(x,y);}).length;};
  var sel=years.map(function(y){return opN(D,y);}),all=years.map(function(y){return opN(ALL,y);});
  var lines=SEL==='ALL'?[all]:[sel,all],nm=SEL==='ALL'?'All four countries':(SEL==='NL'?'the ':'')+CN[SEL];
  $('o-sub').textContent=SEL==='ALL'?'Choose a country above to compare it with all four.':'';
  $('o-leg').innerHTML=SEL==='ALL'?'':'<span><i class="l1"></i>'+esc(CN[SEL])+'</span><span><i class="l2"></i>All four countries</span>';
  lineChart($('c-o'),'o',lines,10,'','Line chart of plants in operation by year, '+nm,function(i){return SEL==='ALL'?all[i]+(all[i]===1?' plant':' plants'):esc(CN[SEL])+' '+sel[i]+', all four countries '+all[i];});
  var to='<table class="tl-t"><thead><tr><th>Year</th>'+(SEL==='ALL'?'':'<th class="n">'+esc(CN[SEL])+'</th>')+'<th class="n">All four countries</th></tr></thead><tbody>';
  years.forEach(function(y,i){if(i===0||all[i]!==all[i-1]||sel[i]!==sel[i-1])to+='<tr><td>'+y+'</td>'+(SEL==='ALL'?'':'<td class="n">'+sel[i]+'</td>')+'<td class="n">'+all[i]+'</td></tr>';});
  $('t-o').innerHTML=to+'</tbody></table>';

  /* cumulative heat: published capacity exists for the German plants only, so this chart shows only in the Germany view */
  var de=SEL==='DE',run=0;
  years.forEach(function(y){cnt[y].forEach(function(x){run+=x.h||0;});cum.push(run);});
  $('sec-c').hidden=!de;$('sec-s').hidden=!(de||SEL==='ALL');
  $('c-c').innerHTML='';$('t-c').innerHTML='';
  if(!de)return;
  lineChart($('c-c'),'c',[cum],100,' MW','Line chart of summed heat capacity in Germany by year',function(i){return fmt(cum[i])+' MW heat';});
  var t3='<table class="tl-t"><thead><tr><th>Year</th><th class="n">Added, MW heat</th><th class="n">Running sum, MW heat</th></tr></thead><tbody>';
  years.forEach(function(y,i){var a=cnt[y].reduce(function(z,x){return z+(x.h||0);},0);if(a)t3+='<tr><td>'+y+'</td><td class="n">'+fmt(a)+'</td><td class="n">'+fmt(cum[i])+'</td></tr>';});
  $('t-c').innerHTML=t3+'</tbody></table>';
}

/* by country (all) and by German state */
(function(){
  var C={};ALL.forEach(function(x){var o=C[cc(x)]||(C[cc(x)]={n:0,now:0,first:x.y});o.n++;if(!gone(x,CHECKED))o.now++;o.first=Math.min(o.first,x.y);});
  var t='<table class="tl-t"><thead><tr><th>Country</th><th class="n">Plants</th><th class="n">In operation</th><th class="n">First</th></tr></thead><tbody>';
  ORDER.slice(1).forEach(function(k){var o=C[k];if(o)t+='<tr><td>'+CN[k]+'</td><td class="n">'+o.n+'</td><td class="n">'+o.now+'</td><td class="n">'+o.first+'</td></tr>';});
  $('t-k').innerHTML=t+'</tbody></table>';
  var S={};ALL.forEach(function(x){if(cc(x)!=='DE')return;var o=S[x.s]||(S[x.s]={n:0,h:0,p:0,first:x.y});o.n++;o.h+=x.h||0;if(powOn(x,CHECKED))o.p+=x.p||0;o.first=Math.min(o.first,x.y);});
  var keys=Object.keys(S).sort(function(a,c){return S[c].n-S[a].n||S[c].h-S[a].h;});var mx=S[keys[0]].n;
  var t2='<table class="tl-t"><thead><tr><th>State</th><th class="n">Plants</th><th class="barc" aria-hidden="true"></th><th class="n">MW heat</th><th class="n">MW power</th><th class="n">First</th></tr></thead><tbody>';
  keys.forEach(function(k){var o=S[k];t2+='<tr><td>'+esc(k)+'</td><td class="n">'+o.n+'</td><td class="barc" aria-hidden="true"><span style="width:'+(100*o.n/mx)+'%"></span></td><td class="n">'+(o.h?fmt(o.h):'')+'</td><td class="n">'+(o.p?fmt(o.p):'')+'</td><td class="n">'+o.first+'</td></tr>';});
  $('t-s').innerHTML=t2+'</tbody></table>';
})();

/* country choice */
var chips=$('cty');
function select(k,y){
  stop();SEL=k;
  D=ALL.filter(function(x){return k==='ALL'||cc(x)===k;});
  ALL.forEach(function(x){if(D.indexOf(x)<0&&m.hasLayer(x._m))m.removeLayer(x._m);});
  Y0=D[0].y;Y1=Math.max(D[D.length-1].y,CHECKED);
  sl.min=Y0;sl.max=Y1;sl.step=1;
  chips.querySelectorAll('button').forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-c')===k?'true':'false');});
  var nowN=D.filter(function(x){return !gone(x,Y1);}).length;
  var where=k==='ALL'?'in '+(ORDER.length-1)+' countries':'in '+(k==='NL'?'the ':'')+CN[k];
  $('hstat').textContent=D.length+' plants '+where+' since '+Y0+', '+nowN+' of them in operation today.';
  $('cap').hidden=k!=='DE';$('capnote').textContent=k==='DE'?"Capacity is today's published figure. Plants without a figure count as zero.":'Capacity sums are shown for Germany only for now.';
  $('h-map-sub').textContent=k==='ALL'?'Germany, Austria, Switzerland and the Netherlands':(k==='NL'?'the ':'')+CN[k];
  charts();
  m.fitBounds(L.latLngBounds(D.map(function(x){return [x.lat,x.lon];})).pad(k==='ALL'?0.08:0.25),{maxZoom:8});
  y=y&&y>=Y0&&y<=Y1?y:Y1;sl.value=y;show(y);
}
ORDER.forEach(function(k){var b=document.createElement('button');b.type='button';b.setAttribute('data-c',k);b.textContent=k==='ALL'?'All':CN[k];
  b.addEventListener('click',function(){select(k);history.replaceState(null,'',k==='ALL'?location.pathname+location.search:'#c='+k);});chips.appendChild(b);});

var q=(location.hash.match(/year=(\d{4})/)||[])[1],c0=(location.hash.match(/c=([A-Z]{2})/)||[])[1];
select(CN[c0]?c0:'ALL',q?+q:null);
})();
