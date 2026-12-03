const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();
const out='/home/user/devtoolbox/.redesign/live/';
const errs=[];
const p=await b.newPage({viewport:{width:1440,height:900}});
p.on('console',m=>{if(['error','warning'].includes(m.type()))errs.push(m.type()+': '+m.text().slice(0,200))});
p.on('pageerror',e=>errs.push('pageerror: '+e.message.slice(0,200)));
for(const [n,u] of (process.argv[2]||'home:/,tool:/json-formatter,tools:/tools').split(',').map(x=>x.split(':'))){
  await p.goto('http://localhost:3000'+u,{waitUntil:'networkidle'}).catch(()=>{});await p.waitForTimeout(1200);
  await p.screenshot({path:out+n+'.png'});}
const dark=await b.newPage({viewport:{width:1440,height:900}});
await dark.addInitScript(()=>localStorage.setItem('theme','dark'));
const m=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
await m.goto('http://localhost:3000/',{waitUntil:'networkidle'}).catch(()=>{});await m.waitForTimeout(1000);await m.screenshot({path:out+'m-home.png'});
console.log(errs.slice(0,8).join('\n')||'no console errors');
await b.close();})();
