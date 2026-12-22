/* Radniecības nosaukumi. Tīra funkcija bez datiem: vecāki, partneri un dzimums nāk no koka. */
window.RADNIECIBA=function(g){
'use strict';
var ORD=['','','otrās','trešās','ceturtās','piektās','sestās','septītās','astotās','devītās'];
function pick(s,m,f,n){return s==='M'?m:s==='F'?f:n}
function rep(t,n){return new Array(n+1).join(t)}
/* katrs nosaukums: [kas?, kā?] */
function senc(n,s){
 if(n===1)return pick(s,['tēvs','tēva'],['māte','mātes'],['viens no vecākiem','vecāka']);
 var v=rep('vec',n-2);return pick(s,[v+'vectēvs',v+'vectēva'],[v+'vecmāmiņa',v+'vecmāmiņas'],[v+'vecvecāks',v+'vecvecāka']);
}
function pecnacejs(n,s){var v=rep('maz',n-1);return pick(s,[v+'dēls',v+'dēla'],[v+'meita',v+'meitas'],[v+'bērns',v+'bērna'])}
function side(k,half,s){
 if(k===1){var h=half?'pus':'';return pick(s,[h+'brālis',h+'brāļa'],[h+'māsa',h+'māsas'],[h+'brālis vai '+h+'māsa',h+'brāļa vai '+h+'māsas'])}
 var d=k>2?ORD[k-1]+' pakāpes ':'';return pick(s,[d+'brālēns',d+'brālēna'],[d+'māsīca',d+'māsīcas'],[d+'brālēns vai māsīca',d+'brālēna vai māsīcas']);
}
function mate(s){return pick(s,['partneris','partnera'],['partnere','partneres'],['partneris vai partnere','partnera'])}
function climb(id){var at=new Map([[id,{d:0,from:null}]]),next=[id];for(var i=0;i<next.length;i++)g.parents(next[i]).forEach(function(p){if(!at.has(p)){at.set(p,{d:at.get(next[i]).d+1,from:next[i]});next.push(p)}});return at}
function line(at,top){var r=[top],x=at.get(top).from;while(x!==null){r.push(x);x=at.get(x).from}return r.reverse()}
/* Tuvākais kopīgais sencis (vai senču pāris) abiem cilvēkiem. */
function blood(a,b){
 if(a===b)return null;var A=climb(a),B=climb(b),best=null;
 A.forEach(function(v,id){var w=B.get(id);if(!w)return;var c={id:id,da:v.d,db:w.d};if(!best||c.da+c.db<best.da+best.db||c.da+c.db===best.da+best.db&&Math.abs(c.da-c.db)<Math.abs(best.da-best.db))best=c});
 if(!best)return null;
 var pa=line(A,best.id),pb=line(B,best.id),top=[best.id],half=false;
 if(best.da&&best.db){
  var x=g.parents(pa[pa.length-2]),y=g.parents(pb[pb.length-2]),both=x.filter(function(p){return y.indexOf(p)>=0});
  top=top.concat(both.filter(function(p){return p!==best.id}));half=both.length===1&&Math.max(x.length,y.length)>1;
 }
 return{da:best.da,db:best.db,pa:pa,pb:pb,top:top,half:half};
}
/* Kas b ir cilvēkam a. */
function term(r,b){
 var s=g.sex(b),da=r.da,db=r.db,k=Math.min(da,db),n;
 if(!da)return pecnacejs(db,s);if(!db)return senc(da,s);
 var core=side(k,r.half,s);if(da===db)return core;
 if(da>db){n=senc(da-db,g.sex(r.pa[da-db]));var full=n[1]+' '+core[0];
  if(da===2&&db===1&&!r.half)return[pick(s,'tēvocis','tante',full),pick(s,'tēvoča','tantes',n[1]+' '+core[1]),s==='M'||s==='F'?full:''];
  return[full,n[1]+' '+core[1]]}
 var via=side(k,r.half,g.sex(r.pb[db-da])),d=pecnacejs(db-da,s);return[via[1]+' '+d[0],via[1]+' '+d[1]];
}
function steps(r){return r.pa.map(function(id){return{id:id,top:r.top.indexOf(id)>=0}}).concat(r.pb.slice(0,-1).reverse().map(function(id){return{id:id}}))}
function flip(r){return{da:r.db,db:r.da,pa:r.pb,pb:r.pa,top:r.top,half:r.half}}
/* Ja kopīga senča nav, saikni meklē caur partneriem. */
function find(a,b){
 var r=blood(a,b);if(r)return{kind:'blood',b:term(r,b),a:term(flip(r),a),steps:steps(r),top:r.top,cost:r.da+r.db};
 var best=null;function take(x){if(!best||x.cost<best.cost)best=x}
 g.partners(a).forEach(function(c){
  if(c===b)take({kind:'pair',b:mate(g.sex(b)),a:mate(g.sex(a)),steps:[{id:a},{id:b,pair:true}],top:[],cost:1});
  else{var q=blood(c,b);if(q){var t=term(q,b),u=term(flip(q),c),m=mate(g.sex(c));take({kind:'marriage',b:[m[1]+' '+(t[2]||t[0]),m[1]+' '+t[1]],a:[u[1]+' '+mate(g.sex(a))[0],''],steps:[{id:a}].concat(steps(q).map(function(s,i){return i?s:{id:s.id,top:s.top,pair:true}})),top:q.top,cost:q.da+q.db+1})}}
 });
 g.partners(b).forEach(function(c){
  if(c===a)return;var q=blood(a,c);if(!q)return;var t=term(q,c),u=term(flip(q),a),m=mate(g.sex(c));
  take({kind:'marriage',b:[t[1]+' '+mate(g.sex(b))[0],''],a:[m[1]+' '+(u[2]||u[0]),''],steps:steps(q).concat([{id:b,pair:true}]),top:q.top,cost:q.da+q.db+1});
 });
 if(best)return best;
 var seen=new Map([[a,null]]),next=[a];
 for(var i=0;i<next.length&&!seen.has(b);i++){var x=next[i];
  [[g.parents(x),''],[g.children(x),''],[g.partners(x),'pair']].forEach(function(l){l[0].forEach(function(y){if(!seen.has(y)){seen.set(y,{from:x,pair:l[1]==='pair'});next.push(y)}})})}
 if(!seen.has(b))return null;
 var p=[],y=b;while(y!==null){var v=seen.get(y);p.push({id:y,pair:!!(v&&v.pair)});y=v?v.from:null}
 return{kind:'far',steps:p.reverse(),top:[],cost:99};
}
return{find:find,blood:blood};
};
