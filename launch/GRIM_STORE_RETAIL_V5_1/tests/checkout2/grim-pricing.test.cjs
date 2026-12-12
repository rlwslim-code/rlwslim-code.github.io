'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {PRICE_BOOK,categoryFor,validateConfiguration,activeLaunch,pricedProduct,createService}=require('../../src/grim-pricing.cjs');
function config(overrides={}){return validateConfiguration({enabled:true,launchEnabled:true,startsAt:'2026-12-01T00:00:00.000Z',endsAt:'2027-01-01T00:00:00.000Z',prices:PRICE_BOOK,...overrides});}
test('maps GRIM garment categories and preserves unknown types',()=>{
 for(const [input,category] of [['Tee','T-shirt'],['T-shirts','T-shirt'],['Complete GRIM Outfit','Complete outfit'],['Zip Jacket','Sweat jacket'],['Sleeveless top','Armless'],['Beanie','Beanie'],['Cap','Cap'],['Hoodie','Hoodie']])assert.equal(categoryFor(input),category);
 assert.equal(categoryFor('Custom concept'),null);
});
test('all seven retail, launch and reseller prices match the approved table',()=>{
 assert.deepEqual(PRICE_BOOK,{'T-shirt':{retail:28000,launch:25000,wholesale:24000},Hoodie:{retail:48000,launch:45000,wholesale:42000},'Sweat jacket':{retail:35000,launch:32000,wholesale:30000},Cap:{retail:18000,launch:16000,wholesale:15000},Armless:{retail:25000,launch:20000,wholesale:20000},Beanie:{retail:18000,launch:16000,wholesale:15000},'Complete outfit':{retail:105000,launch:100000,wholesale:95000}});
});
test('disabled switch preserves database price; sale applies only in window; wholesale never applied',()=>{
 const product={id:10,type:'Tee',price:18000,active:1};
 const now=Date.parse('2026-12-20T00:00:00.000Z');
 assert.deepEqual(pricedProduct(product,config({enabled:false}),now),product);
 assert.deepEqual(pricedProduct(product,config({launchEnabled:false}),now).price,28000);
 const sale=pricedProduct(product,config(),now);
 assert.equal(sale.price,25000);assert.equal(sale.retailPrice,28000);assert.equal(sale.launchActive,true);
 assert.equal(pricedProduct(product,config(),Date.parse('2027-01-01T00:00:00.000Z')).price,28000);
 assert.equal(activeLaunch(config(),Date.parse('2026-11-30T23:59:59.000Z')),false);
 assert.equal(pricedProduct({type:'Concept Only',price:12345},config(),now).price,12345);
});
test('rejects price tampering, bad schedule and impossible prices',()=>{
 assert.throws(()=>validateConfiguration({enabled:true,prices:{...PRICE_BOOK,Hoodie:{retail:48000,launch:49000,wholesale:42000}}}),/Hoodie/);
 assert.throws(()=>validateConfiguration({enabled:true,prices:{...PRICE_BOOK,Hoodie:{retail:-1,launch:45000,wholesale:42000}}}),/Hoodie/);
 assert.throws(()=>config({endsAt:'2026-11-01T00:00:00.000Z'}),/Launch end/);
 assert.throws(()=>config({endsAt:'tomorrow'}),/ISO UTC/);
});
test('persists pricing in independent grim_settings key and honors cache',async()=>{
 const db={pricing:null};let reads=0;
 const supabase={from(name){assert.equal(name,'grim_settings');return{
 select(){return {eq(key,val){assert.equal(key,'key');assert.equal(val,'pricing');return {async maybeSingle(){reads++;return {data:db.pricing?{value:db.pricing}:null,error:null};}};}};},
 upsert(value){assert.equal(value.key,'pricing');db.pricing=value.value;return {select(){return {async single(){return {data:value,error:null};}};}};}
 };}};
 const service=createService(supabase,{ttlMs:1000});
 assert.equal((await service.load()).enabled,false);
 assert.equal((await service.load()).enabled,false);assert.equal(reads,1);
 await service.save(config());
 assert.equal((await service.load()).enabled,true);assert.equal(reads,1);
 assert.equal(db.pricing.prices.Armless.retail,25000);
});
test('pricing unavailable fails closed; missing optional table starts disabled',async()=>{
 let failure={code:'42P01',message:'missing relation'},data=null;
 const db={from(){return {select(){return {eq(){return {maybeSingle:async()=>({data,error:failure})}}}}}}};
 const svc=createService(db,{ttlMs:0});
 assert.equal((await svc.load()).enabled,false);
 failure={code:'NETWORK',message:'fixture outage'};
 await assert.rejects(svc.load(),/Pricing temporarily unavailable/);
 failure=null;data={value:config()};assert.equal((await svc.load()).enabled,true);
 failure={code:'42P01',message:'missing relation'};data=null;
 await assert.rejects(svc.load(),/Pricing temporarily unavailable/);
});
test('admin pricing enforces session and origin; public API excludes wholesale',async()=>{
 const express=require('express');const {installPricingRoutes}=require('../../src/grim-pricing.cjs');
 const app=express();app.use(express.json());app.use((req,res,next)=>{req.session={admin:req.headers['x-fixture-admin']==='yes'};next();});
 let rules=config(),saves=0;
 installPricingRoutes(app,{service:{load:async()=>rules,save:async(body)=>{saves++;rules=validateConfiguration(body);return rules;}}});
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
 try{
  const put=(origin,admin='yes')=>fetch(base+'/api/admin/pricing',{method:'PUT',headers:{origin,'x-fixture-admin':admin,'content-type':'application/json'},body:JSON.stringify(config({enabled:false}))});
  assert.equal((await fetch(base+'/api/admin/pricing')).status,401);
  assert.equal((await put(base,'no')).status,401);
  assert.equal((await put('https://evil.example')).status,403);
  assert.equal(saves,0);
  assert.equal((await put(base)).status,200);assert.equal(saves,1);
  const body=await (await fetch(base+'/api/store/pricing')).json();assert.equal(body.enabled,false);
  for(const row of Object.values(body.prices))assert.equal('wholesale' in row,false);
 }finally{await new Promise(r=>server.close(r));}
});
test('pricebook SQL denies browser roles access to wholesale settings',async()=>{
 const {PGlite}=require('@electric-sql/pglite');const db=new PGlite();
 try{
  await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
  const sql=require('fs').readFileSync(require('path').join(__dirname,'../../sql/20261208_grim_pricing_settings_REVIEW.sql'),'utf8');
  await db.exec(sql);
  for(const role of ['anon','authenticated']) {
   const result=await db.query("select has_table_privilege($1,'public.grim_settings','SELECT') as readable",[role]);assert.equal(result.rows[0].readable,false);
  }
  const result=await db.query("select has_table_privilege('service_role','public.grim_settings','SELECT,INSERT,UPDATE') as writable");assert.equal(result.rows[0].writable,true);
 }finally{await db.close();}
});
