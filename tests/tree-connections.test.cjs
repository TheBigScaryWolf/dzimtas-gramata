const assert=require('node:assert/strict'), fs=require('node:fs'), http=require('node:http');
const {chromium}=require('playwright');
const root=process.argv[2]||'.';
const file={'/':'index.html','/kniga.enc':'kniga.enc','/card-media.enc':'card-media.enc'};
(async()=>{
  assert.ok(process.env.BOOK_PASS);
  const srv=http.createServer((q,r)=>{const p=file[new URL(q.url,'http://localhost').pathname];if(!p)return r.writeHead(404).end();r.setHeader('content-type',p.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream');fs.createReadStream(root+'/'+p).pipe(r)});
  await new Promise(res=>srv.listen(0,'127.0.0.1',res));
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  try {
    for(const width of [1280,390]){
      const p=await b.newPage({viewport:{width,height:width===390?844:800}}), errors=[];
      p.on('pageerror',err=>errors.push(err.message));
      await p.goto('http://127.0.0.1:'+srv.address().port+'/#plakats');
      await p.locator('#pw').fill(process.env.BOOK_PASS);await p.locator('#go').click();await p.locator('#psvg .card').first().waitFor();
      await p.locator('#pall').click();
      const a=await p.evaluate(()=>{
        const svg=document.querySelector('#psvg'), edges=[], segments=[];
        const cards=new Map([...svg.querySelectorAll('.card[data-id]')].map(e=>[e.dataset.id,e.querySelector('.cbg')]));
        const expected=new Map(), families=new Set();
        for(const g of UNITS.g){
           for(const [j,u] of g.u.entries()){
             const parent=[g.c.id,...(u.sp?[u.sp.id]:[])].sort();
             for(const k of u.k){
                if(!expected.has(k.id)) expected.set(k.id,[]);
                expected.get(k.id).push({key:g.i+':'+j, parent});
             }
             if(u.sp||u.k.length)families.add(g.i+':'+j);
           }
           for(const [j,k] of (g.singleParentLinks||[]).entries()){
             if(!expected.has(k.id))expected.set(k.id,[]);
             expected.get(k.id).push({key:g.i+':s'+j,parent:[k.parentId]});
             families.add(g.i+':s'+j);
           }
        }
        for(const [j,f] of (UNITS.verifiedFamilies||[]).entries()){
          const key='a:'+j;
          families.add(key);
          for(const k of f.children){
            if(!expected.has(k.id))expected.set(k.id,[]);
            expected.get(k.id).push({key,parent:f.parents.map(p=>p.id)});
          }
        }
        let missing=0,unexpected=0,badEndpoints=0;
        const track=(paths)=>{
          let raw=[];
          for(const node of paths){
            let [x,y]=[0,0];
            for(const m of node.getAttribute('d').matchAll(/([MHV])\s*(-?[\d.]+)(?:[, ]+(-?[\d.]+))?/g)){
              if(m[1]==='M'){x=+m[2];y=+m[3];continue}
              let v=m[1]==='V', to=+m[2], from=v?y:x;
              if(Math.abs(to-from)>.001)raw.push({family:node.dataset.familyKey,axis:v?'v':'h',at:v?x:y,lo:Math.min(from,to),hi:Math.max(from,to)});
              if(v)y=to;else x=to;
            }
          }
          return raw;
        };
        let collected=track(svg.querySelectorAll('path[data-family-key]'));
        if(!collected.length){
          let old=track(svg.querySelectorAll('path.drop'));
          let overlap=0;
          for(let i=0;i<old.length;i++)for(let j=0;j<i;j++){
            let a=old[i],b=old[j];if(a.axis==='h'&&b.axis==='h'&&a.at===b.at&&Math.min(a.hi,b.hi)-Math.max(a.lo,b.lo)>8)overlap++;
          }
          return {legacy:true,overlap};
        }
        const untagged=svg.querySelectorAll('path.drop:not([data-family-key]),path.plink2').length;
        for(const el of svg.querySelectorAll('path[data-line-child]')){
          const child=el.dataset.lineChild,key=el.dataset.familyKey,c=cards.get(child);
          if(!c||!expected.get(child)?.some(k=>k.key===key)){unexpected++;continue}
          edges.push(child+'|'+key);
          const endpoint=el.getPointAtLength(el.getTotalLength());
          if(Math.abs(endpoint.y-Number(c.getAttribute('y')))>.01||endpoint.x<Number(c.getAttribute('x'))||endpoint.x>Number(c.getAttribute('x'))+Number(c.getAttribute('width'))) badEndpoints++;
        }
        for(const [id,keys] of expected)for(const {key,parent} of keys){
          if(!edges.includes(id+'|'+key))missing++;
          for(const pid of parent){
             const port=[...svg.querySelectorAll('path[data-line-parent]')].find(x=>x.dataset.lineParent===pid&&x.dataset.familyKey===key);
             const pp=cards.get(pid);
             if(!port||!pp){badEndpoints++;continue}
             const a=port.getPointAtLength(0);
             if(Math.abs(a.y-Number(pp.getAttribute('y'))-Number(pp.getAttribute('height')))>.01||a.x<Number(pp.getAttribute('x'))||a.x>Number(pp.getAttribute('x'))+Number(pp.getAttribute('width')))badEndpoints++;
          }
        }
        let crossings=0,overlap=0,overCard=0;
        for(let i=0;i<collected.length;i++){
          let a=collected[i];
          for(let j=0;j<i;j++){
            let b=collected[j];if(a.family===b.family)continue;
            if(a.axis===b.axis){
              if(Math.abs(a.at-b.at)<.01&&Math.min(a.hi,b.hi)-Math.max(a.lo,b.lo)>.01)overlap++;
            }else{
              let [v,h]=a.axis==='v'?[a,b]:[b,a];
              if(v.at>=h.lo-.001&&v.at<=h.hi+.001&&h.at>=v.lo-.001&&h.at<=v.hi+.001)crossings++;
            }
          }
          for(const c of cards.values()){
            const x=+c.getAttribute('x'),y=+c.getAttribute('y'),w=+c.getAttribute('width'),h=+c.getAttribute('height');
            if(a.axis==='v'? a.at>x+.01&&a.at<x+w-.01&&Math.min(a.hi,y+h)-Math.max(a.lo,y)>.01 : a.at>y+.01&&a.at<y+h-.01&&Math.min(a.hi,x+w)-Math.max(a.lo,x)>.01)overCard++;
          }
        }
        return {legacy:false,overlap,crossings,overCard,missing,unexpected,badEndpoints,untagged,people:cards.size,verifiedFamilies:(UNITS.verifiedFamilies||[]).length,count:edges.length,expected:[...expected.values()].reduce((s,a)=>s+a.length,0),families:families.size};
      });
      console.log(width,JSON.stringify(a));
      assert.equal(a.overlap,0,'different families must not share a bus');
      assert.equal(a.legacy,false,'all lines must belong to a documented family');
      for(const field of ['crossings','overCard','missing','unexpected','badEndpoints','untagged']) assert.equal(a[field],0,field);
      assert.equal(a.count,a.expected);
      if(process.env.EXPECT_SUPPLEMENTS)assert.equal(a.verifiedFamilies,+process.env.EXPECT_SUPPLEMENTS);
      const target=process.env.CHECK_ANCESTOR;
      if(target){
        await p.locator('#q').fill(target);
        const card=p.locator('#psvg .card.cur').first();
        const id=await card.getAttribute('data-id'); assert.ok(id);
        const parentCount=await p.evaluate(id=>UNITS.g.filter(g=>g.u.some(u=>u.k.some(k=>k.id===id))).length,id);
        assert.ok(parentCount);
        await card.focus();await p.keyboard.press('Enter');
        await p.locator('#person-show-ancestors').click();
        const result=await p.evaluate(id=>{
          const parents=new Map();
          const add=(id,ps)=>{if(!parents.has(id))parents.set(id,new Set());for(const p of ps)parents.get(id).add(p)};
          for(const g of UNITS.g){
            for(const u of g.u)for(const k of u.k) add(k.id,[g.c.id,...(u.sp?[u.sp.id]:[])]);
            for(const k of g.singleParentLinks||[])add(k.id,[k.parentId]);
          }
          for(const f of UNITS.verifiedFamilies||[])for(const k of f.children)add(k.id,f.parents.map(p=>p.id));
          const chosen=new Set([id]);let depth=0, front=[id];
          while(front.length){const next=[];for(const c of front)for(const q of parents.get(c)||[])if(!chosen.has(q)){chosen.add(q);next.push(q)}if(next.length)depth++;front=next}
          const actual=new Set([...document.querySelectorAll('#psvg .card[data-id]')].map(x=>x.dataset.id));
          const visible=[...document.querySelectorAll('#psvg [data-line-child]')];
          const absent=[...chosen].filter(x=>!actual.has(x)).length,extra=[...actual].filter(x=>!chosen.has(x)).length;
          return {count:chosen.size,depth,absent,extra,lines:visible.length};
        },id);
        console.log(width,'ancestor view',result);
        assert.ok(result.depth>=3);assert.equal(result.absent,0);assert.equal(result.extra,0);assert.ok(result.lines>=10);
        await p.locator('#pall').click();assert.equal(await p.locator('#psvg .card').count(),a.people);
      }
      assert.deepEqual(errors,[]);await p.close();
    }
  }finally{await b.close();await new Promise(r=>srv.close(r));}
})().catch(err=>{console.error(err);process.exitCode=1;});
