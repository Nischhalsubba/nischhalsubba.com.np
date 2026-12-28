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
