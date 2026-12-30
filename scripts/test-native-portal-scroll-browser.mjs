/** Native PRO/investor actual WebView-UA route rendering; real Chromium touch + wheel, no production calls. */
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||'playwright');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5187';
const origin=new URL(base).origin;
assert(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const variants=[['pro','/espace-pro','native-pro-workspace-home'],['investor','/investisseurs/espace-investisseurs','native-investor-home']];
async function swipe(page,cdp,direction){
 const {width,height}=page.viewportSize(), x=Math.round(width/2), y1=Math.round(height*(direction==='down'?.73:.25)),y2=Math.round(height*(direction==='down'?.25:.73));
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:y1}]});
 for(let i=1;i<=16;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.round(y1+(y2-y1)*i/16)}]});await page.waitForTimeout(22);}
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(250);
}
try {
 for(const [w,h,touch] of [[320,568,true],[390,844,true],[768,1024,true],[1024,768,true],[1440,900,false]])for(const [variant,path,homeId] of variants){
 if(process.env.QA_WIDTH&&Number(process.env.QA_WIDTH)!==w)continue;
 const context=await browser.newContext({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,userAgent:'Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 MKAPMSApp/1.7.12 ('+variant+')',locale:'fr-FR'});
 const page=await context.newPage();page.setDefaultTimeout(45000);
 await context.addCookies(['mkapms_audience_v1','mkapms_search_metrics_v2'].map(name=>({name,value:'no',url:origin})));
 await page.addInitScript(()=>{sessionStorage.setItem('mkapms_public_welcome_seen_session_v2','1');localStorage.setItem('mkapms_install_dismissed',String(Date.now()));localStorage.setItem('mkapms_currency','EUR');});
 await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await page.route('**/api/**',r=>r.fulfill({contentType:'application/json',body:'{}'}));
 await page.route('**/api/trpc/**',r=>{const url=new URL(r.request().url()),ns=url.pathname.split('/api/trpc/')[1].split(',');const rs=ns.map(proc=>({result:{data:{json:proc==='auth.me'?null:proc==='auth.googleConfig'?{clientId:null}:proc==='resilience.acces'?{open:true}:proc==='currency.rates'?{rates:{EUR:1},live:false}:proc==='meta.legal'?null:proc==='notifications.unreadCount'?0:proc==='annonces.list'?{items:[],total:0}:[]}}}));return r.fulfill({contentType:'application/json',body:JSON.stringify(url.searchParams.get('batch')==='1'?rs:rs[0])});});
 await page.goto(base+path,{waitUntil:'domcontentloaded'});await page.getByTestId(homeId).waitFor();
 const cdp=touch?await context.newCDPSession(page):null;
 const info=()=>page.evaluate(()=>{let root=document.scrollingElement;return {y:root.scrollTop,max:root.scrollHeight-root.clientHeight,overflowX:root.scrollWidth>innerWidth+2,body:getComputedStyle(document.body).overflow,html:getComputedStyle(document.documentElement).overflow};});
 const move=async dir=>{if(touch)await swipe(page,cdp,dir);else{await page.mouse.move(w/2,h/2);await page.mouse.wheel(0,dir==='down'?650:-650);await page.waitForTimeout(300)}};
 const verify=async label=>{await page.waitForTimeout(200);const start=await info();console.log(label,start);assert(!start.overflowX);const nav=await page.locator('.mka-native-investor-bottom').boundingBox();assert(nav&&nav.y+nav.height<=h+2&&nav.x>=0&&nav.width<=w+2);if(start.max>10){await move('down');const lower=await info();assert(lower.y>start.y+5,JSON.stringify({start,lower}));for(let i=0;i<20&&(await info()).y<(await info()).max-5;i++)await move('down');const end=await info();assert(end.y>=end.max-5,JSON.stringify(end));await move('up');assert((await info()).y<end.y-5,JSON.stringify({end,up:await info()}));for(let i=0;i<20&&(await info()).y>5;i++)await move('up');assert((await info()).y<=5,JSON.stringify(await info()));}else assert(start.y===0);};
 await verify(variant+' home '+w+'x'+h);
 if(variant==='pro'){await page.goto(base+'/b2b?vue=informations',{waitUntil:'domcontentloaded'});await page.getByTestId('native-pro-information').waitFor();await verify('PRO informations '+w+'x'+h);const footer=page.locator('[data-testid="native-pro-information"] footer');const styles=await footer.locator('li').first().evaluate(li=>({before:getComputedStyle(li,'::before').content,background:getComputedStyle(li,'::before').backgroundColor,foreground:getComputedStyle(li,'::before').color,icon:li.querySelector('svg')?.outerHTML||null,iconBG:li.querySelector('.bp-native-footer-link-icon')?getComputedStyle(li.querySelector('.bp-native-footer-link-icon')).backgroundColor:null,iconFG:li.querySelector('svg')?getComputedStyle(li.querySelector('svg')).stroke:null,linkCount:li.closest('footer').querySelectorAll('li').length,iconCount:li.closest('footer').querySelectorAll('.bp-native-footer-link-icon svg').length}));console.log('PRO footer icon',styles);if(!process.env.QA_BASELINE){assert.equal(styles.before,'none');assert(styles.icon);assert.equal(styles.linkCount,styles.iconCount);const luminance=rgb=>{const parts=rgb.match(/\d+(?:\.\d+)?/g).slice(0,3).map(v=>{const n=Number(v)/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;});return .2126*parts[0]+.7152*parts[1]+.0722*parts[2]};const l=[luminance(styles.iconBG),luminance(styles.iconFG)].sort((a,b)=>a-b);const contrast=(l[1]+.05)/(l[0]+.05);assert(contrast>=4.5,'Contraste icône '+contrast);console.log('contraste',contrast.toFixed(2));}}
 if(variant==='investor'){await page.goto(base+path+'?vue=assistance',{waitUntil:'domcontentloaded'});await page.getByTestId('native-investor-assistance').waitFor();await verify('Investisseur assistance '+w+'x'+h);}
 await context.close();
 }
} finally {await browser.close();}
