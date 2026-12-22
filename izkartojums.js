/* Koka izkārtojums: tīras funkcijas bez datiem un bez DOM. */
(function(root){
'use strict';
var CW=204, CH=60, MG=28, GG=46;

/* Kur ģimenes grupā stāv kartīte. Diviem un vairāk partneriem pirmais stāv pa kreisi,
   lai cilvēks pats atrastos starp viņiem un katram pārim būtu īsa līnija. */
function seat(g,slot,keep){
 var n=g.n;
 if(keep){return keep.indexOf(slot)}
 if(n===2)return g.sw?1-slot:slot;
 if(n<2)return slot;
 return slot===1?0:slot===0?1:slot;
}
function width(n,D){return D?n*(D.CW+D.MG)-D.MG:n*(CW+MG)-MG}

/* Izotoniskā regresija: noliek rindu pēc iespējas tuvāk vēlamajām vietām, saglabājot secību un atstarpes. */
function settle(row,want,w,x,gap){
 var blocks=[],off=0,i;
 for(i=0;i<row.length;i++){
  var id=row[i],t=want[id];
  blocks.push({s:(t.v-off)*t.k,k:t.k,ids:[id],off:[off]});
  off+=w[id]+gap;
  while(blocks.length>1){
   var b=blocks[blocks.length-1],a=blocks[blocks.length-2];
   if(a.s/a.k<=b.s/b.k)break;
   a.s+=b.s;a.k+=b.k;a.ids=a.ids.concat(b.ids);a.off=a.off.concat(b.off);blocks.pop();
  }
 }
 blocks.forEach(function(b){var y=b.s/b.k;b.ids.forEach(function(id,j){x[id]=y+b.off[j]})});
}
/* rows: grupu id pa rindām (secība fiksēta); links: {p,po,c,co} — vecāku pāra vidus un bērna kartītes vidus. */
function place(rows,links,w,rounds,gap,near){
 gap=gap||GG;
 var x={},up={},down={},r,k;
 rows.forEach(function(row){var at=0;row.forEach(function(id){x[id]=at;at+=w[id]+gap;up[id]=[];down[id]=[]})});
 links.forEach(function(l){up[l.c].push(l);down[l.p].push(l)});
 function pull(id,useUp,useDown){
  var s=0,n=0;
  if(useUp)up[id].forEach(function(l){var k=l.k||1;s+=(x[l.p]+l.po-l.co)*k;n+=k});
  if(useDown)down[id].forEach(function(l){var k=l.k||1;s+=(x[l.c]+l.co-l.po)*k;n+=k});
  return n?{v:s/n,k:n}:{v:x[id],k:.02};
 }
 function sweep(from,to,step,a,b){
  for(var r=from;r!==to;r+=step){var want={};rows[r].forEach(function(id){want[id]=pull(id,a,b)});settle(rows[r],want,w,x,gap)}
 }
 /* near: izvēlētā cilvēka rinda stāv cieši kopā, senči un pēcnācēji pielāgojas tai */
 if(near!=null){rows.forEach(function(row){var t=row.reduce(function(s,id){return s+w[id]+gap},-gap),at=-t/2;row.forEach(function(id){x[id]=at;at+=w[id]+gap})});sweep(near-1,-1,-1,false,true);sweep(near+1,rows.length,1,true,false)}
 else{for(k=0;k<6;k++){sweep(rows.length-1,-1,-1,false,true);sweep(0,rows.length,1,true,false)}
 for(k=0;k<(rounds||70);k++){sweep(rows.length-1,-1,-1,true,true);sweep(0,rows.length,1,true,true)}}
 var min=Infinity;Object.keys(x).forEach(function(i){min=Math.min(min,x[i])});
 var max=0;Object.keys(x).forEach(function(i){x[i]-=min;max=Math.max(max,x[i]+w[i])});
 return {x:x,width:isFinite(max)?max:0};
}
root.IZKARTOJUMS={CW:CW,CH:CH,MG:MG,GG:GG,seat:seat,width:width,place:place};
})(typeof window!=='undefined'?window:globalThis);
