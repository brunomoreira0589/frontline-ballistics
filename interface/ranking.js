/* UI05 — usa exclusivamente o contrato oficial fb_ranked_me/fb_ranked_top.
   Estado de visualização isolado do seletor Ranqueado; nenhum cálculo de posição local. */
const RankingPanel=(()=>{
 const q=id=>document.getElementById(id);
 let root,view='general',data=null,top=null,phase='idle',message='',serial=0,context=null,opener=null,sessionWatch=null;
 const session=()=>({server:ACC.server,p3:ACC.p3,user:ACC.user?.id,sb:ACC.sb});
 const same=c=>c&&c.server===ACC.server&&c.p3===ACC.p3&&c.user===ACC.user?.id&&c.sb===ACC.sb;
 const opened=()=>root&&!root.classList.contains('hidden');
 const valid=()=>same(context)&&!!context.server&&!!context.p3&&!!context.user&&!!context.sb;
 const current=n=>opened()&&n===serial&&valid();
 const number=n=>Number.isFinite(n)?lbFmt(n):'—';
 const league=n=>lgInfo(n,data?.division_pts||120);
 const badge=(n,size)=>lgBadge(league(n),size);
 const me=()=>data?.modes?.['1v1'];
 const date=v=>{const d=new Date(v);return v&&!isNaN(d.getTime())?d.toLocaleDateString('pt-BR'):''};
 const empty=(title,detail='')=>'<div class="rankEmpty"><b>'+rkEsc(title)+'</b><span>'+rkEsc(detail)+'</span></div>';
 const status=()=>phase==='loading'?'Carregando ranking…':phase==='error'?message:phase==='offline'?'Ranking indisponível. Entre na conta e conecte-se ao servidor.':'';
 function row(r){
  const l=league(r.pts),f=frameOf(r.frame);
  return '<div class="rankRow'+(r.me?' me':'')+(r.qualified?'':' nq')+'" data-place="'+Number(r.place)+'"><strong class="rankPlace">'+number(r.place)+'</strong><span class="rankPlayer" title="'+rkEsc(r.name)+'">'+rkEsc(r.name)+(f?'<i class="rankFrameDot" title="'+rkEsc(f.nm)+'" style="--fc:'+f.c+'"></i>':'')+'</span><span class="rankLeague">'+badge(r.pts,22)+'<span>'+rkEsc(l.name)+'</span></span><strong class="rankPoints">'+number(r.pts)+'</strong><small>'+number(r.wins)+'/'+number(r.losses)+'</small></div>';
 }
 function podium(rows){
  // Não inventar avatar, vencedor ou posição ausente; a RPC não fornece piloto de terceiros.
  const leaders=[2,1,3].map(place=>rows.find(r=>r.place===place));
  if(!leaders.some(Boolean))return empty('Pódio indisponível',phase==='ready'?'Ainda não há classificados.':status());
  return leaders.map((r,i)=>{
   const place=[2,1,3][i];
   if(!r)return '<div class="rankStand p'+place+' unoccupied"><span class="rankMedal">'+place+'</span><small>Sem classificado</small></div>';
   return '<div class="rankStand p'+place+(r.qualified?'':' nq')+'" data-podium="'+place+'"><div class="rankStandArt">'+badge(r.pts,place===1?76:59)+'</div><span class="rankMedal">'+place+'</span><strong title="'+rkEsc(r.name)+'">'+rkEsc(r.name)+'</strong><b>'+number(r.pts)+' pts</b><small>'+rkEsc(league(r.pts).name)+(r.qualified?'':' · não elegível')+'</small></div>';
  }).join('');
 }
 function render(){
  if(!opened())return;
  if(!same(context)){data=top=null;phase='error';message='Sessão alterada. Atualize para consultar sua conta.'}
  const m=me(),s=data?.season,rows=phase==='ready'&&Array.isArray(top?.rows)?top.rows:[];
  q('rhSeason').textContent=s?.name||'Temporada';
  q('rankDates').textContent=s?[date(s.starts_at),date(s.ends_at)].filter(Boolean).join(' a '):'';
  q('rankCountdown').textContent=s&&Number.isFinite(s.seconds_left)?rkLeftTxt(s.seconds_left):'';
  const l=m?league(m.pts):null;
  q('rankProgress').textContent=l?(l.max?'Você · liga máxima':'Você · '+(l.need-l.into)+' pts para '+l.next)+(m.protect>0?' · protegido':''):'';
  q('rhViewLg').textContent=m?'Minha liga · '+league(m.pts).base:'Minha liga';
  for(const b of root.querySelectorAll('button[data-view]')){
   b.setAttribute('aria-selected',String(b.dataset.view===view));b.tabIndex=b.dataset.view===view?0:-1;
  }
  q('rankRefresh').disabled=phase==='loading';
  q('rhPane').setAttribute('aria-busy',String(phase==='loading'));
  q('rhPane').setAttribute('aria-labelledby',view==='general'?'rankGeneral':'rhViewLg');
  q('rankScope').textContent=phase==='ready'?(view==='general'?'Todas as ligas':'Liga '+(top.league||league(m.pts).base))+' · Top 100 · 1 contra 1 · '+number(top.total)+' jogadores':'1 contra 1';
  q('rankPodium').innerHTML=podium(rows);
  q('rhPane').innerHTML=phase!=='ready'?empty(phase==='loading'?'Carregando…':'Ranking indisponível',status()):rows.length?rows.map(row).join(''):empty('Nenhum jogador classificado',view==='general'?'Os jogadores elegíveis aparecerão aqui.':'Ainda não há jogadores nesta liga.');
  if(m){
   const pos=phase==='ready'?top.my_place:(view==='general'?m.position:m.league_position);
   q('rankSelf').innerHTML='<strong class="rankPlace">'+(pos?'#'+number(pos):'—')+'</strong><span class="rankSelfPlayer"><span class="rankAvatar" id="rankAvatar"><img src="imagens/avatar_piloto_'+myPilot()+'.png" alt=""></span><span><small>VOCÊ</small><b title="'+rkEsc(PROG.name||'Jogador')+'">'+rkEsc(PROG.name||'Jogador')+'</b></span></span><span class="rankLeague">'+badge(m.pts,29)+'<span>'+rkEsc(league(m.pts).name)+'</span></span><strong class="rankPoints">'+number(m.pts)+'</strong><small>'+number(m.wins)+'/'+number(m.losses)+'</small>';
   avFrameSet(q('rankAvatar'),PROG.frame);
   const min=m.min_matches,remaining=Number.isFinite(min)&&Number.isFinite(m.matches)?Math.max(0,min-m.matches):null;
   q('rankEligibility').textContent=m.qualified?'Elegível ao ranking geral e aos prêmios.':remaining!==null&&remaining>0?remaining+' partida(s) para entrar no ranking geral ('+m.matches+'/'+min+').':'Ainda não elegível ao ranking geral.';
   if(phase==='ready'&&view==='league'&&rows.some(r=>!r.qualified))q('rankEligibility').textContent+=' * Jogadores esmaecidos não são elegíveis aos prêmios.';
  }else{q('rankSelf').innerHTML='<span class="rankSelfUnavailable">Sua classificação aparecerá após a consulta.</span>';q('rankEligibility').textContent='';}
 }
 async function load(refresh=false){
  const n=++serial;
  if(refresh||!same(context)){context=session();data=null;}
  top=null;message='';phase=valid()?'loading':'offline';render();
  if(!valid())return;
  try{
   if(!data){
    const d=await accRpc('fb_ranked_me');
    if(!current(n))return;
    if(!d?.season?.id||!d.modes?.['1v1'])throw Error('invalid_profile');
    data=d;
    // Preserve the official profile refresh behavior of the previous ranking screen.
    RK.data=d;ACC.rk=true;rkApplyMe(d);
    render();
   }
   const t=await accRpc('fb_ranked_top',{p_mode:'1v1',p_view:view,p_limit:100});
   if(!current(n))return;
   if(t?.season_id!==data.season.id||t.mode!=='1v1'||t.view!==view||!Array.isArray(t.rows))throw Error('invalid_ranking');
   top=t;phase='ready';
  }catch(e){if(!current(n))return;top=null;phase='error';message='Não foi possível consultar o ranking. Toque em atualizar.';}
  if(opened()&&n===serial)render();
 }
 function open(){
  opener=document.activeElement;view='general';context=session();data=top=null;phase='idle';
  RK.from=false;modeScreen.classList.add('hidden');q('rankSel').classList.add('hidden');root.classList.remove('hidden');document.body.classList.add('rhOn');
  rkFit();q('rhBack').focus();load(true);
  clearInterval(sessionWatch);sessionWatch=setInterval(()=>{
   if(!opened()){clearInterval(sessionWatch);sessionWatch=null;return;}
   if(context&&!same(context)){++serial;context=null;render();}
  },300);
 }
 function close(){
  ++serial;clearInterval(sessionWatch);sessionWatch=null;root.classList.add('hidden');document.body.classList.remove('rhOn');modeScreen.classList.remove('hidden');
  data=top=null;context=null;opener?.focus();fbUiWake();
 }
 function change(next){if(next===view)return;view=next;load(false);}
 function init(){
  root=q('rankBoard');q('lbRankBtn').addEventListener('click',open);q('rhBack').addEventListener('click',close);
  q('rankRefresh').addEventListener('click',()=>load(true));
  q('rhSub').addEventListener('click',e=>{const b=e.target.closest('button[data-view]');if(b)change(b.dataset.view)});
  q('rhSub').addEventListener('keydown',e=>{if(!e.target.dataset.view||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();change(e.key==='Home'?'general':e.key==='End'?'league':view==='general'?'league':'general');q(view==='general'?'rankGeneral':'rhViewLg').focus()});
  document.addEventListener('keydown',e=>{if(opened()&&e.key==='Escape'){e.preventDefault();close()}});
 }
 return {init,render};
})();
