const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1440,height:900}});
 for (const [n,u,full] of [['home','/',false],['home-full','/',true],['tool','/json-formatter',false],['tools','/tools',false]]) {
  await p.goto('http://localhost:3000'+u,{waitUntil:'networkidle'}).catch(()=>{});
  await p.waitForTimeout(1500);
  await p.screenshot({path:n+'.png',fullPage:full});
 }
 await b.close();
})();
