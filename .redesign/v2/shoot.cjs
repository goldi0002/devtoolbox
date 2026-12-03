const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1.5});
for(const n of ['home','palette','tool','tool_error','pipelines','dashboard','home_light','tools_light','pipelines_light','article_light']){await p.goto('file:///home/user/devtoolbox/.redesign/v2/'+n+'.html');await p.waitForTimeout(150);await p.screenshot({path:'/home/user/devtoolbox/.redesign/v2/out-'+n+'.png'});}
await b.close();})();
