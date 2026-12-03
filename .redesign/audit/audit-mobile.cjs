const {chromium}=require('playwright');const fs=require('fs');
const tools=JSON.parse(fs.readFileSync('public/tools.json','utf8'));
const list=(tools.tools||tools).map(t=>t.slug||t.id);
const out=process.argv[2]||'.redesign/audit/shots';fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
const res=[];
for(const slug of list){const p=await ctx.newPage();const errs=[];
p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,160))});p.on('pageerror',e=>errs.push('PAGEERR '+e.message.slice(0,160)));
try{await p.addInitScript(()=>{}); await p.goto('http://localhost:4173/'+slug,{waitUntil:'networkidle',timeout:30000});await p.waitForTimeout(1200);
const m=await p.evaluate(()=>({ov:document.documentElement.scrollWidth-document.documentElement.clientWidth,h1:document.querySelector('h1')?.textContent,body:document.body.innerText.length,nf:/doesn't exist or has been moved/.test(document.body.innerText),eb:/something went wrong|failed/i.test(document.querySelector('#main-content')?.innerText.slice(0,400)||'')}));
await p.screenshot({path:`${out}/${slug}.png`});res.push({slug,errs,...m})}catch(e){res.push({slug,fatal:e.message.slice(0,100)})}
await p.close()}
fs.writeFileSync('.redesign/audit/report-mobile.json',JSON.stringify(res,null,1));
console.log('tools',res.length,'withErrors',res.filter(r=>r.errs?.length).length,'overflow',res.filter(r=>r.ov>0).map(r=>r.slug+':'+r.ov).join(' '),'nf',res.filter(r=>r.nf).map(r=>r.slug).join(' '),'eb',res.filter(r=>r.eb).map(r=>r.slug).join(' '),'fatal',res.filter(r=>r.fatal).map(r=>r.slug).join(' '));
await b.close()})()
