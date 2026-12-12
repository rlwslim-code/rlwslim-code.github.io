/* Collection-only visual effects. No checkout, storage, or payment calls. */
(() => {
  'use strict';
  const body = document.body;
  const world = body.dataset.grimWorld;
  if (!['eternal','eclipse','nexus','ignis'].includes(world)) return;
  const settings = matchMedia('(prefers-reduced-motion: reduce)');
  const toggle = document.getElementById('grimEffects');
  let enabled = !settings.matches, raf = 0, items = [], sequence = 0, lastTime = 0;
  const canvas = document.createElement('canvas');
  canvas.id = 'grim-world-fx';
  canvas.setAttribute('aria-hidden','true');
  body.append(canvas);
  const ctx = canvas.getContext('2d');
  let width = 0, height = 0;
  const resize = () => {
    width = innerWidth; height = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx?.setTransform(dpr,0,0,dpr,0,0);
  };
  resize(); addEventListener('resize', resize, {passive:true});
  const stop = () => { cancelAnimationFrame(raf); raf = 0; items = []; ctx?.clearRect(0,0,width,height); };
  const update = () => {
    body.dataset.effects = enabled ? 'on' : 'off';
    toggle?.setAttribute('aria-pressed', String(enabled));
    if(toggle) toggle.textContent = enabled ? 'Effects on' : 'Effects off';
    if(!enabled) stop();
  };
  toggle?.addEventListener('click', () => { enabled = !enabled; update(); });
  settings.addEventListener?.('change', e => { enabled = !e.matches; update(); });
  update();
  const art = ['eternal-tree.webp','eternal-lily.webp'].map(src => { const image=new Image(); image.src='/assets/collections/'+src; return image; });
  const palettes = {veil:['#e2e0da','#101017'],bloodline:['#d64760','#241019'],abyss:['#dbe9f1','#1e609e']};
  let colours = palettes.veil;
  document.querySelectorAll('[data-palette]').forEach(button => button.addEventListener('click', () => {
    colours = palettes[button.dataset.palette] || palettes.veil;
    body.style.setProperty('--split-a',colours[0]); body.style.setProperty('--split-b',colours[1]);
    document.querySelectorAll('[data-palette]').forEach(b => b.setAttribute('aria-pressed',String(b===button)));
  }));
  function start() { if(!raf && enabled && ctx && !document.hidden) {lastTime=performance.now();raf=requestAnimationFrame(draw);} }
  function burst(x,y) {
    const n=sequence++;
    if(world==='eternal') items.push({kind:'art',x,y,age:0,life:2600,image:art[n%art.length],turn:n%3});
    for(let i=0;i<(world==='eternal'?17:26);i++){
      const angle=Math.random()*Math.PI*2, speed=.7+Math.random()*3.2;
      items.push({kind:'particle',x,y,age:0,life:750+Math.random()*1000,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,r:2+Math.random()*8,a:angle,index:i});
    }
    if(items.length>180)items.splice(0,items.length-180);
    start();
  }
  function draw(now) {
    raf=0;if(!enabled||document.hidden||!ctx)return;
    const dt=Math.min(40,now-lastTime);lastTime=now;
    ctx.clearRect(0,0,width,height);
    for(const p of items){
      p.age+=dt; const t=p.age/p.life;if(t>=1)continue;
      ctx.save();ctx.globalAlpha=Math.sin(Math.PI*t)*.85;
      if(p.kind==='art'){
        const s=Math.min(200,width*.52)*(.55+t*.6);ctx.translate(p.x,p.y);ctx.rotate((p.turn-1)*.26);
        if(p.image.complete&&p.image.naturalWidth){const h=s*p.image.naturalHeight/p.image.naturalWidth;ctx.drawImage(p.image,-s/2,-h/2,s,h)}
      } else {
        p.x+=p.vx*dt/16;p.y+=(p.vy+(world==='ignis'?-.8:world==='eternal'?.3:0))*dt/16;
        ctx.translate(p.x,p.y);ctx.rotate(p.a+t*1.5);
        if(world==='eternal'){
          ctx.fillStyle=p.index%2?'#d68fa9':'#f4cbd3';ctx.beginPath();ctx.ellipse(0,0,p.r,p.r*.44,0,0,Math.PI*2);ctx.fill();
        }else if(world==='eclipse'){
          const r=p.r*(1+t*3),g=ctx.createRadialGradient(0,0,0,0,0,r);
          g.addColorStop(0,colours[p.index%2]);g.addColorStop(1,'#0000');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();
        }else if(world==='nexus'){
          ctx.strokeStyle=p.index%2?'#bce5ff':'#e9f1f6';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(-p.r*2,0);ctx.lineTo(0,-p.r);ctx.lineTo(p.r*2,0);ctx.stroke();
        }else{
          const r=p.r*(1+t),g=ctx.createRadialGradient(0,0,0,0,0,r);
          g.addColorStop(0,'#fff3c7');g.addColorStop(.35,'#ff963d');g.addColorStop(1,'#e9311300');ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(0,0,r*.6,r*1.5,0,0,Math.PI*2);ctx.fill();
        }
      }
      ctx.restore();
    }
    items=items.filter(p=>p.age<p.life);
    if(items.length)raf=requestAnimationFrame(draw);else ctx.clearRect(0,0,width,height);
  }
  document.addEventListener('pointerdown', e => {
    if(!enabled || e.button!==0 || e.target.closest('button,a,input,select,textarea,dialog,.modal,#bag,aside,[role=button]'))return;
    if(e.target.closest('.grim-world-main')) burst(e.clientX,e.clientY);
  },{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  addEventListener('pagehide',stop);
  const dialog=document.createElement('dialog');dialog.className='grim-art-dialog';dialog.setAttribute('aria-label','Collection design preview');
  const close=document.createElement('button');close.type='button';close.textContent='Close ×';
  const image=document.createElement('img'), caption=document.createElement('p');
  dialog.append(close,image,caption);body.append(dialog);
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  document.querySelectorAll('.grim-art-open').forEach(button=>button.addEventListener('click',()=>{
    image.src=button.dataset.image;image.alt=caption.textContent=button.dataset.caption;
    if(typeof dialog.showModal==='function')dialog.showModal();else window.location.assign(image.src);
  }));
})();
