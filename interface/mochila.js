/* Inventário: somente itens existentes no perfil; nenhuma concessão ou ativação econômica nova. */
const BagPanel=(()=>{
 const tabs=['all','consumables','cosmetics','materials'];
 let root,category='all',selected=null,serial=0,opener=null,blocked=[],refreshing=false,busy=false,source='',context=null;
 const q=id=>root.querySelector('#'+id);
 const session=()=>({server:ACC.server,user:ACC.user?.id,sb:ACC.sb});
 const same=c=>c&&c.server===ACC.server&&c.user===ACC.user?.id&&c.sb===ACC.sb;
 const opened=()=>root?.classList.contains('show');
 const say=t=>q('lbFrMsg').textContent=t;
 function items(){
  if(!same(context))return [];
  const list=[],seen=new Set();
  for(const x of rkFrameList()){
   if(seen.has(x.id))continue;
   seen.add(x.id);const f=frameOf(x.id);
   list.push({key:'frame:'+x.id,category:'cosmetics',id:x.id,name:'Moldura '+f.nm,desc:x.temp?'Moldura de temporada. Expira em '+rkDays(x.left)+'.':'Moldura permanente do perfil.',qty:1,frame:true});
  }
  // Opção de equipamento, não conta como item possuído.
  list.push({key:'frame:',category:'cosmetics',id:'',name:'Sem moldura',desc:'Exibe o avatar padrão, sem moldura.',frame:true});
  if((PROG.tickets|0)>0)list.push({key:'ticket',category:'consumables',name:'Ticket de Codinome',desc:'Permite trocar o nome do piloto. O ticket só é consumido após a confirmação oficial.',qty:PROG.tickets|0});
  const sh=PROG.sh||{};
  if((sh.stock|0)>0||(sh.armed|0)>0)list.push({key:'shield',category:'consumables',name:'Escudo de ELO',desc:(sh.armed|0)>0?'Escudo ativo · protege '+sh.armed+' derrotas restantes.':'Protege pontos em derrotas ranqueadas. A ativação é feita na tela Ranqueado.',qty:Math.max(0,sh.stock|0)});
  return list;
 }
 function art(x,large=false){
  if(x.frame)return large?rkFrameHtml(x.id,53):x.id?'<img src="imagens/moldura_'+x.id+'.png" alt="">':'<img class="bagAvatar" src="imagens/avatar_piloto_'+myPilot()+'.png" alt="">';
  return ShopPanel.icon(x.key,'bagShield'+(large?'Preview':'Slot'));
 }
 function render(){
  if(!opened())return;
  const valid=same(context),all=items(),list=all.filter(x=>category==='all'||x.category===category);
  if(!list.some(x=>x.key===selected))selected=list[0]?.key??null;
  for(const tab of root.querySelectorAll('.bagTabs button')){
   const on=tab.dataset.category===category;tab.setAttribute('aria-selected',String(on));tab.tabIndex=on?0:-1;
   if(on)q('bagItems').setAttribute('aria-labelledby',tab.id);
  }
  const grid=q('lbFrGrid'),focused=grid.contains(document.activeElement)?document.activeElement.dataset.item:null;grid.replaceChildren();
  for(const x of list){
   const b=document.createElement('button');b.type='button';b.className='bagSlot';b.dataset.item=x.key;b.title=x.name;b.setAttribute('aria-label',x.name);b.setAttribute('aria-pressed',String(x.key===selected));
   b.innerHTML=art(x)+(x.frame&&PROG.frame===x.id?'<span class="bagEquipped" aria-label="Em uso">✓</span>':'')+(x.qty!==undefined?'<span class="bagQty">'+x.qty+'</span>':'');
   grid.append(b);
  }
  for(let i=list.length;i<28;i++){const slot=document.createElement('span');slot.className='bagSlot empty';slot.setAttribute('aria-hidden','true');grid.append(slot);}
  if(focused!==null)[...grid.querySelectorAll('button')].find(b=>b.dataset.item===focused)?.focus();
  const x=list.find(x=>x.key===selected);
  q('bagEmpty').hidden=!!x;q('bagEmpty').textContent=valid?'Nenhum item nesta categoria.':'Sessão alterada. Reabra a mochila.';
  q('bagCount').textContent=all.filter(i=>i.qty!==undefined).length+' tipos de itens'+(refreshing?' · Atualizando perfil…':source?' · '+source:'');
  q('bagPreview').innerHTML=x?art(x,true):'';
  q('bagName').textContent=x?.name||'Sem itens';
  q('bagDescription').textContent=x?.desc||'Os itens obtidos aparecerão aqui.';
  q('bagQuantity').textContent=x?.qty!==undefined?'Quantidade: '+x.qty:'';
  const action=q('bagAction');action.hidden=!x;action.disabled=!x||!valid||busy||refreshing;
  if(x?.frame){const eq=(PROG.frame||'')===x.id;action.textContent=eq?'Em uso':x.id?'Equipar':'Retirar moldura';action.disabled||=eq;}
  else if(x?.key==='ticket'){action.textContent='Utilizar';action.disabled||=!(ACC.server&&ACC.p3&&ACC.user&&ACC.sb);}
  else if(x?.key==='shield'){action.textContent='Ativar no Ranqueado';action.disabled||=!(ACC.server&&ACC.p3&&ACC.sh&&PROG.sh?.on!==false&&(PROG.sh?.stock|0)>0&&!(PROG.sh?.armed|0));}
 }
 async function refresh(){
  const token=serial,c=context;if(busy)return;if(!c.server||!c.user||!c.sb){source='Perfil local';render();return;}
  refreshing=true;source='';render();
  const active=()=>token===serial&&opened()&&same(c);
  const results=await Promise.allSettled([accRpc('fb_ranked_me'),...(ACC.p3?[accRpc('fb_shield_me')]:[])]);
  if(!active()){if(token===serial&&opened()){refreshing=false;render();}return;}
  const rank=results[0],shield=results[1];
  if(rank.status==='fulfilled'&&rank.value?.season&&rank.value?.modes){RK.data=rank.value;ACC.rk=true;rkApplyMe(rank.value);}
  if(shield?.status==='fulfilled'&&shield.value){ACC.sh=true;shieldApply(shield.value);}
  refreshing=false;source=rank.status==='fulfilled'&&rank.value?.season&&(!shield||shield.status==='fulfilled')?'Perfil atualizado':'Dados carregados · não confirmados';
  render();
 }
 function choose(t){if(!tabs.includes(t))return;category=t;selected=null;say('');render();}
 async function use(){
  if(busy||refreshing||!same(context)||q('bagAction').disabled)return;
  const x=items().find(i=>i.key===selected);if(!x)return;
  if(x.key==='ticket'){lbClose('lbFrames');renameOpen();return;}
  if(x.key==='shield'){lbClose('lbFrames');LobbyPanels.openRanked();return;}
  if(!x.frame)return;
  const token=serial,c=context;busy=true;render();say('Atualizando…');
  let ok=false;try{ok=await rkEquipFrame(x.id,t=>{if(opened()&&same(c)&&token===serial)say(t);});}
  finally{busy=false;if(opened()){render();if(token!==serial||(!ok&&same(c)))refresh();}}
 }
 function init(){
  root=$lb('lbFrames');
  root.addEventListener('click',e=>{
   const t=e.target.closest('.bagTabs button');if(t){choose(t.dataset.category);return;}
   const b=e.target.closest('.bagSlot[data-item]');if(b){selected=b.dataset.item;say('');render();q('lbFrGrid').querySelectorAll('button')[items().filter(i=>category==='all'||i.category===category).findIndex(i=>i.key===selected)]?.focus();}
  });
  q('bagAction').addEventListener('click',use);
  document.addEventListener('keydown',e=>{
   if(!opened())return;
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();lbClose('lbFrames');return;}
   if(e.target.matches('.bagTabs button')&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();choose(tabs[(tabs.indexOf(category)+(e.key==='ArrowRight'?1:3))%4]);root.querySelector('.bagTabs [aria-selected="true"]').focus();}
   if(e.key==='Tab'){const nodes=[...root.querySelectorAll('button:not([disabled]):not([hidden])')].filter(b=>b.tabIndex>=0&&b.getClientRects().length);if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1)?.focus();}else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0]?.focus();}}
  });
 }
 function open(t='all'){
  if(!root)init();if(opened()){choose(t);return;}
  serial++;context=session();refreshing=false;source='';category=tabs.includes(t)?t:'all';selected=null;opener=document.activeElement;
  blocked=[...root.parentElement.children].filter(el=>el!==root&&!el.inert);blocked.forEach(el=>el.inert=true);
  say('');lbOpen('lbFrames');render();root.querySelector('.bagTabs [aria-selected="true"]').focus();refresh();
 }
 function closed(){if(!root)return;serial++;refreshing=false;blocked.forEach(el=>el.inert=false);blocked=[];if(opener?.getClientRects().length)opener.focus();else $lb('lbMochilaBtn').focus();opener=null;}
 return {open,closed};
})();
