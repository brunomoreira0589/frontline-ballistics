/* Montarias / Maestria: apresentação única, usando a seleção e BAL01 oficiais. */
const MountPanel=(()=>{
 const heroes=['Ignarok','Zephy','Venex','Lithorn','Cryon'];
 const descriptions={
  Ignarok:'Dano e raio de impacto ampliados em 10%.',
  Zephy:'Quatro raios; dano por raio com bônus de 5%.',
  Venex:'40 HP de veneno por 2 turnos em Perfect/Excellent com dano. Sem acúmulo.',
  Lithorn:'Raio de impacto ampliado em 15% e cratera maior.',
  Cryon:'Empurra até 22 px e reduz o limite de movimento para 6 passos.'
 };
 const names=['Vida (HP)','Ataque','Defesa','Movimento'];
 let root,tab='montarias',hero=heroes[0],serial=0,opener=null,blocked=[],confirmed=new Map(), pending=false, xpOwner=null;
 const q=id=>root.querySelector('#'+id);
 const current=()=>LB.cryon?'Cryon':lbMount();
 const opened=()=>!!root?.classList.contains('show');
 const ownsXp=()=>!!xpOwner&&xpOwner===ACC.user?.id&&ACC.server;
 const mpOf=h=>(ownsXp()?confirmed.get(h):undefined)??clampMp(lbHeroStats(h).mp);
 const stats=x=>{const v=FBRegras.BAL.stats(x);return [v.max_hp,v.atk,v.def,v.mov]};
 const num=n=>n.toLocaleString('pt-BR');
 function build(){
  root=document.createElement('div');root.id='lbMount';root.className='lbOv';
  root.innerHTML=`<section class="mpFrame" role="dialog" aria-modal="true" aria-label="Montarias e Maestria">
   <header class="mpHeader"><img src="imagens/ui/lobby/logo.png" alt="Rise of Riders"><div class="mpTabs" role="tablist" aria-label="Montarias e Maestria">
    <button id="mpTabMount" type="button" role="tab" aria-controls="mpContent" data-tab="montarias">Montarias</button>
    <button id="mpTabMaster" type="button" role="tab" aria-controls="mpContent" data-tab="maestria">Maestria</button>
   </div><button class="mpClose" type="button" aria-label="Fechar">✕</button></header>
   <div id="mpContent" class="mpContent" role="tabpanel">
    <div id="mpList" class="mpList" aria-label="Escolher montaria para visualizar"></div>
    <div class="mpCenter"><div class="mpStage"><img id="mpHero" alt=""><button class="mpArrow prev" type="button" aria-label="Montaria anterior" data-step="-1">‹</button><button class="mpArrow next" type="button" aria-label="Próxima montaria" data-step="1">›</button></div>
    <div id="mpActions" class="mpActions"><button id="mpEquip" type="button"></button><button id="mpNone" type="button">Ficar sem montaria</button><small id="mpEquipHint"></small></div>
    <div id="mpProgressBox" class="mpProgressBox" hidden><b id="mpLevel"></b><div class="mpProgressTrack"><progress id="mpProgress" aria-label="Progresso de maestria"></progress><span id="mpXp"></span></div><small id="mpSource" aria-live="polite"></small></div></div>
    <div class="mpDetail"><h2 id="mpTitle"></h2><div id="mpElement" class="mpElement"></div><h3 id="mpAttrTitle"></h3><table class="mpStats"><thead id="mpHead"></thead><tbody id="mpRows"></tbody></table>
    <section id="mpSkill" class="mpSkill"><h3>Habilidade especial</h3><div><img id="mpSkillIcon" alt=""><p id="mpSkillText"></p></div><div id="mpAffinity" class="mpAffinity"></div></section>
    <section id="mpGrowth" class="mpGrowth" hidden><h3>Progresso de Maestria</h3><p id="mpNext"></p></section></div>
   </div></section>`;
  $lb('lbStage').appendChild(root);
  q('mpList').innerHTML=heroes.map(h=>`<button type="button" class="mpCard" data-hero="${h}"><img class="mpPortrait" src="${stageOf(h,null,'solo')}" alt=""><span class="mpCardText"><strong>${fbElIcon(h)}${heroDisp(h)}</strong><small></small></span></button>`).join('');
  root.addEventListener('click',e=>{
   if(e.target===root||e.target.closest('.mpClose'))return lbClose('lbMount');
   const t=e.target.closest('.mpTabs button[data-tab]');if(t)return setTab(t.dataset.tab);
   const c=e.target.closest('[data-hero]');if(c)return select(c.dataset.hero);
   const a=e.target.closest('[data-step]');if(a)return select(heroes[(heroes.indexOf(hero)+Number(a.dataset.step)+heroes.length)%heroes.length]);
  });
  q('mpEquip').addEventListener('click',()=>mtEquip(hero));
  q('mpNone').addEventListener('click',()=>mtEquip(''));
  root.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();lbClose('lbMount');return;}
   if(e.target.matches('[role="tab"]')&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();setTab(tab==='montarias'?'maestria':'montarias');q(tab==='montarias'?'mpTabMount':'mpTabMaster').focus();}
   if(e.key==='Tab'){
    const items=[...root.querySelectorAll('button:not([disabled])')].filter(el=>el.getClientRects().length&&el.tabIndex>=0);
    const first=items[0],last=items.at(-1);
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
   }
  });
 }
 function render(){
  const master=tab==='maestria',equipped=current(),xp=mpOf(hero),rank=mastRank(xp),base=stats(0),total=stats(xp);
  root.dataset.tab=tab;
  for(const t of root.querySelectorAll('[data-tab]')){const active=t.dataset.tab===tab;t.setAttribute('aria-selected',String(active));t.tabIndex=active?0:-1;}
  q('mpContent').setAttribute('aria-labelledby',master?'mpTabMaster':'mpTabMount');
  for(const c of q('mpList').querySelectorAll('[data-hero]')){
   const h=c.dataset.hero,active=h===hero;c.classList.toggle('selected',active);c.setAttribute('aria-pressed',String(active));
   c.querySelector('small').textContent=master?'Nível '+(mastRank(mpOf(h)).i+1):(equipped===h?'✓ '+(h==='Cryon'?'Selecionada':'Equipada'):FBRegras.BAL.elements[h]);
  }
  q('mpTitle').textContent=heroDisp(hero);
  q('mpElement').innerHTML=fbElIcon(hero)+'<span>Elemento: <b>'+FBRegras.BAL.elements[hero]+'</b></span>';
  q('mpAttrTitle').textContent=master?'Evolução de atributos':'Atributos base';
  q('mpHead').innerHTML=master?'<tr><th scope="col">Atributo</th><th scope="col">Base</th><th scope="col">Bônus</th><th scope="col">Total</th></tr>':'';
  q('mpRows').innerHTML=names.map((n,i)=>!master&&i===0?'':'<tr><th scope="row">'+n+'</th><td>'+base[i]+'</td>'+(master?'<td class="mpGain">+'+(total[i]-base[i])+'</td><td><b>'+total[i]+'</b></td>':'')+'</tr>').join('');
  q('mpActions').hidden=master;q('mpProgressBox').hidden=!master;q('mpSkill').hidden=master;q('mpGrowth').hidden=!master;
  if(!master){
   const disabled=hero==='Cryon'&&(FB_ZEPHY_VIS.disabled||AUTH.on);
   q('mpEquip').disabled=disabled||hero===equipped;
   q('mpEquip').textContent=disabled?'Indisponível nesta sessão':hero===equipped?(hero==='Cryon'?'Montaria selecionada':'Montaria equipada'):'Selecionar montaria';
   q('mpNone').disabled=!equipped;
   q('mpEquipHint').textContent=hero==='Cryon'?'Seleção temporária para treino e multiplayer V2.':'Sem montaria equipada, o jogo sorteia uma.';
   q('mpSkillIcon').src='imagens/vfx/'+hero.toLowerCase()+'/ic_special.png';q('mpSkillText').textContent=descriptions[hero];
   const w=FBRegras.BAL.wins[hero],l=heroes.find(h=>FBRegras.BAL.wins[h]===hero);
   q('mpAffinity').innerHTML='<span>Vantagem <b class="fbElPlus">+10% '+FBRegras.BAL.elements[w]+'</b></span><span>Desvantagem <b class="fbElMinus">−10% '+FBRegras.BAL.elements[l]+'</b></span><small>Demais elementos: neutro.</small>';
  }else{
   q('mpLevel').textContent='Nível '+(rank.i+1)+' · '+rank.name;
   q('mpProgress').max=rank.max?1:rank.need;q('mpProgress').value=rank.max?1:rank.into;
   q('mpXp').textContent=rank.max?'Maestria máxima':num(rank.into)+' / '+num(rank.need)+' XP';
   q('mpSource').textContent=ownsXp()&&confirmed.has(hero)?'XP confirmado pelo Supabase · '+num(xp)+' XP total':ownsXp()&&pending?'Consultando XP oficial…':'XP do perfil carregado (não confirmado) · '+num(xp)+' XP total';
   if(rank.max)q('mpNext').textContent='Todos os bônus conquistados.';
   else {const nextXp=xp+rank.need-rank.into,next=stats(nextXp),gain=next.map((v,i)=>v-total[i]);q('mpNext').textContent='Próximo nível: '+gain.map((g,i)=>g?'+'+g+' '+names[i]:'').filter(Boolean).join(' · ');}
  }
 }
 function preview(){
  const im=q('mpHero'),pilot=myPilot();im.parentElement.dataset.mount=hero;fbUiRemove(im);im.src=stageOf(hero,null,pilot);im.alt=heroDisp(hero)+' com piloto';fbUiBind(im,hero,pilot,true,'montarias');
 }
 function fetchXp(){
  if(tab!=='maestria'||!ACC.server||!ACC.user?.id||!ACC.sb)return;
  const user=ACC.user.id;
  if(xpOwner!==user){serial++;confirmed.clear();pending=false;xpOwner=user;}
  if(pending||confirmed.size)return;
  const ticket=serial;pending=true;render();
  (async()=>{
   try{
    const {data,error}=await ACC.sb.rpc('fb_profile_json');
    if(error||!data?.heroes||typeof data.heroes!=='object'||Array.isArray(data.heroes))throw error||new Error('Perfil inválido');
    if(ticket===serial&&opened()&&ownsXp()){
     for(const h of heroes)confirmed.set(h,clampMp(data.heroes[h]?.mp));
    }
   }catch(_){/* manter o XP do perfil, explicitamente não confirmado */}
   finally{if(ticket===serial&&opened()){pending=false;render();}}
  })();
 }
 function setTab(t){if(!['montarias','maestria'].includes(t))return;tab=t;render();fetchXp();}
 function select(h){if(!heroes.includes(h))return;const changed=h!==hero;hero=h;render();if(changed)preview();fetchXp();}
 function open(t='montarias'){
  if(!root)build();if(opened()){setTab(t);return;}
  serial++;confirmed.clear();pending=false;xpOwner=null;tab=t;hero=current()||heroes[0];opener=document.activeElement;
  blocked=[...root.parentElement.children].filter(el=>el!==root&&!el.inert);blocked.forEach(el=>el.inert=true);
  render();lbOpen('lbMount');preview();fetchXp();q(tab==='montarias'?'mpTabMount':'mpTabMaster').focus();
 }
 function closed(){
  if(!root)return;
  serial++;pending=false;confirmed.clear();xpOwner=null;fbUiRemove(q('mpHero'));blocked.forEach(el=>el.inert=false);blocked=[];
  if(opener?.isConnected)opener.focus();opener=null;
 }
 return {open,closed};
})();
