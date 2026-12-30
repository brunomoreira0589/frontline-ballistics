/* UI04 — catálogo e economia existentes; nenhuma compra efetuada pelo renderer. */
const ShopPanel=(()=>{
 const q=id=>document.getElementById(id);
 let root,tab='gold',cat='misc',selected=null,context=null,opener=null,watch=null;
 const session=()=>({user:ACC.user?.id,sb:ACC.sb,server:ACC.server,p3:ACC.p3});
 const same=()=>context&&context.user===ACC.user?.id&&context.sb===ACC.sb&&context.server===ACC.server&&context.p3===ACC.p3;
 const opened=()=>root?.classList.contains('show');
 const say=t=>q('lbShopMsg').textContent=t;
 const money=(cur,n)=>'<i aria-hidden="true" class="'+(cur==='coins'?'peCoin':'peGem')+'"></i>'+coinFmt(n);
 function icon(kind,id='shopShield'){
  if(kind==='ticket')return TICKET_ICON;
  if(kind==='shield')return SHIELD_ICON.replaceAll('shG',id);
  return '<i aria-hidden="true" class="'+(kind==='gold'?'peCoin':'peGem')+' shopResource"></i>';
 }
 function markup(){return '<div class="lbOv" id="lbShop" role="dialog" aria-modal="true" aria-labelledby="shopTitle"><div class="shopFrame">'+
  '<header class="shopHeader"><img src="imagens/ui/lobby/logo.png" alt=""><h2 id="shopTitle">Loja</h2><div id="lbShopCur" class="shopCurrencies" aria-label="Seção da loja">'+
  '<button type="button" data-cur="gold" aria-label="Loja de ouro"><i class="peCoin" aria-hidden="true"></i><span>Ouro<b id="lbShopCoins">0</b></span></button>'+
  '<button type="button" data-cur="gem" aria-label="Loja de cristais"><i class="peGem" aria-hidden="true"></i><span>Cristais<b id="lbShopGems">0</b></span></button></div>'+
  '<button type="button" class="lbClose shopClose" data-close="lbShop" aria-label="Fechar loja">✕</button></header>'+
  '<div class="shopBody"><section class="shopCatalog"><nav id="lbShopCats" class="shopTabs" aria-label="Categorias"></nav><div id="shopGridCaption"></div><div id="lbShopGrid" class="shopGrid" aria-label="Produtos"></div></section>'+
  '<section class="shopDetail" aria-label="Detalhes do produto"><div id="shopArt"></div><h3 id="shopName"></h3><p id="shopDescription"></p><div id="shopInfo"></div><div id="shopActions"></div></section></div>'+
  '<div id="lbShopMsg" role="status" aria-live="polite"></div></div></div>';}
 function catalog(){
  if(tab==='gem')return GEM_PACKS.map(p=>({key:'gem:'+p.g,kind:'gem',name:coinFmt(p.g)+' cristais',price:'R$ '+p.rs+',00',desc:'Pacote de cristais. A compra com dinheiro real ainda não está disponível.',info:'Pagamento indisponível',actions:[]}));
  if(cat!=='misc')return [];
  const sh=PROG.sh||{},price=ACC.tkPrice||TICKET_RENAME.price,pg=sh.pg||SHIELD.gems,pc=sh.pc||SHIELD.coins;
  const connected=!!(ACC.server&&ACC.p3&&ACC.sb&&shopUid());
  const action=(name,attr,val,cur,cost,available=connected)=>({name,attr,val,cur,cost,available});
  const items=[
   {key:'ticket',kind:'ticket',name:TICKET_RENAME.nm,price:money('gems',price),desc:'Permite trocar o nome do piloto. Cada troca usa um ticket.',info:'Você tem '+(PROG.tickets|0),actions:[action('Comprar','tk','buy','gems',price),...((PROG.tickets|0)>0?[{name:'Usar ticket',attr:'tk',val:'use',available:connected}]:[])]},
   {key:'shield',kind:'shield',name:'Escudo de ELO',price:money('coins',pc)+' / '+money('gems',pg),desc:'Protege pontos em '+(sh.losses||SHIELD.losses)+' derrotas ranqueadas. Ative no Ranqueado.',info:(sh.armed|0)>0?'Ativo · '+sh.armed+' proteções restantes':'Estoque: '+(sh.stock|0),actions:[action('Comprar','sh','coins','coins',pc,connected&&ACC.sh&&sh.on!==false),action('Comprar','sh','gems','gems',pg,connected&&ACC.sh&&sh.on!==false)]},
   ...goldPacks().map(p=>({key:'gold:'+p.code,kind:'gold',name:coinFmt(p.coins)+' ouro',price:money('gems',p.gems),desc:'Converta cristais em ouro para usar na loja.',info:'Receba '+coinFmt(p.coins)+' ouro',actions:[action('Comprar','gp',p.code,'gems',p.gems)]}))
  ];
  return items;
 }
 function render(){
  if(!opened())return;
  // Uma atualização de catálogo/saldo também invalida eventual confirmação anterior.
  if(CONF.key){CONF.key='';say('Selecione o preço novamente para confirmar a compra.');}
  const valid=same();
  q('lbShopCoins').textContent=valid?coinFmt(PROG.coins):'—';q('lbShopGems').textContent=valid?coinFmt(PROG.gems):'—';
  for(const b of root.querySelectorAll('[data-cur]'))b.setAttribute('aria-pressed',String(b.dataset.cur===tab));
  q('lbShopCats').innerHTML=tab==='gold'?SHOP_CATS.map(c=>'<button type="button" data-cat="'+c.id+'" aria-pressed="'+(c.id===cat)+'">'+c.nm+'</button>').join(''):'<span class="shopGemHeading">Pacotes de cristais</span>';
  let pending=[],storageError=false;
  if(valid)try{pending=shopPendingList()}catch(_){storageError=true;}
  const pendingItems=pending.map(p=>({key:'pending:'+p.id,kind:p.kind==='gold'?'gold':p.kind,name:shopIntentLabel(p),price:'Pendente',desc:'Retome o mesmo pedido. Se não foi concluído, poderá ser debitado uma única vez.',info:'Pedido salvo neste aparelho',actions:[{name:'Retomar compra',attr:'purchase-retry',val:p.id,available:!!(ACC.server&&ACC.p3&&ACC.sb&&shopUid())}]}));
  const list=!valid||storageError?[]:pending.length?pendingItems:catalog();
  q('shopGridCaption').textContent=pending.length?'Compras pendentes':tab==='gem'?'R$ 1 = '+GEM_PER_REAL+' cristais':'';
  if(!list.some(x=>x.key===selected))selected=list[0]?.key??null;
  const grid=q('lbShopGrid'),focus=document.activeElement?.dataset.product;
  grid.dataset.mode=pending.length?'pending':tab;
  grid.innerHTML=list.map((x,i)=>'<button type="button" class="shopProduct '+x.kind+'" data-product="'+lbEsc(x.key)+'" aria-pressed="'+(x.key===selected)+'"><span class="shopProductArt">'+icon(x.kind,'shopShield'+i)+'</span><strong>'+lbEsc(x.name)+'</strong><span class="shopPrice">'+x.price+'</span></button>').join('');
  if(focus)[...grid.querySelectorAll('button')].find(b=>b.dataset.product===focus)?.focus();
  const x=list.find(x=>x.key===selected);
  const empty=!valid?'Sessão alterada. Reabra a loja.':storageError?'Não foi possível ler os pedidos salvos neste aparelho.':SHOP_CAT_SOON[cat]||'Nenhum produto disponível.';
  if(!x)grid.innerHTML='<div class="shopEmpty">'+lbEsc(empty)+'</div>';
  q('shopArt').innerHTML=x?icon(x.kind,'shopShieldDetail'):'';
  q('shopName').textContent=x?.name||(!valid?'Sessão alterada':storageError?'Compra indisponível':'Em breve');
  q('shopDescription').textContent=x?.desc||empty;q('shopInfo').textContent=x?.info||'';
  q('shopActions').innerHTML=x?x.actions.map(a=>{
   const poor=a.cur&&(a.cur==='coins'?PROG.coins:PROG.gems)<a.cost;
   return '<button type="button" class="shopAction'+(poor?' poor':'')+'" data-'+a.attr+'="'+lbEsc(a.val)+'"'+(!a.available||SHOP_BUSY?' disabled':'')+'>'+a.name+(a.cur?' · '+money(a.cur,a.cost):'')+'</button>';
  }).join(''):'';
  if(x&&tab==='gem'&&!pending.length)q('shopActions').innerHTML='<button type="button" class="shopAction" disabled>'+lbEsc(x.price)+' · Em breve</button>';
  if(!valid)say('Sessão alterada. Reabra a loja.');
  else if(x?.kind==='shield'&&!pending.length&&(!ACC.sh||PROG.sh?.on===false)&&!SHOP_BUSY)say('Escudo de ELO indisponível no servidor.');
 }
 function change(nextTab,nextCat){
  CONF.key='';tab=nextTab;cat=nextCat;selected=null;
  say(tab==='gem'?'Compra de cristais com dinheiro real: em breve.':!ACC.server?'Compras indisponíveis sem conexão com a conta.':'');render();
  if(q('lbShopGrid').dataset.mode==='pending')say('Retome o pedido salvo antes de iniciar outra compra.');
 }
 function open(t,c){
  opener=document.activeElement;context=session();lbOpen('lbShop');change(t==='gem'?'gem':'gold',SHOP_CATS.some(x=>x.id===c)?c:'misc');
  root.querySelector('.shopClose').focus();
  clearInterval(watch);watch=setInterval(()=>{if(!opened()){clearInterval(watch);watch=null;}else if(!same()&&context){context=null;CONF.key='';render();}},250);
 }
 function closed(){CONF.key='';context=null;selected=null;clearInterval(watch);watch=null;opener?.focus();opener=null;}
 function init(){
  root=q('lbShop');
  root.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b||b.disabled||!opened())return;
   if(!same()){CONF.key='';render();return;}
   if(b.dataset.cur){change(b.dataset.cur,cat);return;}
   if(b.dataset.cat){change('gold',b.dataset.cat);return;}
   if(b.dataset.product){if(selected!==b.dataset.product){CONF.key='';selected=b.dataset.product;say('');render();}return;}
   if(SHOP_BUSY)return;
   if(b.dataset.purchaseRetry){shopResumeIntent(b.dataset.purchaseRetry);return;}
   if(b.dataset.tk){shopTicket(b.dataset.tk,b);return;}
   if(b.dataset.sh){shopShield(b.dataset.sh,b);return;}
   if(b.dataset.gp){shopGoldPack(b.dataset.gp,b);}
  });
  document.addEventListener('keydown',e=>{if(opened()&&e.key==='Escape'){e.preventDefault();lbClose('lbShop');}});
 }
 const TICKET_ICON="<svg viewBox=\"0 0 64 40\" width=\"64\" height=\"40\" aria-hidden=\"true\"><path d=\"M4 6h56v10a4 4 0 000 8v10H4V24a4 4 0 000-8z\" fill=\"#f4d27a\" stroke=\"#6b3f0a\" stroke-width=\"2.5\"/><path d=\"M42 8v24\" stroke=\"#6b3f0a\" stroke-width=\"2\" stroke-dasharray=\"3 3\"/><path d=\"M12 14h22M12 20h18M12 26h14\" stroke=\"#8a5b12\" stroke-width=\"2.5\" stroke-linecap=\"round\"/></svg>";
 const SHIELD_ICON="<svg viewBox=\"0 0 64 64\" width=\"52\" height=\"52\" aria-hidden=\"true\"><defs><linearGradient id=\"shG\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#bdf3ff\"/><stop offset=\"1\" stop-color=\"#2b70c9\"/></linearGradient></defs><path d=\"M32 4l24 9v18c0 15-10 25-24 30C18 56 8 46 8 31V13z\" fill=\"url(#shG)\" stroke=\"#ffe28a\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M32 12l16 6v12c0 10-7 17-16 21-9-4-16-11-16-21V18z\" fill=\"rgba(255,255,255,.22)\"/><path d=\"M24 31l6 6 11-12\" fill=\"none\" stroke=\"#fff\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>";
 return {markup,init,open,closed,render,icon};
})();
