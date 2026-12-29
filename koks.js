/* Dzimtas koks. Šeit ir tikai kods; visi vārdi, gadi un bildes ir šifrētajā kniga.enc. */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
function data(id,fallback){try{return JSON.parse($(id).textContent)}catch(e){return fallback}}
var UNITS=window.UNITS=data('dati',{g:[]}),FACES=data('portreti',{}),ARCHIVE=data('arhivs',{people:{}});
var L=window.IZKARTOJUMS,WIDE={CW:204,CH:60,MG:28,GG:46,mid:30},TALL={CW:116,CH:124,MG:14,GG:20,mid:36},MAP={CW:204,CH:230,MG:28,GG:46,mid:115},MAPS={CW:204,CH:640,MG:28,GG:46,mid:320},FACE={CW:64,CH:64,MG:12,GG:18,mid:32},D=WIDE,CW,CH,MG;
var G=UNITS.g,BR=UNITS.br||{names:[],n:[],of:{}},MARKS=UNITS.marks||{};
/* katrai dzimtai: kartītes fons, josliņa, krāsa tālskatā */
var TINT=[["#ecf5f7","#6390be","#96bfe9","#c6d8e6"],["#edf7e6","#689b6f","#9ac8a0","#c9ddc0"],["#ffefe6","#ba786f","#e7a9a0","#f1cdc0"],["#f9f0f7","#987fb6","#c6afe2","#dfd0e2"],["#e7f8f1","#439d99","#7fcac7","#bbded4"],["#ffeef1","#b27798","#dea8c6","#ecccd3"],["#f6f5df","#8f9152","#bdbf87","#dbd8b3"],["#e7f7f7","#4a98b1","#83c6dd","#bddcdf"],["#fff0e1","#b37f57","#e0af8b","#edd0b5"],["#f2f2f7","#8087c0","#afb6eb","#d3d3e7"],["#e9f8eb","#539d82","#8acbb1","#c0dec9"],["#f2f6e2","#7d965d","#adc491","#d2dbb8"]];

/* ---------- cilvēki un radniecība ---------- */
var byId={},P=new Map(),parents=new Map(),children=new Map(),partners=new Map(),families=[];
function link(map,a,b){if(!a||!b||a===b)return;if(!map.has(a))map.set(a,new Set());map.get(a).add(b)}
G.forEach(function(g){
 byId[g.i]=g;g.n=1;P.set(g.c.id,{p:g.c,g:g.i,s:0});
 g.u.forEach(function(u){if(u.sp){u.s=g.n++;P.set(u.sp.id,{p:u.sp,g:g.i,s:u.s})}else u.s=0});
});
function family(key,ps,ks){
 ps=ps.filter(function(id){return P.has(id)});ks=ks.filter(function(id){return P.has(id)});
 if(!ps.length||(ps.length<2&&!ks.length))return;
 families.push({key:key,parents:ps,kids:ks});
 ks.forEach(function(k){ps.forEach(function(p){link(parents,k,p);link(children,p,k)})});
 if(ps.length===2){link(partners,ps[0],ps[1]);link(partners,ps[1],ps[0])}
}
G.forEach(function(g){g.u.forEach(function(u,j){family(g.i+':'+j,u.sp?[g.c.id,u.sp.id]:[g.c.id],u.k.map(function(k){return k.id}))})});
(UNITS.extra||[]).forEach(function(f,j){family('x:'+j,f.parents,f.children.filter(function(k){return !parents.has(k)}))});
/* Radi, kuru precīza radniecība vēl nav zināma: raustīta saite starp divām kartītēm. */
var SOFT=(UNITS.rad||[]).filter(function(r){return P.has(r.a)&&P.has(r.b)}),soft=new Map(),softHost={},softGap={};
SOFT.forEach(function(r){link(soft,r.a,r.b);link(soft,r.b,r.a);softHost[P.get(r.b).g]=P.get(r.a).g;softGap[P.get(r.a).g]=1});
function nameOf(id){var v=P.get(id);return v&&v.p.n||'Vārds nav norādīts'}
function walk(id,map){var seen=new Set(),next=[id];for(var i=0;i<next.length;i++)(map.get(next[i])||[]).forEach(function(x){if(!seen.has(x)&&x!==id){seen.add(x);next.push(x)}});return seen}

/* Paaudzes: vecāki vienmēr rindu augstāk. Ja jauni dati to pārkāpj, rindas pārrēķina. */
(function(){
 var up={},ok=true;G.forEach(function(g){up[g.i]=new Set()});
 families.forEach(function(f){f.kids.forEach(function(k){f.parents.forEach(function(p){var a=P.get(p).g,b=P.get(k).g;if(a!==b){up[b].add(a);if(byId[a].gen>=byId[b].gen)ok=false}})})});
 if(ok)return;
 for(var n=0,moved=true;moved&&n<G.length;n++){moved=false;G.forEach(function(g){up[g.i].forEach(function(a){if(byId[a].gen>=g.gen){g.gen=byId[a].gen+1;moved=true}})})}
})();
var MAXG=G.reduce(function(n,g){return Math.max(n,g.gen)},0);
var prim={},kids={},hiddenCount={};
G.forEach(function(g){kids[g.i]=[];prim[g.i]=-1});
// Zars pieder galvenā cilvēka vecākiem; ja tie nav zināmi — partnera vecākiem.
G.forEach(function(g){var p=-1;[g.c].concat(g.u.map(function(u){return u.sp}).filter(Boolean)).forEach(function(c){(parents.get(c.id)||[]).forEach(function(id){var q=P.get(id).g;if(p<0&&q!==g.i)p=q})});if(p>=0){prim[g.i]=p;kids[p].push(g.i)}});
(function count(){function c(i){return kids[i].reduce(function(n,k){return n+byId[k].n+c(k)},0)}G.forEach(function(g){hiddenCount[g.i]=c(g.i)})})();

/* ---------- stāvoklis ---------- */
var KEY='dzg-es',mode='mine',me=null,vp=null,col={},hits=[],curHit=-1,hitIds=new Set(),before=null,colours=true;
var up=new Set(),down=new Set(),sibs=new Set(),kin=new Set();
function store(v){try{v?localStorage.setItem(KEY,v):localStorage.removeItem(KEY)}catch(e){}}
function stored(){try{return localStorage.getItem(KEY)}catch(e){return null}}
function onLine(id){return id===vp||up.has(id)||down.has(id)}
/* Mans ciltskoks: senči, brāļi un māsas (arī pusbrāļi un pusmāsas), partneri, bērni, mazbērni un tālāk. */
function setPerson(id){
 vp=id;up=id?walk(id,parents):new Set();down=id?walk(id,children):new Set();sibs=new Set();kin=new Set(up);if(!id)return;kin.add(id);
 var mine=parents.get(id)||new Set();
 families.forEach(function(f){
  var family=f.kids.length&&f.parents.some(function(p){return mine.has(p)}),own=f.parents.some(function(p){return p===id||down.has(p)});
  if(family)f.kids.forEach(function(k){if(k!==id)sibs.add(k)});
  if(family||own)f.parents.concat(f.kids).forEach(function(x){kin.add(x)});
 });
 // Ja redzams bērns un viens no vecākiem (radinieku laulības), rāda arī otru.
 for(var n=-1;n!==kin.size;){n=kin.size;families.forEach(function(f){var has=function(x){return kin.has(x)};if(f.kids.some(has)&&f.parents.some(has))f.parents.forEach(function(x){kin.add(x)})})}
}
function shownGroup(i){if(softHost[i]!=null)return shownGroup(softHost[i]);var p=prim[i],n=0;while(p>=0&&n++<60){if(col[p])return false;if(softHost[p]!=null)p=softHost[p];p=prim[p]}return true}
function reveal(id){var i=P.get(id).g,n=0;i=prim[i];while(i>=0&&n++<60){col[i]=false;if(softHost[i]!=null)i=softHost[i];i=prim[i]}}

/* ---------- izkārtojums ---------- */
// Vieta rindā ir datos (o). Jaunam cilvēkam bez tās — blakus brālim vai māsai, citādi rindas galā.
function place(i){if(byId[i].o!=null)return byId[i].o;var s=(kids[prim[i]]||[]).filter(function(k){return byId[k].o!=null});return s.length?byId[s[s.length-1]].o+.5:1e6}
var wideOnce=false,X={},rowY=[],PW=1000,PH=1000,PADL=120,PADT=40,ROWS=[],seats={},plan=null;
/* overview: viss koks vienā ekrānā. Savā ciltskokā — portretu plakāts, kopējā — karte ar dzimtu krāsām. */
var overview=false,isMap=false,only=null;
/* Izvēlētā cilvēka kartīte ir lielāka: E katrā sānā, F augšā un apakšā. */
var E=0,F=0;
function big(id){return E>0&&id===vp}
function form(){return overview?(mode==='mine'?FACE:phone()?MAPS:MAP):mode==='mine'&&phone()?TALL:WIDE}
function layout(){
 D=wideOnce?WIDE:form();isMap=D===MAP||D===MAPS;CW=D.CW;CH=D.CH;MG=D.MG;
 var z=!vp||only!=null?[0,0]:D===WIDE?[26,17]:D===TALL?[17,17]:D===FACE?[15,15]:[34,60];E=z[0];F=z[1];
 var use={},rows=[],r;for(r=0;r<=MAXG;r++)rows.push([]);
 seats={};
 if(mode==='mine'){
  var seen=new Set();
  var born=function(id){var m=/^\*?(\d{4})/.exec(P.get(id).p.y||'');return m?+m[1]:null};
  // Grupas kartītes no kreisās: vīrs pirms sievas, citi partneri pie tā paša cilvēka ārpusē.
  var put=function(i,main){
   if(seen.has(i))return;seen.add(i);var g=byId[i],who=[g.c].concat(g.u.map(function(u){return u.sp}).filter(Boolean)).filter(function(p){return kin.has(p.id)}).map(function(p){return P.get(p.id)});
   var c=who.filter(function(v){return v.s===0})[0],rest=who.filter(function(v){return v.s!==0});
   if(c&&rest.length){
    var m=rest.filter(function(v){return v.p.id===main})[0]||rest.slice().sort(function(x,y){return (children.get(y.p.id)||new Set()).size-(children.get(x.p.id)||new Set()).size})[0],o=rest.filter(function(v){return v!==m});
    who=c.p.x==='F'&&m.p.x!=='F'?[m,c].concat(o):o.reverse().concat([c,m]);
   }
   use[i]=who.map(function(v){return v.s});rows[g.gen].push(i);
  };
  var spot=function(id){var v=P.get(id);return use[v.g]?rows[rowOf(id)].indexOf(v.g)*100+use[v.g].indexOf(v.s):1e5};
  // Bērnu secība: vispirms pēc vecāku pāra, tad pēc dzimšanas gada.
  var sorted=function(ids){
   var at={},dated={};ids.forEach(function(k){var v=Array.from(parents.get(k)||[]).filter(function(p){return kin.has(p)});at[k]=v.reduce(function(s,p){return s+spot(p)},0)/(v.length||1);dated[at[k]]=dated[at[k]]!==false&&born(k)!=null});
   return ids.sort(function(a,b){return at[a]-at[b]||(dated[at[a]]?born(a)-born(b):0)||place(P.get(a).g)-place(P.get(b).g)});
  };
  var done=new Set();
  var above=function(id){
   var ps=Array.from(parents.get(id)||[]).sort(function(a,b){return (P.get(a).p.x==='F')-(P.get(b).p.x==='F')});
   ps.forEach(function(p,n){put(P.get(p).g,ps[1-n])});
   ps.sort(function(a,b){return spot(a)-spot(b)}).forEach(function(p){if(!done.has(p)){done.add(p);above(p)}});
  };
  above(vp);
  sibs.forEach(function(k){parents.get(k).forEach(function(p){put(P.get(p).g)})});
  var level=sorted([vp].concat(Array.from(sibs)));level.forEach(function(id){put(P.get(id).g)});
  for(var line=[vp];line.length;){
   var next=[];line.forEach(function(id){families.forEach(function(f){if(f.parents.indexOf(id)<0)return;f.parents.forEach(function(p){put(P.get(p).g)});f.kids.forEach(function(k){if(next.indexOf(k)<0)next.push(k)})})});
   next=sorted(next);next.forEach(function(id){put(P.get(id).g)});line=next;
  }
 }else{
  G.forEach(function(g){if(shownGroup(g.i)){use[g.i]=null;rows[g.gen].push(g.i)}});
  rows.forEach(function(row){row.sort(function(a,b){return place(a)-place(b)||a-b})});
 }
 seats=use;ROWS=rows;
 var w={};rows.forEach(function(row){row.forEach(function(i){w[i]=L.width(use[i]?use[i].length:byId[i].n,D)+(E&&visible(vp)&&P.get(vp).g===i?2*E:0)+(mode==='all'&&softGap[i]&&!isMap?64:0)})});
 function off(id){return inGroup(id)+CW/2}
 var links=[];families.forEach(function(f){
  var ps=f.parents.filter(visible),ks=f.kids.filter(visible);if(!ps.length)return;
  var one=ps.every(function(p){return P.get(p).g===P.get(ps[0]).g});
  ks.forEach(function(k){(one?[ps]:ps.map(function(p){return[p]})).forEach(function(set){
   links.push({k:mode==='mine'&&(k===vp||up.has(k))?60:1,p:P.get(set[0]).g,po:set.reduce(function(s,p){return s+off(p)},0)/set.length,c:P.get(k).g,co:off(k)})})})});
 var res=L.place(rows,links,w,70,D.GG,D===TALL?rowOf(vp):null);X=res.x;plan=routes(res.width);
 PW=PADL*2+res.width;PH=plan.h;
}
function visible(id){var v=P.get(id);if(!v||!(v.g in seats))return false;return !seats[v.g]||seats[v.g].indexOf(v.s)>=0}
function seatOf(id){var v=P.get(id);return L.seat(byId[v.g],v.s,seats[v.g])}
function inGroup(id){var s=seatOf(id),x=s*(CW+MG);if(E&&P.get(id).g===P.get(vp).g&&visible(vp)){var z=seatOf(vp);x+=s<z?0:s===z?E:2*E}return x}
function px0(id){return PADL+X[P.get(id).g]+inGroup(id)}
function leftOf(id){return px0(id)-(big(id)?E:0)}
function rightOf(id){return px0(id)+CW+(big(id)?E:0)}
function topOf(id){return rowY[rowOf(id)]-(big(id)?F:0)}
function endOf(id){return rowY[rowOf(id)]+CH+(big(id)?F:0)}
function rowOf(id){return byId[P.get(id).g].gen}

