'use strict';
const assert=require('node:assert/strict');
const express=require('express');
const path=require('node:path');
const {chromium}=require('playwright');
const {createService,installPricingRoutes,pricedProduct}=require('../../src/grim-pricing.cjs');
const {createRuntime}=require('../../src/checkout2/runtime.cjs');
async function main(){
 let saved=null,unavailable=false,admin=false,checks=0;
 const records=[{id:401,name:'Fixture Tee',type:'Tee',price:18000,color:'White',active:1}];
 const db={from(table){return {
   select(){if(table==='products')return Promise.resolve({data:records,error:null});
     assert.equal(table,'grim_settings');return {eq(){return {maybeSingle:async()=>({data:saved?{value:saved}:null,error:null})}}};},
   upsert(row){saved=row.value;return {select(){return {single:async()=>({data:row,error:null})}}};}
 };}};
 const svc=createService(db,{ttlMs:0});
 const runtime=createRuntime({config:{production:true},supabase:db,env:{}});
 const app=express();app.use(express.json());app.use((req,res,next)=>{req.session={admin};next()});
 installPricingRoutes(app,{service:svc});
 app.get('/api/products',async(req,res)=>unavailable?res.status(503).json({error:'unavailable'}):res.json(records.map(p=>pricedProduct(p,saved))));
 app.get('/api/market',(req,res)=>res.json({country:'NG'}));app.get('/api/me',(req,res)=>res.json(null));
 app.get('/api/checkout2/config',(req,res)=>res.json({enabled:true}));
 app.use(express.static(path.resolve(__dirname,'../../public')));
 let browser,server;
 try{
  server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
  const bundled=(await import('@sparticuz/chromium')).default;
  browser=await chromium.launch({executablePath:process.env.GRIM_BROWSER_PATH||await bundled.executablePath(),args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
  for(const width of [390,1440]){
   const ctx=await browser.newContext({viewport:{width,height:844},reducedMotion:'no-preference'});
   await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
   const page=await ctx.newPage();page.setDefaultTimeout(8000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>{
     window.__art=[];window.__fx=0;
     for(const method of ['drawImage','ellipse','stroke','arc']){
      const orig=CanvasRenderingContext2D.prototype[method];
      CanvasRenderingContext2D.prototype[method]=function(...args){
       if(this.canvas.id==='grim-world-fx'){window.__fx++;if(method==='drawImage')window.__art.push(args[0].src);}
       return orig.apply(this,args);
      };
     }
   });
   for(const world of ['legacy','eternal','eclipse','nexus','ignis']){
    await page.goto(base+(world==='legacy'?'/':'/'+world+'.html'));
    await page.locator('.grim-collection-nav a[aria-current=page]').first().waitFor();
    assert.match(await page.locator('.grim-collection-nav a[aria-current=page]').first().textContent(),new RegExp(world,'i'));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);checks+=2;
    if(world==='legacy'){await page.locator('#grim-glass-live-canvas').waitFor({state:'attached'});checks++;continue;}
    await page.locator('#grim-world-fx').waitFor({state:'attached'});
    const image=page.locator('.world-hero-image img');await image.scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('.world-hero-image img').naturalWidth>0);checks++;
    await page.locator('.world-copy h1').click();await page.waitForFunction(()=>window.__fx>0);checks++;
    if(world==='eternal'){
     await page.waitForFunction(()=>window.__art.some(s=>s.includes('eternal-tree')));
     await page.locator('.world-copy h1').click();await page.waitForFunction(()=>window.__art.some(s=>s.includes('eternal-lily')));checks++;
    }
    if(world==='eclipse'){const buttons=page.locator('[data-palette]');await buttons.last().click();assert.equal(await buttons.last().getAttribute('aria-pressed'),'true');checks++;}
    await page.locator('#grimEffects').click();assert.equal(await page.locator('body').getAttribute('data-effects'),'off');checks++;
    await page.locator('.grim-art-open').first().click();await page.locator('dialog[open] img').waitFor();await page.waitForFunction(()=>document.querySelector('dialog[open] img').naturalWidth>0);await page.locator('dialog[open] button').click();checks++;
    assert.deepEqual(errors,[]);checks++;
   }
   await page.goto(base+'/shop.html');await page.getByRole('button',{name:'ADD TO CART 🛒'}).first().click();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.grimCart)[0].id),401);checks++;
   unavailable=true;await page.reload();await page.getByText('LIVE CATALOGUE TEMPORARILY UNAVAILABLE').waitFor();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.grimCart)[0].id),401);checks++;
   unavailable=false;await page.reload();await page.waitForFunction(()=>document.getElementById('count').textContent==='1');checks++;
   await page.goto(base+'/eternal.html');await page.waitForFunction(()=>document.getElementById('count').textContent==='1');checks++;
   if(width===1440){
    await page.goto(base+'/grim-admin/pricing.html');await page.getByText(/Unavailable:/).waitFor();checks++;
    admin=true;await page.reload();await page.locator('#pricingForm').waitFor();assert.equal(await page.locator('#pricingEnabled').isChecked(),false);checks++;
    await page.locator('#pricingEnabled').check();await page.locator('#launchEnabled').check();
    await page.locator('input[data-category="T-shirt"][data-tier=launch]').fill('25500');
    await page.locator('#pricingSave').click();await page.getByText(/Saved and confirmed by server/).waitFor();
    assert.equal((await runtime.catalog())['401'].priceKobo,2550000);checks++;
    const result=await (await page.request.get(base+'/api/store/pricing')).json();assert.equal(result.prices['T-shirt'].launch,25500);assert.equal('wholesale' in result.prices['T-shirt'],false);checks++;
    await page.goto(base+'/shop.html');await page.getByText('GRAND LAUNCH OFFER').waitFor();assert.match(await page.locator('.grim-price-stack').textContent(),/25,500/);checks++;
    await page.goto(base+'/grim-admin/pricing.html');await page.locator('#pricingForm').waitFor();await page.locator('#pricingEnabled').uncheck();await page.locator('#pricingSave').click();await page.getByText(/Saved and confirmed by server/).waitFor();assert.equal((await runtime.catalog())['401'].priceKobo,1800000);checks++;
   }
   assert.deepEqual(errors,[]);await ctx.close();
  }
  console.log('Passed '+checks+' collection, cart and pricing browser checks at 390/1440px; local mocks only.');
 }finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1});
