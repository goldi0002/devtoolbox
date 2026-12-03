const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1.5});
const d='/home/user/devtoolbox/.redesign/mac/';
for(const n of ['home','tools','tool','pipelines','dashboard','spotlight','home_dark','tool_dark','mobile']){await p.goto('file://'+d+n+'.html');await p.waitForTimeout(150);await p.screenshot({path:d+'out-'+n+'.png'});}
await b.close();})();
