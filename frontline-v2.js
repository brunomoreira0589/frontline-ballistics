/* FRONTLINE V150 — MP07B. Cliente exclusivamente de bancada; nenhum RPC oficial de combate. */
(() => {
'use strict';
const W=1170,H=470,N=W*H, HEROES=['Ignarok','Lithorn','Venex','Zephy','Cryon'];
const $=id=>document.getElementById(id), side=n=>n===1?'player':'enemy', clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const L={session:null,slot:null,phase:'idle',state:null,ready:false,searching:false,searchAt:0,pollAt:0,polling:false,busy:false,pending:null,user:null,cursor:0,floor:null,obstacles:null,fHash:null,oHash:null,started:false,pre:false,offset:0,fx:[],initialItems:{},error:'',lastOK:0,timeoutRev:null,selection:null};
const original={move:window.authMove,face:window.authFace,fire:window.authFire,surrender:window.authSurrender,leave:window.authLeave,hold:window.authHoldTick,end:window.authEndScreen,can:canAct,drawNfx,drawPlatforms};
const panel=document.createElement('section');panel.id='mp07bPanel';
panel.style.cssText='position:fixed;inset:0;z-index:2147482000;background:#101b2bed;color:#f4e6c8;display:grid;place-items:center;font:14px Arial,sans-serif;padding:12px;overflow:auto';
panel.innerHTML='<div style="width:min(440px,96vw);background:#172b40;padding:20px;border:1px solid #b89250;border-radius:14px;box-sizing:border-box"><h2 style="margin:0 0 10px">FRONTLINE · BANCADA V2</h2><p style="margin:0 0 12px">MP07B · sem ranking, ouro ou recompensas.</p><div id="v2Identity" style="font-size:12px;overflow-wrap:anywhere"></div><div id="v2Choices" style="display:flex;gap:8px;margin:12px 0"><label>Montaria <select id="v2Hero">'+HEROES.map(h=>'<option>'+h+'</option>').join('')+'</select></label><label>Piloto <select id="v2Pilot"><option value="m">Masculino</option><option value="f">Feminino</option></select></label></div><div style="display:flex;flex-wrap:wrap;gap:8px"><button id="v2Search">Buscar partida V2</button><button id="v2Resume">Retomar V2</button><button id="v2Cancel">Cancelar busca</button><button id="v2Copy">Copiar UUID</button><button id="v2Retry">Reenviar comando</button><a href="index.html" style="color:#ffe4a0">Voltar ao jogo oficial</a></div><p id="v2Msg" role="status" style="min-height:36px;overflow-wrap:anywhere;margin-bottom:0"></p></div>';
document.body.appendChild(panel);
const bar=document.createElement('div');bar.id='mp07bBar';bar.style.cssText='position:fixed;z-index:2147482001;left:8px;bottom:5px;max-width:calc(100vw - 16px);background:#132337e8;color:#ffedc0;border:1px solid #a9894d;border-radius:8px;padding:5px;font:11px Arial;display:none;gap:6px;align-items:center;flex-wrap:wrap';
bar.innerHTML='<span id="v2Live"></span><button id="v2Ready">Pronto</button><button id="v2Leave">Sair</button><button id="v2Pass">Passar turno</button><button id="v2Retry2">Reenviar</button><button id="v2Sync">Sincronizar</button>';
document.body.appendChild(bar);
for(const e of [...panel.querySelectorAll('button'),...bar.querySelectorAll('button')])e.style.cssText='padding:6px 9px;cursor:pointer;border:1px solid #a8894d;border-radius:6px;background:#243d55;color:#fff2cc;font:inherit';
function notice(m){L.error=m||'';paint()}
function me(){return L.state?.players.find(p=>p.slot===L.slot)}
function expired(){return L.phase==='battle'&&!!L.state?.deadline&&Date.now()+L.offset>=Date.parse(L.state.deadline)}
function paint(){
  const u=ACC.user?.id||null;$('v2Identity').textContent=u?'Conta de teste: '+u:'Abra o jogo oficial em outra aba, entre na conta e recarregue esta página.';
  const inGame=L.started||L.pre;
  panel.style.display=inGame?'none':'grid';bar.style.display=inGame?'flex':'none';
  $('v2Choices').style.display=L.searching?'none':'flex';
  $('v2Search').disabled=!u||L.busy||L.searching||!!L.pending;
  $('v2Resume').disabled=!u||L.busy||!!L.pending;
  $('v2Cancel').disabled=L.busy||!L.searching;
  $('v2Copy').disabled=!u;
  $('v2Ready').style.display=L.pre&&!L.started?'':'none';$('v2Ready').disabled=L.busy||L.ready;
  $('v2Ready').textContent=L.ready?'Aguardando adversário':'Pronto';
  $('v2Leave').style.display=L.phase==='prebattle'||L.phase==='finished'?'':'none';$('v2Leave').disabled=L.busy;
  $('v2Pass').style.display=L.phase==='battle'?'':'none';$('v2Pass').disabled=L.busy||!!L.pending||(!canAct()&&!expired());$('v2Pass').textContent=expired()?'Confirmar tempo':'Passar turno';
  $('v2Retry').style.display=$('v2Retry2').style.display=L.pending?'':'none';$('v2Retry').disabled=$('v2Retry2').disabled=L.busy;
  $('v2Sync').disabled=L.busy;
  const label=L.error||(L.pending?'Comando pendente · reenvie a mesma solicitação':null)|| (L.searching?'Buscando adversário autorizado…':L.phase==='prebattle'?'Pré-batalha · confirme quando estiver pronto':L.phase==='battle'?'V2 · rev '+L.state.revision+' · '+(L.state.turn_slot===L.slot?'seu turno':'oponente'):L.phase==='finished'?'Partida encerrada · sem recompensas':'Aguardando início');
  $('v2Msg').textContent=label;$('v2Live').textContent=label;
}
function persist(){try{const k='fb-mp07b-pending';if(L.pending)sessionStorage.setItem(k,JSON.stringify({user:L.user,payload:L.pending}));else sessionStorage.removeItem(k)}catch(_){}}
function restore(){try{const x=JSON.parse(sessionStorage.getItem('fb-mp07b-pending')||'null');if(x?.user===L.user)L.pending=x.payload}catch(_){}}
async function rpc(action,payload={}){
  if(!ACC.sb||!ACC.user||ACC.user.id!==L.user)throw Error('Sessão indisponível ou conta alterada. Recarregue.');
  const r=await ACC.sb.rpc('fb_v2_test',{p_action:action,p_payload:payload});
  if(r.error){const e=Error(r.error.message);e.code=r.error.code;throw e}L.lastOK=Date.now();return r.data;
}
async function run(fn){
  if(L.busy)return;L.busy=true;AUTH.sending=!!AUTH.v2;paint();
  try{await fn();notice('')}catch(e){notice(e.message||String(e))}finally{L.busy=false;AUTH.sending=false;L.pollAt=Date.now();paint()}
}
function bytes(s){const b=atob(s);if(b.length!==N)throw Error('Máscara V2 incompleta');const a=new Uint8Array(N);for(let i=0;i<N;i++)a[i]=b.charCodeAt(i);return a}
function validate(r){
  const s=r.state;
  if(!s||!s.is_test||s.id!==r.session_id||s.world_width!==W||s.world_height!==H||!Number.isSafeInteger(s.revision)||![1,2].includes(r.slot)||!Array.isArray(s.players)||s.players.length!==2||!['prebattle','battle','finished'].includes(r.phase))throw Error('Estado V2 inválido');
  if(!MAPS[s.map_id])throw Error('Mapa V2 não instalado: '+s.map_id);
  if(new Set(s.players.map(p=>p.slot)).size!==2||!s.players.every(p=>[1,2].includes(p.slot)&&HEROES.includes(p.hero)&&['m','f'].includes(p.pilot)&&[p.x,p.y,p.hp,p.max_hp,p.energy].every(Number.isFinite)&&p.max_hp>0&&p.x>=0&&p.x<=W&&p.hp>=0&&p.hp<=p.max_hp&&Array.isArray(p.items)&&p.items.length===2))throw Error('Jogadores V2 inválidos');
}
function readTerrain(r){
  const t=r.terrain,s=r.state;
  if(t){if(t.width!==W||t.height!==H||t.format!=='byte-mask-base64-v1'||t.floor_md5!==s.terrain_md5||t.obstacle_md5!==s.obstacle_md5)throw Error('Dimensões ou revisão do terreno inválidas');
    const f=bytes(t.floor),o=bytes(t.obstacles);L.floor=f;L.obstacles=o;L.fHash=t.floor_md5;L.oHash=t.obstacle_md5;return true}
  if(!L.floor||!L.obstacles||L.fHash!==s.terrain_md5||L.oHash!==s.obstacle_md5)throw Error('Servidor não enviou a máscara atual; sincronize novamente');
  return false;
}
function maskCanvas(mask,w,h,color=[87,115,68]){
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),im=g.createImageData(w,h);
  for(let i=0;i<mask.length;i++)if(mask[i]){const p=i*4;im.data[p]=color[0];im.data[p+1]=color[1];im.data[p+2]=color[2];im.data[p+3]=255}
  g.putImageData(im,0,0);return c;
}
window.fbV2Floor=function(g){
  if(!L.floor)return;
  GM=L.floor.slice();for(let x=0;x<W;x++)colTop[x]=scanCol(x);colTop[W]=colTop[W-1];
  const m=maskCanvas(L.floor,W,H);
  g.save();g.globalCompositeOperation='destination-over';g.drawImage(m,0,0);g.globalCompositeOperation='destination-in';g.drawImage(m,0,0);g.restore();
};
let obstacleFallback=null;
function applyTerrain(){
  initPlatforms();const covered=new Uint8Array(N);
  for(const p of platforms){
    const m=new Uint8Array(p.w*p.h);let total=0;
    for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){const i=y*p.w+x,gx=p.x+x,gy=p.y+y;if(gx<0||gx>=W||gy<0||gy>=H)continue;const j=gy*W+gx;if(L.obstacles[j]&&p.alpha[i]>PLATFORM_ALPHA){m[i]=1;covered[j]=1;total++}}
    p.alpha=Uint8Array.from(m,v=>v?255:0);p.solid=total;p.dead=!total;
    const g=p.canvas.getContext('2d');g.save();g.globalCompositeOperation='destination-in';g.drawImage(maskCanvas(m,p.w,p.h),0,0);g.restore();
  }
  const rem=Uint8Array.from(L.obstacles,(v,i)=>v&&!covered[i]?1:0);obstacleFallback=maskCanvas(rem,W,H,[108,113,123]);
  craters=[{authMask:true}];terrainLayer=null;buildTerrainLayer();
}
drawPlatforms=function(behind){original.drawPlatforms(behind);if(AUTH.v2&&!behind&&obstacleFallback)cx.drawImage(obstacleFallback,0,0)};
function setHeroes(s){
  const [a,b]=[1,2].map(n=>s.players.find(p=>p.slot===n));
  hero=a.hero==='Cryon'?'Lithorn':a.hero;enemyHero=b.hero==='Cryon'?'Lithorn':b.hero;
  FB_CRYON_VIS.compare=false;FB_CRYON_VIS.sides={player:a.hero==='Cryon',enemy:b.hero==='Cryon'};PIL.player=a.pilot;PIL.enemy=b.pilot;
  fbZephyWarm();fbVenexWarm();fbIgnarokWarm();fbLithornWarm();fbCryonWarm();
}
function hideLobby(){for(const id of ['modeScreen','selection','onlineLobby','chooseScreen','lobby'])$(id)?.classList.add('hidden');modeScreen.classList.add('hidden');selection.classList.add('hidden');}
function itemKey(k){return k==='heal'?'kit':k}
function syncItems(s){
  for(const p of s.players){const sd=side(p.slot),old=L.initialItems[p.slot]||[null,null];
    p.items.forEach((k,i)=>{if(k)old[i]=itemKey(k)});L.initialItems[p.slot]=old;
    items[sd]=old.map((k,i)=>k?{key:k,used:!p.items[i]}:null);
    itemFx[sd]={atk:p.chip_atk||0,def:p.chip_def||0,shield:p.shield||0,bomb:p.armed==='bomb'?1:0,extra:p.armed==='extra'?1:0};
    itemTurn[sd]=p.item_turn===s.turn_no?s.turn_no:-1;
  }
}
function prebattleShow(s){
  AUTH.on=true;AUTH.v2=true;AUTH.state={...s,my_slot:L.slot,phase:'prebattle'};online=true;mySide=side(L.slot);NET.battleOn=false;setHeroes(s);hideLobby();game.classList.add('hidden');
  pbClear();pbFillSide('L',hero,L.slot===1?'VOCÊ':'OPONENTE');pbFillSide('R',enemyHero,L.slot===2?'VOCÊ':'OPONENTE');pbBuildItemSlots();
  const p=s.players.find(p=>p.slot===L.slot);p.items.forEach((k,i)=>{const d=ITEM_DEFS[itemKey(k)];if(!d)return;const el=pbSlotEls('C',i);el.img.src=d.img;el.box.classList.remove('spin');el.box.classList.add('lock');el.n.textContent=d.name;el.s.textContent=d.sub;el.name.classList.add('show')});
  $('pbMapBox').className='pbMapBox lock';$('pbMapBox').innerHTML=mapThumbHTML(MAPS[s.map_id]);$('pbMapBox').firstElementChild?.classList.add('on');$('pbMapName').textContent=MAPS[s.map_id].name;$('pbMapName').classList.add('show');
  pbSub.textContent='MAPA E ITENS DO SERVIDOR · AGUARDANDO PRONTOS';prebattle.classList.remove('hidden');prebattle.classList.add('go');fbUiWake();L.pre=true;
}
async function begin(s){
  AUTH.on=true;AUTH.v2=true;AUTH.state={...s,my_slot:L.slot,phase:'aim'};online=true;mySide=side(L.slot);NET.battleOn=false;setHeroes(s);hideLobby();
  mapFinalId=s.map_id;await applyMap(s.map_id);if(curMapId!==s.map_id)throw Error('Não foi possível carregar a arte do mapa '+s.map_id);
  pbClear();prebattle.classList.add('hidden');game.classList.remove('hidden');document.body.classList.add('playing');
  keepItemsOnce=true;reset();PROG_M.done=true;surrenderSide='';fellSide='';L.started=true;L.pre=false;applyTerrain();
}
function applyState(s,prev){
  AUTH.state={...s,my_slot:L.slot,phase:L.phase==='battle'?'aim':L.phase};AUTH.id=L.session;
  for(const p of s.players){
    const sd=side(p.slot),old=prev?.players.find(a=>a.slot===p.slot),now=performance.now();
    if(old&&p.slot===L.slot&&p.x===old.x&&L.pending?.kind==='move')holdState.dir=0;
    if(old&&Math.abs(old.x-p.x)>.5&&Math.abs(old.x-p.x)<=60){const dur=clamp(Math.abs(old.x-p.x)*35,180,500);walkVis[sd]={from:visX(sd,old.x),to:p.x,start:now,dur,chain:false};walkEnd[sd]=now+dur;if(sd==='player'){moveStart=now;moveFxUntil=now+dur}else{enemyMoveStart=now;enemyMoveFxUntil=now+dur}}else if(!old||old.x!==p.x)walkVis[sd]=null;
    hpR[sd]=p.hp;hpMax[sd]=p.max_hp;hpSetPct(sd);en[sd]=p.energy;poisonLeft[sd]=p.poison||0;aimDir[sd]=p.facing;fbFreeze[sd]=p.freeze_turns||0;
    if(sd==='player'){px=p.x;facing=p.facing;special=Math.floor(p.energy*3/100)}else{ex=p.x;enemyFacing=p.facing;enemySpecial=Math.floor(p.energy*3/100)}
    if(old&&old.hp!==p.hp){hpBarUntil[sd]=now+3000;damageFx.push({x:p.x,y:p.y-70,dmg:Math.abs(old.hp-p.hp),label:(p.hp<old.hp?'-':'+')+Math.abs(old.hp-p.hp),kind:p.hp<old.hp?'hit':'heal',heavy:false,mult:1,start:now})}
  }
  syncItems(s);wind=+s.wind||0;turn=side(s.turn_slot);turnNo=s.turn_no;stepsThisTurn=s.players.find(p=>p.slot===s.turn_slot)?.steps_used||0;
  if(!prev||prev.turn_no!==s.turn_no||prev.turn_slot!==s.turn_slot){attackMode='normal';resetAimUI();holdState.dir=0;L.timeoutRev=null}
  gameOver=L.phase==='finished';turnFired=false;turnIntro=false;turnOverlay.style.display='none';aimLock=false;status.textContent=gameOver?'Partida V2 encerrada':turn===mySide?'Seu turno · V2':'Turno do oponente · V2';update();
  if(!drawStarted){drawStarted=true;draw()}
  if(gameOver){stopTurnClock();if(s.winner===1||s.winner===2)surrenderSide=side(3-s.winner);if(!endShown)showEndScreen()}
}
window.fbV2Hud=function(){
  const s=L.state;if(!s)return;
  for(const p of s.players){const sd=side(p.slot),el=sd==='player'?hudPhp:hudEhp;el.textContent=p.hp+'/'+p.max_hp+(p.poison?' ☠'+p.poison:'')+(p.freeze_turns?' ❄':'')+' · '+p.energy+'% EN'}
  for(const p of s.players){const b=$(p.slot===1?'hudPEn':'hudEEn');if(b?.firstChild){b.firstChild.style.width=p.energy+'%';b.classList.toggle('full',p.energy>=100);b.title='Energia '+p.energy+'/100'}}
  const p=me();if(p){specialBtn.disabled=p.energy<100||!canAct();if(mSpecial)mSpecial.disabled=specialBtn.disabled}
};
function clock(){if(!AUTH.v2||!L.started||!L.state)return;const ms=Date.parse(L.state.deadline)-Date.now()-L.offset;const n=L.phase==='battle'&&Number.isFinite(ms)?Math.max(0,Math.ceil(ms/1000)):null;arenaTimer.textContent=n===null?'--':String(n);arenaTimer.style.color=n!==null&&n<=3?'#ff7676':'#fff3c4'}
AUTH.clockStart=clock;
function animate(a,windBefore){
  if(!a.launch||!a.impact||!['normal','special'].includes(a.kind))return;
  const l=a.launch,im=a.impact;if(![l.x,l.y,l.vx,l.vy,im.x,im.y,im.tick].every(Number.isFinite))return;
  const sd=side(a.actor);recoilStart=performance.now();recoilShooter=sd;recoilPower=+a.cmd.power;recoilAttack=a.kind;
  const duration=clamp(im.tick*16.667,150,1600);L.fx.push({l,im,wind:windBefore||0,start:performance.now(),duration,events:a.events||[],done:new Set(),hero:L.state.players.find(p=>p.slot===a.actor)?.hero});
}
drawNfx=function(){
  original.drawNfx();if(!AUTH.v2||!fxCx)return;const g=fxCx,now=performance.now();
  for(const f of L.fx){const dt=now-f.start,u=clamp(dt/f.duration,0,1),k=u*f.im.tick;
    if(u<1){const x=f.l.x+f.l.vx*k+f.wind*.004*k*(k-1)/2,y=f.l.y+f.l.vy*k+.115*k*(k-1)/2;g.save();g.fillStyle='#fff4a2';g.shadowColor='#7beaff';g.shadowBlur=12;g.beginPath();g.arc(x,y,4,0,Math.PI*2);g.fill();g.restore()}
    if(u===1){const ev=f.events.length?f.events:[{...f.im,kind:'main'}];for(let i=0;i<ev.length;i++){const e=ev[i],d=+e.delay_ms||0;if(dt<f.duration+d||f.done.has(i))continue;f.done.add(i);if(e.void||e.impact_kind==='outside'||f.im.kind==='outside'&&!f.events.length)continue;if(!Number.isFinite(e.x)||!Number.isFinite(e.y))continue;hitFx.push({x:e.x,y:e.y,start:now,heavy:e.kind==='ray'||f.hero==='Ignarok',k:1});if(e.kind==='ray'){g.save();g.strokeStyle='#9cf8ff';g.lineWidth=5;g.beginPath();g.moveTo(e.x,-20);g.lineTo(e.x,e.y);g.stroke();g.restore()}}
    }
  }
  L.fx=L.fx.filter(f=>now-f.start<f.duration+2400);
};
function fresh(){
  Object.assign(L,{session:null,slot:null,phase:'idle',state:null,ready:false,cursor:0,floor:null,obstacles:null,fHash:null,oHash:null,started:false,pre:false,fx:[],initialItems:{},timeoutRev:null});obstacleFallback=null;
}
async function ingest(r){
  if(!r)return;if(r.server_time)L.offset=Date.parse(r.server_time)-Date.now();
  if(['idle','cancelled','searching'].includes(r.status)){L.searching=r.status==='searching';return}
  validate(r);const newSession=L.session!==r.session_id;
  if(newSession){if(L.started||L.pre)throw Error('Outra sessão encontrada; saia antes de alternar');fresh();L.session=r.session_id}
  if(L.state&&r.state.revision<L.state.revision)return;
  const prev=L.state,changed=readTerrain(r);L.slot=r.slot;L.phase=r.phase;L.ready=!!r.ready;L.searching=false;L.state=r.state;
  if(L.phase==='prebattle'){if(!L.pre)prebattleShow(r.state);else AUTH.state={...r.state,my_slot:L.slot,phase:'prebattle'}}
  else if(L.phase==='battle'||L.phase==='finished'&&(L.started||r.state.reason!=='prebattle_cancelled'&&r.state.reason!=='prebattle_expired')){
    const wasStarted=L.started;if(!wasStarted)await begin(r.state);else if(changed)applyTerrain();
    for(const a of r.actions||[]){if(a.revision<=L.cursor)continue;L.cursor=a.revision;if(wasStarted&&prev&&a.revision>prev.revision)animate(a,prev.wind)}
    applyState(r.state,prev);
  }else{if(!L.pre)prebattleShow(r.state);L.pre=true;pbSub.textContent='PRÉ-BATALHA ENCERRADA · SAIA PARA TENTAR NOVAMENTE'}
  paint();
}
function syncPayload(){return {after:L.cursor,floor:L.fHash,obstacles:L.oHash}}
async function sync(){const p=syncPayload();await ingest(await rpc(L.session?'sync':'resume',L.session?{session_id:L.session,...p}:p))}
async function pollBattle(){
  if(L.polling||L.busy||!L.started||!L.session)return;
  L.polling=true;const id=L.session;
  try{const r=await rpc('sync',{session_id:id,...syncPayload()});if(L.session===id&&L.started)await ingest(r);if(!L.busy&&!L.pending)notice('')}
  catch(e){if(L.session===id&&!L.busy)notice(e.message||String(e))}
  finally{L.polling=false;L.pollAt=Date.now()}
}
async function retry(){
  if(!L.pending)return;const p=L.pending;
  try{await rpc('command',p);L.pending=null;persist();if(!L.session)L.session=p.session_id;await sync()}
  catch(e){if(['P0001','22P02','22003','42501'].includes(e.code)){L.pending=null;persist();try{await sync()}catch(_){} }throw e}
}
async function send(kind,cmd={}){
  if(!L.session||L.phase!=='battle'||!L.state||L.pending)return;
  L.pending={session_id:L.session,request_id:crypto.randomUUID(),revision:L.state.revision,kind,cmd};persist();await retry();
}
function command(kind,cmd={},force=false){if(L.busy||L.pending||(!force&&!canAct()))return;return run(()=>send(kind,cmd))}
canAct=function(){return original.can()&&(!AUTH.v2||(L.phase==='battle'&&!L.busy&&!L.pending&&!expired()&&Date.now()-L.lastOK<7000))};
window.authMove=d=>AUTH.v2?command('move',{dir:d<0?-1:1}):original.move(d);
window.authFace=d=>AUTH.v2?command('face',{dir:d<0?-1:1}):original.face(d);
window.authFire=()=>{if(!AUTH.v2)return original.fire();if(!canAct())return;if(power<3){openAimPanel();return}const kind=attackMode==='special'?'special':'normal',p={angle:clamp(+angle.value,0,120),power:clamp(power,0,100)};if(kind==='special'&&me()?.energy<100)return;command(kind,p);resetAimUI()};
window.authHoldTick=()=>{if(!AUTH.v2)return original.hold();if(!holdState.dir||!canAct())return;const sd=side(L.slot),now=performance.now();if(now-holdState.t0>=HOLD_MS&&now>=walkEnd[sd]&&stepsThisTurn<(me()?.freeze_turns?6:10))window.authMove(holdState.dir)};
window.fbV2UseItem=(sd,i,ai)=>{if(!ai&&sd===mySide&&canAct()&&me()?.items[i]&&me()?.item_turn!==L.state.turn_no)command('item',{slot:i});return false};
window.authSurrender=()=>{if(!AUTH.v2)return original.surrender();closeSurrender();command('surrender',{},true)};
window.authEndScreen=()=>{if(!AUTH.v2)return original.end();PROG_M.done=true;$('rkEnd').style.display='none';endAgain.textContent='VOLTAR À BANCADA';endWho.textContent=L.state.winner==null?'PARTIDA ENCERRADA · SEM VENCEDOR':L.state.winner===L.slot?'VOCÊ VENCEU · V2':'VOCÊ PERDEU · V2';try{peGoldShow(0,'Bancada V2 · sem recompensas')}catch(_){}};
function home(){
  AUTH.on=false;AUTH.v2=false;AUTH.state=null;AUTH.id=null;online=false;mySide='player';NET.battleOn=false;stopTurnClock();hideEndScreen();pbClear();prebattle.classList.add('hidden');game.classList.add('hidden');document.body.classList.remove('playing');FB_CRYON_VIS.sides={player:false,enemy:false};sndStopAll();gameOver=false;fresh();paint();
}
window.authLeave=()=>{if(!AUTH.v2)return original.leave();if(L.phase==='finished')home();else if(L.phase==='prebattle')run(async()=>{await ingest(await rpc('leave',{session_id:L.session}));home()});else notice('Use rendição para encerrar esta partida.')};
$('v2Search').onclick=()=>run(async()=>{fresh();L.selection={hero:$('v2Hero').value,pilot:$('v2Pilot').value};L.searchAt=Date.now();await ingest(await rpc('search',L.selection))});
$('v2Cancel').onclick=()=>run(async()=>ingest(await rpc('cancel')));
$('v2Resume').onclick=()=>run(async()=>{fresh();await sync()});
$('v2Ready').onclick=()=>run(async()=>ingest(await rpc('ready',{session_id:L.session})));
$('v2Leave').onclick=()=>window.authLeave();
$('v2Pass').onclick=()=>expired()?command('timeout',{},true):command('pass');
$('v2Sync').onclick=()=>run(sync);
$('v2Retry').onclick=$('v2Retry2').onclick=()=>run(retry);
$('v2Copy').onclick=()=>{if(ACC.user)navigator.clipboard.writeText(ACC.user.id).then(()=>notice('UUID copiado')).catch(()=>notice('Copie o UUID acima manualmente'))};
setInterval(()=>{
  if(!L.user&&ACC.user?.id){L.user=ACC.user.id;restore();paint()}
  if(L.user&&ACC.user?.id!==L.user){notice('Conta alterada. Recarregue a bancada.');return}
  clock();
  if(L.busy||!L.user||ACC.user?.id!==L.user||Date.now()-L.pollAt<1200)return;
  L.pollAt=Date.now();
  if(L.searching)run(async()=>{if(Date.now()-L.searchAt>60000)await ingest(await rpc('cancel'));else await ingest(await rpc('search',L.selection))});
  else if(L.session&&L.phase==='battle'&&expired()&&!L.pending&&L.state.turn_slot===L.slot&&L.timeoutRev!==L.state.revision){L.timeoutRev=L.state.revision;command('timeout',{},true)}
  else if(L.session&&L.phase==='battle'&&L.started)pollBattle();
  else if(L.session&&L.phase==='prebattle')run(sync);
  else paint();
},250);
window.fbV2Status=()=>({phase:L.phase,session:L.session,slot:L.slot,revision:L.state?.revision,terrain:[L.fHash,L.oHash],pending:!!L.pending,polling:L.polling,error:L.error});
paint();
})();