/* Katrai ģimenei sava līnija; joslās starp rindām tās nekad nesakrīt. */
function routes(span){
 var used=ROWS.filter(function(r){return r.length}).length,i0=inset(),step=0;
 if(overview&&!wideOnce)step=Math.max(D===FACE?46:66,Math.min(D===FACE?210:phone()?3000:1600,(span+2*PADL)*(pw.clientHeight-i0.top-i0.bottom)/Math.max(200,pw.clientWidth-i0.left-i0.right)/used-CH));
 var bands=[],list=[],r;for(r=0;r<=MAXG+1;r++)bands.push({ports:[],lines:[],lanes:[]});
 function port(b,x,lim){var used=bands[b].ports;for(var j=0;j<25;j++){var xx=x+(j?Math.ceil(j/2)*8*(j%2?1:-1):0);if(Math.abs(xx-x)<=(lim||90)&&!used.some(function(v){return Math.abs(v-xx)<7})){used.push(xx);return xx}}used.push(x);return x}
 families.forEach(function(f){
  var ps=f.parents.filter(visible),ks=f.kids.filter(visible);
  if(!ps.length||(ps.length<2&&!ks.length))return;
  var r=Math.max.apply(null,ps.map(rowOf)),t={key:f.key,r:r,ps:ps,ks:ks,drops:[],tips:[]};
  if(ps.length===2){
   var a=px0(ps[0])<px0(ps[1])?ps[0]:ps[1],b=a===ps[0]?ps[1]:ps[0];
   if(P.get(a).g===P.get(b).g&&seatOf(b)-seatOf(a)===1){t.pair={a:a,b:b,x1:rightOf(a),x2:leftOf(b)};if(ks.length)t.drops=[{x:port(r,(t.pair.x1+t.pair.x2)/2,6),mid:true}]}
  }
  if(!t.pair)t.drops=ps.map(function(p){return{x:port(r,px0(p)+CW/2),id:p}});
  list.push(t);
 });
 list.forEach(function(t){
  t.ks.forEach(function(k){
   var x=px0(k),c=x+CW/2,d=t.drops[0].x,b=rowOf(k)-1;
   if(t.ks.length===1&&t.drops.length===1&&b===t.r&&Math.abs(d-c)<CW/2-(D===TALL?16:22)&&!bands[b].ports.some(function(v){return v!==d&&Math.abs(v-d)<7})){t.tips.push({id:k,x:d,b:b});return}
   // gandrīz taisnu līniju iztaisno, lai nebūtu sīka lūzuma
   if(t.drops.length===1&&b===t.r&&Math.abs(d-c)<16&&!t.tips.some(function(v){return v.x===d})&&!bands[b].ports.some(function(v){return v!==d&&Math.abs(v-d)<7})){t.tips.push({id:k,x:d,b:b});return}
   t.tips.push({id:k,x:port(b,c,CW/2-14),b:b});
  });
  var xs=t.drops.concat(t.tips).map(function(v){return v.x});
  if(xs.length){t.lo=Math.min.apply(null,xs);t.hi=Math.max.apply(null,xs);if(t.hi-t.lo>.5||t.drops.length>1){bands[t.r].lines.push(t);t.bus=true}}
 });
 var y=PADT;
 for(r=0;r<=MAXG;r++){
  var b=bands[r],f=E&&visible(vp)&&rowOf(vp)===r?F:0;y+=f;rowY[r]=y;if(!ROWS[r].length&&!b.lines.length)continue;
  b.lines.sort(function(p,q){return (p.hi-p.lo)-(q.hi-q.lo)});
  b.lanes=[];b.lines.forEach(function(t){
   var n=0;while(b.lanes[n]&&b.lanes[n].some(function(v){return v.lo<t.hi+14&&v.hi>t.lo-14}))n++;
   (b.lanes[n]=b.lanes[n]||[]).push(t);t.lane=n});
  var gap=Math.max(step||(mode==='mine'?72:66),48+b.lanes.length*11),apart=isMap?Math.min(130,(gap-90)/b.lanes.length):11;
  b.lines.forEach(function(t){t.y=y+CH+f+(isMap?45:D===FACE?16:24)+t.lane*apart});
  y+=CH+f+gap;
 }
 return{list:list,h:y+20,bands:bands};
}

/* ---------- zīmēšana ---------- */
var svg=$('psvg'),gut=$('gut'),pw=$('pwrap'),nodes=new Map();
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')}
var pen=document.createElement('canvas').getContext('2d'),font=getComputedStyle(document.body).fontFamily,textCache={};
function wide(t,size,bold){pen.font=(bold?'600 ':'')+size+'px '+font;return pen.measureText(t).width}
function fitName(name,room,sizes){
 var k=name+'|'+room+'|'+(sizes?sizes[0]:0);if(textCache[k])return textCache[k];
 var out=null;sizes=sizes||[14.4,13.2,12.2];
 for(var i=0;i<sizes.length&&!out;i++){
  var s=sizes[i];if(wide(name,s,true)<=room){out={s:s,l:[name]};break}
  var words=name.split(' '),a='';while(words.length&&wide((a?a+' ':'')+words[0],s,true)<=room)a+=(a?' ':'')+words.shift();
  var rest=words.join(' ');if(a&&wide(rest,s,true)<=room)out={s:s,l:[a,rest]};
  else if(i===sizes.length-1){while(rest.length>2&&wide(rest+'…',s,true)>room)rest=rest.slice(0,-1);out={s:s,l:a?[a,rest.trim()+'…']:[rest.trim()+'…']}}
 }
 return textCache[k]=out;
}
function split(p){var m=/^(.*?)\s*\((dz\.\s*[^)]+)\)\s*$/.exec(p.n||'');return{name:(m?m[1]:p.n)||'Vārds nav norādīts',maiden:m?'('+m[2]+')':''}}
function cardSvg(id,exporting){
 var v=P.get(id),p=v.p,x=px0(id),y=rowY[rowOf(id)],t=split(p),face=FACES[id],b=BR.of[id],mk=MARKS[id]||0;
 if(big(id)&&!isMap&&D!==FACE)return selfCard(id,p,t,face,b,exporting);
 if(D===TALL)return tallCard(id,p,x,y,t,face,b,mk);
 if(isMap||D===FACE){
  var bx=leftOf(id),by=topOf(id),bw=rightOf(id)-bx,bh=endOf(id)-by;
  return '<g class="card'+(only!=null&&b!==only?' dim':id===vp?' home':'')+(onLine(id)?' line':'')+(b!=null&&colours?' b'+b:'')+'" role="button" tabindex="0" aria-label="'+esc(p.n||'Vārds nav norādīts')+'" data-id="'+esc(id)+'">'+(big(id)&&D===FACE?'<circle cx="'+(x+32)+'" cy="'+(y+32)+'" r="'+(37+E)+'" fill="#d9a93a" opacity=".25"/>':'')+'<rect class="cbg" x="'+bx+'" y="'+by+'" width="'+bw+'" height="'+bh+'" rx="'+(isMap?34:32)+'"/>'+(D===FACE?faceSvg(id,x+32,y+32,big(id)?30+E:30,face):'')+'<title>'+esc(p.n||'Vārds nav norādīts')+(p.y?' · '+esc(p.y):'')+'</title></g>';
 }
 var left=face?66:19,room=CW-left-12,n=fitName(t.name,room-(mk&&!exporting?((mk&2?13:0)+(mk&1&&!face?15:0)+(mk&4?17:0)):0)),rows=n.l.map(function(s){return['cn',s,n.s]});
 if(n.l.length>1){var both=[t.maiden,p.y].filter(Boolean).join(' · ');if(both)rows.push(['cd',both,wide(both,11.8)>room?10.4:11.8])}
 else{if(t.maiden)rows.push(['cd',t.maiden,wide(t.maiden,11.8)>room?10.6:11.8]);if(p.y)rows.push(['cd',p.y,11.8])}
 var lh=rows.length>2?16:17,top=y+CH/2-(rows.length-1)*lh/2+4.4;
 var cls='card'+(id===vp?' home':'')+(onLine(id)&&!exporting?' line':'')+(b!=null&&colours?' b'+b:'');
 var s='<g class="'+cls+'"'+(exporting?'':' role="button" tabindex="0" aria-label="'+esc(p.n||'Vārds nav norādīts')+(p.y?', '+esc(p.y.replace('*','dzimis ')):'')+'" data-id="'+esc(id)+'"')+'>';
 s+='<rect class="cbg" x="'+x+'" y="'+y+'" width="'+CW+'" height="'+CH+'" rx="9"/><rect class="band" x="'+(x+6)+'" y="'+(y+10)+'" width="4" height="'+(CH-20)+'" rx="2"/>';
 if(face)s+='<image href="'+face+'" x="'+(x+16)+'" y="'+(y+9)+'" width="42" height="42"/><circle class="ring" cx="'+(x+37)+'" cy="'+(y+30)+'" r="21"/>';
 rows.forEach(function(q,i){s+='<text class="'+q[0]+'" x="'+(x+left)+'" y="'+(top+i*lh).toFixed(1)+'" font-size="'+q[2]+'"'+(q[0]==='cd'?' style="font-size:'+q[2]+'px"':'')+'>'+esc(q[1])+'</text>'});
 if(mk&&!exporting){
  var mx=x+CW-10,my=y+10;
  if(mk&2){mx-=9;s+='<path class="mk" d="M'+mx+' '+my+'h9M'+mx+' '+(my+3.5)+'h9M'+mx+' '+(my+7)+'h6"/>';mx-=4}
  if(mk&1&&!face){mx-=12;s+='<path class="mk" d="M'+mx+' '+(my-1)+'h12v9.5h-12zM'+mx+' '+(my+6.5)+'l3.6-3.6 2.8 2.8 2-2 3.6 3.4"/>';mx-=4}
  if(mk&4)s+=bookMark(mx-13,my-1);
 }
 return s+'</g>';
}
/* Izvēlētais cilvēks: lielāka kartīte, zelta rāmis, auseklis; savā kokā arī uzraksts. */
function selfCard(id,p,t,face,b,exporting){
 var x=leftOf(id),y=topOf(id),W=rightOf(id)-x,H=endOf(id)-y,cx=x+W/2,up1=D===TALL,s,r=up1?37:32,ax=up1?cx:x+17+r,ay=up1?y+14+r:y+H/2,left=up1?cx:ax+r+14,room=up1?W-18:x+W-left-14;
 var n=fitName(t.name,room,up1?[17,15.5,14,12.8]:[19,17.5,16,14.4]),rows=n.l.map(function(q){return['cn',q,n.s]}),meta=up1?12:13;
 if(n.l.length>1){var both=[t.maiden,p.y].filter(Boolean).join(' · ');if(both)rows.push(['cd',both,wide(both,meta)>room?meta-1.6:meta])}
 else{if(t.maiden)rows.push(['cd',t.maiden,meta]);if(p.y)rows.push(['cd',p.y,meta])}
 var lh=up1?16.5:19,top=up1?ay+r+18+(3-rows.length)*5:y+H/2-(rows.length-1)*lh/2+5.5;
 s='<g class="card home'+(exporting?'':' line')+(b!=null&&colours?' b'+b:'')+'"'+(exporting?'':' role="button" tabindex="0" aria-label="'+esc(p.n||'Vārds nav norādīts')+(id===me?', tas esi tu':'')+'" data-id="'+esc(id)+'"')+'>';
 s+='<rect x="'+(x-8)+'" y="'+(y-8)+'" width="'+(W+16)+'" height="'+(H+16)+'" rx="22" fill="#d9a93a" opacity=".22"/><rect class="cbg" x="'+x+'" y="'+y+'" width="'+W+'" height="'+H+'" rx="15"/><rect x="'+(x+5)+'" y="'+(y+5)+'" width="'+(W-10)+'" height="'+(H-10)+'" rx="11" fill="none" stroke="#b07d1f" stroke-width=".9" opacity=".6"/>';
 s+='<path transform="translate('+(x+W-28)+' '+(y+9)+') scale(.42)" d="M23 4 L26.2 18.6 L41 15.4 L29.4 23 L41 30.6 L26.2 27.4 L23 42 L19.8 27.4 L5 30.6 L16.6 23 L5 15.4 L19.8 18.6 Z" fill="#b07d1f"/>';
 s+=faceSvg(id,ax,ay,r,face);
 rows.forEach(function(q,i){s+='<text class="'+q[0]+'" x="'+left+'" y="'+(top+i*lh).toFixed(1)+'"'+(up1?' text-anchor="middle"':'')+' font-size="'+q[2]+'"'+(q[0]==='cd'?' style="font-size:'+q[2]+'px"':'')+'>'+esc(q[1])+'</text>'});
 if(id===me&&!exporting){var say='Tas esi tu',w=wide(say,12,true)+24;s+='<rect x="'+(cx-w/2)+'" y="'+(y+H-10)+'" width="'+w+'" height="21" rx="10.5" fill="#8f6212"/><text x="'+cx+'" y="'+(y+H+4.8)+'" text-anchor="middle" font-size="12" font-weight="600" fill="#fff8e8">'+say+'</text>'}
 return s+'</g>';
}
/* Atvērta grāmata: cilvēks ir kaut ko sarakstījis. */
function bookMark(x,y){return '<path class="mk" d="M'+(x+6.5)+' '+(y+2)+'c-1.8-1.3-4-1.5-6.5-1.2v8c2.5-.3 4.700-.1 6.5 1.2 1.8-1.3 4-1.5 6.5-1.2v-8c-2.5-.3-4.700-.1-6.5 1.2v8"/>'}
function faceSvg(id,cx,cy,r,face){
 return (face?'<image href="'+face+'" x="'+(cx-r)+'" y="'+(cy-r)+'" width="'+2*r+'" height="'+2*r+'"/>':'<circle class="ini" cx="'+cx+'" cy="'+cy+'" r="'+r+'"/><text class="il" x="'+cx+'" y="'+(cy+6)+'" text-anchor="middle">'+esc(initials(id))+'</text>')+'<circle class="rim" cx="'+cx+'" cy="'+cy+'" r="'+r+'"/>';
}
/* Telefonā savā ciltskokā kartītes ir stāvas, lai ekrānā ietilptu arī vecvecāki. */
function tallCard(id,p,x,y,t,face,b,mk){
 var cx=x+CW/2,n=fitName(t.name,CW-12,[13.2,12.2,11.2]),rows=n.l.map(function(s){return['cn',s,n.s]});
 if(t.maiden)rows.push(['cd',t.maiden,wide(t.maiden,11)>CW-10?9.6:11]);if(p.y)rows.push(['cd',p.y,11.4]);
 var s='<g class="card'+(id===vp?' home':'')+(b!=null&&colours?' b'+b:'')+'" role="button" tabindex="0" aria-label="'+esc(p.n||'Vārds nav norādīts')+'" data-id="'+esc(id)+'"><rect class="cbg" x="'+x+'" y="'+y+'" width="'+CW+'" height="'+CH+'" rx="12"/>';
 s+=faceSvg(id,cx,y+35,26,face);
 var lh=rows.length>3?14:15,top=y+65+(CH-65-7-(rows.length-1)*lh)/2+4;
 rows.forEach(function(q,i){s+='<text class="'+q[0]+'" x="'+cx+'" y="'+(top+i*lh)+'" text-anchor="middle" font-size="'+q[2]+'"'+(q[0]==='cd'?' style="font-size:'+q[2]+'px"':'')+'>'+esc(q[1])+'</text>'});
 if(mk&2)s+='<path class="mk" d="M'+(x+CW-19)+' '+(y+10)+'h9m-9 3.5h9m-9 3.5h6"/>';
 if(mk&4)s+=bookMark(x+9,y+9);
 return s+'</g>';
}
function toggleSvg(g){
 var n=hiddenCount[g.i],t=col[g.i]?'+'+n:'−',w=col[g.i]?16+String(t).length*7:25,x=PADL+X[g.i]+L.width(g.n,D)+(E&&P.get(vp).g===g.i?2*E:0)+7,y=rowY[g.gen]+CH/2;
 return '<g class="ftog" role="button" tabindex="0" aria-label="'+(col[g.i]?'Atvērt zaru, paslēpti '+n:'Aizvērt zaru')+'" data-t="'+g.i+'"><rect x="'+(x-6)+'" y="'+(y-22)+'" width="'+(w+12)+'" height="44" fill="transparent"/><rect class="tb" x="'+x+'" y="'+(y-12.5)+'" width="'+w+'" height="25" rx="12.5"/><text x="'+(x+w/2)+'" y="'+(y+4.4)+'" text-anchor="middle">'+t+'</text></g>';
}
function lineSvg(exporting){
 var out=[],dots=[],gold=[],cut=isMap?22:4.5;
 plan.list.forEach(function(t){
  var key=exporting?'':' data-family-key="'+t.key+'"',ry=rowY[t.r];
  function path(d,extra){out.push('<path class="drop"'+key+(exporting?'':extra||'')+' d="'+d+'"/>')}
  function vert(x,y1,y2,extra){ // pārtraukums, kur šķērso svešu līniju
   var cuts=[];plan.bands.forEach(function(b){b.lines.forEach(function(o){if(o!==t&&o.y>y1&&o.y<y2&&o.lo<=x+.5&&o.hi>=x-.5)cuts.push(o.y)})});
   cuts.sort(function(a,b){return a-b});var at=y1,d='';
   cuts.forEach(function(y){if(y-cut>at)d+='M'+x+' '+at+'V'+(y-cut);at=Math.max(at,y+cut)});if(at<y2)d+='M'+x+' '+at+'V'+y2;
   if(d)path(d,extra);
  }
  if(t.pair){path('M'+t.pair.x1+' '+(ry+D.mid)+'H'+t.pair.x2,' data-line-pair="'+esc(t.pair.a)+' '+esc(t.pair.b)+'"');dots.push('<circle class="mdot'+(!exporting&&(onLine(t.pair.a)||onLine(t.pair.b))&&t.tips.some(function(k){return onLine(k.id)})?' on':'')+'" cx="'+(t.pair.x1+t.pair.x2)/2+'" cy="'+(ry+D.mid)+'" r="'+(D===TALL?2.8:3.4)+'"/>')}
  if(!t.tips.length&&!t.bus)return;
  var by=t.bus?t.y:null;
  t.drops.forEach(function(d){var y1=d.mid?ry+D.mid:endOf(d.id);if(t.bus)vert(d.x,y1,by,d.id?' data-line-parent="'+esc(d.id)+'"':'')});
  if(t.bus)path('M'+t.lo+' '+by+'H'+t.hi);
  t.tips.forEach(function(k){var y1=t.bus?by:(t.drops[0].mid?ry+D.mid:endOf(t.drops[0].id));vert(k.x,y1,topOf(k.id),' data-line-child="'+esc(k.id)+'"')});
  if(exporting)return;
  t.tips.forEach(function(k){
   if(!onLine(k.id))return;var ps=t.ps.filter(onLine);if(!ps.length||(!up.has(k.id)&&k.id!==vp&&!down.has(k.id)))return;
   var end=topOf(k.id);
   if(t.pair){var d=t.drops[0].x,m=ry+D.mid,a=ps.indexOf(t.pair.a)>=0?t.pair.x1:d,b=ps.indexOf(t.pair.b)>=0?t.pair.x2:d;
    gold.push('M'+k.x+' '+end+(t.bus?'V'+by+'H'+d:'')+'V'+m+'M'+a+' '+m+'H'+b)}
   else ps.forEach(function(p){var d=t.drops.filter(function(q){return q.id===p})[0];if(d)gold.push('M'+k.x+' '+end+(t.bus?'V'+by+'H'+d.x:'')+'V'+endOf(p))});
  });
 });
 SOFT.forEach(function(r){if(mode==='mine'||!visible(r.a)||!visible(r.b)||rowOf(r.a)!==rowOf(r.b))return;var l=px0(r.a)<px0(r.b)?r.a:r.b,o=l===r.a?r.b:r.a,x1=rightOf(l),x2=leftOf(o),y=rowY[rowOf(l)]+(isMap?D.mid:11);if(x2<=x1)return;
  out.push('<path class="soft" d="M'+x1+' '+y+'H'+x2+'"/>'+(isMap?'':'<text class="softt" x="'+(x2-8)+'" y="'+(y+16)+'" text-anchor="end">radiniece</text>'))});
 var all=gold.join('');
 return out.join('')+(all?'<path class="gcase" d="'+all+'"/><path class="gline" d="'+all+'"/>':'')+dots.join('');
}
function draw(exporting){
 var rows=[],cards=[];
 ROWS.forEach(function(row,r){if(!row.length)return;
  if(mode==='all'||exporting)rows.push('<path class="grow" d="M0 '+(rowY[r]-18)+'H'+PW+'"/>');
  if(exporting)rows.push('<text class="gen" x="14" y="'+(rowY[r]+CH/2+4)+'">'+esc(rowLabel(r)[0])+'</text>');
  row.forEach(function(i){var g=byId[i];[g.c].concat(g.u.map(function(u){return u.sp})).forEach(function(p){if(p&&visible(p.id))cards.push(cardSvg(p.id,exporting))});
   if(!exporting&&D===WIDE&&mode==='all'&&hiddenCount[i])cards.push(toggleSvg(g))})});
 return '<g>'+rows.join('')+'</g><g>'+lineSvg(exporting)+'</g>'+cards.join('');
}
function render(){
 layout();svg.setAttribute('viewBox','0 0 '+PW+' '+PH);svg.setAttribute('width',PW);svg.setAttribute('height',PH);
 svg.innerHTML=draw(false);svg.classList.toggle('mine',mode==='mine');svg.classList.toggle('faces',D===FACE);svg.classList.toggle('only',only!=null);
 nodes=new Map();svg.querySelectorAll('.card').forEach(function(n){nodes.set(n.dataset.id,n)});
 mark();gutter();mmDraw();say();
}
function mark(){nodes.forEach(function(n,id){n.classList.toggle('hl',hitIds.has(id));n.classList.toggle('cur',curHit>=0&&hits[curHit]===id)})}
var BACK=['','Vecāki','Vecvecāki','Vecvecvecāki'],AHEAD=['','Bērni','Mazbērni','Mazmazbērni'];
function rowLabel(r){
 if(mode==='mine'){var d=rowOf(vp)-r;return[d===0?(sibs.size?'Brāļi un māsas':''):d<0?AHEAD[-d]||-d+' paaudzes uz priekšu':BACK[d]||d+' paaudzes atpakaļ',years(r)]}
 return[(r+1)+'. paaudze',years(r)];
}
function years(r){var ys=[];(ROWS[r]||[]).forEach(function(i){var g=byId[i];[g.c].concat(g.u.map(function(u){return u.sp})).forEach(function(p){if(p&&visible(p.id)&&(mode!=='mine'||onLine(p.id)||sibs.has(p.id))){var m=/^\*?(\d{4})/.exec(p.y||'');if(m)ys.push(+m[1])}})});
 ys.sort();if(ys.length<2)return'';return ys[0]===ys[ys.length-1]?'dz. '+ys[0]:'dz. '+ys[0]+'–'+ys[ys.length-1]}
