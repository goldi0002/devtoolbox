const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1.5});
const d='/home/user/devtoolbox/.redesign/v3/';
for(const n of ['home','tools','tool','pipelines','dashboard','blog','article','about','notfound','tool_light','mobile']){await p.goto('file://'+d+n+'.html');await p.waitForTimeout(150);await p.screenshot({path:d+'out-'+n+'.png'});}
const q=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:3});
await q.goto('file://'+d+'tool.html');await q.screenshot({path:d+'out-icons-closeup.png',clip:{x:0,y:0,width:240,height:520}});
await b.close();})();
