/* SpudSignal briefing: builds the PDF in the browser with jsPDF (MIT, assets/vendor). No server involved. */
(function(){
var QR=["111111100001001011111001001111111","100000100011010110001100001000001","101110101001100110011111101011101","101110101010000111010010101011101","101110101110000011111001001011101","100000101110001110001100101000001","111111101010101010101010101111111","000000001111000100011111000000000","101111100111011111110010001111100","100000001000100010111001001101101","111101101100100110001010111010110","010111000111000010010100010011111","111110100100100011001010110011000","011111001010000011101101001101011","111011101001111111001010011001010","001001001100101110001110011001100","111111101001101011010010110111001","011100001000001000111101011101111","011111101010111110000010000110110","001011010001101010111110001111111","111000101101100011010000110111011","111111000000001001111001011001101","100010100011111110000010000011110","100011011000011110001100111101110","101111100010000001000011111111011","000000001101000001110101100010110","111111100011110100100011101010110","100000101000110100001101100011110","101110101000001101011010111111011","101110101101010010011110110010111","101110101011001110101100111100000","100000100111000110001110000011100","111111101111011111000011101100010"];
var NAVY=[15,42,61],ORANGE=[233,120,40],GREY=[74,96,114],LINE=[200,210,220],SOFT=[244,246,248],YEL=[242,194,48];
var ready=null;
function script(src){return new Promise(function(ok,no){var s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=function(){no(new Error('load '+src))};document.head.appendChild(s)})}
function b64(buf){var b=new Uint8Array(buf),s='',i;for(i=0;i<b.length;i+=0x8000)s+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(s)}
function font(u){return fetch(u).then(function(r){if(!r.ok)throw new Error('font '+u);return r.arrayBuffer()}).then(b64)}
function load(){if(!ready){ready=Promise.all([window.jspdf?Promise.resolve():script('/assets/vendor/jspdf.umd.min.js'),font('/assets/fonts/DejaVuSans-briefing.ttf'),font('/assets/fonts/DejaVuSans-Bold-briefing.ttf')]).then(function(r){return{n:r[1],b:r[2]}});ready.catch(function(){ready=null})}return ready}
function ok(c){return(c>=0x20&&c<=0x7e)||(c>=0xa0&&c<=0x17f)||(c>=0x218&&c<=0x21b)||(c>=0x2010&&c<=0x2015)||(c>=0x2018&&c<=0x201e)||c===0x2022||c===0x2026||c===0x20ac||c===0x2192}
function clean(s){s=String(s==null?'':s).replace(/[­​]/g,'').replace(/\s+/g,' ');var o='',i,ch,d;for(i=0;i<s.length;i++){ch=s.charAt(i);if(ok(s.charCodeAt(i))){o+=ch;continue}d=ch.normalize?ch.normalize('NFKD').replace(/[̀-ͯ]/g,''):'';o+=(d&&d.split('').every(function(x){return ok(x.charCodeAt(0))}))?d:'?'}return o}
function build(fonts,ps,mode,o){
 var J=window.jspdf.jsPDF,doc=new J({unit:'mm',format:'a4',compress:true}),W=210,H=297,M=14,R=W-M,CW=R-M,BOT=H-16,short=mode==='short',y=0;
 doc.addFileToVFS('dv.ttf',fonts.n);doc.addFont('dv.ttf','dv','normal');doc.addFileToVFS('dvb.ttf',fonts.b);doc.addFont('dvb.ttf','dv','bold');
 doc.setProperties({title:'SpudSignal project briefing, '+o.date,author:'SpudSignal',subject:'Deep geothermal projects',creator:'spudsignal.com/briefing'});
 function f(size,bold,col){doc.setFont('dv',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor.apply(doc,col||NAVY)}
 function lh(size,k){return size*0.3528*(k||1.38)}
 /* text block; returns y after the block. draw=false only measures. */
 function T(s,x,yy,w,size,opt){opt=opt||{};f(size,opt.bold,opt.col);var ls=doc.splitTextToSize(clean(s),w),h=lh(size,opt.k),i;
  if(opt.draw!==false)for(i=0;i<ls.length;i++){var by=yy+i*h+size*0.3528*0.8;doc.text(ls[i],x,by);if(opt.url){var tw=doc.getTextWidth(ls[i]);doc.link(x,yy+i*h,tw,h,{url:opt.url});if(opt.ul){doc.setDrawColor.apply(doc,opt.col||NAVY);doc.setLineWidth(0.15);doc.line(x,by+0.6,x+tw,by+0.6)}}}
  return yy+ls.length*h}
 function head(){f(6.5,true,NAVY);doc.setCharSpace(0.25);doc.text('SPUDSIGNAL',M,10);var w=doc.getTextWidth('SPUDSIGNAL')+0.25*10;f(6.5,false,GREY);doc.text(clean('  PROJECT BRIEFING  ·  '+o.date.toUpperCase()+'  ·  SPUDSIGNAL.COM'),M+w,10);doc.setCharSpace(0);doc.setDrawColor.apply(doc,LINE);doc.setLineWidth(0.2);doc.line(M,12,R,12);doc.link(M,6,CW,6,{url:'https://spudsignal.com/?utm_source=briefing&utm_medium=pdf'});y=16}
 function page(){doc.addPage();head()}
 function chip(p,yy,draw){var t=clean(p.stage).toUpperCase(),s=short?5.5:6.5;f(s,true);doc.setCharSpace(0.15);var w=doc.getTextWidth(t)+0.15*t.length+(short?3:4),h=short?3.4:4.2,x=R-w,ex=p.stage==='In execution',te=p.stage==='In tender';
  if(draw){doc.setDrawColor.apply(doc,NAVY);doc.setLineWidth(0.35);doc.setFillColor.apply(doc,ex?NAVY:te?YEL:[255,255,255]);doc.roundedRect(x,yy,w,h,0.8,0.8,'FD');doc.setTextColor.apply(doc,ex?[255,255,255]:NAVY);doc.text(t,x+(short?1.5:2),yy+h-(short?1.0:1.25))}
  doc.setCharSpace(0);return w}
 function flags(p){var a=[];if(p.status_open||p.status_label)a.push(p.status_label||'Status open, not verified');if(p.paused_chip)a.push(p.paused_chip);return a.join(' · ')}
 function entry(p,i,yy,draw){var d={draw:draw},ss=o.srcs(p),ck=o.fd(p.checked),ch=o.fd(p.changed),num=(i+1)+'',fl=flags(p),pg=p.page&&p.page.charAt(0)==='/'?'spudsignal.com'+p.page:'',pu=pg?'https://'+pg+'?utm_source=briefing&utm_medium=pdf':'';
  if(draw){doc.setDrawColor.apply(doc,LINE);doc.setLineWidth(0.2);doc.line(M,yy,R,yy)}
  yy+=short?2.2:4.5;var ts=short?9:12.5;f(ts,true,ORANGE);var nw=doc.getTextWidth(num)+(short?1.5:2);if(draw)doc.text(num,M,yy+ts*0.3528*0.8);
  var cw=chip(p,yy+(short?0.2:0.4),draw),name=short?p.name+'  ·  '+o.cn(p):p.name;
  yy=T(name,M+nw,yy,CW-nw-cw-3,ts,{bold:true,draw:draw,k:1.25});
  if(short){if(fl)yy=T(fl,M,yy+0.4,CW,6.5,{bold:true,col:GREY,draw:draw});
   yy=T(p.status_line,M,yy+0.6,CW,7.6,d);var x=M,yb=yy+0.5,part;f(6.5,false,GREY);
   if(ss.length){if(draw)doc.text('Source: ',x,yb+6.5*0.3528*0.8);x+=doc.getTextWidth('Source: ');var sn=clean(ss[0].name||ss[0].url);f(6.5,false,NAVY);var mw=CW-(x-M)-2;if(doc.getTextWidth(sn)>mw)sn=doc.splitTextToSize(sn,mw-3)[0]+'…';T(sn,x,yb,CW,6.5,{draw:draw,url:ss[0].url,ul:true});x+=doc.getTextWidth(sn);f(6.5,false,GREY);part=(ss.length>1?' and '+(ss.length-1)+' more':'')+(ck?'  ·  Checked '+ck:'');if(x+doc.getTextWidth(part)>R){yb+=lh(6.5);x=M;part=part.replace(/^\s+·\s+/,'')}if(draw&&part)doc.text(clean(part),x,yb+6.5*0.3528*0.8);yb+=lh(6.5)}
   if(pg)yb=T(pg,M,yb,CW,6.5,{draw:draw,url:pu,ul:true});
   return yb+1.6}
  yy=T(o.cn(p)+(ck?'  ·  Last checked at source: '+ck:'')+(ch?'  ·  Status changed: '+ch:''),M,yy+0.8,CW,8,{col:GREY,draw:draw});
  if(fl)yy=T(fl,M,yy+1,CW,7.5,{bold:true,col:GREY,draw:draw});
  yy=T(p.status_line,M,yy+1.6,CW,10,{draw:draw,k:1.45});
  if(ss.length){yy+=2;f(6.5,false,GREY);if(draw){doc.setCharSpace(0.3);doc.text('SOURCES',M,yy+2);doc.setCharSpace(0)}yy+=3.6;
   ss.forEach(function(s){if(draw){doc.setFillColor.apply(doc,NAVY);doc.circle(M+1.2,yy+1.6,0.45,'F')}yy=T(s.name||s.url,M+3.5,yy,CW-3.5,8.5,{draw:draw,url:s.url,ul:true});yy=T(s.url,M+3.5,yy,CW-3.5,6.5,{col:GREY,draw:draw,url:s.url})+0.9})}
  if(pg){yy+=1;f(8.5,false,NAVY);var lab='Full entry with updates: ';if(draw)doc.text(lab,M,yy+8.5*0.3528*0.8);var lw=doc.getTextWidth(lab);yy=T(pg,M+lw,yy,CW-lw,8.5,{bold:true,draw:draw,url:pu,ul:true})}
  return yy+(short?0:4)}
 /* cover */
 head();var ch=short?22:40,q=short?15:25,n=ps.length,qx=R-q-(short?4:6),qy=y+(short?3.5:5),m=QR.length,cell=(q-2)/m,r,c,run,ttl='Deep geothermal: '+n+' selected project'+(n>1?'s':''),tsz=short?13:19;
 f(tsz,true);var extra=(doc.splitTextToSize(ttl,qx-M-(short?8:12)).length-1);ch+=extra*lh(tsz,1.2);f(short?6.5:8.5,false);ch+=(doc.splitTextToSize('As of '+o.date+'. Built from public sources. Each entry shows its sources and the date it was last checked.',qx-M-(short?8:12)).length-1)*lh(short?6.5:8.5)*(short?1:0.6);
 doc.setFillColor.apply(doc,NAVY);doc.rect(M,y,CW,ch,'F');doc.setFillColor.apply(doc,ORANGE);doc.rect(M,y+ch,CW,1.4,'F');
 doc.setFillColor(255,255,255);doc.roundedRect(qx,qy,q,q,1,1,'F');doc.setFillColor.apply(doc,NAVY);
 for(r=0;r<m;r++)for(c=0;c<m;c++)if(QR[r].charAt(c)==='1'){run=1;while(c+run<m&&QR[r].charAt(c+run)==='1')run++;doc.rect(qx+1+c*cell,qy+1+r*cell,run*cell+0.02,cell+0.02,'F');c+=run-1}
 doc.link(qx,qy,q,q,{url:'https://spudsignal.com/map/?utm_source=briefing&utm_medium=qr'});
 var tw=qx-M-(short?8:12),tx=M+(short?5:7),ty=y+(short?3.5:6);
 f(short?9:11,true,[255,255,255]);doc.text('SpudSignal',tx,ty+3);
 if(!short){f(6,false,[213,222,230]);doc.text('Live map and updates:',qx+q/2,qy+q+3,{align:'center'});doc.text('spudsignal.com',qx+q/2,qy+q+5.6,{align:'center'})}
 ty+=short?5:8;f(6.5,false,[244,178,126]);doc.setCharSpace(0.4);doc.text('PROJECT BRIEFING',tx,ty+2);doc.setCharSpace(0);ty+=short?3.2:4.5;
 ty=T(ttl,tx,ty,tw,tsz,{bold:true,col:[255,255,255],k:1.2});
 T('As of '+o.date+'. Built from public sources. Each entry shows its sources and the date it was last checked.',tx,ty+(short?0.6:1.5),tw,short?6.5:8.5,{col:[213,222,230]});
 y+=ch+1.4+(short?2.5:5);
 if(!short){var half=Math.ceil(n/2),colw=(CW-8)/2,y0=y,ymax=y;ps.forEach(function(p,i){if(i===half)y=y0;y=T((i+1)+'. '+p.name+' ('+o.cn(p)+')',i<half?M:M+colw+8,y,colw,8.5,{k:1.4})+0.5;if(y>ymax)ymax=y});y=ymax+3}
 ps.forEach(function(p,i){var end=entry(p,i,y,false);if(end>BOT&&y>20){page();}y=entry(p,i,y,true)});
 /* closing box */
 var es=short?6.5:8,bw=CW-8,h1,h2;f(es,false);h1=doc.splitTextToSize(clean(o.end1),bw).length*lh(es);h2=doc.splitTextToSize(clean(o.end2),bw).length*lh(es-1.2);var bh=h1+h2+6;
 y+=short?1:2;if(y+bh>BOT)page();doc.setFillColor.apply(doc,SOFT);doc.rect(M,y,CW,bh,'F');doc.setFillColor.apply(doc,ORANGE);doc.rect(M,y,1.2,bh,'F');
 var yy=T(o.end1,M+5,y+2.2,bw,es,{});doc.link(M,y,CW,yy-y,{url:'https://spudsignal.com/?utm_source=briefing&utm_medium=pdf'});T(o.end2,M+5,yy+1.4,bw,es-1.2,{col:GREY});
 var N=doc.getNumberOfPages(),k;for(k=1;k<=N;k++){doc.setPage(k);f(6.5,false,GREY);doc.text('spudsignal.com',M,H-8);doc.text(k+' / '+N,R,H-8,{align:'right'})}
 return doc.output('blob')}
window.SSBriefingPDF={load:load,build:function(ps,mode,o){return load().then(function(fonts){return build(fonts,ps,mode,o)})}};
})();
