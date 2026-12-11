(function(){
'use strict';
/* Pipeline tab: everything here is counted in the browser from the live map's own files
   (map/testlayers.js active projects, map/licences.js licence fields), so the tab always
   matches the map. Only the dated list (analysis/milestones.js) is picked by hand. */
var T=window.SS_TEST||{},ACT=(T.active||[]).slice(),LIC=window.SS_LIC||[],PIPE=window.SS_PIPE||[];
if(!ACT.length){var hs=document.getElementById('hstat');if(hs)hs.textContent='The map data could not be loaded.';return;}
var CN={DE:'Germany',AT:'Austria',CH:'Switzerland',NL:'Netherlands',PL:'Poland',HU:'Hungary',FR:'France',HR:'Croatia',IT:'Italy',BE:'Belgium',DK:'Denmark',GB:'United Kingdom'};
/* German entries carry the region in their id; the Upper Rhine entries lie in Baden-Württemberg and Rhineland-Palatinate */
var RG={BY:'Bavaria',OR:'Upper Rhine Graben',NW:'North Rhine-Westphalia',BB:'Brandenburg',MV:'Mecklenburg-Western Pomerania',RP:'Rhineland-Palatinate',BE:'Berlin',HB:'Bremen',HH:'Hamburg',NI:'Lower Saxony',SH:'Schleswig-Holstein',TH:'Thuringia',BW:'Baden-Württemberg',HE:'Hesse',SN:'Saxony',ST:'Saxony-Anhalt',SL:'Saarland'};
var ST=[['In execution','ex'],['In tender','te'],['In preparation','pr']];
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var $=function(id){return document.getElementById(id);};
var cc=function(x){return x.country||'DE';};
var cname=function(c){return CN[c]||c;};
var region=function(x){return RG[String(x.id).split('-')[0]]||'Germany';};
var open=function(x){return !!x.status_open;};
var paused=function(x){return !!x.paused_chip;};
var pl=function(n,one,many){return n+' '+(n===1?one:many);};
var today=new Date().toISOString().slice(0,10);
var lic=LIC.filter(function(l){return !(l.expires&&String(l.expires)<today.slice(0,String(l.expires).length));}); /* the map hides expired licences too */

function group(list,key){
  var g={};
  list.forEach(function(x){var k=key(x);var r=g[k]||(g[k]={k:k,n:0,ex:0,te:0,pr:0,op:0,pa:0,other:0});r.n++;if(paused(x))r.pa++;
    var s=ST.filter(function(t){return t[0]===x.stage;})[0];if(s)r[s[1]]++;else r.other++;if(open(x))r.op++;});
  return Object.keys(g).map(function(k){return g[k];}).sort(function(a,b){return b.n-a.n||b.ex-a.ex||(a.k<b.k?-1:1);});
}
function bars(rows,label,max){
  return '<div class="pb" role="list">'+rows.map(function(r){
    var segs=ST.map(function(t){var v=r[t[1]];return v?'<span class="s '+t[1]+'" style="width:'+(100*v/max)+'%" title="'+esc(t[0]+': '+v)+'"></span>':'';}).join('');
    var aria=label(r)+': '+r.n+' active, '+ST.map(function(t){return r[t[1]]+' '+t[0].toLowerCase();}).join(', ');
    var notes=[];if(r.op)notes.push(r.op+' status open');if(r.pa)notes.push(r.pa+' paused');if(r.other)notes.push(r.other+' other stage');if(notes.length)aria+='; '+notes.join(', ');
    return '<div class="pr-row" role="listitem" aria-label="'+esc(aria)+'"><span class="pr-l">'+esc(label(r))+(notes.length?'<small aria-hidden="true">'+esc(notes.join(', '))+'</small>':'')+'</span><span class="pr-b" aria-hidden="true">'+segs+'</span><span class="pr-n" aria-hidden="true">'+r.n+'</span></div>';
  }).join('')+'</div>';
}
function table(rows,label,first,extra){
  var h='<table class="tl-t"><thead><tr><th>'+first+'</th>'+ST.map(function(t){return '<th class="n">'+t[0]+'</th>';}).join('')+'<th class="n">Total</th><th class="n">Status open</th>'+(extra?'<th class="n">'+extra.h+'</th>':'')+'</tr></thead><tbody>';
  rows.forEach(function(r){h+='<tr><td>'+esc(label(r))+'</td>'+ST.map(function(t){return '<td class="n">'+r[t[1]]+'</td>';}).join('')+'<td class="n"><b>'+r.n+'</b></td><td class="n">'+(r.op||'')+'</td>'+(extra?'<td class="n">'+extra.v(r)+'</td>':'')+'</tr>';});
  return h+'</tbody></table>';
}

/* header */
var byC=group(ACT,cc),nC=byC.length,nEx=ACT.filter(function(x){return x.stage==='In execution';}).length;
var nOp=ACT.filter(open).length;
$('hstat').textContent=pl(ACT.length,'active project','active projects')+' in '+pl(nC,'country','countries')+', '+nEx+' of them in execution'+(nOp?'; '+nOp+' of the '+ACT.length+' carry the map\'s label “Status open, not verified”.':'.');
$('cty-list').textContent=byC.map(function(r){return cname(r.k);}).sort().join(', ');

/* by country */
var isLic=function(l){return l.kind==='Exploration licence'||l.kind==='Start licence (applied for)';};
var licBy={};lic.filter(isLic).forEach(function(l){var c=l.country||'DE';licBy[c]=(licBy[c]||0)+1;});
var maxC=Math.max.apply(null,byC.map(function(r){return r.n;}));
$('c-c').innerHTML=bars(byC,function(r){return cname(r.k);},maxC);
$('t-c').innerHTML=table(byC,function(r){return cname(r.k);},'Country',{h:'Licence fields',v:function(r){return licBy[r.k]||'';}});

/* Germany by region */
var DE=ACT.filter(function(x){return cc(x)==='DE';});
var byR=group(DE,region),maxR=Math.max.apply(null,byR.map(function(r){return r.n;}));
$('c-r').innerHTML=bars(byR,function(r){return r.k;},maxR);
$('t-r').innerHTML=table(byR,function(r){return r.k;},'Region');
$('r-sub').textContent=pl(DE.length,'active project','active projects')+' in Germany.';

/* licence fields */
var deL=lic.filter(function(l){return (l.country||'DE')==='DE'&&l.kind==='Exploration licence';}).length;
var nlL=lic.filter(function(l){return l.country==='NL'&&l.kind==='Start licence (applied for)';}).length;
$('l-de').textContent=deL;$('l-nl').textContent=nlL;

/* dated next steps */
var byId={};ACT.forEach(function(x){byId[x.id]=x;});
var month=today.slice(0,7);
var ok=PIPE.filter(function(e){var x=byId[e.id];return x&&String(x.status_line||'').indexOf(e.q)>=0&&!(e.u&&month>e.u);});
function mark(line,q){var i=line.indexOf(q);return esc(line.slice(0,i))+'<mark>'+esc(q)+'</mark>'+esc(line.slice(i+q.length));}
function list(kind,el){
  var items=ok.filter(function(e){return e.k===kind;}).sort(function(a,b){return a.y-b.y||a.o-b.o;});
  if(!items.length){$(el).innerHTML='<p class="sub2">No dated entry at the moment.</p>';return 0;}
  var h='',y=0;
  items.forEach(function(e){
    var x=byId[e.id];
    if(e.y!==y){if(y)h+='</ol>';y=e.y;h+='<h4 class="py">'+y+'</h4><ol class="pl">';}
    var where=cc(x)==='DE'?region(x):cname(cc(x));
    h+='<li><span class="pw">'+esc(e.w)+'</span><div><a class="pn" href="'+esc(x.page||'/map/')+'">'+esc(x.name)+'</a> <span class="pc">'+esc(where)+' · '+esc(x.stage)+'</span>'+
      '<details><summary>Status on the map</summary><p>'+mark(String(x.status_line),e.q)+'</p><p class="pc">Checked '+esc(x.checked||'')+(x.source_url?' · <a href="'+esc(x.source_url)+'" target="_blank" rel="noopener">'+esc(x.source_name||'Source')+'</a>':'')+'</p></details></div></li>';
  });
  $(el).innerHTML=h+'</ol>';return items.length;
}
var nD=list('drill','m-d'),nH=list('heat','m-h');
$('m-sub').textContent=pl(nD,'drilling start','drilling starts')+' and '+pl(nH,'heat start or commissioning','heat starts or commissionings')+' with a date in 2027 or 2028.';
})();
