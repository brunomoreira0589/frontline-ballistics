/* Batalhar e Missões — apresentação e encaminhamento aos fluxos oficiais. */
const LobbyPanels=(()=>{
 const q=id=>document.getElementById(id),ids=['lbBattleMenu','lbMissions'];
 let active='',opener=null,blocked=[];
 const rail=()=>q('battleRail');
 function step(){const r=rail();return r.children[1].offsetLeft-r.children[0].offsetLeft;}
 function update(){
  const r=rail();if(!r.clientWidth)return;
  const max=Math.max(0,r.scrollWidth-r.clientWidth),first=Math.max(1,Math.min(3,Math.round(r.scrollLeft/(step()||1))+1));
  q('battlePrev').disabled=r.scrollLeft<=2;q('battleNext').disabled=r.scrollLeft>=max-2;
  q('battleCount').textContent=first+'–'+Math.min(5,first+2)+' / 5';
 }
 function scroll(dir){rail().scrollBy({left:dir*step(),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
 function opened(id){
  if(!ids.includes(id)||active===id)return;
  if(active)lbClose(active);
  const root=q(id);active=id;opener=document.activeElement;
  blocked=[...root.parentElement.children].filter(el=>el!==root&&!el.inert);
  blocked.forEach(el=>el.inert=true);
  if(id==='lbBattleMenu'){rail().scrollLeft=0;update();}
  root.querySelector('.accountClose').focus({preventScroll:true});
 }
 function closed(id){
  if(active!==id)return;
  active='';blocked.forEach(el=>el.inert=false);blocked=[];
  const fallback=q(id==='lbBattleMenu'?'lbPlay':'lbMissionsBtn');
  (opener?.getClientRects().length?opener:fallback)?.focus({preventScroll:true});opener=null;
 }
 function launch(route){
  if(active!=='lbBattleMenu'||!['train','casual','friend','ranked'].includes(route))return;
  lbClose('lbBattleMenu');
  LB.mode=route==='train'?'ai':route==='ranked'?'ranked':'online';
  if(route==='casual'||route==='friend'){chOpen();chStart(route==='friend'?'friend':'auto');}
  else lbPlay();
 }
 function init(){
  q('lbPlay').addEventListener('click',()=>lbOpen('lbBattleMenu'));
  q('lbMissionsBtn').addEventListener('click',()=>lbOpen('lbMissions'));
  q('battlePrev').addEventListener('click',()=>scroll(-1));
  q('battleNext').addEventListener('click',()=>scroll(1));
  rail().addEventListener('scroll',update,{passive:true});
  rail().addEventListener('keydown',e=>{if(e.target===rail()&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();scroll(e.key==='ArrowLeft'?-1:1);}});
  q('lbBattleMenu').querySelectorAll('[data-battle-route]').forEach(b=>b.addEventListener('click',()=>{if(!b.disabled)launch(b.dataset.battleRoute);}));
  for(const id of ids){
   const root=q(id);
   root.addEventListener('click',e=>{if(e.target===root)lbClose(id);});
   root.addEventListener('keydown',e=>{
    if(active!==id)return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();lbClose(id);return;}
    if(e.key!=='Tab')return;
    const nodes=[...root.querySelectorAll('button,[tabindex]')].filter(el=>!el.disabled&&el.tabIndex>=0&&el.getClientRects().length);
    if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1)?.focus();}
    else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0]?.focus();}
   });
  }
 }
 return {init,opened,closed};
})();
