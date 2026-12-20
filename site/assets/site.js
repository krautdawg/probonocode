(function(){
  var root=document.documentElement, btn=document.querySelector('[data-theme-toggle]');
  function current(){return root.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');}
  function label(){var c=current();btn.textContent=c==='dark'?'Light':'Dark';btn.setAttribute('aria-label','Switch to '+(c==='dark'?'light':'dark')+' theme');}
  if(btn){btn.addEventListener('click',function(){var n=current()==='dark'?'light':'dark';root.dataset.theme=n;try{localStorage.setItem('pbc-theme',n);}catch(e){}label();});label();}
  document.querySelectorAll('[data-copy]').forEach(function(b){b.addEventListener('click',function(){var t=document.querySelector(b.dataset.copy).textContent;navigator.clipboard&&navigator.clipboard.writeText(t).then(function(){b.textContent='Copied';setTimeout(function(){b.textContent='Copy';},1500);});});});

  // directory filter: quota slider + chips. Size cost in % of a week: S=5, M=15, L=35.
  var list=document.querySelector('[data-rows]'); if(!list) return;
  var rows=[].slice.call(list.children), q=document.getElementById('quota'), out=document.querySelector('[data-qval]'),
      fill=document.querySelector('.qbar .fill'), count=document.querySelector('[data-count]'), empty=document.querySelector('[data-empty]');
  var cost={S:5,M:15,L:35};
  function picked(name){return [].slice.call(document.querySelectorAll('input[name="'+name+'"]:checked')).map(function(i){return i.value;});}
  function apply(){
    var left=+q.value, kinds=picked('kind'), stacks=picked('stack'), access=picked('access'), n=0;
    out.textContent=left+'% left';
    fill.style.width=left+'%';
    rows.forEach(function(r){
      var ok=cost[r.dataset.size]<=left && (!kinds.length||kinds.indexOf(r.dataset.kind)>-1)
        && (!stacks.length||stacks.indexOf(r.dataset.stack)>-1) && (!access.length||access.indexOf(r.dataset.access)>-1);
      r.hidden=!ok; if(ok) n++;
    });
    count.textContent=n+' of '+rows.length+' issues fit';
    empty.hidden=n>0;
  }
  document.querySelectorAll('.filters input, #quota').forEach(function(i){i.addEventListener('input',apply);});
  apply();
})();
