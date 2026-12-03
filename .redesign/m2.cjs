const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2});
for(const n of ['a','b','c']){await p.goto('file:///home/user/devtoolbox/.redesign/'+n+'.html');await p.screenshot({path:'concept-'+n+'.png'});}
await b.close();})();
