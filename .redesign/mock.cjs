const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2});
for(const n of ['tool','home']){await p.goto('file:///home/user/devtoolbox/.redesign/'+n+'.html');await p.screenshot({path:'redesign-'+n+'.png'});}
await b.close();})();
