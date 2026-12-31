/* Abertura oficial V04. Apenas apresentação, sem regras ou acesso ao banco. */
(function () {
  'use strict';
  const points = [
    [76,17,'#ffdf91',3,7,-2,15], [92,31,'#ffdc87',2,8,-4,-18],
    [86,12,'#fff1bd',2,6,-3,12], [71,28,'#ffce76',3,9,-6,22],
    [79,55,'#fff0b7',3,6,-1,-17], [83,61,'#ffdf91',2,8,-5,15],
    [90,66,'#ffd479',2,7,-3,14], [65,70,'#ffeeaa',2,9,-5,-15],
    [27,14,'#82eaff',3,6,-2,12], [40,25,'#9df6ff',2,7,-5,-16],
    [49,31,'#c4faff',2,8,-2,18], [15,21,'#a2eaff',2,9,-7,-12],
    [50,52,'#ffbb55',3,7,-3,20], [10,43,'#ffd080',2,8,-5,13]
  ];
  function init(options) {
    const boot = document.documentElement;
    const dialog = document.getElementById('splash');
    if (!dialog || dialog.dataset.initialized || !boot.classList.contains('ror-boot')) return;
    dialog.dataset.initialized = '1';
    const $ = id => document.getElementById(id);
    const button = $('abTap'), loading = $('abLoad'), progress = $('abProgress');
    const credits = $('abCred'), creditsButton = $('abCredBtn'), sound = $('abSnd');
    const fx = dialog.querySelector('.ror-fx');
    const motionOff = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let ready = false, leaving = false, closed = false, timer, exitTimer, minTimer;
    const elapsedStart = performance.now();
    const listeners = new AbortController();
    const on = (target, event, fn) => target.addEventListener(event, fn, {signal:listeners.signal});
    $('abVer').textContent = options.build;
    $('abCredVer').textContent = options.build;

    // V04 default: 42 particles. Each is a CSS animation, no custom frame loop.
    function addParticle([x,y,c,s,t,d,dx]) {
      const p = document.createElement('i');
      p.className = 'ror-particle';
      Object.entries({'--x':x+'%', '--y':y+'%', '--c':c, '--s':s+'px',
        '--t':t+'s', '--d':d+'s', '--dx':dx+'px'}).forEach(([k,v])=>p.style.setProperty(k,v));
      fx.append(p);
    }
    if (!motionOff) {
      points.forEach(addParticle);
      for (let i=0; i<28; i++) {
        const [, ,c,s, , ,dx] = points[i%points.length];
        addParticle([(i*37+11)%94+3,(i*23+7)%88+6,c,s,3+i%5,-i*.37,dx]);
      }
    }
    function syncMusic() {
      const enabled = options.musicEnabled();
      sound.textContent = enabled ? 'Som: ligado' : 'Som: desligado';
      sound.setAttribute('aria-pressed', String(enabled));
    }
    function setCredits(open) {
      credits.hidden = !open;
      creditsButton.setAttribute('aria-expanded', String(open));
      dialog.querySelector('.ror-scene').inert = open;
      sound.disabled = open;
      if (open) $('abCredClose').focus();
      else creditsButton.focus();
    }
    function cleanup() {
      if (closed) return;
      closed = true;
      clearTimeout(timer); clearTimeout(minTimer); clearTimeout(exitTimer);
      listeners.abort();
      fx.replaceChildren();
      boot.classList.remove('ror-boot');
      if (dialog.open) dialog.close();
    }
    function finish(timedOut) {
      if (ready || closed) return;
      ready = true;
      clearTimeout(timer);
      const show = () => {
        if (closed) return;
        loading.hidden = true;
        button.hidden = false;
        button.disabled = false;
        if (timedOut) button.title = 'Alguns recursos ainda podem estar carregando.';
      };
      minTimer = setTimeout(show, Math.max(0,(motionOff?0:4000)-(performance.now()-elapsedStart)));
    }
    function start() {
      if (!ready || button.disabled || leaving || closed || !credits.hidden) return;
      leaving = true;
      button.disabled = true;
      try { options.onStart(); } catch (_) { /* Audio must not block entering the game. */ }
      dialog.classList.add('ror-leaving');
      exitTimer = setTimeout(cleanup, motionOff?0:340);
    }
    on(sound,'click',()=>{ options.toggleMusic(); syncMusic(); });
    on(button,'click',start);
    on(creditsButton,'click',()=>setCredits(credits.hidden));
    on($('abCredClose'),'click',()=>setCredits(false));
    on(dialog,'cancel',e=>{e.preventDefault(); if(!credits.hidden)setCredits(false);});
    on(dialog,'close',cleanup);
    on(document,'visibilitychange',()=>dialog.classList.toggle('ror-paused',document.hidden));
    syncMusic();
    dialog.classList.toggle('ror-paused',document.hidden);
    dialog.showModal();

    // Do not replace the game's canonical assetsPromise. Show progress over its
    // existing work plus the supplemental images already preloaded by the old opening.
    const art=dialog.querySelector('.ror-art');
    const sources = [...new Set(options.extra)];
    const total = sources.length+2;
    let loaded=0;
    function tick() {
      if(closed || ready) return;
      progress.value = Math.round(++loaded/total*100);
      $('abLoadTx').textContent = 'CARREGANDO... '+progress.value+'%';
    }
    function load(src) {
      return new Promise(resolve=>{
        const image=new Image();
        const done=()=>{image.onload=image.onerror=null;resolve();};
        image.onload=image.onerror=done;
        image.src=src;
        if(image.complete)done();
      });
    }
    const existing = Promise.resolve().then(options.preload).then(tick,tick);
    const artwork = (art.decode ? art.decode() : load(art.src)).then(tick,tick);
    const additional = sources.map(src=>load(src).then(tick));
    timer=setTimeout(()=>finish(true),15000);
    Promise.all([existing,artwork,...additional]).then(()=>finish(false));
  }
  window.RiseOfRidersOpening = Object.freeze({init});
})();
