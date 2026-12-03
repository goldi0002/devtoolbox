const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1.5});
for(const n of ['home','tools','tool','pipelines','dashboard','blog','article','about','notfound','home_light','tool_light','mobile','system']){await p.goto('file:///home/user/devtoolbox/.redesign/sys/'+n+'.html');await p.waitForTimeout(150);await p.screenshot({path:'/home/user/devtoolbox/.redesign/sys/out-'+n+'.png'});}
await b.close();})();
