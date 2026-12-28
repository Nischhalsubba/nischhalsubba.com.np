document.querySelectorAll('.hacc>button').forEach(function(b){b.addEventListener('click',function(){var item=b.parentElement,group=item.dataset.group;document.querySelectorAll('.hacc[data-group="'+group+'"]').forEach(function(x){if(x!==item){x.classList.remove('open');x.querySelector('button').setAttribute('aria-expanded','false');x.querySelector('.sign').textContent='+';}});var open=item.classList.toggle('open');b.setAttribute('aria-expanded',open?'true':'false');b.querySelector('.sign').textContent=open?'×':'+';});});
document.querySelectorAll('.hfilter').forEach(function(bar){bar.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;bar.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed','false')});b.setAttribute('aria-pressed','true');var f=b.dataset.filter;document.querySelectorAll('[data-hfilter-item]').forEach(function(item){item.style.display=(f==='all'||item.dataset.hfilterItem===f)?'':'none';});});});

/* Visible-mismatch fix: breadcrumb HOME / SECTION, demo caption link. */
(function(){
  function run(){
    var kind=document.body.getAttribute('data-hdoc')||'';
    var map={work:'HOME / WORK','blog-index':'HOME / WRITING','blog-post':'HOME / WRITING',privacy:'HOME / PRIVACY',about:'HOME / ABOUT',contact:'HOME / CONTACT',services:'HOME / SERVICES',landing:'HOME / PRODUCT DESIGN'};
    var bar=document.querySelector('.workspace-filebar');
    if(bar){
      var label=map[kind];
      if(kind==='case'){var h1=document.querySelector('main h1');label='HOME / WORK / '+((h1?h1.textContent.trim():'CASE STUDY').toUpperCase());}
      if(label)bar.innerHTML='<span>'+label+'</span>';
    }
    document.querySelectorAll('.pv-try-wrap,.pv-demo-head').forEach(function(e){e.remove();});
    document.querySelectorAll('.agent-actions a').forEach(function(a){
      if(/live demo|live site|live product/i.test(a.textContent))a.textContent=/live product/i.test(a.textContent)?'LIVE SITE \u2197':'LIVE DEMO \u2197';
    });
    document.querySelectorAll('[data-pv-demo]').forEach(function(box){
      var btn=box.querySelector('.pv-demo-play'),stage=box.querySelector('.pv-demo-stage');
      if(btn&&stage){btn.textContent='Load interactive demo \u2197';stage.after(btn);}
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();