function gutter(){gut.innerHTML=ROWS.map(function(row,r){if(!row.length)return'';var t=rowLabel(r);return t[0]?'<div class="gl" data-r="'+r+'"><b>'+t[0]+'</b>'+(t[1]?'<span>'+t[1]+'</span>':'')+'</div>':''}).join('')}
function gutpos(){var top=inset().top;$('pfit').setAttribute('aria-pressed',String(overview));if(overview&&phone()){gut.style.display='none';return}gut.style.display='';[].forEach.call(gut.children,function(e){var y=(rowY[+e.dataset.r]-(overview?-CH/2+10/ps:ps<.5?-6:30))*ps+py;e.style.transform='translateY('+y.toFixed(1)+'px)';e.style.visibility=(ps>.13||overview)&&y>top-14&&y<pw.clientHeight-80?'visible':'hidden'})}

/* ---------- pārvietošana un tālummaiņa ---------- */
var ps=1,px=0,py=0,fitted=null;
function phone(){return pw.clientWidth<=760}
function inset(){return phone()?{top:102,bottom:126,left:10,right:10}:{top:$('kas').offsetTop>40?112:76,bottom:84,left:24,right:overview?84:24}}
function clamp(v){return Math.max(.012,Math.min(6,v))}
function apply(){
 var a=pw.clientWidth,b=pw.clientHeight,M=Math.min(150,a/3);
 px=Math.min(a-M,Math.max(M-PW*ps,px));py=Math.min(b-M,Math.max(M-PH*ps,py));
 svg.style.transform='translate('+px.toFixed(1)+'px,'+py.toFixed(1)+'px) scale('+ps.toFixed(4)+')';
 var g=mode==='mine'?Math.max(2.3,1.5/ps):Math.max(3.2,2.1/ps);svg.style.setProperty('--gw',g.toFixed(1));svg.style.setProperty('--gc',(g+Math.max(5,1.4/ps)).toFixed(1));svg.style.setProperty('--dw',Math.max(1.7,.75/ps).toFixed(1));
 svg.classList.toggle('far',isMap||D===FACE||ps<.3);gutpos();mmBox();
}
function centre(id,scale,low){
 if(overview){overview=false;only=null;render()}
 if(!id||!visible(id))return fit();
 if(scale)ps=clamp(scale);var i=inset(),a=pw.clientWidth,b=pw.clientHeight,y=rowY[rowOf(id)]+(big(id)?F:0);
 px=a/2-(px0(id)+CW/2)*ps;
 var r=rowOf(id),more=low&&ROWS[r+1]&&ROWS[r+1].length?Math.min((rowY[r+1]-rowY[r])*ps,b*.3):0; // zem sevis redzami arī bērni
 py=low?b-i.bottom-26-more-(y+CH)*ps:(i.top+b-i.bottom)/2-(y+CH/2)*ps;
 if(!low&&PH*ps>b-i.top-i.bottom)py=Math.max(py,b-i.bottom+8-PH*ps); // zem pēdējās rindas nav tukšuma
 fitted=null;apply();
}
function fit(){
 if(!overview){overview=true;render()}
 var i=inset(),a,b;if(!phone())i.left=mode==='mine'?200:168;a=pw.clientWidth-i.left-i.right;b=pw.clientHeight-i.top-i.bottom;
 ps=clamp(Math.min(a/PW,b/PH,1));px=i.left+(a-PW*ps)/2;py=i.top+(b-PH*ps)/2;fitted=true;apply();
}
/* No kopskata, tuvinot, atgriežas parastās kartītes: tuvākais cilvēks paliek tajā pašā vietā. */
function land(mx,my){
 if(!overview||ps<(isMap?.17:phone()?.62:1.25))return;
 var x=(mx-px)/ps,y=(my-py)/ps,best=null;nodes.forEach(function(n,id){var d=Math.hypot(px0(id)+CW/2-x,rowY[rowOf(id)]+CH/2-y);if(!best||d<best.d)best={d:d,id:id}});
 overview=false;only=null;render();ps=mode==='mine'?(phone()?.86:.8):.4;px=mx-(px0(best.id)+CW/2)*ps;py=my-(rowY[rowOf(best.id)]+CH/2)*ps;apply();
}
function home(){
 fitted=null;if(overview){overview=false;only=null;render()}
 if(mode==='mine')centre(vp,phone()?Math.max(sibs.size?.74:.8,Math.min(1.15,pw.clientWidth/Math.max(456,sibs.size?L.width((seats[P.get(vp).g]||[0]).length,TALL)+225:0))):Math.max(.68,Math.min(1,(pw.clientHeight-190)/680)),true);
 else centre(vp||UNITS.homeId,phone()?.72:.8);
}
function zoom(mx,my,k){var n=clamp(ps*k);px=mx-(mx-px)*(n/ps);py=my-(my-py)*(n/ps);ps=n;fitted=null;apply();land(mx,my)}
pw.addEventListener('wheel',function(e){e.preventDefault();var r=pw.getBoundingClientRect();zoom(e.clientX-r.left,e.clientY-r.top,Math.exp(-e.deltaY*(e.ctrlKey?.008:.0016)))},{passive:false});
function drag(el,state){
 var pts=new Map(),pinch=null;function D(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
 el.addEventListener('pointerdown',function(e){
  if(!e.target.closest('.card,.ftog,.lapa,.sl'))try{el.setPointerCapture(e.pointerId)}catch(_){}
  pts.set(e.pointerId,{x:e.clientX,y:e.clientY});el.classList.add('drag');
  if(pts.size===2){var v=Array.from(pts.values()),s=state.get();pinch={d:D(v[0],v[1]),cx:(v[0].x+v[1].x)/2,cy:(v[0].y+v[1].y)/2,s:s[0],x:s[1],y:s[2]}}});
 el.addEventListener('pointermove',function(e){if(!pts.has(e.pointerId))return;
  var was=pts.get(e.pointerId);pts.set(e.pointerId,{x:e.clientX,y:e.clientY});var r=el.getBoundingClientRect(),s=state.get();
  if(pts.size>=2&&pinch){var v=Array.from(pts.values()),d=D(v[0],v[1]);if(!d||!pinch.d)return;
   var n=state.clamp(pinch.s*d/pinch.d),mx=(v[0].x+v[1].x)/2-r.left,my=(v[0].y+v[1].y)/2-r.top;
   state.set(n,mx-(pinch.cx-r.left-pinch.x)*(n/pinch.s),my-(pinch.cy-r.top-pinch.y)*(n/pinch.s));
   if(state.pinched&&state.pinched(mx,my)){s=state.get();pinch={d:d,cx:mx+r.left,cy:my+r.top,s:s[0],x:s[1],y:s[2]}}}
  else if(pts.size===1)state.set(s[0],s[1]+e.clientX-was.x,s[2]+e.clientY-was.y)});
 function up(e){pts.delete(e.pointerId);if(pts.size<2)pinch=null;if(!pts.size)el.classList.remove('drag')}
 el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
 var t0=0,x0=0,y0=0;el.addEventListener('pointerup',function(e){if(e.target.closest('.card,.ftog,.lapa,.sl'))return;var t=Date.now(),r=el.getBoundingClientRect();
  if(t-t0<330&&Math.abs(e.clientX-x0)<26&&Math.abs(e.clientY-y0)<26){state.tap(e.clientX-r.left,e.clientY-r.top);t0=0;return}t0=t;x0=e.clientX;y0=e.clientY});
}
drag(pw,{get:function(){return[ps,px,py]},set:function(s,x,y){ps=s;px=x;py=y;fitted=null;apply()},clamp:clamp,pinched:function(x,y){var was=overview;land(x,y);return was!==overview},tap:function(x,y){zoom(x,y,overview?6:ps<1?1.8:.55)}});
$('pin').onclick=function(){zoom(pw.clientWidth/2,pw.clientHeight/2,1.5)};
$('pout').onclick=function(){zoom(pw.clientWidth/2,pw.clientHeight/2,1/1.5)};
$('phome').onclick=function(){if(mode==='all'&&vp){reveal(vp);render()}home()};
var rt;addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){if(mode==='drawn'||mode==='loks')return;if(fitted){render();fit()}else if(D!==form()){render();home()}else apply()},180)});

/* minikarte */
var mm=$('mmap'),mc=$('mmc'),mv=$('mmv'),ms=1,mt=1,mapOn=false;
function mmDraw(){
 mm.hidden=!mapOn||overview;if(mm.hidden)return;var W=phone()?pw.clientWidth-90:380;ms=Math.min(W/PW,1);mt=(phone()?84:100)/PH;
 mc.setAttribute('viewBox','0 0 '+PW+' '+PH);mc.setAttribute('width',PW*ms);mc.setAttribute('height',PH*mt);mc.setAttribute('preserveAspectRatio','none');
 var a='',b='';nodes.forEach(function(n,id){var r='<rect x="'+px0(id)+'" y="'+(rowY[rowOf(id)]-14)+'" width="'+(CW+20)+'" height="'+(CH+28)+'"/>';if(onLine(id))b+=r;else a+=r});
 mc.innerHTML='<g fill="#b9a67f">'+a+'</g><g fill="#a06c0c">'+b+'</g>';mmBox();
}
function mmBox(){
 if(mm.hidden)return;var W=PW*ms,H=PH*mt,x=-px/ps*ms,y=-py/ps*mt,w=pw.clientWidth/ps*ms,h=pw.clientHeight/ps*mt,l=Math.max(0,Math.min(W,x)),t=Math.max(0,Math.min(H,y));
 mv.style.left=6+l+'px';mv.style.top=6+t+'px';mv.style.width=Math.max(4,Math.min(W,x+w)-l)+'px';mv.style.height=Math.max(4,Math.min(H,y+h)-t)+'px';
}
function mmGo(e){var r=mc.getBoundingClientRect();px=pw.clientWidth/2-(e.clientX-r.left)/ms*ps;py=pw.clientHeight/2-(e.clientY-r.top)/mt*ps;apply()}
mm.addEventListener('pointerdown',function(e){mm.setPointerCapture(e.pointerId);mmGo(e)});
mm.addEventListener('pointermove',function(e){if(mm.hasPointerCapture(e.pointerId))mmGo(e)});

