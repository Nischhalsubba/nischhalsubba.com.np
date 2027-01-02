
(function(){
  function mount(id, html){
    var f=document.getElementById(id); if(!f||!html) return;
    f.setAttribute('srcdoc', html);
  }
  var E=window.HW_EMBED||{};
  mount('hwLandingFrame', E.landing);
  mount('hwLabFrame', E.lab);
})();
