/* Correio: comunicados oficiais existentes; leitura por aparelho, sem RPC ou concessão de anexos. */
const MailPanel=(()=>{
 const tabs=['inbox','news'];
 let root,tab='news',selected=null,opener=null,blocked=[];
 const q=id=>document.getElementById(id);
 const read=()=>Array.isArray(PROG.read)?PROG.read:[];
 const unread=()=>COMUNICADOS.filter(c=>!read().includes(c.id)).length;
 const visible=()=>root?.classList.contains('show');
 function badge(){
  const n=unread(),b=q('lbMailBadge');b.textContent=n;b.classList.toggle('zero',!n);
  q('lbMailBtn').setAttribute('aria-label',n===1?'Correio · 1 comunicado não lido':n?'Correio · '+n+' comunicados não lidos':'Correio');
 }
 function node(tag,cls,text){
  const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;
 }
 function mark(id){
  if(!COMUNICADOS.some(c=>c.id===id)||read().includes(id))return;
  PROG.read=[...read(),id];progSave();
 }
 function showMessage(id){
  selected=id;mark(id);render();
  q('lbMRead').scrollTop=0;
 }
 function render(){
  const list=q('lbMList'),detail=q('lbMRead'),count=q('lbMailCount');
  const focused=list.contains(document.activeElement)?document.activeElement.dataset.mailId:null;
  list.replaceChildren();detail.replaceChildren();
  for(const b of root.querySelectorAll('[data-mail-tab]')){
   const active=b.dataset.mailTab===tab;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;
   if(active)q('mailContent').setAttribute('aria-labelledby',b.id);
  }
  if(tab==='inbox'){
   list.append(node('p','mailEmpty','Caixa de entrada indisponível.'));
   detail.append(node('h3','','Caixa de entrada'),node('p','mailEmpty','Mensagens pessoais e anexos ainda não estão disponíveis.'));
   count.textContent='Sem serviço de mensagens pessoais';badge();return;
  }
  for(const c of COMUNICADOS){
   const isNew=!read().includes(c.id),b=node('button','mailMessage'+(isNew?' unread':''));
   b.type='button';b.dataset.mailId=c.id;b.setAttribute('aria-pressed',String(c.id===selected));
   if(isNew)b.setAttribute('aria-label',c.titulo+' · não lido');
   b.append(node('span','mailEnvelope','✉'));
   const info=node('span','mailMessageInfo');info.append(node('strong','',c.titulo),node('small','',c.de+' · '+c.data));b.append(info);
   list.append(b);
  }
  const current=COMUNICADOS.find(c=>c.id===selected);
  if(current){
   const head=node('header','mailMeta');
   head.append(node('small','','Remetente: '+current.de),node('h3','',current.titulo),node('small','','Data: '+current.data));
   const body=node('div','mailText');for(const p of current.texto)body.append(node('p','',p));
   detail.append(head,body);
  }else{
   if(!COMUNICADOS.length)list.append(node('p','mailEmpty','Nenhum comunicado.'));
   detail.append(node('p','mailEmpty',COMUNICADOS.length?'Selecione um comunicado para ler.':'Nenhum comunicado oficial disponível.'));
  }
  const n=unread();count.textContent=n===0?'Tudo lido':n===1?'1 não lido':n+' não lidos';
  count.append(node('small','','Leitura neste aparelho'));
  badge();
  if(focused)[...list.querySelectorAll('button')].find(b=>b.dataset.mailId===focused)?.focus();
 }
 function choose(next){
  if(!tabs.includes(next))return;
  tab=next;
  if(tab==='news'&&!COMUNICADOS.some(c=>c.id===selected)){
   selected=(COMUNICADOS.find(c=>!read().includes(c.id))||COMUNICADOS[0])?.id??null;
   if(selected)mark(selected);
  }
  render();q('lbMRead').scrollTop=0;
 }
 function init(){
  root=q('lbMail');
  root.addEventListener('click',e=>{
   const t=e.target.closest('[data-mail-tab]');if(t){choose(t.dataset.mailTab);return;}
   const m=e.target.closest('[data-mail-id]');if(m)showMessage(m.dataset.mailId);
  });
  document.addEventListener('keydown',e=>{
   if(!visible())return;
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();lbClose('lbMail');return;}
   if(e.target.matches('[data-mail-tab]')&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();choose(tab==='news'?'inbox':'news');root.querySelector('[aria-selected="true"]').focus();
   }
   if(e.key==='Tab'){
    const nodes=[...root.querySelectorAll('button,[tabindex]')].filter(b=>!b.disabled&&b.tabIndex>=0&&b.getClientRects().length);
    if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1)?.focus();}
    else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0]?.focus();}
   }
  });
 }
 function opened(){
  if(!root)init();if(blocked.length)return;
  opener=document.activeElement;blocked=[...root.parentElement.children].filter(e=>e!==root&&!e.inert);blocked.forEach(e=>e.inert=true);
  selected=null;choose('news');q('mailNewsTab').focus();
 }
 function closed(){
  if(!root)return;blocked.forEach(e=>e.inert=false);blocked=[];
  if(opener?.getClientRects().length)opener.focus();else q('lbMailBtn').focus();opener=null;
 }
 return {opened,closed,badge};
})();
