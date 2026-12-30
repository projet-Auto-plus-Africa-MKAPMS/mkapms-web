import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5328';
assert.equal(new URL(base).hostname,'127.0.0.1');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
const item=(id,pays,marque,modele,prix,devise,ville)=>({id,pays,marque,modele,prix,devise,annee:2025,ville,type:'vente',photoPrincipale:null,slug:null});
const gn=item(1,'GN','Fixture','Guinée','10000','GNF','Conakry');const fr=item(2,'FR','Fixture','France','100','EUR','Conakry');
try{
 for(const width of [390,768,1440]){
  const ctx=await browser.newContext({viewport:{width,height:844},locale:'fr-FR',reducedMotion:'reduce'}),page=await ctx.newPage(),calls=[];let fail=false;
  await ctx.addInitScript(()=>{document.cookie='mkapms_audience_v1=no; Path=/';document.cookie='mkapms_search_metrics_v2=no; Path=/';localStorage.setItem('mkapms_install_dismissed',String(Date.now()));});
  await ctx.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
  await ctx.route('**/api/trpc/**',async route=>{const u=new URL(route.request().url()),ns=u.pathname.split('/api/trpc/')[1].split(','),inputs=JSON.parse(u.searchParams.get('input')||route.request().postData()||'{}');const response=ns.map((proc,i)=>{const input=inputs[i]?.json??inputs.json??{};calls.push([proc,input,route.request().method()]);let json;
   if(proc==='auth.me')json=null;else if(proc==='resilience.acces')json={open:true};else if(proc==='currency.rates')json={rates:{EUR:1},live:false};else if(proc==='notifications.unreadCount')json=0;else if(proc==='seo.getPageMeta')json=null;else if(proc==='seo.annoncesNearLocation'&&!fail)json={scope:input.city?'ville':'pays',locationLabel:input.city??'Guinée',nearby:[],items:input.countryCode==='GN'?[gn,fr]:[]};else return {error:{json:{message:'Fixture unavailable',code:-32603,data:{code:'INTERNAL_SERVER_ERROR',httpStatus:500,path:proc}}}};return {result:{data:{json}}};});await route.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('batch')==='1'?response:response[0])});});
  await page.goto(base+'/pays/guinee',{waitUntil:'domcontentloaded'});await page.getByRole('heading',{name:'Automobile · Guinée',exact:true}).waitFor();await page.getByText('Fixture Guinée',{exact:true}).waitFor();assert.equal(await page.getByText('Fixture France',{exact:true}).count(),0);await page.getByRole('link',{name:/Fixture Guinée/}).getByText(/10\s000\sGNF/).waitFor();assert(calls.some(([p,i])=>p==='seo.annoncesNearLocation'&&i.countryCode==='GN'&&!i.city));
  await page.goto(base+'/pays/guinee/conakry',{waitUntil:'domcontentloaded'});await page.getByRole('heading',{name:'Automobile à conakry · Guinée',exact:true}).waitFor();await page.getByText('Fixture Guinée',{exact:true}).waitFor();const href=await page.getByRole('link',{name:'Consulter le catalogue de vente pour cette localisation'}).getAttribute('href');assert.equal(href,'/acheter?pays=GN&ville=conakry&villeExacte=1');assert(calls.some(([p,i])=>p==='seo.annoncesNearLocation'&&i.countryCode==='GN'&&i.city==='conakry'));
  await page.goto(base+'/pays/belgique',{waitUntil:'domcontentloaded'});await page.getByText(/Aucune annonce publiée pour cette localisation/).waitFor();assert.equal(await page.getByText('Fixture Guinée',{exact:true}).count(),0);assert(calls.some(([p,i])=>p==='seo.annoncesNearLocation'&&i.countryCode==='BE'));
  await page.goto(base+'/pays/invented',{waitUntil:'domcontentloaded'});await page.getByRole('heading',{name:'Pays non reconnu',exact:true}).waitFor();assert.equal(await page.getByRole('link',{name:'Consulter le catalogue de vente pour cette localisation'}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);console.log('PASS',width,'country and exact city query, wrong-country fixture rejected, original GNF, empty and unknown states');await ctx.close();
 }
}finally{await browser.close()}