/* ---------- skati ---------- */
function plural(n,one,many){return n+' '+(n%10===1&&n%100!==11?one:many)}
function show(next,keep){
 if(next==='mine'&&!vp){openStart(true);return}
 var loks=next==='loks',from=vp||me;overview=false;only=null;mode=next;var drawn=next==='drawn';closePanel();
 $('v1').classList.toggle('on',drawn);$('v2').classList.toggle('on',!drawn&&!loks);$('v3').classList.toggle('on',loks);$('find').hidden=loks;$('lkp').hidden=!loks;$('viewpoint-open').hidden=loks;
 [['tb0','mine'],['tb2','all'],['tb1','drawn'],['tb3','loks']].forEach(function(b){var on=b[1]===next;$(b[0]).classList.toggle('on',on);$(b[0]).setAttribute('aria-pressed',String(on))});
 $('ptools').hidden=drawn;$('kas').hidden=drawn||loks;
 try{history.replaceState(null,'',next==='drawn'?'#koks':loks?(typeof keep==='string'?'#'+keep:'#loks'):next==='all'?'#visi':'#mans')}catch(e){}
 if(drawn){if(window.TREEFIT){TREEFIT();TREEMARK()}return}
 if(loks){names();LOKS.open(from,typeof keep==='string'?keep:'senci');return}
 render();if(!keep)home();
}
/* Telefonā pogu nosaukumi ir īsāki, lai visas trīs ietilptu. */
function names(){var f=innerWidth<=760,o=vp&&vp!==me&&me;[['tb0',o?'Senči':'Mans ciltskoks',o?'Senči':'Mans koks'],['tb2','Viss koks','Viss'],['tb3','Senču loks','Loks']].forEach(function(b){$(b[0]).textContent=f?b[2]:b[1];$(b[0]).setAttribute('aria-label',b[1])})}
function say(){
 var box=$('kas'),k=document.createElement('span');box.replaceChildren(k);var b=document.createElement('b');
 names();
 if(only!=null){var c=document.createElement('i');c.style.background=TINT[only%TINT.length][1];b.textContent=BR.names[only];k.append(c,b,' dzimta · '+plural(BR.n[only],'cilvēks','cilvēki'));var z=document.createElement('button');z.type='button';z.textContent='Rādīt visas';z.onclick=function(){only=null;render();apply()};box.append(z)}
 else if(mode==='mine'){b.textContent=split(P.get(vp).p).name;k.append(b,' · '+tally().join(' · '))}
 else if(mode==='all'){if(vp){var i=document.createElement('i');b.textContent=split(P.get(vp).p).name;k.append(i,b,up.size?' · tiešā līnija':' · vecāki kokā vēl nav ierakstīti')}else k.append(plural(P.size,'cilvēks','cilvēki')+' · '+plural(MAXG+1,'paaudze','paaudzes'))}
 if(me&&vp!==me&&only==null){var a=document.createElement('button');a.type='button';a.textContent='Atpakaļ pie manis';a.onclick=function(){choose(me)};box.append(a)}
 var chip=$('viewpoint-open');avatar(chip.firstElementChild,vp);chip.lastElementChild.textContent=vp?split(P.get(vp).p).name:'Atrodi sevi';
 chip.setAttribute('aria-label',vp?'Izvēlēts: '+nameOf(vp)+'. Nomainīt cilvēku':'Atrodi sevi kokā');
}
function initials(id){var n=split(P.get(id).p).name;return /nav (zinām|norādīt)/.test(n)?'?':n.split(/\s+/).filter(function(w){return /^\p{Lu}/u.test(w)}).map(function(w){return w[0]}).filter(function(w,i,a){return i===0||i===a.length-1}).join('')}
/* Pusbrālis vai pusmāsa: kopīgs tikai viens no vecākiem. */
function half(k){var m=parents.get(vp),h=parents.get(k),n=0;m.forEach(function(p){if(h.has(p))n++});return n===1&&(m.size>1||h.size>1)}
function tally(){
 var zin=Array.from(up).filter(function(p){return!/nav (zinām|norādīt)/.test(nameOf(p))}).length,t=[up.size?plural(zin,'sencis','senči'):'vecāki kokā vēl nav ierakstīti'],n={};
 sibs.forEach(function(k){var x=P.get(k).p.x,s=(half(k)?'pus':'')+(x==='F'?'māsa':x==='M'?'brālis':'');if(!x)s='brālis vai māsa';n[s]=(n[s]||0)+1});
 [['brālis','brāļi'],['māsa','māsas'],['pusbrālis','pusbrāļi'],['pusmāsa','pusmāsas'],['brālis vai māsa','brāļi vai māsas']].forEach(function(w){if(n[w[0]])t.push(plural(n[w[0]],w[0],w[1]))});
 var own=(children.get(vp)||new Set()).size;if(own)t.push(own===down.size?plural(own,'bērns','bērni'):plural(own,'bērns','bērni')+', kopā '+plural(down.size,'pēcnācējs','pēcnācēji'));
 return t;
}
function avatar(el,id){
 var f=id&&FACES[id];el.style.backgroundImage=f?'url("'+f+'")':'';
 el.textContent=f?'':id?initials(id):'?';
}
/* Izvēlas cilvēku: viņa senči, bet, ja vecāki kokā nav zināmi, viņa vieta kopējā kokā. */
function choose(id,where){
 clearSearch(false);q.blur();setPerson(id);if(where!=='mine'&&where!=='all')where=up.size||down.size?'mine':'all';
 if(where==='all')reveal(id);show(where);
}
$('tb0').onclick=function(){if(before)clearSearch(false);if(!vp)return openStart(true);choose(vp)};
$('tb2').onclick=function(){if(before)clearSearch(false);if(vp)reveal(vp);show('all')};
$('tb3').onclick=function(){if(before)clearSearch(false);show('loks')};
$('tb1').onclick=$('tb1t').onclick=function(){clearSearch(false);show('drawn')};

