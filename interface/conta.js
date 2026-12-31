/* Perfil e Configurações — apresentação do estado oficial, sem regras próprias. */
const AccountPanel=(()=>{
 const q=id=>document.getElementById(id);
 let active='',opener=null,blocked=[],profileContext=null,watch=null;
 const is=id=>active===id&&q(id)?.classList.contains('show');
 const session=()=>({user:ACC.user?.id,server:ACC.server,p3:ACC.p3,sb:ACC.sb});
 const same=s=>!!s&&s.user===ACC.user?.id&&s.server===ACC.server&&s.p3===ACC.p3&&s.sb===ACC.sb;
 function syncSound(){
  if(!is('lbCfg'))return;
  for(const [key,id] of [['music','cfgMusic'],['fx','cfgFx']]){
   const n=Math.round(Math.max(0,Math.min(1,Number(SNDCFG[key+'Vol'])||0))*100);
   q(id+'On').checked=!!SNDCFG[key];q(id+'Vol').value=String(n);q(id+'Pct').textContent=n+'%';
   q(id+'On').nextElementSibling.textContent=key==='music'?(SNDCFG[key]?'Ligada':'Desligada'):(SNDCFG[key]?'Ligados':'Desligados');
   q(id+'Vol').style.setProperty('--sound-pct',n+'%');
  }
  q('cfgMuteAll').textContent=(SNDCFG.music||SNDCFG.fx)?'Silenciar tudo':'Ligar tudo';
 }
 // A aba selecionada indica apenas a apresentação; o estado continua no motor.
 const settingsTabs=['cfgTabAudio','cfgTabAccount'];
 function selectSettings(id,focus=false){
  if(!settingsTabs.includes(id))return;
  const audio=id==='cfgTabAudio';
  q('cfgAudioPanel').hidden=!audio;q('cfgAccountPanel').hidden=audio;
  for(const key of settingsTabs){const tab=q(key),selected=key===id;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;}
  if(audio)syncSound();else lbCfgName();
  if(focus)q(id).focus();
 }
 function refreshProfile(){
  if(!is('lbStatsOv'))return;
  // Não mostrar dados carregados de uma identidade anterior.
  if(profileContext&&!same(profileContext)){lbClose('lbStatsOv');return;}
  const p=myPilot(),h=LB.cryon?'Cryon':lbMount();
  q('profileName').textContent=PROG.name||'Jogador';
  q('profilePilot').src='imagens/piloto_'+p+'_corpo.png';
  q('profileAvatarImg').src='imagens/avatar_piloto_'+p+'.png';
  avFrameSet(q('profileAvatar'),PROG.frame);
  q('profileSource').hidden=!!ACC.server;
  q('profileSource').textContent=ACC.server?'':'Dados locais';
  q('profileXpFill').style.width=q('lbXpFill').style.width;
  q('profileXpFill').parentElement.title=q('lbXpTxt').textContent;
  q('profileMountLabel').textContent=LB.cryon?'Seleção temporária':'Montaria selecionada';
  q('profileMountName').textContent=h||'Nenhuma';
  const img=q('profileMountImg'),element=q('profileMountElement');img.hidden=element.hidden=!h;
  if(h){img.src=stageOf(h,null,'solo');element.src='imagens/elementos/'+h.toLowerCase()+'.png';}
  else{img.removeAttribute('src');element.removeAttribute('src');}
 }
 function opened(id){
  if(active===id)return;
  if(active)lbClose(active);
  active=id;const root=q(id),focus=document.activeElement;opener=focus&&focus.tabIndex>=0?focus:q(id==='lbStatsOv'?'lbPlayer':'lbCfgBtn');
  blocked=[...root.parentElement.children].filter(el=>el!==root&&!el.inert);
  blocked.forEach(el=>el.inert=true);
  if(id==='lbStatsOv'){
   profileContext=session();lbRender();
   clearInterval(watch);watch=setInterval(()=>{if(is(id)&&!same(profileContext))lbClose(id);},300);
  }else selectSettings('cfgTabAudio');
  root.querySelector('.accountClose').focus();
 }
 function closed(id){
  if(active!==id)return;
  active='';clearInterval(watch);watch=null;profileContext=null;
  blocked.forEach(el=>el.inert=false);blocked=[];
  const fallback=q(id==='lbStatsOv'?'lbPlayer':'lbCfgBtn');
  (opener?.getClientRects().length?opener:fallback)?.focus();opener=null;
 }
 function init(){
  const bind=(id,fn)=>q(id).addEventListener('click',fn);
  const go=(id,from,action)=>bind(id,()=>{lbClose(from);action();});
  for(const id of settingsTabs){
   bind(id,()=>selectSettings(id,true));
   q(id).addEventListener('keydown',e=>{
    const i=settingsTabs.indexOf(id);
    const next={ArrowDown:settingsTabs[(i+1)%settingsTabs.length],ArrowUp:settingsTabs[(i+settingsTabs.length-1)%settingsTabs.length],Home:settingsTabs[0],End:settingsTabs.at(-1)}[e.key];
    if(next){e.preventDefault();selectSettings(next,true);}
   });
  }
  go('profileMountOpen','lbStatsOv',()=>mtOpen());
  go('lbAccBtn','lbCfg',()=>accOpen());
  go('lbFramesBtn','lbCfg',()=>lbFramesOpen('cosmetics'));
  go('lbSupBtn','lbCfg',()=>supOpen());
  q('cfgMusicOn').addEventListener('change',e=>sndSetEnabled('music',e.target.checked));
  q('cfgFxOn').addEventListener('change',e=>{sndSetEnabled('fx',e.target.checked);if(SNDCFG.fx)sndPlay('k_tiro',{});});
  q('cfgMusicVol').addEventListener('input',e=>sndSetVolume('music',+e.target.value/100));
  q('cfgFxVol').addEventListener('input',e=>sndSetVolume('fx',+e.target.value/100));
  q('cfgFxVol').addEventListener('change',()=>{if(SNDCFG.fx)sndPlay('k_tiro',{});});
  bind('cfgMuteAll',sndToggleAll);bind('cfgReset',sndReset);
  document.addEventListener('keydown',e=>{
   if(!active||!is(active))return;
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();lbClose(active);return;}
   if(e.key!=='Tab')return;
   const nodes=[...q(active).querySelectorAll('button,input,[tabindex]')].filter(el=>!el.disabled&&el.tabIndex>=0&&el.getClientRects().length);
   if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1)?.focus();}
   else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0]?.focus();}
  });
 }
 return {init,opened,closed,refreshProfile,syncSound};
})();
