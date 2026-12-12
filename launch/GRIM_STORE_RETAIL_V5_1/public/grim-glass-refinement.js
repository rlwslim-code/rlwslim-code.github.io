/* GRIM classic glass: subtle localized touch refraction with no interaction interception. */
(()=>{'use strict';if(window.__grimTouchRefinement)return;window.__grimTouchRefinement=true;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
if(reduced.matches)return;
const selectors='.cta,.dark,.care-fab,.card button,.actions button,.grim-collection-nav a';
function createSheen(el){let span=el.querySelector(':scope > .grim-touch-sheen');if(!span){span=document.createElement('span');span.className='grim-touch-sheen';span.setAttribute('aria-hidden','true');el.appendChild(span)}return span}
function update(ev){const el=ev.target.closest?.(selectors);if(!el)return;const r=el.getBoundingClientRect();if(!r.width||!r.height)return;el.style.setProperty('--grim-x',`${ev.clientX-r.left}px`);el.style.setProperty('--grim-y',`${ev.clientY-r.top}px`);if(ev.pointerType==='mouse')createSheen(el)}
function press(ev){const el=ev.target.closest?.(selectors);if(!el||ev.button>0||el.disabled)return;update(ev);if(el.offsetWidth<15)return;const r=el.getBoundingClientRect(),span=document.createElement('span');span.className='grim-touch-bloom';span.setAttribute('aria-hidden','true');span.style.left=`${ev.clientX-r.left}px`;span.style.top=`${ev.clientY-r.top}px`;el.appendChild(span);span.addEventListener('animationend',()=>span.remove(),{once:true});}
document.addEventListener('pointermove',update,{passive:true});document.addEventListener('pointerdown',press,{passive:true});})();
