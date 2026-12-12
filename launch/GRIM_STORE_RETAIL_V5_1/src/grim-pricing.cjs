'use strict';

// GRIM launch pricebook: one authoritative function for legacy Paystack,
// Checkout 2.0, and the storefront. Price configuration is opt-in and stored
// separately from ordinary site controls, so unrelated saves cannot reset it.
const PRICE_BOOK = Object.freeze({
  'T-shirt': Object.freeze({retail:28000, launch:25000, wholesale:24000}),
  'Hoodie': Object.freeze({retail:48000, launch:45000, wholesale:42000}),
  'Sweat jacket': Object.freeze({retail:35000, launch:32000, wholesale:30000}),
  'Cap': Object.freeze({retail:18000, launch:16000, wholesale:15000}),
  'Armless': Object.freeze({retail:25000, launch:20000, wholesale:20000}),
  'Beanie': Object.freeze({retail:18000, launch:16000, wholesale:15000}),
  'Complete outfit': Object.freeze({retail:105000, launch:100000, wholesale:95000})
});
const DEFAULTS = Object.freeze({enabled:false, launchEnabled:false, startsAt:null, endsAt:null, prices:PRICE_BOOK});
const CATEGORIES = Object.keys(PRICE_BOOK);
function categoryFor(type) {
  const s=String(type || '').trim().toLowerCase().replace(/[-_]+/g, ' ');
  if(/complete.*outfit|grim wear|full.*outfit/.test(s)) return 'Complete outfit';
  if(/sweat\s*jacket|zip\s*jacket/.test(s)) return 'Sweat jacket';
  if(/beanie/.test(s)) return 'Beanie';
  if(/armless|sleeveless/.test(s)) return 'Armless';
  if(/^cap$|\bcap\b/.test(s)) return 'Cap';
  if(/hoodie/.test(s)) return 'Hoodie';
  if(/t\s*shirt|\btee\b|^shirt$/.test(s)) return 'T-shirt';
  return null;
}
function cleanDate(s) {
  if(s == null || s==='') return null;
  if(typeof s!=='string' || s.length > 40 || !/Z$/.test(s) || !Number.isFinite(Date.parse(s))) throw new Error('Use an ISO UTC date ending with Z.');
  return new Date(s).toISOString();
}
function validPrice(n) { return Number.isSafeInteger(n) && n>=1000 && n<=10000000; }
function validateConfiguration(input={}) {
  if(!input || typeof input!=='object' || Array.isArray(input)) throw new Error('Invalid pricing configuration.');
  const enabled=input.enabled===true, launchEnabled=input.launchEnabled===true;
  if(enabled && launchEnabled && (input.startsAt && input.endsAt) && Date.parse(input.startsAt)>=Date.parse(input.endsAt)) throw new Error('Launch end must follow launch start.');
  const prices={};
  for(const category of CATEGORIES) {
    const row=input.prices?.[category] || PRICE_BOOK[category];
    const retail=Number(row.retail),launch=Number(row.launch),wholesale=Number(row.wholesale);
    if(![retail,launch,wholesale].every(validPrice) || launch>retail || wholesale>retail)
      throw new Error(`Invalid ${category} prices. Launch and wholesale must not exceed retail.`);
    prices[category]={retail,launch,wholesale};
  }
  const startsAt=cleanDate(input.startsAt), endsAt=cleanDate(input.endsAt);
  if(startsAt && endsAt && Date.parse(startsAt)>=Date.parse(endsAt)) throw new Error('Launch end must follow launch start.');
  return {enabled,launchEnabled,startsAt,endsAt,prices};
}
function activeLaunch(config, at=Date.now()) {
  const t=typeof at==='number'?at:new Date(at).getTime();
  if(!config?.enabled || !config?.launchEnabled || !Number.isFinite(t)) return false;
  if(config.startsAt && t<Date.parse(config.startsAt)) return false;
  if(config.endsAt && t>=Date.parse(config.endsAt)) return false;
  return true;
}
function pricedProduct(product, config, at=Date.now()) {
  const category=categoryFor(product?.type);
  if(!config?.enabled || !category || !config.prices?.[category]) return {...product};
  const row=config.prices[category], onSale=activeLaunch(config,at);
  return {...product, price:onSale?row.launch:row.retail,retailPrice:row.retail,launchPrice:row.launch,launchActive:onSale};
}
function createService(supabase, options={}) {
  const ttlMs=options.ttlMs??3000;
  let cached=null,until=0;
  async function load({force=false}={}) {
    if(!force && cached && Date.now()<until) return cached;
    // Missing or unavailable settings fail safe: do not silently discount orders.
    if(!supabase) { cached=validateConfiguration(DEFAULTS); until=Date.now()+ttlMs; return cached; }
    try {
      const {data,error}=await supabase.from('grim_settings').select('key,value').eq('key','pricing').maybeSingle();
      if(error) throw error;
      cached=validateConfiguration(data?.value || DEFAULTS);
      until=Date.now()+ttlMs;
      return cached;
    } catch(error) {
      console.error('[GRIM PRICING] Unable to read settings:',error?.message||error);
      // A missing optional table is compatible with old installs, but an
      // outage or invalid record must never silently change payable prices.
      if (!cached?.enabled && ['42P01','PGRST205'].includes(error?.code)) {
        cached=validateConfiguration(DEFAULTS); until=Date.now()+ttlMs; return cached;
      }
      throw new Error('Pricing temporarily unavailable.');
    }
  }
  async function save(config) {
    if(!supabase) throw new Error('Pricing requires an isolated or production Supabase connection.');
    const clean=validateConfiguration(config);
    const {data,error}=await supabase.from('grim_settings').upsert({key:'pricing',value:clean,updated_at:new Date().toISOString()},{onConflict:'key'}).select('key,value').single();
    if(error) throw error;
    cached=validateConfiguration(data?.value || clean); until=Date.now()+ttlMs;
    return cached;
  }
  return {load,save};
}
function installPricingRoutes(app,{service}) {
  app.get('/api/store/pricing',async(_req,res)=>{
    res.setHeader('Cache-Control','no-store');
    let c;try{c=await service.load();}catch{return res.status(503).json({error:'PRICING_UNAVAILABLE'});}
    res.json({enabled:c.enabled,launchActive:activeLaunch(c),startsAt:c.startsAt,endsAt:c.endsAt,
      prices:Object.fromEntries(Object.entries(c.prices).map(([k,v])=>[k,{retail:v.retail,launch:v.launch}]))});
  });
  const admin=(req,res,next)=>req.session?.admin===true?next():res.status(401).json({error:'ADMIN_REQUIRED'});
  app.get('/api/admin/pricing',admin,async(_req,res)=>{res.setHeader('Cache-Control','no-store');try{res.json({ok:true,settings:await service.load({force:true})});}catch{return res.status(503).json({error:'PRICING_UNAVAILABLE'});}});
  app.put('/api/admin/pricing',admin,async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    const origin=req.headers.origin;
    let same=false;
    try {const url=new URL(origin);same=url.host===req.get('host') && (url.protocol==='https:' || (url.protocol==='http:' && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(url.host)));}catch{}
    if(!same) return res.status(403).json({error:'ORIGIN_REJECTED'});
    try {const settings=await service.save(req.body);res.json({ok:true,settings});}
    catch(error){const invalid=/Invalid|Use an ISO|Launch end|must not/.test(error.message);res.status(invalid?400:503).json({error:invalid?error.message:'Unable to save pricing.'});}
  });
}
module.exports={PRICE_BOOK,DEFAULTS,categoryFor,validateConfiguration,activeLaunch,pricedProduct,createService,installPricingRoutes};
