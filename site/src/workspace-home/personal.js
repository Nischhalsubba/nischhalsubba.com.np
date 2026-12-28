/* @fileoverview Project index dialog and scope label interactions
Purpose: Serve Nischhal’s approved workspace portfolio.
Responsibilities: Preserve identity, keyboard interactions, local assets and the approved layout.
Execution context: Browser; installed by the final production build stage.
Connected files: scripts/install-workspace-home.cjs, scripts/audit-workspace-home.cjs, src/workspace-home/index.html.
Maintenance: Keep assets under /workspace-home and verify behavior after edits.
*/
/** Callback contract: Initialize project browsing and scope labels. Inputs: Browser DOM. Side effects: Registers local UI event handlers. Returns: Nothing. */
(/** Callback contract: Initialize the project dialog. Inputs: DOM. Side effects: Registers interaction handlers. Returns: Nothing. */ ()=>{const d=document.getElementById('projectIndex'),o=document.getElementById('openIndex'),c=document.getElementById('closeIndex');o?.addEventListener('click',()=>d.showModal());c?.addEventListener('click',()=>d.close());d?.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}});d?.addEventListener('wheel',e=>e.stopPropagation(),{passive:true});document.querySelector('.pr-cur')?.replaceChildren(document.createTextNode('CUSTOM SCOPE · QUOTE AFTER DISCOVERY'));document.getElementById('prTot')?.replaceChildren(document.createTextNode('Select a service'));})();

/* Hridoy geometry pass: résumé PDF + badges relocate to footer; credentials end card. */
(()=>{const move=()=>{const badges=document.querySelector('.uxcel-award-badges'),link=document.querySelector('.resume-link'),now=document.querySelector('.ft-now');
 if(badges&&now&&!now.contains(badges)){const w=document.createElement('div');w.className='ft-resume';w.append(badges);if(link)w.append(link);now.append(w);}
 const trk=document.getElementById('tqTrk');
 if(trk&&trk.children.length&&!trk.querySelector('.tq-resume')){const c=document.createElement('div');c.className='tq-c tq-resume';c.setAttribute('role','listitem');
  c.innerHTML='<blockquote>The résumé, minus the padding.</blockquote><p>Education, recognition and languages — full detail in the PDF and on the About page.</p><a class="resume-link" href="/assets/resume.pdf" target="_blank" rel="noopener">Read my full résumé ↗</a><a href="/about">About page ↗</a>';
  trk.append(c);}};
 move();new MutationObserver(move).observe(document.body,{childList:true,subtree:true});setTimeout(move,1500);})();


/* deep homepage fix 2026-12-28b: plain-letter shortcuts as tooltips promise
   (runtime requires Alt+key; after chat Esc focus sits on the orb button and
   plain W did nothing). Skip while typing, with modifiers, or chat open. */
(()=>{const KEYS={v:'top',a:'about',e:'exp',w:'work',s:'services',p:'process',t:'testi',r:'pricing',c:'contact'};
 addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
  const t=document.activeElement;
  if(t&&(/input|textarea|select/i.test(t.tagName)||t.isContentEditable))return;
  const panel=document.querySelector('.nchat');
  if(panel&&!panel.hidden)return;
  const id=KEYS[(e.key||'').toLowerCase()];if(!id)return;
  const el=document.getElementById(id);if(!el)return;
  e.preventDefault();
  const top=el.getBoundingClientRect().top+scrollY-92;
  scrollTo({top:Math.max(0,top),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});
 /* mobile menu numbering/order mirror (index.html already fixed; idempotent) */
 const mp=document.getElementById('tbMp');
 if(mp){const order=['#top','#about','#work','#exp','#services','#process','#testi','#pricing','#contact','/live','/shop'];
  const links=[...mp.querySelectorAll('a')];
  const tail=links.find(a=>a.classList.contains('tb-mp-ct'));
  order.forEach((href,i)=>{const a=links.find(x=>x.getAttribute('href')===href&&x!==tail);
   if(!a)return;const em=a.querySelector('em');if(em)em.textContent=String(i+1).padStart(2,'0');mp.append(a);});
  if(tail)mp.append(tail);}})();

/* coordinator: selection frame matches scaleY headline (runtime inline transform) */
(()=>{const fix=()=>{const e=document.querySelector('.hero .fg-sel');if(!e||innerWidth<1200)return;
 const w=parseFloat(e.style.width),h=parseFloat(e.style.height);
 if(!(w>1400&&h>200&&h<300))return;
 const m=/translate\(([\d.]+)px,\s*([\d.]+)px\)/.exec(e.style.transform||'');if(!m)return;
 const nh=Math.round(h*1.52);e.style.height=nh+'px';
 e.style.transform=`translate(${m[1]}px, ${Math.round(parseFloat(m[2])-(nh-h)*0.96)}px)`;
 const em=e.querySelector('em');if(em)em.textContent=Math.round(w)+' × '+nh;
 const fgH=document.getElementById('fgH'),fgY=document.getElementById('fgY');
 if(fgH&&document.getElementById('fgN')?.textContent==='Nischhal'){fgH.textContent=nh;if(fgY)fgY.textContent=Math.round(parseFloat(m[2])-(nh-h)*0.96);}};
 const start=()=>{const e=document.querySelector('.hero .fg-sel');if(!e)return;
  new MutationObserver(()=>requestAnimationFrame(fix)).observe(e,{attributes:true,attributeFilter:['style']});fix();};
 if(document.readyState==='loading')addEventListener('DOMContentLoaded',start);else start();})();