/* ---------- izvēlne ---------- */
var panel=$('panel'),more=$('more');
function fitPanel(){['pfitb','pexport','zari'].forEach(function(id){$(id).hidden=mode==='loks'});$('krasas').parentNode.hidden=mode==='loks';['pnone','pall'].forEach(function(id){$(id).hidden=mode!=='all'});gen.parentNode.hidden=mode!=='all'}
function closePanel(){panel.hidden=true;more.setAttribute('aria-expanded','false')}
more.onclick=function(){var open=panel.hidden;fitPanel();panel.hidden=!open;more.setAttribute('aria-expanded',String(open))};
document.addEventListener('pointerdown',function(e){if(!panel.hidden&&!e.target.closest('#panel,#more'))closePanel()},true);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!panel.hidden){closePanel();more.focus()}});
$('pfit').onclick=function(){closePanel();if(overview)home();else fit()};
$('pfitb').onclick=function(){mapOn=!mapOn;this.setAttribute('aria-pressed',String(mapOn));this.textContent=mapOn?'Paslēpt minikarti':'Rādīt minikarti';if(overview)home();mmDraw();closePanel()};
$('pall').onclick=function(){clearSearch(false);col={};show('all')};
$('pnone').onclick=function(){clearSearch(false);col={};G.forEach(function(g){if(g.gen>=1&&kids[g.i].length)col[g.i]=true});if(vp)reveal(vp);show('all')};
var gen=$('pgen');for(var gi=0;gi<=MAXG;gi++)gen.add(new Option((gi+1)+'. paaudze',gi));
gen.onchange=function(){
 if(this.value==='')return;var r=+this.value,at=(pw.clientWidth/2-px)/ps,was=mode==='all';this.value='';clearSearch(false);col={};show('all',was);
 var best=null;nodes.forEach(function(n,id){if(rowOf(id)===r){var d=Math.abs(px0(id)-at)-(onLine(id)?1e7:0);if(!best||d<best.d)best={d:d,id:id}}});
 if(best)centre(best.id,Math.max(ps,.72));
};
var sheet=document.createElement('style');
function paint(){
 sheet.textContent=colours?BR.names.map(function(n,i){var h=TINT[i%TINT.length];return '.b'+i+' .cbg{fill:'+h[0]+'}.b'+i+' .band{fill:'+h[1]+'}.b'+i+' .rim{stroke:'+h[1]+'}.b'+i+' .ini{fill:'+h[3]+'}.far:not(.faces) .b'+i+' .cbg{fill:'+h[2]+';stroke:'+h[1]+'}'}).join('')+'.far:not(.faces) .card.home .cbg{fill:#9c3a0a!important;stroke:#9c3a0a!important}':'';
}
document.head.append(sheet);paint();
$('krasas').onchange=function(){colours=this.checked;$('zari').hidden=!colours;if(mode!=='drawn'){var s=[ps,px,py];render();ps=s[0];px=s[1];py=s[2];apply()}};
BR.names.forEach(function(n,i){
 var b=document.createElement('button'),d=document.createElement('i');b.type='button';d.style.background=TINT[i%TINT.length][1];b.append(d,n+' '+BR.n[i]);
 b.title='Parādīt šo dzimtu kopējā kokā';
 b.onclick=function(){clearSearch(false);col={};show('all',true);only=i;overview=false;fit()}; // kopskatā izceļ vienu dzimtu
 $('zari').append(b);
});
$('pexport').onclick=function(){
 var was=[mode,col],s=[ps,px,py],name='dzimtas-koks.svg';closePanel();if(mode==='all')col={};wideOnce=true;layout();
 var css='text{font-family:Georgia,serif}.cn{fill:#241d12;font-weight:600}.cd{fill:#54482f}.gen{fill:#54482f;font-size:14px}.grow{stroke:#c9b795;stroke-dasharray:3 7}.cbg{fill:#fffdf8;stroke:#c3b18c;stroke-width:1.2}.band{fill:#d9cbaa}.home .cbg{stroke:#8f6212;stroke-width:3}.drop{stroke:#97845f;stroke-width:1.7;fill:none}.mdot{fill:#97845f}.ring{fill:none;stroke:#a89468}'+(colours?BR.names.map(function(n,i){return'.b'+i+' .cbg{fill:'+TINT[i%TINT.length][0]+'}.b'+i+' .band{fill:'+TINT[i%TINT.length][1]+'}'}).join(''):'');
 var doc='<svg xmlns="http://www.w3.org/2000/svg" width="'+PW+'" height="'+PH+'" viewBox="0 0 '+PW+' '+PH+'"><title>Dzimtas koks</title><style>'+css+'</style><rect width="100%" height="100%" fill="#f3eadb"/>'+draw(true)+'</svg>';
 mode=was[0];col=was[1];wideOnce=false;layout();ps=s[0];px=s[1];py=s[2];
 var url=URL.createObjectURL(new Blob([doc],{type:'image/svg+xml;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url)},60000);
};

/* ---------- meklēšana ---------- */
function fold(s){return String(s||'').toLocaleLowerCase('lv').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss').replace(/[^\p{L}\p{N}]+/gu,' ').trim()}
var collator=new Intl.Collator('lv'),index=[];
P.forEach(function(v,id){if(v.p.n&&!/nav (norādīt|zinām)/i.test(v.p.n))index.push({id:id,n:v.p.n,w:fold(v.p.n+' '+(v.p.privateSearchAlias||'')).split(' '),alive:alive(v.p.y)})});
function alive(y){var m=/^\*(\d{4})$/.exec(y||'');return m?(+m[1]>1925?0:2):y?2:1}
function find(text){
 var q=fold(text).split(' ').filter(Boolean);if(!q.length||q.join('').length<2)return[];
 return index.map(function(e){
  var sum=0;for(var i=0;i<q.length;i++){var at=-1,part=false;e.w.forEach(function(w,n){if(at<0&&w.indexOf(q[i])===0)at=n;else if(w.indexOf(q[i])>0)part=true});if(at<0&&!part)return null;sum+=at<0?6:at===i?0:1+(e.w[at]===q[i]?0:.5)}
  return{id:e.id,s:sum,a:e.alive,n:e.n};
 }).filter(Boolean).sort(function(a,b){return a.s-b.s||a.a-b.a||collator.compare(a.n,b.n)});
}
var q=$('q'),nav=$('snav'),hitsEl=$('hits'),st;
function clearSearch(restore){
 clearTimeout(st);q.value='';hits=[];hitIds=new Set();curHit=-1;hitsEl.textContent='';nav.classList.remove('on');
 var b=before;before=null;if(!b)return;
 if(restore){mode=b.mode;col=b.col;show(mode,true);ps=b.ps;px=b.px;py=b.py;apply()}else col=b.col;
}
function step(n){
 if(!hits.length)return;curHit=(curHit+n+hits.length)%hits.length;var id=hits[curHit];
 if(mode==='drawn'){TREEGO(id);TREEMARK();hitsEl.textContent=(curHit+1)+' / '+hits.length;return}
 var closed=!nodes.has(id);if(mode!=='all'||closed){reveal(id);if(mode!=='all')show('all',true);else render()}
 centre(id,Math.max(phone()?.8:.85,Math.min(ps,1.4)));mark();hitsEl.textContent=(curHit+1)+' / '+hits.length;
}
function search(){
 var text=q.value;if(fold(text).length<2){if(before){clearSearch(true);q.value=text}return}
 if(!before)before={mode:mode,col:Object.assign({},col),ps:ps,px:px,py:py};
 hits=find(text).map(function(h){return h.id});hitIds=new Set(hits);curHit=-1;nav.classList.toggle('on',hits.length>1);
 if(!hits.length){hitsEl.textContent='Nav atrasts';mark();if(mode==='drawn')TREEMARK();return}step(1);
}
q.addEventListener('input',function(){clearTimeout(st);st=setTimeout(search,160)});
q.addEventListener('search',function(){if(!q.value&&before)clearSearch(true)});
q.addEventListener('keydown',function(e){
 if(e.key==='Escape'){e.preventDefault();clearSearch(true)}
 if(e.key==='Enter'||e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!before){clearTimeout(st);search()}else step(e.shiftKey||e.key==='ArrowUp'?-1:1)}});
$('snext').onclick=function(){step(1)};$('sprev').onclick=function(){step(-1)};

/* ---------- «Kā tevi sauc?» ---------- */
var start=$('sakums'),field=$('vards'),list=$('vardi'),how=$('cik');
function openStart(change){document.body.classList.add('sak');start.hidden=false;field.value='';options();$('atpakal').hidden=!change;$('visu').hidden=!!change;start.scrollTop=0;if(change||matchMedia('(hover:hover)').matches)field.focus()}
function closeStart(){start.hidden=true;document.body.classList.remove('sak');field.blur()}
function detail(id){
 var p=P.get(id).p,ps=Array.from(parents.get(id)||[]).map(nameOf),y=(p.y||'').replace(/^\*/,'dz. ');
 var kin=ps.length?'Vecāki: '+ps.join(', '):'';if(!kin){var w=Array.from(partners.get(id)||[]).map(nameOf);if(w.length)kin='Kopā ar: '+w.join(', ')}
 return[y,kin].filter(Boolean).join(' · ');
}
function options(){
 var found=find(field.value),n=8;list.replaceChildren();
 how.textContent=fold(field.value).length<2?'':found.length?(found.length>n?'Rādu '+n+' no '+found.length+'. Pieraksti klāt uzvārdu.':found.length>1?'Izvēlies sevi:':''):'Šāda vārda kokā nav. Pamēģini dzimto uzvārdu vai kāda no vecākiem vārdu.';
 found.slice(0,n).forEach(function(h){
  var li=document.createElement('li'),b=document.createElement('button'),a=document.createElement('span'),t=document.createElement('span'),s=document.createElement('strong'),d=document.createElement('small');
  b.type='button';b.dataset.id=h.id;a.className='ava';avatar(a,h.id);s.textContent=h.n;d.textContent=detail(h.id);t.append(s);if(d.textContent)t.append(d);b.append(a,t);
  b.onclick=function(){me=h.id;store(me);closeStart();choose(me)};li.append(b);list.append(li)});
}
field.addEventListener('input',options);
field.addEventListener('keydown',function(e){
 if(e.key==='Enter'){e.preventDefault();if(list.children.length===1)list.querySelector('button').click();else if(list.children.length)list.querySelector('button').focus()}
 if(e.key==='ArrowDown'&&list.children.length){e.preventDefault();list.querySelector('button').focus()}
 if(e.key==='Escape'&&!$('atpakal').hidden)closeStart()});
list.addEventListener('keydown',function(e){if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;e.preventDefault();var b=Array.from(list.querySelectorAll('button')),i=b.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1);(i<0?field:b[Math.min(i,b.length-1)]).focus()});
$('visu').onclick=function(){closeStart();show('all')};
$('atpakal').onclick=closeStart;
$('viewpoint-open').onclick=function(){closePanel();openStart(true)};

/* ---------- cilvēka kartīte ---------- */
var card=$('person-card'),title=$('person-title'),photo=$('foto');
function el(tag,text){var n=document.createElement(tag);if(text)n.textContent=text;return n}
/* Pirmā rinda ir virsraksts, pēdējā «Avoti:» — atsauce. */
function noteEl(t){
 var box=el('section'),l=t.trim().split('\n'),last=l.length>1&&/^Avot[si]:/.test(l[l.length-1])?l.pop():'';
 if(l.length>1&&l[0].length<70&&l[0][0]!=='↗'&&!/[.!?]$/.test(l[0]))box.append(el('h3',l.shift()));
 l.forEach(function(x){var m=/^↗(.+)\|(https:\/\/\S+)$/.exec(x);if(m){var q=el('p');q.className='saite';q.append(away(m[2],m[1],m[1]));box.append(q)}else if(x.trim())box.append(el('p',x))});if(last){var s=el('p',last);s.className='avots';box.append(s)}return box;
}
/* Radinieka grāmatas un raksti: īsas atsauces zem biogrāfijas. */
function booksEl(list){
 var box=el('section'),ul=el('ul');box.append(el('h3',list.every(function(x){return x.k==='r'})?'Publikācijas':'Grāmatas un publikācijas'),ul);
 list.forEach(function(x){
  var li=el('li');li.className='gramata';li.append(el('cite',x.t),', '+x.y+'. '+x.d+(x.s?' '+x.s+'.':''));
  if(/^https:\/\//.test(x.u||'')){var a=el('a',x.a||(x.free?'Lasīt':'Avots'));a.href=x.u;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label',a.textContent+': '+x.t+' (atveras jaunā cilnē)');li.append(' ',a)}
  ul.append(li)});
 return box;
}
/* Oriģinālais ieraksts: attēls rāmī, blakus tas pats teksts salasāmi. */
function docEl(fig,d){var c=el('figcaption');fig.className='ier';c.append(el('strong',d.t));if(d.x)c.append(el('p',d.x));if(d.a){var s=el('p',d.a);s.className='avots';c.append(s)}if(/^https:\/\/periodika\.lv\//.test(d.u||'')){var l=el('a','Lasīt visu rakstu');l.href=d.u;l.target='_blank';l.rel='noopener noreferrer';var lp=el('p');lp.append(l);c.append(lp)}fig.append(c)}
function openCard(p){
 var id=p.id&&P.has(p.id)?p.id:null,a=id&&Object.prototype.hasOwnProperty.call(ARCHIVE.people,id)?ARCHIVE.people[id]:null;
 title.textContent=p.n||'Vārds nav norādīts';avatar($('person-ava'),id);$('person-ava').hidden=!id;
 $('person-years').textContent=p.dt?born(p):p.y?(p.y[0]==='*'?'Dzimšanas gads: '+p.y.slice(1):p.y):'';
 var tie=id&&me&&me!==id?RAD.find(me,id):null;$('person-kin').textContent=tie&&tie.b?'Tev: '+tie.b[0]:softTie(me,id)?'Tev: '+softTie(me,id):'';
 var notes=$('person-notes'),photos=$('person-photos'),rel=$('person-relations'),bk=$('person-books'),dc=$('person-docs');notes.replaceChildren();dc.replaceChildren();bk.replaceChildren();if(a&&a.books&&a.books.length)bk.append(booksEl(a.books));photos.replaceChildren();rel.replaceChildren();
 (a&&a.notes||[]).forEach(function(t){if(typeof t==='string'&&t.trim())notes.append(noteEl(t))});
 var kaps=$('person-kaps'),kv=graveEl(id);kaps.replaceChildren();if(kv)kaps.append(kv);
 var src=UNITS.yn&&UNITS.yn[id];if(src){src=el('p',src);src.className='avots';notes.append(src)}
 var fotos=[],raksti=[];(a&&a.photos||[]).forEach(function(f){
  if(!f||!(/^[a-f0-9]{24}$/.test(f.b||'')||/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f.src||'')))return;
  var fig=el('figure'),b=el('button'),im=el('img');b.type='button';b.setAttribute('aria-label','Atvērt lielāku: '+(f.caption||title.textContent));im.alt=f.caption||title.textContent;if(f.w&&f.h)im.style.aspectRatio=f.w+'/'+f.h;var kur=f.d?raksti:fotos;kur.push(f);lazy(im,f);
  b.onclick=function(){openFoto(kur,kur.indexOf(f))};
  b.append(im);fig.append(b);if(f.d){docEl(fig,f.d);if(f.w>f.h*1.9)fig.className='ier plats';dc.append(fig);return}if(f.caption)fig.append(el('figcaption',f.caption));photos.append(fig)});
 if(dc.children.length)dc.prepend(el('h3',raksti.length>1?'Oriģinālie ieraksti':'Oriģinālais ieraksts'));
 photos.hidden=!photos.children.length;
 $('person-archive-status').textContent=!id?'Šo ierakstu nevarēja droši sasaistīt ar pilno koku.':notes.children.length||photos.children.length||dc.children.length||bk.children.length||kv?'':'Bilžu un pierakstu šajā kartītē vēl nav.';
 var bros=new Map([[id,new Set()]]);(parents.get(id)||[]).forEach(function(p){(children.get(p)||[]).forEach(function(k){if(k!==id)bros.get(id).add(k)})});
 [['Vecāki',parents],['Brāļi un māsas',bros],['Partneri',partners],['Bērni',children],['Radinieki',soft]].forEach(function(k){
  var ids=Array.from(k[1].get(id)||[]);if(!ids.length)return;var box=el('div');box.className='pc-links';box.append(el('h3',ids.length===1&&k[0]==='Bērni'?'Bērns':ids.length===1&&k[0]==='Partneri'?'Partneris':k[0]));
  ids.forEach(function(x){var b=el('button',nameOf(x));b.type='button';b.onclick=function(){openCard(P.get(x).p);card.scrollTop=0;title.focus()};box.append(b)});rel.append(box)});
 $('person-show-ancestors').hidden=!(id&&(parents.has(id)||children.has(id)));$('person-in-tree').hidden=!id;
 $('person-show-ancestors').onclick=function(){card.close();choose(id,'mine')};
 $('person-in-tree').onclick=function(){card.close();choose(id,'all')};
 $('person-radi').hidden=!id;$('person-radi').onclick=function(){card.close();openRadi(id)};
 $('person-labot').onclick=function(){card.close();openLabot(id)};
 contents();
 if(!card.open)card.showModal();card.scrollTop=0;
}
/* Garai kartītei augšā ir saturs: stāstu virsraksti, bildes, dokumenti un radi vienā pieskārienā. */
function goTo(n){if(!n.hasAttribute('tabindex'))n.tabIndex=-1;n.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});n.focus({preventScroll:true})}
function contents(){
 var nav=$('person-saturs'),heads=Array.from($('person-notes').querySelectorAll('h3')),pics=$('person-photos').children.length,docs=$('person-docs').querySelectorAll('figure').length;
 nav.replaceChildren();nav.hidden=heads.length<3;if(nav.hidden)return;
 var row=el('div'),list=el('ul'),t=el('button','Stāsti · '+heads.length);row.className='rinda';
 function add(name,target){var b=el('button',name);b.type='button';b.onclick=function(){goTo(target)};row.append(b)}
 t.type='button';t.className='st';t.setAttribute('aria-expanded','false');t.setAttribute('aria-controls','saturs-l');list.id='saturs-l';list.hidden=true;
 t.onclick=function(){list.hidden=!list.hidden;t.setAttribute('aria-expanded',String(!list.hidden))};row.append(t);
 heads.forEach(function(h){var li=el('li'),b=el('button',h.textContent);b.type='button';b.onclick=function(){goTo(h)};li.append(b);list.append(li)});
 if(pics)add('Bildes · '+pics,$('person-photos'));if(docs)add('Dokumenti · '+docs,$('person-docs'));if($('person-relations').children.length)add('Tuvākie radi',$('person-relations'));
 nav.append(row,list);
}
(function(){var up=$('pc-up').firstElementChild;card.addEventListener('scroll',function(){up.hidden=card.scrollTop<700},{passive:true});up.onclick=function(){goTo(title)}})();
function outside(d){d.addEventListener('click',function(e){if(e.target!==d)return;var r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()})}
outside(card);$('person-close').onclick=function(){card.close()};$('foto-x').onclick=function(){photo.close()};
$('foto-in').onclick=function(){this.classList.toggle('big')};
$('foto-ag').onclick=function(){stepFoto(-1)};$('foto-uz').onclick=function(){stepFoto(1)};
photo.addEventListener('keydown',function(e){if(e.key==='ArrowLeft')stepFoto(-1);if(e.key==='ArrowRight')stepFoto(1)});
(function(){var x0=null,y0=0;photo.addEventListener('touchstart',function(e){x0=e.touches.length===1&&!$('foto-in').classList.contains('big')?e.touches[0].clientX:null;y0=e.touches[0].clientY},{passive:true});
photo.addEventListener('touchend',function(e){if(x0===null||flist.length<2)return;var t=e.changedTouches[0],dx=t.clientX-x0;if(Math.abs(dx)>55&&Math.abs(dx)>1.6*Math.abs(t.clientY-y0))stepFoto(dx<0?1:-1);x0=null})})();
function tap(surface,selector,run){
 var from=null,moved=false;
 surface.addEventListener('pointerdown',function(e){if(e.isPrimary)moved=false;else moved=true;from={x:e.clientX,y:e.clientY,id:e.pointerId}},true);
 surface.addEventListener('pointermove',function(e){if(from&&from.id===e.pointerId&&Math.hypot(e.clientX-from.x,e.clientY-from.y)>7)moved=true},true);
 surface.addEventListener('pointercancel',function(){moved=true;from=null},true);
 function go(e){var n=e.target.closest(selector);if(!n)return;if(e.type==='click'&&e.detail!==0&&moved){e.preventDefault();return}
  if(e.type==='keydown'&&e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();run(n)}
 surface.addEventListener('click',go);surface.addEventListener('keydown',go);
}
tap(pw,'.card,.ftog',function(n){
 if(n.dataset.id){openCard(P.get(n.dataset.id).p);return}
 var i=+n.dataset.t,g=byId[i],sx=px+(PADL+X[i])*ps,sy=py+rowY[g.gen]*ps;col[i]=!col[i];render();px=sx-(PADL+X[i])*ps;py=sy-rowY[g.gen]*ps;apply()});

/* ---------- radniecība, dzimšanas dienas, papildinājumi ---------- */
var MEN=['janvāris','februāris','marts','aprīlis','maijs','jūnijs','jūlijs','augusts','septembris','oktobris','novembris','decembris'],
 MENI=['janvārī','februārī','martā','aprīlī','maijā','jūnijā','jūlijā','augustā','septembrī','oktobrī','novembrī','decembrī'],
 NED=['svētdiena','pirmdiena','otrdiena','trešdiena','ceturtdiena','piektdiena','sestdiena'];
function ids(map){return function(id){return Array.from(map.get(id)||[])}}
function sexOf(id){return P.get(id).p.x||''}
var RAD=window.RADNIECIBA({parents:ids(parents),children:ids(children),partners:ids(partners),sex:sexOf});
function softTie(a,b){if(!a||!b||a===b)return'';var on=function(x,y){return x===y||!!RAD.find(x,y)},r=SOFT.filter(function(r){return on(a,r.a)&&on(b,r.b)||on(a,r.b)&&on(b,r.a)})[0];return r?r.t:''}
function born(p){var d=p.dt.split('-');return(p.x==='F'?'Dzimusi ':'Dzimis ')+d[0]+'. gada '+(+d[2])+'. '+MENI[d[1]-1]}
function openLog(d){closePanel();if(!d.open)d.showModal();d.scrollTop=0;d.querySelector('h2').focus()}
['radi','dienas','kapi','labot'].forEach(function(i){var d=$(i);outside(d);d.querySelector('[data-x]').onclick=function(){d.close()}});
function chip(id,cls){var b=el('button'),a=el('span'),t=el('span'),y=P.get(id).p;b.type='button';b.className='cilv'+(cls?' '+cls:'');a.className='ava';avatar(a,id);t.append(el('strong',nameOf(id)));if(y.y)t.append(el('small',y.y.replace(/^\*/,'dz. ')));b.append(a,t);b.onclick=function(){$('radi').close();$('dienas').close();$('kapi').close();openCard(P.get(id).p)};return b}
/* Lauks, kurā ieraksta vārdu un izvēlas cilvēku. */
function picker(box,label,done){
 var id=null,l=el('label',label),i=el('input'),u=el('ul');i.type='search';i.id=box.id+'-i';l.htmlFor=i.id;i.placeholder='Vārds un uzvārds';i.autocomplete='off';i.spellcheck=false;box.append(l,i,u);
 function set(v,quiet){id=v;i.value=v?nameOf(v):'';u.replaceChildren();if(!quiet)done()}
 i.oninput=function(){id=null;u.replaceChildren();find(i.value).slice(0,6).forEach(function(h){var li=el('li'),b=el('button'),d=detail(h.id);b.type='button';b.append(el('strong',h.n));if(d)b.append(el('small',d));b.onclick=function(){set(h.id)};li.append(b);u.append(li)});done()};
 i.onfocus=function(){i.select()};i.onkeydown=function(e){if(e.key==='Enter'){e.preventDefault();var b=u.querySelector('button');if(b)b.click()}};
 return{set:set,get:function(){return id},focus:function(){i.focus()}};
}
var ra=picker($('ra'),'Pirmais cilvēks',kinship),rb=picker($('rb'),'Otrais cilvēks',kinship);
function kinship(){
 var out=$('rz'),a=ra.get(),b=rb.get();out.replaceChildren();if(!a||!b)return;
 if(a===b){out.append(el('p','Izvēlies divus dažādus cilvēkus.'));return}
 var r=RAD.find(a,b);if(!r&&softTie(a,b)){out.append(el('p',split(P.get(a).p).name+' un '+split(P.get(b).p).name+' ir '+softTie(a,b)+'. Precīza radniecība vēl nav zināma.'));return}if(!r){out.append(el('p','Saikne starp šiem cilvēkiem kokā vēl nav atrasta.'));return}
 if(r.b){
  function say(id,t){var p=el('p');p.className='rad';p.append(el('b',split(P.get(id).p).name),' ir ',el('em',t[2]?t[0]+' ('+t[2]+')':t[0]));return p}
  out.append(say(b,r.b),say(a,r.a));
 }else out.append(el('p','Vienā vārdā šo radniecību nenosauc, bet abi ir saistīti caur citiem radiem.'));
 out.append(el('h3','Kā viņi ir saistīti'));var ol=el('ol');
 r.steps.forEach(function(s,n){
  var li=el('li');if(n){var how=s.pair?'kopā ar':parents.has(r.steps[n-1].id)&&parents.get(r.steps[n-1].id).has(s.id)?(sexOf(s.id)==='F'?'māte':'tēvs'):sexOf(s.id)==='F'?'meita':sexOf(s.id)==='M'?'dēls':'bērns';var w=el('span',how);w.className='kas';li.append(w)}
  li.append(chip(s.id,s.top?'top':''));if(s.top)r.top.forEach(function(x){if(x!==s.id)li.append(chip(x,'top'))});ol.append(li)});
 if(r.top.length){var k=el('p',r.top.length>1?'Zeltā iezīmēti kopīgie senči.':r.steps.some(function(s,n){return s.top&&n&&n<r.steps.length-1})?'Zeltā iezīmēts kopīgais sencis.':'');k.className='sik';out.append(ol);if(k.textContent)out.append(k)}else out.append(ol);
}
function openRadi(id){var a=me||vp;if(a===id)a=null;ra.set(a,true);rb.set(id||null,true);kinship();openLog($('radi'));if(!a)ra.focus();else if(!id)rb.focus()}
/* Tuvākās dzimšanas dienas pirmās. */
function birthdays(now){
 var t=new Date(now.getFullYear(),now.getMonth(),now.getDate()),r=[];
 P.forEach(function(v,id){var d=/^(\d{4})-(\d\d)-(\d\d)$/.exec(v.p.dt||'');if(!d||(v.p.y||'')[0]!=='*')return;var n=new Date(t.getFullYear(),d[2]-1,+d[3]);if(n<t)n=new Date(t.getFullYear()+1,d[2]-1,+d[3]);r.push({id:id,next:n,age:n.getFullYear()-d[1],days:Math.round((n-t)/864e5),year:d[1]})});
 return r.sort(function(a,b){return a.next-b.next||collator.compare(nameOf(a.id),nameOf(b.id))});
}
function openDienas(){
 var box=$('dz'),all=birthdays(new Date()),last=-1,ul;box.replaceChildren();
 all.forEach(function(b){
  if(b.next.getMonth()!==last){last=b.next.getMonth();box.append(el('h3',MEN[last][0].toUpperCase()+MEN[last].slice(1)));ul=el('ul');box.append(ul)}
  var li=el('li'),when=el('span',b.next.getDate()+'.'),c=chip(b.id),s=c.querySelector('small')||el('small');when.className='datums';
  s.textContent=(b.days===0?'Šodien':b.days===1?'Rīt':NED[b.next.getDay()][0].toUpperCase()+NED[b.next.getDay()].slice(1))+' · '+(b.age%10===1&&b.age%100!==11?b.age+' gads':b.age+' gadi')+(b.days>1&&b.days<31?' · pēc '+b.days+(b.days%10===1&&b.days!==11?' dienas':' dienām'):'');
  if(!s.parentNode)c.lastChild.append(s);if(b.days<2)li.className='driz';li.append(when,c);ul.append(li)});
 $('dz-ics').hidden=!all.length;openLog($('dienas'));
}
$('dz-ics').onclick=function(){
 var two=function(n){return('0'+n).slice(-2)},r=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Dzimtas koks//LV','CALSCALE:GREGORIAN'];
 birthdays(new Date()).forEach(function(b){var d=b.next,e=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1),f=function(x){return x.getFullYear()+two(x.getMonth()+1)+two(x.getDate())};
  r.push('BEGIN:VEVENT','UID:'+b.year+f(d).slice(4)+'-'+r.length+'@dzimtas-koks','DTSTAMP:'+f(new Date())+'T000000Z','DTSTART;VALUE=DATE:'+f(d),'DTEND;VALUE=DATE:'+f(e),'RRULE:FREQ=YEARLY','SUMMARY:'+split(P.get(b.id).p).name.replace(/[,;\\]/g,'\\$&')+' – dzimšanas diena','DESCRIPTION:Dzimšanas gads '+b.year,'TRANSP:TRANSPARENT','END:VEVENT')});
 r.push('END:VCALENDAR');var a=el('a');a.href=URL.createObjectURL(new Blob([r.join('\r\n')],{type:'text/calendar;charset=utf-8'}));a.download='dzimsanas-dienas.ics';document.body.append(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},4e4);
};
$('dz-trukst').onclick=function(){$('dienas').close();openLabot(me,3)};
/* Bildes stāv atsevišķos šifrētos failos; ielādē tikai tās, kuras ir redzamas. */
var FKEY=null,FOTO=new Map(),SEE=window.IntersectionObserver?new IntersectionObserver(function(l){l.forEach(function(x){if(x.isIntersecting){SEE.unobserve(x.target);x.target.load_()}})},{rootMargin:'500px'}):null;
function fkey(){return FKEY||(FKEY=crypto.subtle.importKey('raw',Uint8Array.from(atob(UNITS.ba),function(c){return c.charCodeAt(0)}),'AES-GCM',false,['decrypt']))}
function bilde(f){
 if(f.src)return Promise.resolve(f.src);
 var p=FOTO.get(f.b);if(p)return p;
 p=Promise.all([fkey(),fetch('b/'+f.b+'.enc').then(function(r){if(!r.ok)throw Error('net');return r.arrayBuffer()})]).then(function(x){return crypto.subtle.decrypt({name:'AES-GCM',iv:x[1].slice(0,12)},x[0],x[1].slice(12))}).then(function(b){return URL.createObjectURL(new Blob([b],{type:f.t}))});
 FOTO.set(f.b,p);p.catch(function(){FOTO.delete(f.b)});return p;
}
function lazy(im,f){im.load_=function(){im.classList.remove('nav');bilde(f).then(function(u){im.src=u},function(){im.classList.add('nav')})};SEE?SEE.observe(im):im.load_()}
var flist=[],fpos=0;
function openFoto(list,n){flist=list;stepFoto(n-fpos);if(!photo.open)photo.showModal()}
function stepFoto(d){
 var f=flist[fpos=(fpos+d+flist.length)%flist.length],box=$('foto-in'),im=box.firstElementChild,at=fpos;box.classList.remove('big');im.removeAttribute('src');im.alt=f.caption||'';
 $('foto-cap').textContent=(f.caption||'')+(flist.length>1?' ('+(fpos+1)+' no '+flist.length+')':'');$('foto-ag').hidden=$('foto-uz').hidden=flist.length<2;
 bilde(f).then(function(u){if(at===fpos&&flist[at]===f)im.src=u},function(){if(at===fpos)$('foto-cap').textContent='Bildi neizdevās ielādēt. Pārbaudi internetu un atver to vēlreiz.'});
}
/* Kapavietas: kartītē viena sadaļa, izvēlnē karte ar visām kapsētām. */
var KP=UNITS.kapi,kapOf=new Map();KP.p.forEach(function(k){kapOf.set(k.i,k)});
function away(href,text,label){var a=el('a',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label',label+' (atveras jaunā cilnē)');return a}
function graveEl(id){
 var k=id&&kapOf.get(id);if(!k||k.s==='n')return null;
 var pl=KP.pl[k.k],box=el('section'),with_=k.v?KP.p.filter(function(o){return o!==k&&o.k===k.k&&o.v===k.v}).map(function(o){return split(P.get(o.i).p).name}):[],foot=el('p'),go=el('button','Rādīt kartē');
 box.append(el('h3',k.s==='d'?'Draudzes kapsēta':'Kapavieta'));
 box.append(el('p',(k.s==='t'?'Visticamāk, ':'')+pl.n+(pl.n.indexOf(pl.v)<0?', '+pl.v:'')+(k.v?'. '+k.v[0].toUpperCase()+k.v.slice(1):'')+'.'+(k.s==='d'?' Pats kaps nav zināms.':'')));
 [k.z,k.s==='d'?pl.z:'',with_.length?'Tajā pašā kapavietā: '+with_.join(', ')+'.':''].forEach(function(t){if(t)box.append(el('p',t))});
 foot.className='saites';go.type='button';go.onclick=function(){card.close();openKapi(k.k)};foot.append(go);
 if(k.u)foot.append(away(k.u,'Kapsētas ieraksts','Kapsētas ieraksts: '+nameOf(id)));box.append(foot);return box;
}
function kapPlace(key){
 var pl=KP.pl[key],all=KP.p.filter(function(k){return k.k===key}),box=el('section'),h=el('h4',pl.n),s=el('p',pl.v),by=new Map();
 box.className='kvieta';box.dataset.k=key;h.tabIndex=-1;s.className='sik';box.append(h,s);
 if(pl.la!=null)s.append(' · ',away('https://www.google.com/maps/search/?api=1&query='+pl.la+','+pl.lo,'Atvērt Google kartē','Atvērt Google kartē: '+pl.n));
 if(pl.l||pl.g){var up2=el('button','Uz karti');up2.type='button';up2.className='uzk';up2.onclick=function(){$('karte').scrollIntoView({block:'center'});var q=$('karte').querySelector('.on');if(q)q.focus({preventScroll:true})};s.append(up2)}
 if(pl.z)box.append(Object.assign(el('p',pl.z),{className:'sik'}));
 all.forEach(function(k){var g=k.s==='d'?'d':k.s==='n'?'n':k.v||'?';if(!by.has(g))by.set(g,[]);by.get(g).push(k)});
 by.forEach(function(list,g){
  var u=el('div'),into=box;u.className='kl';
  if(g==='d'){into=el('details');into.append(el('summary',plural(list.length,'sencis','senči')+', kapa vieta nav zināma'));box.append(into)}
  else box.append(Object.assign(el('p',g==='n'?'Šeit miris vai apglabāts, kapa vieta nav zināma':g==='?'?'Vieta kapsētā vēl nav zināma':g[0].toUpperCase()+g.slice(1)),{className:'kvt'}));
  list.forEach(function(k){var c=chip(k.i,up.has(k.i)?'top':''),m=c.querySelector('small'),t=k.s==='t'?'visticamāk':k.s==='p'?'piemiņas ieraksts':'';if(t){if(!m){m=el('small');c.lastChild.append(m)}m.textContent+=(m.textContent?' · ':'')+t}u.append(c)});into.append(u)});
 return box;
}
function openKapi(key){
 var map=$('karte'),list=$('kp'),K=KP.karte,known=function(k){return KP.p.some(function(p){return p.k===k&&p.s!=='d'&&p.s!=='n'})},n=function(f){return KP.p.filter(f).length};
 var good=n(function(p){return p.s!=='d'&&p.s!=='n'}),par=n(function(p){return p.s==='d'});
 $('kp-ievads').textContent='Te ir '+plural(good,'cilvēks','cilvēki')+', kuru kapsēta ir zināma, un '+plural(par,'senāks radinieks','senāki radinieki')+', kuriem zināma tikai draudze. Pieskaries vietai kartē.';
 map.innerHTML='<svg viewBox="0 0 '+K.w+' '+K.h+'" aria-hidden="true"><path class="cit" d="'+K.cit+'"/><path class="lv" d="'+K.lv+'"/><path class="ez" d="'+K.ezeri+'"/><path class="up" d="'+K.upes+'"/><g class="ause" transform="translate(50 96)"><path d="M0-34 10-10 34 0 10 10 0 34-10 10-34 0-10-10ZM-20-20-10-10M20-20 10-10M-20 20-10 10M20 20 10 10"/></g><text x="50" y="50" text-anchor="middle">Z</text></svg>';
 Object.keys(KP.pl).forEach(function(k){
  var pl=KP.pl[k];if(!pl.l)return;var set=Object.keys(KP.pl).filter(function(o){return o===k||KP.pl[o].g===k}),c=n(function(p){return set.indexOf(p.k)>=0}),b=el('button');
  b.type='button';b.className='kvp m-'+pl.m+(set.some(known)?' zin':'');b.dataset.k=k;b.style.left=pl.x+'%';b.style.top=pl.y+'%';b.append(el('i',String(c)),el('span',pl.l));b.setAttribute('aria-label',pl.l+': '+plural(c,'cilvēks','cilvēki'));
  b.onclick=function(){kapGo(k)};map.append(b)});
 list.replaceChildren();
 var keys=Object.keys(KP.pl),there=function(k){return KP.pl[k].l||KP.pl[k].g};
 [['Zināmās kapavietas',keys.filter(function(k){return there(k)&&known(k)})],['Draudžu kapsētas',keys.filter(function(k){return there(k)&&!known(k)})],['Ārpus Latvijas',keys.filter(function(k){return!there(k)})]].forEach(function(g){list.append(el('h3',g[0]));g[1].forEach(function(k){list.append(kapPlace(k))})});
 var miss=KP.nav.filter(function(i){return P.has(i)}).sort(function(a,b){return up.has(b)-up.has(a)||collator.compare(nameOf(a),nameOf(b))}),d=el('details'),u=el('div'),b=el('button','Pastāstīt, kur kāds apglabāts');
 list.append(el('h3','Kaps vēl nav atrasts'));d.append(el('summary',plural(miss.length,'cilvēks','cilvēki')));u.className='kl';miss.forEach(function(i){u.append(chip(i,up.has(i)?'top':''))});d.append(u);b.type='button';b.className='btn';b.onclick=function(){$('kapi').close();openLabot(null,1)};
 var w=el('p');w.append(b);list.append(d,w);if(up.size)list.append(Object.assign(el('p','Zeltā iezīmēti izvēlētā cilvēka tiešie senči: '+split(P.get(vp).p).name+'.'),{className:'sik'}));
 openLog($('kapi'));if(key)kapGo(KP.pl[key].g&&key||key);
}
function kapGo(key){
 var s=$('kp').querySelector('[data-k="'+key+'"]'),pin=KP.pl[key].g||key;if(!s)return;
 $('kapi').querySelectorAll('.on').forEach(function(x){x.classList.remove('on')});s.classList.add('on');var p=$('karte').querySelector('[data-k="'+pin+'"]');if(p)p.classList.add('on');
 s.querySelectorAll('details').forEach(function(d){d.open=true});s.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});s.querySelector('h4').focus({preventScroll:true});
}
/* Ziņa Tomam: lapa pati neko nesūta, tikai sagatavo tekstu e-pastam vai citai lietotnei. */
var KINDS=['Labot kļūdu','Pastāstīt vairāk','Pievienot bildi','Dzimšanas diena','Jauns radinieks'],about=null,kind=0;
KINDS.forEach(function(t,n){var b=el('button',t);b.type='button';b.setAttribute('role','radio');b.onclick=function(){kind=n;fixText()};$('lb-veidi').append(b)});
function fixText(){
 Array.from($('lb-veidi').children).forEach(function(b,n){b.setAttribute('aria-checked',String(n===kind))});
 var p=about&&P.get(about).p,who=p?p.n+(p.y?' ('+p.y.replace(/^\*/,'dz. ')+')':''):'',text=$('lb-teksts').value.trim(),from=$('lb-vards').value.trim(),
  body=[KINDS[kind]+(who?': '+who:''),'',text||'…','',from?'No: '+from:'',kind===2?'(Bildi pievienoju šai ziņai.)':''].filter(function(x,i,a){return x||a[i-1]}).join('\n');
 $('lb-epasts').href='mailto:'+(UNITS.mail||'')+'?subject='+encodeURIComponent('Dzimtas koks: '+(p?split(p).name:KINDS[kind].toLowerCase()))+'&body='+encodeURIComponent(body);$('lb-ok').textContent='';return body;
}
function openLabot(id,k){about=id&&P.has(id)?id:null;kind=k||0;$('lb-par').textContent=about?'Par cilvēku: '+nameOf(about):'Par koku kopumā vai kādu, kura te vēl nav.';$('lb-teksts').value='';if(!$('lb-vards').value&&me)$('lb-vards').value=split(P.get(me).p).name;fixText();openLog($('labot'))}
$('lb-teksts').oninput=$('lb-vards').oninput=fixText;$('lb-dalit').hidden=!navigator.share;
$('lb-dalit').onclick=function(){navigator.share({title:'Dzimtas koks',text:fixText()}).catch(function(){})};
$('lb-kopet').onclick=function(){var t=fixText(),ok=function(){$('lb-ok').textContent='Teksts nokopēts. Ielīmē to ziņā Tomam.'};if(navigator.clipboard)navigator.clipboard.writeText(t).then(ok,function(){$('lb-ok').textContent='Neizdevās nokopēt. Nosūti e-pastā.'});};
$('p-radi').onclick=function(){openRadi(vp&&vp!==me?vp:null)};$('p-dienas').onclick=openDienas;$('p-kapi').onclick=function(){openKapi()};$('p-labot').onclick=function(){closePanel();openLabot(null,4)};

/* ---------- zīmētais koks ---------- */
(function(){
 var t=$('koks'),w=$('wrap'),W=+t.getAttribute('width'),H=+t.getAttribute('height'),s=1,x=0,y=0,F=1;
 function lim(v){return Math.max(F*.7,Math.min(4,v))}
 function ap(){t.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) scale('+s.toFixed(4)+')'}
 function geo(){F=Math.min(w.clientWidth/W,w.clientHeight/H)*.95}
 window.TREEFIT=function(){geo();var a=w.clientWidth,b=w.clientHeight;s=F;x=(a-W*s)/2;y=(b-H*s)/2+(a<760?0:10);ap()};
 function z(mx,my,k){var n=lim(s*k);x=mx-(mx-x)*(n/s);y=my-(my-y)*(n/s);s=n;ap()}
 w.addEventListener('wheel',function(e){e.preventDefault();var r=w.getBoundingClientRect();z(e.clientX-r.left,e.clientY-r.top,Math.exp(-e.deltaY*.0016))},{passive:false});
 drag(w,{get:function(){return[s,x,y]},set:function(a,b,c){s=a;x=b;y=c;ap()},clamp:lim,tap:function(a,b){z(a,b,s<.42?.9/s:F/s)}});
 $('zin').onclick=function(){z(w.clientWidth/2,w.clientHeight/2,1.55)};$('zout').onclick=function(){z(w.clientWidth/2,w.clientHeight/2,1/1.55)};
 $('zfit').onclick=function(){geo();s=F;x=(w.clientWidth-W*s)/2;y=(w.clientHeight-H*s)/2;ap()};
 var leaf=new Map(),vb=t.viewBox.baseVal;t.querySelectorAll('.lapa').forEach(function(n){leaf.set(n.dataset.id,n)});
 function at(n){var m=/translate\(([-\d.]+) ([-\d.]+)\)/.exec(n.getAttribute('transform'));return[+m[1]-vb.x,+m[2]-vb.y]}
 function go(n,k){var c=at(n);s=lim(k);x=w.clientWidth/2-c[0]*s;y=w.clientHeight/2-c[1]*s;ap()}
 /* Atrod lapu zīmētajā kokā un iezīmē atrastos cilvēkus. */
 window.TREEGO=function(id){var n=leaf.get(id);if(n)go(n,Math.max(s,.9))};
 window.TREEMARK=function(){leaf.forEach(function(n,id){n.classList.toggle('es',id===(vp||me));n.classList.toggle('hl',hitIds.has(id));n.classList.toggle('cur',curHit>=0&&hits[curHit]===id)})};
 /* No tāluma pieskāriens pietuvina, tuvumā atver kartīti. */
 tap(w,'.lapa',function(n){if(s<.42)go(n,.9);else openCard(P.get(n.dataset.id).p)});
 addEventListener('resize',function(){if(mode==='drawn')TREEFIT()});
})();

/* ---------- senču loks ---------- */
/* Cilvēks vidū, ap viņu vecāki, vecvecāki un tālāk. Līdz piektajai paaudzei katram sencim ir vienāda vieta, tāpēc uzreiz redz, kura vēl trūkst. */
var LOKS=(function(){
 var w=$('lwrap'),t=$('lsvg'),s=1,x=0,y=0,F=1,who=null,view='senci',twin=null,both=new Set(),close=new Set(),all=[],tall=false,near=true,O=[0,0],SW=1,SH=1,R=1,
  RING=[70,114,112,112,118,114,110,106,102],RINGP=[56,104,106,110,118,114,110,106,102],EVEN=5,
  HUES=[[198,216,230],[204,224,195],[243,211,198],[224,210,228],[240,224,184],[194,222,217],[233,213,192],[213,216,236]],
  TONE=[[198,216,230],[204,224,195],[243,211,198],[224,210,228]],BASE=[0,14,14,13,12.5,12,11.5],cx=document.createElement('canvas').getContext('2d'),FONT=getComputedStyle(document.body).fontFamily;
 function slim(){return innerWidth<=760}
 function unknown(id){return /nav (zinām|norādīt)/.test(nameOf(id))}
 function pair(id){
  var f=null,m=null,rest=[];Array.from(parents.get(id)||[]).forEach(function(p){if(unknown(p))return;var q=sexOf(p);if(q==='M'&&!f)f=p;else if(q==='F'&&!m)m=p;else rest.push(p)});
  rest.forEach(function(p){if(!f&&sexOf(p)!=='F')f=p;else if(!m&&sexOf(p)!=='M')m=p});return[f,m];
 }
 function grow(id,g,i,seen){
  var n={id:id,g:g,i:i,k:[]};if(g>13||seen.has(id))return n;var next=new Set(seen);next.add(id);
  pair(id).forEach(function(p,j){if(p)n.k.push(grow(p,g+1,i*2+j,next));else if(g<EVEN)n.k.push({id:null,of:id,mom:j,g:g+1,i:i*2+j,k:[]})});return n;
 }
 /* Ja abi laulātie ir brālēns un māsīca, kopīgie vecvecāki pilnā apjomā ir pie viena bērna, bet pie otra ir raustīta atkārtojuma vieta. */
 function join(root){
  var got=[];(function go(n){n.k.forEach(go);if(n.k.length<2||!n.k[0].id||!n.k[1].id)return;var f=n.k[0],m=n.k[1];
   f.k.some(function(p){return m.k.some(function(q){var a=p.k.map(function(c){return c.id}).join(),b=q.k.map(function(c){return c.id}).join();if(!p.id||!q.id||p.id===q.id||a!==b||!p.k.some(function(c){return c.id}))return false;
    n.join={k:p.k};q.k=p.k.map(function(c){return c.id?{id:null,same:c.id,g:c.g,i:q.i*2+c.i%2,k:[]}:c});p.k.forEach(function(k){if(k.id)k.gold=true});got.push(n);return true})})})(root);
  return got;
 }
 /* Uz otru pusi: bērni, mazbērni un tālāk, vecākie pa kreisi. */
 function birth(id){var m=/^\*?(\d{4})/.exec(P.get(id).p.y||'');return m?+m[1]:0}
 function kidsOf(id){return Array.from(children.get(id)||[]).map(function(k,i){return[k,birth(k)||9999,i]}).sort(function(a,b){return a[1]-b[1]||a[2]-b[2]}).map(function(k){return k[0]})}
 function descend(id,g,i,seen){var n={id:id,g:g,i:i,k:[]};if(g>13||seen.has(id))return n;var next=new Set(seen);next.add(id);n.k=kidsOf(id).map(function(k){return descend(k,g+1,i,next)});return n}
 /* Krāsu dod pirmais zarojums zem izvēlētā cilvēka. */
 function branch(root){var n=root,chain=[root];while(n.k.length===1){n=n.k[0];chain.push(n)}chain.forEach(function(q){q.i=-1});n.k.forEach(function(q,j){(function go(r){r.i=j;r.k.forEach(go)})(q)});return n.k}
 /* Kam pēcnācēju nav, tam tuvāk vidum vajag platāku vietu, lai vārds būtu salasāms. */
 var depth=1;
 function tips(n){return n.k.reduce(function(a,k){return a+tips(k)},0)||(view==='pecnaceji'&&n.g?Math.max(1,Math.min(3.6,inner(depth)/inner(n.g))):1)}
 function spread(n,a,b){
  n.a=a;n.b=b;all.push(n);var sum=n.k.reduce(function(q,k){return q+tips(k)},0),at=a;
  n.k.forEach(function(k,j){var part=view==='senci'&&k.g<=EVEN?(b-a)/2:(b-a)*tips(k)/sum;spread(k,at,at+part);at+=part});
 }
 function ring(g){var r=tall?RINGP:RING;return r[Math.min(g,r.length-1)]}
 function inner(g){var r=0;for(var i=0;i<g;i++)r+=ring(i);return r}
 function pt(r,a){return(r*Math.cos(a)).toFixed(2)+' '+(r*Math.sin(a)).toFixed(2)}
 function arc(r1,r2,a,b){var big=b-a>Math.PI?1:0;return'M'+pt(r1,a)+'L'+pt(r2,a)+'A'+r2+' '+r2+' 0 '+big+' 1 '+pt(r2,b)+'L'+pt(r1,b)+'A'+r1+' '+r1+' 0 '+big+' 0 '+pt(r1,a)+'Z'}
 function wide(txt,f){cx.font='600 '+f+'px '+FONT;return cx.measureText(txt).width}
 function wrap(txt,max,f){var out=[],ok=true;txt.split(/\s+/).forEach(function(q){if(wide(q,f)>max)ok=false;var l=out.length-1;if(l>=0&&wide(out[l]+' '+q,f)<=max)out[l]+=' '+q;else out.push(q)});return ok?out:null}
 /* Lielākie burti, ar kuriem vārds ietilpst savā vietā. */
 function size(rows,years,W,H,f){for(;f>=2.4;f-=f>6?.5:.2){var l=[];if(rows.every(function(q){var k=wrap(q,W,f);if(k)l=l.concat(k);return k})&&(!years||wide(years,f*.86)<=W)&&(l.length+(years?.95:0))*f*1.16<=H)return{l:l,y:years,f:f}}return null}
 function fitText(p,g,W,H){
  var v=split(p),yr=(p.y||'').replace(/^\*/,'dz. '),f=BASE[Math.min(g,BASE.length-1)],born=v.maiden.slice(1,-1),plain=size([v.name],'',W,H,f),r;if(!plain)return null;
  if(born&&g<=4&&(r=size([v.name,born],yr,W,H,f))&&r.f>=.84*plain.f)return r;
  /* Tālākajos lokos sievai svarīgāks par gadiem ir dzimtais uzvārds: citādi visi vienā zarā izskatās pēc vienas dzimtas. */
  if(born&&view==='senci'){var low=g<=4?.7:.55;if((r=size([v.name,born],yr,W,H,f))&&r.f>=.84*plain.f)return r;if((r=size([v.name,born],'',W,H,f))&&r.f>=low*plain.f)return r;if((r=size([v.name+' '+born],'',W,H,f))&&r.f>=low*plain.f)return r}
  return yr&&(r=size([v.name],yr,W,H,f))&&r.f>=.84*plain.f?r:plain;
 }
 function tone(n){if(view==='pecnaceji'){if(n.i<0)return'#efe3c9';var h=HUES[n.i%HUES.length],e=Math.min(.4,Math.max(0,n.g-1)*.07);return'rgb('+h.map(function(q){return Math.round(q+(251-q)*e)}).join(',')+')'}
  if(n.g<2)return'#efe3c9';var c=TONE[Math.floor(n.i/Math.pow(2,n.g-2))%4],k=Math.min(.42,(n.g-2)*.085);return'rgb('+c.map(function(q){return Math.round(q+(251-q)*k)}).join(',')+')'}
 function slot(n){
  var r1=inner(n.g),r2=r1+ring(n.g),mid=(n.a+n.b)/2,span=n.b-n.a,flat=!tall&&n.g<=3&&(n.b-n.a)*(r1+r2)/2>.8*(r2-r1),turn=flat?mid*180/Math.PI+90:mid*180/Math.PI+(Math.cos(mid)<-1e-9?180:0),
   half=Math.sin(Math.min(span,Math.PI/2)/2),W=flat?2*(r1+12)*half-8:r2-r1-12,H=flat?r2-r1-12:2*(r1+(n.g===1?26:5))*half-(n.g>5?.8:5),at='translate('+pt((r1+r2)/2,mid)+') rotate('+turn.toFixed(2)+')',path='<path d="'+arc(r1,r2,n.a,n.b)+'"';
  if(n.same){var sp=split(P.get(n.same).p),girl=sexOf(n.same)==='F',again=girl?'tā pati':'tas pats',z=null,b0=BASE[Math.min(n.g,BASE.length-1)];z=size([sp.name],again,W,H,b0)||size([sp.name],'',W,H,b0);n.f=z?z.f:0;var o2='',tt=nameOf(n.same)+' ('+again+' cilvēks, kas blakus zelta rāmī)';
   if(z){var h2=z.l.length*z.f*1.16+(z.y?z.f*1.02:0),y2=z.f*.93-h2/2;z.l.forEach(function(q,j){o2+='<tspan x="0" y="'+(y2+j*z.f*1.16).toFixed(2)+'">'+esc(q)+'</tspan>'});if(z.y)o2+='<tspan class="g" x="0" y="'+(y2+z.l.length*z.f*1.16).toFixed(2)+'" font-size="'+(z.f*.86).toFixed(2)+'">'+again+'</tspan>'}
   return'<g class="sl pats'+(both.size?both.has(n.same)?' kop':' bal':'')+'" role="button" tabindex="0" data-id="'+esc(n.same)+'" data-g="'+n.g+'" data-f="'+n.f.toFixed(2)+'" aria-label="'+esc(tt)+'"><title>'+esc(tt)+'</title>'+path+'/><text transform="'+at+'" text-anchor="middle" font-size="'+n.f.toFixed(2)+'">'+o2+'</text></g>'}
  if(!n.id){var say=(n.mom?'Māte':'Tēvs')+' vēl nav '+(n.mom?'zināma':'zināms')+': '+nameOf(n.of);return'<g class="sl tuks" role="button" tabindex="0" data-of="'+esc(n.of)+'" aria-label="'+esc(say)+'"><title>'+esc(say)+'</title>'+path+'/><text transform="'+at+'" text-anchor="middle" dy=".35em" font-size="'+Math.min(20,H*.7).toFixed(1)+'">?</text></g>'}
  /* Seja stāv taisni: virs vārda, ja vietā ir augstums, citādi vārda priekšā, tuvāk vidum. */
  var p=P.get(n.id).p,v=split(p),full=v.name+(v.maiden?' '+v.maiden:'')+(p.y?', '+p.y.replace(/^\*/,'dz. '):''),face=FACES[n.id],d=0,side=false,q=null,out='',pic='',fx=0,fy=0,tx=0,ty=0,rad=turn*Math.PI/180;
  if(face){d=Math.min(flat?46:44,H*.5);if(H>=74)q=fitText(p,n.g,W,H-d-4);if(!q||q.f<8){var top=null,whole=fitText(p,n.g,W,H),best=0;[44,36,29,23,18].forEach(function(z){if(z>H-3||z>W*.45)return;var k=fitText(p,n.g,W-z-6,H);if(k&&(!top||best<.85*Math.min(whole.f,11)&&k.f>best+.4)){top=k;best=k.f;d=z}});q=top;side=!!q}if(!q){d=0;side=false}}
  if(!d)q=fitText(p,n.g,W,H);n.f=q?q.f:0;
  if(q){
   var lh=q.f*1.16,h=q.l.length*lh+(q.y?q.f*1.02:0);
   if(d&&side){var dir=!flat&&Math.cos(mid)<-1e-9?1:-1;fx=dir*(W-d)/2;tx=-dir*(d+6)/2}else if(d){fy=-(h+4)/2;ty=(d+4)/2}
   var y0=ty-h/2+q.f*.93;q.l.forEach(function(z,j){out+='<tspan x="'+tx.toFixed(1)+'" y="'+(y0+j*lh).toFixed(2)+'">'+esc(z)+'</tspan>'});if(q.y)out+='<tspan class="g" x="'+tx.toFixed(1)+'" y="'+(y0+q.l.length*lh).toFixed(2)+'" font-size="'+(q.f*.86).toFixed(2)+'">'+esc(q.y)+'</tspan>';out='<text transform="'+at+'" text-anchor="middle" font-size="'+q.f.toFixed(2)+'">'+out+'</text>';
   if(d){var ox=(r1+r2)/2*Math.cos(mid)+fx*Math.cos(rad)-fy*Math.sin(rad),oy=(r1+r2)/2*Math.sin(mid)+fx*Math.sin(rad)+fy*Math.cos(rad);pic='<image href="'+face+'" x="'+(ox-d/2).toFixed(1)+'" y="'+(oy-d/2).toFixed(1)+'" width="'+d.toFixed(1)+'" height="'+d.toFixed(1)+'" clip-path="url(#lkf)"/><circle class="seja" cx="'+ox.toFixed(1)+'" cy="'+oy.toFixed(1)+'" r="'+(d/2).toFixed(1)+'"/>'}
  }
  return'<g class="sl'+(both.size?both.has(n.id)?' kop':' bal':'')+(n.gold?' zelts':'')+'" role="button" tabindex="0" data-id="'+esc(n.id)+'" data-g="'+n.g+'" data-f="'+n.f.toFixed(2)+'" aria-label="'+esc(full)+'"><title>'+esc(full)+'</title>'+path+' fill="'+(both.has(n.id)?close.has(n.id)?'#efce79':'#f6e5b4':tone(n))+'"/>'+pic+out+'</g>';
 }
 function esc(z){return String(z).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
 function tree(){if(view!=='pecnaceji')return grow(who,0,0,new Set());var r=descend(who,0,0,new Set());branch(r);return r}
 function draw(){
  all=[];tall=slim();info();$('jwrap').hidden=view!=='muzi';$('lwrap').hidden=$('lctl').hidden=view==='muzi';if(!who){t.innerHTML='';JOSLA(null);return}if(view==='muzi'){JOSLA(grow(who,0,0,new Set()));return}
  var root=tree();if(view==='senci')join(root);depth=1;(function go(q){depth=Math.max(depth,q.g);q.k.forEach(go)})(root);spread(root,tall?-Math.PI/2:Math.PI,tall?Math.PI/2:2*Math.PI);
  var deep=all.reduce(function(m,n){return Math.max(m,n.g)},1),r0=ring(0),face=FACES[who],v=split(P.get(who).p);R=inner(deep+1);
  O=tall?[r0+10,R+10]:[R+10,R+10];SW=tall?R+r0+20:2*R+20;SH=tall?2*R+20:R+r0+48;t.setAttribute('width',SW);t.setAttribute('height',SH);t.setAttribute('viewBox',[-O[0],-O[1],SW,SH].join(' '));
  t.innerHTML='<defs><clipPath id="lkvid"><circle r="'+(r0-5)+'"/></clipPath><clipPath id="lkf" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".5"/></clipPath></defs>'+all.slice(1).map(slot).join('')+
   '<g class="sl vidus" role="button" tabindex="0" data-id="'+esc(who)+'" data-g="0" data-f="16" aria-label="'+esc(nameOf(who))+'"><circle r="'+(r0-2)+'"/>'+(face?'<image href="'+face+'" x="'+(5-r0)+'" y="'+(5-r0)+'" width="'+(2*r0-10)+'" height="'+(2*r0-10)+'" preserveAspectRatio="xMidYMid slice" clip-path="url(#lkvid)"/>':'<text text-anchor="middle" dy=".35em" font-size="30">'+esc(initials(who))+'</text>')+(tall?'':'<text text-anchor="middle" y="'+(r0+22)+'" font-size="17">'+esc(v.name)+'</text>')+'</g>';
 }
 /* Visi senči kopā ar pašu cilvēku. */
 function line(id){var z=new Set();(function go(q){if(z.has(q)||unknown(q))return;z.add(q);(parents.get(q)||[]).forEach(go)})(id);return z}
 function match(){both=new Set();close=new Set();if(!twin||!who||view!=='senci')return;var a=line(who),o=line(twin);a.forEach(function(q){if(o.has(q))both.add(q)});close=new Set(nearest())}
 function nearest(){return Array.from(both).filter(function(q){return!Array.from(children.get(q)||[]).some(function(k){return both.has(k)})})}
 function note(){
  var o=$('lkt');o.replaceChildren();o.hidden=!(twin&&view==='senci');if(o.hidden)return;
  if(twin===who){o.append('Izvēlies citu cilvēku.');return}
  var r=RAD.find(who,twin),n=nearest(),a=split(P.get(twin).p).name;
  if(r&&r.b)o.append(el('b',a),': '+r.b[0]+'. ');else if(softTie(who,twin))o.append(el('b',a),': '+softTie(who,twin)+'. ');
  if(!both.size){o.append('Kopīgu senču kokā nav.');return}
  if(both.has(twin)||both.has(who)){o.append('Tā ir viena tiešā līnija.');return}
  o.append(plural(both.size,'kopīgs sencis','kopīgi senči')+', lokā zeltā. Tuvākie: '+n.map(function(q){return split(P.get(q).p).name}).join(', ').replace(/, ([^,]*)$/,' un $1')+'.');
 }
 function row(box,l,v,full){var d=el('div');d.append(el('span',l),el('b',v));if(full)d.className='viss';box.append(d)}
 function key(c,txt){var d=el('div'),i=el('i');i.style.background=c;d.append(i,el('span',txt));$('lkz').append(d)}
 function info(){
  var box=$('lks'),down=view==='pecnaceji',time=view==='muzi';box.replaceChildren();$('lkz').replaceChildren();match();note();
  $('lkn').querySelector('label').textContent=down?'Pēcnācēju loks':time?'Mūžu josla':'Senču loks';[['lm1','senci'],['lm2','pecnaceji'],['lm3','muzi']].forEach(function(q){var on=q[1]===view;$(q[0]).classList.toggle('on',on);$(q[0]).setAttribute('aria-pressed',String(on))});
  $('lkd').hidden=!who||time;$('lkc').hidden=!who||view!=='senci'||!$('lko').hidden;$('lkq').hidden=down;$('lkd').firstElementChild.textContent=down?'Pa paaudzēm':'Cik senču zināms';
  if(view!=='senci')$('lko').hidden=true;
  if(!who){$('lkk').textContent='Ieraksti savu vārdu, un '+(down?'atvērsies tavi bērni, mazbērni un tālāk.':time?'redzēsi savu senču mūžus pa gadiem.':'atvērsies visi tavi senči vienā lokā.');return}
  var root=tree(),lv=[],four=[],seen=new Set();
  (function go(n){if(n.id&&n.g){lv[n.g]=(lv[n.g]||new Set());down?lv[n.g].add(n.id):lv[n.g].add(n.i);seen.add(n.id);if(n.g===2)four[n.i]=n}n.k.forEach(go)})(root);
  if(down){
   $('lkk').textContent=seen.size?'Kokā ir '+plural(seen.size,'pēcnācējs','pēcnācēji')+' '+plural(lv.length-1,'paaudzē','paaudzēs')+'.':'Šim cilvēkam bērni kokā nav ierakstīti. Ieraksti, piemēram, savas vecmāmiņas vārdu.';$('lkd').hidden=!seen.size;
   for(var h=1;h<lv.length;h++)row(box,AHEAD[h]||h+' paaudzes uz priekšu',lv[h].size);
   var top=root;while(top.k.length===1)top=top.k[0];top.k.forEach(function(n){var z=new Set();(function go(q){q.k.forEach(function(k){z.add(k.id);go(k)})})(n);key(tone(n),split(P.get(n.id).p).name+(z.size?' · '+plural(z.size,'pēcnācējs','pēcnācēji'):''))});return}
  if(time)return;
  $('lkk').textContent=seen.size?'Zinām '+plural(seen.size,'senci','senčus')+' '+plural(lv.length-1,'paaudzē','paaudzēs')+'.':'Šī cilvēka vecāki kokā vēl nav ierakstīti.';
  for(var g=1;g<=EVEN&&g<=Math.max(2,lv.length);g++){var n=lv[g]?lv[g].size:0,m=Math.pow(2,g);row(box,BACK[g]||g+' paaudzes atpakaļ',n+' no '+m,n===m)}
  /* Radinieku laulības starp senčiem: kopīgie vecvecāki lokā ir zelta rāmī un vēlreiz raustītā vietā. */
  var own=grow(who,0,0,new Set()),near2=join(own),nm=function(id){return split(P.get(id).p).name};
  near2.forEach(function(n){$('lkk').append(el('span',' '+nm(n.k[0].id)+' un '+nm(n.k[1].id)+' bija brālēns un māsīca, tāpēc viņu kopīgie vecvecāki '+n.join.k.filter(function(k){return k.id}).map(function(k){return nm(k.id)}).join(' un ')+' lokā ir divreiz.'))});
  four.forEach(function(n){var old=null;(function go(q){var h=q.id&&/\d{4}/.exec(P.get(q.id).p.y||'');if(h&&(!old||+h[0]<old))old=+h[0];q.k.forEach(go)})(n);key(tone(n),split(P.get(n.id).p).name+(old?' · līdz '+old+'. gadam':''))});
 }
 function lim(v){return Math.max(F*.8,Math.min(9,v))}
 function ap(){t.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) scale('+s.toFixed(4)+')'}
 function area(){var k=slim();return k?{l:6,t:$('lkp').getBoundingClientRect().bottom+8,r:6,b:126}:{l:16,t:66,r:16,b:14}}
 /* Lielākais mērogs, kurā loks neiet zem vārda lauka un pogām. */
 function whole(){
  var a=area(),W=w.clientWidth,H=w.clientHeight,q=[],r0=ring(0),bars=tall?[]:['lkp','lctl','more'].map(function(i){var b=$(i).getBoundingClientRect();return[b.left-12,b.top-10,b.right+12,b.bottom+10]});
  all.slice(1).forEach(function(n){var r=inner(n.g)+ring(n.g);[n.a,(n.a+n.b)/2,n.b].forEach(function(v){q.push([r*Math.cos(v),r*Math.sin(v)])})});q.push([-r0,0],[r0,tall?r0:r0+30]);
  var x1=Infinity,x2=-Infinity,y1=Infinity,y2=-Infinity;q.forEach(function(v){x1=Math.min(x1,v[0]);x2=Math.max(x2,v[0]);y1=Math.min(y1,v[1]);y2=Math.max(y2,v[1])});
  var top=Math.min((W-a.l-a.r)/(x2-x1),(H-a.t-a.b)/(y2-y1),1.25),k=top,cy=0,cx0=0;
  function hit(ox,oy){return q.some(function(v){var u=ox+v[0]*k,o=oy+v[1]*k;return bars.some(function(b){return u>b[0]&&u<b[2]&&o>b[1]&&o<b[3]})})}
  search:for(;k>top*.45;k*=.98){cy=H-a.b-y2*k;if(tall)cy=a.t+(H-a.t-a.b)/2-(y1+y2)/2*k;var lo=a.l-x1*k,hi=W-a.r-x2*k,mid=(lo+hi)/2;for(var j=0;j<=24;j++){cx0=mid+(j%2?1:-1)*Math.ceil(j/2)*(hi-lo)/24;if(!hit(cx0,cy))break search}}
  F=s=k;x=cx0-O[0]*s;y=cy-O[1]*s;near=false;ap();
 }
 function start(){if(view==='muzi'||!who)return;whole();if(tall&&who){var a=area();s=Math.max(F,Math.min(1.02,(w.clientWidth-20)/372));x=-8;y=a.t+(w.clientHeight-a.t-a.b)/2-O[1]*s;ap()}near=true}
 function z(mx,my,k){var n=lim(s*k);x=mx-(mx-x)*(n/s);y=my-(my-y)*(n/s);s=n;near=false;ap()}
 w.addEventListener('wheel',function(e){e.preventDefault();var r=w.getBoundingClientRect();z(e.clientX-r.left,e.clientY-r.top,Math.exp(-e.deltaY*(e.ctrlKey?.008:.0016)))},{passive:false});
 drag(w,{get:function(){return[s,x,y]},set:function(a,b,c){s=a;x=b;y=c;near=false;ap()},clamp:lim,tap:function(a,b){z(a,b,1.8)}});
 $('lin').onclick=function(){z(w.clientWidth/2,w.clientHeight/2,1.5)};$('lout').onclick=function(){z(w.clientWidth/2,w.clientHeight/2,1/1.5)};$('lfit').onclick=function(){near&&tall?whole():start()};
 /* Ja burti vēl ir par sīku, pieskāriens pietuvina; citādi atver kartīti. */
 tap(w,'.sl',function(n){
  if(n.dataset.of)return openLabot(n.dataset.of,4);
  var f=+n.dataset.f;if(f*s<6.5&&f>0){var b=n.querySelector('path').getBoundingClientRect(),r=w.getBoundingClientRect(),k=lim(12.5/f)/s;z(b.left+b.width/2-r.left,b.top+b.height/2-r.top,k);x+=w.clientWidth/2-(b.left+b.width/2-r.left);y+=w.clientHeight/2-(b.top+b.height/2-r.top);ap();return}
  openCard(P.get(n.dataset.id).p)});
 /* ---------- mūžu josla ---------- */
 /* Katram sencim sava līnija no dzimšanas līdz nāvei. Gadu izvēlas uz lineāla, un blakus parādās, cik vecs katrs toreiz bija. */
 var EVENTS=[[1819,'dzimtbūšanas atcelšana Vidzemē','Brīvlaišana'],[1905,'revolūcija','Revolūcija'],[1918,'Latvijas valsts dibināšana','Latvijas valsts'],[1941,'jūnija deportācija','Deportācija'],[1949,'marta deportācija','Deportācija'],[1991,'neatkarības atjaunošana','Neatkarība']],NOW=new Date().getFullYear(),year=1918,rows=[],from=1800;
 function pos(q){return(q-from)/(NOW-from)*100}
 function JOSLA(root){
  var list=$('jl');list.replaceChildren();rows=[];$('jt').hidden=!root;if(!root)return;
  var got=new Map(),none=0;(function go(n){if(n.id&&!got.has(n.id))got.set(n.id,n);n.k.forEach(go)})(root);
  got.forEach(function(n){var m=/^([*†]?)(\d{4})(?:–(\d{4})\??)?$/.exec(P.get(n.id).p.y||'');if(!m){none++;return}var b=m[1]==='†'?null:+m[2],d=m[1]==='†'?+m[2]:m[3]?+m[3]:null;rows.push({n:n,b:b,d:d,live:!d&&b>=1930})});
  rows.sort(function(a,b){return(b.b||b.d-50)-(a.b||a.d-50)||a.n.g-b.n.g});
  from=Math.floor((Math.min.apply(null,rows.map(function(r){return r.b||r.d-30}).concat([NOW-60]))-4)/10)*10;if(year<from)year=1918;
  rows.forEach(function(r){
   var p=P.get(r.n.id).p,v=split(p),b=el('button'),name=el('span'),bar=el('i'),tr=el('span'),age=el('em'),a=r.b||r.d-30,z=r.d||(r.live?NOW:Math.min(NOW,r.b+45));
   b.type='button';b.className='jr'+(r.n.id===who?' es':'');b.dataset.id=r.n.id;name.className='jv';tr.className='jz';var ava=el('span');ava.className='ava';avatar(ava,r.n.id);name.append(ava,el('b',v.name),el('small',(p.y||'').replace(/^\*/,'dz. ')));
   bar.style.left=pos(a)+'%';bar.style.width=Math.max(.6,pos(z)-pos(a))+'%';bar.style.setProperty('--t',tone(r.n));if(!r.d&&!r.live)bar.className='beigas';if(!r.b)bar.className='sakums';age.className='jg';tr.append(bar,age);b.append(name,tr);
   b.setAttribute('aria-label',nameOf(r.n.id)+', '+(p.y||'').replace(/^\*/,'dz. '));b.onclick=function(){openCard(p)};r.el=b;r.age=age;list.append(b)});
  var ax=$('jx');ax.replaceChildren();var step=NOW-from>220?50:NOW-from>110?25:10;for(var q=Math.ceil(from/step)*step;q<=NOW-step*.3;q+=step){var k=el('span',q);k.style.left=pos(q)+'%';ax.append(k)}
  var ev=$('je');ev.replaceChildren();EVENTS.forEach(function(e){if(e[0]<from)return;var k=el('button',e[0]);k.type='button';k.title=e[1];k.append(el('small',e[2]));k.onclick=function(){at(e[0])};k.dataset.y=e[0];ev.append(k)});
  list.querySelectorAll('.nots').forEach(function(q){q.remove()});EVENTS.forEach(function(e){if(e[0]<from)return;$('jl').append(mark(e[0]))});
  $('jn').textContent=(none?plural(none,'sencim','senčiem')+' gadi vēl nav zināmi. ':'')+'Vecums rēķināts pēc gada skaitļa. Ja līnija beigās izplūst, miršanas gads nav zināms.';
  $('jwrap').scrollTop=0;at(year);
 }
 function mark(q){var o=el('div'),k=el('i');o.className='nots';k.style.left=pos(q)+'%';o.append(k);return o}
 function at(q){
  year=Math.max(from,Math.min(NOW,Math.round(q)));var alive=0;
  rows.forEach(function(r){var on=r.b!=null&&r.b<=year&&(r.d?year<=r.d:r.live);if(on&&r.n.id!==who)alive++;r.el.classList.toggle('dziv',on);r.age.textContent=on?String(year-r.b):'';r.age.style.left=pos(year)+'%';r.age.classList.toggle('pa',pos(year)>88)});
  $('jc').style.left=pos(year)+'%';$('jc').firstElementChild.textContent=year;$('jm').style.left=pos(year)+'%';var e=EVENTS.filter(function(z){return z[0]===year})[0],me=rows.filter(function(r){return r.n.id===who})[0];
  $('lkk').textContent=year+'. gadā'+(e?' ('+e[1]+')':'')+' dzīvoja '+plural(alive,'sencis','senči')+'.';
  $('je').querySelectorAll('button').forEach(function(b){b.classList.toggle('on',+b.dataset.y===year)});
  var r=$('jr');r.setAttribute('aria-valuemin',from);r.setAttribute('aria-valuemax',NOW);r.setAttribute('aria-valuenow',year);
 }
 (function(){
  var r=$('jr'),on=false;function go(e){var b=r.getBoundingClientRect();at(from+(e.clientX-b.left)/b.width*(NOW-from))}
  r.addEventListener('pointerdown',function(e){on=true;try{r.setPointerCapture(e.pointerId)}catch(_){}go(e)});r.addEventListener('pointermove',function(e){if(on)go(e)});['pointerup','pointercancel'].forEach(function(z){r.addEventListener(z,function(){on=false})});
  r.addEventListener('keydown',function(e){var k={ArrowLeft:-1,ArrowRight:1,PageDown:-10,PageUp:10}[e.key];if(k){e.preventDefault();at(year+k)}});
 })();
 function room(){if(view==='muzi'&&slim())$('jwrap').style.top=$('lkp').getBoundingClientRect().bottom+6+'px';else $('jwrap').style.top=''}
 function redo(){draw();room();start()}
 function set(v){view=v;if(v!=='senci'){twin=null;other.set(null,true)}try{history.replaceState(null,'',v==='senci'?'#loks':'#'+v)}catch(e){}redo()}
 $('lm1').onclick=function(){set('senci')};$('lm2').onclick=function(){set('pecnaceji')};$('lm3').onclick=function(){set('muzi')};
 var name=picker($('lkn'),'Senču loks',function(){var id=name.get();if(id&&id!==who){who=id;redo();document.activeElement.blur()}});
 var other=picker($('lkb'),'Otrs cilvēks',function(){var id=other.get();if(id!==twin){twin=id;redo();if(id)document.activeElement.blur();else other.focus()}});$('lkb').querySelector('input').placeholder='Otra cilvēka vārds';
 $('lkc').onclick=function(){$('lko').hidden=false;$('lkc').hidden=true;if(!slim())$('lkd').open=false;start();other.focus()};
 $('lkx').onclick=function(){twin=null;other.set(null,true);$('lko').hidden=true;redo()};
 addEventListener('resize',function(){if(mode==='loks'){if(tall!==slim())draw();room();start()}});
 return{open:function(id,v){who=id||who;if(v)view=v;name.set(who,true);$('lkd').open=!slim()&&innerHeight>=700;redo();if(!who)name.focus()},view:set,compare:function(id){$('lko').hidden=false;other.set(id)},common:function(){return Array.from(both)},year:at,who:function(){return who},slots:function(){return all.map(function(n){return{id:n.id,same:n.same||null,of:n.of||null,g:n.g,a:n.a,b:n.b,f:n.f||0}})},scale:function(){return s}};
})();

/* ---------- sākums ---------- */
$('skaits').textContent=plural(P.size,'cilvēks','cilvēki')+' · '+plural(MAXG+1,'paaudze','paaudzes');
window.KOKS={loks:LOKS,choose:choose,show:show,fit:fit,home:home,state:function(){return{mode:mode,me:me,vp:vp,up:Array.from(up),down:Array.from(down),kin:Array.from(kin),scale:ps,w:PW,h:PH}},families:families,rad:RAD,birthdays:birthdays,kapi:openKapi,plan:function(){return plan}};
var saved=stored(),hash=location.hash;if(saved&&P.has(saved))me=saved;
if(me)setPerson(me);
if(me||/koks|visi|loks|pecnaceji|muzi/.test(hash)){closeStart();show(/koks/.test(hash)?'drawn':/loks|pecnaceji|muzi/.test(hash)?'loks':/visi/.test(hash)||!(up.size||down.size)?'all':'mine',/pecnaceji/.test(hash)?'pecnaceji':/muzi/.test(hash)?'muzi':undefined)}
else{show('all');openStart(false)}
})();
