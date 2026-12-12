/* Independent visual layer for Eclipse, Nexus and Ignis. No commerce or account API. */
(() => {
  'use strict';
  const body=document.body, world=body.dataset.grimWorld;
  if(!['eclipse','nexus','ignis'].includes(world)) return;
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  const toggle=document.getElementById('grimEffects'), hero=document.querySelector('.world-hero');
  const canvas=document.createElement('canvas');
  canvas.id='grim-world-fx';canvas.setAttribute('aria-hidden','true');body.append(canvas);
  const ctx=canvas.getContext('2d');
  const palettes={veil:['#e2e0da','#101017'],bloodline:['#d64760','#241019'],abyss:['#dbe9f1','#1e609e']};
  let colours=palettes.veil, enabled=!preference.matches, raf=0, width=0,height=0, dpr=1, events=[], last=0, lastPointer=0;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function resize(){
    width=innerWidth;height=innerHeight;dpr=Math.min(devicePixelRatio||1,1.5);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx?.setTransform(dpr,0,0,dpr,0,0);
  }
  function stop(){cancelAnimationFrame(raf);raf=0;events=[];ctx?.clearRect(0,0,width,height)}
  function update(){body.dataset.effects=enabled?'on':'off';toggle?.setAttribute('aria-pressed',String(enabled));if(toggle)toggle.textContent=enabled?'Effects on':'Effects off';if(!enabled){stop();hero?.style.removeProperty('--px');hero?.style.removeProperty('--py')}}
  resize();addEventListener('resize',resize,{passive:true});update();
  toggle?.addEventListener('click',()=>{enabled=!enabled;update()});
  preference.addEventListener?.('change',e=>{enabled=!e.matches;update()});
  document.querySelectorAll('[data-palette]').forEach(button=>button.addEventListener('click',()=>{
    colours=palettes[button.dataset.palette]||palettes.veil;
    body.style.setProperty('--split-a',colours[0]);body.style.setProperty('--split-b',colours[1]);
    document.querySelectorAll('[data-palette]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  }));
  function burst(x,y){
    if(!ctx||!enabled||document.hidden)return;
    const seed=Math.random()*Math.PI*2, scale=clamp(Math.min(width,height)/390,.78,1.65);
    const sparks=Array.from({length:world==='ignis'?40:world==='nexus'?24:world==='eclipse'?15:10},()=>({
      a:Math.random()*Math.PI*2,s:30+Math.random()*150,r:1+Math.random()*3.5,phase:Math.random()*6
    }));
    events.push({x,y,seed,scale,age:0,life:world==='ignis'?2400:world==='nexus'?1750:2300,sparks,colours:[...colours]});
    if(events.length>4)events.shift();
    if(!raf){last=performance.now();raf=requestAnimationFrame(draw)}
  }
  function ribbon(x,y,r,angle,phase,colourA,colourB,opacity){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    const g=ctx.createLinearGradient(-r,-r*.4,r,r*.4);
    g.addColorStop(0,colourA+'00');g.addColorStop(.18,colourA+'c0');g.addColorStop(.49,colourB+'e0');g.addColorStop(.75,colourA+'bd');g.addColorStop(1,colourB+'00');
    const wave=Math.sin(phase)*r*.25;
    ctx.globalAlpha=opacity;ctx.fillStyle=g;ctx.beginPath();
    ctx.moveTo(-r,-r*.09);ctx.bezierCurveTo(-r*.63,-r*.82+wave,-r*.1,r*.6+wave,r*.38,-r*.35);ctx.quadraticCurveTo(r*.76,-r*.62,r,0);ctx.bezierCurveTo(r*.6,r*.25,r*.23,r*.74,-r*.1,r*.32);ctx.bezierCurveTo(-r*.51,-r*.04-wave,-r*.8,r*.33,-r,-r*.09);ctx.closePath();ctx.fill();
    ctx.strokeStyle=colourA+'90';ctx.lineWidth=1;ctx.stroke();ctx.restore();
  }
  function eclipse(p,t,fade){
    const {x,y,scale,seed}=p, phase=t*Math.PI*2;
    const r=(42+122*(1-Math.pow(1-t,2)))*scale;
    ctx.save();ctx.translate(x,y);ctx.rotate(seed*.28+t*.4);ctx.globalCompositeOperation='source-over';
    // Organic, split-tone ink bloom; the lobes continuously curl instead of exploding into dots.
    const haze=ctx.createRadialGradient(0,0,0,0,0,r*1.25);
    haze.addColorStop(0,p.colours[0]+'40');haze.addColorStop(.5,p.colours[1]+'65');haze.addColorStop(1,'#00000000');
    ctx.globalAlpha=fade*.7;ctx.fillStyle=haze;ctx.beginPath();ctx.arc(0,0,r*1.25,0,Math.PI*2);ctx.fill();
    for(let side=0;side<2;side++){
      ctx.save();ctx.rotate(side*Math.PI+phase*.22);const g=ctx.createRadialGradient(-r*.22,-r*.28,r*.08,0,0,r);
      g.addColorStop(0,p.colours[side]);g.addColorStop(.55,p.colours[side]+'d5');g.addColorStop(1,p.colours[side]+'00');
      ctx.fillStyle=g;ctx.globalAlpha=fade*.72;ctx.beginPath();ctx.moveTo(0,-r*.8);
      ctx.bezierCurveTo(-r*.83,-r*1.06,-r*1.13,-r*.1,-r*.7,r*.45);
      ctx.bezierCurveTo(-r*.43,r*.86,-r*.14,r*.78,0,r*.58);
      ctx.bezierCurveTo(r*.52,r*.13,-r*.34,-r*.03,0,-r*.8);
      ctx.closePath();ctx.fill();ctx.restore();
    }
    for(let i=0;i<4;i++)ribbon(0,0,r*(.68+i*.13),i*Math.PI*.47+phase*.18,phase+i,p.colours[i%2],p.colours[(i+1)%2],fade*(.28+i*.09));
    ctx.globalAlpha=fade*.9;ctx.strokeStyle=p.colours[0]+'de';ctx.lineWidth=1.4*scale;ctx.beginPath();ctx.moveTo(-r*.8,-r*.4);ctx.bezierCurveTo(-r*.3,-r*.76,r*.18,r*.68,r*.82,r*.45);ctx.stroke();ctx.restore();
    for(const s of p.sparks){const d=s.s*t*scale;ctx.globalAlpha=fade*.6;ctx.fillStyle=p.colours[s.r>2.5?0:1];ctx.beginPath();ctx.ellipse(x+Math.cos(s.a+phase*.08)*d,y+Math.sin(s.a+phase*.08)*d,s.r*scale,s.r*.5*scale,s.a,0,Math.PI*2);ctx.fill()}
  }
  function nexus(p,t,fade){
    const {x,y,scale,seed}=p, r=(30+154*(1-Math.pow(1-t,2)))*scale, angle=-Math.PI/4.3;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=fade;
    const halo=ctx.createRadialGradient(0,0,0,0,0,r);halo.addColorStop(0,'#b6efff28');halo.addColorStop(.45,'#2b9bc122');halo.addColorStop(1,'#00000000');ctx.fillStyle=halo;ctx.beginPath();ctx.ellipse(0,0,r,r*.74,0,0,Math.PI*2);ctx.fill();
    // Sweeping chrome filaments, broken elliptical shock rings, and sharply tapered speed trails.
    for(let j=-3;j<=3;j++){
      const off=j*11*scale,len=r*(.59+Math.abs(j)*.14),grad=ctx.createLinearGradient(-len,0,len,0);
      grad.addColorStop(0,'#00000000');grad.addColorStop(.25,'#5d94a900');grad.addColorStop(.45,'#9be9ffb8');grad.addColorStop(.64,'#f1fcff');grad.addColorStop(1,'#00000000');
      ctx.globalAlpha=fade*(j===0?.98:.63);ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(-len,off);ctx.lineTo(len,off-1.3*scale);ctx.lineTo(len*.60,off+3.5*scale);ctx.closePath();ctx.fill();
      ctx.strokeStyle=grad;ctx.lineWidth=j===0?2.1:1.1;ctx.beginPath();ctx.moveTo(-len,off);ctx.lineTo(len,off);ctx.stroke();
    }
    for(let j=0;j<3;j++){
      ctx.globalAlpha=fade*(.84-j*.22);ctx.strokeStyle=j===0?'#e5faff':'#67c4e7';ctx.lineWidth=(2.1-j*.5)*scale;
      ctx.beginPath();ctx.ellipse(0,0,r*(.56+j*.18),r*(.32+j*.11),seed*.12+t*.3,-Math.PI*.12,Math.PI*1.32);ctx.stroke();
    }
    ctx.strokeStyle='#b8effc';ctx.lineWidth=1.4*scale;ctx.globalAlpha=fade*.75;
    for(let i=0;i<2;i++){const q=r*(.35+i*.19);ctx.beginPath();ctx.moveTo(-q*.8,-q*.34);ctx.lineTo(q*.2,-q*.34);ctx.lineTo(q*.65,0);ctx.lineTo(q*.2,q*.34);ctx.lineTo(-q*.8,q*.34);ctx.stroke()}
    ctx.restore();
    for(const s of p.sparks){const d=s.s*t*scale, yy=y+Math.sin(s.a)*d*.65,xx=x+Math.cos(s.a)*d;ctx.globalAlpha=fade*.65;ctx.strokeStyle='#b5dbea';ctx.lineWidth=s.r*.4;ctx.beginPath();ctx.moveTo(xx-17*scale,yy+11*scale);ctx.lineTo(xx,yy);ctx.stroke()}
  }
  function ignis(p,t,fade){
    const {x,y,scale,seed}=p, rise=(55+185*(1-Math.pow(1-t,2)))*scale,w=(32+42*t)*scale, phase=t*8;
    const glow=ctx.createRadialGradient(x,y-32*scale,0,x,y-32*scale,130*scale*(.5+t));
    glow.addColorStop(0,'#ffad4d80');glow.addColorStop(.26,'#ff6a2b40');glow.addColorStop(.62,'#b9211920');glow.addColorStop(1,'#00000000');
    ctx.globalAlpha=fade*.84;ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y-32*scale,130*scale*(.5+t),0,Math.PI*2);ctx.fill();
    // Layered long, curved flame tongues; warm opaque cores, transparent red tips.
    for(let j=0;j<7;j++){
      const dx=(j-3)*w*.31,bend=Math.sin(seed+j*1.7+phase)*w*.72,h=rise*(.53+.45*(1-Math.abs(j-3)/4)),base=y+9*t*scale+Math.abs(j-3)*6;
      const g=ctx.createLinearGradient(x,base,x,base-h);g.addColorStop(0,'#ffdc9caa');g.addColorStop(.18,'#ffb34eaa');g.addColorStop(.47,'#ff681e86');g.addColorStop(.75,'#df2a1760');g.addColorStop(1,'#b9211500');
      ctx.globalAlpha=fade*(j===3?.93:.66);ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x+dx-w*.35,base);
      ctx.bezierCurveTo(x+dx-w*.74,base-h*.23,x+dx+w*.25,base-h*.51,x+dx+bend,base-h);
      ctx.bezierCurveTo(x+dx+bend+w*.50,base-h*.66,x+dx+w*.19,base-h*.34,x+dx+w*.43,base-h*.2);
      ctx.quadraticCurveTo(x+dx+w*.66,base-h*.08,x+dx+w*.28,base);ctx.closePath();ctx.fill();
      ctx.globalAlpha=fade*.7;ctx.strokeStyle=g;ctx.lineWidth=1.25*scale;ctx.stroke();
    }
    for(const s of p.sparks){const xx=x+Math.cos(s.a)*s.s*t*scale+Math.sin(phase+s.phase)*10,yy=y-(s.s+30)*t*1.45*scale;ctx.globalAlpha=fade*(.35+.57*Math.sin(s.phase+t*5)**2);ctx.fillStyle=s.r<2?'#fff3c0':'#ff963e';ctx.beginPath();ctx.ellipse(xx,yy,s.r*.65,s.r*1.55,-.35,0,Math.PI*2);ctx.fill()}
  }
  function draw(now){
    raf=0;if(!enabled||document.hidden||!ctx){stop();return}
    const dt=clamp(now-last,0,40);last=now;ctx.clearRect(0,0,width,height);
    for(const p of events){p.age+=dt;const t=p.age/p.life;if(t>=1)continue;const fade=Math.sin(Math.PI*t)**.6;ctx.save();ctx.globalAlpha=fade;ctx.globalCompositeOperation='screen';if(world==='eclipse')eclipse(p,t,fade);else if(world==='nexus')nexus(p,t,fade);else ignis(p,t,fade);ctx.restore()}
    events=events.filter(p=>p.age<p.life);if(events.length)raf=requestAnimationFrame(draw);else ctx.clearRect(0,0,width,height);
  }
  document.addEventListener('pointerdown',e=>{
    if(!enabled||e.button!==0||e.target.closest('button,a,input,select,textarea,dialog,.modal,#bag,aside,[role=button]'))return;
    if(e.target.closest('.grim-world-main'))burst(e.clientX,e.clientY);
  },{passive:true});
  hero?.addEventListener('pointermove',e=>{
    if(!enabled||e.pointerType==='touch'||performance.now()-lastPointer<45)return;
    lastPointer=performance.now();const rect=hero.getBoundingClientRect();
    hero.style.setProperty('--px',clamp((e.clientX-rect.left)/rect.width*100,0,100)+'%');hero.style.setProperty('--py',clamp((e.clientY-rect.top)/rect.height*100,0,100)+'%');
  },{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});addEventListener('pagehide',stop);
  const dialog=document.createElement('dialog');dialog.className='grim-art-dialog';dialog.setAttribute('aria-label','Collection design preview');
  const close=document.createElement('button');close.type='button';close.textContent='Close ×';
  const image=document.createElement('img'),caption=document.createElement('p');
  dialog.append(close,image,caption);body.append(dialog);
  close.addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  document.querySelectorAll('.grim-art-open').forEach(button=>button.addEventListener('click',()=>{image.src=button.dataset.image;image.alt=caption.textContent=button.dataset.caption;if(typeof dialog.showModal==='function')dialog.showModal();else location.assign(image.src)}));
})();
