const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();
const pages=[['dashboard','/dashboard'],['pipeline','/pipeline'],['recipes','/recipes'],['blog','/blog'],['about','/about'],['privacy','/privacy'],['notfound','/nope'],['cat','/tools/json'],['tool-regex','/regex-tester'],['tool-color','/wcag-contrast-checker']];
const p=await b.newPage({viewport:{width:1440,height:900}});
for(const [n,u] of pages){await p.goto('http://localhost:3000'+u,{waitUntil:'networkidle'}).catch(()=>{});await p.waitForTimeout(1200);await p.screenshot({path:'audit-'+n+'.png'});}
const m=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
for(const [n,u] of [['home','/'],['tool','/json-formatter']]){await m.goto('http://localhost:3000'+u,{waitUntil:'networkidle'}).catch(()=>{});await m.waitForTimeout(1200);await m.screenshot({path:'audit-m-'+n+'.png'});}
await b.close();})();
