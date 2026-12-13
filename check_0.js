
// V17: personagens 25% menores que na V16 (0.8 -> 0.6). Sprites, hitbox, mira, projéteis, efeitos de impacto, crateras e passada acompanham este valor.
const CHAR_SCALE=0.6;
let online=false,mySide='player',turnNo=0,gameRng=Math.random;   // V33: online = partida em rede \| mySide = meu lado ('player' = J1 anfitrião, 'enemy' = J2 convidado) \| turnNo = número do turno \| gameRng = sorteios que mudam o jogo (vento, itens)
// V16: tamanho VISUAL dos efeitos de impacto do Kaelen (1 = como antes). Não altera o raio de dano.
const KAELEN_FX=1.3;
// V25: ÁREA DE IMPACTO do especial do Kaelen (px do jogo; a arena tem 900 de largura). Quem estiver a menos de KAELEN_SPECIAL_AREA do ponto da explosão leva o dano cheio. Antes: ~43. A bola de fogo da explosão tem ~140.
const KAELEN_SPECIAL_AREA=110;   // V40: antes 120
// V25: raio da CRATERA que o especial do Kaelen abre no chão (antes ~34). Se quiser só a área de dano, ponha 0 para voltar ao tamanho antigo.
const KAELEN_SPECIAL_CRATER=50;
const modeScreen=document.getElementById('modeScreen'),selection=document.getElementById('selection'),game=document.getElementById('game'),selectTitle=document.getElementById('selectTitle'),selectSub=document.getElementById('selectSub'),status=document.getElementById('status'),angle=document.getElementById('angle'),angleLabel=document.getElementById('angleLabel'),fire=document.getElementById('fire'),specialBtn=document.getElementById('specialBtn'),turnOverlay=document.getElementById('turnOverlay'),arenaTimer=document.getElementById('arenaTimer'),arenaWind=document.getElementById('arenaWind'),hudPName=document.getElementById('hudPName'),hudEName=document.getElementById('hudEName'),hudPhp=document.getElementById('hudPhp'),hudEhp=document.getElementById('hudEhp'),hudPFill=document.getElementById('hudPFill'),hudEFill=document.getElementById('hudEFill'),mFire=document.getElementById('mFire'),mSpecial=document.getElementById('mSpecial'),mNormal=document.getElementById('mNormal'),normal=document.getElementById('normal'),domPlayer=document.getElementById('domPlayer'),domEnemy=document.getElementById('domEnemy');const hudPAv=document.getElementById('hudPAv'),hudEAv=document.getElementById('hudEAv'),arenaToast=document.getElementById('arenaToast'),icNormal=document.getElementById('icNormal'),icSpecial=document.getElementById('icSpecial'),mIcNormal=document.getElementById('mIcNormal'),mIcSpecial=document.getElementById('mIcSpecial'),spBadge=document.getElementById('spBadge'),mSpBadge=document.getElementById('mSpBadge');const cv=document.getElementById('cv'),cx=cv.getContext('2d');const battleBg=new Image(),groundImg=new Image();
const vesperaAnim=new Image();vesperaAnim.src='imagens/vespera_mount_anim.png';
const pilotAnim=new Image();pilotAnim.src='imagens/pilot_aventureiro_anim.png';
const vesperaWalk=new Image();vesperaWalk.src='imagens/vespera_mount_walk.png';   // V80: folha de andar da Véspera (8 quadros, patas alternadas)
const skinVespera=new Image();skinVespera.src='imagens/vespera_mount_idle.png';
const ASSETS=[
 [vesperaAnim,'imagens/vespera_mount_anim.png','Véspera (montaria)'],[pilotAnim,'imagens/pilot_aventureiro_anim.png','Aventureiro (piloto)'],[skinVespera,'imagens/vespera_mount_idle.png','Véspera'],[battleBg,'imagens/cenario_kaelen_alto.jpg','cenário'],
];
let assetsReady=false,assetsPromise=null,assetFailures=[];
function loadImageAsset(img,src,label){return new Promise(resolve=>{img.onload=()=>resolve(true);img.onerror=()=>{assetFailures.push(label+' ('+src+')');resolve(false)};img.src=src;if(img.complete&&img.naturalWidth)resolve(true)})}
function preloadAssets(){if(assetsPromise)return assetsPromise;assetsPromise=Promise.all(ASSETS.map(a=>loadImageAsset(...a))).then(()=>{assetsReady=assetFailures.length===0;return assetsReady});return assetsPromise}
preloadAssets();let drawStarted=false;let turnDeadline=0,turnTimerHandle=0,turnIntro=false;
const CHARACTER_STATS={Vespera:{attack:7,defense:6}};   // V57: tabela nova (Kaelen 8/5, Lyra 7/6, Dolmen 4/9, Karaí 9/3, Véspera 7/6)
const HERO_ROLE={Vespera:'Controle'};   // V57: o rótulo no jogo acompanha o selo do card
// V57: MOVIMENTO. Passo (px por passo) = base * CHAR_SCALE/0.8. Pontos do card = passo / 1,5  ->  Dolmen 6 | Kaelen 7 | Véspera 7 | Karaí 8 | Lyra 10
const HERO_STEP_BASE={Vespera:14};
const heroStepPx=h=>(HERO_STEP_BASE[h]||14)*CHAR_SCALE/0.8;
const heroMovePts=h=>Math.round(heroStepPx(h)/1.5);   // V38: Karaí = ataque 9, defesa 3 (frágil)   // V26: Dolmen = defesa 9, ataque 4 (lento e muito resistente)
// ===== V23: medidas dos novos desenhos de batalha (unidades do jogo, antes de multiplicar por CHAR_SCALE) =====
// w/h = tamanho da imagem | pb = margem transparente embaixo | art = lado para onde o DESENHO original olha (1 = direita, -1 = esquerda)
// muz = [para a FRENTE, altura] da boca do canhão (Kaelen) / orbe do cajado (Lyra): é de onde o tiro sai
// hit = retângulos de acerto [x, y, largura, altura] no sistema do desenho original (espelhados quando o personagem olha para o outro lado)
// smoke/dust = pontos da fumaça (chaminé) e da poeira (traseira dos trilhos) do Kaelen
const SPR={"Kaelen": {"w": 134.52, "h": 116.7, "pb": 2.43, "muz": [60.6, 45.9], "hit": [[-64.0, -65.4, 101.1, 70.4], [37.1, -58.1, 26.9, 26.7], [-30.9, -105.1, 37.7, 40.4]], "smoke": [-40.7, 82.2], "dust": [-58.7, -2.7], "art": 1}, "Lyra": {"w": 152.83, "h": 126.49, "pb": 1.46, "muz": [42.3, 96.0], "hit": [[-74.4, -52.3, 137.8, 48.1], [-10.3, -12.9, 14.6, 17.9], [-24.1, -101.9, 29.2, 51.0], [5.0, -104.8, 43.7, 52.5]], "art": -1}};
SPR.Dolmen={"w": 161.67, "h": 107.23, "pb": 1.86, "art": 1, "muz": [58.9, 86.6], "hit": [[-63.8, -62.4, 139.1, 67.4], [22.3, -96.1, 46.0, 34.9], [-16.1, -93.8, 22.1, 31.4]], "smoke": [[-47.5, 95.0], [-32.2, 92.6]], "feet": [[-53.4, -4.0], [44.4, -4.5], [-23.7, 4.2], [13.0, 3.6]]};   // V26: Dolmen (art=1: o desenho olha para a direita). smoke = 2 chaminés | feet = 4 patas (para a poeira dos passos)
// V38: Karaí (art=1: o desenho olha para a direita). muz = ponta da lança (para a frente, altura). hit = onça (corpo), cabeça da onça, guerreiro.
// V65: a Véspera era desenhada ESTICADA (arte 0,75 de proporção dentro de uma caixa de 1,23: ~40% mais larga e achatada). Agora a caixa tem a proporção da folha (264x350).
// Tamanho (h=170): altura visível e área da silhueta iguais às dos outros heróis (Lyra e Kaelen). pb, muz e hit foram recalculados para cobrir a MESMA parte da arte; as caixas de acerto foram calibradas (largura x1,07, altura x1,16) para o acerto direto ficar igual ao da V64 (~20%): balanceamento neutro.
SPR.Vespera={w:230,h:153,pb:2,art:1,muz:[60,82],hit:[[-88,-96,166,92],[-18,-118,58,48],[-104,-150,58,76]]};   // V79: Véspera no padrão do Kaelen (folha 3x3 horizontal); hitbox refeita pela nova silhueta
SPR.Karai={"w":155,"h":110.2,"pb":.2,"art":1,"muz":[60,85],"hit":[[-65.7,-54.2,106.5,58.7],[38.6,-54.2,38.4,34.0],[-30.5,-103.7,56.0,59.3]]};
function sprOf(name){return SPR[name]||SPR.Kaelen}
// V26: nomes/arquivos por personagem
function heroKey(h){return h==='Lyra'?'lyra':(h==='Dolmen'?'dolmen':(h==='Karai'?'karai':(h==='Vespera'?'vespera':'kaelen')))}
function heroDisp(h){return h==='Vespera'?'Aventureiro':(h==='Karai'?'Karaí':h)}
function idleOf(h){return 'imagens/'+heroKey(h)+'_idle.png'}   // V61: só existe vespera_idle.png; os outros 4 heróis usam o card (HERO_CARD_ART)
const HERO_CARD_ART={Vespera:true};
function stageOf(h){return h==='Vespera'?'imagens/aventureiro_card.png':(HERO_CARD_ART[h]?'imagens/'+heroKey(h)+'_card.png':idleOf(h))}
function stageArt(h){return HERO_CARD_ART[h]?1:sprOf(h).art}   // todos os cards olham para a DIREITA (o sprite da Lyra olha para a esquerda: art=-1)
function portraitOf(h){return h==='Vespera'?'imagens/av_vespera.png':(h==='Lyra'?PORTRAIT_LYRA:(h==='Dolmen'?'imagens/av_vespera.png':(h==='Karai'?'imagens/av_vespera.png':PORTRAIT_KAELEN)))}
function muzOff(name){const m=sprOf(name).muz;return{dx:m[0]*CHAR_SCALE,dy:m[1]*CHAR_SCALE}}
function renderAttrs(){document.querySelectorAll('.attrs').forEach(el=>{const h=el.dataset.hero,st=CHARACTER_STATS[h];if(!st)return;el.innerHTML=[['ATAQUE','attrA',st.attack],['DEFESA','attrD',st.defense],['MOVIM.','attrM',heroMovePts(h)]].map(([n,c,v])=>'<div class="attr '+c+'"><b>'+n+'</b><div class="attrTrack">'+Array.from({length:10},(_,i)=>'<i class="'+(i<v?'on':'')+'"></i>').join('')+'</div><span class="num">'+v+'</span></div>').join('')})}   // V57: + MOVIMENTO
renderAttrs();
document.addEventListener('contextmenu',e=>{if(document.body.classList.contains('playing'))e.preventDefault()});
let shotEventId=0,lastSpecialAward={player:-1,enemy:-1};
let debrisFx=[],dustFx=[],debrisLast=0;   // V29: fragmentos e poeira da destruição do cenário
let hero='',px=135,ex=745,php=100,ehp=100,wind=.8,turn='player',shot=null,power=0,charging=false,dir=1,raf=0,facing=1,damageFx=[],hitFx=[],hpBarUntil={player:0,enemy:0},craters=[],moveFxUntil=0,moveStart=0,moveBob=0,special=0,enemySpecial=0,attackMode='normal',aimGuideUntil=0,recoilStart=0,recoilPower=0,recoilShooter='',recoilAttack='normal',stepsThisTurn=0,selectionPhase='player',enemyHero='Vespera',aiAngle=47,aiStrength=8.8,aiMovingUntil=0,aiMoveStart=0,aiMoveFrom=745,aiMoveTo=745,aiSpecial=0,enemyMoveFxUntil=0,enemyMoveStart=0,enemyFacing=-1;
// V12: direção escolhida pelo jogador (1 = direita, -1 = esquerda). Define para onde o personagem olha, mira e atira.
// Começa virado para o oponente e permanece até o jogador virar de novo (virar NÃO gasta passos).
const aimDir={player:1,enemy:-1};
let bombs=[],bombRun=null,bombLoop=0,emoFx=[],bleed={player:0,enemy:0};   // V38: bleed = turnos de sangramento que faltam   // V36: bombas em voo | sequência de bombas em andamento | emojis na tela
let chargePid=null;   // V19: qual dedo/ponteiro está segurando o ATIRAR (outros dedos soltando não disparam mais)
let frozen={player:0,enemy:0};   // V27: CONGELAMENTO da Lyra. 0 = livre; se > 0 (horário em que congelou), o personagem não pode ANDAR no próprio turno. Termina quando esse turno acaba.
let holdState={dir:0,t0:0,side:'player',toasted:false},walkEnd={player:0,enemy:0};   // V18: seta segurada (andar contínuo) e horário em que termina o passo em andamento
// V15: trava de ação. Só 1 disparo por turno (turnFired) e nada de agir durante a faixa "SEU TURNO" (turnIntro).
let turnFired=false;
// V15: queda no buraco. Se o chão sob o personagem some até o fundo da arena (ground >= FALL_Y), ele cai e perde a partida.
const FALL_Y=455;let fellSide='',fallStart={player:0,enemy:0};
// ===== V22: o CHÃO é uma ILHA FLUTUANTE larga (imagens/piso_ceu_lyra.png, 870x160, NÃO esticada), destrutível e fina =====
// A colisão vem de uma máscara embutida aqui no código. PEDRAS e ARBUSTOS que sobressaem da grama são só enfeite (a máscara os ignora).
// CHAO.x / CHAO.y = canto superior esquerdo da imagem no jogo (a arena tem 900x470). Para subir/descer o chão, mude CHAO.y.
let CHAO=null;   // V85: piso do mapa em uso (definido em applyMap)
// ===================================================================================================================
// V46 · BLOCO 1 — estado e utilitários (declarados cedo, para qualquer função poder usá-los)
// ===================================================================================================================
// DESEMPENHO: mede o tempo dos quadros; em aparelho lento PERF.k cai (1 → .62 → .35) e os efeitos usam menos partículas.
const PERF={k:1,ema:16.7,last:0};
function perfTick(now){if(PERF.last){const dt=Math.min(250,now-PERF.last);PERF.ema+=(dt-PERF.ema)*.05;PERF.k=PERF.ema>46?.35:(PERF.ema>30?.62:1)}PERF.last=now}
// DIAGNÓSTICO: erros e arquivos ausentes ficam registrados (abra o jogo com ?diag=1 para ver a lista na tela)
const DIAG={errs:[],missing:new Set(),seen:{}};
function logErr(tag,e){try{const m=tag+': '+(e&&e.message?e.message:e);if(DIAG.seen[m])return;DIAG.seen[m]=1;DIAG.errs.push(m);console.warn('[V46]',m)}catch(_){}}
window.addEventListener('error',ev=>logErr('erro',ev.error||ev.message));
window.addEventListener('unhandledrejection',ev=>logErr('promessa',ev.reason));
// IMAGENS: se uma imagem falhar (rede instável), tenta de novo até 3 vezes. Se continuar falhando, registra o arquivo em DIAG.missing.
function hardenImg(img){
  if(!img||img.__h)return;img.__h=1;let n=0;
  const file=()=>(img.getAttribute('src')||img.src||'').split('?')[0];
  const retry=()=>{
    if(n>=3){DIAG.missing.add(file().split('/').slice(-2).join('/'));return}
    n++;setTimeout(()=>{if(img.complete&&img.naturalWidth>0)return;const s=img.getAttribute('src')||img.src;if(!s)return;img.removeAttribute('src');img.setAttribute('src',s)},500*n);
  };
  img.addEventListener('error',retry);
  if(img.complete&&img.naturalWidth===0&&(img.getAttribute('src')||img.src))retry();
}
function hardenAll(){try{document.querySelectorAll('img').forEach(hardenImg)}catch(_){}}
// CAMPOS: ilhas que desabam (Céus de Adium) e limites de caminhada por mapa
let ISL=null,MAPW={lo:50,hi:850};
const ISL_COLLAPSE=.5,ISL_CHIP=420,ISL_MIN=1500;   // a ilha desaba quando sobra <= 50% dela | pedaço solto menor que 420 px some | ignora ilhas menores que 1500 px
// RENDIÇÃO
let surrenderSide='',surPauseIv=0,surPauseLast=0;
// EFEITO DRAMÁTICO DE MORTE: out = distância (px) em que a câmera lenta começa | in = distância da câmera lenta máxima | slow = quanto mais lento (1 quadro de física a cada N)
const KC={out:260,in:90,slow:4,gray:.8,zoom:0};
const KCV={lvl:0,zoom:1,flash:0,ox:450,oy:235,state:'idle',hold:0,last:0,on:false};
// ANIMAÇÕES DOS ATAQUES PADRÕES (rastro dos projéteis e impactos)
let nfxP=[],nfxI=[];
const NFX_CAP=420;   // V62: teto de partículas (os rastros dos especiais soltam mais)
// Arquivos que cada personagem usa (para a checagem de arquivos ausentes)
const HERO_FILES={Vespera:['vespera_mount_idle.png','vespera_mount_anim.png','vespera_mount_walk.png','pilot_aventureiro_anim.png','aventureiro_card.png','av_vespera.png','ic_normal_vespera.png','ic_especial_vespera.png','proj_vespera_ferrao.png','proj_vespera_especial.png']};

   // V35: CHAO = piso do mapa em uso
const GM_W=900,GM_H=470;
let GM=null,colTop=null;
function scanCol(x){for(let y=0;y<GM_H-2;y++){if(GM[y*GM_W+x]&&GM[(y+1)*GM_W+x]&&GM[(y+2)*GM_W+x])return y}return 470}
function carveMask(c){
  if(!GM)return;
  const r=c.r,x0=Math.max(0,Math.floor(c.x-r)),x1=Math.min(GM_W-1,Math.ceil(c.x+r)),y0=Math.max(0,Math.floor(c.y-r)),y1=Math.min(GM_H-1,Math.ceil(c.y+r));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const dx=x+.5-c.x,dy=y+.5-c.y;if(dx*dx+dy*dy<=r*r)GM[y*GM_W+x]=0}
  for(let x=x0;x<=x1;x++)colTop[x]=scanCol(x);
  colTop[GM_W]=colTop[GM_W-1];
}
const ground=x=>{if(!terrainLayer)buildTerrainLayer();const xi=Math.max(0,Math.min(GM_W-1,Math.floor(x))),f=Math.max(0,Math.min(1,x-xi));return Math.min(465,colTop[xi]*(1-f)+colTop[xi+1]*f)};
function solidAt(x,y){const xi=Math.floor(x),yi=Math.floor(y);return xi>=0&&xi<GM_W&&yi>=0&&yi<GM_H&&GM[yi*GM_W+xi]===1}
function hitsGround(x,y,r){
  if(!terrainLayer)buildTerrainLayer();
  if(solidAt(x,y))return true;
  const k=r*.7;
  return solidAt(x+r,y)||solidAt(x-r,y)||solidAt(x,y+r)||solidAt(x,y-r)||solidAt(x+k,y+k)||solidAt(x-k,y+k)||solidAt(x+k,y-k)||solidAt(x-k,y-k);
}
// V56: a queda NÃO depende mais do lado para onde o personagem olha. Antes, em ~21 px de cada borda de ilha, quem olhava para dentro da ilha
// ficava "flutuando" com metade do corpo no vazio; agora vale a pior das duas direções.
function slippingOffLedge(x,dir){return slipDir(x,1)||slipDir(x,-1)}
function slipDir(x,dir){
  if(!terrainLayer)buildTerrainLayer();
  dir=dir<0?-1:1;
  const mid=ground(x),back=ground(x-dir*22),front=ground(x+dir*22);
  if(mid>=FALL_Y)return true;
  // Amostra a base inteira do personagem, dando mais peso ao pé que avança.
  const lead=[6,14,22,30].map(d=>ground(x+dir*d));
  const trail=[-22,-14,-6,0].map(d=>ground(x+dir*d));
  const all=lead.concat(trail),supported=all.filter(y=>y<FALL_Y-2).length;
  if(supported<=4)return true;
  const unsupportedLead=lead.filter(y=>y>=FALL_Y-8).length;
  if(unsupportedLead>=2)return true;
  // Em rampa muito inclinada, o personagem escorrega quando o pé dianteiro já perdeu sustentação.
  return Math.abs(front-back)>28&&front>=FALL_Y-18&&unsupportedLead>=1;
}
function triggerDefeatFx(){if(defeatFxTriggered)return;defeatFxTriggered=true;try{killOnImpact(true)}catch(_){}}
function startFall(side){
  if(fellSide)return;triggerDefeatFx();fellSide=side;fallStart[side]=performance.now();
  if(side==='player')php=0;else ehp=0;hpBarUntil[side]=0;
  showToast((online?(side===mySide?'Voc\u00ea':'O oponente'):(side==='player'?'Voc\u00ea':'A IA'))+' caiu no buraco!',2600);update();
}
function applyFall(el,side,sy){
  const t0=fallStart[side];if(!t0){if(el.style.opacity!=='')el.style.opacity='';el.style.translate='';el.style.rotate='';return}
  const u=Math.min(1,(performance.now()-t0)/900),dy=u*u*190*sy,rot=(side==='player'?1:-1)*u*55;
  el.style.translate='0 '+dy.toFixed(1)+'px';el.style.rotate=rot.toFixed(1)+'deg';
  el.style.opacity=(1-Math.max(0,(u-.55)/.45)).toFixed(2);
}
function stopTurnClock(){clearInterval(turnTimerHandle);turnTimerHandle=0}
let endShown=false,endTimer=0,gameOver=false,sliderHeld=false,defeatFxTriggered=false;window.addEventListener('pointerup',()=>{if(sliderHeld){sliderHeld=false;aimGuideUntil=performance.now()+AIM_GUIDE_MS}});window.addEventListener('pointercancel',()=>{if(sliderHeld){sliderHeld=false;aimGuideUntil=performance.now()+AIM_GUIDE_MS}});const endOverlay=document.getElementById('endOverlay'),endWho=document.getElementById('endWho'),endAgain=document.getElementById('endAgain'),endChange=document.getElementById('endChange');
// ===================================================================================================================
// V84: PATENTE e MAESTRIA (o valor que vale é o do SERVIDOR: função fb_award no Supabase; sem servidor, o jogo calcula aqui no aparelho)
//  PvP online: vitória +100 XP (+50 maestria) | derrota +50 XP (+25 maestria) | W.O. a favor = vitória | rendição, queda da SUA conexão e abandono = 0 (contam como derrota)
//  Contra a IA: XP pela metade (vitória +50, derrota +25); maestria vitória +10, derrota +5. 2 jogadores no mesmo aparelho: sem XP.
//  Participação mínima (igual à V67): disparar em pelo menos metade dos próprios turnos e no mínimo 2 vezes (1 se o oponente se rendeu/caiu). Sem isso: 0 e a partida não conta.
//  PROG_XP_NEXT[i] = XP para sair da patente i e chegar à i+1. Total até Lendário III = 66.900.
// ===================================================================================================================
const PROG_GAIN={pvp:{win:{xp:100,mp:50},loss:{xp:50,mp:25}},ai:{win:{xp:50,mp:10},loss:{xp:25,mp:5}}},PROG_MIN_SHOTS=2,PROG_MIN_RATIO=.5;
const PROG_TIERS=[['Novato','#a8713c','#5a3818'],['Aprendiz','#3fbf62','#1d6b34'],['Combatente','#3d8ef0','#1b4c96'],['Guerreiro','#f39a34','#a3520f'],['Elite','#a75ef0','#5a2496'],['Veterano','#d7dde5','#7d8896'],['Mestre','#ffd84a','#b07d0a'],['Lendário','#ff5f8f','#8a1238']];
const PROG_XP_NEXT=[400,550,700,800,950,1100,1200,1400,1600,1800,2000,2200,2500,2800,3100,3500,3900,4300,4800,5400,6200,7200,8500];
const PROG_ROM=['I','II','III'];
let PROG={xp:0,games:0,wins:0,name:'',fav:'Vespera',coins:0,gems:0,heroes:{},read:[]};try{const j=JSON.parse(localStorage.getItem('fb_progresso')||'null');if(j&&typeof j.xp==='number')PROG=Object.assign(PROG,j)}catch(_){}
PROG.fav='Vespera';PROG.heroes={Vespera:(PROG.heroes&&PROG.heroes.Vespera)||{mp:0,g:0,w:0,b:0}};
const PROG_M={shots:0,turns:0,done:false,best:0};   // contadores da partida atual
function progSave(){try{localStorage.setItem('fb_progresso',JSON.stringify(PROG))}catch(_){}}
function progRank(xp){let i=0,base=0;while(i<PROG_XP_NEXT.length&&xp>=base+PROG_XP_NEXT[i]){base+=PROG_XP_NEXT[i];i++}
  const tier=Math.floor(i/3),max=i>=PROG_XP_NEXT.length;return{i,tier,name:PROG_TIERS[tier][0]+' '+PROG_ROM[i%3],into:xp-base,need:max?0:PROG_XP_NEXT[i],max}}
function progBadge(el,r,big){el.className='rkBadge t'+r.tier+(big?' big':'');el.style.setProperty('--c1',PROG_TIERS[r.tier][1]);el.style.setProperty('--c2',PROG_TIERS[r.tier][2]);el.textContent=PROG_ROM[r.i%3]}
function progSub(r){return r.max?'Patente máxima \u00b7 '+PROG.xp.toLocaleString('pt-BR')+' XP':r.into.toLocaleString('pt-BR')+' / '+r.need.toLocaleString('pt-BR')+' XP'}
function progMatchReset(){PROG_M.shots=0;PROG_M.turns=0;PROG_M.done=false;PROG_M.best=0;{const g2=document.querySelector('.rkGainM');if(g2)g2.textContent=''}const e=document.getElementById('rkEnd');if(e)e.classList.remove('show');if(endOverlay)endOverlay.classList.remove('hasRk')}
function progMe(){return online?mySide:'player'}
function progOnTurn(side){if(side===progMe())PROG_M.turns++}
function progDmg(side,dmg){if(side===progMe()&&dmg>PROG_M.best)PROG_M.best=dmg}   // V73: maior dano num golpe (recorde do herói)
function progOnShot(s){if(s&&(s.player?'player':'enemy')===progMe())PROG_M.shots++}
function progAward(win){   // chamado UMA vez, ao mostrar o fim da partida (V84: valor final vem do servidor)
  if(PROG_M.done)return;PROG_M.done=true;AWARD_P=null;
  const box=document.getElementById('rkEnd');if(!box)return;
const me=progMe(),quit=surrenderSide===me&&!NET.woSelf,oppQuit=surrenderSide&&surrenderSide!==me,minShots=oppQuit?1:PROG_MIN_SHOTS;
  const active=PROG_M.shots>=minShots&&PROG_M.shots>=Math.ceil(PROG_M.turns*PROG_MIN_RATIO);
  const mode=online?'pvp':'ai',res=NET.woSelf?'dc':(quit?'surrender':(win?'win':'loss'));
  const G=((res==='win'||res==='loss')&&active)?PROG_GAIN[mode][res]:{xp:0,mp:0},gain=G.xp;
  let why='';if(res==='surrender')why='Rendição: sem XP';else if(res==='dc')why='Conexão perdida: sem XP';else if(!active)why='Sem XP: participação insuficiente';
  const counted=active||res==='surrender'||res==='dc';   // rendição e queda contam como derrota no histórico
  const before=progRank(PROG.xp),mh=online?(mySide==='enemy'?enemyHero:hero):hero;
  PROG.xp+=gain;if(counted){PROG.games++;if(res==='win')PROG.wins++}
  const H=PROG.heroes[mh]||(PROG.heroes[mh]={mp:0,g:0,w:0,b:0});if(counted){H.g++;if(res==='win')H.w++}H.mp+=G.mp;if(PROG_M.best>H.b)H.b=PROG_M.best;
  const g2=document.querySelector('.rkGainM');if(g2)g2.textContent=G.mp>0?'+'+G.mp+' maestria · '+heroDisp(mh):'';
  progSave();
  const g=box.querySelector('.rkGain'),fill=box.querySelector('.rkFill'),upEl=box.querySelector('.rkUp');
  AWARD_P=accReport(res,mode,mh,active,PROG_M.best).then(r=>{   // o servidor pode reduzir (limites anti-abuso): mostra o valor real
    if(r.server&&(r.xp!==gain||r.note)){g.textContent=r.xp>0?'+'+r.xp+' XP':(r.note||why||'+0 XP');g.classList.toggle('zero',r.xp<=0);if(g2)g2.textContent=r.mp>0?'+'+r.mp+' maestria · '+heroDisp(mh):''}
    return r});
  const after=progRank(PROG.xp),up=after.i>before.i;
  progBadge(box.querySelector('.rkBadge'),before,true);box.querySelector('.rkName').textContent=before.name;box.querySelector('.rkSub').textContent=progSub(before);
  g.textContent=gain>0?'+'+gain+' XP':why;g.classList.toggle('zero',gain<=0);upEl.classList.remove('show');
  fill.style.transition='none';fill.style.width=(before.max?100:before.into/before.need*100)+'%';void fill.offsetWidth;fill.style.transition='';
  box.classList.add('show');endOverlay.classList.add('hasRk');
  setTimeout(()=>{
    if(up){fill.style.width='100%';setTimeout(()=>{progBadge(box.querySelector('.rkBadge'),after,true);box.querySelector('.rkName').textContent=after.name;box.querySelector('.rkSub').textContent=progSub(after);upEl.textContent='\u2B06 PROMOVIDO A '+after.name.toUpperCase()+'!';upEl.classList.add('show');
      fill.style.transition='none';fill.style.width='0%';void fill.offsetWidth;fill.style.transition='';fill.style.width=(after.max?100:after.into/after.need*100)+'%'},950)}
    else{box.querySelector('.rkSub').textContent=progSub(after);fill.style.width=(after.max?100:after.into/after.need*100)+'%'}
  },700);
}
function showEndScreen(){
  if(endShown||game.classList.contains('hidden'))return;
  {const w=defRemain();if(w>0&&!surrenderSide&&!fellSide){clearTimeout(endTimer);endTimer=setTimeout(showEndScreen,w);return}}   // V68: deixa a derrota terminar
  if(ehp<=0||php<=0)triggerDefeatFx();endShown=true;stopTurnClock();try{dcStop()}catch(_){}
  const playerWon=surrenderSide?(surrenderSide==='enemy'):ehp<=0;let win,who;
  if(online){win=(mySide==='player')===playerWon;who=win?'VOC\u00ca VENCEU O COMBATE':'VOC\u00ca FOI DERROTADO'}
  else{win=playerWon;who=win?'A IA FOI DERROTADA':'VOC\u00ca FOI DERROTADO'}
  if(fellSide){who=fellSide==='player'?'VOC\u00ca CAIU NO BURACO':'A IA CAIU NO BURACO'}
  if(online&&fellSide)who=(fellSide===mySide?'VOC\u00ca CAIU NO BURACO':'O OPONENTE CAIU NO BURACO');if(surrenderSide){const sn=surrenderSide;if(online)who=(sn===mySide)?'VOC\u00ca SE RENDEU':'O OPONENTE SE RENDEU';else who=sn==='player'?'VOC\u00ca SE RENDEU':'A IA SE RENDEU'}
  if(online&&NET.wo)who='O OPONENTE SAIU \u00b7 VIT\u00d3RIA POR W.O.';if(online&&NET.woSelf)who='SUA CONEX\u00c3O CAIU';
    try{peRender(win,playerWon)}catch(e){logErr('pos-batalha',e)}
  endOverlay.className='endOverlay '+(win?'win':'lose')+' show';document.body.classList.add('endOn');endWho.textContent=who;
  try{progAward(win)}catch(e){logErr('progresso',e)}
  try{econAward(win)}catch(e){logErr('ouro',e)}
}
function hideEndScreen(){clearTimeout(endTimer);endShown=false;endOverlay.className='endOverlay';document.body.classList.remove('endOn')}
endAgain.addEventListener('click',()=>{if(online){rmRequest();return}hideEndScreen();matchToken++;sndStopAll();document.body.classList.remove('playing');game.classList.add('hidden');startPreBattle()});   // V25: nova partida = nova pré-batalha (novo sorteio de itens)
endChange.addEventListener('click',()=>{hideEndScreen();backSelect()});
const TURN_SECONDS=25;   // V25: duração de cada turno (segundos). Antes: 15
function showTurnIntro(side){stopTurnClock();turnNo++;try{progOnTurn(side)}catch(_){}turnIntro=true;turnOverlay.style.display=(online&&side!==mySide)?'none':'flex';if(online&&side!==mySide)showToast('Turno do oponente',1000);arenaTimer.textContent=TURN_SECONDS;setTimeout(()=>{turnOverlay.style.display='none';turnIntro=false;if(frozen[side==='player'?'player':'enemy'])showToast('\u2744 Você está CONGELADO: sem andar neste turno (ainda pode virar, mirar e atirar)',2600);else aimHintOnce(side);startTurnClock(side)},1100)}
function startTurnClock(side){stopTurnClock();if(side!=='player'&&!online)return;turnDeadline=performance.now()+TURN_SECONDS*1000;const tick=()=>{const left=Math.max(0,Math.ceil((turnDeadline-performance.now())/1000));arenaTimer.textContent=left;arenaTimer.style.color=left<=3?'#ff7676':'#fff3c4';if(left<=0){stopTurnClock();if(!online)timeoutTurn(side);else if(side===mySide){netAct({t:'timeout'});timeoutTurn(side)}}};tick();turnTimerHandle=setInterval(tick,100)}
function timeoutTurn(side){if(shot||turn!==side)return;resetAimUI();const wasCharging=charging;{const fr=turnEnded(side);if(fr&&fr.killed){turnFired=false;charging=false;chargePid=null;return}}turnFired=false;charging=false;chargePid=null;if(wasCharging){mFire.classList.remove('active');showToast('Tempo esgotado \u00b7 disparo cancelado',1800)}cancelAnimationFrame(raf);fire.classList.remove('active');attackMode='normal';stepsThisTurn=0;if(side==='player'){turn='enemy';update();if(online){status.textContent='Tempo esgotado';showTurnIntro('enemy')}else{status.textContent='Tempo esgotado · turno da IA';setTimeout(aiTurnBegin,700)}}else{turn='player';wind=+((gameRng()*4)-2).toFixed(1);update();status.textContent='Tempo esgotado';showTurnIntro('player')}}
function chooseMode(mode){if(mode==='online'){openOnlineLobby();return}online=false;mySide='player';gameRng=Math.random;NET.battleOn=false;selectionPhase='player';document.querySelectorAll('#selection .heroCard').forEach(c=>c.classList.remove('chosen-player','chosen-opponent'));modeScreen.classList.add('hidden');selection.classList.remove('hidden');selectTitle.textContent='ESCOLHA SEU PILOTO';selectSub.textContent='Aventureiro · montaria Véspera.'}
function markHeroChoice(h,role){document.querySelectorAll('#selection .heroCard').forEach(c=>c.classList.remove(role==='player'?'chosen-player':'chosen-opponent'));const card=document.querySelector('#selection .heroCard.'+heroKey(h));if(card)card.classList.add(role==='player'?'chosen-player':'chosen-opponent')}
function selectHero(h){h='Vespera';if(online){markHeroChoice(h,'player');onlinePickHero(h);return}if(selectionPhase==='player'){hero='Vespera';markHeroChoice('Vespera','player');selectionPhase='opponent';h='Vespera'}   // V83: a IA usa um herói sorteado
  enemyHero=h;markHeroChoice(h,'opponent');selectTitle.textContent='CARREGANDO BATALHA...';selectSub.textContent='Preparando cenário e personagens.';preloadAssets().then(()=>{if(assetFailures.length){selectTitle.textContent='ERRO AO CARREGAR IMAGENS';selectSub.textContent='Arquivos ausentes: '+assetFailures.join(', ');return}selection.classList.add('hidden');startPreBattle()})}
// V25: entra na arena (depois da pré-batalha)
function enterBattle(){const t=pbToken;(mapReadyP||Promise.resolve()).then(()=>{if(t===pbToken)enterBattleNow()})}   // V35: espera o mapa sorteado terminar de carregar
function enterBattleNow(){game.classList.remove('hidden');document.body.classList.add('playing');reset();status.textContent=online?'Partida online':'Sua vez · IA com precisão aproximada de 75%';startMatchIntro();NET.battleOn=online;if(!drawStarted){drawStarted=true;draw()}try{v46Enter()}catch(_){}}
function backSelect(){if(online)netLeave();matchToken++;pbClear();prebattle.classList.add('hidden');sndStopAll();document.body.classList.remove('playing');game.classList.add('hidden');selection.classList.add('hidden');modeScreen.classList.remove('hidden');selectionPhase='player';cancelAnimationFrame(raf)}
function reset(){try{v46Reset()}catch(_){}turnNo=0;debrisFx=[];dustFx=[];kFx=[];boomFx=[];quakeFx=[];burstFx=[];resetPose();initPlatforms();lyraTrail=[];turnFired=false;fellSide='';fallStart={player:0,enemy:0};stopTurnClock();hideEndScreen();gameOver=false;defeatFxTriggered=false;walkVis={player:null,enemy:null};arenaToast.classList.remove('show');px=135;ex=745;php=ehp=100;turn='player';shot=null;power=0;charging=false;aimPanel=false;aimDrag=null;bombs=[];bombRun=null;emoFx=[];bleed={player:0,enemy:0};setPower(0);facing=1;aimDir.player=1;aimDir.enemy=-1;damageFx=[];hitFx=[];hpBarUntil={player:0,enemy:0};craters=[];aimLock=false;lastAim.player=lastAim.enemy=null;lastImpact.player=lastImpact.enemy=null;terrainLayer=null;frozen={player:0,enemy:0};specialFx=[];poisonClouds=[];FOG.ends=0;FOG.last=-1;hitReact=null;shakeUntil=0;moveFxUntil=0;moveStart=0;moveBob=0;special=0;enemySpecial=0;attackMode='normal';aimGuideUntil=0;recoilStart=0;recoilPower=0;recoilShooter='';recoilAttack='normal';stepsThisTurn=0;aiMovingUntil=0;aiMoveStart=0;aiMoveFrom=ex;aiMoveTo=ex;enemyMoveFxUntil=0;enemyMoveStart=0;enemyFacing=-1;aiSpecial=0;lastSpecialAward={player:-1,enemy:-1};if(keepItemsOnce){keepItemsOnce=false;resetItemFx()}else drawItems();update();}
function windUI(){   // V77: atualiza o indicador de vento (direção, força, cor, velocidade das rajadas e medidor)
  const w=+wind||0,m=Math.abs(w),box=document.getElementById('hudWind');if(!box)return;
  const lv=m<.1?0:m<.8?1:m<1.4?2:m<1.8?3:4,words=['CALMO','BRISA','MODERADO','FORTE','TEMPESTADE'];
  arenaWind.textContent=m.toFixed(1);
  box.classList.toggle('neg',w<0);box.classList.toggle('calm',lv===0);
  box.classList.remove('l1','l2','l3','l4');box.classList.add('l'+Math.max(1,Math.min(4,lv||1)));
  box.style.setProperty('--wd',(2.4-Math.min(m,2)*.85).toFixed(2)+'s');
  document.getElementById('wgWord').textContent=words[lv];
  document.getElementById('wgFill').style.width=(Math.min(m,2)/2*50)+'%';
  box.setAttribute('aria-label','Vento '+(w<0?'para a esquerda':w>0?'para a direita':'calmo')+', '+m.toFixed(1)+' metros por segundo');
}
function update(){const activeSpecial=uiSide()==='enemy'?enemySpecial:special;specialBtn.disabled=activeSpecial<3;if(typeof mSpecial!=='undefined')mSpecial.disabled=activeSpecial<3;applyAttackUI();applyFaceUI();{const pa='imagens/av_'+heroKey(hero)+'.png',ea='imagens/av_'+heroKey(enemyHero)+'.png';if(!hudPAv.src.endsWith(pa))hudPAv.src=pa;if(!hudEAv.src.endsWith(ea))hudEAv.src=ea}hudPName.textContent=online?(mySide==='player'?'VOCÊ':'OPONENTE'):'VOCÊ';hudEName.textContent=online?(mySide==='enemy'?'VOCÊ':'OPONENTE'):'IA';hudPhp.textContent=php+'%';hudEhp.textContent=ehp+'%';hudPFill.style.width=php+'%';hudEFill.style.width=ehp+'%';windUI();if(typeof renderItemUI==='function')renderItemUI()}
// V61: removidas tank(), skinTank() e drawOpponent() (desenho antigo dos heróis no canvas principal; sem nenhuma chamada desde a V54.1).
let terrainLayer=null,terrainLayerHasImage=false,terrainCutCount=0;
function carveCrater(tc,c){
  tc.save();tc.globalCompositeOperation='source-atop';
  const g=tc.createRadialGradient(c.x,c.y,c.r*.92,c.x,c.y,c.r+11);
  g.addColorStop(0,'rgba(38,24,12,.85)');g.addColorStop(1,'rgba(38,24,12,0)');
  tc.fillStyle=g;tc.beginPath();tc.arc(c.x,c.y,c.r+11,0,Math.PI*2);tc.fill();tc.restore();
  tc.save();tc.globalCompositeOperation='destination-out';tc.beginPath();tc.arc(c.x,c.y,c.r,0,Math.PI*2);tc.fill();tc.restore();
}
function buildTerrainLayer(){
  const layer=document.createElement('canvas');layer.width=GM_W;layer.height=GM_H;const tc=layer.getContext('2d');
  const ready=groundImg.complete&&groundImg.naturalWidth>0;
  tc.imageSmoothingEnabled=true;tc.imageSmoothingQuality='high';
  if(ready){
    if(curMapId==='ceu'||curMapId==='caverna'){
      const original=MAPS[curMapId].chao;
      tc.drawImage(groundImg,CHAO.x,CHAO.y,CHAO.w,original.h);
      const extra=CHAO.h-original.h;
      if(extra>0)tc.drawImage(groundImg,0,groundImg.naturalHeight*.76,groundImg.naturalWidth,groundImg.naturalHeight*.24,CHAO.x,CHAO.y+original.h,CHAO.w,extra);
    }else tc.drawImage(groundImg,CHAO.x,CHAO.y,CHAO.w,CHAO.h);
  }
  else{tc.fillStyle='#5d7f38';tc.fillRect(CHAO.x,CHAO.y+30,CHAO.w,60)}
  GM=new Uint8Array(GM_W*GM_H);colTop=new Float32Array(GM_W+1);
  const bin=atob(CHAO.mask);
  for(let y=0;y<CHAO.h;y++){const gy=CHAO.y+y;if(gy<0||gy>=GM_H)continue;for(let x=0;x<CHAO.w;x++){const gx=CHAO.x+x;if(gx<0||gx>=GM_W)continue;const i=y*CHAO.w+x;GM[gy*GM_W+gx]=(bin.charCodeAt(i>>3)>>(7-(i&7)))&1}}
  // V56: a máscara da Selva agora é a própria linha de pisada (sem arbustos); o filtro da V55 foi removido.
  for(let x=0;x<GM_W;x++)colTop[x]=scanCol(x);colTop[GM_W]=colTop[GM_W-1];
  try{islandInit()}catch(e){logErr('ilhas',e)}
  for(const c of craters){if(c.col||c.chip)islandApplyClear(c,tc);else{carveCrater(tc,c);carveMask(c)}}
  terrainLayer=layer;terrainLayerHasImage=ready;terrainCutCount=craters.length;
}
// ===== V29: FRAGMENTOS NA DESTRUIÇÃO DO CENÁRIO =====
// Toda vez que um pedaço do chão (ou de uma ilha) é destruído, por QUALQUER tipo de disparo, ele se despedaça: pedaços recortados da PRÓPRIA textura do cenário
// (com a grama em cima) voam para fora e para cima, giram, caem com gravidade, quicam no chão e somem; mais uma nuvem de poeira.
const DEBRIS_GRAV=.22,DEBRIS_MAX=260;
function spawnChunks(src,solid,c,ox,oy,mult){
  // src = textura ANTES do corte | solid(lx,ly) = o ponto é sólido? | c = {x,y,r} da cratera (coordenadas do src) | ox,oy = posição do src no cenário
  try{
    const R=c.r,pad=Math.ceil(R+4),bx=Math.max(0,Math.floor(c.x-pad)),by=Math.max(0,Math.floor(c.y-pad)),bw=Math.min(src.width-bx,pad*2),bh=Math.min(src.height-by,pad*2);
    if(bw<4||bh<4)return;
    const snap=document.createElement('canvas');snap.width=bw;snap.height=bh;snap.getContext('2d').drawImage(src,bx,by,bw,bh,0,0,bw,bh);
    const Rn=Math.random,now=performance.now(),n=Math.round((9+R*.5)*(mult||1));let made=0;
    for(let t=0;t<n*5&&made<n;t++){
      const a=Rn()*Math.PI*2,d=Math.sqrt(Rn())*R,lx=c.x+Math.cos(a)*d,ly=c.y+Math.sin(a)*d;
      if(!solid(Math.floor(lx),Math.floor(ly)))continue;
      const sz0=R*(.22+Rn()*.34),k=5+((Rn()*3)|0),off=Rn()*6.28,pts=[];
      for(let i=0;i<k;i++){const ang=off+i/k*6.283+(Rn()-.5)*.5,rr=sz0*(.62+Rn()*.38);pts.push([Math.cos(ang)*rr,Math.sin(ang)*rr])}
      const sz=Math.ceil(sz0*2+4),fc=document.createElement('canvas');fc.width=fc.height=sz;const g=fc.getContext('2d');
      g.translate(sz/2,sz/2);g.beginPath();pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();
      g.save();g.clip();g.drawImage(snap,-(lx-bx),-(ly-by));g.restore();
      g.globalCompositeOperation='source-atop';g.lineWidth=1.3;g.lineJoin='round';g.strokeStyle='rgba(38,22,10,.7)';g.stroke();   // contorno só sobre pixels sólidos (sem borda no ar)
      const dx=lx-c.x,dy=ly-c.y,dist=Math.max(1,Math.hypot(dx,dy)),sp=1.4+Rn()*3.4;
      debrisFx.push({img:fc,sz,s:sz0,x:lx+ox,y:ly+oy,vx:dx/dist*sp+(Rn()-.5),vy:dy/dist*sp*.7-(2.4+Rn()*3.2),rot:Rn()*6.28,vr:(Rn()-.5)*.34,start:now,life:1500+Rn()*900,bounces:0,rest:false});made++;
    }
    if(debrisFx.length>DEBRIS_MAX)debrisFx.splice(0,debrisFx.length-DEBRIS_MAX);
  }catch(_){}
}
function spawnDust(x,y,r){
  const Rn=Math.random,now=performance.now();
  for(let i=0;i<7;i++)dustFx.push({x:x+(Rn()-.5)*r*1.2,y:y+(Rn()-.5)*r*.6,vx:(Rn()-.5)*.7,vy:-(.25+Rn()*.8),r0:r*.25,r1:r*(.8+Rn()*.5),start:now,life:600+Rn()*450});
  if(dustFx.length>60)dustFx.splice(0,dustFx.length-60);
}
function spawnTerrainDebris(c){   // chamado ANTES de a cratera ser cortada do chão
  if(terrainLayer&&GM)spawnChunks(terrainLayer,(lx,ly)=>lx>=0&&ly>=0&&lx<GM_W&&ly<GM_H&&GM[ly*GM_W+lx],c,0,0,1);
  spawnDust(c.x,c.y,c.r);
}
function drawDebrisFx(){
  if(!fxCx)return;const g=fxCx,now=performance.now(),f=Math.min(3,Math.max(.2,debrisLast?(now-debrisLast)/16.667:1));debrisLast=now;
  if(dustFx.length){
    dustFx=dustFx.filter(d=>now-d.start<d.life);
    for(const d of dustFx){const e=(now-d.start)/16.667,u=(now-d.start)/d.life,x=d.x+d.vx*e,y=d.y+d.vy*e,r=d.r0+(d.r1-d.r0)*Math.sqrt(u),a=(1-u)*.5,gr=g.createRadialGradient(x,y,0,x,y,r);
      gr.addColorStop(0,'rgba(150,115,75,'+a.toFixed(3)+')');gr.addColorStop(1,'rgba(150,115,75,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,6.2832);g.fill()}
  }
  if(!debrisFx.length)return;
  const alive=[];
  for(const q of debrisFx){
    const age=now-q.start;if(age>q.life||q.y>560)continue;
    if(!q.rest){
      q.x+=q.vx*f;q.y+=q.vy*f;q.vy+=DEBRIS_GRAV*f;q.rot+=q.vr*f;
      if(q.vy>0){const gy=(q.x>=0&&q.x<=900)?ground(q.x):9999;
        if(gy<9000&&q.y+q.s*.45>=gy){q.y=gy-q.s*.45;q.vy=-q.vy*.3;q.vx*=.55;q.vr*=.5;q.bounces++;q.life=Math.min(q.life,age+(q.bounces>=2?500:900));if(q.bounces>=2){q.rest=true;q.vx=q.vy=q.vr=0}}}
    }
    const al=Math.min(1,(q.life-age)/350);
    g.save();g.globalAlpha=al;g.translate(q.x,q.y);g.rotate(q.rot);g.drawImage(q.img,-q.sz/2,-q.sz/2);g.restore();
    alive.push(q);
  }
  debrisFx=alive;
}
function addCrater(x,y,power=1,rOverride=0){
  const r=rOverride>0?rOverride:Math.max(26*CHAR_SCALE,Math.min(66*CHAR_SCALE,36*CHAR_SCALE*power)),cx0=Math.max(r*.5,Math.min(900-r*.5,x));
  const c={x:cx0,y:Math.min(470,y),r};spawnTerrainDebris(c);craters.push(c);
  if(!terrainLayer)buildTerrainLayer();
  else{carveCrater(terrainLayer.getContext('2d'),c);carveMask(c);terrainCutCount=craters.length}
}
function drawTerrainLayer(){
  const ready=groundImg.complete&&groundImg.naturalWidth>0;
  if(!terrainLayer||terrainCutCount!==craters.length||(ready&&!terrainLayerHasImage))buildTerrainLayer();
  cx.drawImage(terrainLayer,0,0);
}
// ===== V16: ilhas flutuantes (terreno destrutível no AR, estilo Gunbound) =====
// Cada ilha é um terreno independente: imagem + máscara de colisão + buracos próprios. Tiros batem nela (atrapalham a mira) e abrem buracos até ela sumir.
// Posição (cx,cy = centro, w = largura em px do jogo 900x470). Para ter jogadores EM CIMA no futuro, use platformTopY(p,x) como o "chão" da coluna x.
let PLATFORM_DEFS=[];   // V35: plataformas/obstáculos do mapa em uso
const PLATFORM_ALPHA=110,PLATFORM_DEAD_RATIO=.04,PLATFORM_CRATER=1.3;   // PLATFORM_CRATER: tamanho do buraco na ilha em relação à cratera do chão (menor = mais tiros p/ destruir)
let platforms=[],rockFx=[];
function decodeMask(m,w,h){   // V35: máscara de 1 bit embutida de qualquer plataforma/obstáculo (igual nos dois aparelhos)
  const a=new Uint8Array(w*h);if(m.w!==w||m.h!==h)return a.fill(255);
  const bin=atob(m.b64);for(let i=0;i<w*h;i++)a[i]=((bin.charCodeAt(i>>3)>>(7-(i&7)))&1)?255:0;return a;
}
function buildPlatform(def){
  const img=def.img,w=Math.round(def.w),h=def.mask?def.mask.h:Math.round(def.w*img.naturalHeight/img.naturalWidth);
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(img,0,0,w,h);
  let alpha=new Uint8Array(w*h),fromImage=true;
  if(def.mask){fromImage=false;alpha=decodeMask(def.mask,w,h)}else try{const d=g.getImageData(0,0,w,h).data;for(let i=0;i<w*h;i++)alpha[i]=d[i*4+3]}catch(e){fromImage=false;alpha.fill(255)}
  let solid=0;for(let i=0;i<alpha.length;i++)if(alpha[i]>PLATFORM_ALPHA)solid++;
  return{id:def.id,x:Math.round(def.cx-w/2),y:Math.round(def.cy-h/2),w,h,canvas:c,alpha,solid,solid0:solid,dead:false,fromImage,behind:!!def.behind,obstacle:!!def.obstacle,craterK:def.craterK||1,deadRatio:def.deadRatio||0};
}
function initPlatforms(){const ready=PLATFORM_DEFS.every(def=>{const img=def.img;return !!(img&&img.complete&&img.naturalWidth>0)});platforms=ready?PLATFORM_DEFS.map(buildPlatform):[];rockFx=[]}
function drawPlatforms(behind){for(const p of platforms)if(!p.dead&&!!p.behind===!!behind)cx.drawImage(p.canvas,p.x,p.y)}   // V35: behind=true desenha antes do piso (o piso fica na frente da base do pilar)
function platSolid(x,y){for(const p of platforms){if(p.dead)continue;const lx=Math.floor(x-p.x),ly=Math.floor(y-p.y);if(lx>=0&&ly>=0&&lx<p.w&&ly<p.h&&p.alpha[ly*p.w+lx]>PLATFORM_ALPHA)return p}return null}
function platformImpactOnSegment(x0,y0,x1,y1){
  if(!platforms.length)return null;
  const rr=Math.min(((shot&&shot.radius)||3)*.5,7),dx=x1-x0,dy=y1-y0,steps=Math.max(2,Math.ceil(Math.hypot(dx,dy)));
  for(let i=0;i<=steps;i++){
    const t=i/steps,x=x0+dx*t,y=y0+dy*t;
    const p=platSolid(x,y)||(rr>1&&(platSolid(x+rr,y)||platSolid(x-rr,y)||platSolid(x,y+rr)||platSolid(x,y-rr)));
    if(p)return{x,y,t,plat:p};
  }
  return null;
}
function spawnRockFx(x,y,n){
  const R=Math.random,S=CHAR_SCALE,now=performance.now(),cols=['#6b4f35','#8a6a45','#5f8a3a','#7d8a96','#a98b63'];
  for(let i=0;i<n;i++){const a=-Math.PI/2+(R()-.5)*Math.PI*1.9;rockFx.push({x:x+(R()-.5)*10,y:y+(R()-.5)*10,vx:Math.cos(a)*(1+R()*3.2),vy:Math.sin(a)*(1+R()*3.2)-.4,size:(2.5+R()*4)*S*1.3,rot:R()*6.28,vr:(R()-.5)*.4,col:cols[(R()*cols.length)|0],start:now,life:700+R()*600})}
  if(rockFx.length>160)rockFx.splice(0,rockFx.length-160);
}
function drawRockFx(){
  if(!fxCx||!rockFx.length)return;const g=fxCx,now=performance.now();rockFx=rockFx.filter(q=>now-q.start<q.life);
  for(const q of rockFx){const k=(now-q.start)/16.667,u=(now-q.start)/q.life;g.save();g.globalAlpha=1-Math.max(0,(u-.6)/.4);g.translate(q.x+q.vx*k,q.y+q.vy*k+.5*.06*k*k);g.rotate(q.rot+q.vr*k);g.fillStyle=q.col;g.fillRect(-q.size/2,-q.size/2,q.size,q.size*.8);g.restore()}
}
// IA: a trajetória real (mesma física do disparo) deste candidato bate numa ilha ANTES de chão/personagem?
function aiPathHitsPlatform(c){
  if(!platforms.length)return false;
  const S=CHAR_SCALE,a=c.angle*Math.PI/180,str=1.8+c.power*.078,pr={player:false};
  const mo=muzOff(enemyHero);let x=ex-mo.dx,y=ground(ex)-mo.dy,vx=-Math.cos(a)*str,vy=-Math.sin(a)*str;
  for(let i=0;i<500;i++){
    const x1=x+vx,y1=y+vy,pi=platformImpactOnSegment(x,y,x1,y1),gi=terrainImpactOnSegment(x,y,x1,y1),ci=projectileCharacterImpact(pr,x,y,x1,y1);
    if(pi&&(!gi||pi.t<gi.t)&&(!ci||pi.t<ci.t))return true;
    if(gi||ci)return false;
    x=x1;y=y1;vx+=wind*.004;vy+=.115;if(x<0||x>900||y>520)break;
  }
  return false;
}
// Tiro que acerta a ilha: abre um buraco (mesmo tamanho da cratera do chão). Quando sobra quase nada, a ilha some.
function damagePlatform(p,x,y,special){
  const S=CHAR_SCALE,power=special?1.55:1,r=Math.max(26*S,Math.min(66*S,36*S*power))*PLATFORM_CRATER*(p.craterK||1),c={x:x-p.x,y:y-p.y,r};
  spawnChunks(p.canvas,(lx,ly)=>lx>=0&&ly>=0&&lx<p.w&&ly<p.h&&p.alpha[ly*p.w+lx]>PLATFORM_ALPHA,c,p.x,p.y,1);spawnDust(x,y,r);   // V29: fragmentos da ilha
  carveCrater(p.canvas.getContext('2d'),c);
  const x0=Math.max(0,Math.floor(c.x-r)),x1=Math.min(p.w-1,Math.ceil(c.x+r)),y0=Math.max(0,Math.floor(c.y-r)),y1=Math.min(p.h-1,Math.ceil(c.y+r));
  for(let yy=y0;yy<=y1;yy++)for(let xx=x0;xx<=x1;xx++){const dx=xx+.5-c.x,dy=yy+.5-c.y;if(dx*dx+dy*dy<=r*r){const i=yy*p.w+xx;if(p.alpha[i]>PLATFORM_ALPHA)p.solid--;p.alpha[i]=0}}
  spawnRockFx(x,y,special?18:10);
  if(p.solid<=p.solid0*(p.deadRatio||PLATFORM_DEAD_RATIO)){
    p.dead=true;
    if(p.obstacle){   // V35: o pilar DESABA: estilhaços em 4 alturas, poeira e tremor
      const sol=(lx,ly)=>lx>=0&&ly>=0&&lx<p.w&&ly<p.h&&p.alpha[ly*p.w+lx]>PLATFORM_ALPHA;
      for(const f of [.12,.35,.58,.82])spawnChunks(p.canvas,sol,{x:p.w/2,y:p.h*f,r:Math.max(14,p.w*.55)},p.x,p.y,1.6);
      spawnDust(p.x+p.w/2,p.y+p.h-8,p.w*1.1);spawnRockFx(p.x+p.w/2,p.y+p.h/2,30);
      const nw=performance.now();shakeDur=420;shakeAmp=6;shakeUntil=nw+420;
    }else spawnRockFx(p.x+p.w/2,p.y+p.h/2,24);
  }
}

// ===================================================================================================================
// V35: CAMPOS DE BATALHA. Cada mapa = fundo (uma imagem alta: cenário + céu) + piso destrutível (imagem + máscara embutida) + plataformas/obstáculos.
// O mapa é SORTEADO na pré-batalha com o mesmo gerador (gameRng) dos itens: no online os dois aparelhos sorteiam o mesmo mapa.
// Para criar um mapa novo: acrescente uma entrada em MAPS (bg, floor, chao{x,y,w,h,mask}, plats, skyTop, weight). 'weight' recebe os dois personagens.
// ===================================================================================================================
const MIRAMO_FLOOR_MASK='AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/PwAAAAAAAH//////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/////AAAAAAAAAAAAAf/////////////AAAAH////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////////////gAAf/////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///////////////////////////////////+AB///////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////////////////////////////gH///////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////////////////////wH///////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/////////////////////////////////////4P////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/////////////////////////////////////8P////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////////////////////////////////////8f/////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH//////////////////////////////////////+f/////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//////////////////////////////////////+//////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////////////////////////////////////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH///////////////////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////////////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf///////////////////////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////////////////////////////////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/////////////////////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/////////////////////////////////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/////////////////////////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//////////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//////////////////////////////////////////f////////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/////////////////////////////////////////+f////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/////////////////////////////////////////+f////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////////////////////////////////////////+f////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///////////////////////////////////////////+//////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH///////////////////////////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf///////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD////////////////////////////////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/////////////////////////////////////////////////////////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//////////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////////////////////////////////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf///////////////////////////////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/////////////////////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////////////////////////////////////////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB////////////////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH////////////////////////////////////////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/////////////////////////////////////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/////////////////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///////////////////////////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////////////////////////////////////////////////////////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf///////////////////////////////////////////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////////////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/////////////////////////////////////////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/////////////////////////////////////////////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//////////////////////////////////////////////////////////////////////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///////////////////////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH////////////////////////////////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////////////////////////////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////////////////////////////////////////////////////////////////////////////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//////////////////////////////////////////////////////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////////////////////////////////////////////////////////////////////////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////////////////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/////////////////////////////////////////////////////////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//////////////////////////////////////////////////////////////////////////////////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///////////////////////////////////////////////////////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH///////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf////////////////////////////////////////////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////////////////////////////////////////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////////////////////////////////////////////////f/////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH//////////////////////////////////////////////////////////+f//////////////////////////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//////////////////////////////////////////////////////////+f//////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAB////////////////////////////////////////////////////////////f///////////////////////////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAH////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAA///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAP///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAA+H//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAAAAAAv//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+AAAAAAAAAAAAf////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAP///wD////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AD//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+f///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+f///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+f///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+P///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8P///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4P///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8f///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8f///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8f///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8f///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+f///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8f///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8f///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8P///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4P///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4H///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4H///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4H///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4H///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wH///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wD///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////gD///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////gB///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AA//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+AA//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAf/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4AAP/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wAAH/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AAAB////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAf///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////gAAAAP//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAD//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////gAAAAAB//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AAAAAAAf////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+AAAAAAAP////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAP////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wAAAAAAAP////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////gAAAAAAAH///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+AAAAAAAAH///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAH///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wAAAAAAAAD/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AD///gAAAAAAAAD/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////gAAP/+AAAAAAAAAD////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4AAAA/wAAAAAAAAAB////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////gAAAAAAAAAAAAAAAA///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAP//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAH/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAB////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAf///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAH///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAB///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAA///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAf//+H/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAH//4Af////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAD//gAP////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAA/+AAP////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAPwAAH///////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAH/////////////////////////////////////////////////////////////////////////////////wAP///////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////////////////////////////////////////////////////////////////AAP//////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//////////////////8B////////////////////////////////////////////////////////////wAAP/////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB////////////////4AAB////////////////////////////////////////////////////////////gAAO//////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////gAAH////////////////////////////////////////////////////////////AAAOf/////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//////////////8AAAP////3//////////////////////////////////////////////////////8AAAOP////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////wAAAP////x//////////////////////////////////////////////////////wAAAMH////////////////gD//////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH//////////////AAAAP////wf/////////////////////////////////////////////////////gAAAAD///////////////8AB//////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/////////////+AAAAP////wP////////////////////////////////////////////////////+AAAAAB///////////////gAB/////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////8AAAAP////wD////////////////////////////////////////////////////8AAAAAAP/////////////+AAA/////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////4AAAAP////wA////////////////////////////////////////////////////4AAAAAAH/////////////8AAAf////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD////////////wAAAAP////gAf///////////////////////////////////////////////////wAAAAAAH/////////////4AAAD////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////gAAAAP////gAP/+A////////////////////////////////////////////////gAAAAAAH/////////////wAAAAP//wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////gAAAAP////gAD/wAP///+P/////7////////////////////D///P///x/5/////AAAAAAAHz/H//////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/////////+AAAAAP////gAA4AAB///AA////+B///////4///////////4Af/4P///wfAP///8AAAAAAAHxwB//////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH///////8AAAAAP////gAAAAAAf/8AAP///8AP/n////AD//////////gAD/wP///gAAH///wAAAAAAAHwAAf////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////wAAAAAH////gAAAAAAP/4AAD///4AH+A///gAA/////////+AAA/AP///gAAD///gAAAAAAAHwAAP/8P/////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///////AAAAAAD////AAAAAAAB/AAAA///wABwAP/+AAAP////////4AAAAAP///gAAA//+AAAAAAAAHwAAD/AB/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////8AAAAAAAP//4AAAAAAAAcAAAAP//wAAAAH/wAAAD////////gAAAAAP///gAAAf/8AAAAAAAAHwAAAAAAf///+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/////wAAAAAAAAAAAAAAAAAAAAAAAAH/34AAAAB/AAAAB////////AAAAAAP///gAAAH/4AAAAAAAAPwAAAAAAH///8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////gAAAAAAAAAAAAAAAAAAAAAAAAA/H4AAAAAcAAAAA///////+AAAAAAH///gAAAD/wAAAAAAAAP4AAAAAAD///4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH//+AAAAAAAAAAAAAAAAAAAAAAAAAAAH4AAAAAAAAAAA///////4AAAAAAH///gAAAA/AAAAAAAAAP4AAAAAAA///wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//8AAAAAAAAAAAAAAAAAAAAAAAAAAAH4AAAAAAAAAAAf//////gAAAAAAB//+AAAAAEAAAAAAAAAf4AAAAAAAf//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//wAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAH/////+AAAAAAAAP/gAAAAAAAAAAAAAAAf4AAAAAAAH/+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/AAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAD/////8AAAAAAAAAAAAAAAAAAAAAAAAAAf8AAAAAAAB/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAB/////wAAAAAAAAAAAAAAAAAAAAAAAAAAf8AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAA//A//gAAAAAAAAAAAAAAAAAAAAAAAAAAf8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAAf4AH+AAAAAAAAAAAAAAAAAAAAAAAAAAAf8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAAGAAA4AAAAAAAAAAAAAAAAAAAAAAAAAAAf8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
const MIRAMO_PILLAR_MASK={w:54,h:180,b64:'AAH///8AAAAP///+AAAAP///+AAAAP///+AAAAf///+AAAAf////AAD///////4H///////8H///////8H///////8H///////8H///////8H///////8D///////4B///////wB///////wB///////wB///////wB///////wB///////wB///////wB///////wB///////wB///////wA///////gA///////gA///////gA///////gA///////gA///////gA///////gA///////gA///////gA///////gA///////gA///////gA///////gA///////gA///////gA///////gA///////gA///////wAf//////4Af//////4Af//////4Af//////4Af//////wAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////wAf//////4Af//////4Af//////4Af//////4Af//////wA///////gA///////gA///////gA///////gA///////gA///////gA///////gA///////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gA///////gA///////gA///////gA///////gA///////gA///////gA///////gA///////wAf//////4Af//////4Af//////4Af//////4Af//////wAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////gAf//////AAf//////AAf/////+AAf/////+AAf/////+AAf/////+AAf/////+AAf/////+AAf/////+AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AA///////AB///////gD///////wD///////wD///////wH///////4P///////8f///////+f///////+f///////+/////////////////////////////////////////////f///////+'};
const CAVERNA_FLOOR_MASK='AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/x8AAAAAAAA//////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAH/////8AAAAAB///////AAAAAAP/gAAAAAAAD/////4AAAAAAAAAAAAAAAAAAAAAAAAA//////////4f///4AAAAAAAAAAH+AAAH8AAAAPgAAH//////AAAAAAAewAAAAAAD///////AAAAA////////P//wB////Af/////////////////gf/8A////gP+P///8Dv/////////////////AB/H/x//h///8AP//8AP/////////////wAB//////wAAD8////////gAAB////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AB/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+Af/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+D//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8f//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////f//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////9///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////n//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+f//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////j//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8P//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////w///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////B//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8H//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////gf/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+B//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4H//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////gP/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8A//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wD//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AP/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4Af/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AAf////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4AA/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AAB3//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+YAAAP//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wAAAA///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AAAAB//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4AAAAD//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////gAAAAP/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAf/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wAAAAB/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+AAAAAD/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4AAAAAP/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AEAAAAf////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8A4AAwB/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wHgAHgH////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+A/AAfAP////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wH8AB+Af////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////A/wAH8A////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4D/AAf4Bz//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////PAf4AB/gCH/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4YB/gAH/AAP/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////gAH+AAf8AA/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AA/4AB/wAB/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wAD/gAD/AAH///////////////3//////////////////////8Af////////////////////////////8f///////////////H///////////////////x/////////////+AAP+AAP+AAP//////////////wB//////////////////////gAD///////////////////////////8AP////8AD///////wP//////////////////8A/////////////4AA/wAA/4AA//////////////4AD///////////////+D////wAAD//+B//////wP/////////////j+AAH///+AAA/4////+AP////////////////wPAAf////////////gAD/AAD/gAD///////////P/8AAH///////////////gD///8AAAH//AB/////8Af////////////8AAAAH///wAAAAB////gAPw//////////////+AAAAf///////////8AAP8AAP+AAH//////////wH/AAAP//////////////4AH//+AAAAP/gAD////8AA/////////////AAAAAH//+AAAAAD///8AAAA//////////////gAAAAf///////////wAA/gAAf4AAf/////////+AHgAAAf/////////////+AAP//gAAAAP4AAH////AAB////////////4AAAAAD//gAAAAAH///AAAAB/////////////8AAAAAB//////////+AQD+AAB/gAA//////////gAAAAAA//////////////gAAf/4AAAAAIAAAP///gAAB///////////+AAAAAAB/4AAAAAAH//wAAAAD/////////////gAAAAAD//////////4DgPwAAD+AAD///7////78AAAAAAB//////////8H/4AAAf8AAAAAAAAAAP//gAAAD///////////wAAAAAAAeAAAAAAAP/8AAAAAD////////////4AAAAAAD//////f///AfA+AAAH4AAH///H////HgAAAAAAB/5///////+AH+AAAAeAAAAAAAAAAAf/wAAAAD//////////+AAAAAAAAAAAAAAAAP/AAAAAAD/AP////////+AAAAAAAHg////4///4D8DgAAAPgAAP//4H///4AAAAAAAAD8A///////gADgAAAAAAAAAAAAAAAAfwAAAAAH//////////wAAAAAAAAAAAAAAAAfgAAAAAADgAf////////wAAAAAAAEB////h///AfwEAAAA+AYAP//gP///AAAAAAAAACAAf/////4AAAAAAAAAAAAAAAAAAAAQAAAAAAEB////////4AAAAAAAAAAAAAAAAAYAAAAAAAAAAf///////8AAAAAAAAAH///8B//4D/AAAAAAwDwA//8A///4AAAAAAAAAAAA//////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/////8AAAAAAAAAAAP///gD//AP8AAAAAAAPgB//gB///AAAAAAAAAAAAA/////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf////+AAAAAAAAAAAA///8AP/8A/wAAAAAAB/AH/8AD//4AAAAAAAAAAAAB////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////gAAAAAAAAAAAB///wA//wH/AAAAAAAH+Af/wAH//AAAAAAAAAAAAAB////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////4AAAAAAAAAAAAD//+AB/+Af8AAAAAAAf8A/+AAP/4AAAAAAAAAAAAAD///4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB////AAAAAAAAAAAAAH//gAD/4B/wAAAAAAD/wD/4AAf/AAAAAAAAAAAAAAH///AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///4AAAAAAAAAAAAAP/+AAP/gH/AAAAAAAP/gP/AAA/4AAAAAAAAAAAAAAf//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH///AAAAAAAAAAAAAAP/wAAf8Af8AAAAAAA/+Af4AAB/AAAAAAAAAAAAAAB///wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf///gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//4AAAAAAAAAAAAAAf+AAA/wB/gAAAAAAD/4B/gAAD4AAAAAAAAAAAAAAH///AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///gAAAAAAAAAAAAAA/wAAD+AH+AAAAAAAP/gD8AAAHAAAAAAAAAAAAAAAf//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH//+AAAAAAAAAAAAAAB/AAAH4Af4AAAAAAA/+AHwAAAAAAAAAAAAAAAAAAA///wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//4AAAAAAAAAAAAAAD4AAAfAB/AAAAAAAB/4AOAAAAAAAAAAAAAAAAAAAD///AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///gAAAAAAAAAAAAAAHAAAA4AH4AAAAAAAH/gAQAAAAAAAAAAAAAAAAAAAP//4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH//+AAAAAAAAAAAAAAAAAAAAAAfgAAAAAAAf+AAAAAAAAAAAAAAAAAAAAAA///gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH///AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//4AAAAAAAAAAAAAAAAAAAAAA8AAAAAAAA/4AAAAAAAAAAAAAAAAAAAAAD//+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///gAAAAAAAAAAAAAAAAAAAAABgAAAAAAAD/gAAAAAAAAAAAAAAAAAAAAAP//4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH+AAAAAAAAAAAAAAAAAAAAAAf//gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH//+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf4AAAAAAAAAAAAAAAAAAAAAB//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/gAAAAAAAAAAAAAAAAAAAAAH//wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD+AAAAAAAAAAAAAAAAAAAAAAP/+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH//+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH//gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH4AAAAAAAAAAAAAAAAAAAAAAf/4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPgAAAAAAAAAAAAAAAAAAAAAB//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcAAAAAAAAAAAAAAAAAAAAAAD/4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAAAAH+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH//wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';
const CAVERNA_DOLMEN_MASK={w:150,h:115,b64:'AAAAAAAAAAAAAAB/4AAAAAAAAAAAAAAAAAAAAAAf/+AAAAAAAAAAAAAAAAAAAAP////wAAAAAAAAAAAA/+AAAA//////+P/gAAAAAAAAD//AAAP/////////4AAAAAAAAH//gB///////////8AAAAAAAAH///////////////+AAAAAAAA/////////////////wAAAAAB///////////////////wAAAAP///////////////////+AAAA/////////////////////gAAB/////////////////////wAAB/////////////////////4AAH/////////////////////+AAP//////////////////////gAf//////////////////////wB///////////////////////wD///////////////////////4D///////////////////////4H///////////////////////8H///////////////////////8H///////////////////////8H///////////////////////8P///////////////////////8P///////////////////////8P///////////////////////+P///////////////////////+P///////////////////////+P///////////////////////8H///////////////////////4D///////////////////////4D///////////////////////wA///////////////////////AAH/////////////////////8AAD/////////////////////4AAB//////w/gAAHH/B//////wAAA//////AAAAAAAAA//////AAAAP////+AAAAAAAAAP////8AAAAP////+AAAAAAAAAf////8AAAAf////+AAAAAAAAAf////+AAAAf////+AAAAAAAAAf////+AAAA/////+AAAAAAAAAf/////AAAA/////+AAAAAAAAAf/////AAAA/////+AAAAAAAAAf/////gAAA/////+AAAAAAAAAf/////gAAB/////+AAAAAAAAAf/////gAAB/////+AAAAAAAAAf/////gAAB/////8AAAAAAAAAf/////gAAB/////8AAAAAAAAAf/////gAAB/////+AAAAAAAAAf/////wAAB/////+AAAAAAAAAf/////wAAA/////+AAAAAAAAA//////gAAB/////+AAAAAAAAA//////gAAB/////+AAAAAAAAA//////gAAB/////+AAAAAAAAA//////gAAD/////+AAAAAAAAA//////gAAD//////AAAAAAAAA//////gAAD//////AAAAAAAAAf/////wAAH//////AAAAAAAAAf/////wAAH/////+AAAAAAAAAf/////wAAH/////+AAAAAAAAAf/////4AAH/////+AAAAAAAAAP/////4AAH/////+AAAAAAAAAP/////4AAH/////8AAAAAAAAAP/////8AAH/////+AAAAAAAAAP/////4AAP/////+AAAAAAAAAP/////4AAH/////+AAAAAAAAAP/////4AAH//////AAAAAAAAAf/////4AAH//////AAAAAAAAAf/////4AAD//////AAAAAAAAAf/////4AAD//////AAAAAAAAA//////4AAD//////AAAAAAAAA//////4AAH//////AAAAAAAAA//////4AAP//////AAAAAAAAA//////8AAf//////AAAAAAAAA///////AAf/////+AAAAAAAAA///////AA//////+AAAAAAAAA///////AB//////+AAAAAAAAA///////gB//////+AAAAAAAAA///////gB///////AAAAAAAAA///////wD///////AAAAAAAAAf//////wD///////AAAAAAAAAf//////wD///////AAAAAAAAAf//////wD///////AAAAAAAAAf//////wD///////AAAAAAAAAf//////wD///////AAAAAAAAAf//////wD///////gAAAAAAAAf//////wD///////gAAAAAAAA///////wD///////gAAAAAAAA///////4H///////gAAAAAAAB///////4H///////gAAAAAAAB///////4D///////gAAAAAAAB///////4D///////AAAAAAAAB///////4D///////AAAAAAAAB///////4D///////AAAAAAAAB///////4D///////AAAAAAAAB///////wD///////AAAAAAAAB///////wH///////AAAAAAAAB///////4H///////AAAAAAAAB///////4H///////AAAAAAAAB///////4H///////gAAAAAAAB///////4f///////wAAAAAAAD///////+f///////wAAAAAAAD///////+f///////wAAAAAAAD///////+f///////wAAAAAAAD///////+f///////wAAAAAAAD///////+f///////wAAAAAAAD///////+f///////wAAAAAAAD///////+f///////wAAAAAAAD///////+f///////wAAAAAAAD///////+f///////wAAAAAAAD///////+////////4AAAAAAAH////////////////4AAAAAAAH////////////////4AAAAAAAH////////////////4AAAAAAAH////////A'};
const SELVA_FLOOR_MASK='AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf///////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf///////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/+AAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///wAAAAAD////AAAAAAAAAAAAAAAAH/////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//////gAAB//////wAAAAAAAAAAAAAAP/////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////D////////wAAAAAAAAAAAAAP//////////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///////////////////gAAAAAAAAAAAAf//////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH///////////////////+AAAAAAAAAAAAf//////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf////////////////////4AAAAAAAAAAAf///////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////+AAAAAAAAAAAf///////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//////////////////////wAAAAAAAAAAP//////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////////////8AAAAAAAAAAP///////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD////////////////////////////AAAAAAAAAAP////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf////////////////////////////4AAAAAAAAAP/////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//////////////////////////////AAAAAAAAAP/////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////////wAAAAAAAAP//////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////////////////AAAAAAACP////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD////////////////////////////////////wAACGf////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/////////////////////////////////////AACGP/////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////////////////////////////////////wAACP/////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH//////////////////////////////////////8AMAP//////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//////////////////////////////////////+A8AP//////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB////////////////////////////////////////h8AH///////////////////////////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH////////////////////////////////////////x8AH///////////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf////////////////////////////////////////98AH////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/+AAAAAD//////////////////////////////////////////wAH////////////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///+AAAAP//////////////////////////////////////////AAH/////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/////AAB//////////////////////////////////////////+AAD/////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///////////////////////////////////////////////////+AAD//////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////////////////////////////////////////+AAB//////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////////////////////////////////////8AAB///////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAD////////////////////////////////////////////////////8AAB///////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////////////////////////////////////////////8AAB////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////////////////////////////////////8AAA////////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAH/////////////////////////////////////////////////////4AAA/////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAf/////////////////////////////////////////////////////4AAAf////////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAB//////////////////////////////////////////////////////wAAAf/////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAH//////////////////////////////////////////////////////wAAAP//////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAf//////////////////////////////////////////////////////gAAAP//////////////////////////////////////////////////////////////4AAAAAAAAAAAAAAAAAAAAAD///////////////////////////////////////////////////////gAAAH//////////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAAAAAAAP///////////////////////////////////////////////////////AAAAH///////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAD////////////////////////////////////////////////////////AAAAD///////////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAA////////////////////////////////////////////////////////+AAAAB////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAf////////////////////////////////////////////////////////8AAAAA////////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAP/////////////////////////////////////////////////////////4AAAAAf///////////////////////////////////////////////////////////////+AAAAAAAAAAAAAAAD//////////////////////////////////////////////////////////wAAAAAP////////////////////////////////////////////////////////////////4AAAAAAAAAAAAAA///////////////////////////////////////////////////////////AAAAAAD/////////////////////////////////////////////////////////////////4AAAAAAAAAAAAP//////////////////////////////////////////////////////////8AAAAAAB///////////////////////////////////////////////////////////////////////AAAAAAD///////////////////////////////////////////////////////////wAAAAAAAf///////////////////////////////////////////////////////////////////////gAAAD////////////////////////////////////////////////////////////gAAAAAAAH////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////gAAAAAAAB////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AAAAAAAAA////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AAAAAAAAAf//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+AAAAAAAAAf//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+AAAAAAAAAP//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAAH//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAAH//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAAD//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAB//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAA//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wAAAAAAAAAAP/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////gAAAAAAAAAAP/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AAAAAAAAAAAP8///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+AAAAAAAAAAAP8P///8P////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAAAAAAP4H///wAf///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAAAAP4D///gAP///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4AAAAAAAAAAAAP4A///gAH///////////////////////////////////////////////////////////////////////////////////////////////////////////////////8f//////wAAAAAAAAAAAAP4Af//wAD///////////////////////////////////////////////////////////////////////////////////////////////////////////////////4D//////wAAAAAAAAAAAAPwAP//4AB///////////////////////////////////////////////////////////////////////////////////////////////////////////////////4B//////gAAAAAAAAAAAAHwAH//8AAf//////////////////////////////////////////////////////////////////////////////////////////////////////////////////4A//////AAAAAAAAAAAAAHwAB//8AAH////////////////////////////////////////////////////////////////////////////////////////////////////////////////f/wAP/////AAAAAAAAAAAAAH4AA//8AAB///////////////////////////////////////////////////////////////////////////////////////////////////////////////8f/wAB////+AAAAAAAAAAAAAD4AB//8AAA//D////////////////////////////////////////////////////////////////////////////////////////////////////////////4f/wAA////+AAAAAAAAAAAAAD8AD//8AAAP+B////////////////////////////////////////////////////////////////////////////////////////////////////////////wf/4AA////8AAAAAAAAAAAAAB8AD//8AAAP+A////////////////////////////////////////////////////////////////////////////////////////////////////////////gf/4AB////4AAAAAAAAAAAAAB+AD//8AAB/+AP///////////////////////////////////////////////////////////////////////////////////////////////////////////gf/4AB////4AAAAAAAAAAAAAA+AD/8MAAB/+AH///////////////////////////////////////////////////////////////////////////////////////////////////////////Af/4AB////wAAAAAAAAAAAAAA+AD/8AAAD/+AAA/////////////////////////////////////////////////////////////////////////////////////////////////////////8Af/gAB////gAAAAAAAAAAAAAAeAD5+AAAD/+AAAf////////////////////////////////////////////////////////////////////////////////////////////////////////4Af/gAD+f//AAAAAAAAAAAAAAAcADh/AAAD/sAAAP////////////////////////////////////////////////////////////////////////////////////////////////////////wAf/wAP8P//AAAAAAAAAAAAAAAcADB/gAAD/kAAAP//////////////////////////////////////////////////////////////////////////////////////////////////////4/gAB/4Af4H/+AAAAAAAAAAAAAAAcAAB/wAAD/gAAAH//////////////////////////////////////////////////////////////////////////////////////////////////////wHAAA/4AfwD/8AAAAAAAAAAAAAAAMAAB/8AAP/gAAAD//////////////////////////////////////////////////////////////////////////////////////////////////////gAAAA/8AfwB/4AAAAAAAAAAAAAAAMAAB/+AB//gAAAB/////////////////////////////////////////////////////////////////////////////////////////////////////7AAAAA/8A/wA/wAAAAAAAAAAAAAAAMAAH//+H//AAAAA////////////////////////////////////////////////////////////////////////////////////////////////////4AAAAAA/8B/AAfwAAAAAAAAAAAAAAAEAAP////+/AAAAAf///////////////////////////////////////////////////////////////////////////////////////////////////gAAAAAA//v+AAPgAAAAAAAAAAAAAAAAAAP////8eAAAAAH//////////////////////////////////////////////////////////////////////////////////////////////////+AAAAAAA///+AACAAAAAAAAAAAAAAAAAAAf8H//geAAAAAB////////////////////8f////////////////////////////////////////////////////////////////////////////8AAAAAAA///+AAAAAAAAAAAAAAAAAAAAAAf4AP+AMAAAAAA///////////////////8AD////////////////////////////////////////////////////////////////////////////4AAAAAAD//+cAAAAAAAAAAAAAAAAAAAAAAf4AEAAIAAAAAAD//////////////////4AB////////////////////////////////////////////////////////////////////////////wAAAAAAH+OAcAAAAAAAAAAAAAAAAAAAAAAf4AAAAAAAAAAAB//////////////////AAA////g//////////////////////////////////////////////////////x////////////////wAAAAAAP+MAcAAAAAAAAAAAAAAAAAAAAAAf8AAAAAAAAAAAB/////////////////+AAAP//+Af////////////////////////////////////////////////////4Af///////////////gAAAAAAP+AAcAAAAAAAAAAAAAAAAAAAAAAf+AAAAAAAAAAAB/////////////////+AAAH//8AD////////////////////////////////////////////////////wAD///////////////AAAAAAAf+AAIAAAAAAAAAAAAAAAAAAAAAAP+AAAAAAAAAAAA/////////////////8AAAD//4AB////////////////////////////////////////////////////wAB///////////////AAAAAAAf+AAAAAAAAAAAAAAAAAAAAAAAAAP/AAAAAAAAAAAAf////////////////8AAAB//gAA////////////////////////////////////////////////////4AA//////////////+AAAAAAAf+AAAAAAAAAAAAAAAAAAAAAAAAAP/AAAAAAAAAAAAP////////////////sAAAA//AAAf//////////////////////////////////////////////////z8AAP/////////////8AAAAAAAf+AAAAAAAAAAAAAAAAAAAAAAAAAB/AAAAAAAAAAAAH////////////////wAAAAf+AAAf/////////////////////////////////////////////////8B/AAD/////////////4AAAAAAAf/gAAAAAAAAAAAAAAAAAAAAAAAAB+AAAAAAAAAAAAH//////////////v/4AAAA/4AAAP/////////////////////////////////////////////////4B/gAA//P//////////4AAAAAAAf/gAAAAAAAAAAAAAAAAAAAAAAAAB+AAAAAAAAAAAAD//////////////H/8AAAB+AAAAD/////////////////////////////////////////////////wB/gAAP+P//////////wAAAAAAAY/wAAAAAAAAAAAAAAAAAAAAAAAAB+AAAAAAAAAAAAB///+f////////8H/8AAAD8AAAAB/////////////////////////////////////////////////AD/4AAH4f//////////gAAAAAAAA/wAAAAAAAAAAAAAAAAAAAAAAAAB+AAAAAAAAAAAAA///8H////////4P/8AAAH8AAAAA////////////////////////////////////////////////+AD/4AABg///////////AAAAAAAAA/wAAAAAAAAAAAAAAAAAAAAAAAAB/AAAAAAAAAAAAA///4D////////gP/8AAA/4AAAAAP///////////////////////////////////////////////wAH/8AAAB//////////+AAAAAAAAA/wAAAAAAAAAAAAAAAAAAAAAAAAB/AAAAAAAAAAAAAf//4B////////AP/8AAB/4AAAAAAf//////////////////////////////////////////////gAH/8AAAD/z////////8AAAAAAAAA/wAAAAAAAAAAAAAAAAAAAAAAAAB/AAAAAAAAAAAAAP//wAf/////+GAP//HgD/wAAAAAAP///////////////////////////////////4H/////////AAD//wAAf/w///////z4AAAAAAAAAfwAAAAAAAAAAAAAAAAAAAAAAAAB+AAAAAAAAAAAAAH//gAP/////+AAf//3wH/AAAAAAAP///////////////////////////////////4D/////////AAA//4AA//wP//////wAAAAAAAAAAfwAAAAAAAAAAAAAAAAAAAAAAAAD4AAAAAAAAAAAAAD//AAH/////8AAf///wf+AAAAAAAH////////////////////////////////4//8A////////+AAA8/+HD//wH//////gAAAAAAAAAA/wAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAB//AAD/////8AAf/////8AAAAAAAD////////////////////////////////A7/+AH/Af////8AAA8P////ngD//////gAAAAAAAAAB8gAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAA/8AAD/////4AAf/////8AAAAAAAD///////////////////////////////+Ax/+AB+AP////8AAA8H////HgB//////AAAAAAAAAAD8AAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAf4AAB/////4AAf/////8AAAAAAAB///////////////////////////////wAB/+AAYAP////4AAA8A///8DgA/////+AAAAAAAAAAD8AAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAP4AAA/////wAAP/4//48AAAAAAAB///////////////////////////////AAB/+AAAAH////gAAA8AP//wDgAf////+AAAAAAAAAAD8AAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAHgAAA/////gAAMf4H/AYAAAAAAAA/////A////////////////////////wAAB/+AAAAB////AAAA4AB/+wDgAf////8AAAAAAAAAAD+AAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAf////gAAIf4HAAYAAAAAAAAf///+AD///////////////////////gAAB/+AAAAA///+AAAA4AAPwADAAP////8AAAAAAAAAAD+AAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAf////AAAAf4HAAYAAAAAAAAf///8AB///////////////////////AAAP/+AAAAA///8AAAAYAAHgADAAP////4AAAAAAAAAAB/AAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAP////AAAAfwfwAAAAAAAAAAP///4AB//////////////////////+AAAf/+AAAAAf//4AAAAYAAPwADAAH////4AAAAAAAAAAA/AAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAH///+AAAA/w/wAAAAAAAAAAH///wAA//////////////////////8AAA//+AAAAAP//wAAAAYAAf4AAAAH////wAAAAAAAAAAAfAAAAAAAAAAAAAAAAAAAAAAAAABgAAAAAAAAAAAAAAAAAAAD///+AAAB/w/4AAAAAAAAAAD///wAAP/////////////////wP//4AAA//+AAAAAH//AAAAAYAA/8AAAAD////gAAAAAAAAAAAfAAAAAAAAAAAAAAAAAAAAAAAAABgAAAAAAAAAAAAAAAAAAAB///8AAAD/w/4AAAAAAAAAAB///8AAD/////////////////gH//gAAB/8gAAAAAB/+AAAAAAAA/+AAAAB////AAAAAAAAAAAAfAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///4AAAD/w/4AAAAAAAAAAB///+AAB/////////////////AD//AAAB/8AAAAAAA/4AAAAAAAA/+AAAAA////AAAAAAAAAAAAfAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///wAAAH/w/4AAAAAAAAAAA///+AAB////////////////8AA/+AAAB/8AAAAAAAfwAAAAAAAAH+AAAAAf//+AAAAAAAAAAAA+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//gAAAH/w/4AAAAAAAAAAAf///AAA////////////////4AAf8AAAB/8AAAAAAAHAAAAAAAAAH+AAAAAP//8AAAAAAAAAAAA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//gAAAH+A/wAAAAAAAAAAAP///AAAP///////////////AAAH4AAAB/8AAAAAAAAAAAAAAAAAD+AAAAAP//4AAAAAAAAAAAA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAP+AfwAAAAAAAAAAAP/v/AAAH//////////////+AAADgAAAB/+AAAAAAAAAAAAAAAAAH+AAAAAH//4AAAAAAAAAAAAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH//AAAAP+APwAAAAAAAAAAAH+P/AAAD//////////////8AAAAAAAAB/+AAAAAAAAAAAAAAAAAH+AAAAAD//wAAAAAAAAAAAAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/+AAAAP/APgAAAAAAAAAAAD8P/AAAA/H////////////4AAAAAAAAA7/AAAAAAAAAAAAAAAAAP+AAAAAB//gAAAAAAAAAAAAYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/8AAAAH/AHAAAAAAAAAAAAA4P/AAAAAB////////////wAAAAAAAAAh/AAAAAAAAAAAAAAAAAfwAAAAAB//gAAAAAAAAAAAA4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/4AAAAG/gDAAAAAAAAAAAAAAP/AAAAAA////////////gAAAAAAAAAB/gAAAAAAAAAAAAAAAAfwAAAAAA//AAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/wAAAAAfwAAAAAAAAAAAAAAAfvAAAAAA////////////AAAAAAAAAAB/gAAAAAAAAAAAAAAAAfwAAAAAAf+AAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAfwAAAAAfwAAAAAAAAAAAAAAA/mAAAAAAf///////////AAAAAAAAAAB/gAAAAAAAAAAAAAAAAfwAAAAAAP8AAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPgAAAAAfwAAAAAAAAAAAAAAB/gAAAAAAP///////////AAAAAAAAAAB/wAAAAAAAAAAAAAAAAfwAAAAAAH4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAfwAAAAAAAAAAAAAAB/gAAAAAAH//////////+AAAAAAAAAAB/wAAAAAAAAAAAAAAAAfgAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/wAAAAAAAAAAAAAAB/AAAAAAAD//////////+AAAAAAAAAAB/wAAAAAAAAAAAAAAAAPgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/wAAAAAAAAAAAAAAB/gAAAAAAB//////////8AAAAAAAAAAD/wAAAAAAAAAAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB8wAAAAAAAAAAAAAAB/gAAAAAAA//////////4AAAAAAAAAAD/wAAAAAAAAAAAAAAAAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB8AAAAAAAAAAAAAAAB/wAAAAAAAf/////////wAAAAAAAAAAH/gAAAAAAAAAAAAAAAAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB8AAAAAAAAAAAAAAAB/wAAAAAAAD/////////gAAAAAAAAAAH5gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB8AAAAAAAAAAAAAAABvwAAAAAAAAf////////gAAAAAAAAAAH4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB8AAAAAAAAAAAAAAAAPwAAAAAAAAf////////AAAAAAAAAAAH4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB8AAAAAAAAAAAAAAAAPwAAAAAAAAf///////+AAAAAAAAAAAH4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB+AAAAAAAAAAAAAAAAPwAAAAAAAAP///////8AAAAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA+AAAAAAAAAAAAAAAAPwAAAAAAAAP///////4AAAAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAAAAAAAAAAPwAAAAAAAAH///////4AAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAAAAAAAAAAPwAAAAAAAAH///////wAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAAAAAAAAAAPwAAAAAAAAD///////gAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAPwAAAAAAAAB///////AAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAPAAAAAAAAAB//////+AAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAPAAAAAAAAAA//////8AAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcAAAAAAAAAAAAAAAAHAAAAAAAAAA/////xwAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAAAAAAAAAGAAAAAAAAAAf////gAAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAAAAAAAAAGAAAAAAAAAAP////gAAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAAAAAAAAAOAAAAAAAAAAP////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAGAAAAAAAAAAH////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHAAAAAAAAAAD///+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGAAAAAAAAAAB///8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGAAAAAAAAAAA///4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAf//4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH//gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';
const CEU_FLOOR_MASK='AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////gAAAAAAAAAAAD///////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////////8AAAAAB///////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///////////////////////////////4QAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///////////////////////////////8QAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////////////////////+QAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD////////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////////4AAAAAAAAf///////wAAAAAAAAAAAB///////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////////wAAAAAAAf///////////gAAAAAP//////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////////////////////////////gAAAAAAAf/////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//////////////////////////////AAAAAAAD//////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//////////////////////////////AAAAAACH///////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////////////+AAAAAACP///////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf////////////////////////////8AAAAAACf///////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////////////////////4AAAAAAA////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB////////////////////////////4AAAAAAB////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB////////////////////////////4AAAAAAB////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf///////////////////////////4AAAAAAB////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////94AAAAAAB////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH//////////////////////////94AAAAAAB////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////////////////4AAAAAAAf///////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////////////////wAAAAAAAf///////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///////////////////////////wAAAAAAAf///////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///////////////////////////gAAAAAAAf///////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAb/////////////////////////+AAAAAAAAP///////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/////////////////////////AAAAAAAAAP///////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////////+AAAAAAAAAP///////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf///////////////////////8AAAAAAAAAP//////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////////////sAAAAAAAAAH//////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH///////////////////////IAAAAAAAAAH//////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////////////IAAAAAAAAAD//////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//////////////////////+AAAAAAAAAAB//////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////////////////////+AAAAAAAAAAA//////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/////////////////////8AAAAAAAAAAA//////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/////////////////////4AAAAAAAAAAAf/////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/////////////////////wAAAAAAAAAAAP////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////wAAAAAAAAAAAH////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/////////////////////gAAAAAAAAAAAH////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////+f//AAAAAAAAAAAAH////////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAe////////////////8f//AAAAAAAAAAAAH///////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIf///////////////4H/+AAAAAAAAAAAAHv//////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////4D/8AAAAAAAAAAAAHv//////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////wD/wAAAAAAAAAAAAH///////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////gAAAAAAAAAAAD///////gAAAAAAAAAAAAAAH///////////////gB/gAAAAAAAAAAAAD///////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////AAAAAAf//////////gAAAAAAAAAAAAAAD////f//////////gB/AAAAAAAAAAAAAD///////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////////////////////////////wAAAAAAAAAAAAAD///wP//////////gB/AAAAAAAAAAAAAB///////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH//////////////////////////////4AAAAAAAAAAAAAB3//wH//////////gA+AAAAAAAAAAAAAAf/////////////////////////2AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEP//////////////////////////////+AAAAAAAAAAAAAAD//gD//////////AA8AAAAAAAAAAAAAAA/////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEf///////////////////////////////AAAAAAAAAAAAAAB//gB//////////AAcAAAAAAAAAAAAAAAf////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAE////////////////////////////////4AAAAAAAAAAAAAA//gA////////v+AAIAAAAAAAAAAAAAAAP///////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB////////////////////////////////4AAAAAAAAAAAAAA//AAf///////H8AAAAAAAAAAAAAAAAAAN///////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD////////////////////////////////4AAAAAAAAAAAAAAf/AAN//////+D4AAAAAAAAAAAAAAAAAAE///////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD////////////////////////////////4AAAAAAAAAAAAAAf/AAA//////+DwAAAAAAAAAAAAAAAAAAE///////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD////////////////////////////////gAAAAAAAAAAAAAAP+AAA//////+BgAAAAAAAAAAAAAAAAAAAf//////////////////////gAAAAAAAAAAAB///////wAAAAAAAAAAAB////////AAAAAD////////////////////////////////gAAAAAAAAAAAAAAH+AAAf/////8AAAAAAAAAAAAAAAAAAAAAf//////////////////////AAAAAAAAAAAAB//////////+AAAAAA////////////AAAAD////////////////////////////////gAAAAAAAAAAAAAAH+AAAH/////8AAAAAAAAAAAAAAAAAAAAAP/////////////////////+AAAAAAAAAAAD//////////////////////////////AAAAA////////////////////////////////gAAAAAAAAAAAAAAD8AAAD/////8AAAAAAAAAAAAAAAAAAAAAH/////////////////////8AAAAAAAAAAAH//////////////////////////////4AAAA////////////////////////////////AAAAAAAAAAAAAAAB8AAAB/////4AAAAAAAAAAAAAAAAAAAAAD/////////////////////4AAAAAAAAAAAf//////////////////////////////8IAAA////////////////////////////////AAAAAAAAAAAAAAAA4AAAA/////wAAAAAAAAAAAAAAAAAAAAAD/////////////////////wAAAAAAAAAAA///////////////////////////////+IAAA////////////////////////////////AAAAAAAAAAAAAAAAAAAAA/////gAAAAAAAAAAAAAAAAAAAAAB/////////////////////gAAAAAAAAAAH////////////////////////////////IAAAf///////////////////////////////AAAAAAAAAAAAAAAAAAAAA/////AAAAAAAAAAAAAAAAAAAAAAA//+f/////////////////AAAAAAAAAAAH////////////////////////////////gAAAf//////////////////////////////+AAAAAAAAAAAAAAAAAAAAAf///+AAAAAAAAAAAAAAAAAAAAAAA//+P////////////////eAAAAAAAAAAAH////////////////////////////////wAAAf//////////////////////////////+AAAAAAAAAAAAAAAAAAAAAf///gAAAAAAAAAAAAAAAAAAAAAAAf/4H///////////////+EAAAAAAAAAAAH////////////////////////////////wAAAf//////////////////////////////8AAAAAAAAAAAAAAAAAAAAAf///AAAAAAAAAAAAAAAAAAAAAAAAP/wH///////////////8AAAAAAAAAAAAB////////////////////////////////wAAAP//////////////////////////////8AAAAAAAAAAAAAAAAAAAAAP///AAAAAAAAAAAAAAAAAAAAAAAAD/wD///////////////8AAAAAAAAAAAAB////////////////////////////////wAAAP//////////////////////////////4AAAAAAAAAAAAAAAAAAAAAH//+AAAAAAAAAAAAAAAAAAAAAAAAB/gB///////////////4AAAAAAAAAAAAB////////////////////////////////wAAAH//////////////////////////////4AAAAAAAAAAAAAAAAAAAAAH//+AAAAAAAAAAAAAAAAAAAAAAAAA/gB//////////+////wAAAAAAAAAAAAB////////////////////////////////AAAAD//////////////////////////////gAAAAAAAAAAAAAAAAAAAAAD//+AAAAAAAAAAAAAAAAAAAAAAAAA/gB//////////8D///wAAAAAAAAAAAAA////////////////////////////////AAAAB//////////////////////////////AAAAAAAAAAAAAAAAAAAAAAB//8AAAAAAAAAAAAAAAAAAAAAAAAAfAB//////////4D//7gAAAAAAAAAAAAA////////////////////////////////AAAAB//////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAP/8AAAAAAAAAAAAAAAAAAAAAAAAAPAA//////////wB//wAAAAAAAAAAAAAA////////////////////////////////AAAAA/////////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAP/8AAAAAAAAAAAAAAAAAAAAAAAAAOAA//////////gB//gAAAAAAAAAAAAAA///////////////////////////////+AAAAAf////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAH/8AAAAAAAAAAAAAAAAAAAAAAAAAEAAf9////////AB//AAAAAAAAAAAAAAAf//////////////////////////////+AAAAAP////////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAD/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAP4///////+AA//AAAAAAAAAAAAAAAf//////////////////////////////+AAAAAP////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAD/4AAAAAAAAAAAAAAAAAAAAAAAAAAAAHwf//////sAA/+AAAAAAAAAAAAAAAP//////////////////////////////+AAAAAP////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAB/wAAAAAAAAAAAAAAAAAAAAAAAAAAAADwf//////AAA/+AAAAAAAAAAAAAAAP//////////////////////////////8AAAAAP///////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAB/wAAAAAAAAAAAAAAAAAAAAAAAAAAAABgf//////AAAf8AAAAAAAAAAAAAAAH//////////////////////////////8AAAAAPf//////////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAB/gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/////+AAAf4AAAAAAAAAAAAAAAH//////////////////////////////4AAAAAPf//////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAA/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/////4AAAf4AAAAAAAAAAAAAAAB//////////////////////////////wAAAAAP///////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAA/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/////wAAAPwAAAAAAAAAAAAAAAA//////////////////////////////gAAAAAH///////////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAeAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/////gAAAPgAAAAAAAAAAAAAAAA//////////////////////////////gAAAAAH///////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////AAAAHAAAAAAAAAAAAAAAAAf/////////////////////////////AAAAAAD//////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/////AAAAAAAAAAAAAAAAAAAAAAP////////////////////////////+AAAAAAA//////////////////////////sAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////AAAAAAAAAAAAAAAAAAAAAAH////////////////////////////8AAAAAAAB/////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf///+AAAAAAAAAAAAAAAAAAAAAAA////////////////////////////8AAAAAAAA////////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///+AAAAAAAAAAAAAAAAAAAAAAA////////////////////////////8AAAAAAAAf///////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///+AAAAAAAAAAAAAAAAAAAAAAAP///////////////////////////8AAAAAAAAb///////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///8AAAAAAAAAAAAAAAAAAAAAAAH//////////////////////////+8AAAAAAAAJ///////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//4AAAAAAAAAAAAAAAAAAAAAAAD//////////////////////////+8AAAAAAAAJ///////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//4AAAAAAAAAAAAAAAAAAAAAAAB///////////////////////////8AAAAAAAAA///////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//wAAAAAAAAAAAAAAAAAAAAAAAB///////////////////////////4AAAAAAAAA//////////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//gAAAAAAAAAAAAAAAAAAAAAAAA///////////////////////////4AAAAAAAAAf/////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/8AAAAAAAAAAAAAAAAAAAAAAAAAf//////////////////////////wAAAAAAAAAP/////////////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/8AAAAAAAAAAAAAAAAAAAAAAAAAN//////////////////////////AAAAAAAAAAH/////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/4AAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////////gAAAAAAAAAAH/////////////////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/wAAAAAAAAAAAAAAAAAAAAAAAAAAf////////////////////////AAAAAAAAAAAD/////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/wAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////////////+AAAAAAAAAAAB//8/////////////////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/gAAAAAAAAAAAAAAAAAAAAAAAAAAH///////////////////////2AAAAAAAAAAAB//8f///////////////+8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/gAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////////////kAAAAAAAAAAAA//wP///////////////8IAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/gAAAAAAAAAAAAAAAAAAAAAAAAAAB///////////////////////kAAAAAAAAAAAAf/gP///////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/AAAAAAAAAAAAAAAAAAAAAAAAAAAA///////////////////////AAAAAAAAAAAAAH/gH///////////////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/AAAAAAAAAAAAAAAAAAAAAAAAAAAAf//////////////////////AAAAAAAAAAAAAD/AD///////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAeAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/////////////////////+AAAAAAAAAAAAAB/AD//////////9////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/////////////////////8AAAAAAAAAAAAAB/AD//////////4H///gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////4AAAAAAAAAAAAAA+AD//////////wH//3AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/////////////////////4AAAAAAAAAAAAAAeAB//////////gD//gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////wAAAAAAAAAAAAAAcAB//////////AD//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/////////////////P//gAAAAAAAAAAAAAAIAA/7///////+AD/+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPf///////////////+P//gAAAAAAAAAAAAAAAAAfx///////8AB/+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEP///////////////8D//AAAAAAAAAAAAAAAAAAPg///////YAB/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH///////////////8B/+AAAAAAAAAAAAAAAAAAHg//////+AAB/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH///////////////4B/4AAAAAAAAAAAAAAAAAADA//////+AAA/4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////wA/wAAAAAAAAAAAAAAAAAAAAf/////8AAA/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB////v//////////wA/gAAAAAAAAAAAAAAAAAAAAf/////wAAA/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///4H//////////wA/gAAAAAAAAAAAAAAAAAAAAf/////gAAAfgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA7//4D//////////wAfAAAAAAAAAAAAAAAAAAAAAP/////AAAAfAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//wB//////////gAeAAAAAAAAAAAAAAAAAAAAAH////+AAAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//wA//////////gAOAAAAAAAAAAAAAAAAAAAAAD////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/wAf///////3/AAEAAAAAAAAAAAAAAAAAAAAAB////+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/gAP///////j+AAAAAAAAAAAAAAAAAAAAAAAAA////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/gAG///////B8AAAAAAAAAAAAAAAAAAAAAAAAAD///8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/gAAf//////B4AAAAAAAAAAAAAAAAAAAAAAAAAB///8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/AAAf//////AwAAAAAAAAAAAAAAAAAAAAAAAAAB///4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/AAAP/////+AAAAAAAAAAAAAAAAAAAAAAAAAAAA///wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/AAAD/////+AAAAAAAAAAAAAAAAAAAAAAAAAAAA///wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB+AAAB/////+AAAAAAAAAAAAAAAAAAAAAAAAAAAA///gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA+AAAA/////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAf//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcAAAAf////4AAAAAAAAAAAAAAAAAAAAAAAAAAAAf/4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH///gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB///AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAfgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAfgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const MAPS={
  miramo:{id:'miramo',name:'FORJAS DE MIRAMO',bg:'imagens/cenario_kaelen_alto.jpg',floor:'imagens/piso_kaelen.png',skyTop:'#0e2875',
    chao:{x:15,y:264,w:870,h:202,mask:MIRAMO_FLOOR_MASK},
    plats:[{id:'pilar',cx:450,cy:256,w:54,th:180,src:'imagens/pilar_kaelen.png',mask:MIRAMO_PILLAR_MASK,obstacle:true,behind:true,craterK:.9,deadRatio:.55}],
    weight:(a,b)=>(a==='Kaelen'||b==='Kaelen')?2:1},
    // V41: CAVERNA DOS CRISTAIS: piso FINO (frágil: cai fácil no abismo) + DOLMEN de pedra no centro (cobertura resistente: crateras 30% menores e só cai com 70% destruído). O dobro de chance quando há um Dolmen.
    caverna:{id:'caverna',name:'CAVERNA DOS CRISTAIS',bg:'imagens/cenario_caverna_alto.jpg',floor:'imagens/piso_caverna.png',skyTop:'#1e121a',skyBase:752,
      chao:{x:55,y:300,w:790,h:95,mask:CAVERNA_FLOOR_MASK},
      plats:[{id:'dolmen',cx:450,cy:250,w:150,th:115,src:'imagens/dolmen_obstaculo.png',mask:CAVERNA_DOLMEN_MASK,obstacle:true,behind:true,craterK:.7,deadRatio:.3}],
      weight:(a,b)=>(a==='Dolmen'||b==='Dolmen')?2:1},
    // V41: SELVA DOS ANCESTRAIS: piso IRREGULAR (morro à esquerda, vale no meio, subida à direita), sem obstáculo. O dobro de chance quando há o Karaí.
    selva:{id:'selva',name:'SELVA DOS ANCESTRAIS',bg:'imagens/cenario_selva_alto.jpg',floor:'imagens/piso_selva.png',skyTop:'#1c5d68',skyBase:752,
      chao:{x:15,y:232,w:870,h:233,mask:SELVA_FLOOR_MASK},plats:[],
      weight:(a,b)=>(a==='Karai'||b==='Karai')?2:1},
    // V41: CÉUS DE ADIUM: 4 ILHAS FLUTUANTES espalhadas em alturas diferentes (cada jogador começa numa ponta; quem cai no vazio perde). O dobro de chance quando há a Lyra.
    ceu:{id:'ceu',name:'CÉUS DE ADIUM',bg:'imagens/cenario_ceu_lyra_alto.jpg',floor:'imagens/piso_ceu_lyra.png',skyTop:'#031039',skyBase:752,
      chao:{x:0,y:170,w:900,h:300,mask:CEU_FLOOR_MASK},plats:[],islands:true,walkLo:8,walkHi:892,
      weight:(a,b)=>(a==='Lyra'||b==='Lyra')?2:1}
};
let curMapId='ceu',mapFinalId='ceu',mapReadyP=Promise.resolve();
  CHAO=thickenFloor(MAPS.ceu);   // V85: piso inicial (antes era o campo clássico, removido)
function loadMapImg(img,src){return new Promise(res=>{if(img.complete&&img.naturalWidth>0&&img.src.endsWith(src)){res(true);return}img.onload=()=>res(true);img.onerror=()=>res(false);img.src=src})}
function thickenFloor(m){
  if(m.id!=='ceu'&&m.id!=='caverna')return m.chao;
  if(m._thickChao)return m._thickChao;
  const old=m.chao,nh=Math.min(470-old.y,Math.round(old.h*1.25));
  const raw=atob(old.mask),out=new Uint8Array(Math.ceil(old.w*nh/8));
  for(let x=0;x<old.w;x++){
    let last=-1;
    for(let y=0;y<old.h;y++){
      const i=y*old.w+x;
      if((raw.charCodeAt(i>>3)>>(7-(i&7)))&1){out[i>>3]|=128>>(i&7);last=y}
    }
    if(last>=0){const add=Math.min(nh-1,last+Math.round(old.h*.25));
      for(let y=last+1;y<=add;y++){const j=y*old.w+x;out[j>>3]|=128>>(j&7)}
    }
  }
  let binary='';for(let i=0;i<out.length;i+=8192)binary+=String.fromCharCode(...out.subarray(i,i+8192));
  return m._thickChao={x:old.x,y:old.y,w:old.w,h:nh,mask:btoa(binary)};
}

function applyMap(id){   // carrega as imagens do mapa e, quando tudo chegou, troca fundo/piso/plataformas
  const m=MAPS[id]||MAPS.ceu,jobs=[loadMapImg(skyImg,m.bg),loadMapImg(groundImg,m.floor)];
  for(const d of m.plats)if(d.mask&&d.src){d.img=d.img||new Image();jobs.push(loadMapImg(d.img,d.src))}
  return Promise.all(jobs).then(r=>{
    if(r.every(Boolean)){curMapId=m.id;CHAO=thickenFloor(m);MAPW={lo:m.walkLo||50,hi:m.walkHi||850};PLATFORM_DEFS=m.plats;SKY_TOP_FILL=m.skyTop;SKY_BASE_PX=m.skyBase||803;terrainLayer=null;return true}
    netLog('mapa '+id+' não carregou; usando o clássico');if(m.id!=='ceu')return applyMap('ceu');return false;
  });
}
function pickMap(){   // sorteio com pesos; usa UM número do gerador combinado (igual nos dois aparelhos)
  const ids=Object.keys(MAPS).filter(id=>!MAPS[id].hidden),w=ids.map(id=>Math.max(0,MAPS[id].weight(hero,enemyHero)));let r=gameRng()*w.reduce((a,b)=>a+b,0);
  for(let i=0;i<ids.length;i++){r-=w[i];if(r<0)return ids[i]}return ids[0];
}
function mapThumbHTML(m){   // miniatura montada com as próprias imagens do mapa (sem arquivo extra)
  const px=x=>(x/9).toFixed(2),py=y=>(y/4.7).toFixed(2),im=(src,x,y,w)=>'<img alt="" src="'+src+'" style="left:'+px(x)+'%;top:'+py(y)+'%;width:'+px(w)+'%">';
  let h='<div class="mapTh" style="background-image:url(\''+m.bg+'\')">';
  for(const d of m.plats)if(d.behind)h+=im(d.src,d.cx-d.w/2,d.cy-d.th/2,d.w);
  h+=im(m.floor,m.chao.x,m.chao.y,m.chao.w);
  for(const d of m.plats)if(!d.behind)h+=im(d.src,d.cx-d.w/2,d.cy-d.th/2,d.w);
  return h+'</div>';
}
function pbBuildMapBox(){const box=document.getElementById('pbMapBox'),nm=document.getElementById('pbMapName');box.className='pbMapBox spin';nm.className='';nm.textContent='\u00a0';box.innerHTML=Object.keys(MAPS).filter(id=>!MAPS[id].hidden).map(id=>mapThumbHTML(MAPS[id])).join('')}
setTimeout(()=>{try{for(const id of Object.keys(MAPS)){const m=MAPS[id];for(const u of [m.bg,m.floor].concat(m.plats.map(d=>d.src).filter(Boolean))){const i=new Image();i.src=u}}}catch(_){}},1500);   // pré-carrega as miniaturas
function drawHpBars(){const now=performance.now();for(const side of ['player','enemy']){if(now>hpBarUntil[side])continue;const x=side==='player'?visX('player',px):visX('enemy',ex),hp=side==='player'?php:ehp,y=ground(x)+13,w=92,h=11;cx.save();cx.fillStyle='rgba(8,15,25,.88)';cx.fillRect(x-w/2-2,y-2,w+4,h+4);cx.fillStyle=hp>55?'#36d66b':hp>25?'#ffd43b':'#ff4d4d';cx.fillRect(x-w/2,y,w*(hp/100),h);cx.strokeStyle='rgba(255,255,255,.9)';cx.lineWidth=1;cx.strokeRect(x-w/2,y,w,h);cx.font='bold 10px Arial';cx.textAlign='center';cx.fillStyle='#fff';cx.fillText(hp+'%',x,y+9);cx.restore();}}
// ===== V24: o ESPECIAL enche +1 a CADA TURNO do jogador (acertando ou errando). Máximo 3. (O turno em que o especial é usado também conta.) =====
const SPECIAL_PER_TURN=1;
function gainSpecialTurn(side){
  const add=SPECIAL_PER_TURN;let now=0;
  if(side==='player'){special=Math.min(3,Number(special||0)+add);now=special}
  else if(online){enemySpecial=Math.min(3,Number(enemySpecial||0)+add);now=enemySpecial}
  else{aiSpecial=Math.min(3,Number(aiSpecial||0)+add);now=aiSpecial}
  if(now>=3&&side===progMe())showToast('ESPECIAL PRONTO!',1900);
}
// fim de turno de "side": +1 de especial para ele e passa 1 turno dos efeitos de item do OUTRO lado
function turnEnded(side){
  const fr=fogTurnEnd(side);fogNextTurn();   // V63: a névoa causa o dano do especial AO FIM do turno de quem está nela
  frozen[side]=0;if(!fr.killed)bleedTick(side);gainSpecialTurn(side);tickItemFx(side==='player'?'enemy':'player');
  return fr;
}
// V67: IMPACTO EXPRESSIVO (vale para todo dano de projétil): clarão, linhas de impacto, onda de choque no chão e tremor proporcional ao dano
let IMPX=[];
function addImpactPunch(x,gy,dmg,heavy){
  const now=performance.now(),R=Math.random,S=CHAR_SCALE,k=Math.min(1.6,.55+dmg/30)*(heavy?1.3:1),lines=[];
  for(let i=0;i<(heavy?14:9);i++)lines.push({a:R()*Math.PI*2,l:(26+R()*34)*S*k,w:(1.6+R()*2.4)*S*k});
  IMPX.push({x,y:gy-48*S,gy,t:now,k,heavy,lines});if(IMPX.length>8)IMPX.shift();
  const amp=Math.min(9,2.5+dmg*.14)*(heavy?1.25:1),dur=heavy?320:220;if(now>shakeUntil||amp>shakeAmp){shakeAmp=amp;shakeDur=dur;shakeUntil=now+dur}
}
function drawImpactPunch(g,now){
  if(!IMPX.length)return;const S=CHAR_SCALE,TAU=Math.PI*2;
  IMPX=IMPX.filter(f=>now-f.t<600);
  for(const f of IMPX){const t=now-f.t;g.save();
    if(t<110){const u=t/110,r=(30+60*u)*S*f.k,gr=g.createRadialGradient(f.x,f.y,0,f.x,f.y,r);g.globalCompositeOperation='lighter';gr.addColorStop(0,'rgba(255,255,255,'+(1-u)+')');gr.addColorStop(.35,'rgba(255,230,170,'+(.8*(1-u))+')');gr.addColorStop(1,'rgba(255,170,60,0)');g.fillStyle=gr;g.beginPath();g.arc(f.x,f.y,r,0,TAU);g.fill()}
    if(t<180){const u=t/180;g.globalCompositeOperation='lighter';g.strokeStyle='rgba(255,250,230,'+(1-u)+')';g.lineCap='round';
      for(const L of f.lines){const r0=(10+40*u)*S*f.k,r1=r0+L.l*(1-u*.6);g.lineWidth=L.w*(1-u);g.beginPath();g.moveTo(f.x+Math.cos(L.a)*r0,f.y+Math.sin(L.a)*r0);g.lineTo(f.x+Math.cos(L.a)*r1,f.y+Math.sin(L.a)*r1);g.stroke()}}
    if(t<520){const u=t/520,e=1-Math.pow(1-u,3),rx=(14+90*e)*S*f.k;g.globalCompositeOperation='source-over';
      g.strokeStyle='rgba(255,240,210,'+(.7*(1-u))+')';g.lineWidth=(5*(1-u)+1)*S*f.k;g.beginPath();g.ellipse(f.x,f.gy-2,rx,rx*.22,0,0,TAU);g.stroke();
      g.strokeStyle='rgba(255,255,255,'+(.45*(1-u))+')';g.lineWidth=(2.5*(1-u)+.5)*S;g.beginPath();g.arc(f.x,f.y,(18+70*e)*S*f.k,0,TAU);g.stroke()}
    g.restore()}
}
function addHitFx(x,y,dmg,heavy,k,mult){const now=performance.now();try{addImpactPunch(x,y,dmg,heavy)}catch(_){}damageFx.push({x,y:y-(132*CHAR_SCALE+26),dmg,heavy:!!heavy,mult:mult||1,start:now});hitFx.push({x,y:y-25*CHAR_SCALE,start:now,k:k||1});}
// ===== Special-attack impact effects (overlay canvas above the characters) =====
let specialFx=[],poisonClouds=[],hitReact=null,shakeUntil=0,shakeDur=1,shakeAmp=0,fxCv=null,fxCx=null,aimCv=null,aimCx=null;   // V43: aimCv = camada só das alças da mira (acima dos botões)
function ensureFxCanvas(){
  if(fxCv)return;
  fxCv=document.createElement('canvas');fxCv.width=900;fxCv.height=470;
  if(fxCv.style)fxCv.style.cssText='position:absolute;left:0;top:0;width:100%;height:100%;z-index:8;pointer-events:none';
  const host=cv.parentElement;if(host&&host.appendChild)host.appendChild(fxCv);
  fxCx=fxCv.getContext('2d');
  aimCv=document.createElement('canvas');aimCv.width=900;aimCv.height=470;
  if(aimCv.style)aimCv.style.cssText='position:absolute;left:0;top:0;width:100%;height:100%;z-index:15;pointer-events:none';
  if(host&&host.appendChild)host.appendChild(aimCv);
  aimCx=aimCv.getContext('2d');
}
function addSpecialImpactFx(x,y,hero,side,dir,blocked,skipBoom){
  if(hero==='Vespera')return;   // V66: o impacto do especial da Véspera não tem tremor; só a névoa (drawFogLayer) aparece
  if(hero==='Dolmen'){if(!skipBoom)addQuakeFx(x,0,true);if(!blocked)hitReact={side,start:performance.now(),fire:true,dir};return}   // V26: terremoto do Dolmen
  if(hero==='Kaelen'){if(!skipBoom)addBigExplosion(x,y,dir);if(!blocked)hitReact={side,start:performance.now(),fire:true,dir};return}   // V24: o especial do Kaelen agora é a GRANDE EXPLOSÃO
  const now=performance.now(),fire=hero==='Kaelen',parts=[],R=Math.random,S=CHAR_SCALE*(fire?KAELEN_FX:1);
  for(let i=0;i<(fire?30:18);i++){
    const a=fire?(-Math.PI/2+(R()-.5)*Math.PI*1.7):(R()*Math.PI*2);
    parts.push({t:'p',a,sp:(fire?3+R()*7:2+R()*5.5)*S,size:(fire?2+R()*3:5+R()*8)*S,rot:R()*6.28,vr:(R()-.5)*.35,life:fire?500+R()*500:700+R()*500});
  }
  for(let i=0;i<(fire?8:9);i++)parts.push({t:'s',ox:(R()-.5)*50*S,oy:(R()-.5)*30*S,vx:(R()-.5)*.35,vy:-(.35+R()*.6),size:(18+R()*20)*S,delay:60+R()*160,life:700+R()*400});
  if(!fire)for(let i=0;i<9;i++)parts.push({t:'t',ox:(R()-.5)*120*S,oy:(R()-.5)*100*S,size:(6+R()*8)*S,delay:R()*350,life:350+R()*250});
  specialFx.push({x,y,start:now,fire,parts,dur:1300,k:(fire?KAELEN_FX:1)});
  hitReact=blocked?null:{side,start:now,fire,dir};
  shakeDur=fire?340:260;shakeAmp=fire?10:5;shakeUntil=now+shakeDur;
}
// ===== V26: DOLMEN — constantes do especial TERREMOTO e do ataque comum =====
const DOLMEN_SPECIAL_AREA=115;   // V37: antes 100 (área de DANO do terremoto, +15%)                       // área (px do jogo) em que o terremoto causa dano cheio, a partir do ponto de impacto
const DOLMEN_QUAKE={n:3,gap:48,r:40,center:1.10,outer:.90,onTarget:.70};   // V57: cratera do MEIO +10% (44), as de fora -10% (36); se o terremoto ACERTA o alvo, todas ficam 30% menores   // V40: r 38 -> 43 (+13%). Antes da V37: gap 46 / r 32   // V37: antes gap 46 / r 32 (raio de DESTRUIÇÃO de cada cratera +19%; largura total do buraco ~+15%)                // o terremoto abre 3 crateras em fila: espaçamento entre elas e raio de cada uma
const DOLMEN_NORMAL_DMG_MULT=1.15;   // V57: ataque padrão do Dolmen causa +15% de dano
function baseDmgOf(h,atk){return atk==='special'?(h==='Karai'?KARAI_SPEAR_DMG:SPECIAL_DMG):(h==='Dolmen'?10*DOLMEN_NORMAL_DMG_MULT:10)}
const DOLMEN_NORMAL_CRATER=27;                       // cratera do ataque comum do Dolmen (a padrão é ~22)
// V45: yRef (opcional) = altura REAL do impacto quando o tiro acertou a barriga de uma ilha: as crateras vizinhas procuram a borda de baixo mais próxima dessa altura
function edgeYNear(x,yRef){const xi=Math.max(0,Math.min(GM_W-1,Math.floor(x)));for(let d=0;d<=60;d++){for(const y of [yRef+d,yRef-d]){if(y>=1&&y<GM_H-3&&solidAt(xi,y)&&!solidAt(xi,y+3))return y}}return yRef}
function dolmenQuakeCraters(x,yRef,onTarget){   // V57: onTarget=true quando o golpe acertou o alvo (direto ou na área): crateras 30% menores
  const offs=[0];for(let k=1;k<=(DOLMEN_QUAKE.n-1)/2;k++){offs.push(-k*DOLMEN_QUAKE.gap,k*DOLMEN_QUAKE.gap)}
  const kk=onTarget?DOLMEN_QUAKE.onTarget:1;
  for(const o of offs){const xx=Math.max(20,Math.min(880,x+o)),rr=Math.round(DOLMEN_QUAKE.r*(o===0?DOLMEN_QUAKE.center:DOLMEN_QUAKE.outer)*kk*10)/10;addCrater(xx,yRef===undefined?ground(xx):(o===0?yRef:edgeYNear(xx,yRef)),1,rr)}
}
// ===== V26: efeito do TERREMOTO: anéis de poeira no chão, rachaduras incandescentes, pedras voando, poeira e tremor forte =====
let quakeFx=[];
function addQuakeFx(x,y,onGround){
  const now=performance.now(),R=Math.random,gy=onGround?Math.min(ground(Math.max(0,Math.min(900,x))),440):y,rocks=[],dust=[],cracks=[];
  for(let i=0;i<26;i++)rocks.push({a:-Math.PI/2+(R()-.5)*1.9,sp:2.2+R()*6.4,sz:2.6+R()*4.4,rot:R()*6.28,vr:(R()-.5)*.35,life:900+R()*900,glow:R()<.4,ox:(R()-.5)*110});
  for(let i=0;i<16;i++)dust.push({ox:(R()-.5)*200,sz:16+R()*22,delay:R()*260,life:900+R()*700,rise:14+R()*42,drift:(R()-.5)*44});
  for(const sg of [-1,1])for(let k=0;k<3;k++){
    const pts=[],start=64+k*10;let dx=start,cyo=0;
    for(let j=0;j<8;j++){const xx=x+sg*dx,gg=ground(Math.max(0,Math.min(900,xx)));if(gg<FALL_Y&&gg>0)pts.push([sg*dx,gg-gy-1+cyo]);dx+=(10+R()*12)*(.8+R()*.4);cyo=(R()-.5)*4}
    if(pts.length>2)cracks.push({pts,delay:k*45+R()*70,w:1.6+R()*1.6})
  }
  quakeFx.push({x,y:gy,start:now,dur:2300,rocks,dust,cracks});
  shakeDur=950;shakeAmp=13;shakeUntil=now+950;
}
function drawQuakeFx(){
  if(!fxCx||!quakeFx.length)return;const g=fxCx,now=performance.now(),TAU=Math.PI*2;
  quakeFx=quakeFx.filter(f=>now-f.start<f.dur);
  const eo=u=>1-Math.pow(1-Math.min(1,Math.max(0,u)),3);
  for(const f of quakeFx){
    const t=now-f.start,fr=t/16.667;g.save();g.translate(f.x,f.y);
    if(t<170){const a=.55*(1-t/170),gr=g.createRadialGradient(0,-6,0,0,-6,120);gr.addColorStop(0,'rgba(255,225,150,'+a+')');gr.addColorStop(1,'rgba(255,150,40,0)');g.fillStyle=gr;g.beginPath();g.ellipse(0,-6,150,70,0,0,TAU);g.fill()}
    for(const [dl,mx,al] of [[0,240,.6],[150,175,.45],[300,120,.32]]){const p=(t-dl)/950;if(p<0||p>=1)continue;const rx=10+mx*eo(p);g.fillStyle='rgba(160,128,92,'+(al*.35*(1-p))+')';g.beginPath();g.ellipse(0,0,rx,rx*.16,0,0,TAU);g.fill();g.strokeStyle='rgba(205,176,134,'+(al*(1-p))+')';g.lineWidth=9*(1-p)+2;g.stroke()}
    g.globalCompositeOperation='lighter';
    for(const c of f.cracks){const p=(t-c.delay)/1600;if(p<0||p>1)continue;const al=p<.18?p/.18:1-(p-.18)/.82,reveal=Math.min(1,(t-c.delay)/320),nseg=Math.max(1,Math.ceil(reveal*(c.pts.length-1)));
      for(const [col,wd] of [['rgba(255,120,25,'+(al*.85)+')',c.w*2.4],['rgba(255,236,170,'+al+')',c.w*.9]]){g.strokeStyle=col;g.lineWidth=wd;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(c.pts[0][0],c.pts[0][1]);for(let i=1;i<=nseg;i++)g.lineTo(c.pts[i][0],c.pts[i][1]);g.stroke()}}
    g.globalCompositeOperation='source-over';
    for(const p of f.dust){const tt=t-p.delay;if(tt<0||tt>p.life)continue;const u=tt/p.life,x=p.ox+p.drift*u,y=-p.rise*eo(u)-4,r=p.sz*(.7+1.1*u),a=.5*Math.pow(1-u,1.25)*Math.min(1,u/.1);
      const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(150,120,88,'+a+')');gr.addColorStop(.6,'rgba(120,96,72,'+a*.6+')');gr.addColorStop(1,'rgba(90,72,56,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
    const D=15;
    for(const p of f.rocks){if(t>p.life)continue;const u=t/p.life,q=fr,x=p.ox+Math.cos(p.a)*p.sp*D*(1-Math.exp(-q/D)),y=Math.sin(p.a)*p.sp*D*(1-Math.exp(-q/D))+.5*.06*q*q;
      g.save();g.translate(x,y);g.rotate(p.rot+p.vr*fr);g.fillStyle='rgba(88,76,70,'+(1-Math.max(0,(u-.7)/.3))+')';g.fillRect(-p.sz,-p.sz*.65,p.sz*2,p.sz*1.3);
      g.strokeStyle=(p.glow?'rgba(255,150,50,':'rgba(30,22,18,')+(.9*(1-u))+')';g.lineWidth=1.2;g.strokeRect(-p.sz,-p.sz*.65,p.sz*2,p.sz*1.3);g.restore()}
    g.restore();
  }
}
// ===== V24: GRANDE EXPLOSÃO (especial do Kaelen): clarão, bola de fogo, onda de choque, coluna de fumaça em cogumelo, estilhaços e brasas =====
let boomFx=[];const BOOM_Z=1.15;   // BOOM_Z = tamanho da explosão (1 = padrão). Aumente para ficar maior
function addBigExplosion(x,y,dir){
  const now=performance.now(),R=Math.random,Z=BOOM_Z,P={flames:[],smoke:[],cap:[],debris:[],embers:[]};
  for(let i=0;i<18;i++)P.flames.push({a:-Math.PI/2+(R()-.5)*2.4,d:(6+R()*50)*Z,sz:(24+R()*34)*Z,delay:R()*140,life:520+R()*420,rise:(16+R()*70)*Z});
  for(let i=0;i<14;i++)P.smoke.push({ox:(R()-.5)*34*Z,sz:(22+R()*26)*Z,delay:100+i*36+R()*60,life:1000+R()*700,rise:(70+R()*110)*Z,drift:(R()-.5)*30*Z});
  for(let i=0;i<8;i++)P.cap.push({ang:(i/7-.5)*Math.PI*1.25+(R()-.5)*.25,r:(38+R()*36)*Z,sz:(24+R()*22)*Z,delay:420+R()*240,life:900+R()*500,h:(118+R()*44)*Z});
  for(let i=0;i<26;i++)P.debris.push({a:-Math.PI/2+(R()-.5)*2.7,sp:(3+R()*8)*Z,sz:(2.4+R()*3.6)*Z,rot:R()*6.28,vr:(R()-.5)*.4,life:800+R()*800,dark:R()<.55});
  for(let i=0;i<36;i++)P.embers.push({ox:(R()-.5)*90*Z,oy:(R()-.5)*30*Z,vx:(R()-.5)*.7,vy:-(.45+R()*1.3),sz:1+R()*2.2,delay:R()*320,life:900+R()*1000,ph:R()*6.28});
  boomFx.push({x,y,start:now,dur:2100,P,dir});
  shakeDur=640;shakeAmp=15;shakeUntil=now+shakeDur;
}
function drawBoomFx(){
  if(!fxCx||!boomFx.length)return;const g=fxCx,now=performance.now(),TAU=Math.PI*2,Z=BOOM_Z;
  boomFx=boomFx.filter(f=>now-f.start<f.dur);
  const eo=u=>1-Math.pow(1-Math.min(1,Math.max(0,u)),3);
  for(const f of boomFx){
    const t=now-f.start,fr=t/16.667,P=f.P,gy=Math.max(-40,Math.min(150,ground(f.x)-f.y));
    g.save();g.translate(f.x,f.y);
    // clarão inicial
    if(t<150){const a=.62*(1-t/150),gr=g.createRadialGradient(0,0,0,0,0,200*Z);gr.addColorStop(0,'rgba(255,255,240,'+a+')');gr.addColorStop(.5,'rgba(255,230,160,'+a*.6+')');gr.addColorStop(1,'rgba(255,200,100,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,200*Z,0,TAU);g.fill()}
    // brilho que fica no chão
    {const a=.38*Math.max(0,1-t/1700);if(a>0){g.globalCompositeOperation='lighter';const gr=g.createRadialGradient(0,gy,0,0,gy,80*Z);gr.addColorStop(0,'rgba(255,150,50,'+a+')');gr.addColorStop(1,'rgba(255,80,10,0)');g.fillStyle=gr;g.beginPath();g.ellipse(0,gy,90*Z,34*Z,0,0,TAU);g.fill()}}
    // poeira em anel no chão
    {const p2=t/950;if(p2<1&&gy<110){g.globalCompositeOperation='source-over';const rx=(14+180*eo(p2))*Z;g.fillStyle='rgba(150,118,86,'+(.42*(1-p2))+')';g.beginPath();g.ellipse(0,gy,rx,rx*.17,0,0,TAU);g.fill();g.strokeStyle='rgba(200,170,130,'+(.5*(1-p2))+')';g.lineWidth=3;g.stroke()}}
    // fumaça (coluna) e "chapéu" do cogumelo
    g.globalCompositeOperation='source-over';
    for(const p of P.smoke){const tt=t-p.delay;if(tt<0||tt>p.life)continue;const u=tt/p.life,k=eo(u),x=p.ox+p.drift*u,y=-p.rise*k,r=p.sz*(.7+1.25*u),a=.62*Math.pow(1-u,1.25)*Math.min(1,u/.1);
      const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(66,52,46,'+a+')');gr.addColorStop(.6,'rgba(48,40,38,'+a*.65+')');gr.addColorStop(1,'rgba(30,26,26,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
    for(const p of P.cap){const tt=t-p.delay;if(tt<0||tt>p.life)continue;const u=tt/p.life,k=eo(u),x=Math.sin(p.ang)*p.r*(.35+.9*k),y=-p.h*k+(1-Math.cos(p.ang))*10,r=p.sz*(.8+1.0*u),a=.55*Math.pow(1-u,1.2)*Math.min(1,u/.12);
      const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(82,66,58,'+a+')');gr.addColorStop(.65,'rgba(58,48,44,'+a*.6+')');gr.addColorStop(1,'rgba(36,30,30,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
    // bola de fogo (aditivo)
    g.globalCompositeOperation='lighter';
    {const r=(26+96*eo(t/430))*Z,a=t<300?1:Math.max(0,1-(t-300)/760);
     if(a>0){const gr=g.createRadialGradient(0,0,0,0,0,r);gr.addColorStop(0,'rgba(255,255,230,'+a+')');gr.addColorStop(.25,'rgba(255,215,90,'+a*.95+')');gr.addColorStop(.6,'rgba(255,110,25,'+a*.75+')');gr.addColorStop(1,'rgba(190,30,0,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,r,0,TAU);g.fill()}}
    for(const p of P.flames){const tt=t-p.delay;if(tt<0||tt>p.life)continue;const u=tt/p.life,k=eo(u*1.4),x=Math.cos(p.a)*p.d*k,y=Math.sin(p.a)*p.d*k-p.rise*u,r=p.sz*(.55+.75*Math.sin(Math.min(1,u*1.3)*Math.PI*.5))*(1-u*.35),a=Math.pow(1-u,1.15);
      const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,240,170,'+a+')');gr.addColorStop(.45,'rgba(255,140,30,'+a*.8+')');gr.addColorStop(1,'rgba(200,40,10,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
    // anéis de choque
    for(const [dl,mx] of [[0,190],[110,125]]){const p=(t-dl)/680;if(p<0||p>=1)continue;g.strokeStyle='rgba(255,226,160,'+(1-p)*.85+')';g.lineWidth=(10*(1-p)+1.5)*Z;g.beginPath();g.arc(0,0,(12+mx*eo(p))*Z,0,TAU);g.stroke()}
    // raios
    if(t<340){const u=t/340;g.strokeStyle='rgba(255,225,130,'+(1-u)*.9+')';g.lineWidth=4*Z;g.lineCap='round';for(let i=0;i<12;i++){const an=i*TAU/12+.2,r0=(30+34*u)*Z,r1=(62+150*eo(u))*Z;g.beginPath();g.moveTo(Math.cos(an)*r0,Math.sin(an)*r0);g.lineTo(Math.cos(an)*r1,Math.sin(an)*r1);g.stroke()}}
    // estilhaços/terra (trilha quente nos claros)
    const D=15;
    for(const p of P.debris){if(t>p.life)continue;const u=t/p.life,f1=fr,f0=Math.max(0,fr-1.8);
      const pos=q=>[Math.cos(p.a)*p.sp*D*(1-Math.exp(-q/D)),Math.sin(p.a)*p.sp*D*(1-Math.exp(-q/D))+.5*.06*q*q*Z];const [x1,y1]=pos(f1),[x0,y0]=pos(f0);
      if(!p.dark){g.strokeStyle='rgba(255,'+Math.round(210-130*u)+','+Math.round(70-50*u)+','+(1-u)+')';g.lineWidth=Math.max(.8,p.sz*(1-u*.5));g.lineCap='round';g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke()}}
    g.globalCompositeOperation='source-over';
    for(const p of P.debris){if(t>p.life||!p.dark)continue;const u=t/p.life,q=fr,x=Math.cos(p.a)*p.sp*D*(1-Math.exp(-q/D)),y=Math.sin(p.a)*p.sp*D*(1-Math.exp(-q/D))+.5*.06*q*q*Z;
      g.save();g.translate(x,y);g.rotate(p.rot+p.vr*fr);g.fillStyle='rgba(58,40,28,'+(1-Math.max(0,(u-.7)/.3))+')';g.fillRect(-p.sz,-p.sz*.6,p.sz*2,p.sz*1.2);g.strokeStyle='rgba(255,140,50,'+(.7*(1-u))+')';g.lineWidth=1;g.strokeRect(-p.sz,-p.sz*.6,p.sz*2,p.sz*1.2);g.restore()}
    // brasas
    g.globalCompositeOperation='lighter';
    for(const p of P.embers){const tt=t-p.delay;if(tt<0||tt>p.life)continue;const u=tt/p.life,k=tt/16.667,x=p.ox+p.vx*k+Math.sin(tt/220+p.ph)*5,y=p.oy+p.vy*k,al=(1-u)*(.6+.4*Math.sin(tt/55+p.ph));
      g.fillStyle='rgba(255,190,80,'+al+')';g.beginPath();g.arc(x,y,p.sz*(1-u*.5),0,TAU);g.fill()}
    g.restore();
  }
}
// ===== V24: rajada de faíscas / cacos de gelo quando um ataque comum acerta =====
let burstFx=[];
function addHitBurst(x,y,hero){
  const now=performance.now(),R=Math.random,fire=(hero==='Kaelen'||hero==='Dolmen'),parts=[];
  for(let i=0;i<(fire?18:15);i++)parts.push({a:fire?(-Math.PI/2+(R()-.5)*Math.PI*1.6):(R()*Math.PI*2),sp:(2+R()*4.6)*CHAR_SCALE*1.3,size:(1.5+R()*2.4)*CHAR_SCALE*1.5,life:380+R()*340,rot:R()*6.28});
  burstFx.push({x,y,start:now,fire,parts});
}
function drawBurstFx(){
  if(!fxCx||!burstFx.length)return;const g=fxCx,now=performance.now(),TAU=Math.PI*2;
  burstFx=burstFx.filter(f=>now-f.start<780);
  for(const f of burstFx){
    const t=now-f.start,fr=t/16.667,S=CHAR_SCALE*1.4;g.save();g.translate(f.x,f.y);g.globalCompositeOperation='lighter';
    const p=t/330;if(p<1){g.strokeStyle=f.fire?'rgba(255,200,110,'+(1-p)*.9+')':'rgba(170,240,255,'+(1-p)*.9+')';g.lineWidth=(5*(1-p)+1)*S;g.beginPath();g.arc(0,0,(8+46*(1-Math.pow(1-p,3)))*S,0,TAU);g.stroke()}
    if(t<150){const u=t/150,L=(34-16*u)*S;g.strokeStyle='rgba(255,255,255,'+(1-u)+')';g.lineWidth=3*S;for(const an of [0,Math.PI/2,Math.PI/4,-Math.PI/4]){g.beginPath();g.moveTo(-Math.cos(an)*L,-Math.sin(an)*L);g.lineTo(Math.cos(an)*L,Math.sin(an)*L);g.stroke()}}
    for(const q of f.parts){
      if(t>q.life)continue;const u=t/q.life,D=12,pos=k=>[Math.cos(q.a)*q.sp*D*(1-Math.exp(-k/D)),Math.sin(q.a)*q.sp*D*(1-Math.exp(-k/D))+.5*.05*k*k*CHAR_SCALE],[x,y]=pos(fr),[x0,y0]=pos(Math.max(0,fr-1.6));
      if(f.fire){g.strokeStyle='rgba(255,'+Math.round(220-140*u)+','+Math.round(80-60*u)+','+(1-u)+')';g.lineWidth=Math.max(.8,q.size*(1-u*.6));g.lineCap='round';g.beginPath();g.moveTo(x0,y0);g.lineTo(x,y);g.stroke()}
      else{g.globalCompositeOperation='source-over';g.save();g.translate(x,y);g.rotate(q.rot+fr*.18);g.beginPath();g.moveTo(q.size*1.6,0);g.lineTo(0,q.size*.55);g.lineTo(-q.size,0);g.lineTo(0,-q.size*.55);g.closePath();g.fillStyle='rgba(190,242,255,'+(1-u)+')';g.fill();g.strokeStyle='rgba(30,100,185,'+(1-u)+')';g.lineWidth=1.2;g.stroke();g.restore();g.globalCompositeOperation='lighter'}
    }
    g.restore();
  }
}

// ===================================================================================================================
// V57: NÉVOA VERDE DA VÉSPERA
//  Regra: o especial (projétil novo) deixa uma NÉVOA de raio FOG.r no ponto do impacto (chão OU alvo). O impacto não causa dano e não destrói o cenário.
//  A névoa dura FOG.turns turnos DO ALVO. No FIM do turno de quem NÃO é a dona (V63; antes era no início), se ele AINDA estiver dentro dela,
//  ela causa o dano do especial: ataque da dona e chip no momento do disparo × defesa, chip e escudo do alvo no momento do dano (sem bônus de altura).
//  Dá tempo de sair: quem deixa a área durante o próprio turno não leva o dano da névoa. O dano sai antes do sangramento do Karaí e da passagem de turno.
//  Visual: duas camadas (atrás e na frente dos personagens), texturas de fumaça geradas por código (ruído fractal), sem arquivos extras.
// ===================================================================================================================
const FOG={r:80,turns:2,dyingMs:1100,enterMs:720,ends:0,last:-1};   // r = raio da névoa (px) | turns = duração em turnos | ends/last = contadores internos (1 dano por início de turno)
let FOGTEX=null;
function fogTextures(){
  if(FOGTEX)return FOGTEX;
  const S=160,puffs=[];
  for(let k=0;k<4;k++){
    let sd=(0x9E3779B1*(k+3))>>>0;
    const rnd=()=>{sd=(sd+0x6D2B79F5)>>>0;let t=sd;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};
    const L=[];for(let o=0;o<4;o++){const n=3<<o,a=new Float32Array((n+1)*(n+1));for(let i=0;i<a.length;i++)a[i]=rnd();L.push([n,a])}
    const sm=t=>t*t*(3-2*t);
    const vn=(o,x,y)=>{const n=L[o][0],a=L[o][1];x*=n;y*=n;const xi=Math.min(n-1,Math.floor(x)),yi=Math.min(n-1,Math.floor(y)),fx=sm(x-xi),fy=sm(y-yi),i=yi*(n+1)+xi;return(a[i]*(1-fx)+a[i+1]*fx)*(1-fy)+(a[i+n+1]*(1-fx)+a[i+n+2]*fx)*fy};
    const fbm=(x,y)=>vn(0,x,y)*.5+vn(1,x,y)*.27+vn(2,x,y)*.15+vn(3,x,y)*.08;
    const cl=v=>v<0?0:(v>.999?.999:v);
    const c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d'),im=g.createImageData(S,S),d=im.data;
    for(let y=0;y<S;y++)for(let x=0;x<S;x++){
      const u=x/(S-1),v=y/(S-1),dx=u-.5,dy=v-.5,r=Math.hypot(dx,dy)*2,w=fbm(u,v),uw=cl(u+(w-.5)*.55),vw=cl(v+(w-.5)*.55),n=fbm(uw,vw);   // n = ruído com distorção (aspecto de fumaça)
      const rid=1-Math.abs(vn(1,uw,vw)*2-1),fall=Math.max(0,1-r);   // rid = filamentos (cristas do ruído)
      let a=Math.pow(fall,.65)*(.35+1.15*n)-.2+(rid-.5)*.3*fall;a=Math.max(0,Math.min(1,a*1.9))*.82;
      const sh=Math.max(0,Math.min(1,.5-dx*.55-dy*.8+(n-.5)*1.3+(rid-.5)*.4));   // luz vinda de cima/esquerda + relevo do ruído
      let R,G,B;if(sh<.5){const q=sh*2;R=6+30*q;G=62+96*q;B=38+30*q}else{const q=(sh-.5)*2;R=36+156*q;G=158+97*q;B=68+52*q}
      const i=(y*S+x)*4;d[i]=R;d[i+1]=G;d[i+2]=B;d[i+3]=a*255;
    }
    g.putImageData(im,0,0);puffs.push(c);
  }
  const rad=(sz,stops)=>{const c=document.createElement('canvas');c.width=c.height=sz;const g=c.getContext('2d'),gr=g.createRadialGradient(sz/2,sz/2,0,sz/2,sz/2,sz/2);for(const [p,col] of stops)gr.addColorStop(p,col);g.fillStyle=gr;g.fillRect(0,0,sz,sz);return c};
  return FOGTEX={puffs,
    glow:rad(128,[[0,'rgba(200,255,140,.95)'],[.35,'rgba(90,225,95,.5)'],[1,'rgba(30,150,70,0)']]),
    spore:rad(32,[[0,'rgba(235,255,190,1)'],[.4,'rgba(140,255,110,.7)'],[1,'rgba(60,200,80,0)']])};
}
setTimeout(()=>{try{fogTextures()}catch(_){}},2500);   // gera as texturas com o jogo parado (sem engasgo no primeiro impacto)
function fogEO(u){u=u<0?0:(u>1?1:u);return 1-Math.pow(1-u,3)}
function fogBack(u){u=u<0?0:(u>1?1:u);const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(u-1,3)+c1*Math.pow(u-1,2)}   // easeOutBack (passa um pouco e volta)

function addPoisonCloud(x,ownerSide,ownerHero,iy){
  const now=performance.now(),R=Math.random,TAU=Math.PI*2,cxp=Math.max(10,Math.min(890,x)),g0=ground(cxp),gy=g0<FALL_Y-4?g0:(iy!==undefined?iy:g0);
  if(gy>=FALL_Y-4)return;   // sobre o vazio: sem névoa
  const aS=CHARACTER_STATS[ownerHero]||{attack:5,defense:5},chipA=(itemFx[ownerSide]&&itemFx[ownerSide].atk>0)?ITEM_CFG.atk:1,r=FOG.r;
  const puffs=[];
  for(let i=0;i<36;i++){
    const bx=(((i+R()*.9)/36)*2-1)*r*.78,edge=Math.abs(bx)/(r*.78),by=Math.pow(R(),1.1)*r*.72*(1-Math.pow(edge,1.6)*.7),dist=Math.hypot(bx,by*1.3)/r;
    puffs.push({bx,by,size:34+R()*24+(1-edge)*30,tex:(R()*4)|0,rot:R()*TAU,rv:(R()-.5)*.45,w1:.35+R()*.5,w2:.3+R()*.5,ph:R()*TAU,ax:3+R()*7,ay:2+R()*5,al:.45+R()*.3,z:((by>30||edge>.72)&&R()<.62)?1:-1,delay:dist*420+R()*120});
  }
  const spores=[],bubbles=[],burst=[];
  for(let i=0;i<22;i++)spores.push({bx:(R()*2-1)*r*.8,ph:R(),T:2.2+R()*2,h:55+R()*45,sz:5+R()*6,wob:R()*TAU,z:R()<.5?1:-1});
  for(let i=0;i<5;i++)bubbles.push({bx:(R()*2-1)*r*.55,ph:R(),T:3+R()*2,h:38+R()*34,sz:3+R()*3});
  for(let i=0;i<20;i++)burst.push({a:-Math.PI*(.08+R()*.84),sp:1.8+R()*3.6,sz:5+R()*6,life:600+R()*600});
  poisonClouds.push({x:cxp,gy,cy:gy-18,r,owner:ownerSide,ownerHero,born:now,turnsLeft:FOG.turns,dying:0,seed:R()*100,
    atkMult:(1+(aS.attack-5)*.075)*chipA,puffs,spores,bubbles,burst,drops:[],pulseAt:0,pulseTo:null});
  try{fogTextures()}catch(_){}
  showToast('\u2620 NÉVOA VERDE! Quem está dentro leva dano agora e no fim de cada turno',2400);
}
// V67: dano da névoa NA HORA do impacto (1º dano). Mesma conta do fim de turno; depois a névoa continua os FOG.turns turnos normais.
function fogDmgOn(atkMult,side){const tHero=side==='player'?hero:enemyHero,dS=CHARACTER_STATS[tHero]||{attack:5,defense:5},chipD=itemFx[side].def>0?ITEM_CFG.def:1,blocked=itemFx[side].shield>0;
  return{blocked,dmg:blocked?0:Math.max(1,Math.round(SPECIAL_DMG*atkMult*(1-(dS.defense-5)*.05)*chipD))}}
function fogInside(cx,cy,r,side){const tx=side==='player'?px:ex,ty=ground(tx)-43*CHAR_SCALE;return Math.hypot(tx-cx,ty-cy)<=r}
function fogImpactHit(c){   // c = névoa recém-criada; afeta todos menos a dona
  const res={hit:false,killed:false};if(!c)return res;
  for(const side of ['player','enemy']){
    if(side===c.owner||!fogInside(c.x,c.cy,c.r,side))continue;
    const now=performance.now(),R=Math.random,tx=side==='player'?px:ex,ty=ground(tx)-43*CHAR_SCALE,{dmg,blocked}=fogDmgOn(c.atkMult,side);
    c.pulseAt=now+250;c.pulseTo={x:tx,y:ty};c.drops=[];for(let i=0;i<12;i++)c.drops.push({sx:c.x+(R()*2-1)*c.r*.6,sy:c.gy-10-R()*50,delay:R()*260,sz:6+R()*5});
    if(blocked){addBlockFx(side,tx);continue}
    if(side==='player')php=Math.max(0,php-dmg);else ehp=Math.max(0,ehp-dmg);
    hpBarUntil[side]=now+3000;damageFx.push({x:tx,y:ground(tx)-(132*CHAR_SCALE+26),dmg,label:'-'+dmg,kind:'poison',heavy:false,mult:1,start:now});res.hit=true;
    try{addHitReact(side,tx<c.x?-1:1,'Vespera')}catch(_){}
    if((side==='player'?php:ehp)<=0)res.killed=true;
  }
  if(res.hit)update();
  return res;
}
// V63: FIM de um turno (depois de o personagem jogar e se mover): quem NÃO é a dona e AINDA está dentro da névoa leva o dano do especial. Devolve {killed,hit}.
// Antes (V57-V62) o dano saía no INÍCIO do turno do alvo, sem tempo de sair; agora ele joga primeiro e pode escapar da área.
function fogTurnEnd(side){
  const res={killed:false,hit:false};
  // V63: turnEnded roda UMA vez por turno (jogada normal, tempo esgotado ou vigia: caminhos que se excluem), então não há guarda de repetição aqui
  if(gameOver||!poisonClouds.length)return res;
  const now=performance.now(),R=Math.random,tx=side==='player'?px:ex,ty=ground(tx)-43*CHAR_SCALE;
  for(const c of poisonClouds){
    if(c.dying||c.owner===side)continue;
    if(Math.hypot(tx-c.x,ty-c.cy)>c.r)continue;
    const tHero=side==='player'?hero:enemyHero,dS=CHARACTER_STATS[tHero]||{attack:5,defense:5},chipD=itemFx[side].def>0?ITEM_CFG.def:1,blocked=itemFx[side].shield>0;
    const dmg=blocked?0:Math.max(1,Math.round(SPECIAL_DMG*c.atkMult*(1-(dS.defense-5)*.05)*chipD));
    c.pulseAt=now;c.pulseTo={x:tx,y:ty};c.drops=[];for(let i=0;i<12;i++)c.drops.push({sx:c.x+(R()*2-1)*c.r*.6,sy:c.gy-10-R()*50,delay:R()*260,sz:6+R()*5});
    if(blocked){addBlockFx(side,tx)}
    else{
      if(side==='player')php=Math.max(0,php-dmg);else ehp=Math.max(0,ehp-dmg);
      hpBarUntil[side]=now+3000;damageFx.push({x:tx,y:ground(tx)-(132*CHAR_SCALE+26),dmg,label:'-'+dmg,kind:'poison',heavy:false,mult:1,start:now});res.hit=true;
      if((side==='player'?php:ehp)<=0){res.killed=true;break}
    }
  }
  if(!res.killed)for(const c of poisonClouds)if(!c.dying&&c.owner!==side&&c.turnsLeft>0)c.turnsLeft--;   // envelhece só nos turnos do ALVO
  if(!res.killed)for(const c of poisonClouds)if(!c.dying&&c.owner!==side&&c.turnsLeft<=0)c.dying=now;   // V63: já deu os 2 danos -> começa a se dissipar
  if(res.killed){triggerDefeatFx();gameOver=true;stopTurnClock();update();endTimer=setTimeout(showEndScreen,1100)}
  else if(res.hit)update();
  return res;
}
function fogNextTurn(){FOG.ends++}   // V63: avança o contador de turnos (1 dano por fim de turno)
function aiTurnBegin(){   // início do turno da IA (substitui a chamada direta da IA, com 700 ms de espera)
  if(gameOver)return;
  chooseAiShot();
}
function drawFogLayer(g,front){   // front=false: atrás dos personagens (canvas principal) | front=true: na frente deles (canvas de efeitos)
  if(!g||!poisonClouds.length)return;
  const now=performance.now(),TAU=Math.PI*2;
  if(front)poisonClouds=poisonClouds.filter(c=>!(c.dying&&now-c.dying>=FOG.dyingMs));
  if(!poisonClouds.length)return;
  const T=fogTextures();
  for(const c of poisonClouds){
    const t=now-c.born,gy=c.gy,X=c.x,r=c.r,dy=c.dying?Math.min(1,(now-c.dying)/FOG.dyingMs):0;
    if(dy>=1)continue;
    const fade=Math.pow(1-dy,1.3),ent=Math.min(1,t/FOG.enterMs),entA=Math.min(1,t/260),breath=.86+.14*Math.sin(t/430+c.seed),pul=c.pulseAt?Math.max(0,1-(now-c.pulseAt)/900):0;
    g.save();
    if(!front){
      // névoa rasteira no chão + brilho do miolo
      g.save();g.translate(X,gy-3);g.scale(1,.3);g.globalAlpha=Math.min(1,.42*fade*entA*(1+pul*.6));g.drawImage(T.glow,-r*1.12,-r*1.12,r*2.24,r*2.24);g.restore();
      g.globalCompositeOperation='lighter';
      {const gr0=r*.82*(.6+.4*fogBack(ent));g.globalAlpha=Math.min(1,(.2*breath+pul*.32)*fade*entA);g.drawImage(T.glow,X-gr0,gy-26-gr0,gr0*2,gr0*2)}
      g.globalCompositeOperation='source-over';
      // cúpula do campo: o círculo real de dano (centro a 18 px do chão), só acima do chão
      g.save();g.globalAlpha=1;g.beginPath();g.rect(X-r-8,gy-18-r-8,2*r+16,r+8+18);g.clip();
      {const fa=Math.min(1,t/420)*fade,cy0=gy-18;
        const gr=g.createRadialGradient(X,cy0,r*.15,X,cy0,r);gr.addColorStop(0,'rgba(120,255,110,0)');gr.addColorStop(.7,'rgba(90,235,100,'+(.09*fa)+')');gr.addColorStop(1,'rgba(150,255,130,'+((.3+pul*.25)*fa)+')');
        g.fillStyle=gr;g.beginPath();g.arc(X,cy0,r,0,TAU);g.fill();
        g.lineWidth=3.4;g.strokeStyle='rgba(6,60,26,'+((.32+pul*.2)*fa)+')';g.beginPath();g.arc(X,cy0,r-1,0,TAU);g.stroke();
        g.setLineDash([10,7]);g.lineDashOffset=-t/70;g.lineWidth=1.8;g.strokeStyle='rgba(190,255,150,'+((.78+pul*.22)*fa)+')';g.beginPath();g.arc(X,cy0,r-1,0,TAU);g.stroke();g.setLineDash([])}
      g.restore();
      // anel rúnico no chão (marca o raio real do dano)
      g.save();g.translate(X,gy);g.scale(1,.24);
      {const ra=Math.min(1,t/380)*fade;
        g.globalAlpha=.4*ra;g.strokeStyle='#063c1a';g.lineWidth=9;g.beginPath();g.arc(0,0,r*.975,0,TAU);g.stroke();
        g.globalAlpha=.85*ra;g.strokeStyle='#b4ff90';g.lineWidth=4.5;g.setLineDash([12,9]);g.lineDashOffset=-t/55;g.beginPath();g.arc(0,0,r*.975,0,TAU);g.stroke();
        g.setLineDash([]);g.globalAlpha=.28*ra;g.lineWidth=2.4;g.beginPath();g.arc(0,0,r*.9,0,TAU);g.stroke();
        g.globalAlpha=.55*ra;g.lineWidth=3;g.beginPath();for(let i=0;i<12;i++){const a=i/12*TAU+t/2600;g.moveTo(Math.cos(a)*r*.9,Math.sin(a)*r*.9);g.lineTo(Math.cos(a)*r*.99,Math.sin(a)*r*.99)}g.stroke()}
      g.restore();
      // onda de choque da entrada
      if(t<720){const u=t/720,e=fogEO(u);g.save();g.globalAlpha=1;g.translate(X,gy);g.scale(1,.24);g.strokeStyle='rgba(205,255,160,'+(.9*(1-u))+')';g.lineWidth=9*(1-u)+1.5;g.beginPath();g.arc(0,0,12+r*1.18*e,0,TAU);g.stroke();g.restore()}
      // clarão do impacto
      if(t<280){const u=t/280;g.globalCompositeOperation='lighter';g.globalAlpha=.85*(1-u);const q=r*.9*(.5+.5*fogEO(u));g.drawImage(T.glow,X-q,gy-24-q,q*2,q*2);g.globalCompositeOperation='source-over'}
      // pulso de dano: anel do centro até a borda
      if(pul>0){const u=1-pul,e=fogEO(u);g.save();g.globalAlpha=1;g.translate(X,gy);g.scale(1,.24);g.strokeStyle='rgba(220,255,140,'+(.85*pul)+')';g.lineWidth=8*pul+1.5;g.beginPath();g.arc(0,0,10+r*e,0,TAU);g.stroke();g.restore()}
    }
    // fumaça (cada puff vive em UMA camada: atrás ou na frente dos personagens)
    for(const p of c.puffs){
      if((p.z>0)!==front)continue;
      const lt=t-p.delay;if(lt<=0)continue;
      const sc=fogBack(Math.min(1,lt/560)),mv=fogEO(Math.min(1,lt/650)),sw=Math.sin(t/1000*p.w1*TAU*.35+p.ph),sw2=Math.cos(t/1000*p.w2*TAU*.3+p.ph*1.7);
      const tx=X+p.bx+sw*p.ax,ty=gy-6-p.by+sw2*p.ay-dy*(26+p.by*.5),x=X+(tx-X)*mv,y=(gy-14)+(ty-(gy-14))*mv;
      const sz=p.size*Math.max(.01,sc)*(1+.05*Math.sin(t/700+p.ph))*(1+dy*.5);
      g.globalAlpha=Math.min(1,p.al*Math.min(1,lt/260)*fade*(front?.48:.95)*(1+pul*.45));
      g.save();g.translate(x,y);g.rotate(p.rot+p.rv*t/1000);g.drawImage(T.puffs[p.tex],-sz/2,-sz/2,sz,sz);g.restore();
    }
    // partículas luminosas
    g.globalCompositeOperation='lighter';
    for(const s of c.spores){   // esporos subindo
      if((s.z>0)!==front)continue;
      const u=((t/1000/s.T)+s.ph)%1,x=X+s.bx+Math.sin(u*7+s.wob)*7,y=gy-4-u*s.h,z=s.sz;
      g.globalAlpha=Math.min(1,Math.sin(u*Math.PI)*.85*fade*entA);g.drawImage(T.spore,x-z/2,y-z/2,z,z);
    }
    if(front&&t<1300)for(const b of c.burst){   // jorro da entrada
      if(t>b.life)continue;
      const u=t/b.life,fr=t/16.667,D=15,k=b.sp*D*(1-Math.exp(-fr/D)),x=X+Math.cos(b.a)*k,y=gy-6+Math.sin(b.a)*k+.5*.075*fr*fr,z=b.sz*(1-.4*u);
      g.globalAlpha=Math.min(1,(1-u)*.95);g.drawImage(T.spore,x-z/2,y-z/2,z,z);
    }
    if(front&&c.pulseAt&&c.pulseTo&&now-c.pulseAt<900)for(const d of c.drops){   // gotas que correm para a vítima no pulso de dano
      const u=(now-c.pulseAt-d.delay)/560;if(u<=0||u>=1)continue;
      const e=u*u*(3-2*u),x=d.sx+(c.pulseTo.x-d.sx)*e,y=d.sy+(c.pulseTo.y-d.sy)*e-Math.sin(u*Math.PI)*26;
      g.globalAlpha=1-u*.5;g.drawImage(T.spore,x-d.sz/2,y-d.sz/2,d.sz,d.sz);
    }
    g.globalCompositeOperation='source-over';
    if(front){   // bolhas que sobem e estouram
      g.lineWidth=1.4;
      for(const b of c.bubbles){
        const u=((t/1000/b.T)+b.ph)%1,x=X+b.bx+Math.sin(u*9+b.ph*6)*4;
        if(u<.82){const y=gy-8-(u/.82)*b.h,a=Math.min(1,u*6)*.7*fade*entA;g.globalAlpha=a;g.strokeStyle='rgba(215,255,185,1)';g.fillStyle='rgba(120,235,110,.25)';g.beginPath();g.arc(x,y,b.sz,0,TAU);g.fill();g.stroke();g.globalAlpha=a*.9;g.fillStyle='#fff';g.beginPath();g.arc(x-b.sz*.3,y-b.sz*.35,b.sz*.25,0,TAU);g.fill()}
        else{const k=(u-.82)/.18,y=gy-8-b.h;g.globalAlpha=(1-k)*.7*fade*entA;g.strokeStyle='rgba(215,255,185,1)';g.beginPath();g.arc(x,y,b.sz*(1+k*1.8),0,TAU);g.stroke()}
      }
      if(!c.dying){   // selo com os turnos que faltam
        const n=Math.max(1,c.turnsLeft),bx=X,by=gy-r*.98,k=fogBack(Math.min(1,t/500));
        g.globalAlpha=.92*entA;g.fillStyle='rgba(8,48,24,.88)';g.strokeStyle='#9dff7a';g.lineWidth=1.6;g.beginPath();g.arc(bx,by,9*k,0,TAU);g.fill();g.stroke();
        g.fillStyle='#eaffc8';g.font='900 11px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(String(n),bx,by+.5);
      }
    }
    g.restore();
  }
}
function drawPoisonClouds(){drawFogLayer(fxCx,true)}   // camada da FRENTE (a de trás é desenhada em draw0, antes dos personagens)

function drawSpecialFx(){
  if(!fxCx)return;
  const g=fxCx,now=performance.now(),S0=CHAR_SCALE,TAU=Math.PI*2;
  g.clearRect(0,0,900,470);
  specialFx=specialFx.filter(f=>now-f.start<f.dur);
  const eo=u=>1-Math.pow(1-Math.min(1,Math.max(0,u)),3);
  for(const f of specialFx){
    const t=now-f.start,fr=t/16.667,S=S0*(f.k||1);
    g.save();g.translate(f.x,f.y);
    // --- additive glow layer ---
    g.globalCompositeOperation='lighter';
    if(f.poison){
      const r=(30+76*eo(t/420))*S,a=Math.max(0,1-t/950);const gr=g.createRadialGradient(0,0,0,0,0,r);gr.addColorStop(0,'rgba(180,255,150,'+a*.85+')');gr.addColorStop(.42,'rgba(60,230,90,'+a*.62+')');gr.addColorStop(1,'rgba(15,120,45,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,r,0,TAU);g.fill();if(t<700){g.strokeStyle='rgba(135,255,145,'+a*.8+')';g.lineWidth=3*S;g.beginPath();g.arc(0,0,(20+110*eo(t/700))*S,0,TAU);g.stroke()}
    }else if(f.fire){
      const r=(28+78*eo(t/380))*S,a=t<260?1:Math.max(0,1-(t-260)/420);
      if(a>0){const gr=g.createRadialGradient(0,0,0,0,0,r);gr.addColorStop(0,'rgba(255,255,230,'+a+')');gr.addColorStop(.3,'rgba(255,205,70,'+a*.95+')');gr.addColorStop(.65,'rgba(255,100,20,'+a*.7+')');gr.addColorStop(1,'rgba(200,30,0,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,r,0,TAU);g.fill()}
      if(t<150){g.fillStyle='rgba(255,255,255,'+(.85*(1-t/150))+')';g.beginPath();g.arc(0,0,(60+t*.5)*S,0,TAU);g.fill()}
      if(t<320){const u=t/320;g.strokeStyle='rgba(255,220,120,'+(1-u)*.9+')';g.lineWidth=4*S;g.lineCap='round';for(let i=0;i<10;i++){const an=i*TAU/10+.3,r0=(26+30*u)*S,r1=(54+110*eo(u))*S;g.beginPath();g.moveTo(Math.cos(an)*r0,Math.sin(an)*r0);g.lineTo(Math.cos(an)*r1,Math.sin(an)*r1);g.stroke()}}
    }else{
      if(t<140){g.fillStyle='rgba(235,252,255,'+(.9*(1-t/140))+')';g.beginPath();g.arc(0,0,(58+t*.5)*S,0,TAU);g.fill()}
      const a=Math.max(0,1-t/620),r=(24+70*eo(t/500))*S;
      if(a>0){const gr=g.createRadialGradient(0,0,0,0,0,r*1.2);gr.addColorStop(0,'rgba(255,255,255,'+a+')');gr.addColorStop(.45,'rgba(140,235,255,'+a*.8+')');gr.addColorStop(1,'rgba(40,150,255,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,r*1.2,0,TAU);g.fill()}
      if(t<520){const u=t/520,RR=(20+100*eo(u))*S;g.beginPath();for(let i=0;i<24;i++){const rr=i%2?RR*.34:RR*(0.8+.35*(((i/2)*7)%5)/5),an=i*TAU/24-Math.PI/2;const px=Math.cos(an)*rr,py=Math.sin(an)*rr;i?g.lineTo(px,py):g.moveTo(px,py)}g.closePath();g.fillStyle='rgba(170,240,255,'+(.5*(1-u))+')';g.fill();g.strokeStyle='rgba(255,255,255,'+(.9*(1-u))+')';g.lineWidth=2*S;g.stroke()}
    }
    // shockwave rings (both)
    for(const [dl,mx] of [[0,140],[130,95]]){const p=(t-dl)/620;if(p<0||p>=1)continue;g.strokeStyle=f.fire?'rgba(255,190,90,'+(1-p)*.9+')':(f.poison?'rgba(105,255,125,'+(1-p)*.9+')':'rgba(170,240,255,'+(1-p)*.9+')');g.lineWidth=(7*(1-p)+1)*S;g.beginPath();g.arc(0,0,(18+mx*eo(p))*S,0,TAU);g.stroke()}
    // sparks / sparkles (additive)
    const D=14;
    for(const p of f.parts){
      if(p.t==='p'&&f.fire){
        if(t>p.life)continue;const u=t/p.life,f1=fr,f0=Math.max(0,fr-1.6);
        const pos=q=>[Math.cos(p.a)*p.sp*D*(1-Math.exp(-q/D)),Math.sin(p.a)*p.sp*D*(1-Math.exp(-q/D))+.5*.05*q*q*S];
        const [x1,y1]=pos(f1),[x0,y0]=pos(f0);
        g.strokeStyle='rgba(255,'+Math.round(235-150*u)+','+Math.round(90-70*u)+','+(1-u)+')';g.lineWidth=Math.max(.6,p.size*(1-u*.6));g.lineCap='round';g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();
      }else if(p.t==='t'){
        const tt=t-p.delay;if(tt<0||tt>p.life)continue;const u=tt/p.life,al=Math.sin(u*Math.PI),sz=p.size*(.6+.6*u);
        g.fillStyle='rgba(220,250,255,'+al+')';g.beginPath();g.moveTo(p.ox,p.oy-sz);g.lineTo(p.ox+sz*.22,p.oy-sz*.22);g.lineTo(p.ox+sz,p.oy);g.lineTo(p.ox+sz*.22,p.oy+sz*.22);g.lineTo(p.ox,p.oy+sz);g.lineTo(p.ox-sz*.22,p.oy+sz*.22);g.lineTo(p.ox-sz,p.oy);g.lineTo(p.ox-sz*.22,p.oy-sz*.22);g.closePath();g.fill();
      }
    }
    g.globalCompositeOperation='source-over';
    // smoke / mist + ice shards (normal blending)
    for(const p of f.parts){
      if(p.t==='s'){
        const tt=t-p.delay;if(tt<0||tt>p.life)continue;const u=tt/p.life,k=tt/16.667,sz=p.size*(.6+1.0*u);
        const px0=p.ox+p.vx*k,py0=p.oy+p.vy*k,al=(f.fire?.55:.5)*(1-u),cc=f.fire?'60,48,42':'210,242,255',gr=g.createRadialGradient(px0,py0,0,px0,py0,sz);gr.addColorStop(0,'rgba('+cc+','+al+')');gr.addColorStop(.6,'rgba('+cc+','+al*.55+')');gr.addColorStop(1,'rgba('+cc+',0)');g.fillStyle=gr;g.beginPath();g.arc(px0,py0,sz,0,TAU);g.fill();
      }else if(p.t==='p'&&!f.fire){
        if(t>p.life)continue;const u=t/p.life,al=1-Math.max(0,(u-.6)/.4);
        const x=Math.cos(p.a)*p.sp*D*(1-Math.exp(-fr/D)),y=Math.sin(p.a)*p.sp*D*(1-Math.exp(-fr/D))+.5*.05*fr*fr*S;
        g.save();g.translate(x,y);g.rotate(p.rot+p.vr*fr);g.beginPath();g.moveTo(p.size*1.2,0);g.lineTo(0,p.size*.45);g.lineTo(-p.size*.8,0);g.lineTo(0,-p.size*.45);g.closePath();
        g.fillStyle='rgba(190,242,255,'+al+')';g.fill();g.strokeStyle='rgba(30,100,185,'+al+')';g.lineWidth=1.4;g.stroke();g.restore();
      }
    }
    g.restore();
  }
}
function applyShake(){
  const host=cv.parentElement;if(!host||!host.style)return;const now=performance.now();
  if(now<shakeUntil){const m=shakeAmp*(shakeUntil-now)/shakeDur;host.style.transform='translate('+((Math.random()-.5)*2*m).toFixed(1)+'px,'+((Math.random()-.5)*2*m).toFixed(1)+'px)';host._shk=true}
  else if(host._shk){host.style.transform='';host._shk=false}
}
function addHitReact(side,dir,hero){hitReact={side,start:performance.now(),fire:(hero==='Kaelen'||hero==='Dolmen'),dir,small:true}}   // V24: reação do personagem atingido por ataque comum
function applyReact(el,side){
  const now=performance.now(),r=hitReact,dur=(r&&r.small)?540:700;
  if(!r||r.side!==side||now-r.start>dur){if(el._rx){el.style.filter='';el._rx=false}return}
  if(el.style.visibility==='hidden')return;
  const u=(now-r.start)/dur,k=1-u,S=CHAR_SCALE;
  if(r.small){   // ataque comum: pisca em branco, balança e é empurrado um pouco
    const blink=u<.6&&Math.floor((now-r.start)/65)%2===0;
    const jx=Math.sin(u*46)*4*k*S+r.dir*Math.sin(Math.min(1,u*2.4)*Math.PI)*8*S,jy=Math.cos(u*40)*2*k*S;
    el.style.transform='translate('+jx.toFixed(1)+'px,'+jy.toFixed(1)+'px) '+el.style.transform;
    el.style.filter=(blink?'brightness(2.7) saturate(.3)':(r.fire?'brightness('+(1+.55*k).toFixed(2)+') drop-shadow(0 0 '+(11*k).toFixed(0)+'px rgba(255,110,40,'+k.toFixed(2)+'))':'brightness('+(1+.45*k).toFixed(2)+') drop-shadow(0 0 '+(11*k).toFixed(0)+'px rgba(120,230,255,'+k.toFixed(2)+'))'))+' drop-shadow(0 6px 5px rgba(0,0,0,.4))';
    el._rx=true;return;
  }
  const jx=Math.sin(u*50)*6*k*S+r.dir*Math.sin(Math.min(1,u*2.2)*Math.PI)*10*S,jy=Math.cos(u*43)*3*k*S;
  el.style.transform='translate('+jx.toFixed(1)+'px,'+jy.toFixed(1)+'px) '+el.style.transform;
  el.style.filter=(r.fire?'brightness('+(1+1.6*k).toFixed(2)+') drop-shadow(0 0 '+(16*k).toFixed(0)+'px rgba(255,140,30,'+k.toFixed(2)+'))'
                         :'brightness('+(1+.9*k).toFixed(2)+') hue-rotate('+(190*(u<.75?1:Math.max(0,1-(u-.75)/.25))).toFixed(0)+'deg) saturate('+(1+.8*k).toFixed(2)+') drop-shadow(0 0 '+(16*k).toFixed(0)+'px rgba(120,230,255,'+k.toFixed(2)+'))')+' drop-shadow(0 6px 5px rgba(0,0,0,.4))';
  el._rx=true;
}
function drawHitFx(){
  if(!fxCx)return;
  const G=fxCx,now=performance.now();updateAimK();
  // damage numbers (overlay canvas = above the characters)
  damageFx=damageFx.filter(f=>{
    const t=(now-f.start)/1500;if(t>=1)return false;
    const pop=t<.12?.45+(t/.12)*.95:(t<.26?1.4-((t-.12)/.14)*.4:1);
    const rise=1-Math.pow(1-Math.min(1,t/.8),3),a=t<.65?1:Math.max(0,1-(t-.65)/.35);
    const size=(f.heavy?50:(f.kind?(f.kind==='block'?30:44):40))*aimK*pop,x=Math.max(36,Math.min(864,f.x)),y=f.y-rise*34*aimK,txt=f.label||('-'+f.dmg);
    G.save();G.globalAlpha=a;G.translate(x,y);G.font='900 '+size+'px Arial';G.textAlign='center';G.textBaseline='middle';G.lineJoin='round';
    G.lineWidth=Math.max(6,size*.22);G.strokeStyle='#2a0a06';G.strokeText(txt,0,0);
    const gr=G.createLinearGradient(0,-size/2,0,size/2);if(f.kind==='heal'){gr.addColorStop(0,'#eaffd0');gr.addColorStop(.5,'#7ff08a');gr.addColorStop(1,'#18b04a')}else if(f.kind==='bleed'){gr.addColorStop(0,'#ffd0d0');gr.addColorStop(.5,'#ff5a5a');gr.addColorStop(1,'#a80f1f')}else if(f.kind==='poison'){gr.addColorStop(0,'#eaffb8');gr.addColorStop(.5,'#8cf04a');gr.addColorStop(1,'#1e9a2c')}else if(f.kind==='block'){gr.addColorStop(0,'#e6fbff');gr.addColorStop(.5,'#7fe3ff');gr.addColorStop(1,'#2a8fd6')}else{gr.addColorStop(0,'#fff3a0');gr.addColorStop(.5,'#ffc83a');gr.addColorStop(1,'#ff6a1a')}
    G.fillStyle=gr;G.fillText(txt,0,0);
      if(f.mult>=1.05){const lt='ALTURA \u00d7'+f.mult.toFixed(2),ls=Math.round(15*aimK);G.font='800 '+ls+'px Arial';G.lineWidth=Math.max(3,ls*.25);G.strokeStyle='#07101f';G.strokeText(lt,0,-size*.72);G.fillStyle='#a5f3fc';G.fillText(lt,0,-size*.72)}
      G.restore();return true});
  // impact flashes (same as before, now also above the characters)
  hitFx=hitFx.filter(f=>{const t=(now-f.start)/420;if(t>=1)return false;G.save();G.translate(f.x,f.y);G.globalAlpha=1-t;const kk=CHAR_SCALE*(f.k||1),radius=(f.heavy?28+t*78:(f.ice?12+t*34:18+t*48))*kk;const g=G.createRadialGradient(0,0,2,0,0,radius);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.22,f.ice?'rgba(150,245,255,.95)':'rgba(255,225,70,.95)');g.addColorStop(.55,f.ice?'rgba(60,170,255,.70)':'rgba(255,90,25,.75)');g.addColorStop(1,'rgba(255,40,0,0)');G.fillStyle=g;G.beginPath();G.arc(0,0,radius,0,Math.PI*2);G.fill();G.strokeStyle='rgba(255,240,150,'+(1-t)+')';G.lineWidth=4;for(let i=0;i<8;i++){const a=i*Math.PI/4;G.beginPath();G.moveTo(Math.cos(a)*12*kk,Math.sin(a)*12*kk);G.lineTo(Math.cos(a)*(35+t*32)*kk,Math.sin(a)*(35+t*32)*kk);G.stroke()}G.restore();return true})
}
// V19: erro de pontaria da IA (maior = mais burra). A IA calcula o tiro perfeito e depois "mexe" um pouco no ângulo e na força.
let AI_ANGLE_ERR=4.5,AI_POWER_ERR=0.09;   // ângulo: desvio padrão em graus | força: desvio padrão em % da força escolhida
function gaussRand(){return(Math.random()+Math.random()+Math.random()+Math.random()-2)*1.732}
function aiMistake(b){
  const angle=Math.max(15,Math.min(75,b.angle+gaussRand()*AI_ANGLE_ERR));
  const power=Math.max(10,Math.min(100,b.power*(1+gaussRand()*AI_POWER_ERR)));
  return{angle,power,miss:b.miss};
}
function aiBestShot(){
  const mo=muzOff(enemyHero),targetX=px,targetY=ground(px)-48*CHAR_SCALE,startX=ex-mo.dx,startY=ground(ex)-mo.dy;
  let best=null;const cands=[];
  for(let deg=28;deg<=72;deg+=2){
    const a=deg*Math.PI/180;
    for(let p=18;p<=100;p+=2){
      const str=1.8+p*.078;
      let x=startX,y=startY,vx=-Math.cos(a)*str+wind*.018,vy=-Math.sin(a)*str,closest=1e9;
      for(let i=0;i<260;i++){
        x+=vx;y+=vy;vx+=wind*.004;vy+=.115;
        const d=Math.hypot(x-targetX,y-targetY);if(d<closest)closest=d;
        if(y>=ground(x)||x<0||x>900||platSolid(x,y))break;
      }
      cands.push({angle:deg,power:p,miss:closest});
    }
  }
  // V16: pega o tiro mais próximo do alvo cuja trajetória REAL não bate numa ilha (sort estável: sem ilhas o resultado é o de antes)
  cands.sort((u,v)=>u.miss-v.miss);
  best=cands.find((c,i)=>i<400&&!aiPathHitsPlatform(c))||cands[0];
  if(!best){best={angle:45,power:55,miss:999}}
  return best;
}
function aiPlanShot(){return aiMistake(aiBestShot())}
function finishAiAim(){
  // Complete the AI turn after its optional repositioning.
  if(online || turn!=='enemy' || shot) return;
  const aiUsesSpecial=aiSpecial>=3 && Math.random()<0.35;
  const best=aiPlanShot();
  aiAngle=best.angle;
  aiStrength=1.8+best.power*.078;
  attackMode=aiUsesSpecial?'special':'normal';
  status.textContent='IA mirando...';
  update();
  setTimeout(()=>{
    if(turn!=='enemy'||shot)return;
    launch(false,best.power);
  },450);
}
// V65: a IA FOGE da NÉVOA da Véspera. aiFogPen(x) mede o quanto o ponto x (onde o corpo dela fica) está dentro de uma névoa que a machuca:
//   500 + profundidade = DENTRO (leva o dano ao fim do turno) | 30 = faixa de 12 px de margem | 0 = livre.
function aiFogPen(x){
  if(!poisonClouds.length)return 0;
  const ty=ground(x)-43*CHAR_SCALE;let pen=0;
  for(const c of poisonClouds){
    if(c.dying||c.owner==='enemy')continue;   // névoa da própria IA (Véspera x Véspera) não a machuca
    const d=Math.hypot(x-c.x,ty-c.cy);
    pen=Math.max(pen,d<=c.r?500+(c.r-d):(d<c.r+12?30:0));
  }
  return pen;
}
// V72: IA AVALIA O RISCO. Por padrão fica PARADA e ataca; só anda se houver um lugar claramente mais seguro (ou com tiro melhor).
function aiShotQ(x,coarse){   // menor distância que um tiro consegue chegar do alvo, saindo de x (mesma física da IA)
  const mo=muzOff(enemyHero),tX=px,tY=ground(px)-48*CHAR_SCALE,sX=x-mo.dx,sY=ground(x)-mo.dy,st=coarse?4:2;let best=1e9;
  for(let deg=28;deg<=72;deg+=st){const a=deg*Math.PI/180;
    for(let p=18;p<=100;p+=st){const str=1.8+p*.078;let X=sX,Y=sY,vx=-Math.cos(a)*str+wind*.018,vy=-Math.sin(a)*str,cl=1e9;
      for(let i=0;i<260;i++){X+=vx;Y+=vy;vx+=wind*.004;vy+=.115;const d=Math.hypot(X-tX,Y-tY);if(d<cl)cl=d;if(Y>=ground(X)||X<0||X>900||platSolid(X,Y))break}
      if(cl<best)best=cl}}
  return best;
}
function aiIslandRem(){   // quanto resta de cada ilha (Céus de Adium)
  if(!ISL||!GM)return null;const N=GM_W*GM_H,rem=new Int32Array(ISL.n+1);for(let i=0;i<N;i++)if(GM[i])rem[ISL.lab[i]]++;return rem;
}
function aiRisk(x,rem){
  let r=aiFogPen(x);
  const g=ground(x),s=[-30,-22,-14,0,14,22,30].map(d=>ground(x+d)),bad=s.filter(y=>y>=FALL_Y-10).length;
  if(g>=FALL_Y-18||slippingOffLedge(x,-1))r+=400;else r+=bad*45;
  for(const d of [-48,48])if(ground(x+d)>=FALL_Y-10)r+=25;                                  // beira de buraco/vazio por perto
  if(rem){const xi=Math.max(0,Math.min(GM_W-1,Math.round(x)));let k=0;for(let y=Math.max(0,Math.floor(g));y<Math.min(GM_H,Math.floor(g)+8)&&!k;y++)k=ISL.lab[y*GM_W+xi];
    if(k&&!ISL.gone[k]&&ISL.base[k]>=ISL_MIN){const left=rem[k]/ISL.base[k];if(left<.68)r+=(.68-left)*600}}   // ilha perto de desabar (desaba em 50%)
  const threat=special>=3&&ehp<=40;if(threat)r+=Math.max(0,320-Math.abs(x-px))*.12;         // oponente com especial pronto e IA fraca: distância ajuda
  return r;
}
function aiPickMove(){
  if(frozen.enemy)return{steps:0,target:ex};
  const stride=stepPx('enemy'),rem=aiIslandRem();
  const stayRisk=aiRisk(ex,rem),stayQ=aiShotQ(ex,true),noShot=stayQ>38;
  const stayScore=-stayRisk-(noShot?70:0);
  if(stayRisk<20&&!noShot)return{steps:0,target:ex};   // seguro e com tiro: fica parada e ataca
  let best={steps:0,target:ex,score:stayScore};
  for(const toward of [-1,1])for(let steps=1;steps<=MAX_STEPS;steps++){
    const target=walkReach(ex,toward,steps*stride,px+145,MAPW.hi-5);
    if(Math.abs(target-ex)<steps*stride*.85)continue;
    let safe=true;
    for(let i=1;i<=steps*6;i++){
      const x=ex+(target-ex)*i/(steps*6),samples=[-30,-22,-14,0,14,22,30].map(d=>ground(x+d));
      if(ground(x)>=FALL_Y-18||slippingOffLedge(x,toward)||samples.some(y=>y>=FALL_Y-10)||aiFogPen(x)>=500&&stayRisk<500){safe=false;break}
    }
    if(!safe)continue;
    let sc=-aiRisk(target,rem)-steps*2;
    if(noShot&&steps%2===0)sc-=(aiShotQ(target,true)>38?70:0);else if(noShot)continue;
    if(sc>best.score)best={steps,target,score:sc};
  }
  return best.score>stayScore+20?{steps:best.steps,target:best.target}:{steps:0,target:ex};
}
function chooseAiShot(){
  if(gameOver)return;   // V56: a IA não age (nem se cura) depois do fim da partida
  aiUseItems();   // V24: a IA também usa seus itens
  // AI repositions first (same stride / pit rule as the players), then calculates the shot.
  const pick=aiPickMove(),steps=pick.steps,target=pick.target;
  if(steps>0&&Math.abs(target-ex)>1){const dur=Math.max(520,steps*430);aiMoveFrom=ex;aiMoveTo=target;aiMoveStart=performance.now();aiMovingUntil=aiMoveStart+dur;status.textContent='IA se posicionando...';setTimeout(()=>{ex=aiMoveTo;aiMovingUntil=0;enemyFacing=px>ex?1:-1;finishAiAim()},dur);}
  else finishAiAim();
}
function getCharacterHitboxes(tx,gy,targetHero,flip){
  // V23: retângulos de acerto vêm de SPR[herói].hit (sistema do desenho original); espelham quando o personagem olha para o outro lado
  const S=CHAR_SCALE,raw=sprOf(targetHero).hit;
  return raw.map(([dx,dy,w,h])=>({x:tx+(flip?-(dx+w):dx)*S,y:gy+dy*S,w:w*S,h:h*S}));
}
function segmentHitsRect(x0,y0,x1,y1,r){
  const dx=x1-x0,dy=y1-y0;let t0=0,t1=1;
  const p=[-dx,dx,-dy,dy],q=[x0-r.x,r.x+r.w-x0,y0-r.y,r.y+r.h-y0];
  for(let i=0;i<4;i++){
    if(Math.abs(p[i])<1e-9){if(q[i]<0)return null;continue}
    const t=q[i]/p[i];
    if(p[i]<0){if(t>t1)return null;if(t>t0)t0=t}else{if(t<t0)return null;if(t<t1)t1=t}
  }
  return{x:x0+dx*t0,y:y0+dy*t0,t:t0};
}
// V66: ÁREA DE IMPACTO POR PIXEL (silhueta do quadro parado de cada herói, 1 célula = 1 unidade, margem de 2 un.); antes eram retângulos que cobriam áreas de ar.
const HIT_MASKS={
  Kaelen:{W:134,H:116,ox:-67.2600,oy:-109.2700,cw:1.00388,ch:1.00603,b64:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPAAAAAAAAAAAAAAAAAAAAAD/CAAAAAAAAAAAAAAAAAAAB//4AAAAAAAAAAAAAAAAAAD///AAAAAAAAAAAAAAAAAAf///wAAAAAAAAAAAAAAAAAH///+AAAAAAAAAAAAAAAAAD////gAAAAAAAAAAAAAAAAAf///8AAAAAAAAAAAAAAAAAH////AAAAAAAAAAAAAAAAAP////8AAAAAAAAAAAAAAAAH/////gAAAAAAAAAAAAAAAB/////8AAAAAAAAAAAAAAAAf/////AAAAAAAAAAAAAAAAH/////4AAAAAAAAAAAAAAAB/////+AAAAAAAAAAAAAAAAf/////gAAAAAAAAAAAAAAAH/////8AAAAAAAAAAAAAAAB/////+AAAAAAAAAAAAAAAAf/////gAAAAAAAAAAAAAAAH/////wAAAAAAAAAAAAAAAB/////8AAAAAAAAAAAAAAAAP////+AAAAAAAAAAAAAAAAB/////AAAAAAAAAAAAAAAD+P////wAAAAAAAAAAAAAAH/5////8AAAAAAAAAAAAAAH//f////AAAAAAAAAAAAAAD///////wAAAAAAAAAAAAAB///////8AAAAAAAAAAAAAAf//////+AAAAAAAAAAAAAAP///////AAAAAAAAAAAAAAD///////weAAAAAAAAAAAAA///////8f4AAAAAAAAAAAAf///////f/gAAAAAAAAAAAf/////////8AAAAAAAAAAAf//////////AAAAAAAAAAAf//////////4AAAAAAAAAAP//////////+AAAAAAAAAAH///////////gAAAAAAAAAB///////////4AAAAAAAAAA/////////////AAAAAAAAAP////////////4AAAAAAAAD/////////////AAAAAAAAA/////////////4AAAAAAAAP////////////+AAAAAAAAB/////////////gAAAAAAAAP////////////4AAAAAAAAD////////////+AAAAAAAAAf////////////gAAAAAAAAH////////////8AAAAAAAAB/////////////gAAAAAAAAP////////////8AAAA4AAAH/////////////gAAP/gAAH/////////////4AA//+AAD//////////////AD///wAB///////////////////8AAf///////////////////gAP///////////////////4AD////////////////////AB////////////////////wB////////////////////8A/////////////////////gf////////////////////4P////////////////////+D/////////////////////g/////////////////////4P////////////////////+D/////////////////////g/////////////////////4P////////////////////+D/////////////////////gf////////////////////wH////////////////////8A/////////////////////AH////////////////////gA////////////////////4AP///////////////////8AD///////////////////+AB///////////////////+AAf////////////////9/gAAH////////////////+AAAAB/////////////////wAAAAf////////////////8AAAAH/////////////////gAAAB/////////////////4AAAAf////////////////+AAAAD/////////////////gAAAA/////////////////wAAAAH////////////////8AAAAA////////////////+AAAAAD////////////////gAAAAA////////////////4AAAAAf///////////////+AAAAAP////////////////gAAAAH////////////////wAAAAB////////////////4AAAAA////////////////8AAAAAP///////////////8AAAAAH////////////////AAAAAB////////////////wAAAAAf///////////////+AAAAAH////////////////gAAAAD////////////////8AAAAAf////////////////AAAAAH////////////////4AAAAB////////////////+AAAAAP////////////////gAAAAD////////////////wAAAAAf///////////////8AAAAAD///////////////+AAAAAAf//////////////+AAAAAAH///////////////gAAAAAAf//////////////wAAAAAAD//////////////4AAAAAAAf/////////////8AAAAAAAD/////////////8AAAAAA='},
  Lyra:{W:152,H:126,ox:-76.4150,oy:-120.0300,cw:1.00546,ch:1.00389,b64:'AAAAAAAAAA/4AAAAP/gAAAAAAAAAAAAAAAA//gAAAD/8AAAAAAAAAAAAAAAAP/8AAAB//AAAAAAAAAAAAAAAAD//wAAAf/4AAAAAAAAAAAAAAAA///wAAP/+AAAAAAAAAAAAAAAAH///gAD//wAAAAAAAAAAAAAAAA////AA//4AAAAAAAAAAAAAAAAH///+AP/+AAAAAAAAAAAAAAAAAf///+B//gAAAAAAAAAAAAAAAAB////8f/4AAAAAAAAAAAAAAAAAH///////AAAAAAAAAAAAAAAAAAD//////4AAAAAAAAAAAAAAAAAAf/////+AAAAAAAAAAAAAAAAAAD//////gAAAAAAAAAAAAAAAAAAf/////4AAAAAAAAAAAAAAAAAAD/////+AAAAAAAAAAAEAAAAAAAf/////wAAAAAAAAAADwAAABAAD/////+AAAAAAAAAAB+AAAB4AAf/////4AAAAAAAAAA/wAAA/AAD//////gAAAAAAAAAP/AAAfwCA//////8AAAAAAAAAH/4AAP/n4H//////wAAAAAAAAH//gAH//+A///////AAAAAAAAD//8AP///wH//////4AAAAAAAA///gH///8B///////AAAAAAAAf//8D///+AP//////8AAAAAAAP///g////gD///////gAAAAAAD///4P///4Af//////8AAAAAAB///+D////AH///////gAAAAAAf///x////+////////8AAAAAAH///8f/////////////gAAAAAB////H/////////////8AAAAAAf///x//////////////gAAAAAH///+f/////////////8AAAAAB////n//////////////gAAAAAP///5//////////////4AAAAAD///+f//////////////AAAAAA////n//////////////4AAAAAP///w//////////////+AAAAAD///8P//////////////wAAAAAf//+B//////////////8AAAAAD///Af//////////////gAAAAAf//wH//////////////4AAAAAD//4A///////////////AAAAAAP/+AP//////////////wAAAAAA//gB//////////////+AAAAAAH/4Af//////////////gAAAAAA/+AD//////////////8AAAAAAP/gA///////////////gAAAAAB/8Af//////////////8AAAAAAH/AH///////////////gAAAAAA/wD///////////////4AAAAAAP+A///////////////+AAAAAAB/4P///////////8Af/gAAAAAAf/D///////////4AA/4AAAAAAH/8///////////wAAH8AAAHAAB/////////////wAAA8AAAD4AA/////////////wAAAAAAAB/AAP////////////4AAAAAAAAf4Af////////////+AAAAAAAAP/AP/////////////gAAAAAAAD/wP/////////////4AAAAAAAB/+H/////////////+AAAcAAAAf/z//////////////AAAfwAAAP////////////////wAA/8AAAD//////////////////B//gAAB/////////////////////4AAAf////////////////////+AAAH/////////////////////AAAB/////////////////////wAAAf////////////////////4AAAD////////////////////+AAAA/////////////////////AAAAP////////////////////wAAAf////////////////////8AAB//////////////////////gAD//////////////////////8AB///////////////////////AA///////////////////////4AP//////////////////////+AD///////////////////////AAf//////////////////////wAB//////////////////////wAAP/////////////////////wAAAf////////////////////4AAAD/////////////////////AAAA/////////////////////4AAAH/////////////////////AAAA/////////////////////4AAAP/////////////////////AAAB/////////////////////wAAAP////////////////////+AAAB/////////////////////gAAAH////////////////////8AAAAf////////////////////AAAAD////////////////////wAAAAf///////////////////+AAAAH////////////////////gAAAB////////////////////4AAAA////////////////////+AAAAH////////////////////AAAAA////////////////////wAAAAH///////////////////8AAAAA////////////////////AAAAAH8P/////////////////gAAAAA+Af////////////////4AAAAAHAB//////////8/////8AAAAAAAAf////////9wH////+AAAAAAAAD////////+AB/////AAAAAAAAAf////////gAf////gAAAAAAAAD////////+AD//H/gAAAAAAAAAf////////wAf/wAAAAAAAAAAAB////////+AD/4AAAAAAAAAAAAH////////gAPwAAAAAAAAAAAAAP///////wAAAAAAAAAAAAAAAAAAf/////8AAAAAAAAAAAAAAAAAAB/////8AAAAAAAAAAAAAAAAAAAH////4AAAAAAAAAAAAAAAAAAAAf//4AAAAAAAAAAAAAAAAAAAAAD//8AAAAAAAAAAAAAAAAAAAAAAf/+AAAAAAAAAAAAAAAAAAAAAAH//gAAAAAAAAAAAAAAAAAAAAAA//wAAAAAAAAAAAAAAAAAAAAAAH/4AAAAAAAAAAAAAAAAAAAAAAA/8AAAAAAAAAAAAAAAAAAAAAAAH/AAAAAAAAAAAA'},
  Dolmen:{W:161,H:107,ox:-80.8350,oy:-100.3700,cw:1.00416,ch:1.00215,b64:'AAf//////+AAA/4AAAAAAADgAAAAA///////+AAD/4AAAAAAA/wAAAAB///////8AAf/4AAAAAAD/4AAAAB///////4AB//wAAAAAAP/4AAAAB///////4AP//wAAAAAD//4AAAAB///////wAf//wAAAAA///4AAAAA/7/////gB///gAAAAH///wAAAAAfD/////AH///AAAAA////wAAAAAAH////+Af//+AAAAD////wAAAAAAP////8B///8AAAAP////gAAAAAAP////4H///4AAAA/////gAAAAAAf////8P///wAAAD/////AAAAAAA/////8f///gAAA//////AAAAAA9/////8////AAAD/////+AAAAAH///////////AAAP/////+AAAAA///////////+PgA//////8AAAAD///////////8/gD//////4AAAAP/////////////gP//////4AAAA//////////////A///////wAAAB//////////////D///////gAAAH/////////////+P///////AAAAP/////////////8///////8AAAAf/////////////5///////4AAAB//////////////////////gAAAD/////////////////////+AAAAD/////////////////////4AAAAH/////////////////////AAAAAH////////////////////4AAAAAP////////////////////gAAAAAf///////////////////+AAAAAB////////////////////wAAAAAD////////////////////AAAAAAP///////////////////8AAAAAAf///////////////////4AAAAAA////////////////////wAAAAAD////////////////////wAAAAAH////////////////////gAAAAAP////////////////////gAAAAAf////////////////////wAAAAA/////////////////////4AAAAB/////////////////////4AAAAD/////////////////////4AAAAH/////////////////////8AAAAP/////////////////////4AAAAf/////////////////////4AAAA//////////////////////wAAAB//////////////////////wAAAD//////////////////////gAAAH//////////////////////gAAAP//////////////////////gAAA///////////////////////AAAB///////////////////////AAAB//////////////////////+AAAB//////////////////////+AAAD//////////////////////8AAAD//////////////////////4AAAH//////////////////////wAAAH//////////////////////gAAAP//////////////////////AAAAP/////////////////////+AAAAf/////////////////////8AAAAf/////////////////////4AAAAf/////////////////////gAAAAP////////////////////+AAAAAf////////////////////8AAAAA/////////////////////4AAAAD/////////////////////4AAAAP/////////////////////wAAAA//////////////////////wAAAD//////////////////////gAAAP//////////////////////AAAA//////////////////////+AAAB//////////////////////8AAAH//////////////////////4AAAP//////////////////////wAAAf///////////////////5//AAAA////////////////////h/+AAAD///////////////////+D/8AAAH//////////////////7gD/wAAAf///+H/////////////wAH/gAAB////4P/////////////gAP+AAAD////wf//+H/////////gA/4AAAP////B///4AAf///////AB/gAAAf///8D///gAA///////+AD+AAAB////4D///AAB///////8AH4AAAD////wH//+AAD//9////4AHAAAAH////gP//8AAH//5////wAAAAAAH///+Af//4AAP//z////wAAAAAAP///8A///wAAf//j////4AAAAAAf///wD///wAB///H////4AAAAAB////gP///wAH///H////wAAAAAH///+A////wAf///H////wAAAAAf///+B////gB////P////wAAAAA////+H////gD///+f////wAAAAD////+P////AP/////////wAAAAP////8f////Af/////////wAAAAf////8////+A//////////wAAAB/////7////8D//////////gAAAD/////7////4D//////////gAAAP/////3////wH//////////AAAAf/////j///+AD//////////AAAA//////gAP+AAAH/Af/////+AAAB/////+AAAAAAAAAA//////8AAAD/////8AAAAAAAAAB//////4AAAH/////wAAAAAAAAAB//////wAAAH////+AAAAAAAAAAA//////AAAAB///+AAAAAAAAAAAAP////8AAAA'},
  Karai:{W:155,H:110,ox:-77.5000,oy:-105.0000,cw:1.00000,ch:1.00182,b64:'AAAAAAAAf////4AAAAAAAAAAAAAAAAAAAA/////4AAAAAAAAAAAAAAAAAAAP/////4AAAAAAAAAAAAAAAAAAB//////4AAAAAAAAAAAAAAAAAAH//////wAAAAAAAAAAAAAAAAAAf//////wAAAAAAAAAAAAAAAAAA///////gAAAAAAAAAAAAAAAAAB///////gAAAAAAAAAAAAAAAAAB///////AAAAAAAAAAAAAAAAAAD//////+AAAAAAAAAAAAAAAAAAH//////8AAAAAAAAAAAAAAAAAAf//////8AAAAAAAYAAAAAAAAAB///////4AAAAAAf8AAAAAAAAAH///////wAAAAAP/4AAAAAAAAAf///////wAAAAD//wAAAAAAAAA////////gAAAAf//gAAAAAAAAA////////AAAAB//+AAAAAAAAAB///////+AAAAD//4AAAAAAAAAA///////8AAAAf//wAAAAAAAAAB///////4AAAD///AAAAAAAAAAD///////wAAAf//8AAAAAAAAAAP///////gAAB///4AAAAAAAAAAf///////AAAH///gAAAAAAAAAA///////+AAAf//+AAAAAAAAAAB///////8AAB///4AAAAAAAAAAB///////4AAD///wAAAAAAAAAAA///////wAAP//+AAAAAAAAAAAB///////gAB///gAAAAAAAAAAAH//////+AAP//4AAAAAAAAAAAAf//////8AA///gAAAAAAAAAAAB///////4AD//8AAAAAAAAAAAAH///////gAf//4AAAAAAAAAAAAP//////+AD///wAAAAAAAAAAAA///////8A////wAAAAAAAAAAAB///////4H////gAAAAAAAAAAAH///////wf////AAAAAAAAAAAAP///////h////+AAAAAAAAAAAAf///////n////4AAAAAAAAAAAAf///////P////wAAAAAAAAAAAA//////////5//gAAAAAAAAAAAA//////////j/+AAAAAAAAAAAAAP/////////D/8AAAAAAAAAAAAAf////////8H/wAAAAAAAAAAAAA/////////wD/AAAAAAAAAAAAAA/////////AB+AAAAAAAAAA/8AB////////8AB4AAAAAAAAAH/+AB9///////wAHgAAAAAAAAA//+ABx///////Af////4AAAAAH//+AAB//////+D/////+AAAAAf//+AAD///////f//////AAAAD///8AAH//////////////gAAAP///8AA///////////////wAAA////4A////////////////wAAD////wH////////////////4AAH////Af////////////////4AAf///+A/////////////////4AA////4D/////////////////4AD////wP/////////////////4AH///+B//////////////////wAf//AAH//////////////////wA//4AA///////////////////wD//gAD///////////////////gH//AAP///////////////////gP/8AA////////////////////Af/4AD///////////////////+A//wAP///////////////////8B//gB////////////////////8H//AH////////////////////8H/+Af////////////////////4P/+D/////////////////////wf////////////////////////g/////////////////////////B////////////////////////+B////////////////////////8D////////////////////////4D////////////////////////gH///////////////////////+AH///////////////////////8AH///////////////////x///wAH///////////////////wD//AAH///////////////////gD/8AAD///////////////////AD/wAAB//////////////////+AB/AAAAP/////////////////+AA4AAAAD/////////////////8AAAAAAAH/////////////////4AAAAAAAP/////////////////4AAAAAAA//////////////////8AAAAAAB//////////////////8AAAAAAD//////////////////8AAAAAAP//////8///////////8AAAAAA///////wf/////7////4AAAAAD///4///gP////gD////wAAAAAP///B///gAH//+AH////wAAAAAf//4H///AAP//8AH////wAAAAB///gP///AAf//wAH////wAAAAD//+AP//+AA///gAH////wAAAAH//4Af//+AB//+AAD////wAAAAf//gAf//+AD//8AAD////wAAAA///AAf//+AH//4AAB////gAAAB//+AAf///AP//wAAA////4AAAH//8AAf///g///wAAA////8AAAP//+AAf///x///8AAA////+AAAf//+AAf///x///+AAA////+AAA///+AA////z///8AAA////8AAB///+AAf///j///8AAA////8AAD///8AAf///H///4AAA////4AAD///4AA////P///4AAA////wAAH///wAA///+P///wAAB////gAAP///gAB///4f///gAAB////AA='},
  Vespera:{W:128,H:170,ox:-64.1150,oy:-162.3400,cw:1.00180,ch:1.00000,b64:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/AAAAAAAAAAAAAAAAAAB//8AAAAAAAAAAAAAAAAAD///wAAAAAAAAAAAAAAAAD////AAAAAAAAAAAAAAAAD////4AAAAAAAAAAAAAAAD/////AAAAAAAAAAAAAAAH/////4AAAAAAAAAAAAAAH//////AAAAAAAAAAAAAAH//////4AAAAAAAAAAAAAD///////AAAAAAAAAAAAAD///////wAAAAAAAAAAAAB///////+AAAAAAAAAAAAA////////gAAAAAAAAAAAAf///////8AAAAAAAAAAAAH////////AAAAAAAAAAAAD////////4AAAAAAAAAAAB////////+AAAAAAAAAAAAf////////gAAAAAAAAAAAH////////8AAAAAAAAAAAB/////////GAAAAAAAAAAAf////H////8AAAAAAAAAAH///8AH////wAAAAAAAAAB///+AAA///+AAAAAAAAAB////AAAAP//wAAAAAAAAA////gAAAD///wAAAAAAAAf///wAAAA////AAAAAAAAP///8AAAEf///8AAAAAAAD///+AAAH/////gAAAAAAB////AAAD/////8AAAAAAAf///gAAA//////gAAAAAAP///wAAAf/////4AAAAAAD///8AAAH/////+AAAAAAA////AAAB//////wAAAAAAf///gAAAf/////8AAAAAAH///4AAAP//////gAAAAAB///+Af4B//////4AAAAAA////gf/wP/////8AAAAAAP///wP//B//////AAAAAAD///8H//8//////wAAAAAA////D/////////8AAAAAAP///x/////////+AAAAAAB///8f/////////gAAAAAAf//+P/////////gAAAAAAD///D/////////wAAAAAAA///w/////////8AAAAAAAP//8P/////////AAAAAAAD///j/////////wAAAAAAB///4f////////+AAAAAAA////D/////////gAAAAAAP///wf////////8AAAAAAH///8H/////////AAAAAAB////B/////////4AAAAAAf///4/////////+AAAAAAH///+P/////////gAAAAAB////z/////////4AAAAAAf///8/////////+AAAAAAH////v/////////wAAAAAB////7//////////AAAAAAP///+//////////wAAAAAD////vz////////+AAAAAA/////w/////////gAAAAAP////wH////////8AAAAAD////+A/////////gAAAAAf////gH////////+AAAAAH////+A/////////wAAAAA/////wD////////+AAAAAP////+Af////////gAAAAA/////wH////////4AAAAAH////+D/////////AAAAAA/////w/////////wAAAAAf////9/////////8AAAAAH//////////////+AAAAAB///////////////gAAAAAf//////////////wAAAAAD//////////////8AAAAAA///////////////gAAAAAH//////////////4AAAAAB///////////////AAAAAAP//////////////wAAAAAB//////////////+AAAAAAP//////////////gAAAAAD//////////////4AAAAAAf//////////////AAAAAAD//////////////wAAAAAAf/////////////8AAAAAAD//////////////gAAAAAAf/////////////4AAAAAAB/////////////+AAAAAAAD/////////////gAAAAAAO/////////////4AAAAAAf//////////////AAAAAAP//////////////wAAAAAH///////////////gAAAAD///////////////+AAAAD////////////////wAAAB////////////////+AAAA/////////////////gAAAP////////////////8AAAH/////////////////AAAD/////////////////4AAA/////////////////+AAAf/////////////////wAAH/////////////////+AAB//////////////////wAAf/////////////////8AAP//////////////////AAH//////////////////wAB//////////////////+AA///////////////////gAP//////////////////4AH//////////////////+AB//8////////////////gAf/+P///////////////4AH//j///////////////+AB//w////////////////gA//8P//7////////////4AP/+D//8f///////////+AD//g///D////////////gA//wP//w////////////4AP/4D//4P//////9////+AD/8A//8B///////P////AA/+AP//Af//////z////wAP/gD//gD//////8////4AD/wAf/4A/////P/P///8AA/8AH/+AH////7/z////AAP/AA//AA//////8////gAD/gAP/wAP/////+H///wAA/4AB/8AH//////g///4AAH8AAf/AD//////8H//8AAB/AAH/wA///////j//+AAAPwAD/8AP//////4f/+AAAB4AAf/AB//////+D/+AAAAIAAH/gAf//////Af+AAAAAAAAP4AA/////8AAAAAAAAAAAA8AAAA///4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='}
};
const HITM={};
(function(){for(const k of Object.keys(HIT_MASKS)){const m=HIT_MASKS[k],bin=atob(m.b64),d=new Uint8Array(m.W*m.H);for(let i=0;i<d.length;i++)d[i]=(bin.charCodeAt(i>>3)>>(7-(i&7)))&1;HITM[k]={W:m.W,H:m.H,ox:m.ox,oy:m.oy,cw:m.cw,ch:m.ch,d}}})();
function hitmSolid(m,lx,ly){const i=Math.floor((lx-m.ox)/m.cw),j=Math.floor((ly-m.oy)/m.ch);return i>=0&&j>=0&&i<m.W&&j<m.H&&m.d[j*m.W+i]===1}
function projectileCharacterImpact(p,x0,y0,x1,y1){
  const tx=p.player?ex:px,gy=ground(tx),targetHero=p.player?enemyHero:hero,flipT=(p.player?enemyFacing:facing)*sprOf(targetHero).art<0,m=HITM[targetHero];
  if(!m){let best=null;for(const box of getCharacterHitboxes(tx,gy,targetHero,flipT)){const hit=segmentHitsRect(x0,y0,x1,y1,box);if(hit&&(!best||hit.t<best.t))best=hit}return best}
  const S=CHAR_SCALE,wl=m.W*m.cw,hl=m.H*m.ch,lxMin=flipT?-(m.ox+wl):m.ox;
  const env=segmentHitsRect(x0,y0,x1,y1,{x:tx+lxMin*S,y:gy+m.oy*S,w:wl*S,h:hl*S});
  if(!env)return null;
  const dx=x1-x0,dy=y1-y0,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)*(1-env.t)/.5));
  const solidAt=t=>{const x=x0+dx*t,y=y0+dy*t,lx=(x-tx)/S;return hitmSolid(m,flipT?-lx:lx,(y-gy)/S)};
  let prev=env.t;
  for(let i=0;i<=n;i++){const t=env.t+(1-env.t)*i/n;
    if(solidAt(t)){let lo=prev,hi=t;if(i>0)for(let k=0;k<6;k++){const md=(lo+hi)/2;if(solidAt(md))hi=md;else lo=md}return{x:x0+dx*hi,y:y0+dy*hi,t:hi}}
    prev=t}
  return null;
}
function terrainImpactOnSegment(x0,y0,x1,y1){
  const radius=(shot&&shot.radius)||3,distance=Math.hypot(x1-x0,y1-y0),steps=Math.max(2,Math.ceil(distance));
  let previousT=0;
  for(let i=0;i<=steps;i++){
    const t=i/steps,x=x0+(x1-x0)*t,y=y0+(y1-y0)*t;
    if(hitsGround(x,y,radius)){
      let lo=previousT,hi=t;
      for(let j=0;j<10;j++){
        const m=(lo+hi)/2,mx=x0+(x1-x0)*m,my=y0+(y1-y0)*m;
        if(hitsGround(mx,my,radius))hi=m;else lo=m;
      }
      const tt=hi,ix=Math.max(0,Math.min(900,x0+(x1-x0)*tt)),iy0=y0+(y1-y0)*tt;
      // V45: acertou a BARRIGA (parte de baixo) de uma ilha/saliência? (sólido logo ACIMA do tiro e ar logo ABAIXO). Antes o impacto era sempre "colado" no topo da coluna.
      // Também vale para o FLANCO: se o ponto de contato está bem ABAIXO do topo da coluna (ou a coluna é vazio), o impacto NÃO é no topo.
      const gxv=ground(ix),under=((iy0-radius-2>=0)&&solidAt(ix,iy0-radius-2)&&!solidAt(ix,iy0+radius+2))||gxv>=FALL_Y||iy0>gxv+14;
      return{x:ix,y:under?iy0:gxv,t:tt,under};
    }
    previousT=t;
  }
  return null;
}
// ===================================================================================================================
// V60: PERSONAGENS EM CANVAS PRÓPRIO + FOLHAS DE ANIMAÇÃO (parado / preparando o ataque / disparando)
//  - Cada herói é desenhado num <canvas> dele (heroCvP / heroCvE) na RESOLUÇÃO DO APARELHO. Antes, a Véspera e todo herói andando eram
//    desenhados no canvas principal (900x470, esticado ~2,7x num celular 3x) e ficavam mais borrados que os parados.
//  - Esses canvases são elementos normais da página: o piscar/tremer ao levar dano (applyReact), o congelamento (.frozen) e a queda no buraco
//    (applyFall) voltam a funcionar também na Véspera (o elemento dela ficava oculto e nenhum desses efeitos aparecia).
//  - kaelen/lyra/dolmen/karai _anim.png: grade 3x3 (linhas: parado, mirando, disparando; 3 quadros cada). Os quadros foram registrados ao sprite
//    de arena original (ANIM_DESC): a caixa de acerto e o ponto de saída do tiro continuam valendo. Entre quadros e entre estados os desenhos se
//    misturam (fusão com alfa pré-multiplicado), sem "pulo". A Véspera mantém a folha própria (vespera_anim.png, 6x3).
// ===================================================================================================================
const HERO_CV={p:document.getElementById('heroCvP'),e:document.getElementById('heroCvE')};
const ANIM_DESC={"vespera":{"cols":3,"rows":3,"cw":512,"ch":341,"a":1,"ox":0,"oy":0,"W":512,"H":341}};
const animImg={vespera:vesperaAnim};
// pré-decodifica as folhas grandes durante o carregamento (senão a 1ª vez que cada uma é desenhada decodifica na hora e causa um engasgo no meio da partida).
// Atenção: aqui só se pode citar o que já existe neste ponto do script; as folhas de andar (const mais adiante) entram depois, em setTimeout.
const warmImgs=(list)=>{for(const im of list)try{if(im&&im.decode)im.decode().catch(()=>{})}catch(_){}};
warmImgs(Object.values(animImg).concat([vesperaAnim]));
setTimeout(()=>warmImgs([vesperaWalk,pilotAnim]),1800);
const HA={p:{name:'',k:'',ak:'',aks:0,last:null,prev:null,t0:0,dur:150},e:{name:'',k:'',ak:'',aks:0,last:null,prev:null,t0:0,dur:150}};
const GEO1={fx0:0,fy0:0,fw:1,fh:1};
function walkGeo(name){const pd=(typeof WALKPAD!=='undefined')?WALKPAD[name]:null;return pd?{fx0:-pd.l,fy0:-pd.t,fw:1+pd.l+pd.r,fh:1+pd.t+pd.b}:GEO1}
function actGeo(name){const d=ANIM_DESC[name.toLowerCase()];return{fx0:d.ox/d.W,fy0:d.oy/d.H,fw:d.cw*d.a/d.W,fh:d.ch*d.a/d.H}}
const _heroBox={};
function heroBox(name){   // caixa do canvas do herói, em frações do retângulo do sprite: reúne o sprite, a folha de andar e a folha de animação
  if(_heroBox[name])return _heroBox[name];
  const g=[GEO1,walkGeo(name)];if(ANIM_DESC[name.toLowerCase()])g.push(actGeo(name));
  let x0=0,y0=0,x1=1,y1=1;for(const q of g){x0=Math.min(x0,q.fx0);y0=Math.min(y0,q.fy0);x1=Math.max(x1,q.fx0+q.fw);y1=Math.max(y1,q.fy0+q.fh)}
  return _heroBox[name]={x0,y0,x1,y1};
}
function layerOf(img,cols,rows,fi,ri,geo,w){const cw=img.naturalWidth/cols,ch=img.naturalHeight/rows;return{img,sx:fi*cw,sy:ri*ch,sw:cw,sh:ch,fx0:geo.fx0,fy0:geo.fy0,fw:geo.fw,fh:geo.fh,w:w===undefined?1:w}}
function heroBlend(tkey,name,key,cur,now){   // troca de estado (parado/mira/tiro/andar): fusão rápida do último desenho para o novo
  const A=HA[tkey];
  if(A.name!==name){A.name=name;A.k=key;A.last=null;A.prev=null}
  else if(A.k!==key){const lyraGlide=(name==='Lyra'&&(key==='walk'||A.k==='walk'));A.prev=lyraGlide?A.last:null;A.t0=now;A.dur=120;A.k=key}   // V71: sem fusão de desenhos (era o efeito fantasma); só a Lyra planando mistura 120 ms   // V62: o disparo entra em CORTE SECO (clarão imediato, sem fantasma); as outras trocas misturam por só 100 ms
  let out=cur;
  if(A.prev){const s=(now-A.t0)/A.dur;if(s>=1)A.prev=null;else{const e=s*s*(3-2*s);out=[];for(const l of A.prev)out.push(Object.assign({},l,{w:l.w*(1-e)}));for(const l of cur)out.push(Object.assign({},l,{w:l.w*e}))}}
  A.last=out;return out;
}
function paintHero(cvEl,box,layers,glowPx){   // soma ponderada (alfa pré-multiplicado): 'lighter' com pesos que somam 1 = interpolação correta
  const g=cvEl.getContext('2d'),W=cvEl.width,Hh=cvEl.height,bwF=box.x1-box.x0,bhF=box.y1-box.y0;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,Hh);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  let first=true;
  for(const L of layers){
    if(L.w<.004)continue;
    g.globalAlpha=L.w>1?1:L.w;g.globalCompositeOperation=first?'source-over':'lighter';
    if(glowPx&&first){g.shadowColor='#59ff79';g.shadowBlur=glowPx}else{g.shadowBlur=0;g.shadowColor='rgba(0,0,0,0)'}
    g.drawImage(L.img,L.sx,L.sy,L.sw,L.sh,(L.fx0-box.x0)/bwF*W,(L.fy0-box.y0)/bhF*Hh,L.fw/bwF*W,L.fh/bhF*Hh);
    first=false;
  }
  g.globalAlpha=1;g.globalCompositeOperation='source-over';g.shadowBlur=0;
}
// Aventureiro: camada independente sobre a montaria Véspera. A pose acompanha idle/mira/disparo;
// caminhada usa a pose de condução e o balanço do corpo já aplicado pelo renderer.
function paintVesperaPilot(cvEl,box,state,frame){
  const im=pilotAnim;if(!im||!im.complete||!im.naturalWidth)return;
  const g=cvEl.getContext('2d'),W=cvEl.width,H=cvEl.height,bw=box.x1-box.x0,bh=box.y1-box.y0;
  const row=state==='fire'?2:(state==='aim'?1:0),cw=im.naturalWidth/3,ch=im.naturalHeight/3;
  const dx=(.28-box.x0)/bw*W,dy=(.11-box.y0)/bh*H,dw=.50/bw*W,dh=.60/bh*H;
  g.save();g.globalAlpha=1;g.globalCompositeOperation='source-over';g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.drawImage(im,Math.max(0,Math.min(2,frame))*cw,row*ch,cw,ch,dx,dy,dw,dh);g.restore();
}

// ===================================================================================================================
// V71: TRANSIÇÕES. HM[tkey] = estado das molas (inclinação, compressão, tranco) + amplitude do passo (arranque/freada).
// Só visual (CSS do canvas do herói). Sinais: mdir = para onde o herói olha na tela (+1 direita, -1 esquerda).
// ===================================================================================================================
const HM={p:null,e:null};
const HM_CFG={   // lean = inclinação ao andar (graus) | fk/fl/fs = tranco, inclinação para trás e compressão no disparo
  Kaelen:{lean:1.6,fk:5,fl:3.2,fs:.05},Lyra:{lean:0,fk:4,fl:4.5,fs:.03},Dolmen:{lean:1.1,fk:2.5,fl:1.6,fs:.04},
  Karai:{lean:2.4,fk:4,fl:3,fs:.05},Vespera:{lean:1.8,fk:3.5,fl:2.6,fs:.05}};
function hmGet(tkey,name,now){let h=HM[tkey];if(!h||h.name!==name)h=HM[tkey]={name,t:now,st:'idle',rs:-1,amp:0,wf:0,wd:0,wx:null,
  lean:0,leanV:0,sq:0,sqV:0,kick:0,kickV:0};return h}
function hmSpring(v,vel,target,dt,w,z){const a=w*w*(target-v)-2*z*w*vel;vel+=a*dt;v+=vel*dt;return[v,vel]}
function hmStep(h,state,now,mdir,side,name){   // devolve {tx,rot,sx,sy} (tx em px do jogo, rot em graus de tela)
  const dt=Math.min(.05,Math.max(0,(now-h.t)/1000));h.t=now;const c=HM_CFG[name]||HM_CFG.Kaelen;
  if(state!==h.st){   // eventos de troca de estado
    if(state==='walk'&&h.st!=='walk')h.leanV-=c.lean*14;            // antecipação: recua um tiquinho antes de inclinar para a frente
    if(h.st==='walk'&&state!=='walk')h.sqV-=.9;                     // freada: assenta o peso
    if(state==='aim'&&h.st==='idle')h.sqV-=.7;                      // começa a mirar: agacha de leve
    h.st=state;
  }
  if(recoilShooter===side&&recoilStart!==h.rs&&now>=recoilStart&&now-recoilStart<200){   // disparo: tranco + inclina para trás + comprime
    h.rs=recoilStart;h.kickV-=c.fk*40;h.leanV-=c.fl*20;h.sqV-=c.fs*30;
  }
  const leanT=state==='walk'?c.lean:(state==='aim'?-.6:0),sqT=state==='aim'?-.018:0;
  [h.lean,h.leanV]=hmSpring(h.lean,h.leanV,leanT,dt,14,.42);
  [h.sq,h.sqV]=hmSpring(h.sq,h.sqV,sqT,dt,22,.38);
  [h.kick,h.kickV]=hmSpring(h.kick,h.kickV,0,dt,16,.55);
  const sq=Math.max(-.08,Math.min(.06,h.sq));
  return{tx:h.kick*mdir,rot:h.lean*mdir,sx:1-sq*.55,sy:1+sq};
}
// rodas do Kaelen: discos da própria arte parada girando em volta do eixo (cx,cy,r em px da célula de kaelen_anim.png)
const KAELEN_WHEELS=[[63.33,209.33,17.4],[106.67,199.67,12.4],[139,218.33,13.1],[90.67,223.67,6.8],[207.33,221.67,6.5]];
function kaelenWheels(cvEl,box,L,dist,gpp){
  const g=cvEl.getContext('2d'),W=cvEl.width,H=cvEl.height,bwF=box.x1-box.x0,bhF=box.y1-box.y0;
  const X0=(L.fx0-box.x0)/bwF*W,Y0=(L.fy0-box.y0)/bhF*H,kx=(L.fw/bwF*W)/L.sw,ky=(L.fh/bhF*H)/L.sh;
  g.setTransform(1,0,0,1,0,0);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  for(const [cx,cy,r] of KAELEN_WHEELS){
    const X=X0+cx*kx,Y=Y0+cy*ky,a=dist/(r*gpp),m=r+1.5;
    g.save();g.beginPath();g.arc(X,Y,r*kx,0,Math.PI*2);g.clip();g.translate(X,Y);g.rotate(a);
    g.drawImage(L.img,L.sx+cx-m,L.sy+cy-m,2*m,2*m,-m*kx,-m*ky,2*m*kx,2*m*ky);g.restore();
  }
}
// V72: LYRA: filtro suave da posição na tela (só visual) + intensidade do voo (g = 0..1, pela velocidade)
const LYS={p:null,e:null};
function lyraSmoothX(k,x,now){
  let s=LYS[k];if(!s||Math.abs(x-s.x)>160){s=LYS[k]={x,t:now,g:0};return x}
  const dt=Math.min(64,Math.max(0,now-s.t));s.t=now;
  const nx=s.x+(x-s.x)*(1-Math.exp(-dt/110)),v=dt>0?Math.abs(nx-s.x)/dt:0;s.x=nx;
  const gT=Math.min(1,v/.024);s.g+=(gT-s.g)*(1-Math.exp(-dt/(gT>s.g?140:260)));
  if(Math.abs(x-s.x)<.05)s.x=x;
  return s.x;
}
function syncDomCharacters(){
 const rect=cv.getBoundingClientRect(),sx=rect.width/900,sy=rect.height/470,S=CHAR_SCALE,now=performance.now();
 const setSrc=(el,file)=>{if(!el.src.endsWith(file))el.src=file};
 const set=(el,x,y,name,face,moving=false,moveStartTime=0,dur=520,mdir=0,tkey='p')=>{
    const walkingKaelen=(name==='Kaelen'||name==='Dolmen'||name==='Vespera')&&moving,walkingKarai=(name==='Karai')&&moving;   // V81: Véspera incluída (antes a contagem do passo era zerada a cada quadro e a folha travava no 1º quadro)   // V38: o Karaí anda com balanço por código (sem folha de quadros)   // V26: Dolmen também usa folha de andar própria
    const sp=sprOf(name),slope=slopeFor(tkey,x,sp.w*S);const xs=name==='Karai'?karaiWalk:null,xsOk=!!(moving&&xs&&xs.complete&&xs.naturalWidth>0);   // V42: Karaí/Lyra com folha de andar
    if(!walkingKaelen&&!walkingKarai&&!xsOk)gaitFrame(tkey,x,false,name);
    const isFrozen=!!frozen[tkey==='p'?'player':'enemy'];
    const hv=HERO_CV[tkey],cn='domSprite '+name.toLowerCase()+(moving?' walking':'')+(isFrozen?' frozen':'');
    el.className=cn;hv.className=cn;
    const w=sp.w*S*sx,h=sp.h*S*sy,yb=y+sp.pb*S;
    const sheet=dolmenWalk,sheetOk=sheet.complete&&sheet.naturalWidth>0;
    const side=(tkey==='p'?'player':'enemy'),A=HA[tkey];
    let P=null;   // P = o que desenhar neste quadro: {key, layers, glow, bob, tilt}
    if(xsOk){
      // V42: imagens/karai_walk.png: quadros em loop enquanto anda (a fase vem da distância andada, como no Kaelen e no Dolmen).
      const NF=(name==='Karai'&&xs.naturalWidth/xs.naturalHeight>6)?16:8,frame=(NF===16?(Math.floor(GPH*16)%16,gaitFrame(tkey,x,true,name),Math.floor(GPH*16)%16):gaitFrame(tkey,x,true,name));
      const bob=0,tilt=0;
      let rowK=0;if(name==='Karai'&&xs.naturalHeight/xs.naturalWidth>.1){const hm=hmGet(tkey,name,now);hm.wf=frame;rowK=hm.amp>.78?0:(hm.amp>.38?1:2)}   // V71: arranque com passo crescente
      P={key:'walk',layers:[layerOf(xs,NF,name==='Karai'&&rowK>=0&&xs.naturalHeight/xs.naturalWidth>.1?3:1,frame,rowK,walkGeo(name))],glow:false,bob,tilt};
    }else if(name==='Lyra'&&moving&&animImg.lyra&&animImg.lyra.complete&&animImg.lyra.naturalWidth>0){
        // V72: a Lyra navega com a MESMA arte de quando está parada (sem trocar de desenho); a subida/inclinação vem da velocidade (lyraGlide)
        P={key:'idle',layers:[layerOf(animImg.lyra,3,3,0,0,actGeo(name),1)],glow:false,bob:isFrozen?0:Math.sin(now/560)*4*S*sx,tilt:isFrozen?0:Math.sin(now/830+1.3)*.55};
        emitLyraTrail(tkey,x,y,mdir,now);sfxGlide(tkey,x,now);
    }else if(name==='Vespera'&&moving&&animImg.vespera&&animImg.vespera.complete&&animImg.vespera.naturalWidth>0){
      // V80: a Véspera anda com folha própria (8 quadros: patas levantam e pousam alternadas); a fase vem da distância andada, então a pata não desliza
      const fr=gaitFrame(tkey,x,true,name),wOk=vesperaWalk.complete&&vesperaWalk.naturalWidth>0;
      P={key:'walk',layers:[wOk?layerOf(vesperaWalk,8,1,fr,0,actGeo(name),1):layerOf(animImg.vespera,3,3,0,0,actGeo(name),1)],glow:false,bob:0,tilt:0};
    }else if(name==='Kaelen'&&moving&&animImg.kaelen&&animImg.kaelen.complete&&animImg.kaelen.naturalWidth>0){
      // V71: o Kaelen anda com a PRÓPRIA arte parada (quadro 0): rodas girando conforme a distância + trepidação do motor
      gaitFrame(tkey,x,true,name);
      const L0=layerOf(animImg.kaelen,3,3,0,0,actGeo(name),1);
      P={key:'walk',layers:[L0],glow:false,bob:Math.sin(now/27)*.45*S*sx,tilt:Math.sin(now/41)*.3,wheels:true};
      emitKaelenFx(tkey,x,y,face,now);
    }else if(name==='Dolmen'&&moving&&sheetOk){
      // V71: dolmen_walk.png refeita a partir do quadro parado (8 quadros x 3 linhas de amplitude), na mesma geometria da folha de animação
      const frame=gaitFrame(tkey,x,true,name),hm=hmGet(tkey,name,now);hm.wf=frame;
      const row=hm.amp>.78?0:(hm.amp>.38?1:2);
      P={key:'walk',layers:[layerOf(sheet,8,3,frame,row,actGeo(name))],glow:false,bob:0,tilt:0};
      emitDolmenSmoke(tkey,x,y,face,now);
    }else if(!moving&&(name==='Karai'||name==='Dolmen')&&HM[tkey]&&HM[tkey].name===name&&HM[tkey].amp>.12&&!(shot&&shot.hero===name&&shot.player===(tkey==='p'))&&!(recoilShooter===side&&now-recoilStart<650&&now>=recoilStart)){
      // V71: FREADA: depois de parar, o passo vai diminuindo (linhas de amplitude) até a pose parada
      const hm=HM[tkey],isK=name==='Karai',img=isK?karaiWalk:sheet;
      if(img.complete&&img.naturalWidth>0){const row=hm.amp>.6?1:2;P={key:'walk',layers:[layerOf(img,isK?16:8,3,hm.wf,row,isK?walkGeo(name):actGeo(name))],glow:false,bob:0,tilt:0}}
    }else if(!moving){
      // V60: folha de animação (parado / mirando / disparando) do Kaelen, Lyra, Dolmen e Karaí
      const aS=animImg[name.toLowerCase()];
      if(aS&&aS.complete&&aS.naturalWidth>0){
        const firing=(shot && shot.hero===name && shot.player===(tkey==='p'));
        const recoil=(recoilShooter===side && now-recoilStart<650 && now>=recoilStart);
        const aiming=!firing && !recoil && turn===side && (aimPanel||charging);
        const key=(firing||recoil)?'fire':(aiming?'aim':'idle');
        if(A.ak!==key){A.ak=key;A.aks=now}
        let fi;   // V62: quadro (0..2) da linha. TROCA SECA de quadro, sem mistura: misturar poses diferentes gerava "dupla exposição" (efeito fantasma)
        if(key==='fire'){const t=Math.max(0,now-recoilStart);fi=t<110?0:(t<420?1:2)}   // clarão -> recuo/fumaça -> assenta
        else if(key==='aim'){const t=now-A.aks;fi=t<130?0:(t<300?1:(((t-300)%580)<360?2:1))}   // sobe a tensão e pulsa entre o quadro forte e o intermediário
        else fi=(isFrozen||name==='Lyra')?0:[0,1,2,1][Math.floor(now/340)%4];   // V66: a Lyra fica no quadro 0 (a troca de quadros parecia dança)   // respiração: quadros 0,1,2,1 (ciclo de 1,36 s)
        const r=key==='idle'?0:(key==='aim'?1:2),geo=actGeo(name);
        const layers=[layerOf(aS,3,3,fi,r,geo,1)];
        P={key,layers,glow:false,bob:isFrozen?0:(name==='Lyra'?Math.sin(now/560)*4*S*sx:(key==='idle'?Math.sin(now/680)*1.1*S:0)),tilt:(name==='Lyra'&&!isFrozen)?Math.sin(now/830+1.3)*.55:0};   // V66: a Lyra flutua devagar, como um navio voador   // balanço contínuo e bem pequeno entre as trocas de quadro (a Lyra já paira)
      }
    }
    if(name==='Lyra'&&P&&LYS[tkey]){const gl=LYS[tkey].g;P.bob+=-gl*7*S*sx;P.tilt+=(mdir||1)*gl*4.5}   // V72: voo liso (sobe e inclina conforme a velocidade)
    const dD=DEFS[side],dO=dD?defPose(dD,now,S*sx):null;
    if(dD&&dO.art&&defDrawArt(tkey,dD,now,cv.offsetLeft+x*sx,cv.offsetTop+(yb-CAM.y)*sy,w)){hv.style.visibility='hidden';el.style.visibility='hidden';return}   // V74: arte de derrota no chão
    if(hv._defImg&&!dD)hv._defImg.style.visibility='hidden';
    if(dD){   // V74: fase do golpe: pose parada do herói, sem balanço
      {const aS=animImg[name.toLowerCase()];if(aS&&aS.complete&&aS.naturalWidth)P={key:'idle',layers:[layerOf(aS,3,3,0,0,actGeo(name),1)],glow:false,bob:0,tilt:0}}
    }
    if(P){
      const layers=dD?P.layers:heroBlend(tkey,name,P.key,P.layers,now),box=heroBox(name),dp=Math.min(window.devicePixelRatio||1,3);
      const bw=(box.x1-box.x0)*w,bh=(box.y1-box.y0)*h;
      hv.style.width=bw+'px';hv.style.height=bh+'px';
      hv.style.left=(cv.offsetLeft+x*sx-w/2+box.x0*w)+'px';hv.style.top=(cv.offsetTop+(yb-CAM.y)*sy-h+box.y0*h)+'px';   // V29: -CAM.y = câmera
      hv.style.transformOrigin=((.5-box.x0)*w)+'px '+((1-box.y0)*h)+'px';   // gira e espelha em torno do centro/pé do sprite, não do canvas (que tem margem)
      const pw=Math.max(16,Math.round(bw*dp)),ph=Math.max(16,Math.round(bh*dp));
      if(hv.width!==pw||hv.height!==ph){hv.width=pw;hv.height=ph}
      paintHero(hv,box,layers,P.glow?18*S*sx*dp:0);
      if(name==='Vespera'&&!dD){
        const ps=P.key==='fire'?'fire':(P.key==='aim'?'aim':'idle');
        const pf=ps==='fire'?Math.min(2,Math.floor(Math.max(0,now-recoilStart)/150)):(ps==='aim'?Math.min(2,Math.floor((now-(A.aks||now))/180)):Math.floor(now/360)%3);
        paintVesperaPilot(hv,box,ps,pf);
      }
      let mo=null;
      if(!dD){   // V71: camada de movimento (molas) + amplitude do passo
        const hm=hmGet(tkey,name,now),stK=(P.key==='walk'||P.key==='v1')?'walk':((P.key==='fire'||P.key==='aim'||P.key==='v2')?(P.key==='fire'?'fire':'aim'):'idle');
        const dtA=Math.min(.05,Math.max(0,(now-(hm.ta||now))/1000));hm.ta=now;
        hm.amp=moving?Math.min(1,hm.amp+dtA/.2):Math.max(0,hm.amp-dtA/.24);
        mo=hmStep(hm,stK==='fire'?'aim':stK,now,mdir,side,name);
        if(P.wheels){if(hm.wx===null)hm.wx=x;hm.wd+=(x-hm.wx)*mdir;hm.wx=x;const L0=P.layers[0];kaelenWheels(hv,box,L0,hm.wd,L0.fw*sp.w*S/L0.sw)}else if(hm.wx!==null)hm.wx=x;
      }
      if(dO){hv.style.filter=dO.f;hv._def=true}else if(hv._def){hv.style.filter='';hv._def=false}   // V68
      hv.style.transform=(dO?'translate('+dO.tx.toFixed(2)+'px,'+dO.ty.toFixed(2)+'px) ':'')+(mo?'translateX('+(mo.tx*S*sx).toFixed(2)+'px) ':'')+'translateY('+P.bob.toFixed(2)+'px) rotate('+(P.tilt+slope+(dO?dO.rot:0)+(mo?mo.rot:0)).toFixed(2)+'deg) scaleX('+(face?-1:1)+')'+(dO?' scale('+dO.sx.toFixed(3)+','+dO.sy.toFixed(3)+')':(mo?' scale('+mo.sx.toFixed(4)+','+mo.sy.toFixed(4)+')':''));
      hv.style.visibility='visible';el.style.visibility='hidden';
      return;
    }
    // caminho de segurança: a folha ainda não carregou -> sprite normal (como era antes da V60)
    hv.style.visibility='hidden';
    el.style.width=w+'px';el.style.height=h+'px';el.style.left=(cv.offsetLeft+x*sx-w/2)+'px';el.style.top=(cv.offsetTop+(yb-CAM.y)*sy-h)+'px';
    {
      el.style.visibility='visible';
      setSrc(el,stageOf(name));   // V61: reserva (folha ainda sem carregar): card do herói; a Véspera usa vespera_idle
      el.style.objectFit='contain';el.style.objectPosition='50% 100%';
      // Lyra: gentle hover when idle, glide (bob + small tilt) when moving
      // Lyra: paira suavemente; ao andar sobe, inclina para a frente e deixa um rastro de cristais (sem "quadros")
      let bob=0,tilt=0;
      if(name==='Lyra'){
        const idle=isFrozen?0:Math.sin(now/420)*3*S;
        if(moving){
          const pr=Math.max(0,Math.min(1,(now-moveStartTime)/Math.max(1,dur))),env=Math.sin(pr*Math.PI);
          bob=idle*(1-env)-env*(6*S+(Math.sin(now/190)+1)*1.3*S);
          tilt=mdir*env*5+Math.sin(now/230)*.7*env;
          emitLyraTrail(tkey,x,y,mdir,now);sfxGlide(tkey,x,now);
        }else bob=idle;
      }
      let scx=1,scy=1;
      if(name==='Karai'){   // V38: respira parado; andando, a onça "pula" a cada passada (fase ligada à distância andada) e o corpo estica/encolhe
        if(moving){
          gaitFrame(tkey,x,true,name);const gg=gait[tkey],ph=((gg.carry+gg.dist/(gg.stride||13))%1)*Math.PI*2;
          bob=-(.5-.5*Math.cos(ph*2))*3.4*S;tilt=Math.sin(ph*2+.7)*1.7*(mdir||1);scy=1+.032*Math.sin(ph*2+1.1);scx=1-.018*Math.sin(ph*2+1.1);
        }else{const br=Math.sin(now/520);scy=1+.008*br;scx=1-.004*br}
      }
      el.style.transform='translateY('+bob.toFixed(2)+'px) rotate('+(tilt+slope).toFixed(2)+'deg) scaleX('+((face!==(name==='Lyra'&&!!HERO_CARD_ART.Lyra))?-1:1)+') scale('+scx.toFixed(3)+','+scy.toFixed(3)+')';   // o card da Lyra olha para a direita (o sprite antigo olhava para a esquerda)
    }
  };
 // AI walking: move ex smoothly (it used to jump at the end) and face the walking direction
 const aiMoving=!online&&now<aiMovingUntil;
 if(aiMoving){const mp=Math.max(0,Math.min(1,(now-aiMoveStart)/Math.max(1,aiMovingUntil-aiMoveStart)));const me=mp;ex=aiMoveFrom+(aiMoveTo-aiMoveFrom)*me;enemyFacing=aiMoveTo<aiMoveFrom?-1:1}
 const enemyMoving=aiMoving||now<enemyMoveFxUntil,enemyStart=aiMoving?aiMoveStart:enemyMoveStart;
 let vP=visX('player',px),vE=(!online&&aiMoving)?ex:visX('enemy',ex);
   if(hero==='Lyra')vP=lyraSmoothX('p',vP,now);if(enemyHero==='Lyra')vE=lyraSmoothX('e',vE,now);   // V72: posição filtrada (navegação lisa)
   visPos.player=vP;visPos.enemy=vE;
 set(domPlayer,vP,ground(vP)+5*S,hero,facing*sprOf(hero).art<0,now<moveFxUntil,moveStart,520,facing,'p');
 set(domEnemy,vE,ground(vE)+5*S,enemyHero,enemyFacing*sprOf(enemyHero).art<0,enemyMoving,enemyStart,aiMoving?Math.max(1,aiMovingUntil-aiMoveStart):520,enemyFacing,'e');
 applyReact(domPlayer,'player');applyReact(domEnemy,'enemy');applyFall(domPlayer,'player',sy);applyFall(domEnemy,'enemy',sy);
 applyReact(HERO_CV.p,'player');applyReact(HERO_CV.e,'enemy');applyFall(HERO_CV.p,'player',sy);applyFall(HERO_CV.e,'enemy',sy);   // V60: os heróis agora são desenhados nestes canvases
}
// ===== V19: o personagem acompanha a inclinação do terreno =====
const SLOPE_MAX=38,SLOPE_FOOT=.28;   // inclinação máxima (graus) e distância entre os "pés" (fração da largura do sprite, de cada lado)
const slopeS={p:{a:0,t:0},e:{a:0,t:0}};
function slopeFor(key,x,spriteW){
  const hw=spriteW*SLOPE_FOOT,yL=ground(x-hw),yR=ground(x+hw);
  let deg=Math.atan2(yR-yL,2*hw)*180/Math.PI;deg=Math.max(-SLOPE_MAX,Math.min(SLOPE_MAX,deg));
  const s=slopeS[key],now=performance.now();
  if(!s.t)s.a=deg;else s.a+=(deg-s.a)*(1-Math.exp(-Math.min(200,now-s.t)/110));   // suaviza: não "treme" ao andar nem nas bordas de crateras
  s.t=now;return s.a;
}
// ===== V19: pernas do Kaelen acompanham o deslocamento (sem "deslizar") =====
const KAELEN_STRIDE_PX=14;   // quanto o Kaelen avança (px do jogo) a cada ciclo completo de 8 quadros (= 2 passos). MAIOR = pernas mais lentas; MENOR = mais rápidas
const gait={p:{on:false,dist:0,lastX:0,carry:0,lastFr:-1},e:{on:false,dist:0,lastX:0,carry:0,lastFr:-1}};
const DOLMEN_STRIDE_PX=13.32;   // V71: casada com a nova folha (rig)   // V26: quanto o Dolmen avança (px do jogo) a cada ciclo de 8 quadros (4 patas, 2 pisadas pesadas por ciclo). MAIOR = pisadas mais espaçadas
const GAIT_CFG={Vespera:{stride:12,steps:[0,4]},Kaelen:{stride:KAELEN_STRIDE_PX,steps:[2,6]},Dolmen:{stride:DOLMEN_STRIDE_PX,steps:[0,4]},Karai:{stride:11.39,steps:[0,4]},Lyra:{stride:26,steps:[]}};   // steps = quadros em que o(s) pé(s) encosta(m) no chão
function gaitFrame(key,x,walking,heroName){
  const g=gait[key],cfg=GAIT_CFG[heroName||'Kaelen']||GAIT_CFG.Kaelen;
  if(!walking){if(g.on){g.on=false;g.carry=Math.round((((g.carry+g.dist/(g.stride||KAELEN_STRIDE_PX))%1+1)%1)*16)/16}return 0}   // ao parar, guarda a fase: o próximo passo começa na outra perna
  if(!g.on){g.on=true;g.dist=0;g.lastX=x;g.lastFr=-1;g.stride=cfg.stride}
  g.dist+=Math.abs(x-g.lastX);g.lastX=x;
  const fr=Math.min(7,Math.floor(((g.carry+g.dist/g.stride)%1)*8));
  if(fr!==g.lastFr&&cfg.steps.indexOf(fr)>=0&&g.lastFr>=0)sfxStep(key,x,heroName,fr);   // o pé encosta no chão -> som de passo (e poeira, no Dolmen)
  g.lastFr=fr;GPH=(((g.carry+g.dist/g.stride)%1)+1)%1;return fr;
}
let GPH=0;
// ===== V21: a mira (linha, ângulo de saída e disparo) acompanha a INCLINAÇÃO do personagem =====
function tiltOf(side){const k=side==='enemy'?'e':'p';return slopeS[k]?slopeS[k].a:0}
function muzzle(side,fireDir,x,noTilt){   // boca do canhão (Kaelen) / orbe do cajado (Lyra), girada junto com o sprite
  const o=muzOff(side==='enemy'?enemyHero:hero),t=(noTilt?0:tiltOf(side))*Math.PI/180,dx=fireDir*o.dx,dy=-o.dy,c=Math.cos(t),sn=Math.sin(t);
  return{x:x+dx*c-dy*sn,y:ground(x)+dx*sn+dy*c};
}
function resetPose(){for(const k of ['p','e']){slopeS[k].t=0;slopeS[k].a=0;gait[k].on=false;gait[k].carry=0;gait[k].dist=0}}
let lyraTrail=[],trailLast={p:0,e:0};
function emitLyraTrail(key,x,y,dir,now){
  if(now-trailLast[key]<34)return;trailLast[key]=now;const S=CHAR_SCALE,R=Math.random;
  for(let i=0;i<2;i++)lyraTrail.push({x:x-dir*(16+R()*18)*S,y:y-(10+R()*72)*S,vx:-dir*(.25+R()*.55),vy:-(.08+R()*.35),size:(2+R()*3.2)*S*1.25,start:now,life:480+R()*420,star:R()<.45,hue:R()<.5?'150,240,255':'200,185,255'});
  if(lyraTrail.length>110)lyraTrail.splice(0,lyraTrail.length-110);
}
// ===== V23: fumaça da chaminé e poeira dos trilhos do Kaelen enquanto anda =====
let kFx=[];const kFxLast={p:0,e:0,pd:0,ed:0};
function emitKaelenFx(key,x,y,face,now){
  const S=CHAR_SCALE,R=Math.random,sp=SPR.Kaelen,sg=face?-1:1,gy=y-5*S;
  if(now-kFxLast[key]>150){kFxLast[key]=now;kFx.push({k:'s',x:x+sg*sp.smoke[0]*S,y:gy-sp.smoke[1]*S,vx:-sg*(.12+R()*.18),vy:-(.28+R()*.22),size:(2.2+R()*1.6)*S,start:now,life:850+R()*450})}
  if(now-kFxLast[key+'d']>85){kFxLast[key+'d']=now;kFx.push({k:'d',x:x+sg*sp.dust[0]*S,y:gy-sp.dust[1]*S,vx:-sg*(.35+R()*.4),vy:-(.04+R()*.16),size:(1.6+R()*1.6)*S,start:now,life:380+R()*260})}
  if(kFx.length>90)kFx.splice(0,kFx.length-90);
}
function drawKaelenFx(){
  if(!fxCx||!kFx.length)return;const g=fxCx,now=performance.now();
  kFx=kFx.filter(q=>now-q.start<q.life);
  g.save();
  for(const q of kFx){
    const age=now-q.start,u=age/q.life,x=q.x+q.vx*age/16,y=q.y+q.vy*age/16,r=q.size*(1+(q.k==='s'?1.6:1.1)*u);
    const a=(q.k==='s'?.5:.42)*Math.pow(1-u,1.3),c=q.k==='s'?'205,208,214':'170,142,104';
    const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba('+c+','+a+')');gr.addColorStop(1,'rgba('+c+',0)');
    g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
  }
  g.restore();
}
// ===== V26: Dolmen: fumaça das 2 chaminés enquanto anda + poeira (e tremor leve) a cada pisada =====
const kFxLastD={p:0,e:0};
function emitDolmenSmoke(key,x,y,face,now){
  if(now-kFxLastD[key]<130)return;kFxLastD[key]=now;
  const S=CHAR_SCALE,R=Math.random,sp=SPR.Dolmen,sg=face?-1:1,gy=y-5*S,c=sp.smoke[(now/130|0)%2];
  kFx.push({k:'s',x:x+sg*c[0]*S,y:gy-c[1]*S,vx:-sg*(.1+R()*.2),vy:-(.3+R()*.25),size:(2.6+R()*1.8)*S,start:now,life:900+R()*500});
  if(kFx.length>90)kFx.splice(0,kFx.length-90);
}
function dolmenStepFx(key,x,fr){   // fr 4 = patas do par A encostam (NB, FF) | fr 0 = par B (NF, FB)
  const S=CHAR_SCALE,R=Math.random,sp=SPR.Dolmen,now=performance.now(),face=(key==='p'?facing:enemyFacing)<0,sg=face?-1:1,gy=ground(x),idx=(fr===4)?[0,3]:[1,2];
  for(const i of idx){const f=sp.feet[i];for(let k=0;k<3;k++)kFx.push({k:'d',x:x+sg*f[0]*S+(R()-.5)*6*S,y:gy-f[1]*S,vx:(R()-.5)*.9,vy:-(.05+R()*.22),size:(2+R()*2)*S,start:now,life:420+R()*320})}
  if(kFx.length>90)kFx.splice(0,kFx.length-90);
  if(now>=shakeUntil){shakeDur=120;shakeAmp=1.3;shakeUntil=now+120}
}
function drawLyraTrail(){
  if(!fxCx||!lyraTrail.length)return;const g=fxCx,now=performance.now();
  lyraTrail=lyraTrail.filter(q=>now-q.start<q.life);
  g.save();g.globalCompositeOperation='lighter';
  for(const q of lyraTrail){
    const age=now-q.start,u=age/q.life,a=Math.pow(1-u,1.4),x=q.x+q.vx*age/16,y=q.y+q.vy*age/16,r=q.size*(1+.8*(1-u));
    const gr=g.createRadialGradient(x,y,0,x,y,r*2.6);gr.addColorStop(0,'rgba('+q.hue+','+(.8*a)+')');gr.addColorStop(1,'rgba('+q.hue+',0)');
    g.fillStyle=gr;g.beginPath();g.arc(x,y,r*2.6,0,Math.PI*2);g.fill();
    g.fillStyle='rgba(255,255,255,'+a+')';
    if(q.star){g.beginPath();g.moveTo(x,y-r*1.7);g.lineTo(x+r*.35,y-r*.35);g.lineTo(x+r*1.7,y);g.lineTo(x+r*.35,y+r*.35);g.lineTo(x,y+r*1.7);g.lineTo(x-r*.35,y+r*.35);g.lineTo(x-r*1.7,y);g.lineTo(x-r*.35,y-r*.35);g.closePath();g.fill()}
    else{g.beginPath();g.arc(x,y,r*.45,0,Math.PI*2);g.fill()}
  }
  g.restore();
}
const karaiWalk=new Image();   // V42: folhas de andar do Karaí e da Lyra (8 quadros; têm borda extra: ver WALKPAD)
const WALKPAD={Karai:{l:24/560,r:24/560,t:24/398,b:24/398},Lyra:{l:14/325,r:14/325,t:26/269,b:10/269}};   // borda de cada quadro em fração do tamanho do sprite parado
const skyImg=new Image(),dolmenWalk=new Image();skyImg.src='imagens/cenario_ceu_lyra_alto.jpg';
// ===== V27/V29: CÂMERA QUE ACOMPANHA O PROJÉTIL (SÓ NA VERTICAL) =====
// Só entra em ação quando o projétil sobe acima do topo da tela: a câmera sobe junto, mantendo-o visível. Nas laterais NÃO acompanha.
// Com o projétil em altura normal a câmera fica parada (idêntica à V26). Ao terminar o tiro, volta suavemente ao enquadramento normal.
const CAM_TOP_MARGIN=70,CAM_HARD_MARGIN=24,CAM_FOLLOW=.28,CAM_RETURN=.12;   // margem desejada | margem mínima (o projétil nunca passa dela) | suavidade ao seguir | ao voltar
let CAM={y:0,on:false,last:0};
function camUpdate(){
  const now=performance.now(),dt=Math.min(64,CAM.last?now-CAM.last:16.7);CAM.last=now;
  const trk=(shot&&!shot.meteor)?shot:(bombs.length?bombs.reduce((a,b)=>b.y<a.y?b:a):null);   // V36: sem tiro em voo, acompanha a bomba mais alta
  const active=!!(trk&&!gameOver);   // o meteoro da Lyra cai do céu sobre o alvo marcado: mantém a tela fixa
  const ty=active?Math.min(0,trk.y-CAM_TOP_MARGIN):0,k=1-Math.pow(1-(active?CAM_FOLLOW:CAM_RETURN),dt/16.667);
  CAM.y+=(ty-CAM.y)*k;
  if(active&&trk.y-CAM.y<CAM_HARD_MARGIN)CAM.y=trk.y-CAM_HARD_MARGIN;   // nunca deixa o projétil sair pelo topo
  if(!active&&CAM.y>-.5)CAM.y=0;
  CAM.on=CAM.y!==0;
}
function camBegin(g){if(!g||!CAM.on)return;g.save();g.translate(0,-CAM.y)}
function camEnd(g){if(!g||!CAM.on)return;g.restore()}
// ===== V31: CENÁRIO ÚNICO (cenário + céu em UMA imagem) =====
// imagens/cenario_ceu_lyra_alto.jpg é o cenário sem chão com o céu continuando para cima (mesma imagem, sem emenda nem diferença de tom).
// A parte de baixo (a que aparece com a câmera parada) é exatamente o cenário original; o que fica acima só aparece quando a câmera sobe.
// É o ÚNICO arquivo de fundo do cenário (o cenario_sem_chao.jpg e o ceu_alto.jpg não são mais usados). Se ela não carregar, o fundo vira uma cor lisa.
let SKY_TOP_FILL='#187ce9';   // cor lisa usada só acima do topo da imagem (tiros extremamente altos)
const BG_BLUR=1;   // V65: desfoque do FUNDO do cenário. 0 = desligado | 1 = LEVE (padrão, 1 passada) | 2 = médio (2 passadas) | 3 = forte (4 passadas). Só o céu/cenário: personagens, piso e ilhas ficam nítidos.
let SKYB=null,skyTried='';
function boxPass(a,b,w,h,horiz){   // média de 3 vizinhos (raio 1), bordas repetidas
  if(horiz){for(let y=0;y<h;y++){const o=y*w*4;for(let x=0;x<w;x++){const l=o+(x>0?x-1:0)*4,r=o+(x<w-1?x+1:w-1)*4,c=o+x*4;b[c]=(a[l]+a[c]+a[r])/3;b[c+1]=(a[l+1]+a[c+1]+a[r+1])/3;b[c+2]=(a[l+2]+a[c+2]+a[r+2])/3;b[c+3]=255}}}
  else{for(let y=0;y<h;y++){const u=(y>0?y-1:0)*w*4,m=y*w*4,d=(y<h-1?y+1:h-1)*w*4;for(let x=0;x<w;x++){const i=x*4;b[m+i]=(a[u+i]+a[m+i]+a[d+i])/3;b[m+i+1]=(a[u+i+1]+a[m+i+1]+a[d+i+1])/3;b[m+i+2]=(a[u+i+2]+a[m+i+2]+a[d+i+2])/3;b[m+i+3]=255}}}
}
function buildSkyBlur(){   // desfoca UMA vez por mapa: reduz a imagem à metade da resolução do jogo, passa uma média de 3x3 (1, 2 ou 4 vezes, conforme BG_BLUR) e o desenho a amplia de volta (suave)
  SKYB=null;skyTried=skyImg.src;if(!BG_BLUR)return;
  try{const W=skyImg.naturalWidth,H=skyImg.naturalHeight,sc=900/W/2,lw=Math.max(8,Math.round(W*sc)),lh=Math.max(8,Math.round(H*sc));
    const c=document.createElement('canvas');c.width=lw;c.height=lh;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(skyImg,0,0,lw,lh);
    const id=g.getImageData(0,0,lw,lh),d=id.data,t=new Uint8ClampedArray(d.length);
    for(let p=0,np=[0,1,2,4][Math.min(3,Math.max(0,BG_BLUR|0))];p<np;p++){boxPass(d,t,lw,lh,true);boxPass(t,d,lw,lh,false)}
    g.putImageData(id,0,0);SKYB={src:skyImg.src,cv:c,sx:lw/W,sy:lh/H};
  }catch(e){logErr('desfoque',e);SKYB=null}
}
let SKY_BASE_PX=803;   // V41: por mapa (skyBase)   // altura (em pixels) do cenário original dentro da imagem: é a parte que ocupa a tela com a câmera parada
function drawSky(g){
  if(!(skyImg.complete&&skyImg.naturalWidth>0)){g.fillStyle='#3aa9f0';g.fillRect(0,CAM.y,900,470);return}
  const W=skyImg.naturalWidth,H=skyImg.naturalHeight,sy=SKY_BASE_PX/470,extU=Math.max(0,(H-SKY_BASE_PX)/sy);   // extU = altura do céu extra (unidades do jogo) acima do cenário
  const topW=Math.max(CAM.y,-extU),vh=CAM.y+470-topW;                                                         // trecho visível que cai dentro da imagem
  if(CAM.y<-extU){g.fillStyle=SKY_TOP_FILL;g.fillRect(0,CAM.y-2,900,-extU-CAM.y+3)}
  if(skyTried!==skyImg.src)buildSkyBlur();
  if(vh>0){if(SKYB&&SKYB.src===skyImg.src)g.drawImage(SKYB.cv,0,(topW+extU)*sy*SKYB.sy,W*SKYB.sx,vh*sy*SKYB.sy,0,topW,900,vh);else g.drawImage(skyImg,0,(topW+extU)*sy,W,vh*sy,0,topW,900,vh)}
}
function draw(){try{draw0()}catch(e){logErr('quadro',e);requestAnimationFrame(draw)}}
function draw0(){{const tn=performance.now();perfTick(tn);killVisTick(tn);try{defTick(tn)}catch(e){logErr('derrota',e)}}syncAngleLimit();document.body.classList.toggle('aiming',!!(aimPanel&&canAct()));renderSteps();holdTick();netPump();camUpdate();cx.clearRect(0,0,900,470);camBegin(cx);drawSky(cx);drawPlatforms(true);drawTerrainLayer();drawPlatforms(false);drawFogLayer(cx,false);drawAimGuide();syncDomCharacters();drawHpBars();if(shot){try{nfxTrailEmit(shot)}catch(_){}drawProjectile(shot)}drawBombs();camEnd(cx);ensureFxCanvas();if(fxCx){fxCx.clearRect(0,0,900,470);camBegin(fxCx)}drawSpecialFx();drawPoisonClouds();drawDebrisFx();drawLyraTrail();drawKaelenFx();drawBoomFx();drawQuakeFx();drawBurstFx();drawItemFx();drawBleedFx();drawRockFx();try{drawNfx()}catch(e){logErr('nfx',e)}drawAimOverlay();drawEmoFx();drawHitFx();camEnd(fxCx);if(aimCx){aimCx.clearRect(0,0,900,470);camBegin(aimCx);drawSling();camEnd(aimCx)}applyShake();requestAnimationFrame(draw)}
// ===== Walking: wider stride, max steps per turn, and the pit rule =====
const CHAR_K=CHAR_SCALE/0.8;   // fator em relação ao tamanho da V16: a passada e a altura máxima de subida acompanham o tamanho do personagem
const MAX_STEPS=10;   // V57: passos vêm da tabela HERO_STEP_BASE (início do script). 10 passos por turno
function stepPx(side){return heroStepPx(side==='player'?hero:enemyHero)}
const CLIMB_MAX=30*CHAR_K,CLIMB_LOOK=Math.round(16*CHAR_K);   // altura máxima de subida e alcance da "olhada à frente" acompanham o tamanho do personagem        // a wall taller than CLIMB_MAX within CLIMB_LOOK px ahead cannot be climbed
let walkVis={player:null,enemy:null},toastTimer=0;const WALL_MSG='Preso! Destrua a borda do buraco para abrir uma rampa';
function showToast(msg,ms){arenaToast.textContent=msg;arenaToast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>arenaToast.classList.remove('show'),ms||2400)}
function wallAhead(x,dir){const feet=ground(x);let rise=0;for(let d=1;d<=CLIMB_LOOK;d++){const xx=x+dir*d;if(xx<0||xx>900)break;rise=Math.max(rise,feet-ground(xx))}return rise}
// V35: obstáculos do mapa (o pilar): o personagem não atravessa. Testa o corpo (largura 76, alturas g-60..g-6) contra os pixels sólidos do obstáculo.
function obstacleBlocks(x){
  for(const p of platforms){
    if(p.dead||!p.obstacle)continue;
    const g=ground(x),half=38,lx0=Math.max(0,Math.floor(x-half-p.x)),lx1=Math.min(p.w-1,Math.ceil(x+half-p.x)),ly0=Math.max(0,Math.floor(g-60-p.y)),ly1=Math.min(p.h-1,Math.floor(g-6-p.y));
    for(let ly=ly0;ly<=ly1;ly+=2)for(let lx=lx0;lx<=lx1;lx++)if(p.alpha[ly*p.w+lx]>PLATFORM_ALPHA)return true;
  }
  return false;
}
function walkReach(x,dir,dist,minX,maxX){let cur=x,left=dist;while(left>1e-6){const s=Math.min(1,left),nx=cur+dir*s;if(nx<minX||nx>maxX)break;if(wallAhead(cur,dir)>CLIMB_MAX)break;if(obstacleBlocks(nx))break;cur=nx;left-=s}return cur}
function visX(side,x){const w=walkVis[side];if(!w)return x;let t=(performance.now()-w.start)/w.dur;if(t>=1){walkVis[side]=null;return x}return w.from+(w.to-w.from)*t}
function move(d,chain,startAt){
  if(gameOver||shot||turnIntro||turnFired)return;
  if(online?turn!==mySide:turn!=='player')return;
  if(frozen[turn==='player'?'player':'enemy']){showToast('\u2744 Congelado! Sem andar neste turno (ainda pode virar, mirar e atirar)',1800);return}   // V27
  if(stepsThisTurn>=MAX_STEPS){showToast('Máximo de '+MAX_STEPS+' passos por turno');return}
  const side=turn==='player'?'player':'enemy',x0=side==='player'?px:ex,lo=side==='player'?MAPW.lo:px+130,hi=side==='player'?ex-130:MAPW.hi;
  const sp=stepPx(side),x1=walkReach(x0,d,sp,lo,hi);
  if(Math.abs(x1-x0)<2){showToast(wallAhead(x1,d)>CLIMB_MAX?WALL_MSG:'Não dá para avançar mais por aqui');return}
  if(Math.abs(x1-x0)<sp-.5&&wallAhead(x1,d)>CLIMB_MAX)showToast(WALL_MSG);
  const t0=startAt||performance.now();   // passos encadeados começam EXATAMENTE quando o anterior termina (sem paradinha entre eles)
  stepsThisTurn++;walkVis[side]={from:visX(side,x0),to:x1,start:t0,dur:520,chain:!!chain};walkEnd[side]=t0+520;
  // V18: andar vira o personagem para o lado em que anda (mira, régua e tiro acompanham). Para virar SEM andar, toque na seta contrária (grátis).
  aimDir[side]=d;const extra=(holdState.dir===d)?70:0;   // segurando: o sprite continua em "andando" entre um passo e o próximo (sem piscar)
  if(side==='player'){moveStart=t0;moveFxUntil=moveStart+520+extra;facing=d;px=x1;status.textContent='Passos '+stepsThisTurn+'/'+MAX_STEPS}
  else{enemyMoveStart=t0;enemyMoveFxUntil=enemyMoveStart+520+extra;enemyFacing=d;ex=x1;status.textContent='Passos '+stepsThisTurn+'/'+MAX_STEPS}
  applyFaceUI();
  if(online)netAct({t:'move',d:d,c:chain?1:0});if(slippingOffLedge(x1,d)){gameOver=true;stopTurnClock();setTimeout(()=>{if(game.classList.contains('hidden'))return;startFall(side);endTimer=setTimeout(showEndScreen,1900)},540)}
}
// V12: VIRAR — escolhe para que lado o personagem olha, mira e atira. Não gasta passos e não consome o turno.
// Guia de mira, régua, ângulo, DIST e disparo passam a seguir esta direção (útil para destruir a parede de um buraco e escapar).
function turnAim(d){
  if(gameOver||shot||charging||turnIntro||turnFired)return;
  if(online?turn!==mySide:turn!=='player')return;
  d=d<0?-1:1;
  const side=turn==='player'?'player':'enemy';
  aimDir[side]=d;
  if(side==='player')facing=d;else enemyFacing=d;
  aimGuideUntil=performance.now()+AIM_GUIDE_MS;
  if(online)netAct({t:'turn',d:d});const who=(online&&side!==mySide)?'Oponente':'Você';
  const txt=d<0?'olhando para a esquerda ◀':'olhando para a direita ▶';
  status.textContent=who+' · '+txt;showToast(d<0?'Mirando para a esquerda ◀':'Mirando para a direita ▶',1200);
  applyFaceUI();
}
function applyFaceUI(){
  const side=uiSide(),d=aimDir[side];
  for(const id of ['moveL','mMoveL']){const el=document.getElementById(id);if(el)el.classList.toggle('sel',d<0)}
  for(const id of ['moveR','mMoveR']){const el=document.getElementById(id);if(el)el.classList.toggle('sel',d>0)}
}
// ===== V82: MIRA ESTILINGUE (substitui as duas alças da V77) =====
// Toque em QUALQUER ponto livre do cenário e PUXE para trás, como um estilingue: o tiro sai no sentido OPOSTO ao puxão.
// A DIREÇÃO do puxão define o ÂNGULO e o TAMANHO dele define a POTÊNCIA (a mesma régua DIST de sempre). Soltar perto do ponto de toque cancela (nada muda).
// A linha de bolinhas é a trajetória prevista SEM vento até o ponto de queda (o vento só age no tiro). ATIRAR só dispara.
// Um toque simples no personagem abre/fecha o modo mira (fechado, as setas de andar voltam). O teto do ângulo é o do jogo (V45): em terreno plano 75°; o tiro por cima das costas só existe com o personagem inclinado para trás.
const AIM_DRAG_RADIUS=95;   // raio de toque ao redor do personagem (unidades do cenário): um toque simples dentro dele abre/fecha o modo mira
const SLING_PULL=170,SLING_CANCEL=16,SLING_HINT_USES=3;   // puxão (unidades do cenário) que dá 100% de potência. MAIOR = ajuste mais fino | raio da zona de cancelar | a dica animada some depois deste número de puxões
let aimDrag=null,aimHintShown=false,aimPanel=false,slingUses=0,slingPulseAt=0,slingTr={key:'',t:0,pts:null,end:null},slingDemo={key:'',pts:null};
try{slingUses=Math.max(0,parseInt(localStorage.getItem('fb_sling_uses')||'0',10)||0)}catch(_){}
function aimHintOnce(side){if(aimHintShown||side!==progMe())return;aimHintShown=true;showToast('\u261D Puxe para trás em qualquer ponto da tela (estilingue) · toque no herói para voltar a andar',4200)}
cv.style.touchAction='none';
function worldPt(e){const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*900,y:(e.clientY-r.top)/r.height*470+CAM.y}}
function setPower(p){   // potência 0..100 (mesma escala de antes: DIST = potência x 9)
  p=Math.max(0,Math.min(100,+p||0));if(p<2)p=0;p=Math.round(p*10)/10;power=p;
}
function openAimPanel(){
  if(aimPanel)return;aimPanel=true;
  aimGuideUntil=performance.now()+AIM_GUIDE_MS;
}
function closeAimPanel(){aimPanel=false}
function resetAimUI(){aimPanel=false;aimDrag=null;sliderHeld=false;setPower(0)}
// puxão -> ângulo do controle (rel) e potência. O tiro sai no sentido oposto ao puxão: ângulo real = atan2(para baixo, para o lado contrário ao que o herói olha).
// rel = ângulo real - inclinação do terreno (leanOf), limitado ao teto do jogo (angle.min..angle.max, que acompanha a inclinação em syncAngleLimit).
function slingApply(d){
  const side=uiSide(),fd=aimDir[side],tilt=tiltOf(side),vx=d.ax-d.fx,vy=d.fy-d.ay,len=Math.hypot(vx,vy),cr=SLING_CANCEL*Math.max(1,aimK||1);
  d.len=len;
  if(len<cr){d.cancel=true;return}
  d.cancel=false;
  if(!d.moved){d.moved=true;openAimPanel()}
  syncAngleLimit(side);
  const aReal=Math.atan2(vy,fd*vx)*180/Math.PI,rel=Math.max(+angle.min,Math.min(+angle.max,Math.round(aReal-leanOf(tilt,fd))));
  if(String(rel)!==angle.value){angle.value=String(rel);angleLabel.textContent=rel+'\u00B0'}
  const f=Math.max(0,Math.min(1,(len-cr)/(SLING_PULL-cr))),dist=Math.round(f*PWR_MAX_DIST),old=Math.round(power*PWR_MAX_DIST/100);
  if(Math.floor(dist/100)!==Math.floor(old/100)){slingPulseAt=performance.now();try{if(navigator.vibrate)navigator.vibrate(10)}catch(_){}}   // a cada 100 de DIST: número "pula" e o aparelho vibra de leve
  setPower(dist/(PWR_MAX_DIST/100));
}
cv.addEventListener('pointerdown',e=>{
  if(aimDrag||shot||charging||!canAct())return;
  const w=worldPt(e),side=uiSide(),b=charBox(side);
  e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(_){}
  const onHero=Math.hypot(w.x-b.x,w.y-(b.yb-b.h*.5))<=Math.max(AIM_DRAG_RADIUS,b.w*.8);
  aimDrag={id:e.pointerId,kind:'sling',ax:w.x,ay:w.y,fx:w.x,fy:w.y,len:0,cancel:true,moved:false,onHero,a0:Number(angle.value),p0:power};
  sliderHeld=true;aimGuideUntil=performance.now()+AIM_GUIDE_MS;
});
cv.addEventListener('pointermove',e=>{
  const d=aimDrag;if(!d||e.pointerId!==d.id)return;e.preventDefault();
  const w=worldPt(e);d.fx=w.x;d.fy=w.y;slingApply(d);aimGuideUntil=performance.now()+AIM_GUIDE_MS;
});
function endAimDrag(e){
  const d=aimDrag;if(!d||(e&&e.pointerId!==d.id))return;
  aimDrag=null;sliderHeld=false;aimGuideUntil=performance.now()+AIM_GUIDE_MS;
  if(d.cancel){   // soltou perto do ponto de toque: nada muda
    if(d.moved){angle.value=String(d.a0);angleLabel.textContent=d.a0+'\u00B0';setPower(d.p0)}   // puxou e voltou: mantém os valores de antes
    else if(d.onHero&&e&&e.type==='pointerup'){if(aimPanel)closeAimPanel();else openAimPanel()}   // toque simples no personagem: abre/fecha o modo mira
    return;
  }
  slingUses++;try{localStorage.setItem('fb_sling_uses',String(slingUses))}catch(_){}
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(ev,endAimDrag);
// ----- previsão da trajetória (SEM vento) e desenho da mira estilingue -----
function slingData(side,rel,pw){   // a mesma conta do launch(): boca do canhão, ângulo real e velocidade
  const fd=aimDir[side],tilt=tiltOf(side),aDeg=launchAngle(rel,tilt,fd),a=aDeg*Math.PI/180,sx=side==='enemy'?ex:px,hr=side==='enemy'?enemyHero:hero,mz=muzzle(side,fd,sx,false),
    rad=projectileSpec({attack:attackMode==='special'?'special':'normal',hero:hr}).radius,
    str=speedForRange(pw*PWR_MAX_DIST/100,(aDeg>90?180-aDeg:aDeg),rad,(aDeg>90?-1:1)*fd*(mz.x-sx),ground(sx)-mz.y);
  return{fd,aDeg,mz,sx,rad,vx:fd*Math.cos(a)*str,vy:-Math.sin(a)*str}
}
function slingTrace(side){   // trajetória real (terreno, ilhas e personagem), sem vento; em cache enquanto nada muda
  const rel=Math.round(+angle.value),pw=power,fd=aimDir[side],sx=side==='enemy'?ex:px,tx=side==='enemy'?px:ex,now=performance.now(),
    key=[side,fd,rel,pw,tiltOf(side).toFixed(1),Math.round(sx),Math.round(tx),attackMode,hero,enemyHero,craters.length,platforms.length].join('|');
  if(slingTr.key===key&&now-slingTr.t<1200)return slingTr;
  const D=slingData(side,rel,pw),p={x:D.mz.x,y:D.mz.y,vx:D.vx,vy:D.vy,player:side==='player'},pts=[[p.x,p.y]];let end=null;
  const keep=shot;shot={radius:D.rad};   // terrainImpactOnSegment usa o raio do projétil em voo
  try{
    for(let i=0;i<900;i++){
      const x1=p.x+p.vx,y1=p.y+p.vy,ci=projectileCharacterImpact(p,p.x,p.y,x1,y1),gi=terrainImpactOnSegment(p.x,p.y,x1,y1),pi=platformImpactOnSegment(p.x,p.y,x1,y1);
      let bi=null,bt=1e9;for(const im of [ci,gi,pi])if(im&&im.t<bt){bt=im.t;bi=im}
      if(bi){pts.push([bi.x,bi.y]);end={x:bi.x,y:bi.y};break}
      p.x=x1;p.y=y1;p.vy+=.115;pts.push([p.x,p.y]);
      if(p.x<-40||p.x>940||p.y>520)break;
    }
  }finally{shot=keep}
  slingTr={key,t:now,pts,end};return slingTr;
}
function slingSimple(side,rel,pw){   // trajetória leve (só para a dica animada): sem colisão, até o chão
  const key=side+'|'+rel+'|'+pw+'|'+Math.round(side==='enemy'?ex:px);
  if(slingDemo.key===key)return slingDemo.pts;
  const D=slingData(side,rel,pw),pts=[[D.mz.x,D.mz.y]];let x=D.mz.x,y=D.mz.y,vx=D.vx,vy=D.vy;
  for(let i=0;i<700;i++){x+=vx;y+=vy;vy+=.115;pts.push([x,y]);if(y>=ground(Math.max(0,Math.min(899,x)))&&vy>0)break;if(x<-40||x>940)break}
  slingDemo={key,pts};return pts;
}
function slingCol(f){return 'hsl('+Math.round(190-190*Math.max(0,Math.min(1,f)))+',92%,58%)'}   // ciano (fraco) -> vermelho (forte)
function slingText(g,t,x,y,size,fill){g.font='bold '+size+'px Arial';g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=3.5;g.strokeStyle='rgba(7,16,31,.88)';g.strokeText(t,x,y);g.fillStyle=fill||'#fff';g.fillText(t,x,y)}
function slingDots(g,pts,end,side,K,alpha){   // linha de bolinhas espaçadas por igual, do fim do mostrador até o ponto de queda (anel amarelo)
  const KK=Math.max(1,aimK||1),a=launchAngle(+angle.value,tiltOf(side),aimDir[side])*Math.PI/180,half=Math.abs(Math.cos(a))*20*KK+Math.abs(Math.sin(a))*10*KK,
    skip=74*CHAR_SCALE*1.18+14+2*half+6,STEP=15*Math.min(K,1.25),mx=pts[0][0],my=pts[0][1];   // as bolinhas só começam depois do mostrador e da plaquinha do ângulo
  g.save();g.globalAlpha=alpha;g.fillStyle='#fff';g.strokeStyle='rgba(7,16,31,.6)';g.lineWidth=1.2;
  let acc=0;
  for(let i=1;i<pts.length;i++){
    let ax=pts[i-1][0],ay=pts[i-1][1];const bx=pts[i][0],by=pts[i][1];let seg=Math.hypot(bx-ax,by-ay);
    while(seg>0&&acc+seg>=STEP){
      const t=(STEP-acc)/seg;ax+=(bx-ax)*t;ay+=(by-ay)*t;seg=Math.hypot(bx-ax,by-ay);acc=0;
      if(Math.hypot(ax-mx,ay-my)>skip&&(!end||Math.hypot(ax-end.x,ay-end.y)>12*K)){g.beginPath();g.arc(ax,ay,3.2*K,0,6.283);g.fill();g.stroke()}
    }
    acc+=seg;
  }
  if(end){g.beginPath();g.arc(end.x,end.y,8*K,0,6.283);g.fillStyle='rgba(253,224,71,.28)';g.fill();g.lineWidth=2.5;g.strokeStyle='#fde047';g.stroke();g.beginPath();g.arc(end.x,end.y,2.6*K,0,6.283);g.fillStyle='#fde047';g.fill()}
  g.restore();
}
function slingBand(g,ax,ay,fx,fy,col,K,alpha,ghost){   // elástico: da âncora até o dedo
  g.save();g.globalAlpha=alpha;g.lineCap='round';
  g.strokeStyle='rgba(7,16,31,.7)';g.lineWidth=9*K;g.beginPath();g.moveTo(ax,ay);g.lineTo(fx,fy);g.stroke();
  g.strokeStyle=col;g.lineWidth=5*K;g.stroke();
  if(ghost){g.fillStyle='rgba(255,255,255,.3)';g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.arc(ax,ay,12*K,0,6.283);g.fill();g.stroke();
    g.fillStyle='rgba(255,255,255,.92)';g.strokeStyle='rgba(7,16,31,.7)';g.beginPath();g.arc(fx,fy,17*K,0,6.283);g.fill();g.stroke();g.fillStyle='rgba(7,16,31,.35)';g.beginPath();g.arc(fx,fy,6*K,0,6.283);g.fill()}
  else{g.fillStyle='#fff';g.strokeStyle=col;g.lineWidth=3;g.beginPath();g.arc(fx,fy,10*K,0,6.283);g.fill();g.stroke()}
  g.restore();
}
function slingHintDraw(g,side,fd,K,now){   // dica animada: um "dedo fantasma" puxa para trás e solta; as bolinhas mostram o tiro
  const T=(now%2800)/2800,A={x:450,y:CAM.y+150};let prog,alpha;
  if(T<.12){prog=0;alpha=T/.12}else if(T<.6){const u=(T-.12)/.48;prog=u*u*(3-2*u);alpha=1}else if(T<.78){prog=1;alpha=1}else{prog=1;alpha=1-(T-.78)/.22}
  const fx=A.x-fd*90*prog,fy=A.y+78*prog,len=Math.hypot(fx-A.x,fy-A.y),f=Math.max(0,Math.min(1,(len-SLING_CANCEL)/(SLING_PULL-SLING_CANCEL))),col=slingCol(f);
  slingBand(g,A.x,A.y,fx,fy,col,K,alpha*.92,true);
  if(prog>.08&&f>.02){
    const tilt=tiltOf(side),rel=Math.max(+angle.min,Math.min(+angle.max,Math.round(Math.atan2(78,90)*180/Math.PI-leanOf(tilt,fd)))),pw=Math.max(4,Math.round(f*100/4)*4);
    slingDots(g,slingSimple(side,rel,pw),null,side,K,alpha*.7);
  }
  g.save();g.globalAlpha=.5+.5*alpha;slingText(g,'Puxe para trás',A.x,A.y-58*K,22*K,'#fff');slingText(g,'os pontos mostram onde o tiro cai (sem vento)',A.x,A.y-34*K,13*K,'#d8e4ff');g.restore();
}
function drawSling(){   // camada de cima (aimCx): elástico, dica, bolinhas + anel de queda e o número DIST
  if(!aimCx||shot||!canAct())return;
  updateAimK();
  const g=aimCx,KK=Math.max(1,aimK||1),K=Math.min(1.3,KK),now=performance.now(),side=uiSide(),d=aimDrag,fd=aimDir[side],col=slingCol(power/100);
  g.save();g.lineCap='round';g.lineJoin='round';
  if(aimPanel&&power>=2){
    const tr=slingTrace(side);slingDots(g,tr.pts,tr.end,side,K,1);
  }
  if(d&&d.kind==='sling'){
    const vx=d.ax-d.fx,vy=d.fy-d.ay,len=Math.hypot(vx,vy),k=len>SLING_PULL?SLING_PULL/len:1,fx=d.ax-vx*k,fy=d.ay+vy*k,cc=d.cancel,cr=SLING_CANCEL*KK;
    g.beginPath();g.arc(d.ax,d.ay,SLING_PULL,0,6.283);g.setLineDash([4,8]);g.lineWidth=1.5;g.strokeStyle='rgba(255,255,255,.3)';g.stroke();g.setLineDash([]);
    g.beginPath();g.arc(d.ax,d.ay,cr,0,6.283);g.fillStyle=cc?'rgba(251,113,133,.35)':'rgba(255,255,255,.12)';g.fill();g.lineWidth=2;g.strokeStyle=cc?'#fb7185':'rgba(255,255,255,.55)';g.stroke();
    if(!cc)slingBand(g,d.ax,d.ay,fx,fy,col,K,1,false);else if(len>3)slingText(g,'solte aqui para cancelar',d.ax,d.ay-30*K,13*K,'#fecdd3');
  }else if(power<2&&slingUses<SLING_HINT_USES)slingHintDraw(g,side,fd,K,now);
  g.restore();
}
// ===== Gunbound-style aiming aids =====
// No predicted trajectory: the player reads distance + wind and learns the angle/power pair.
// Units: 1 unit = 1 px of the 900-px-wide arena (same unit used by the ruler and by "Curto/Longo").
const lastAim={player:null,enemy:null},lastImpact={player:null,enemy:null};let aimLock=false;
let gx=null,aimK=1;
function updateAimK(){const w=cv.getBoundingClientRect().width||900;aimK=Math.max(1,Math.min(1.7,900/w))}
function aimText(t,x,y,size,fill){const cx=gx;cx.font='bold '+(size*aimK)+'px Arial';cx.textAlign='center';cx.textBaseline='alphabetic';cx.lineJoin='round';cx.lineWidth=3.5*Math.min(aimK,1.3);cx.strokeStyle='rgba(7,16,31,.9)';cx.strokeText(t,x,y);cx.fillStyle=fill||'#fff';cx.fillText(t,x,y)}
function aimPill(t,x,y,w,h,border){const cx=gx;w*=aimK;h*=aimK;cx.beginPath();const r=h/2;cx.moveTo(x-w/2+r,y-h/2);cx.arcTo(x+w/2,y-h/2,x+w/2,y+h/2,r);cx.arcTo(x+w/2,y+h/2,x-w/2,y+h/2,r);cx.arcTo(x-w/2,y+h/2,x-w/2,y-h/2,r);cx.arcTo(x-w/2,y-h/2,x+w/2,y-h/2,r);cx.closePath();cx.fillStyle='rgba(7,16,31,.82)';cx.fill();cx.lineWidth=1.5;cx.strokeStyle=border;cx.stroke();aimText(t,x,y+4*aimK,11,'#fff')}
function drawFlag(x,y,col){const cx=gx;cx.save();cx.lineCap='round';cx.strokeStyle='rgba(7,16,31,.9)';cx.lineWidth=4;cx.beginPath();cx.moveTo(x,y);cx.lineTo(x,y-28);cx.stroke();cx.strokeStyle='#e8eef5';cx.lineWidth=2;cx.beginPath();cx.moveTo(x,y);cx.lineTo(x,y-28);cx.stroke();cx.beginPath();cx.moveTo(x,y-28);cx.lineTo(x+17,y-22);cx.lineTo(x,y-15);cx.closePath();cx.fillStyle=col;cx.fill();cx.lineWidth=1.5;cx.strokeStyle='rgba(7,16,31,.9)';cx.stroke();cx.beginPath();cx.arc(x,y,2.5,0,Math.PI*2);cx.fillStyle='#e8eef5';cx.fill();cx.restore()}
function drawLastImpact(side,layer){
  const li=lastImpact[side];if(!li)return;
  const col=li.kind==='short'?'#ffb347':li.kind==='long'?'#7dd3fc':li.kind==='hit'?'#4ade80':'#cbd5e1';
  if(layer==='ground'){gx=cx;drawFlag(li.x,li.y,col);return}
  gx=fxCx;
  const lx=Math.max(50,Math.min(850,li.x+8));
  aimText(li.lab,lx,li.y-40,13,col);
  if(li.angle)aimText(li.angle+'\u00b0 \u00b7 '+li.dist,lx,li.y-54,10,'#e8f2ff');
}
function aimAlpha(){if(charging||sliderHeld||aimPanel)return 1;const left=aimGuideUntil-performance.now();return left<=0?0:Math.min(1,left/300)}
function aimState(){
  const side=uiSide();
  const active=!shot&&!turnIntro&&!aimLock&&!gameOver&&aimAlpha()>0&&(online?turn===mySide:turn==='player');
  return{side,active};
}
// Layer 1 (main canvas, under the characters): last-impact flag + ground ruler
function drawAimGuide(){
  updateAimK();
  const {side,active}=aimState();
  drawLastImpact(side,'ground');
  if(!active)return;
  // V12: a régua acompanha a direção escolhida (aimDir), não mais fixa em direção ao oponente
  gx=cx;const S=CHAR_SCALE,fireDir=shotDirOf(side),sx=side==='enemy'?ex:px,tX=side==='enemy'?px:ex;   // V45: lado REAL do tiro
  cx.save();cx.globalAlpha=aimAlpha();cx.lineCap='round';
  for(let k=1;k<=18;k++){
    const d=k*50,x=sx+fireDir*d;if(x<6||x>894)break;
    const gy0=ground(x),gy=gy0>=FALL_Y?ground(sx):gy0,major=d%100===0;
    cx.strokeStyle='rgba(7,16,31,.8)';cx.lineWidth=major?4:3;cx.beginPath();cx.moveTo(x,gy-2);cx.lineTo(x,gy-(major?13:8));cx.stroke();
    cx.strokeStyle='rgba(255,255,255,.95)';cx.lineWidth=major?2:1.5;cx.beginPath();cx.moveTo(x,gy-2);cx.lineTo(x,gy-(major?13:8));cx.stroke();
    if(major&&Math.abs(x-tX)>24)aimText(String(d),x,gy-17,10,'rgba(255,255,255,.95)');
  }
  cx.restore();
}
// Layer 2 (overlay canvas, above the characters): angle line, distance tag and shot labels
// ===== V30: INDICADOR DE ÂNGULO — MOSTRADOR DE LATÃO (estilo steampunk do jogo) =====
// Quarto de círculo preso à boca do canhão (0° = linha do corpo do personagem, 90° = vertical), faixa útil 15°–75° em latão com marcas,
// preenchimento ciano até a agulha, cubo de engrenagem no centro e plaquinha de latão com rebites mostrando o ângulo.
// No limite (15° ou 75°) a plaquinha fica laranja.
function drawAimDial(g,ox,oy,fd,off,aReal,rel,rayLen){
  const K=aimK,PI=Math.PI,rd=rayLen*1.18,held=sliderHeld,T=performance.now()/1000;
  const P=(deg,r)=>[ox+fd*Math.cos(deg*PI/180)*r,oy-Math.sin(deg*PI/180)*r];
  const arcPts=(d0,d1,r)=>{const o=[],n=Math.max(2,Math.ceil(Math.abs(d1-d0)/3));for(let i=0;i<=n;i++)o.push(P(d0+(d1-d0)*i/n,r));return o};
  const path=(pts,close)=>{g.beginPath();pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));if(close)g.closePath()};
  const lo=+angle.min,hi=+angle.max,top=Math.max(90,hi),atLimit=rel<=lo||rel>=hi;
  g.save();g.lineCap='round';g.lineJoin='round';
  // 1) fundo do mostrador
  path([[ox,oy],...arcPts(off,off+top,rd)],true);g.fillStyle='rgba(7,16,31,.5)';g.fill();
  // 2) preenchimento ciano do corpo até a agulha
  const gr=g.createRadialGradient(ox,oy,0,ox,oy,rd);gr.addColorStop(0,'rgba(103,232,249,.10)');gr.addColorStop(1,'rgba(103,232,249,'+(held?.8:.68)+')');
  path([[ox,oy],...arcPts(off,aReal,rd-3)],true);g.fillStyle=gr;g.fill();
  // 3) aro de latão na faixa útil (contorno escuro + latão) e raios finos nas bordas
  path(arcPts(off+lo,off+hi,rd),false);g.strokeStyle='rgba(7,16,31,.92)';g.lineWidth=6.2;g.stroke();
  path(arcPts(off+lo,off+hi,rd),false);g.strokeStyle='#e2b04a';g.lineWidth=3.6;g.stroke();
  path(arcPts(off+lo,off+hi,rd+.9),false);g.strokeStyle='rgba(255,240,190,.8)';g.lineWidth=1;g.stroke();
  path(arcPts(off,off+lo,rd),false);g.strokeStyle='rgba(226,176,74,.35)';g.lineWidth=1.6;g.stroke();
  path(arcPts(off+hi,off+top,rd),false);g.strokeStyle='rgba(226,176,74,.35)';g.lineWidth=1.6;g.stroke();
  // 4) marcas: pequenas a cada 5°, maiores a cada 15° (começam dentro do aro e apontam para o centro)
  for(let d=lo;d<=hi;d+=5){const major=d%15===0,p0=P(off+d,rd-1.6),p1=P(off+d,rd-(major?8.5:4.2));
    if(major){g.beginPath();g.moveTo(p0[0],p0[1]);g.lineTo(p1[0],p1[1]);g.strokeStyle='rgba(7,16,31,.75)';g.lineWidth=3;g.stroke()}
    g.beginPath();g.moveTo(p0[0],p0[1]);g.lineTo(p1[0],p1[1]);g.strokeStyle=major?'#fff3d0':'rgba(255,236,190,.55)';g.lineWidth=major?1.5:.8;g.stroke()}
  // 5) linha de referência (corpo do personagem)
  const b1=P(off,rd+7);g.setLineDash([3,3]);g.beginPath();g.moveTo(ox,oy);g.lineTo(b1[0],b1[1]);g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=1.3;g.stroke();g.setLineDash([]);
  // 6) agulha com brilho e ponta de seta
  const nl=rd-1,tip=P(aReal,nl),ux=fd*Math.cos(aReal*PI/180),uy=-Math.sin(aReal*PI/180),nx=-uy,ny=ux;
  g.beginPath();g.moveTo(ox,oy);g.lineTo(tip[0],tip[1]);g.strokeStyle='rgba(7,16,31,.88)';g.lineWidth=6;g.stroke();
  g.save();g.shadowColor='#22d3ee';g.shadowBlur=held?12:7;g.beginPath();g.moveTo(ox,oy);g.lineTo(tip[0],tip[1]);g.strokeStyle='#67e8f9';g.lineWidth=3;g.stroke();g.restore();
  g.beginPath();g.moveTo(tip[0]+ux*7,tip[1]+uy*7);g.lineTo(tip[0]-ux*2+nx*4.6,tip[1]-uy*2+ny*4.6);g.lineTo(tip[0]-ux*2-nx*4.6,tip[1]-uy*2-ny*4.6);g.closePath();
  g.fillStyle='#e6fbff';g.fill();g.lineWidth=1.4;g.strokeStyle='rgba(7,16,31,.9)';g.stroke();
  // 7) cubo (engrenagem) no centro
  g.beginPath();for(let i=0;i<8;i++){const a0=i/8*PI*2+T*.25,a1=a0+PI/8;g.lineTo(ox+Math.cos(a0)*6.4,oy+Math.sin(a0)*6.4);g.lineTo(ox+Math.cos(a1)*6.4,oy+Math.sin(a1)*6.4);g.lineTo(ox+Math.cos(a1+PI/16)*4.6,oy+Math.sin(a1+PI/16)*4.6);g.lineTo(ox+Math.cos(a0+PI/8+PI/16)*4.6,oy+Math.sin(a0+PI/8+PI/16)*4.6)}
  g.closePath();g.fillStyle='#e2b04a';g.fill();g.lineWidth=1.3;g.strokeStyle='rgba(7,16,31,.9)';g.stroke();
  g.beginPath();g.arc(ox,oy,2.1,0,PI*2);g.fillStyle='#0b1b30';g.fill();
  // 8) plaquinha de latão com o ângulo
  const w=40*K,h=20*K,half=Math.abs(ux)*w/2+Math.abs(uy)*h/2,dist=rd+14+half,c=[ox+ux*dist,oy+uy*dist],x0=c[0]-w/2,y0=c[1]-h/2,r=h/2;
  const rr=()=>{g.beginPath();g.moveTo(x0+r,y0);g.arcTo(x0+w,y0,x0+w,y0+h,r);g.arcTo(x0+w,y0+h,x0,y0+h,r);g.arcTo(x0,y0+h,x0,y0,r);g.arcTo(x0,y0,x0+w,y0,r);g.closePath()};
  const edge=atLimit?'#ff9a3c':'#e2b04a';
  rr();g.strokeStyle='rgba(7,16,31,.92)';g.lineWidth=5*Math.min(K,1.3);g.stroke();
  const pf=g.createLinearGradient(0,y0,0,y0+h);pf.addColorStop(0,'rgba(16,44,72,.96)');pf.addColorStop(1,'rgba(6,18,34,.96)');
  rr();g.fillStyle=pf;g.fill();
  g.save();g.shadowColor=atLimit?'#ff9a3c':'#22d3ee';g.shadowBlur=held?10:5;rr();g.strokeStyle=edge;g.lineWidth=2*Math.min(K,1.3);g.stroke();g.restore();
  g.beginPath();g.moveTo(x0+r*.9,y0+2.6*K);g.lineTo(x0+w-r*.9,y0+2.6*K);g.strokeStyle='rgba(255,255,255,.14)';g.lineWidth=1;g.stroke();
  for(const sx of [x0+5.5*K,x0+w-5.5*K]){g.beginPath();g.arc(sx,c[1],1.5*K,0,PI*2);g.fillStyle=edge;g.fill();g.lineWidth=.7;g.strokeStyle='rgba(7,16,31,.9)';g.stroke()}
  const num=String(rel),fn=13.5*K,fd2=9.5*K;g.textBaseline='alphabetic';g.textAlign='left';
  g.font='bold '+fn+'px Arial';const wn=g.measureText(num).width;g.font='bold '+fd2+'px Arial';const wd=g.measureText('\u00b0').width;
  const tx=c[0]-(wn+wd)/2,ty=c[1]+fn*.34;
  g.save();g.shadowColor=atLimit?'#ff9a3c':'#22d3ee';g.shadowBlur=6;g.fillStyle=atLimit?'#ffe2bd':'#e6fbff';
  g.font='bold '+fn+'px Arial';g.fillText(num,tx,ty);g.font='bold '+fd2+'px Arial';g.fillText('\u00b0',tx+wn+.5,ty-fn*.28);g.restore();
  g.restore();
}
function drawAimOverlay(){
  if(!fxCx)return;
  const {side,active}=aimState();
  drawLastImpact(side,'overlay');
  if(!active)return;
  gx=fxCx;const g=fxCx,S=CHAR_SCALE,fireDir=aimDir[side],sx=side==='enemy'?ex:px,tX=side==='enemy'?px:ex;
  const tiltD=tiltOf(side),tr=tiltD*Math.PI/180,off=-fireDir*tiltD;
  const a=launchAngle(+angle.value,tiltD,fireDir)*Math.PI/180,mzp=muzzle(side,fireDir,sx),ox=mzp.x,oy=mzp.y,dist=Math.round(Math.abs(tX-sx));
  g.save();g.globalAlpha=aimAlpha();
  if(Math.sign(tX-sx)===shotDirOf(side)){
    const tH=sprOf(side==='enemy'?hero:enemyHero).h*S,ty=ground(tX)+5*S-tH-16-8*aimK;
    aimPill('DIST '+dist,tX,ty,70,17,'#facc15');
    const hh=8.5*aimK;g.fillStyle='#facc15';g.beginPath();g.moveTo(tX-5,ty+hh);g.lineTo(tX+5,ty+hh);g.lineTo(tX,ty+hh+6.5*aimK);g.closePath();g.fill();
  }
  const ray=74*S,la=lastAim[side];
  if(la&&la.dir===fireDir&&Math.abs(la.angle-Math.round(+angle.value))>=1){
    const pa=(la.angle+off)*Math.PI/180;g.setLineDash([4,5]);g.strokeStyle='rgba(255,255,255,.6)';g.lineWidth=2;g.beginPath();g.moveTo(ox,oy);g.lineTo(ox+fireDir*Math.cos(pa)*ray,oy-Math.sin(pa)*ray);g.stroke();g.setLineDash([]);
    aimText(la.angle+'\u00b0',ox+fireDir*Math.cos(pa)*(ray+14),oy-Math.sin(pa)*(ray+14)+3,9,'rgba(255,255,255,.75)');
  }
  if(a*180/Math.PI>90){const pyy=Math.max(CAM.y+14,oy-ray*1.18-34*aimK);aimPill('\u21B6 POR TR\u00C1S',ox,pyy,78,17,'#ff9a3c')}   // V45: o tiro sai por cima das costas
  drawAimDial(g,ox,oy,fireDir,off,a*180/Math.PI,Math.round(+angle.value),ray);   // V30: mostrador de latão
  g.restore();
}
// ===== V21: POTÊNCIA = DISTÂNCIA (mesma unidade da régua) =====
// Cada traço da barra de potência vale PWR_TICK (100) da régua. Com vento 0 e o personagem em terreno plano, soltar no 3º traço faz o tiro cair em DIST 300.
// CHARGE_RATE = velocidade da barra em % por quadro de 60 fps (medida em tempo real). MENOR = mais lenta.
const PWR_MAX_DIST=900,PWR_TICK=100,CHARGE_RATE=1.1;
const AIM_GUIDE_MS=4500;   // por quanto tempo a mira (DIST, régua e ângulo) fica visível depois de mexer no ângulo/direção
// V27: velocidade necessária para o tiro cair em D (mesma unidade da régua), medido a partir do atirador, NO NÍVEL DO CHÃO DELE.
// launchDeg = ângulo REAL de saída (já somado à inclinação do personagem) | mzFwd/mzUp = posição REAL da boca do canhão (para a frente / para cima do chão do atirador).
// Antes (V26) usava o ângulo do controle sem a inclinação, por isso com o personagem inclinado o tiro saía no ângulo errado e caía bem antes do indicado.
function speedForRange(D,launchDeg,radius,mzFwd,mzUp){
  const a=launchDeg*Math.PI/180,cs=Math.cos(a),sn=Math.sin(a),dx0=mzFwd,dy0=mzUp;
  const range=v=>{let x=dx0,y=-dy0,vx=v*cs,vy=-v*sn;
    for(let i=0;i<4000;i++){const x1=x+vx,y1=y+vy;if(y1>=-radius&&vy>0){const t=(-radius-y)/(y1-y);return x+(x1-x)*t}x=x1;y=y1;vy+=.115}
    return x};
  let lo=.5,hi=60;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(range(m)<D)lo=m;else hi=m}
  return(lo+hi)/2;
}
// V27: ângulo real de saída = ângulo do controle + inclinação do terreno, limitado entre LAUNCH_MIN e LAUNCH_MAX (nunca um tiro "para trás" nem para baixo).
const LAUNCH_MIN=5,LAUNCH_MAX=85;
// V45: TIRO POR CIMA DAS COSTAS. "lean" = quanto o personagem está inclinado PARA TRÁS (graus; > 0 = ladeira acima na direção em que ele olha).
// Ângulo real (a partir do horizonte, no lado em que ele olha) = ângulo do controle + lean. No plano (lean <= BACK_DEAD) nada muda: teto 75 no controle e 85 no ângulo real.
// Acima de BACK_DEAD, cada grau de inclinação libera +2 graus no controle (teto 120), então o ângulo real passa de 90 e o tiro sai PARA TRÁS, por cima do personagem.
const BACK_DEAD=3,BACK_REL_PER_LEAN=2,BACK_REL_MAX=120,BACK_W_MAX=150,REL_MAX_FLAT=75;
function leanOf(tiltDeg,fireDir){return -fireDir*tiltDeg}
function backExtra(tiltDeg,fireDir){return Math.max(0,leanOf(tiltDeg,fireDir)-BACK_DEAD)*BACK_REL_PER_LEAN}   // graus a mais no controle (0 no plano ou virado para a descida)
function relMaxFor(tiltDeg,fireDir){return Math.min(BACK_REL_MAX,REL_MAX_FLAT+backExtra(tiltDeg,fireDir))}
function launchAngle(relDeg,tiltDeg,fireDir){const lean=leanOf(tiltDeg,fireDir),ex_=backExtra(tiltDeg,fireDir),wMax=ex_>0?Math.min(BACK_W_MAX,Math.max(LAUNCH_MAX,REL_MAX_FLAT+lean+ex_)):LAUNCH_MAX;return Math.max(LAUNCH_MIN,Math.min(wMax,relDeg+lean))}
function shotDirOf(side){const fd=aimDir[side],a=launchAngle(+angle.value,tiltOf(side),fd);return a>90?-fd:fd}   // lado REAL do tiro (muda quando o ângulo passa da vertical)
function syncAngleLimit(side){   // o teto do controle de ângulo acompanha a inclinação do personagem
  side=side||uiSide();const m=Math.round(relMaxFor(tiltOf(side),aimDir[side]));
  if(+angle.max!==m)angle.max=String(m);
  if(+angle.value>m){angle.value=String(m);angleLabel.textContent=m+'\u00b0'}
}
// ===== V21: multiplicador de dano pela ALTURA do tiro =====
const HEIGHT_DMG={per100:.15,max:2};   // V29: +15% de dano a cada 100 de altura do tiro; teto de 2x (na V26 o teto era 1,75x). O teto é atingido com altura >= 667
function heightMult(h){return Math.min(HEIGHT_DMG.max,1+HEIGHT_DMG.per100*Math.max(0,h)/100)}
// --- Projectile sprites (optional images; falls back to the old glowing ball if a file is missing) ---
const SPECIAL_MISSILE_SCALE=3;
const SPECIAL_MISSILE_VIS=0.7;   // V27: tamanho do DESENHO do míssil grande do Kaelen (0.7 = 30% menor). Não muda o raio de colisão. Voltar ao antigo: 1
const DOLMEN_SPECIAL_VIS=1.625;   // V57: 1,3 -> 1,625 (+25% no desenho)     // V27: tamanho do DESENHO da pedra do especial do Dolmen (1.3 = 30% maior). Não muda o raio de colisão. Voltar ao antigo: 1   // size of Kaelen's special missile relative to the normal missile (change here)
const PROJ_IMG={missil:new Image(),missilGrande:new Image(),lanca:new Image(),pedra:new Image(),dPedra:new Image(),dEsp:new Image(),kLanca:new Image(),kEsp:new Image(),vFerr:new Image(),vEsp:new Image()};
PROJ_IMG.vFerr.src='imagens/proj_vespera_ferrao.png';PROJ_IMG.vEsp.src='imagens/proj_vespera_especial.png';
PROJ_IMG.kLanca.src='imagens/proj_karai_lanca.png';PROJ_IMG.kEsp.src='imagens/proj_karai_especial.png';
PROJ_IMG.missil.src='imagens/proj_missil.png';PROJ_IMG.missilGrande.src='imagens/proj_missil_grande.png';PROJ_IMG.lanca.src='imagens/proj_lanca_gelo.png';PROJ_IMG.pedra.src='imagens/proj_pedra_gelo.png';PROJ_IMG.dPedra.src='imagens/proj_dolmen_pedra.png';PROJ_IMG.dEsp.src='imagens/proj_dolmen_rocha.png';
function projectileSpec(p){
  const special=p.attack==='special';
  if(p.hero==='Dolmen')return special?{img:PROJ_IMG.dEsp,w:46*CHAR_SCALE*DOLMEN_SPECIAL_VIS,anchor:.5,radius:12*CHAR_SCALE,spin:true,spinK:1.45}:{img:PROJ_IMG.dPedra,w:58*CHAR_SCALE,anchor:.62,radius:6*CHAR_SCALE,spin:false};   // V26: pedra de morteiro / pedra-meteoro
  if(p.hero==='Vespera')return special?{img:PROJ_IMG.vEsp,w:96*CHAR_SCALE,anchor:.92,radius:8*CHAR_SCALE,spin:false}:{img:PROJ_IMG.vFerr,w:72*CHAR_SCALE,anchor:.8,radius:5*CHAR_SCALE,spin:false};
  if(p.hero==='Karai')return special?{img:PROJ_IMG.kEsp,w:88*CHAR_SCALE,anchor:.92,radius:5*CHAR_SCALE,spin:false}:{img:PROJ_IMG.kLanca,w:84*CHAR_SCALE,anchor:.92,radius:4*CHAR_SCALE,spin:false};   // V38: lança do Karaí (a ponta fica no ponto de impacto)
  if(p.hero==='Kaelen')return special?{img:PROJ_IMG.missilGrande,w:56*CHAR_SCALE*SPECIAL_MISSILE_SCALE*SPECIAL_MISSILE_VIS,anchor:.76,radius:(6+4*SPECIAL_MISSILE_SCALE)*CHAR_SCALE,spin:false}:{img:PROJ_IMG.missil,w:56*CHAR_SCALE,anchor:.76,radius:5*CHAR_SCALE,spin:false};
  return special?{img:PROJ_IMG.pedra,w:66*CHAR_SCALE,anchor:.5,radius:10*CHAR_SCALE,spin:true}:{img:PROJ_IMG.lanca,w:96*CHAR_SCALE,anchor:.78,radius:4*CHAR_SCALE,spin:false};
}
function predictImpact(sx,sy,vx,vy,player){
  // Same physics as animateShot(): tells where the shot would land (terrain or character).
  const p={x:sx,y:sy,vx,vy,player};
  for(let i=0;i<900;i++){
    const x1=p.x+p.vx,y1=p.y+p.vy;
    const ci=projectileCharacterImpact(p,p.x,p.y,x1,y1),gi=terrainImpactOnSegment(p.x,p.y,x1,y1),pi=platformImpactOnSegment(p.x,p.y,x1,y1);
    let bi=null,bt=1e9;for(const im of [ci,gi,pi])if(im&&im.t<bt){bt=im.t;bi=im}
    if(bi)return{x:bi.x,y:bi.y,plat:bi===pi};
    p.x=x1;p.y=y1;p.vx+=wind*.004;p.vy+=.115;
    if(p.x<0||p.x>900||p.y>520)break;
  }
  const px2=Math.max(30,Math.min(870,p.x));return{x:px2,y:ground(px2)};
}
function drawMeteor(p){
  const now=performance.now(),waiting=now<p.delayUntil,pulse=(Math.sin(now/110)+1)/2;
  // landing warning on the ground (dark base + bright dashed ring so it reads on grass and sky)
  cx.save();cx.translate(p.tx,p.ty);cx.scale(1,.34);
  cx.fillStyle='rgba(10,40,90,.28)';cx.beginPath();cx.arc(0,0,(50+pulse*8)*CHAR_SCALE,0,Math.PI*2);cx.fill();
  cx.setLineDash([10,7]);cx.lineWidth=5;cx.strokeStyle='rgba(10,60,120,.55)';cx.beginPath();cx.arc(0,0,(50+pulse*8)*CHAR_SCALE,0,Math.PI*2);cx.stroke();
  cx.lineWidth=3;cx.strokeStyle='rgba(210,250,255,'+(.8+pulse*.2)+')';cx.beginPath();cx.arc(0,0,(50+pulse*8)*CHAR_SCALE,0,Math.PI*2);cx.stroke();
  cx.restore();
  if(waiting)return;
  const len=Math.hypot(p.vx,p.vy)||1,ux=p.vx/len,uy=p.vy/len,tl=200*CHAR_SCALE,ex2=p.x-ux*tl,ey2=p.y-uy*tl;
  const outer=cx.createLinearGradient(p.x,p.y,ex2,ey2);
  outer.addColorStop(0,'rgba(20,130,230,.85)');outer.addColorStop(.5,'rgba(30,150,235,.4)');outer.addColorStop(1,'rgba(30,150,235,0)');
  const inner=cx.createLinearGradient(p.x,p.y,ex2,ey2);
  inner.addColorStop(0,'rgba(255,255,255,1)');inner.addColorStop(.45,'rgba(215,250,255,.75)');inner.addColorStop(1,'rgba(215,250,255,0)');
  cx.save();cx.lineCap='round';
  cx.strokeStyle=outer;cx.lineWidth=46*CHAR_SCALE;cx.beginPath();cx.moveTo(p.x,p.y);cx.lineTo(ex2,ey2);cx.stroke();
  cx.strokeStyle=inner;cx.lineWidth=20*CHAR_SCALE;cx.beginPath();cx.moveTo(p.x,p.y);cx.lineTo(p.x-ux*tl*.8,p.y-uy*tl*.8);cx.stroke();
  cx.restore();
  const img=PROJ_IMG.pedra;
  cx.save();cx.translate(p.x,p.y);
  if(img&&img.complete&&img.naturalWidth){const w=84*CHAR_SCALE,h=w*img.naturalHeight/img.naturalWidth;cx.rotate(now/150);cx.shadowColor='#67e8f9';cx.shadowBlur=22;cx.drawImage(img,-w/2,-h/2,w,h)}
  else{cx.shadowColor='#22d3ee';cx.shadowBlur=20;cx.fillStyle='#bff3ff';cx.beginPath();cx.arc(0,0,22*CHAR_SCALE,0,Math.PI*2);cx.fill()}
  cx.restore();
}
function launch(player,p){if(gameOver||turnFired)return;const enemyTurn=online&&turn==='enemy';if(enemyTurn)player=false;
    // V12: jogador humano atira na direção escolhida (aimDir); a IA continua atirando para a esquerda. Online: o oponente humano é o lado 'enemy'.
const human=player||enemyTurn,humanSide=enemyTurn?'enemy':'player';
  const relDeg=(enemyTurn||player)?+angle.value:aiAngle,fireDir=human?aimDir[humanSide]:-1,sx=player?px:ex,sd0=player?'player':'enemy',tiltDeg=human?tiltOf(sd0):0,aDeg=launchAngle(relDeg,tiltDeg,fireDir),a=aDeg*Math.PI/180,sy=ground(sx)-39*CHAR_SCALE,shooterHero=player?hero:enemyHero,mz=muzzle(sd0,fireDir,sx,!human),str=human?speedForRange(p*PWR_MAX_DIST/100,(aDeg>90?180-aDeg:aDeg),projectileSpec({attack:attackMode==='special'?'special':'normal',hero:shooterHero}).radius,(aDeg>90?-1:1)*fireDir*(mz.x-sx),ground(sx)-mz.y):aiStrength,currentSpecial=player?special:(online?enemySpecial:aiSpecial),usingSpecial=attackMode==='special';if(usingSpecial&&currentSpecial<3){status.textContent='Especial ainda não está carregado';return}turnFired=true;stopTurnClock();aimGuideUntil=0;resetAimUI();{const sd=player?'player':'enemy';lastAim[sd]={angle:Math.round(relDeg),power:Math.round(p),dist:Math.round(p*PWR_MAX_DIST/100),dir:fireDir};lastImpact[sd]=null}const eventId=++shotEventId;shot={x:mz?mz.x:sx+fireDir*28*CHAR_SCALE,y:mz?mz.y:sy-8*CHAR_SCALE,vx:fireDir*Math.cos(a)*str,vy:-Math.sin(a)*str,player,attack:usingSpecial?'special':'normal',hero:shooterHero,eventId,sx,dir:(aDeg>90?-fireDir:fireDir),back:aDeg>90};shot.radius=projectileSpec(shot).radius;shot.tn=turnNo;shot.y0=shot.y;shot.minY=shot.y;shot.apexH=shot.vy<0?shot.vy*shot.vy/(2*.115):0;{const bs=sd0;shot.bombs=(itemFx[bs]&&itemFx[bs].bomb>0)?BOMB_COUNT:0;if(shot.bombs){itemFx[bs].bomb=0;shot.bombPath={x:shot.x,y:shot.y,vx:shot.vx,vy:shot.vy};renderItemUI()}}if(usingSpecial&&shooterHero==='Karai')spawnKaraiFan(shot);if(usingSpecial&&shooterHero==='Lyra'){const tgt=predictImpact(shot.x,shot.y,shot.vx,shot.vy,player),mx0=Math.max(15,Math.min(885,tgt.x-shot.dir*230)),my0=-130,steps=Math.hypot(tgt.x-mx0,tgt.y-my0)/9;shot.meteor=true;shot.meteorPlat=!!tgt.plat;shot.tx=tgt.x;shot.ty=tgt.y;shot.x=mx0;shot.y=my0;shot.vx=(tgt.x-mx0)/steps;shot.vy=(tgt.y-my0)/steps;shot.delayUntil=performance.now()+800}if(usingSpecial){if(player)special=0;else if(online)enemySpecial=0;else aiSpecial=0;attackMode='normal'}try{killPrep(shot);nfxLaunch(shot)}catch(e){logErr('lancar',e)}recoilStart=performance.now();recoilPower=(shot&&shot.meteor)?0:p;recoilShooter=player?'player':'enemy';recoilAttack=usingSpecial?'special':'normal';sfxLaunch(shot);update();animateShot()}
// ===================================================================================================================
// V67: fogo realista do ícone do especial (partículas com brilho aditivo; nada de arquivo de imagem)
const SPFIRE=(function(){
  const RAMP=[[0,[255,250,225]],[.12,[255,226,140]],[.32,[255,168,48]],[.55,[244,96,18]],[.78,[170,36,8]],[1,[60,10,4]]];
  function rampAt(u){for(let i=1;i<RAMP.length;i++)if(u<=RAMP[i][0]){const a=RAMP[i-1],b=RAMP[i],k=(u-a[0])/(b[0]-a[0]);return a[1].map((v,j)=>Math.round(v+(b[1][j]-v)*k))}return RAMP[RAMP.length-1][1]}
  let SPR=null;
  function sprites(mk){   // 24 manchas de fogo (uma por cor da rampa), geradas uma vez
    if(SPR)return SPR;SPR=[];
    for(let i=0;i<24;i++){const c=mk(64,64),g=c.getContext('2d'),[r,gg,b]=rampAt(i/23),gr=g.createRadialGradient(32,32,0,32,32,32);
      gr.addColorStop(0,'rgba('+r+','+gg+','+b+',1)');gr.addColorStop(.35,'rgba('+r+','+gg+','+b+',.55)');gr.addColorStop(.7,'rgba('+r+','+gg+','+b+',.14)');gr.addColorStop(1,'rgba('+r+','+gg+','+b+',0)');
      g.fillStyle=gr;g.fillRect(0,0,64,64);SPR.push(c)}
    const s=mk(64,64),g=s.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(40,34,30,.55)');gr.addColorStop(.6,'rgba(40,34,30,.2)');gr.addColorStop(1,'rgba(40,34,30,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);SPR.smoke=s;
    return SPR;
  }
  function make(mk){   // sistema de partículas; coordenadas em unidades do ícone (D=1), centro do ícone em (0,0)
    return{P:[],E:[],S:[],t:0,acc:0,mk};
  }
  function step(f,dt){
    f.t+=dt;const R=Math.random,TAU=Math.PI*2;
    f.acc+=dt*170;   // chamas por segundo
    while(f.acc>=1){f.acc--;
      // nasce num anel em volta do ícone, mais na metade de baixo e nos lados
      if(R()<.7){const x=(R()*2-1),w=1-x*x;   // corpo do fogo: nasce atrás do ícone e sobe; mais forte no meio
        f.P.push({x:x*.42,y:.25-R()*.45*w,vx:-x*.05+(R()-.5)*.08,vy:-(.35+R()*.4)-w*.25,life:.5+R()*.4+w*.2,age:0,s0:.17+R()*.12+w*.08,ph:R()*TAU,fr:5+R()*7})}
      else{const sd=R()<.5?-1:1;   // lambidas laterais que contornam o ícone
        f.P.push({x:sd*(.40+R()*.08),y:.35-R()*.7,vx:sd*.06,vy:-(.3+R()*.3),life:.4+R()*.3,age:0,s0:.11+R()*.08,ph:R()*TAU,fr:6+R()*7})}
    }
    if(R()<dt*14)f.E.push({x:(R()-.5)*.8,y:-.15-R()*.3,vx:(R()-.5)*.25,vy:-(.5+R()*.6),life:.7+R()*.9,age:0,ph:R()*TAU});
    if(R()<dt*7)f.S.push({x:(R()-.5)*.5,y:-.75-R()*.15,vx:(R()-.5)*.08,vy:-(.18+R()*.15),life:1.1+R()*.8,age:0,s0:.22+R()*.12});
    for(const arr of [f.P,f.E,f.S])for(let i=arr.length-1;i>=0;i--){const p=arr[i];p.age+=dt;if(p.age>=p.life){arr.splice(i,1);continue}
      const u=p.age/p.life;
      if(arr===f.P){p.vy-=dt*(1.6+1.2*u);p.vx+=(-p.x*1.4)*dt+Math.sin(f.t*p.fr+p.ph)*dt*.9;p.vx*=1-dt*1.6}   // sobe acelerando, se junta no topo (forma de chama) e tremula
      else if(arr===f.E){p.vx+=Math.sin(f.t*9+p.ph)*dt*.9;p.vy-=dt*.2}
      else{p.vx+=Math.sin(f.t*2+p.s0*30)*dt*.05}
      p.x+=p.vx*dt;p.y+=p.vy*dt}
  }
  function draw(f,g,W,H,cx,cy,D,front){   // front=false: fogo atrás do ícone; front=true: lambidas na frente (bem mais fracas) + fagulhas
    const spr=sprites(f.mk),fl=.85+.15*Math.sin(f.t*23)*Math.sin(f.t*7.3+1);   // tremulação geral
    g.clearRect(0,0,W,H);
    if(!front){
      const gl=g.createRadialGradient(cx,cy,D*.2,cx,cy,D*.95);gl.addColorStop(0,'rgba(255,130,30,'+(.32*fl)+')');gl.addColorStop(.55,'rgba(255,70,10,'+(.12*fl)+')');gl.addColorStop(1,'rgba(255,60,0,0)');g.fillStyle=gl;g.fillRect(0,0,W,H);
      for(const p of f.S){const u=p.age/p.life,s=p.s0*(1+u*1.6)*D,a=Math.sin(Math.PI*u)*.22;g.globalAlpha=a;g.drawImage(spr.smoke,cx+p.x*D-s,cy+p.y*D-s,s*2,s*2)}
      g.globalAlpha=1;
    }
    g.globalCompositeOperation='lighter';
    for(const p of f.P){const u=p.age/p.life;if(front&&(p.y<.22||u>.35))continue;
      const s=p.s0*(1-u*.75)*D*(front?.7:1),k=Math.min(23,Math.floor((.1+u*.9)*23)),a=(u<.12?u/.12:1)*Math.pow(1-u,1.1)*(front?.14:.62)*fl;
      g.globalAlpha=Math.max(0,a);g.drawImage(spr[k],cx+p.x*D-s*.8,cy+p.y*D-s*1.5,s*1.6,s*3)}
    if(front)for(const p of f.E){const u=p.age/p.life,a=(1-u)*(.6+.4*Math.sin(f.t*30+p.ph));g.globalAlpha=Math.max(0,a);const s=D*.045;g.drawImage(spr[2],cx+p.x*D-s,cy+p.y*D-s,s*2,s*2)}
    g.globalAlpha=1;g.globalCompositeOperation='source-over';
  }
  return{make,step,draw};
})();

// V67: liga o fogo nos dois botões do especial (desktop e celular). Só roda enquanto algum botão está .ready e visível.
const SPF={list:[],raf:0,last:0};
function spfEnsure(){
  for(const el of [specialBtn,mSpecial]){
    if(!el||el._spf)continue;
    const icon=el.querySelector('.atkIcon');if(!icon)continue;
    const b=document.createElement('canvas'),f=document.createElement('canvas');b.className='spFireCv back';f.className='spFireCv front';b.setAttribute('aria-hidden','true');f.setAttribute('aria-hidden','true');
    el.insertBefore(b,el.firstChild);el.appendChild(f);
    el._spf={el,icon,b,f,sys:SPFIRE.make((w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}),D:0};
    SPF.list.push(el._spf);
  }
  if(!SPF.raf&&SPF.list.some(o=>o.el.classList.contains('ready'))){SPF.last=performance.now();SPF.raf=requestAnimationFrame(spfLoop)}
}
function spfLoop(now){
  SPF.raf=0;let any=false;const dt=Math.min(.05,Math.max(0,(now-SPF.last)/1000));SPF.last=now;
  const still=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  for(const o of SPF.list){
    if(!o.el.classList.contains('ready')||!o.el.offsetParent)continue;any=true;
    const D=o.icon.offsetWidth||40,dp=Math.min(window.devicePixelRatio||1,2),W=Math.round(D*2.4),H=Math.round(D*3),cxI=o.icon.offsetLeft+o.icon.offsetWidth/2,cyI=o.icon.offsetTop+o.icon.offsetHeight/2,cy=H-D*.85;
    if(o.D!==D){o.D=D;for(const c of [o.b,o.f]){c.width=Math.round(W*dp);c.height=Math.round(H*dp);c.style.width=W+'px';c.style.height=H+'px'}}
    for(const c of [o.b,o.f]){c.style.left=(cxI-W/2)+'px';c.style.top=(cyI-cy)+'px'}
    SPFIRE.step(o.sys,still?0:dt);if(still&&o.sys.t<.6)for(let i=0;i<40;i++)SPFIRE.step(o.sys,1/60);
    for(const [c,front] of [[o.b,false],[o.f,true]]){const g=c.getContext('2d');g.setTransform(dp,0,0,dp,0,0);SPFIRE.draw(o.sys,g,W,H,W/2,cy,D,front)}
  }
  if(any&&!still)SPF.raf=requestAnimationFrame(spfLoop);
}
function applyAttackUI(){
  const side=uiSide(),h=side==='enemy'?enemyHero:hero,key=heroKey(h);
  const human=(turn==='player'||online),spec=side==='enemy'?enemySpecial:special;
  const iN='imagens/ic_normal_'+key+'.png',iS='imagens/ic_especial_'+key+'.png';
  for(const [el,f] of [[icNormal,iN],[mIcNormal,iN],[icSpecial,iS],[mIcSpecial,iS]])if(el&&!el.src.endsWith(f))el.src=f;
  const selN=human&&attackMode==='normal',selS=human&&attackMode==='special',ready=spec>=3;
  for(const el of [normal,mNormal])if(el)el.classList.toggle('sel',selN);
  for(const el of [specialBtn,mSpecial])if(el){el.classList.toggle('sel',selS);el.classList.toggle('ready',ready)}
  try{spfEnsure()}catch(e){logErr('fogo-icone',e)}
  for(const badgeEl of [spBadge,mSpBadge])if(badgeEl){
    const level=Math.max(0,Math.min(3,Math.floor(spec)));
    badgeEl.classList.add('spCrystalBadge');badgeEl.classList.toggle('full',level===3);
    if(badgeEl.dataset.level!==String(level)){
      badgeEl.innerHTML=Array.from({length:3},(_,i)=>'<i'+(i<level?' class="lit"':'')+'></i>').join('');
      badgeEl.dataset.level=String(level);
    }
    badgeEl.setAttribute('aria-label',level+' de 3 cargas');
  }
  {const sm=specialBtn&&specialBtn.querySelector('small');if(sm){const t=h==='Karai'?'3\u00d7'+KARAI_SPEAR_DMG:String(SPECIAL_DMG);if(sm.textContent!==t)sm.textContent=t}}   // V40: mostra o dano do especial do personagem
}
function selectNormal(){if(gameOver)return;attackMode='normal';applyAttackUI()}
function selectSpecial(){if(gameOver)return;const available=uiSide()==='enemy'?enemySpecial:special;if(available<3)return;attackMode='special';applyAttackUI()}
// ----- V36: ATIRAR só dispara (ângulo e potência já foram ajustados puxando o estilingue, V82) -----
function fireNow(e){
  if(e&&e.preventDefault)e.preventDefault();
  if(!canAct())return;
  if(power<3){showToast('Puxe para trás em qualquer ponto da tela (estilingue) para dar ângulo e potência',2600);openAimPanel();return}
  const sd=turn==='player'?'player':'enemy',p=power;
  if(online)netAct({t:'fire',p:p,a:+angle.value,m:attackMode,d:aimDir[sd],tl:tiltOf(sd)});
  launch(!(online&&turn==='enemy'),p);
}
function animateShot(){try{animateShot0()}catch(e){logErr('tiro',e);try{finishShot(null,'outside')}catch(e2){logErr('tiro2',e2);shot=null;turnFired=false;aimLock=false}}}
function animateShot0(){
  if(!shot)return;
  if(shot.meteor&&performance.now()<shot.delayUntil){requestAnimationFrame(animateShot);return}
  {const dv=killDivG();shot.slowDiv=dv;if(dv>1){shot.sa=(shot.sa||0)+1;const ph=shot.sa%dv;if(ph){const f=ph/dv;shot.rx=shot.x+shot.vx*f;shot.ry=shot.y+shot.vy*f;requestAnimationFrame(animateShot);return}}shot.rx=undefined;shot.ry=undefined}   // V46: câmera lenta do golpe final
  sfxFlightStart(shot);
  const x0=shot.x,y0=shot.y,x1=x0+shot.vx,y1=y0+shot.vy;
  const charImpact=projectileCharacterImpact(shot,x0,y0,x1,y1);
  const groundImpact=terrainImpactOnSegment(x0,y0,x1,y1);
  let impact=null,impactType='';
  if(charImpact&&(!groundImpact||charImpact.t<=groundImpact.t)){impact=charImpact;impactType='character'}
  else if(groundImpact){impact=groundImpact;impactType='terrain'}
  // meteoro da Lyra cai do céu em linha reta: ignora as ilhas na queda (a mira prevista continua valendo), exceto se o ponto previsto já é na ilha
  const platImpact=(shot.meteor&&!shot.meteorPlat)?null:platformImpactOnSegment(x0,y0,x1,y1);
  if(platImpact&&(!impact||platImpact.t<impact.t)){impact=platImpact;impactType='platform'}
  if(!impact){
    shot.x=x1;shot.y=y1;if(y1<shot.minY)shot.minY=y1;if(!shot.meteor){shot.vx+=wind*.004;shot.vy+=.115}
    if(shot.x<0||shot.x>900||shot.y>520){finishShot(null,'outside');return}
    requestAnimationFrame(animateShot);return;
  }
  shot.x=impact.x;shot.y=impact.y;finishShot(impact,impactType);
}
function finishShot(impact,impactType){const shotTn=shot?shot.tn:0;
  if(!shot)return;
  sfxImpact(shot,impact,impactType);nfxOnImpact(shot,impact,impactType);
  const reachH=shot.meteor?(shot.apexH||0):Math.max(0,(shot.y0!==undefined?shot.y0:shot.y)-(shot.minY!==undefined?shot.minY:shot.y)),hMult=heightMult(reachH),wasPlayer=shot.player,shotAttack=shot.attack,shotHero=shot.hero,fxK=shotHero==='Kaelen'?KAELEN_FX:1;
  const tx=wasPlayer?ex:px,ty=ground(tx)-48*CHAR_SCALE,impactX=impact?impact.x:shot.x,impactY=impact?impact.y:shot.y;
  const kSpecial=(shotAttack==='special'&&shotHero==='Kaelen'),dSpecial=(shotAttack==='special'&&shotHero==='Dolmen'),impactRadius=kSpecial?KAELEN_SPECIAL_AREA:(dSpecial?DOLMEN_SPECIAL_AREA:50*CHAR_SCALE),craterReach=(kSpecial||dSpecial)?72*CHAR_SCALE:50*CHAR_SCALE,craterR=(kSpecial&&KAELEN_SPECIAL_CRATER>0)?KAELEN_SPECIAL_CRATER:((shotHero==='Dolmen'&&!dSpecial)?DOLMEN_NORMAL_CRATER:0);
  const directHit=impactType==='character',vSpecial=(shotAttack==='special'&&shotHero==='Vespera');   // V57: vSpecial = especial da Véspera: sem dano de impacto e sem destruir o cenário
  const hit=directHit||Math.hypot(impactX-tx,impactY-ty)<impactRadius;
  const floorAtImpact=impactX>=0&&impactX<=900?ground(impactX):9999;
  const underHit=!!(impact&&impact.under&&impactType==='terrain'),craterY=underHit?impactY:floorAtImpact,fxY=underHit?impactY:Math.min(impactY,floorAtImpact);   // V45: tiro pela barriga: cratera e efeito no ponto real do impacto
  if(vSpecial){}
  else if(impactType==='terrain'){hitFx.push({x:impactX,y:fxY-4,start:performance.now(),heavy:(shotAttack==='special'&&shotHero!=='Karai'),k:fxK});if(dSpecial){dolmenQuakeCraters(impactX,underHit?impactY:undefined,hit);addQuakeFx(impactX,underHit?impactY:0,!underHit)}else{addCrater(impactX,craterY,(shotAttack==='special'&&shotHero!=='Karai'?1.55:1),craterR);if(shotAttack==='special'&&shotHero==='Kaelen')addBigExplosion(impactX,fxY-8,shot.dir||(wasPlayer?1:-1))}}
  else if(impactType==='platform'){hitFx.push({x:impactX,y:impactY,start:performance.now(),heavy:(shotAttack==='special'&&shotHero!=='Karai'),k:fxK});damagePlatform(impact.plat,impactX,impactY,shotAttack==='special'&&shotHero!=='Karai');if(shotAttack==='special'&&shotHero==='Kaelen')addBigExplosion(impactX,impactY,shot.dir||(wasPlayer?1:-1));if(dSpecial)addQuakeFx(impactX,impactY,false)}
  else if(directHit&&kSpecial){addCrater(impactX,floorAtImpact,1,0)}   // V27: especial do Kaelen que acerta o oponente destrói o cenário com a MESMA cratera do ataque padrão
  else if(directHit&&dSpecial){dolmenQuakeCraters(impactX,undefined,true)}   // V36: o terremoto do Dolmen destrói o chão MESMO acertando o alvo (o grande diferencial dele)
  else if(directHit&&floorAtImpact-impactY<=craterReach){addCrater(impactX,floorAtImpact,(shotAttack==='special'&&shotHero!=='Karai'?1.55:1),craterR)}
  {try{islandCheck()}catch(e){logErr('ilha',e)}const pf=slippingOffLedge(px,facing||1),ef=slippingOffLedge(ex,enemyFacing||-1);if(pf||ef)startFall(pf&&ef?(wasPlayer?'player':'enemy'):(pf?'player':'enemy'))}
  if(shotAttack==='special'&&impactType!=='outside'&&(shotHero==='Vespera'||(shotHero==='Lyra'&&!hit)))addSpecialImpactFx(impactX,fxY,shotHero,wasPlayer?'enemy':'player',shot.dir||(wasPlayer?1:-1),false,false);
  if(vSpecial&&impactType!=='outside'){const n0=poisonClouds.length;addPoisonCloud(impactX,wasPlayer?'player':'enemy',shotHero,impactY);if(poisonClouds.length>n0)fogImpactHit(poisonClouds[poisonClouds.length-1])}   // V67: névoa + 1º dano na hora para quem estiver dentro   // V57: névoa verde no ponto do impacto (chão ou alvo)
  if(hit&&!vSpecial){
    const boteM=karaiBote(shotHero,shotAttack,impactX,shot.sx!==undefined?shot.sx:(wasPlayer?px:ex)),baseDmg=baseDmgOf(shotHero,shotAttack),attackerStats=CHARACTER_STATS[shotHero]||{attack:5,defense:5},targetHero=wasPlayer?enemyHero:hero,defenderStats=CHARACTER_STATS[targetHero]||{attack:5,defense:5},attackMultiplier=1+(attackerStats.attack-5)*.075,defenseMultiplier=1-(defenderStats.defense-5)*.05,atkSide=wasPlayer?'player':'enemy',defSide=wasPlayer?'enemy':'player',chipA=itemFx[atkSide].atk>0?ITEM_CFG.atk:1,chipD=itemFx[defSide].def>0?ITEM_CFG.def:1,blocked=itemFx[defSide].shield>0,dmg=blocked?0:Math.max(1,Math.round(baseDmg*attackMultiplier*defenseMultiplier*hMult*chipA*chipD*boteM)),dirS0=shot.dir||(wasPlayer?1:-1),boomDone=!!(impactType==='terrain'||impactType==='platform')&&shotAttack==='special'&&(shotHero==='Kaelen'||shotHero==='Dolmen');
    const ix=directHit?(impactX+tx)/2:tx,iy=directHit?(impactY+ty)/2:ty;
    if(shotAttack==='special'&&shotHero!=='Karai'){addSpecialImpactFx(ix,iy,shotHero,defSide,dirS0,blocked,boomDone)}
    else if(!blocked){addHitReact(defSide,dirS0,shotHero==='Karai'?'Dolmen':shotHero);addHitBurst(directHit?impactX:tx,directHit?impactY:ty,shotHero==='Karai'?'Dolmen':shotHero);shakeDur=170;shakeAmp=4;shakeUntil=performance.now()+170}
    {const tX2=wasPlayer?ex:px;
      if(blocked){addBlockFx(defSide,tX2)}
      else{if(wasPlayer)ehp=Math.max(0,ehp-dmg);else php=Math.max(0,php-dmg);try{progDmg(wasPlayer?'player':'enemy',dmg)}catch(_){}if(boteM>1.03)showToast('BOTE! +'+Math.round((boteM-1)*100)+'% de dano (perto)',1500);if(shotAttack==='special'&&shotHero==='Karai'&&(wasPlayer?ehp:php)>0)setBleed(defSide);if(shotAttack==='special'&&shotHero==='Lyra'&&(wasPlayer?ehp:php)>0){frozen[defSide]=performance.now();showToast('\u2744 CONGELADO! Sem andar no próximo turno',2200)}hpBarUntil[defSide]=performance.now()+3000;addHitFx(tX2,ground(tX2),dmg,shotAttack==='special',fxK,hMult);if((wasPlayer?ehp:php)<=0)triggerDefeatFx()}}
    update();
  }
  // V12: Curto/Longo usa a direção real do tiro (shot.dir). Se o tiro foi para o lado oposto ao oponente, mostra o alcance a partir do atirador.
  {const sd=wasPlayer?'player':'enemy',dirS=shot.dir||(wasPlayer?1:-1),shx=(shot.sx!==undefined?shot.sx:(wasPlayer?px:ex)),info=lastAim[sd]||{angle:0,power:0},cxp=Math.max(6,Math.min(894,impactX));
   let lab,kind;
   if(impactType==='outside'){lab='Fora';kind='out'}
   else if(hit){lab='Acertou!';kind='hit'}
   else if(Math.sign(tx-shx)!==dirS){lab='Alcance '+Math.round(Math.abs(impactX-shx));kind='out'}
   else{const v=Math.round(dirS*(impactX-tx));if(v<0){lab='Curto '+(-v);kind='short'}else{lab='Longo '+v;kind='long'}}
   lastImpact[sd]={x:cxp,y:(impactType==='outside'||!impact)?ground(cxp):impact.y,lab,kind,angle:info.angle,power:info.power,dist:info.dist};aimLock=true}
  if((wasPlayer?ehp:php)<=0)triggerDefeatFx();
  const bombPlan=(shot.bombs&&shot.bombPath)?{n:shot.bombs,path:shot.bombPath,player:wasPlayer,dir:shot.dir||(wasPlayer?1:-1)}:null;   // V36: item BOMBA armado
  shot=null;
  const _after=()=>{
  netShotDone(wasPlayer?'player':'enemy',shotTn);if(ehp<=0||php<=0){gameOver=true;status.textContent=fellSide?(fellSide==='player'?'Caiu no buraco!':'O oponente caiu no buraco!'):(ehp<=0?'VITÓRIA!':'DERROTA');endTimer=setTimeout(showEndScreen,fellSide?1900:1300);return}
  status.textContent='Finalizando jogada...';
  setTimeout(()=>{if(gameOver)return;aimLock=false;turnFired=false;{const fr=turnEnded(wasPlayer?'player':'enemy');if(fr&&fr.killed)return}   // V63: a névoa matou: a partida acaba aqui (o fim de jogo já foi agendado)
    if(wasPlayer){turn='enemy';stepsThisTurn=0;attackMode='normal';if(online){update();status.textContent='Turno do oponente';showTurnIntro('enemy')}else{status.textContent='Turno inimigo';setTimeout(aiTurnBegin,700)}}
    else{if(!online&&shotAttack==='special')aiSpecial=0;turn='player';attackMode='normal';stepsThisTurn=0;wind=+((gameRng()*4)-2).toFixed(1);update();status.textContent='Seu turno';showTurnIntro('player')}
  },1200);
  };
  if(bombPlan&&ehp>0&&php>0&&!fellSide)runBombs(bombPlan,shotTn,_after);else if(bombs.length){bombRun={tn:shotTn,left:0,done:_after};if(!bombLoop){bombLoop=1;requestAnimationFrame(bombTick)}}else _after();   // V38: espera as lanças do leque do Karaí ainda em voo   // V37: com a bomba armada, 2 bombas saem 0,75 s depois do ataque; o turno só passa quando elas acabam
}
// V36: ATIRAR é um toque simples (não carrega mais). A potência é ajustada puxando a alça de baixo (veja a MIRA INTERATIVA)
fire.addEventListener('click',fireNow);mFire.addEventListener('click',fireNow);mFire.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('blur',()=>{if(aimDrag){aimDrag=null;sliderHeld=false}});
const PORTRAIT_KAELEN="imagens/av_vespera.png";
const PORTRAIT_LYRA="imagens/av_vespera.png";
// ===================================================================================================================
// V20: SONS.  Arquivos na pasta "sons" (ao lado do index.html).  Se um arquivo faltar, aquele som simplesmente não toca.
//   Web Audio (baixa latência, com pan estéreo pela posição) quando o jogo roda num servidor/hospedagem;
//   se o navegador bloquear (abrindo o index.html direto do arquivo, file://), usa <audio> comum como reserva.
// ===================================================================================================================
const SND_DIR='sons/';
const SND_FILES={
 k_tiro:'kaelen_tiro.mp3',k_voo:'kaelen_missil_voo.wav',k_imp:'kaelen_impacto.mp3',
 k_etiro:'kaelen_especial_tiro.mp3',k_evoo:'kaelen_especial_voo.wav',k_eimp:'kaelen_especial_impacto.mp3',
 l_tiro:'lyra_tiro.mp3',l_voo:'lyra_lanca_voo.wav',l_imp:'lyra_impacto.mp3',
 l_einv:'lyra_especial_invocar.mp3',l_evoo:'lyra_especial_voo.mp3',l_eimp:'lyra_especial_impacto.mp3',
 k_p1:'kaelen_esteira_1.mp3',k_p2:'kaelen_esteira_2.mp3',l_glide:'deslize_lyra.mp3',
 d_tiro:'dolmen_tiro.mp3',d_voo:'dolmen_voo.wav',d_imp:'dolmen_impacto.mp3',d_etiro:'dolmen_especial_tiro.mp3',d_eimp:'dolmen_especial_impacto.mp3',d_p1:'dolmen_passo_1.mp3',d_p2:'dolmen_passo_2.mp3',
 pb_giro:'sorteio_giro.wav',pb_tick:'sorteio_tick.mp3',pb_trava:'sorteio_trava.mp3',pb_revela:'sorteio_revela.mp3',cd_bip:'contagem_bip.mp3',cd_ja:'contagem_ja.mp3',bomba_lanca:'bomba_lanca.wav',bomba_impacto:'bomba_impacto.wav',emoji_pop:'emoji_pop.wav',r_tiro:'karai_tiro.wav',r_voo:'karai_voo.wav',r_imp:'karai_imp.wav',r_etiro:'karai_etiro.wav',r_eimp:'karai_eimp.wav',r_p1:'karai_p1.wav',r_p2:'karai_p2.wav'};
// Volume relativo de cada som (0 a 1). Se algum ficar alto ou baixo demais, ajuste aqui.
const SND_VOL={k_tiro:.85,k_voo:.22,k_imp:.95,k_etiro:1,k_evoo:.28,k_eimp:1,l_tiro:.7,l_voo:.2,l_imp:.8,l_einv:.7,l_evoo:.55,l_eimp:1,k_p1:.62,k_p2:.62,l_glide:.42,d_tiro:.9,d_voo:.25,d_imp:.95,d_etiro:1,d_eimp:1,d_p1:.8,d_p2:.8,pb_giro:.5,pb_tick:.6,pb_trava:.95,pb_revela:.85,cd_bip:.85,cd_ja:.95,bomba_lanca:.9,bomba_impacto:1,emoji_pop:.8,r_tiro:.85,r_voo:.22,r_imp:.95,r_etiro:1,r_eimp:1,r_p1:.7,r_p2:.7};
const SND={ctx:null,master:null,buf:{},el:{},ready:{},on:true,vol:.9,active:new Set()};
// ===== V24: configuração do MENU DE SOM (salva no aparelho) =====
// music/fx = ligado ou desligado | musicVol/fxVol = volume de 0 a 1
const SNDCFG={music:true,fx:true,musicVol:1,fxVol:1};
try{const j=JSON.parse(localStorage.getItem('fb_som_cfg')||'null');if(j&&typeof j==='object'){for(const k of Object.keys(SNDCFG))if(j[k]!==undefined)SNDCFG[k]=j[k]}else if(localStorage.getItem('fb_som')==='0'){SNDCFG.fx=false;SNDCFG.music=false}}catch(_){}
SND.on=!!SNDCFG.fx;SND.vol=.9*Math.max(0,Math.min(1,+SNDCFG.fxVol));
const rr=a=>1+(Math.random()*2-1)*a,sfxPan=x=>Math.max(-.7,Math.min(.7,(x/900-.5)*1.4));
function sndLoadAll(){
  const AC=window.AudioContext||window.webkitAudioContext;
  try{if(AC){SND.ctx=new AC();const comp=SND.ctx.createDynamicsCompressor();comp.threshold.value=-9;comp.knee.value=12;comp.ratio.value=4;comp.attack.value=.003;comp.release.value=.2;SND.master=SND.ctx.createGain();SND.master.gain.value=SND.on?SND.vol:0;SND.master.connect(comp);comp.connect(SND.ctx.destination)}}catch(_){SND.ctx=null;SND.master=null}
  for(const name of Object.keys(SND_FILES)){
    const url=SND_DIR+SND_FILES[name];
    const viaEl=()=>{const a=new Audio();a.preload='auto';a.addEventListener('canplaythrough',()=>{SND.el[name]=a;SND.ready[name]=true},{once:true});a.addEventListener('error',()=>{try{console.warn('som não encontrado:',url)}catch(_){}},{once:true});a.src=url;try{a.load()}catch(_){}};
    if(!SND.ctx){viaEl();continue}
    try{fetch(url).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(ab=>new Promise((ok,no)=>SND.ctx.decodeAudioData(ab,ok,no))).then(b=>{SND.buf[name]=b;SND.ready[name]=true}).catch(viaEl)}catch(_){viaEl()}
  }
}
// Navegadores só liberam o áudio depois de um toque/clique do jogador. Isso acontece no primeiro toque em qualquer lugar.
function sndUnlock(){
  try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(_){}   // iPhone: toca mesmo com o botão de silêncio (iOS recente)
  const c=SND.ctx;if(!c)return;
  if(c.state!=='running'){try{c.resume()}catch(_){}try{const b=c.createBuffer(1,1,22050),n=c.createBufferSource();n.buffer=b;n.connect(c.destination);n.start(0)}catch(_){}}
}
for(const ev of ['pointerdown','touchend','click','keydown'])window.addEventListener(ev,sndUnlock,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{const c=SND.ctx;if(document.hidden){sndStopAll();if(c&&c.suspend)try{c.suspend()}catch(_){}}else if(c&&SND.on&&c.resume)try{c.resume()}catch(_){}});
function sndStopAll(){for(const h of [...SND.active])h.stop(.03)}
function sndPlay(name,o){
  o=o||{};if(!SND.on||!SND.ready[name])return null;
  const vol=(o.vol!=null?o.vol:1)*(SND_VOL[name]||1),c=SND.ctx;
  if(SND.buf[name]&&c&&c.state==='running'){
    const src=c.createBufferSource();src.buffer=SND.buf[name];if(o.rate)src.playbackRate.value=o.rate;src.loop=!!o.loop;
    const g=c.createGain();g.gain.value=vol;src.connect(g);let last=g,pn=null;
    if(c.createStereoPanner){pn=c.createStereoPanner();pn.pan.value=o.pan||0;g.connect(pn);last=pn}
    last.connect(SND.master);src.start();
    const h={name,pan:pn,dur:SND.buf[name].duration/(o.rate||1),stop(f){f=f==null?.05:f;if(h.done)return;h.done=true;try{g.gain.setTargetAtTime(0,c.currentTime,Math.max(.005,f/3));src.stop(c.currentTime+f+.05)}catch(_){}SND.active.delete(h)}};
    src.onended=()=>{h.done=true;SND.active.delete(h)};SND.active.add(h);return h;
  }
  if(SND.el[name]){
    const a=SND.el[name].cloneNode();a.volume=Math.max(0,Math.min(1,vol*SND.vol));a.loop=!!o.loop;if(o.rate)a.playbackRate=o.rate;
    try{const p=a.play();if(p&&p.catch)p.catch(()=>{})}catch(_){}
    const h={name,pan:null,dur:(SND.el[name].duration||2.6)/(o.rate||1),stop(){if(h.done)return;h.done=true;try{a.pause()}catch(_){}SND.active.delete(h)}};
    a.addEventListener('ended',()=>{h.done=true;SND.active.delete(h)});SND.active.add(h);return h;
  }
  return null;
}
// ----- sons do jogo -----
function sfxLaunch(s){
  const k=s.hero==='Kaelen',sp=s.attack==='special',d=s.hero==='Dolmen';
  if(s.hero==='Karai'){sndPlay(sp?'r_etiro':'r_tiro',{pan:sfxPan(s.sx!==undefined?s.sx:s.x),rate:rr(.03)});s.sfxFlightAt=performance.now()+(sp?420:70);return}
  if(d){sndPlay(sp?'d_etiro':'d_tiro',{pan:sfxPan(s.sx!==undefined?s.sx:s.x),rate:rr(.03)});s.sfxFlightAt=performance.now()+(sp?260:90);return}
  if(k)sndPlay(sp?'k_etiro':'k_tiro',{pan:sfxPan(s.sx!==undefined?s.sx:s.x),rate:rr(.03)});
  else if(sp)sndPlay('l_einv',{pan:sfxPan(s.x)});                       // pedra de gelo: invocação (dura até o meteoro aparecer)
  else sndPlay('l_tiro',{pan:sfxPan(s.sx!==undefined?s.sx:s.x),rate:rr(.03)});
  s.sfxFlightAt=performance.now()+(k?(sp?120:90):70);                  // o som de voo começa logo depois do estampido
}
function sfxFlightStart(s){   // chamado a cada quadro durante o voo: começa o som de voo uma vez e acompanha a posição (pan)
  if(s.sndFlight){if(s.sndFlight.pan)s.sndFlight.pan.pan.value=sfxPan(s.x);return}
  if(s.sfxFlying)return;
  const k=s.hero==='Kaelen',sp=s.attack==='special',now=performance.now();
  if(s.hero==='Karai'){if(now<s.sfxFlightAt)return;s.sfxFlying=true;s.sndFlight=sndPlay('r_voo',{loop:true,rate:sp?.9:1,pan:sfxPan(s.x)});return}
  if(s.hero==='Dolmen'){if(now<s.sfxFlightAt)return;s.sfxFlying=true;s.sndFlight=sndPlay('d_voo',{loop:true,rate:sp?.82:1,pan:sfxPan(s.x)});return}
  if(s.meteor){if(now<s.delayUntil)return;s.sfxFlying=true;s.sndFlight=sndPlay('l_evoo',{pan:sfxPan(s.tx)});return}   // meteoro: queda toca uma vez
  if(now<s.sfxFlightAt)return;s.sfxFlying=true;
  s.sndFlight=sndPlay(k?(sp?'k_evoo':'k_voo'):'l_voo',{loop:true,pan:sfxPan(s.x)});
}
function sfxImpact(s,impact,type){
  if(s.sndFlight){s.sndFlight.stop(.06);s.sndFlight=null}
  if(type==='outside'||!impact)return;                                   // saiu da tela: sem explosão
  const k=s.hero==='Kaelen',sp=s.attack==='special';
  if(s.hero==='Vespera'&&sp)return;                                      // V66: o especial da Véspera não tem som de impacto
  if(s.hero==='Karai'){sndPlay(sp?'r_eimp':'r_imp',{pan:sfxPan(impact.x),rate:rr(.03)});return}
  if(s.hero==='Dolmen'){sndPlay(sp?'d_eimp':'d_imp',{pan:sfxPan(impact.x),rate:rr(.03)});return}
  sndPlay(k?(sp?'k_eimp':'k_imp'):(sp?'l_eimp':'l_imp'),{pan:sfxPan(impact.x),rate:rr(.03)});
}
const sfxT={stomp:{p:0,e:0},alt:{p:0,e:0},glide:{p:0,e:0}};
function sfxStep(key,x,heroName,fr){   // V24: Kaelen = ronco de motor + esteira | V26: Dolmen = pisada de pedra + poeira nas patas que encostam
  const now=performance.now();
  if(heroName==='Dolmen'){if(now-sfxT.stomp[key]<260)return;sfxT.stomp[key]=now;sfxT.alt[key]^=1;
    sndPlay(sfxT.alt[key]?'d_p1':'d_p2',{pan:sfxPan(x),rate:rr(.04),vol:.9+Math.random()*.2});dolmenStepFx(key,x,fr);return}
  if(heroName==='Karai'){if(now-sfxT.stomp[key]<200)return;sfxT.stomp[key]=now;sfxT.alt[key]^=1;
    sndPlay(sfxT.alt[key]?'r_p1':'r_p2',{pan:sfxPan(x),rate:rr(.05),vol:.85+Math.random()*.25});karaiStepFx(key,x);return}
  if(now-sfxT.stomp[key]<180)return;sfxT.stomp[key]=now;sfxT.alt[key]^=1;
  sndPlay(sfxT.alt[key]?'k_p1':'k_p2',{pan:sfxPan(x),rate:rr(.04),vol:.9+Math.random()*.2});
}
function sfxGlide(key,x,now){   // Lyra desliza: um "sopro" a cada passo (~520 ms), emendando quando o jogador segura a seta
  if(now-sfxT.glide[key]<500)return;sfxT.glide[key]=now;sndPlay('l_glide',{pan:sfxPan(x),rate:rr(.03)});
}
// ----- V23: a voz de abertura foi retirada. A batalha começa direto no aviso de turno. -----
let matchToken=0;
function startMatchIntro(){matchToken++;showTurnIntro('player')}
// ----- botão de som (liga/desliga e lembra a escolha) -----
const sndBtn=document.getElementById('sndBtn');
function sndRefreshBtn(){const ms=document.getElementById('menuSnd'),on=SNDCFG.fx||SNDCFG.music;for(const b of [sndBtn,ms]){if(!b)continue;b.textContent=on?'\uD83D\uDD0A':'\uD83D\uDD07';b.classList.toggle('off',!on);b.setAttribute('aria-label','Menu de som')}}
function sndApply(){   // aplica a configuração (efeitos ligados/volume) e atualiza botões, painel e música
  SND.on=!!SNDCFG.fx;SND.vol=.9*Math.max(0,Math.min(1,+SNDCFG.fxVol));
  if(SND.master)SND.master.gain.value=SND.on?SND.vol:0;
  if(!SND.on)sndStopAll();else sndUnlock();
  try{localStorage.setItem('fb_som_cfg',JSON.stringify(SNDCFG))}catch(_){}
  sndRefreshBtn();sndPanelSync();if(typeof musSync==='function')musSync();
}
if(sndBtn)sndBtn.addEventListener('click',e=>{e.preventDefault();openSndPanel()});
sndRefreshBtn();sndLoadAll();
// ===== V24: ITENS (2 slots por jogador, sorteados sem repetir a cada partida) =====
// ITEM_CFG.atk = multiplicador do dano causado (Chip de Ataque) | ITEM_CFG.def = multiplicador do dano recebido (Chip de Defesa) | ITEM_CFG.heal = vida curada pelo Kit
// "rounds" = duração: conta rodadas (seu turno + o turno do oponente). Chips: 2 rodadas (2 tiros seus / 2 tiros do oponente). Escudo: 1 rodada (1 tiro do oponente).
const ITEM_DEFS={
 atk:{name:'Chip de Ataque',sub:'+20% de dano · 2 turnos',desc:'+20% de dano nos seus ataques por 2 turnos',img:'imagens/item_chip_ataque.png',rounds:2,col:'255,150,40'},
 def:{name:'Chip de Defesa',sub:'+20% de defesa · 2 turnos',desc:'+20% de defesa (recebe 20% menos dano) por 2 turnos',img:'imagens/item_chip_defesa.png',rounds:2,col:'90,170,255'},
 kit:{name:'Kit de Socorro',sub:'Cura 20 de vida',desc:'Kit de Primeiros Socorros: cura 20 de vida na hora',img:'imagens/item_kit_socorro.png',rounds:0,col:'90,240,140'},
 shield:{name:'Escudo',sub:'Imune · 1 turno',desc:'Escudo: não recebe dano por 1 turno',img:'imagens/item_escudo.png',rounds:1,col:'110,235,255'},
 bomb:{name:'Bomba',sub:'2 bombas após o ataque',desc:'Bomba: depois do seu ataque saem 2 bombas (8 de dano cada, destroem o chão)',img:'imagens/item_bomba.png',rounds:1,col:'255,130,50'}};
const ITEM_KEYS=['atk','def','kit','shield','bomb'];
const ITEM_CFG={atk:1.2,def:.8,heal:20,slots:2};   // V36: o Kit de Socorro cura 20 (antes 30)
const itemImg={};for(const k of ITEM_KEYS){const im=new Image();im.src=ITEM_DEFS[k].img;itemImg[k]=im}
let items={player:[],enemy:[]},itemFx={player:{atk:0,def:0,shield:0,bomb:0},enemy:{atk:0,def:0,shield:0,bomb:0}},itemArm=null,itemVfx=[],shieldHits=[],visPos={player:135,enemy:745},lastItemUI=0;
let keepItemsOnce=false;   // V25: a pré-batalha já sorteou os itens; o reset() da partida não pode sortear de novo
function resetItemFx(){itemFx={player:{atk:0,def:0,shield:0,bomb:0},enemy:{atk:0,def:0,shield:0,bomb:0}};itemArm=null;itemVfx=[];shieldHits=[]}
function drawItems(){   // V36: UM sorteio só (2 itens diferentes) que vale para os DOIS jogadores; cada um usa os seus (o "usado" é separado)
  const pool=ITEM_KEYS.slice(),pick=[];for(let i=0;i<ITEM_CFG.slots;i++)pick.push(pool.splice(Math.floor(gameRng()*pool.length),1)[0]);
  for(const side of ['player','enemy'])items[side]=pick.map(k=>({key:k,used:false}));
  itemFx={player:{atk:0,def:0,shield:0,bomb:0},enemy:{atk:0,def:0,shield:0,bomb:0}};itemArm=null;itemVfx=[];shieldHits=[];
}
function itemSide(){return uiSide()}
function canUseItems(side){return !(gameOver||shot||turnIntro||turnFired||charging)&&turn===side&&(online?side===mySide:side==='player')}
function itemRoundsLeft(side,key){return(key==='kit')?0:(itemFx[side][key]||0)}
function renderItemUI(){
  const side=itemSide(),can=canUseItems(side);
  document.querySelectorAll('.itemSlot').forEach(el=>{
    const i=+el.dataset.slot,it=items[side]&&items[side][i];
    if(!it){el.style.visibility='hidden';return}
    el.style.visibility='visible';const d=ITEM_DEFS[it.key],img=el.querySelector('img'),left=itemRoundsLeft(side,it.key);
    if(img&&!img.src.endsWith(d.img))img.src=d.img;
    el.classList.toggle('used',it.used&&left<=0);el.classList.toggle('active',left>0);
    el.classList.toggle('off',!it.used&&!can);
    el.classList.toggle('armed',!!itemArm&&itemArm.side===side&&itemArm.slot===i&&performance.now()<itemArm.until);
    const b=el.querySelector('b'),sm=el.querySelector('small'),bd=el.querySelector('.itemBadge');
    if(b&&b.textContent!==d.name)b.textContent=d.name;
    const st=left>0?(it.key==='bomb'?'armada · sai após o tiro':'ativo · resta '+left):(it.used?'usado':d.sub);if(sm&&sm.textContent!==st)sm.textContent=st;
    if(bd){const v=(left>0&&it.key!=='bomb')?String(left):'';if(bd.textContent!==v)bd.textContent=v}
    el.title=d.name+' — '+d.desc;el.setAttribute('aria-label',d.name+'. '+d.desc);
  });
}
function onItemTap(slot){
  const side=itemSide(),it=items[side]&&items[side][slot];if(!it)return;const d=ITEM_DEFS[it.key],now=performance.now();
  if(it.used){showToast(d.name+' já foi usado',1600);return}
  if(!canUseItems(side)){showToast(d.desc+' · use no seu turno, antes de atirar',2600);return}
  if(itemArm&&itemArm.side===side&&itemArm.slot===slot&&now<itemArm.until){itemArm=null;if(useItem(side,slot)&&online)netAct({t:'item',i:slot});return}
  itemArm={side,slot,until:now+3500};showToast(d.desc+' · toque de novo para usar',3400);renderItemUI();
}
function useItem(side,slot,byAI){
  const it=items[side][slot];if(!it||it.used)return false;const d=ITEM_DEFS[it.key],x=visPos[side],now=performance.now();
  const who=online?(side===mySide?'Você':'O oponente'):(side==='player'?'Você':'A IA');
  if(it.key==='kit'){
    const hp0=side==='player'?php:ehp,gain=Math.min(ITEM_CFG.heal,100-hp0);
    if(gain<=0){if(!byAI)showToast('A vida já está cheia',1800);return false}
    it.used=true;if(side==='player')php+=gain;else ehp+=gain;hpBarUntil[side]=now+3000;
    damageFx.push({x,y:ground(x)-(132*CHAR_SCALE+26),dmg:0,label:'+'+gain,kind:'heal',heavy:false,mult:1,start:now});
  }else{it.used=true;itemFx[side][it.key]=d.rounds}
  itemVfx.push({side,key:it.key,start:now,seed:Math.random()*100});
  itemArm=null;showToast(who+' usou '+d.name+' · '+d.desc.replace(/^Kit de Primeiros Socorros: |^Escudo: /,''),2600);
  update();return true;
}
function tickItemFx(owner){const f=itemFx[owner];for(const k of ['atk','def','shield'])if(f[k]>0)f[k]--;renderItemUI()}
function aiUseItems(){   // IA: no máximo 1 item por turno
  if(online||!items.enemy.length)return;
  const find=k=>items.enemy.findIndex(it=>it.key===k&&!it.used),pSpec=special>=3;let i;
  if((i=find('kit'))>=0&&ehp<=65)return void useItem('enemy',i,true);
  if((i=find('shield'))>=0&&(ehp<=50||(pSpec&&Math.random()<.6)))return void useItem('enemy',i,true);
  if((i=find('def'))>=0&&((ehp<=85&&Math.random()<.5)||pSpec))return void useItem('enemy',i,true);
  if((i=find('atk'))>=0&&Math.random()<.55)return void useItem('enemy',i,true);
  if((i=find('bomb'))>=0&&Math.random()<.6)return void useItem('enemy',i,true);   // V36
}
function addBlockFx(side,x){   // golpe barrado pelo escudo
  const now=performance.now();shieldHits.push({side,start:now});
  damageFx.push({x,y:ground(x)-(132*CHAR_SCALE+26),dmg:0,label:'BLOQUEADO',kind:'block',heavy:false,mult:1,start:now});
  shakeDur=160;shakeAmp=3;shakeUntil=now+160;
}
function charBox(side){const sp=sprOf(side==='player'?hero:enemyHero),S=CHAR_SCALE,x=visPos[side],yb=ground(x)+5*S+sp.pb*S;return{x,yb,w:sp.w*S,h:sp.h*S}}
function drawItemFx(){
  if(!fxCx)return;const g=fxCx,now=performance.now(),T=now/1000,TAU=Math.PI*2,K=Math.max(1,aimK||1);
  if(now-lastItemUI>150){lastItemUI=now;renderItemUI()}
  shieldHits=shieldHits.filter(h=>now-h.start<520);itemVfx=itemVfx.filter(v=>now-v.start<1400);
  const eo=u=>1-Math.pow(1-Math.min(1,Math.max(0,u)),3);
  const arrow=(x,y,s)=>{g.beginPath();g.moveTo(x,y-s);g.lineTo(x+s*.8,y+s*.15);g.lineTo(x+s*.3,y+s*.15);g.lineTo(x+s*.3,y+s);g.lineTo(x-s*.3,y+s);g.lineTo(x-s*.3,y+s*.15);g.lineTo(x-s*.8,y+s*.15);g.closePath();g.fill()};
  for(const side of ['player','enemy']){
    const fx=itemFx[side];if(!(fx.atk>0||fx.def>0||fx.shield>0||fx.bomb>0))continue;
    if(fellSide===side)continue;
    const b=charBox(side),c0x=b.x,c0y=b.yb-b.h*.5;
    g.save();g.globalCompositeOperation='lighter';
    if(fx.atk>0){   // aura de fogo + setas subindo
      const r=b.w*.62*(1+.06*Math.sin(T*5)),gr=g.createRadialGradient(c0x,c0y,r*.2,c0x,c0y,r);gr.addColorStop(0,'rgba(255,140,40,0)');gr.addColorStop(.72,'rgba(255,120,30,.24)');gr.addColorStop(1,'rgba(255,70,20,0)');g.fillStyle=gr;g.beginPath();g.ellipse(c0x,c0y,r,r*.82,0,0,TAU);g.fill();
      for(let i=0;i<3;i++){const u=(T*.85+i/3)%1;g.globalAlpha=Math.sin(u*Math.PI)*.9;g.fillStyle='rgb(255,176,64)';arrow(c0x+(i-1)*b.w*.3,b.yb-u*b.h*1.05,5.5)}g.globalAlpha=1}
    if(fx.def>0){   // brilho de aço azul + 3 pontos orbitando
      const r=b.w*.6*(1+.05*Math.sin(T*4+1)),gr=g.createRadialGradient(c0x,c0y,r*.25,c0x,c0y,r);gr.addColorStop(0,'rgba(90,170,255,0)');gr.addColorStop(.75,'rgba(90,170,255,.2)');gr.addColorStop(1,'rgba(70,130,255,0)');g.fillStyle=gr;g.beginPath();g.ellipse(c0x,c0y,r,r*.82,0,0,TAU);g.fill();
      for(let i=0;i<3;i++){const an=T*2.2+i*TAU/3;g.fillStyle='rgba(170,215,255,.95)';g.beginPath();g.arc(c0x+Math.cos(an)*b.w*.5,c0y+Math.sin(an)*b.h*.42,2.4,0,TAU);g.fill()}}
    g.restore();
    if(fx.shield>0){   // bolha de energia
      const rx=b.w*.6,ry=b.h*.62,hit=shieldHits.find(h=>h.side===side),hu=hit?(now-hit.start)/520:1,flare=hit?Math.max(0,1-hu):0;
      g.save();const gr=g.createRadialGradient(c0x,c0y,Math.min(rx,ry)*.45,c0x,c0y,Math.max(rx,ry));gr.addColorStop(0,'rgba(110,235,255,'+(.04+.25*flare)+')');gr.addColorStop(1,'rgba(110,235,255,'+(.3+.4*flare)+')');
      g.fillStyle=gr;g.beginPath();g.ellipse(c0x,c0y,rx,ry,0,0,TAU);g.fill();
      g.strokeStyle='rgba(200,252,255,'+(.7+.3*flare)+')';g.lineWidth=2+2*flare;g.beginPath();g.ellipse(c0x,c0y,rx,ry,0,0,TAU);g.stroke();
      g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=2;for(let i=0;i<3;i++){const a0=T*1.4+i*TAU/3;g.beginPath();g.ellipse(c0x,c0y,rx*.92,ry*.92,0,a0,a0+.55);g.stroke()}
      if(hit){g.strokeStyle='rgba(220,255,255,'+(1-hu)+')';g.lineWidth=3;g.beginPath();g.ellipse(c0x,c0y,rx*(1+.45*hu),ry*(1+.45*hu),0,0,TAU);g.stroke()}
      g.restore()}
    // medalhões dos efeitos ativos (com os turnos que faltam)
    const act=[];for(const k of ['atk','def','shield','bomb'])if(fx[k]>0)act.push([k,fx[k]]);
    const bw=22*K,gap=4*K,tot=act.length*bw+(act.length-1)*gap;let bx=c0x-tot/2;const by=b.yb-b.h-bw-6*K;
    for(const [k,r] of act){
      g.save();g.fillStyle='rgba(5,14,28,.86)';g.strokeStyle='rgba('+ITEM_DEFS[k].col+',.98)';g.lineWidth=1.6;g.beginPath();g.arc(bx+bw/2,by+bw/2,bw/2,0,TAU);g.fill();g.stroke();
      const im=itemImg[k];if(im&&im.complete&&im.naturalWidth)g.drawImage(im,bx+3*K,by+3*K,bw-6*K,bw-6*K);
      g.font='900 '+Math.round(10*K)+'px Arial';g.textAlign='center';g.lineJoin='round';g.lineWidth=3;g.strokeStyle='#07101f';g.strokeText(r,bx+bw-2*K,by+bw+1*K);g.fillStyle='#fff';g.fillText(r,bx+bw-2*K,by+bw+1*K);g.restore();bx+=bw+gap}
  }
  // animação de ativação do item (anel + ícone subindo; kit = cruzes verdes)
  for(const v of itemVfx){
    const t=now-v.start,u=t/1400,b=charBox(v.side),c0x=b.x,c0y=b.yb-b.h*.5,col=ITEM_DEFS[v.key].col;g.save();g.globalCompositeOperation='lighter';
    const p=t/650;if(p<1){g.strokeStyle='rgba('+col+','+(1-p)*.9+')';g.lineWidth=6*(1-p)+1;g.beginPath();g.ellipse(c0x,c0y,(14+b.w*.75*eo(p)),(12+b.h*.75*eo(p)),0,0,TAU);g.stroke();
      const gr=g.createRadialGradient(c0x,c0y,0,c0x,c0y,b.w*.7);gr.addColorStop(0,'rgba('+col+','+(.35*(1-p))+')');gr.addColorStop(1,'rgba('+col+',0)');g.fillStyle=gr;g.beginPath();g.arc(c0x,c0y,b.w*.7,0,TAU);g.fill()}
    if(v.key==='kit'){for(let i=0;i<10;i++){const ph=(i*.137+v.seed)%1,tt=Math.max(0,t-i*60);if(tt<=0||tt>1100)continue;const uu=tt/1100,x=c0x+(ph-.5)*b.w*.9+Math.sin(tt/180+i)*4,y=b.yb-uu*b.h*1.2,s=4+ph*3;g.fillStyle='rgba(140,255,160,'+(Math.sin(uu*Math.PI))+')';g.fillRect(x-s/2,y-s*.18,s,s*.36);g.fillRect(x-s*.18,y-s/2,s*.36,s)}}
    g.globalCompositeOperation='source-over';
    const im=itemImg[v.key];if(im&&im.complete&&im.naturalWidth&&u<1){const up=eo(Math.min(1,t/700)),al=u<.7?1:1-(u-.7)/.3,sz=30*K*(0.8+.35*Math.min(1,t/220));g.globalAlpha=al;g.drawImage(im,c0x-sz/2,b.yb-b.h-sz-8*K-up*16,sz,sz);g.globalAlpha=1}
    g.restore();
  }
}
document.querySelectorAll('.itemSlot').forEach(el=>el.addEventListener('click',e=>{e.preventDefault();onItemTap(+el.dataset.slot)}));

// ===================================================================================================================
// V36: ITEM BOMBA. Ao usar o item, a bomba fica ARMADA; quando o dono atira, o ataque sai normalmente e, BOMB_DELAY_MS depois que ele termina,
// saem BOMB_COUNT bombas, uma atrás da outra (BOMB_GAP_MS entre elas), pela MESMA trajetória do ataque (mesmo ângulo, potência e vento).
// Cada bomba causa BOMB_DAMAGE de dano (o ATAQUE do personagem NÃO entra; a ALTURA do tiro e a DEFESA do alvo entram) e abre cratera quando cai direto no chão.
// ===================================================================================================================
const SPECIAL_DMG=20;   // V40: dano base do ESPECIAL de Kaelen, Lyra e Dolmen (antes 15). O Karaí usa KARAI_SPEAR_DMG por lança.
const BOMB_COUNT=2,BOMB_DELAY_MS=750,BOMB_GAP_MS=450,BOMB_DAMAGE=8,BOMB_VIS=30,BOMB_AREA=50*CHAR_SCALE;   // BOMB_VIS = tamanho do desenho | BOMB_AREA = raio de dano da explosão
const bombImg=new Image();bombImg.src='imagens/item_bomba.png';
function sndAny(a,b,o){return sndPlay(a,o)||sndPlay(b,o)}
function runBombs(plan,tn,done){
  const run={tn,left:plan.n,done};bombRun=run;
  status.textContent='Bombas a caminho...';showToast('BOMBAS A CAMINHO!',1300);
  for(let k=0;k<plan.n;k++)setTimeout(()=>{
    if(bombRun!==run)return;
    if(gameOver||fellSide||ehp<=0||php<=0){run.left=0;bombCheckEnd();return}
    run.left--;
    const p=plan.path,b={x:p.x,y:p.y,vx:p.vx,vy:p.vy,player:plan.player,dir:plan.dir,y0:p.y,minY:p.y,rot:0,trail:[]};
    bombs.push(b);killPrepBomb(b);sndAny('bomba_lanca','k_tiro',{pan:sfxPan(p.x),rate:rr(.03)});
    if(!bombLoop){bombLoop=1;requestAnimationFrame(bombTick)}
  },BOMB_DELAY_MS+k*BOMB_GAP_MS);
}
function bombCheckEnd(){
  const run=bombRun;if(!run||run.left>0||bombs.length)return;
  bombRun=null;setTimeout(run.done,350);
}
function bombTick(){
  if(!bombs.length){bombLoop=0;bombCheckEnd();return}
  for(const b of bombs.slice()){
    {const dv=killDivG();if(dv>1){b.sa=(b.sa||0)+1;const ph=b.sa%dv;if(ph){const f=ph/dv;b.rx=b.x+b.vx*f;b.ry=b.y+b.vy*f;continue}}b.rx=undefined;b.ry=undefined}   // V56: câmera lenta também para bomba/lança fatal
    const x0=b.x,y0=b.y,x1=x0+b.vx,y1=y0+b.vy;
    const ci=projectileCharacterImpact(b,x0,y0,x1,y1),gi=terrainImpactOnSegment(x0,y0,x1,y1),pi=platformImpactOnSegment(x0,y0,x1,y1);
    let impact=null,type='';
    if(ci&&(!gi||ci.t<=gi.t)){impact=ci;type='character'}else if(gi){impact=gi;type='terrain'}
    if(pi&&(!impact||pi.t<impact.t)){impact=pi;type='platform'}
    if(!impact){
      b.trail.push({x:b.x,y:b.y});if(b.trail.length>9)b.trail.shift();
      b.x=x1;b.y=y1;if(y1<b.minY)b.minY=y1;b.vx+=wind*.004;b.vy+=.115;b.rot+=.22;
      if(b.x<0||b.x>900||b.y>520)bombs.splice(bombs.indexOf(b),1);
    }else{
      b.x=impact.x;b.y=impact.y;bombs.splice(bombs.indexOf(b),1);bombImpact(b,impact,type);
    }
  }
  requestAnimationFrame(bombTick);
}
function bombImpact(b,impact,type){
  const spear=b.kind==='lanca',now=performance.now(),wasP=b.player,tx=wasP?ex:px,ty=ground(tx)-48*CHAR_SCALE,ix=impact.x,iy=impact.y;
  const underB=(type==='terrain'&&!!impact.under),directHit=type==='character',floorAt=(ix>=0&&ix<=900)?ground(ix):9999,hit=directHit||Math.hypot(ix-tx,iy-ty)<(spear?50*CHAR_SCALE:BOMB_AREA);
  if(spear)sndPlay('r_imp',{pan:sfxPan(ix),rate:rr(.04),vol:.8});else sndAny('bomba_impacto','k_imp',{pan:sfxPan(ix),rate:rr(.03)});
  hitFx.push({x:ix,y:(underB?iy:Math.min(iy,floorAt))-4,start:now,heavy:false,k:spear?1:1.25});addHitBurst(ix,(underB?iy:Math.min(iy,floorAt))-4,spear?'Dolmen':'Kaelen');
  shakeDur=spear?150:210;shakeAmp=spear?3:5;shakeUntil=now+shakeDur;
  if(type==='terrain')addCrater(ix,underB?iy:floorAt,1,0);                              // caiu direto no chão: destrói o chão
  else if(type==='platform')damagePlatform(impact.plat,ix,iy,false);
  else if(directHit&&floorAt-iy<=50*CHAR_SCALE)addCrater(ix,floorAt,1,0);      // acertou o alvo rente ao chão: cratera, como o ataque comum
  {try{islandCheck()}catch(e){logErr('ilha',e)}const pf=slippingOffLedge(px,facing||1),ef=slippingOffLedge(ex,enemyFacing||-1);if(pf||ef)startFall(pf&&ef?(wasP?'player':'enemy'):(pf?'player':'enemy'))}
  if(hit){
    const heroA=wasP?hero:enemyHero,targetHero=wasP?enemyHero:hero,ds=CHARACTER_STATS[targetHero]||{attack:5,defense:5},as=CHARACTER_STATS[heroA]||{attack:5,defense:5},defSide=wasP?'enemy':'player',atkSide=wasP?'player':'enemy';
    const defMult=1-(ds.defense-5)*.05,chipD=itemFx[defSide].def>0?ITEM_CFG.def:1,blocked=itemFx[defSide].shield>0,hMult=heightMult(Math.max(0,b.y0-b.minY));
    // bomba: sem o multiplicador de ATAQUE (é item). Lança do Karaí: igual ao ataque dele (ataque + chip), mais altura e defesa.
    const atkMult=spear?(1+(as.attack-5)*.075)*(itemFx[atkSide].atk>0?ITEM_CFG.atk:1):1,base=spear?KARAI_SPEAR_DMG:BOMB_DAMAGE;
    const dmg=blocked?0:Math.max(1,Math.round(base*atkMult*defMult*hMult*chipD));
    if(blocked)addBlockFx(defSide,tx);
    else{
      if(wasP)ehp=Math.max(0,ehp-dmg);else php=Math.max(0,php-dmg);try{progDmg(wasP?'player':'enemy',dmg)}catch(_){}
      hpBarUntil[defSide]=now+3000;addHitReact(defSide,b.dir,spear?'Dolmen':'Kaelen');addHitFx(tx,ground(tx),dmg,false,1,hMult);
      if(spear&&(wasP?ehp:php)>0)setBleed(defSide);if((wasP?ehp:php)<=0)triggerDefeatFx();
    }
  }
  update();
}
function drawBombs(){
  for(const b0 of bombs){
    const b=b0.rx!==undefined?Object.assign({},b0,{x:b0.rx,y:b0.ry}):b0;   // V56: posição suavizada durante a câmera lenta
    const spear=b.kind==='lanca';
    if(spear)try{nfxTrailEmit({hero:'Karai',attack:'special',fan:true,x:b.x,y:b.y,vx:b.vx,vy:b.vy})}catch(_){}   // V62
    for(let i=0;i<b.trail.length;i++){const q=b.trail[i],u=(i+1)/b.trail.length;cx.beginPath();cx.arc(q.x,q.y,(1.2+2.6*u)*CHAR_SCALE*1.5,0,Math.PI*2);cx.fillStyle=spear?'rgba(110,225,255,'+(.08+.34*u).toFixed(2)+')':'rgba(255,'+Math.round(110+100*u)+',50,'+(.1+.4*u).toFixed(2)+')';cx.fill()}
    if(spear){
      const img=PROJ_IMG.kEsp,w=88*CHAR_SCALE;
      if(img.complete&&img.naturalWidth){const h=w*img.naturalHeight/img.naturalWidth,an=Math.atan2(b.vy,b.vx);cx.save();cx.translate(b.x,b.y);if(b.vx<0){cx.rotate(an-Math.PI);cx.scale(-1,1)}else cx.rotate(an);cx.drawImage(img,-w*.92,-h/2,w,h);cx.restore()}
      else{cx.fillStyle='#8ff0ff';cx.beginPath();cx.arc(b.x,b.y,4*CHAR_SCALE,0,Math.PI*2);cx.fill()}
      continue;
    }
    cx.save();cx.translate(b.x,b.y);cx.rotate(b.rot);
    if(bombImg.complete&&bombImg.naturalWidth)cx.drawImage(bombImg,-BOMB_VIS/2,-BOMB_VIS/2,BOMB_VIS,BOMB_VIS);
    else{cx.fillStyle='#1c1c24';cx.beginPath();cx.arc(0,0,BOMB_VIS*.42,0,Math.PI*2);cx.fill();cx.fillStyle='#ffb347';cx.beginPath();cx.arc(BOMB_VIS*.32,-BOMB_VIS*.32,3,0,Math.PI*2);cx.fill()}
    cx.restore();
  }
}

// ===================================================================================================================
// V38: KARAÍ. Constantes e funções do personagem.
//   BOTE (ataque padrão): dano +KARAI_BOTE_MAX (20%) quando o alvo está a KARAI_BOTE_NEAR ou menos; cai linearmente até 0% em KARAI_BOTE_FAR ou mais.
//   GARRAS DA NOITE (especial): 3 lanças em leque (a do meio é o tiro normal; as outras saem mais curta/baixa e mais longa/alta). Cada uma causa KARAI_SPEAR_DMG de dano BASE
//   (o ataque 9 do Karaí, a altura e a defesa do alvo entram na conta). Quem leva uma lança sangra: KARAI_BLEED de dano no FIM do próprio turno, por KARAI_BLEED_TURNS turnos
//   (acertar mais lanças não soma; renova a duração). O sangramento NUNCA mata (deixa a vida em 1, no mínimo).
// ===================================================================================================================
const KARAI_BOTE_NEAR=150,KARAI_BOTE_FAR=450,KARAI_BOTE_MAX=.2,KARAI_SPEAR_DMG=8,KARAI_BLEED=3,KARAI_BLEED_TURNS=2;
const KARAI_FAN=[{k:.94,a:-.06},{k:1.06,a:.06}];   // k = fator da velocidade (alcance) | a = variação do ângulo de saída (rad)
function karaiBote(h,atk,impX,shX){if(h!=='Karai'||atk!=='normal')return 1;const d=Math.abs(impX-shX);return 1+KARAI_BOTE_MAX*Math.max(0,Math.min(1,(KARAI_BOTE_FAR-d)/(KARAI_BOTE_FAR-KARAI_BOTE_NEAR)))}
function spawnKaraiFan(s){
  const v=Math.hypot(s.vx,s.vy),sg=s.vx<0?-1:1,el=Math.atan2(-s.vy,Math.abs(s.vx));
  for(const f of KARAI_FAN){const ang=el+f.a,vv=v*f.k;bombs.push({x:s.x,y:s.y,vx:sg*vv*Math.cos(ang),vy:-vv*Math.sin(ang),player:s.player,dir:s.dir,y0:s.y,minY:s.y,rot:0,trail:[],kind:'lanca'})}
  if(!bombLoop){bombLoop=1;requestAnimationFrame(bombTick)}
}
function setBleed(side){if(!(bleed[side]>0))showToast('\uD83E\uDE78 SANGRANDO! -'+KARAI_BLEED+' por turno ('+KARAI_BLEED_TURNS+' turnos)',2000);bleed[side]=KARAI_BLEED_TURNS}
function bleedTick(side){   // chamado no FIM do turno de quem sangra
  if(!(bleed[side]>0))return;bleed[side]--;
  const hp=side==='player'?php:ehp,d=Math.min(KARAI_BLEED,Math.max(0,hp-1));
  if(d>0){if(side==='player')php-=d;else ehp-=d;const x=visPos[side];hpBarUntil[side]=performance.now()+3000;damageFx.push({x,y:ground(x)-(132*CHAR_SCALE+26),dmg:d,label:'-'+d,kind:'bleed',heavy:false,mult:1,start:performance.now()})}
  update();
}
function karaiStepFx(key,x){   // poeira leve das patas da onça
  const S=CHAR_SCALE,R=Math.random,now=performance.now(),gy=ground(x),sg=((key==='p'?facing:enemyFacing)<0)?-1:1;
  for(let i=0;i<3;i++)kFx.push({k:'d',x:x+sg*(R()*70-25)*S,y:gy-2*S,vx:(R()-.5)*.8,vy:-(.05+R()*.2),size:(1.8+R()*1.8)*S,start:now,life:380+R()*300});
  if(kFx.length>90)kFx.splice(0,kFx.length-90);
}
function drawBleedFx(){
  if(!fxCx||!(bleed.player>0||bleed.enemy>0))return;
  const g=fxCx,T=performance.now()/1000,K=Math.max(1,aimK||1),TAU=Math.PI*2;
  const drop=(x,y,sz)=>{g.beginPath();g.moveTo(x,y-sz*1.7);g.quadraticCurveTo(x+sz*1.25,y+sz*.1,x,y+sz);g.quadraticCurveTo(x-sz*1.25,y+sz*.1,x,y-sz*1.7);g.closePath();g.fill()};
  for(const side of ['player','enemy']){
    if(!(bleed[side]>0)||fellSide===side)continue;
    const b=charBox(side);
    g.save();
    for(let i=0;i<3;i++){const ph=(T*.8+i*.33)%1;g.globalAlpha=Math.sin(ph*Math.PI)*.85;g.fillStyle='#d62839';drop(b.x+(i-1)*b.w*.22,b.yb-b.h*.55+ph*b.h*.5,2.4*K)}
    g.globalAlpha=1;
    const bx=b.x-b.w*.52-6*K,by=b.yb-b.h*.62,r=9.5*K;
    g.beginPath();g.arc(bx,by,r,0,TAU);g.fillStyle='rgba(40,6,12,.9)';g.fill();g.lineWidth=1.6;g.strokeStyle='#ff5a5a';g.stroke();
    g.fillStyle='#ff4d5e';drop(bx,by-1.5*K,4.4*K);
    g.font='900 '+Math.round(9*K)+'px Arial';g.textAlign='center';g.lineJoin='round';g.lineWidth=3;g.strokeStyle='#07101f';g.strokeText(bleed[side],bx+r*.8,by+r+3*K);g.fillStyle='#fff';g.fillText(bleed[side],bx+r*.8,by+r+3*K);
    g.restore();
  }
}

// ===================================================================================================================
// V36: EMOJIS. Botão no canto da arena; 5 opções; vale em QUALQUER turno, de qualquer jogador. O emoji aparece num balão sobre o personagem de quem enviou.
// No online o emoji vai pela rede (fora da fila de ações do jogo) e aparece também no aparelho do oponente.
// Arquivos: imagens/emoji_risada.png, emoji_furioso.png, emoji_surpreso.png, emoji_chorando.png, emoji_joinha.png (se faltar, aparece o emoji de texto) + sons/emoji_pop.wav
// ===================================================================================================================
const EMO_MS=2800,EMO_COOLDOWN=1500;
const EMOS=[{k:'risada',nm:'Risada',u:'\uD83D\uDE02'},{k:'furioso',nm:'Furioso',u:'\uD83D\uDE21'},{k:'surpreso',nm:'Surpreso',u:'\uD83D\uDE2E'},{k:'chorando',nm:'Chorando',u:'\uD83D\uDE2D'},{k:'joinha',nm:'Joinha',u:'\uD83D\uDC4D'}];
for(const e of EMOS){e.img=new Image();e.img.src='imagens/emoji_'+e.k+'.png'}
let emoLastSend=-1e9,emoLastRecv=-1e9;
const emoBtn=document.getElementById('emoBtn'),emoPanel=document.getElementById('emoPanel');
for(const e of EMOS){
  const bt=document.createElement('button');bt.type='button';bt.className='emoItem';bt.title=e.nm;bt.setAttribute('aria-label',e.nm);
  const im=document.createElement('img');im.alt='';im.src='imagens/emoji_'+e.k+'.png';im.onerror=()=>{const t=document.createElement('div');t.className='emoTxt';t.textContent=e.u;im.replaceWith(t)};
  const lb=document.createElement('span');lb.textContent=e.nm;bt.appendChild(im);bt.appendChild(lb);
  bt.addEventListener('click',ev=>{ev.preventDefault();sendEmoji(e.k)});emoPanel.appendChild(bt);
}
emoBtn.querySelector('img').onerror=function(){const t=document.createElement('span');t.textContent='\uD83D\uDE02';t.style.fontSize='20px';this.replaceWith(t)};
function closeEmoPanel(){emoPanel.classList.remove('show')}
emoBtn.addEventListener('click',ev=>{ev.preventDefault();if(gameOver)return;emoPanel.classList.toggle('show')});
document.addEventListener('pointerdown',ev=>{if(emoPanel.classList.contains('show')&&!emoPanel.contains(ev.target)&&!emoBtn.contains(ev.target))closeEmoPanel()},true);
function sendEmoji(key){
  if(gameOver||!document.body.classList.contains('playing'))return;
  const now=performance.now();
  if(now-emoLastSend<EMO_COOLDOWN){showToast('Calma! Espere um instante para mandar outro emoji',1100);return}
  emoLastSend=now;closeEmoPanel();
  showEmoji(uiSide(),key);
  if(online)netSendRaw({t:'emo',k:key});
}
function showEmoji(side,key){
  const e=EMOS.find(x=>x.k===key);if(!e)return;
  emoFx=emoFx.filter(f=>f.side!==side);emoFx.push({side,e,start:performance.now()});
  sndPlay('emoji_pop',{pan:sfxPan(visPos[side]),rate:rr(.04)});
}
function drawEmoFx(){
  if(!fxCx||!emoFx.length)return;
  const g=fxCx,now=performance.now(),K=Math.max(1,aimK||1),PI=Math.PI;
  emoFx=emoFx.filter(f=>now-f.start<EMO_MS);
  for(const f of emoFx){
    const t=now-f.start,u=t/EMO_MS,x0=t/260,c1=1.70158,c3=c1+1,pop=t<260?(1+c3*Math.pow(x0-1,3)+c1*Math.pow(x0-1,2)):1,al=u>.8?1-(u-.8)/.2:1;
    const b=charBox(f.side),sz=62*K*Math.max(.05,pop),bx=Math.max(sz*.6,Math.min(900-sz*.6,b.x)),by=Math.max(CAM.y+sz*.6+6,b.yb-b.h-36*K-6*K*Math.sin(Math.min(1,u*1.4)*PI)),rot=t<700?Math.sin(t/70)*.12*(1-t/700):0;
    g.save();g.globalAlpha=al;g.translate(bx,by);g.rotate(rot);
    const r=sz*.56;   // balão branco com ponta apontando para o personagem
    g.beginPath();g.arc(0,0,r,0,PI*2);g.moveTo(-r*.28,r*.86);g.lineTo(0,r*1.38);g.lineTo(r*.28,r*.86);g.closePath();
    g.fillStyle='rgba(255,255,255,.94)';g.fill();g.lineWidth=2.4*Math.min(K,1.4);g.strokeStyle='rgba(7,16,31,.9)';g.lineJoin='round';g.stroke();
    if(f.e.img.complete&&f.e.img.naturalWidth)g.drawImage(f.e.img,-sz*.5,-sz*.5,sz,sz);
    else{g.font=Math.round(sz*.72)+'px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(f.e.u,0,2)}
    g.restore();
  }
}

// ===================================================================================================================
// V25: PRÉ-BATALHA — mostra os personagens, sorteia os 2 itens de cada jogador (roleta) e faz a contagem de 3 s.
// Tempos (ms) — mude aqui se quiser mais rápido/lento.
// ===================================================================================================================
const PB_TIMING={intro:1100,decelFirst:900,decelGap:500,decelLen:900,afterLast:1200,countSecs:3};
const prebattle=document.getElementById('prebattle'),pbSub=document.getElementById('pbSub'),pbCount=document.getElementById('pbCount'),pbNum=document.getElementById('pbNum'),pbCountLbl=document.getElementById('pbCountLbl');
let pbToken=0,pbTimers=[],pbGiro=null,pbLastTick=0;
function pbAt(ms,fn,tk){pbTimers.push(setTimeout(()=>{if(tk===pbToken)fn()},ms))}
function pbClear(){pbToken++;for(const t of pbTimers){clearTimeout(t);clearInterval(t)}pbTimers=[];keepItemsOnce=false;if(pbGiro){try{pbGiro.stop(.04)}catch(_){}pbGiro=null}pbCount.classList.remove('show');prebattle.classList.remove('go');prebattle.classList.remove('counting')}
function pbTick(){const n=performance.now();if(n-pbLastTick<55)return;pbLastTick=n;sndPlay('pb_tick',{rate:.94+Math.random()*.14})}
function pbFillSide(side,heroName,role){
  const L=side==='L';
  const img=document.getElementById('pbImg'+side);img.src=stageOf(heroName);
  // os desenhos originais olham: Kaelen -> direita, Lyra -> esquerda. O jogador 1 fica à esquerda (olhando para a direita) e o oponente à direita (olhando para a esquerda)
  img.style.transform='';img.style.setProperty('--pbFlip',(stageArt(heroName)===(L?1:-1))?'1':'-1');
  document.getElementById('pbName'+side).textContent=heroDisp(heroName).toUpperCase();
  document.getElementById('pbRole'+side).textContent=role;
  const tag=document.getElementById('pbTag'+side);const roleTxt=(HERO_ROLE[heroName]||'Ataque'),isAtk=roleTxt!=='Defesa';tag.textContent=roleTxt.toUpperCase();tag.className='pbTag '+(isAtk?'atk':'def');   // V58: segue o selo do card (Lyra e Véspera 7/6 já mostravam ATAQUE)
}
function pbBuildItemSlots(){   // V37: UM quadro de sorteio no centro (os mesmos itens valem para os dois jogadores)
  const box=document.getElementById('pbSlotsC');box.innerHTML='';
  for(let i=0;i<ITEM_CFG.slots;i++){const d=document.createElement('div');d.className='pbSlot';d.innerHTML='<div class="pbBox spin"><img alt=""></div><div class="pbName"><span class="pbN"></span><small class="pbS"></small></div>';box.appendChild(d)}
}
function pbSlotEls(side,i){const d=document.getElementById('pbSlots'+side).children[i];return{box:d.querySelector('.pbBox'),img:d.querySelector('img'),name:d.querySelector('.pbName'),n:d.querySelector('.pbN'),s:d.querySelector('.pbS')}}
function startPreBattle(){
  pbClear();const tk=pbToken,T=PB_TIMING;
  drawItems();keepItemsOnce=true;   // sorteia agora; a partida usa exatamente estes itens
    mapFinalId=pickMap();mapReadyP=applyMap(mapFinalId);   // V35: sorteia o CAMPO e já começa a carregar
  pbFillSide('L',hero,online?(mySide==='player'?'VOCÊ':'OPONENTE'):'VOCÊ');pbFillSide('R',enemyHero,online?(mySide==='enemy'?'VOCÊ':'OPONENTE'):'IA');pbBuildItemSlots();
  prebattle.classList.remove('hidden');prebattle.classList.remove('go');pbCount.classList.remove('show');pbSub.textContent='\u00a0';
  void prebattle.offsetWidth;prebattle.classList.add('go');
  // roleta: 4 casas (2 do jogador 1 + 2 do oponente); cada uma desacelera e trava em um horário
  const cells=[];for(let i=0;i<ITEM_CFG.slots;i++)cells.push({el:pbSlotEls('C',i),final:items.player[i].key,cur:Math.floor(Math.random()*ITEM_KEYS.length),state:'wait',timer:0,slot:i,side:'L'});   // V37: 2 casas só (o sorteio vale para os dois)
  const setIcon=(c,idx)=>{c.cur=idx;c.el.img.src=ITEM_DEFS[ITEM_KEYS[idx]].img};
  for(const c of cells)setIcon(c,c.cur);
    pbBuildMapBox();
  const t0=T.intro;   // quando a roleta começa
  pbAt(t0-500,()=>{pbSub.textContent='SORTEANDO OS ITENS · OS MESMOS PARA OS DOIS...'},tk);
  pbAt(t0,()=>{
    pbGiro=sndPlay('pb_giro',{loop:true});
    for(const c of cells){c.state='spin';c.timer=setInterval(()=>{if(tk!==pbToken||c.state!=='spin')return;setIcon(c,(c.cur+1+Math.floor(Math.random()*(ITEM_KEYS.length-1)))%ITEM_KEYS.length)},82);pbTimers.push(c.timer)}
  },tk);
  cells.forEach((c,k)=>{
    pbAt(t0+T.decelFirst+c.slot*T.decelGap,()=>{
      c.state='decel';clearInterval(c.timer);
      const steps=7,seq=[];let acc=0;for(let j=0;j<steps;j++){acc+=90+Math.pow(j/(steps-1),1.7)*300;seq.push(acc)}   // intervalos crescentes
      const scale=T.decelLen/acc;
      seq.forEach((at,j)=>{const last=j===steps-1;pbAt(at*scale,()=>{
        if(last){
          setIcon(c,ITEM_KEYS.indexOf(c.final));const d=ITEM_DEFS[c.final];
          c.el.box.classList.remove('spin');c.el.box.style.setProperty('--ic','rgb('+d.col+')');c.el.box.style.setProperty('--icg','rgba('+d.col+',.7)');c.el.box.classList.add('lock');
          c.el.n.textContent=d.name;c.el.s.textContent=d.sub;c.el.name.classList.add('show');c.state='done';
          if(c.side==='L')sndPlay('pb_trava',{rate:.98+Math.random()*.05});
          /* V35: a roleta cala quando o CAMPO (a última casa) trava */
        }else{
          let nk;do{nk=Math.floor(Math.random()*ITEM_KEYS.length)}while(nk===c.cur||(j===steps-2&&ITEM_KEYS[nk]===c.final));
          setIcon(c,nk);pbTick();
        }
      },tk)});
    },tk);
  });
    // V35: roleta do CAMPO DE BATALHA (a 5ª casa): gira entre os mapas, desacelera e trava no sorteado (o resultado já foi decidido pelo gerador combinado)
    {
      const ids=Object.keys(MAPS).filter(id=>!MAPS[id].hidden),n=ids.length,fin=ids.indexOf(mapFinalId),box=document.getElementById('pbMapBox'),nameEl=document.getElementById('pbMapName'),ths=[...box.children];
      let cur=Math.floor(Math.random()*n),state='wait',tmr=0;const show=i=>{cur=i;ths.forEach((t,j)=>t.classList.toggle('on',j===i))};show(cur);
      pbAt(t0,()=>{if(n>1){state='spin';tmr=setInterval(()=>{if(tk!==pbToken||state!=='spin')return;show((cur+1)%n)},110);pbTimers.push(tmr)}},tk);
      pbAt(t0+T.decelFirst+ITEM_CFG.slots*T.decelGap,()=>{
        state='decel';clearInterval(tmr);const steps=7,seq=[];let acc=0;for(let j=0;j<steps;j++){acc+=90+Math.pow(j/(steps-1),1.7)*300;seq.push(acc)}const sc=T.decelLen/acc;
        seq.forEach((at,j)=>pbAt(at*sc,()=>{
          if(j===steps-1){show(fin);box.classList.remove('spin');box.classList.add('lock');nameEl.textContent=MAPS[mapFinalId].name;nameEl.classList.add('show');state='done';sndPlay('pb_trava',{rate:.9});if(pbGiro){pbGiro.stop(.05);pbGiro=null}}
          else{show((fin+(steps-1-j))%n);pbTick()}
        },tk));
      },tk);
    }
    const tLast=t0+T.decelFirst+ITEM_CFG.slots*T.decelGap+T.decelLen;   // quando a última casa (o CAMPO) trava
  pbAt(tLast+150,()=>{pbSub.textContent='ITENS SORTEADOS · VALEM PARA OS DOIS!';sndPlay('pb_revela',{})},tk);
  // contagem regressiva de 3 s (3 · 2 · 1) e "JÁ!"
  const tCount=tLast+T.afterLast;
  pbAt(tCount-350,()=>{pbSub.textContent='PREPARAR...'},tk);
  for(let n=T.countSecs;n>=1;n--){
    pbAt(tCount+(T.countSecs-n)*1000,()=>{prebattle.classList.add('counting');pbCount.classList.add('show');pbCountLbl.style.display='';pbNum.className='pbNum';pbNum.textContent=n;pbNum.style.animation='none';void pbNum.offsetWidth;pbNum.style.animation='';sndPlay('cd_bip',{rate:1+(T.countSecs-n)*.06})},tk);
  }
  const tGo=tCount+T.countSecs*1000;
  pbAt(tGo,()=>{pbCountLbl.style.display='none';pbNum.className='pbNum ja';pbNum.textContent='J\u00c1!';pbNum.style.animation='none';void pbNum.offsetWidth;pbNum.style.animation='';sndPlay('cd_ja',{})},tk);
  pbAt(tGo+750,()=>{pbCount.classList.remove('show');prebattle.classList.add('hidden');prebattle.classList.remove('go');prebattle.classList.remove('counting');enterBattle()},tk);
}
document.getElementById('pbBack').addEventListener('click',e=>{e.preventDefault();backSelect()});
// ===== V24: MENU DE SOM (botão 🔊 nas telas de escolha e na batalha) =====
const sndPanel=document.createElement('div');sndPanel.id='sndPanel';sndPanel.className='sndPanel';
sndPanel.innerHTML='<div class="sndBox" role="dialog" aria-label="Menu de som"><h3>MENU DE SOM</h3>'
 +'<div class="sndRow" id="rowMus"><label><input type="checkbox" id="sndMusOn"> Música</label><input type="range" id="sndMusVol" min="0" max="100" step="1" aria-label="Volume da música"><output id="sndMusPct">100%</output></div>'
 +'<div class="sndRow" id="rowFx"><label><input type="checkbox" id="sndFxOn"> Efeitos</label><input type="range" id="sndFxVol" min="0" max="100" step="1" aria-label="Volume dos efeitos"><output id="sndFxPct">100%</output></div>'
 +'<div class="sndBtns"><button type="button" class="sndBtn2" id="sndMuteAll">SILENCIAR TUDO</button><button type="button" class="sndBtn2 primary" id="sndClose">FECHAR</button></div></div>';
document.body.appendChild(sndPanel);
const $snd=id=>document.getElementById(id);
function sndPanelSync(){
  if(!$snd('sndMusOn'))return;
  $snd('sndMusOn').checked=!!SNDCFG.music;$snd('sndFxOn').checked=!!SNDCFG.fx;
  $snd('sndMusVol').value=Math.round(SNDCFG.musicVol*100);$snd('sndFxVol').value=Math.round(SNDCFG.fxVol*100);
  $snd('sndMusPct').textContent=Math.round(SNDCFG.musicVol*100)+'%';$snd('sndFxPct').textContent=Math.round(SNDCFG.fxVol*100)+'%';
  $snd('rowMus').classList.toggle('dim',!SNDCFG.music);$snd('rowFx').classList.toggle('dim',!SNDCFG.fx);
  $snd('sndMuteAll').textContent=(SNDCFG.music||SNDCFG.fx)?'SILENCIAR TUDO':'LIGAR TUDO';
}
let sndPauseIv=0,sndPauseLast=0;
function openSndPanel(){   // enquanto o menu está aberto o relógio do turno fica parado
  sndPanelSync();sndPanel.classList.add('show');sndUnlock();
  sndPauseLast=performance.now();clearInterval(sndPauseIv);
  sndPauseIv=setInterval(()=>{const n=performance.now();if(turnTimerHandle)turnDeadline+=n-sndPauseLast;sndPauseLast=n},30);
}
function closeSndPanel(){
  if(!sndPanel.classList.contains('show'))return;sndPanel.classList.remove('show');clearInterval(sndPauseIv);sndPauseIv=0;
  const n=performance.now();if(turnTimerHandle)turnDeadline+=n-sndPauseLast;
}
$snd('sndMusOn').addEventListener('change',e=>{SNDCFG.music=e.target.checked;if(SNDCFG.music&&SNDCFG.musicVol<.02)SNDCFG.musicVol=.6;sndApply()});
$snd('sndFxOn').addEventListener('change',e=>{SNDCFG.fx=e.target.checked;if(SNDCFG.fx&&SNDCFG.fxVol<.02)SNDCFG.fxVol=.8;sndApply();if(SNDCFG.fx)sndPlay('k_tiro',{})});
$snd('sndMusVol').addEventListener('input',e=>{SNDCFG.musicVol=+e.target.value/100;if(SNDCFG.musicVol>0)SNDCFG.music=true;sndApply()});
$snd('sndFxVol').addEventListener('input',e=>{SNDCFG.fxVol=+e.target.value/100;if(SNDCFG.fxVol>0)SNDCFG.fx=true;sndApply()});
$snd('sndFxVol').addEventListener('change',()=>{if(SNDCFG.fx)sndPlay('k_tiro',{})});   // amostra ao soltar o controle
$snd('sndMuteAll').addEventListener('click',()=>{const on=SNDCFG.music||SNDCFG.fx;SNDCFG.music=!on;SNDCFG.fx=!on;if(!on){if(SNDCFG.musicVol<.02)SNDCFG.musicVol=.6;if(SNDCFG.fxVol<.02)SNDCFG.fxVol=.8}sndApply()});
$snd('sndClose').addEventListener('click',closeSndPanel);
sndPanel.addEventListener('pointerdown',e=>{if(e.target===sndPanel)closeSndPanel()});
window.addEventListener('keydown',e=>{if(e.key==='Escape')closeSndPanel()});
sndPanelSync();
// ===== V23: MÚSICA =====
const MUS_DIR='sons/',MUS_FILES={intro:'intro.mp3',combate:'combate_ilha_voadora.mp3'};
const MUS_VOL={intro:.55,combate:.38};
const MUS={el:{},lastTry:0};
for(const k of Object.keys(MUS_FILES)){const a=new Audio();a.loop=true;a.preload='auto';a.volume=0;a.addEventListener('error',()=>{try{console.warn('música não encontrada:',MUS_DIR+MUS_FILES[k])}catch(_){}},{once:true});a.src=MUS_DIR+MUS_FILES[k];MUS.el[k]=a}
function musWanted(){return(!SNDCFG.music||document.hidden)?'':(game.classList.contains('hidden')?'intro':'combate')}
function musTick(){
  const want=musWanted(),now=performance.now();
  for(const k of Object.keys(MUS.el)){
    const a=MUS.el[k],target=k===want?MUS_VOL[k]*Math.max(0,Math.min(1,+SNDCFG.musicVol)):0;
    if(k===want&&a.paused&&now-MUS.lastTry>400){MUS.lastTry=now;try{const p=a.play();if(p&&p.catch)p.catch(()=>{})}catch(_){}}
    const v=a.volume,step=.03;
    if(v<target)a.volume=Math.min(target,v+step);else if(v>target)a.volume=Math.max(target,v-step*1.6);
    if(target===0&&a.volume<=.001&&!a.paused){a.pause();try{a.currentTime=0}catch(_){}}
  }
}
function musSync(){musTick()}
setInterval(musTick,50);
for(const ev of ['pointerdown','pointerup','touchend','click','keydown'])window.addEventListener(ev,musSync,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){for(const k of Object.keys(MUS.el)){try{MUS.el[k].pause()}catch(_){}}}else musSync()});
const menuSnd=document.createElement('button');menuSnd.id='menuSnd';menuSnd.type='button';menuSnd.className='sndBtn menuSnd';menuSnd.title='Menu de som';document.body.appendChild(menuSnd);
menuSnd.addEventListener('click',e=>{e.preventDefault();openSndPanel()});sndRefreshBtn();

// ===== V18: botão único de andar/virar =====
// TOQUE na seta: se o personagem olha para o lado oposto, só VIRA (grátis, não gasta passo); se já olha para aquele lado, dá 1 passo.
// SEGURAR a seta: depois de HOLD_MS ele anda sozinho, passo após passo, até soltar, bater numa parede ou acabarem os passos do turno.
const HOLD_MS=280;
function canAct(){return !(gameOver||shot||turnIntro||turnFired)&&(online?turn===mySide:turn==='player')}
function currentSide(){return turn==='player'?'player':'enemy'}
function dirPress(d){
  if(!canAct())return;
  const side=currentSide();
  holdState.dir=d;holdState.t0=performance.now();holdState.side=side;holdState.toasted=false;
  if(aimDir[side]!==d)turnAim(d);else move(d);
}
function dirRelease(){holdState.dir=0}
// roda uma vez por quadro, ANTES de desenhar os sprites (assim o próximo passo já começa no instante certo)
function holdTick(){
  const d=holdState.dir;if(!d)return;
  if(!canAct()||currentSide()!==holdState.side){holdState.dir=0;return}
  const now=performance.now();
  if(now-holdState.t0<HOLD_MS)return;
  const side=holdState.side;
  if(now<walkEnd[side])return;   // passo em andamento
  if(stepsThisTurn>=MAX_STEPS){if(!holdState.toasted){holdState.toasted=true;showToast('Máximo de '+MAX_STEPS+' passos por turno')}return}
  if(aimDir[side]!==d)return;
  const end=walkEnd[side],n=stepsThisTurn;
  move(d,true,(now-end<=250)?end:now);   // mesmo se um quadro demorar, o passo começa no horário certo (o personagem alcança a posição correta)
  if(stepsThisTurn===n)holdState.dir=0;   // parede/limite: para de repetir
}
function bindMoveBtn(el){
  el.addEventListener('pointerdown',e=>{e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch(_){}dirPress(+el.dataset.dir)});
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,dirRelease);
  el.addEventListener('contextmenu',e=>e.preventDefault());
}
for(const id of ['mMoveL','mMoveR','moveL','moveR']){const el=document.getElementById(id);if(el)bindMoveBtn(el)}
window.addEventListener('blur',dirRelease);document.addEventListener('visibilitychange',()=>{if(document.hidden)dirRelease()});
// indicador de passos restantes (bolinhas acesas = passos que ainda dá para dar neste turno)
let lastPips=-1;
function renderSteps(){
  if(lastPips===stepsThisTurn)return;lastPips=stepsThisTurn;
  const left=Math.max(0,MAX_STEPS-stepsThisTurn);
  for(const id of ['mPips','dPips']){const el=document.getElementById(id);if(!el)continue;if(el.children.length!==MAX_STEPS)el.innerHTML='<i></i>'.repeat(MAX_STEPS);[...el.children].forEach((c,k)=>c.classList.toggle('on',k<left))}
  const l=document.getElementById('stepsLabel');if(l)l.textContent=stepsThisTurn+'/'+MAX_STEPS;
}
// ===================================================================================================================
// V33: MULTIPLAYER ONLINE 1 contra 1 (Supabase Realtime: Broadcast + Presence). Cada jogador no seu aparelho.
// COMO FUNCIONA: os dois aparelhos rodam o MESMO jogo. Só trafegam as AÇÕES (virar, andar, usar item, atirar com ângulo/potência/inclinação, tempo esgotado).
// O resultado de cada tiro é calculado nos dois aparelhos com a mesma física. Os sorteios que mudam o jogo (vento e itens) usam uma semente combinada.
// Cada ação carrega o número do turno (tn) e um contador (s): o aparelho que recebe só a aplica quando está no mesmo turno e sem tiro em andamento.
// Depois de cada tiro, o atirador manda um "resumo" (vida e posições) e o outro aparelho compara: se divergir, aparece um aviso de dessincronização.
// ===================================================================================================================
const NET_CFG={
  url:'https://ebwrbnkpujhadeapfxar.supabase.co',
  key:'sb_publishable_NyxjlcS2cteIykrL8Bz4Sg_fHKRKRxT',   // chave PÚBLICA (pode ficar no HTML). NUNCA ponha aqui a chave secreta nem a senha do banco.
  lib:'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
  ver:'V86'                                               // os dois aparelhos precisam estar na mesma versão
};
const NET={id:Math.random().toString(36).slice(2,10),sb:null,ch:null,code:'',host:false,role:'',state:'idle',seq:0,exp:1,q:[],gapSince:0,
  myHero:'',peerHero:'',started:false,battleOn:false,applying:false,hadPeer:false,resBuf:{},joinTs:0,guestTimer:0,hostTimer:0,auto:false,desync:0,log:[]};
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function uiSide(){return online?mySide:'player'}   // lado cujos controles/itens/especial aparecem na tela
const $o=id=>document.getElementById(id);
function netLog(m){try{NET.log.push(m);if(NET.log.length>60)NET.log.shift();console.log('[online]',m)}catch(_){}}

// ---------- telas: lobby ----------
function olStatus(t,err){const e=$o('olStatus');if(!e)return;const auto=!$o('olAuto').classList.contains('hidden');e.textContent=t||'';e.classList.toggle('err',!!err);e.style.display=auto?'none':'';const m=$o('olAutoMsg');if(m){m.textContent=auto?(t||''):'';m.classList.toggle('err',!!err)}}   // V34: na busca, a mensagem aparece logo abaixo do indicador
function olShowMenu(msg,err){$o('olAuto').classList.add('hidden');$o('olMenu').classList.remove('hidden');$o('olRoom').classList.add('hidden');$o('olCreate').disabled=false;$o('olJoin').disabled=false;$o('olBack').textContent='\u2190 VOLTAR';olStatus(msg,err)}
function olShowRoom(msg){$o('olAuto').classList.add('hidden');$o('olMenu').classList.add('hidden');$o('olRoom').classList.remove('hidden');$o('olBack').textContent='\u2190 VOLTAR';$o('olCodeBig').textContent=NET.code;olStatus(msg)}
function olOnlyLobby(){modeScreen.classList.add('hidden');selection.classList.add('hidden');prebattle.classList.add('hidden');$o('selLeave').style.display='none';$o('onlineLobby').classList.remove('hidden')}
function openOnlineLobby(){online=true;NET.battleOn=false;gameRng=Math.random;olOnlyLobby();qStart()}   // V34: 'JOGAR ONLINE' procura uma partida sozinho
function genRoomCode(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',b=new Uint8Array(6);try{crypto.getRandomValues(b)}catch(_){for(let i=0;i<6;i++)b[i]=Math.floor(Math.random()*256)}let c='';for(let i=0;i<6;i++)c+=A[b[i]%A.length];return c}

// ---------- conexão ----------
function netLoadLib(){return new Promise((ok,no)=>{
  if(window.supabase&&window.supabase.createClient)return ok();
  const sc=document.createElement('script');sc.src=NET_CFG.lib;sc.onload=()=>(window.supabase&&window.supabase.createClient)?ok():no(new Error('lib'));sc.onerror=()=>no(new Error('cdn'));document.head.appendChild(sc)})}
function netTeardown(sendBye){
  const ch=NET.ch,sb=NET.sb;NET.ch=null;NET.sb=null;clearTimeout(NET.guestTimer);clearTimeout(NET.hostTimer);
  if(ch){
    if(sendBye){try{ch.send({type:'broadcast',event:'m',payload:{id:NET.id,t:'bye'}})}catch(_){}}
    setTimeout(()=>{try{ch.unsubscribe()}catch(_){}try{if(sb)sb.removeChannel(ch)}catch(_){}},sendBye?300:0);
  }
  NET.state='closed';NET.battleOn=false;NET.started=false;NET.hadPeer=false;NET.q=[];NET.resBuf={};NET.myHero='';NET.peerHero='';NET.gapSince=0;
}
function netLeave(){qStop();NET.auto=false;netTeardown(true);online=false;mySide='player';gameRng=Math.random;$o('onlineLobby').classList.add('hidden');$o('selLeave').style.display='none'}
function netBackToLobby(){pbClear();hideEndScreen();document.body.classList.remove('playing');game.classList.add('hidden');olOnlyLobby()}
function netFail(msg){const auto=NET.auto;netLog('falha: '+msg);netTeardown(false);NET.state='failed';netBackToLobby();if(auto)qStart(msg+' Procurando outro oponente...');else olShowMenu(msg,true)}   // V34: na busca autom\u00e1tica, uma falha volta a procurar
function netConnect(code,host,auto){
  netTeardown(false);NET.id=Math.random().toString(36).slice(2,10);   // identificador NOVO a cada conexão (evita que o "saiu" atrasado da sessão antiga apague a nova)
  Object.assign(NET,{code,host,auto:!!auto,role:host?'host':'guest',state:'connecting',seq:0,exp:1,q:[],started:false,hadPeer:false,myHero:'',peerHero:'',resBuf:{},joinTs:Date.now(),desync:0});
  online=true;mySide=host?'player':'enemy';
  olStatus('Conectando ao servidor...');$o('olCreate').disabled=true;$o('olJoin').disabled=true;
  return netLoadLib().then(()=>{
    const sb=window.supabase.createClient(NET_CFG.url,NET_CFG.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const cfg={broadcast:{ack:true,self:false},presence:{key:NET.id}};
    const ch=sb.channel('fb-'+code,{config:cfg,broadcast:cfg.broadcast,presence:cfg.presence});
    NET.sb=sb;NET.ch=ch;
    ch.on('broadcast',{event:'m'},m=>netRecv(m&&m.payload));
    ch.on('presence',{event:'sync'},netPresence);
    ch.subscribe((st,err)=>{
      if(NET.ch!==ch)return;
      if(st==='SUBSCRIBED'){
        if(NET.battleOn||NET.started){try{ch.track({role:NET.role,ver:NET_CFG.ver,t:NET.joinTs,id:NET.id})}catch(_){}return}   // V83: reconexão no meio da partida
        NET.state='subscribed';
        try{const p=ch.track({role:NET.role,ver:NET_CFG.ver,t:NET.joinTs,id:NET.id});if(p&&p.catch)p.catch(()=>{})}catch(_){}
        if(NET.host){if(NET.auto)olShowAuto('Oponente encontrado! Conectando...');else olShowRoom('Aguardando o oponente entrar...')}
        else olStatus(NET.auto?'Entrando na partida...':'Procurando a sala '+NET.code+'...');
        clearTimeout(NET.guestTimer);clearTimeout(NET.hostTimer);
        if(!NET.host)NET.guestTimer=setTimeout(()=>{if(NET.state==='subscribed'&&!NET.hadPeer)netFail(NET.auto?'A sala do oponente não respondeu.':'Sala não encontrada. Confira o código.')},NET.auto?10000:7000);
        else if(NET.auto)NET.hostTimer=setTimeout(()=>{if(NET.state==='subscribed'&&!NET.hadPeer)netFail('O oponente não respondeu.')},12000);   // o convidado não chegou: volta a procurar
      }else if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'){netFail('Não foi possível conectar ao servidor online ('+st+').')}
      else if(st==='CLOSED'&&NET.state!=='closed'&&NET.battleOn&&!gameOver){showToast('Conexão instável... tentando reconectar',3000)}
    });
  }).catch(()=>netFail('Não foi possível carregar o serviço online. Verifique a internet.'));
}
function netPresence(){
  if(!NET.ch||NET.state==='closed'||NET.state==='failed')return;
  const st=NET.ch.presenceState(),list=[];
  for(const k of Object.keys(st))for(const m of st[k])list.push({role:m.role,ver:m.ver,t:m.t||0,id:m.id||k});
  list.sort((a,b)=>((a.role==='host'?0:1)-(b.role==='host'?0:1))||(a.t-b.t)||(a.id<b.id?-1:1));
  const me=list.findIndex(x=>x.id===NET.id);if(me<0)return;
  if(me>=2){netFail('Sala cheia: já há dois jogadores nesse código.');return}
  const peer=list.find((x,i)=>x.id!==NET.id&&i<2);
  if(peer&&!NET.hadPeer){
    if(peer.role===NET.role){netFail(NET.auto?'Conflito ao parear.':(NET.host?'Esse código já está em uso. Crie outra sala.':'Esse código não é de uma sala criada por alguém. Confira o código.'));return}
    if(peer.ver!==NET_CFG.ver){
      if(NET.host){olStatus('Alguém com outra versão do jogo ('+peer.ver+') tentou entrar. Sua sala continua aberta.',true);return}   // o anfitrião NÃO fecha a sala
      netFail('Versões diferentes (você: '+NET_CFG.ver+', anfitrião: '+peer.ver+'). Atualize a página (Ctrl+F5).');return}
    NET.hadPeer=true;clearTimeout(NET.guestTimer);clearTimeout(NET.hostTimer);netPeerJoined();
  }else if(!peer&&NET.hadPeer){NET.hadPeer=false;netPeerLeft()}
}
function netPeerJoined(){if(NET.battleOn){dcResume();return}netLog('oponente conectado');olStatus('Oponente conectado!');setTimeout(openOnlineSelection,350)}
function netPeerLeft(){
  if(NET.state==='closed'||NET.state==='failed')return;
  netLog('oponente saiu');
  if(NET.battleOn){if(!gameOver)dcStart('peer');else rmPeerGone();return}   // V83: espera 10 s antes do W.O.
  NET.started=false;NET.myHero='';NET.peerHero='';pbClear();
  if(NET.auto){netTeardown(false);NET.state='closed';netBackToLobby();qStart('O oponente saiu. Procurando outro...');return}   // V34: busca autom\u00e1tica volta para a fila
  if(NET.host){olOnlyLobby();olShowRoom('O oponente saiu. Aguardando outro jogador...')}
  else netFail('O anfitrião saiu da sala.');
}

// ---------- escolha de personagem e início ----------
function openOnlineSelection(){
  if(!online||NET.state==='closed'||NET.state==='failed'||NET.started)return;
  $o('onlineLobby').classList.add('hidden');modeScreen.classList.add('hidden');selection.classList.remove('hidden');
  selectionPhase='online';selectTitle.textContent='ESCOLHA SEU PERSONAGEM';selectSub.textContent=NET.myHero?'Aguardando o oponente escolher...':'Seu oponente também está escolhendo.';
  $o('selLeave').style.display='';
}
function onlinePickHero(h){
  if(NET.myHero||!NET.hadPeer)return;
  NET.myHero=h;netSendRaw({t:'hero',h,fr:PROG.frame||''});
  selectTitle.textContent='AGUARDANDO O OPONENTE...';selectSub.textContent='Você escolheu '+h+'. Esperando o outro jogador escolher.';
  netMaybeStart();
}
function netMaybeStart(){
  if(!NET.host||NET.started||!NET.myHero||!NET.peerHero)return;
  const seed=(Math.floor(Math.random()*2147483646)+1);NET.started=true;
  netSendRaw({t:'go',seed,hh:NET.myHero,gh:NET.peerHero});netStart(seed,NET.myHero,NET.peerHero);
}
function netStart(seed,hh,gh){
  netLog('partida: '+hh+' x '+gh+' semente '+seed);
  online=true;mySide=NET.host?'player':'enemy';hero=hh;enemyHero=gh;gameRng=mulberry32(seed);wind=.8;
  NET.battleOn=false;NET.q=[];NET.exp=1;NET.seq=0;NET.sent=[];NET.resBuf={};NET.gapSince=0;NET.desync=0;
  selectTitle.textContent='CARREGANDO BATALHA...';selectSub.textContent='Preparando cenário e personagens.';
  preloadAssets().then(()=>{
    if(assetFailures.length){selectTitle.textContent='ERRO AO CARREGAR IMAGENS';selectSub.textContent='Arquivos ausentes: '+assetFailures.join(', ');return}
    if(NET.state==='closed'||NET.state==='failed')return;
    selection.classList.add('hidden');$o('selLeave').style.display='none';startPreBattle();
  });
}

// ---------- mensagens ----------
function netSendRaw(o){
  if(!NET.ch||NET.state==='closed'||NET.state==='failed')return;
  const p=Object.assign({id:NET.id},o);let n=0;
  const go=()=>{let pr;try{pr=NET.ch&&NET.ch.send({type:'broadcast',event:'m',payload:p})}catch(e){pr=Promise.reject(e)}
    Promise.resolve(pr).then(r=>{if(r!=='ok'&&n<4){n++;setTimeout(go,300*n)}}).catch(()=>{if(n<4){n++;setTimeout(go,300*n)}})};
  go();
}
function netAct(o){   // ação de jogo (numerada, com o turno)
  if(!online||NET.applying||!NET.ch)return;
  o.s=++NET.seq;o.tn=turnNo;o.sd=mySide;NET.sent.push(Object.assign({id:NET.id},o));netSendRaw(o);
}
function netRecv(p){
  if(!p||p.id===NET.id)return;
  NET.lastHb=performance.now();if(p.t==='hb')return;if(p.t==='rm'){rmRecv();return}   // V83
  if(p.t==='hero'){NET.peerHero=p.h;NET.peerFrame=p.fr||'';netMaybeStart();return}
  if(p.t==='go'){if(!NET.host&&(!NET.started||endShown)){NET.started=true;if(endShown)rmGo(p.seed,p.hh,p.gh);else netStart(p.seed,p.hh,p.gh)}return}
  if(p.t==='bye'){if(NET.hadPeer){NET.hadPeer=false;netPeerLeft()}return}
  if(p.t==='emo'){const nw=performance.now();if(online&&!game.classList.contains('hidden')&&!gameOver&&nw-emoLastRecv>400){emoLastRecv=nw;showEmoji(mySide==='player'?'enemy':'player',p.k)}return}   // V36: emoji do oponente (fora da fila de ações: vale em qualquer turno)
  if(p.s===undefined)return;
  if(p.s<NET.exp||NET.q.some(x=>x.s===p.s))return;   // repetida
  NET.q.push(p);NET.q.sort((a,b)=>a.s-b.s);
}
function netReadyFor(m){
  if(gameOver||m.t==='res')return true;
  return m.tn===turnNo&&turn===m.sd&&!turnIntro&&!shot&&!turnFired;
}
function netPump(){   // roda a cada quadro: aplica as ações do oponente na ordem, quando o jogo local está pronto
  if(!online||!NET.battleOn||!NET.q.length)return;
  try{
    let guard=0;
    while(NET.q.length&&guard++<8){
      const m=NET.q[0],now=performance.now();
      if(m.s>NET.exp){if(!NET.gapSince)NET.gapSince=now;if(now-NET.gapSince>5000){netLog('mensagem perdida: esperava '+NET.exp+', veio '+m.s);NET.exp=m.s;NET.gapSince=0;showToast('Conexão instável: uma ação do oponente se perdeu',3500)}else return}
      NET.gapSince=0;
      if(!netReadyFor(m))return;
      NET.q.shift();NET.exp=m.s+1;netApply(m);
    }
  }catch(e){netLog('erro no pump: '+(e&&e.message))}
}
function netApply(m){
  if(gameOver)return;
  NET.applying=true;
  try{
    switch(m.t){
      case 'turn':turnAim(m.d);break;
      case 'move':move(m.d,!!m.c);break;
      case 'item':useItem(m.sd,m.i);break;
      case 'timeout':timeoutTurn(m.sd);break;
      case 'surr':doSurrender(m.sd,true);break;
      case 'fire':{
        aimDir[m.sd]=m.d;if(m.sd==='player')facing=m.d;else enemyFacing=m.d;
        const k=m.sd==='enemy'?'e':'p';slopeS[k].a=m.tl;                       // inclinação exata do atirador (a suavização local é diferente em cada aparelho)
        syncAngleLimit(m.sd);                                                // V45: o teto do ângulo depende da inclinação (tiro por cima das costas)
        angle.value=m.a;angleLabel.textContent=m.a+'\u00b0';attackMode=m.m;
        launch(!(online&&turn==='enemy'),m.p);break}
      case 'res':if((shot&&shot.tn===m.tn)||(bombRun&&bombRun.tn===m.tn))NET.resBuf[m.tn]=m;else netCompare(m);break;
    }
  }catch(e){netLog('erro ao aplicar '+m.t+': '+(e&&e.message))}
  NET.applying=false;
}
function netShotDone(shooter,tn){   // chamado no fim de cada tiro
  if(!online)return;
  if(shooter===mySide)netAct({t:'res',php:php,ehp:ehp,px:px,ex:ex,cr:craters.length,mp:curMapId,pl:platforms.map(p=>p.dead?0:p.solid).join(',')});
  else{const b=NET.resBuf[tn];if(b){delete NET.resBuf[tn];netCompare(b)}}
}
function netCompare(m){
  const bad=[];
  if(m.php!==php)bad.push('vida J1 '+m.php+' x '+php);if(m.ehp!==ehp)bad.push('vida J2 '+m.ehp+' x '+ehp);
  if(Math.abs(m.px-px)>1e-6)bad.push('posição J1');if(Math.abs(m.ex-ex)>1e-6)bad.push('posição J2');if(m.cr!==craters.length)bad.push('crateras '+m.cr+' x '+craters.length);if(m.mp!==curMapId)bad.push('mapa '+m.mp+' x '+curMapId);if(m.pl!==platforms.map(p=>p.dead?0:p.solid).join(','))bad.push('plataformas/pilar');
  if(bad.length){NET.desync++;netLog('DESSINCRONIZOU no turno '+m.tn+': '+bad.join(' | '));showToast('\u26A0 Dessincronização detectada: '+bad[0],6000)}
}
window.addEventListener('pagehide',()=>{if(Q.ch)try{Q.ch.untrack()}catch(_){}if(online&&NET.ch)try{NET.ch.send({type:'broadcast',event:'m',payload:{id:NET.id,t:'bye'}})}catch(_){}});

// ===================================================================================================================
// V34: BUSCA AUTOMÁTICA DE PARTIDA. "JOGAR ONLINE" entra numa fila (canal Supabase 'fq-<versão>'; só pareia a MESMA versão do jogo).
// Quem está na fila há mais tempo (menor t; empate pelo id) é o ANFITRIÃO: manda um convite ("offer") ao segundo da fila; o convidado aceita ("accept");
// o anfitrião confirma ("go", com o código da sala). Só depois dessa conversa de 3 etapas os dois saem da fila e entram na sala, seguindo o fluxo normal
// (escolha de personagem, pré-batalha, jogo). Se alguém cancelar/sumir no meio, o aperto de mão expira e os dois voltam a procurar.
// Heartbeat a cada 4 s: quem some da fila sem avisar (aba fechada, celular em segundo plano) deixa de ser candidato depois de ~11 s.
// ===================================================================================================================
const Q={sb:null,ch:null,id:'',t:0,st:'off',seen:{},partner:'',offerTo:'',code:'',timer:0,tick:0,hb:0,note:'',noteUntil:0};   // st: off | connecting | seeking | offered | accepted
const Q_HB_MS=4000,Q_LIVE_MS=11000,Q_OFFER_MS=2000,Q_ACCEPT_MS=4500;
function qBefore(t1,i1,t2,i2){return t1<t2||(t1===t2&&i1<i2)}
function qQuiet(fn){try{const p=fn();if(p&&p.catch)p.catch(()=>{})}catch(_){}}
function olShowAuto(msg,err){
  $o('olAuto').classList.remove('hidden');$o('olMenu').classList.add('hidden');$o('olRoom').classList.add('hidden');
  $o('olSpin').style.display=err?'none':'';$o('olQN').style.display=err?'none':'';$o('olRetry').style.display=err?'':'none';
  $o('olBack').textContent=err?'\u2190 VOLTAR':'\u2190 CANCELAR BUSCA';olStatus(msg,err);
}
function qStop(keepMs){
  clearTimeout(Q.timer);clearInterval(Q.tick);clearInterval(Q.hb);Q.tick=0;Q.hb=0;
  const ch=Q.ch,sb=Q.sb;Q.ch=null;Q.sb=null;Q.st='off';Q.seen={};Q.partner='';Q.offerTo='';
  if(ch){qQuiet(()=>ch.untrack());setTimeout(()=>{qQuiet(()=>ch.unsubscribe());qQuiet(()=>sb&&sb.removeChannel(ch))},keepMs||60)}
}
function qFail(msg){qStop();olShowAuto(msg,true)}
function qStart(msg){
  qStop();NET.auto=false;
  Q.id=Math.random().toString(36).slice(2,10);Q.t=Date.now();Q.st='connecting';Q.seen={};
  online=true;mySide='player';gameRng=Math.random;
  Q.note=msg||'';Q.noteUntil=performance.now()+6000;   // aviso (ex.: "O oponente saiu") fica visível por 6 s
  olShowAuto(msg||'Conectando ao servidor...');
  const me=Q.id;
  netLoadLib().then(()=>{
    if(Q.st!=='connecting'||Q.id!==me)return;
    const sb=window.supabase.createClient(NET_CFG.url,NET_CFG.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const ch=sb.channel('fq-'+NET_CFG.ver,{config:{broadcast:{ack:true,self:false},presence:{key:Q.id}}});
    Q.sb=sb;Q.ch=ch;
    ch.on('broadcast',{event:'q'},m=>qRecv(m&&m.payload));
    ch.on('presence',{event:'sync'},qEval);
    ch.subscribe(st=>{
      if(Q.ch!==ch)return;
      if(st==='SUBSCRIBED'){
        Q.st='seeking';qQuiet(()=>ch.track({id:Q.id,t:Q.t,ver:NET_CFG.ver}));
        olStatus(Q.note&&performance.now()<Q.noteUntil?Q.note:'Procurando oponente...');
        Q.tick=setInterval(qEval,1000);Q.hb=setInterval(()=>qSend({t:'hb'}),Q_HB_MS);qEval();
      }else if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'){qFail('N\u00e3o foi poss\u00edvel conectar ao servidor online ('+st+').')}
    });
  }).catch(()=>{if(Q.id===me&&Q.st==='connecting')qFail('N\u00e3o foi poss\u00edvel carregar o servi\u00e7o online. Verifique a internet.')});
}
function qSend(o){
  const ch=Q.ch;if(!ch)return;const p=Object.assign({id:Q.id},o),retry=o.t!=='hb';let n=0;
  const go=()=>{let pr;try{pr=ch.send({type:'broadcast',event:'q',payload:p})}catch(e){pr=Promise.reject(e)}
    Promise.resolve(pr).then(r=>{if(r!=='ok'&&retry&&n<3&&Q.ch===ch){n++;setTimeout(go,250*n)}}).catch(()=>{if(retry&&n<3&&Q.ch===ch){n++;setTimeout(go,250*n)}})};
  go();
}
function qList(){   // quem está na fila e "vivo", do mais antigo para o mais novo (a ordem é igual em todos os aparelhos)
  const st=Q.ch.presenceState(),now=performance.now(),L=[];
  for(const k of Object.keys(st)){
    const m=st[k]&&st[k][0];if(!m)continue;const id=m.id||k;
    if(id===Q.id){L.push({id,t:Q.t});continue}
    if(Q.seen[id]===undefined)Q.seen[id]=now;
    if(now-Q.seen[id]<Q_LIVE_MS)L.push({id,t:m.t||0});
  }
  L.sort((a,b)=>(a.t-b.t)||(a.id<b.id?-1:a.id>b.id?1:0));return L;
}
function qEval(){
  if(!Q.ch||Q.st==='off'||Q.st==='connecting')return;
  if(Q.note&&performance.now()>=Q.noteUntil){Q.note='';if(Q.st==='seeking'||Q.st==='offered')olStatus('Procurando oponente...')}
  const L=qList(),others=L.length-1,el=$o('olQN');
  if(el)el.textContent=others>0?('Outros jogadores na fila: '+others+' \u00b7 pareando...'):'Ningu\u00e9m na fila ainda. Quando outro jogador clicar em JOGAR ONLINE, voc\u00eas ser\u00e3o pareados.';
  if(Q.st==='seeking'&&L.length>=2&&L[0].id===Q.id)qOffer(L[1]);
}
function qOffer(p){
  netLog('fila: convite para '+p.id);Q.st='offered';Q.offerTo=p.id;Q.code=genRoomCode();qSend({t:'offer',to:p.id,code:Q.code,ot:Q.t});
  const oc=Q.code,ot=Q.t;for(const ms of [650,1300])setTimeout(()=>{if(Q.st==='offered'&&Q.offerTo===p.id&&Q.code===oc)qSend({t:'offer',to:p.id,code:oc,ot})},ms);   // reenvia o mesmo convite (um pode se perder)
  clearTimeout(Q.timer);Q.timer=setTimeout(()=>{if(Q.st==='offered'){netLog('fila: convite sem resposta, tentando de novo');Q.st='seeking';Q.offerTo='';qEval()}},Q_OFFER_MS);
}
function qRecv(p){
  if(!p||p.id===Q.id||!Q.ch)return;
  Q.seen[p.id]=performance.now();
  if(p.t==='hb'||p.to!==Q.id)return;
  if(p.t==='offer'){
    if(Q.st==='accepted'&&p.id===Q.partner){Q.code=p.code;qSend({t:'accept',to:p.id});clearTimeout(Q.timer);Q.timer=setTimeout(qAcceptExpire,Q_ACCEPT_MS);return}   // convite repetido (o anterior se perdeu): responde de novo e fica com o código mais novo
    if(Q.st==='seeking'||(Q.st==='offered'&&qBefore(p.ot,p.id,Q.t,Q.id))){   // se eu estava convidando mas o convite que chegou é de alguém mais antigo na fila, eu cedo
      clearTimeout(Q.timer);Q.st='accepted';Q.partner=p.id;Q.code=p.code;Q.offerTo='';
      netLog('fila: aceitei o convite de '+p.id);qSend({t:'accept',to:p.id});Q.timer=setTimeout(qAcceptExpire,Q_ACCEPT_MS);
    }
  }else if(p.t==='accept'){
    if(Q.st==='offered'&&p.id===Q.offerTo){
      clearTimeout(Q.timer);const code=Q.code,to=p.id,ch=Q.ch,myId=Q.id;
      qSend({t:'go',to,code});
      for(const ms of [350,800])setTimeout(()=>qQuiet(()=>ch.send({type:'broadcast',event:'q',payload:{id:myId,t:'go',to,code}})),ms);   // "go" três vezes (algum pode se perder)
      qMatched(true,code,2200);
    }
  }else if(p.t==='go'){
    if(Q.st==='accepted'&&p.id===Q.partner&&p.code){clearTimeout(Q.timer);qMatched(false,p.code,60)}   // vale o código que vem no "go" (o anfitrião é quem decide)
  }
}
function qAcceptExpire(){if(Q.st==='accepted'){netLog('fila: confirmação não chegou, voltando a procurar');Q.st='seeking';Q.partner='';qEval()}}
function qMatched(host,code,keepMs){
  netLog((host?'anfitri\u00e3o':'convidado')+' pareado, sala '+code);
  qStop(keepMs);olShowAuto('Oponente encontrado! Conectando...');netConnect(code,host,true);
}

// ---------- botões do lobby ----------
$o('olCreate').addEventListener('click',()=>{qStop();olStatus('');netConnect(genRoomCode(),true)});
$o('olJoin').addEventListener('click',()=>{
  const c=($o('olCode').value||'').trim().toUpperCase();
  if(!/^[A-Z0-9]{4,8}$/.test(c)){olStatus('Digite o código da sala (6 letras/números).',true);return}
  qStop();olStatus('');netConnect(c,false);
});
$o('olCode').addEventListener('keydown',e=>{if(e.key==='Enter')$o('olJoin').click()});
$o('olCode').addEventListener('input',e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'')});
$o('olCopy').addEventListener('click',()=>{
  const link=location.origin+location.pathname+'?sala='+NET.code;
  const ok=()=>olStatus('Link copiado! Mande para o seu amigo.');
  try{navigator.clipboard.writeText(link).then(ok,()=>window.prompt('Copie o link:',link))}catch(_){window.prompt('Copie o link:',link)}
});
$o('olBack').addEventListener('click',()=>{qStop();NET.auto=false;netTeardown(false);online=false;mySide='player';gameRng=Math.random;$o('onlineLobby').classList.add('hidden');modeScreen.classList.remove('hidden')});
$o('selLeave').addEventListener('click',e=>{e.preventDefault();backSelect()});
$o('olToFriend').addEventListener('click',()=>{qStop();olShowMenu('')});          // V34: jogar com amigo (c\u00f3digo)
$o('olToAuto').addEventListener('click',()=>{qStart()});                           // volta para a busca autom\u00e1tica
$o('olRetry').addEventListener('click',()=>{qStart()});
// entrar direto pelo link (?sala=CODIGO)
try{const q=new URLSearchParams(location.search).get('sala');if(q&&/^[A-Za-z0-9]{4,8}$/.test(q)){setTimeout(()=>{chooseMode('online');qStop();olShowMenu('');$o('olCode').value=q.toUpperCase();$o('olJoin').click()},60)}}catch(_){}

// ===================================================================================================================
// V43: RESUMO DO ESPECIAL nos cards da seleção. Os números vêm das mesmas constantes do jogo (se você mudar o dano, o card acompanha).
// ===================================================================================================================
const SPECIAL_INFO={   // V75: textos simples e curtos (sem números técnicos). ds = texto completo | ds2 = texto curto (celular deitado)
  Kaelen:{ic:'kaelen',nm:'Míssil Pesado',dmg:()=>SPECIAL_DMG+' dano',ds:()=>'Um poderoso míssil com uma grande explosão em área',ds2:()=>'Míssil com grande explosão em área'},
  Lyra:{ic:'lyra',nm:'Meteoro de Gelo',dmg:()=>SPECIAL_DMG+' dano',ds:()=>'Um meteoro de gelo que cai do céu e congela o alvo',ds2:()=>'Meteoro que congela o alvo'},
  Dolmen:{ic:'dolmen',nm:'Terremoto',dmg:()=>SPECIAL_DMG+' dano',ds:()=>'Um terremoto que racha o chão e abre buracos no terreno',ds2:()=>'Terremoto que abre buracos no chão'},
  Vespera:{ic:'vespera',nm:'Veneno Corrosivo',dmg:()=>SPECIAL_DMG+' dano',ds:()=>'Uma nuvem de veneno que fere quem ficar dentro dela',ds2:()=>'Nuvem de veneno que fere quem ficar nela'},
  Karai:{ic:'karai',nm:'Garras da Noite',dmg:()=>'3\u00d7'+KARAI_SPEAR_DMG+' dano',ds:()=>'Três lanças em leque que deixam o alvo sangrando',ds2:()=>'3 lanças que causam sangramento'}
};
function renderSpecials(){document.querySelectorAll('.spBox').forEach(el=>{const d=SPECIAL_INFO[el.dataset.hero];if(!d)return;
  el.innerHTML='<img class="spIc" src="imagens/ic_especial_'+d.ic+'.png" alt=""><div class="spTx"><b>'+d.nm+'</b><small><span class="L">'+d.ds()+'</span><span class="S">'+d.ds2()+'</span></small></div><i>'+d.dmg()+'</i>'})}
renderSpecials();

// ===================================================================================================================
// V44: HUD PARA 4. O topo tem 2 "times" (esquerda e direita). Cada time pode mostrar 1 ou 2 cartões (hudLayout).
// Cartões extras: ids hudP2* e hudE2*. Para preencher: hudCardSet('hudP2',{name,hp,hpMax,spec,specMax,av,active,dead}).
// Para ver como fica com 4 no seu aparelho, abra o jogo com  ?hud4=1  no endereço (os cartões extras mostram dados de exemplo).
// ===================================================================================================================
function hudMakeExtra(team,pre,enemy){
  const c=document.createElement('div');c.className='hudCard hudCard2'+(enemy?' enemy':'');c.id=pre+'Card';
  c.innerHTML='<div class="hudAv"><img id="'+pre+'Av" alt=""></div><div class="hudInfo"><div class="hudLine"><b id="'+pre+'Name">J</b><span id="'+pre+'hp">100</span></div><div class="hudBar"><div id="'+pre+'Fill" class="hudFill" style="width:100%"></div></div></div>';
  team.appendChild(c);return c;
}
const hudTeamP=document.getElementById('hudTeamP'),hudTeamE=document.getElementById('hudTeamE');
hudMakeExtra(hudTeamP,'hudP2',false);hudMakeExtra(hudTeamE,'hudE2',true);
function hudCardSet(pre,d){
  const g=id=>document.getElementById(pre+id);if(!g('Name'))return;
  const hpMax=d.hpMax||100;
  if(d.name!==undefined)g('Name').textContent=d.name;
  if(d.hp!==undefined){g('hp').textContent=Math.max(0,Math.round(d.hp));g('Fill').style.width=Math.max(0,Math.min(100,d.hp/hpMax*100))+'%'}
  /* V66: sem barra de especial no HUD */
  if(d.av!==undefined)g('Av').src=d.av;
  const card=document.getElementById(pre+'Card')||g('Name').closest('.hudCard');
  if(card){if(d.active!==undefined)card.classList.toggle('active',!!d.active);if(d.dead!==undefined)card.classList.toggle('dead',!!d.dead)}
}
function hudLayout(nLeft,nRight){hudTeamP.classList.toggle('duo',nLeft>1);hudTeamE.classList.toggle('duo',nRight>1)}   // 1 = como hoje | 2 = dois cartões lado a lado
function hudPreview(n){   // só para ver o layout: n = 1 ou 2 cartões por lado
  hudLayout(n,n);
  if(n>1){hudCardSet('hudP2',{name:'J1 · Aventureiro',hp:72,spec:2,av:'imagens/av_vespera.png'});hudCardSet('hudE2',{name:'IA · Aventureiro',hp:100,spec:1,av:'imagens/av_vespera.png'});
    document.getElementById('hudCardP1').classList.add('active')}
}
if(/[?&]hud4(=|&|$)/.test(location.search)){const _e0=enterBattleNow;enterBattleNow=function(){_e0();hudPreview(2)}}

// ===================================================================================================================
// V64: TELA DE ABERTURA em camadas: fundo (imagens/abertura_fundo.jpg), os 5 heróis (imagens/<herói>_card.png), emblema (imagens/abertura_emblema.png) e logotipo em curvas (SVG); partículas, dicas, barra de carregamento e "TOQUE PARA COMEÇAR".
// O toque libera o áudio do navegador (a música do menu começa aqui).
// ===================================================================================================================
const ABERTURA_TELA_CHEIA=false,ABERTURA_MIN_MS=1500,ABERTURA_INTRO_MS=3900;   // INTRO_MS = duração da entrada (o "toque para começar" aparece depois dela; tocar antes, com tudo carregado, já começa)   // ABERTURA_TELA_CHEIA=true: no celular, o toque também pede tela cheia e horizontal
const SPLASH_PRELOAD=['imagens/aventureiro_card.png','imagens/vespera_card.png','imagens/av_vespera.png','imagens/vespera_mount_anim.png','imagens/pilot_aventureiro_anim.png','imagens/vespera_mount_walk.png','imagens/cenario_kaelen_alto.jpg','imagens/abertura_emblema.png','imagens/abertura_fundo.jpg'];
(function(){
  const sp=document.getElementById('splash');if(!sp)return;
  const q=new URLSearchParams(location.search);
  if(q.get('sala')||q.has('pular')){sp.style.display='none';return}      // link de sala e ?pular: sem abertura
  const $=id=>document.getElementById(id);
  const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches,touch=matchMedia('(pointer:coarse)').matches;
  $('abVer').textContent=NET_CFG.ver;$('abCredVer').textContent=NET_CFG.ver;
  const fill=$('abBarFill'),tx=$('abLoadTx'),tap=$('abTap'),tipEl=$('abTip'),cred=$('abCred'),bg=$('abBg'),lg=$('abLogo');
  tap.textContent=touch?'TOQUE PARA COMEÇAR':'CLIQUE PARA COMEÇAR';
  // ----- créditos -----
  $('abCredBtn').addEventListener('click',e=>{e.stopPropagation();cred.classList.add('show')});
  cred.addEventListener('click',e=>{e.stopPropagation();if(e.target===cred||e.target.closest('button'))cred.classList.remove('show')});
  // ----- carregamento real (mesma lista de arquivos de antes) -----
  let ready=false,done=false,skipped=false,raf=0,introT0=0,introEnd=Infinity;
  const t0=performance.now(),total=ASSETS.length+SPLASH_PRELOAD.length;let n=0;
  const tick=()=>{n++;const p=Math.min(1,n/total);fill.style.width=(p*100).toFixed(0)+'%';tx.textContent='CARREGANDO... '+(p*100).toFixed(0)+'%'};
  assetsPromise=Promise.all(ASSETS.map(a=>loadImageAsset(...a).then(r=>{tick();return r}))).then(()=>{assetsReady=assetFailures.length===0;return assetsReady});
  const extra=SPLASH_PRELOAD.map(u=>new Promise(res=>{const im=new Image();im.onload=im.onerror=()=>{tick();res()};im.src=u}));
  const schedTap=()=>{if(!ready||!introT0)return;setTimeout(()=>{if(!done)sp.classList.add('tap')},Math.max(0,introEnd-performance.now())+30)};
  const finish=()=>{if(ready)return;ready=true;fill.style.width='100%';sp.classList.add('ready');schedTap()};
  Promise.all([assetsPromise,...extra]).then(()=>setTimeout(finish,Math.max(0,ABERTURA_MIN_MS-(performance.now()-t0))));
  setTimeout(finish,15000);   // rede lenta: libera o toque mesmo assim (o jogo avisa se faltar alguma imagem)
  // ----- dicas (todas conferidas com as regras do jogo) -----
  const TIPS=['Alça azul = ângulo, alça laranja = potência. Afastar do herói aumenta; aproximar diminui.',
    'Tiros que sobem mais alto causam mais dano: até o dobro.',
    'A cada turno o especial ganha 1 carga. Com 3 cargas você solta o especial.',
    'A névoa da Véspera cobra o dano ao fim do seu turno: saia da área antes de passar a vez.',
    'O Karaí causa mais dano de perto: até 20% a mais no bote.',
    'O escudo bloqueia um golpe inteiro. Guarde-o para o especial do oponente.',
    'O meteoro da Lyra congela o alvo: ele não anda no turno seguinte.',
    'Cuidado com os buracos: cair no vazio encerra a partida na hora.',
    'O Dolmen é o mais lento, mas é quase impossível de derrubar.'];
  let ti=Math.floor(Math.random()*TIPS.length);
  const showTip=()=>{tipEl.classList.remove('on');setTimeout(()=>{tipEl.innerHTML='<b>DICA</b>'+TIPS[ti%TIPS.length];ti++;tipEl.classList.add('on')},reduce?0:380)};
  showTip();const tipT=setInterval(()=>{if(done||ready)return;showTip()},3800);
  // ----- partículas (poeira dos heróis, faíscas do emblema e brilhos flutuantes) -----
  const cv=$('abFx'),g=cv.getContext('2d');let W=0,H=0;const P=[];
  const size=()=>{const r=sp.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);W=r.width;H=r.height;cv.width=W*d;cv.height=H*d;g.setTransform(d,0,0,d,0,0)};
  size();window.addEventListener('resize',size);
  // sprites de brilho pré-desenhados (desenhar uma imagem pronta custa bem menos que criar um gradiente por partícula)
  const spr={};const sprite=(c)=>{if(spr[c])return spr[c];const s=document.createElement('canvas');s.width=s.height=64;const x=s.getContext('2d'),gr=x.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba('+c+',1)');gr.addColorStop(.35,'rgba('+c+',.55)');gr.addColorStop(1,'rgba('+c+',0)');x.fillStyle=gr;x.fillRect(0,0,64,64);return spr[c]=s};
  ['255,196,90','120,226,255','230,212,176','255,214,120','140,236,255'].forEach(sprite);
  const mote=init=>({k:'m',x:Math.random()*W,y:init?Math.random()*H:H+10,r:Math.random()*2.2+.6,vy:Math.random()*.5+.15,vx:(Math.random()-.5)*.25,ph:Math.random()*6.28,c:Math.random()<.75?'255,196,90':'120,226,255'});
  for(let i=0;i<(reduce?12:38);i++)P.push(mote(true));
  const dust=h=>{if(reduce||skipped||h.dataset.dust==='0')return;const r=h.getBoundingClientRect(),fx=r.left+r.width/2,fy=r.bottom-r.height*.035,s=h.dataset.side==='r'?-1:1;
    for(let i=0;i<12;i++)P.push({k:'d',x:fx+(Math.random()-.5)*r.width*.5,y:fy+(Math.random()-.5)*6,vx:(Math.random()-.3)*2.4*s,vy:-Math.random()*.9,r:5+Math.random()*10,l:0,max:44+Math.random()*34})};
  const burst=()=>{if(reduce||skipped)return;const e=$('abEmb').getBoundingClientRect(),cx=e.left+e.width/2,cy=e.top+e.height*.5;
    for(let i=0;i<40;i++){const a=Math.random()*6.283,v=1.6+Math.random()*5.6;P.push({k:'s',x:cx,y:cy,vx:Math.cos(a)*v,vy:Math.sin(a)*v-.4,r:1+Math.random()*2.2,l:0,max:26+Math.random()*34,c:Math.random()<.65?'255,214,120':'140,236,255'})}};
  // ----- parallax: mouse no desktop; no celular, um balanço lento e automático -----
  let mx=0,my=0,tx_=0,ty_=0;
  sp.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;tx_=(e.clientX/W-.5)*2;ty_=(e.clientY/H-.5)*2},{passive:true});
  const hp=[...sp.querySelectorAll('.abHp')],depth=hp.map(el=>+el.parentNode.dataset.dep||.5);
  let lastT=performance.now(),ema=16.7,tapT=0,lite=false;
  const frame=()=>{
    if(done)return;
    const now=performance.now(),t=now/1000,dt=now-lastT;lastT=now;
    if(!lite&&sp.classList.contains('tap')&&dt<600){if(!tapT)tapT=now;ema=ema*.85+dt*.15;if(now-tapT>2500&&ema>36){lite=true;sp.classList.add('lite');P.splice(0,P.length-8)}}   // parada há 2,5 s e abaixo de ~28 quadros/s: liga o modo econômico
    if(!reduce&&!lite){
      if(!touch){mx+=(tx_-mx)*.06;my+=(ty_-my)*.06}else{mx=Math.sin(t*.35)*.55;my=Math.cos(t*.27)*.25}
      const k=Math.min(W,H*1.8)/900;
      bg.style.transform='translate3d('+(-mx*14*k).toFixed(2)+'px,'+(-my*8*k).toFixed(2)+'px,0)';
      for(let i=0;i<hp.length;i++){const d=depth[i];hp[i].style.transform='translate3d('+(-mx*34*d*k).toFixed(2)+'px,'+(-my*14*d*k).toFixed(2)+'px,0)'}
      lg.style.transform='translate3d('+(mx*6*k).toFixed(2)+'px,'+(my*4*k).toFixed(2)+'px,0)';
    }
    g.clearRect(0,0,W,H);
    for(let i=P.length-1;i>=0;i--){const p=P[i];
      if(p.k==='m'){g.globalCompositeOperation='lighter';p.y-=p.vy;p.x+=p.vx+Math.sin(t*1.3+p.ph)*.18;if(p.y<-12)Object.assign(p,mote(false));
        const a=(.28+.5*Math.abs(Math.sin(t*1.7+p.ph)))*Math.min(1,(H-p.y)/(H*.25))*Math.min(1,Math.max(0,p.y/(H*.2))),R=p.r*4.2;g.globalAlpha=Math.min(1,a);g.drawImage(spr[p.c],p.x-R,p.y-R,R*2,R*2)}
      else if(p.k==='d'){p.l++;if(p.l>p.max){P.splice(i,1);continue}const u=p.l/p.max;p.x+=p.vx*(1-u);p.y+=p.vy*(1-u)-.12;g.globalCompositeOperation='source-over';
        const rr=p.r*(1+u*1.7);g.globalAlpha=.42*(1-u);g.drawImage(spr['230,212,176'],p.x-rr,p.y-rr,rr*2,rr*2)}
      else{p.l++;if(p.l>p.max){P.splice(i,1);continue}const u=p.l/p.max;p.x+=p.vx;p.y+=p.vy;p.vx*=.965;p.vy=p.vy*.965+.06;g.globalCompositeOperation='lighter';
        const rr=p.r*4*(1-u*.6);g.globalAlpha=1-u;g.drawImage(spr[p.c],p.x-rr,p.y-rr,rr*2,rr*2)}
    }
    g.globalAlpha=1;g.globalCompositeOperation='source-over';raf=requestAnimationFrame(frame)};
  frame();
  // ----- linha do tempo da entrada -----
  const loadP=u=>new Promise(res=>{const i=new Image();i.onload=i.onerror=()=>res();i.src=u});
  const introGo=Promise.race([Promise.all([loadP('imagens/abertura_fundo.jpg'),loadP('imagens/abertura_emblema.png')]),new Promise(r=>setTimeout(r,3000))]).then(()=>{
    introT0=performance.now();introEnd=introT0+(reduce?900:ABERTURA_INTRO_MS);sp.classList.add('play');schedTap();
    if(!reduce)setTimeout(burst,1700)});
  sp.querySelectorAll('.abH').forEach(h=>{
    const im=h.querySelector('img'),dl=+h.dataset.dl||0,dec=(im.decode?im.decode():Promise.resolve()).catch(()=>{});
    Promise.all([introGo,dec]).then(()=>{
      const wait=reduce?0:Math.max(0,introT0+dl-performance.now());
      setTimeout(()=>{h.classList.add('in','idle');setTimeout(()=>dust(h),850)},wait)})});
  const skipIntro=()=>{if(skipped)return;skipped=true;sp.classList.add('play');introEnd=Math.min(introEnd,performance.now()+500);schedTap();sp.querySelectorAll('.abH').forEach(h=>h.classList.add('in','idle'));
    requestAnimationFrame(()=>{try{sp.getAnimations({subtree:true}).forEach(a=>{const t=a.effect&&a.effect.getComputedTiming();if(t&&t.iterations!==Infinity)a.finish()})}catch(_){}})};
  // ----- começar -----
  function go(e){
    if(!ready||done)return;
    if(e&&e.target&&e.target.closest&&e.target.closest('.abNoGo'))return;
    done=true;
    try{sndUnlock();musSync()}catch(_){}
    if(ABERTURA_TELA_CHEIA&&touch){try{const el=document.documentElement;(el.requestFullscreen||el.webkitRequestFullscreen||(()=>{})).call(el)}catch(_){}try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})}catch(_){}}
    bg.style.transform='';lg.style.transform='';hp.forEach(el=>el.style.transform='');
    sp.classList.add('out');cancelAnimationFrame(raf);clearInterval(tipT);
    setTimeout(()=>{sp.style.display='none';window.removeEventListener('resize',size)},780);   // o 'clique' do mesmo toque não pode cair num botão do menu que está embaixo: a abertura segura o toque até sumir
  }
  sp.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('.abNoGo'))return;if(!ready&&!done)skipIntro();go(e)});
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&cred.classList.contains('show')){cred.classList.remove('show');return}if(!done&&ready&&e.key!=='Tab')go(e)});
})();


// ===================================================================================================================
// V46 · BLOCO 2 — ILHAS QUE DESABAM (Céus de Adium)
// Antes: sobravam pedaços soltos (pontas de cristal) e o personagem ficava "em pé" no ar. Agora, quando uma ilha perde mais de 58% do
// seu volume (ISL_COLLAPSE), ela inteira desaba (fragmentos, poeira, tremor) e quem estava em cima cai e perde a partida.
// Pedaços soltos pequenos (< ISL_CHIP pixels) que se desprendem também somem. Vale só para mapas com "islands:true".
// ===================================================================================================================
function islandInit(){   // chamado logo depois de montar a máscara ORIGINAL do piso (antes de aplicar as crateras)
  ISL=null;const m=MAPS[curMapId];if(!m||!m.islands||!GM)return;
  const N=GM_W*GM_H,lab=new Int16Array(N),stack=new Int32Array(N),base=[0],box=[null];let n=0;
  for(let s0=0;s0<N;s0++){
    if(!GM[s0]||lab[s0])continue;n++;let sp=0,cnt=0,x0=GM_W,x1=0,y0=GM_H,y1=0;stack[sp++]=s0;lab[s0]=n;
    while(sp){
      const i=stack[--sp];cnt++;const x=i%GM_W,y=(i/GM_W)|0;
      if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      if(x>0&&GM[i-1]&&!lab[i-1]){lab[i-1]=n;stack[sp++]=i-1}
      if(x<GM_W-1&&GM[i+1]&&!lab[i+1]){lab[i+1]=n;stack[sp++]=i+1}
      if(y>0&&GM[i-GM_W]&&!lab[i-GM_W]){lab[i-GM_W]=n;stack[sp++]=i-GM_W}
      if(y<GM_H-1&&GM[i+GM_W]&&!lab[i+GM_W]){lab[i+GM_W]=n;stack[sp++]=i+GM_W}
    }
    base.push(cnt);box.push([x0,y0,x1,y1]);
  }
  ISL={lab,n,base,box,gone:new Array(n+1).fill(false)};
}
function islandApplyClear(c,tc){   // c.col={k}: ilha inteira | c.chip=[índices]: pedaço solto
  if(!GM)return;
  if(c.col){
    const k=c.col.k,b=ISL&&ISL.box[k];if(!b)return;const lab=ISL.lab;
    for(let y=b[1];y<=b[3];y++)for(let x=b[0];x<=b[2];x++){const i=y*GM_W+x;if(lab[i]===k)GM[i]=0}
    if(tc)tc.clearRect(b[0]-1,b[1]-1,b[2]-b[0]+3,b[3]-b[1]+3);
    for(let x=Math.max(0,b[0]-1);x<=Math.min(GM_W-1,b[2]+1);x++)colTop[x]=scanCol(x);colTop[GM_W]=colTop[GM_W-1];
    ISL.gone[k]=true;
  }else if(c.chip){
    const ch=c.chip;let minx=GM_W,maxx=0;
    for(let j=0;j<ch.length;j++){const i=ch[j];GM[i]=0;const x=i%GM_W,y=(i/GM_W)|0;if(tc)tc.clearRect(x-1,y-1,3,3);if(x<minx)minx=x;if(x>maxx)maxx=x}
    for(let x=Math.max(0,minx-1);x<=Math.min(GM_W-1,maxx+1);x++)colTop[x]=scanCol(x);colTop[GM_W]=colTop[GM_W-1];
  }
}
function islandCollapseFx(k){   // fragmentos + poeira + tremor (só visual)
  try{
    const b=ISL.box[k],lab=ISL.lab,pts=[];
    for(let t=0;t<500&&pts.length<7;t++){const x=b[0]+Math.floor(Math.random()*(b[2]-b[0]+1)),y=b[1]+Math.floor(Math.random()*(b[3]-b[1]+1)),i=y*GM_W+x;if(GM[i]&&lab[i]===k)pts.push([x,y])}
    const solid=(lx,ly)=>lx>=0&&ly>=0&&lx<GM_W&&ly<GM_H&&GM[ly*GM_W+lx]===1;
    for(const [x,y] of pts){spawnChunks(terrainLayer,solid,{x,y,r:22+Math.random()*16},0,0,1.1);spawnDust(x,y,24)}
    const nw=performance.now();shakeDur=760;shakeAmp=9;shakeUntil=nw+760;
    sndPlay('d_eimp',{pan:sfxPan((b[0]+b[2])/2),rate:.85});
  }catch(e){logErr('colapso',e)}
}
function islandCheck(){
  if(!ISL||!GM||!terrainLayer)return;
  const N=GM_W*GM_H,lab=ISL.lab,tc=terrainLayer.getContext('2d');let changed=false;
  const rem=new Int32Array(ISL.n+1);for(let i=0;i<N;i++)if(GM[i])rem[lab[i]]++;
  for(let k=1;k<=ISL.n;k++){
    if(ISL.gone[k]||ISL.base[k]<ISL_MIN)continue;
    if(rem[k]<=ISL.base[k]*ISL_COLLAPSE){islandCollapseFx(k);const c={x:0,y:0,r:0,col:{k}};craters.push(c);islandApplyClear(c,tc);changed=true}
  }
  // pedaços soltos pequenos (restos desprendidos)
  const seen=new Uint8Array(N),stack=new Int32Array(N),buf=new Int32Array(ISL_CHIP+2);
  for(let s0=0;s0<N;s0++){
    if(!GM[s0]||seen[s0])continue;let sp=0,cnt=0;stack[sp++]=s0;seen[s0]=1;
    while(sp){
      const i=stack[--sp];if(cnt<=ISL_CHIP)buf[cnt]=i;cnt++;const x=i%GM_W;
      if(x>0&&GM[i-1]&&!seen[i-1]){seen[i-1]=1;stack[sp++]=i-1}
      if(x<GM_W-1&&GM[i+1]&&!seen[i+1]){seen[i+1]=1;stack[sp++]=i+1}
      if(i>=GM_W&&GM[i-GM_W]&&!seen[i-GM_W]){seen[i-GM_W]=1;stack[sp++]=i-GM_W}
      if(i<N-GM_W&&GM[i+GM_W]&&!seen[i+GM_W]){seen[i+GM_W]=1;stack[sp++]=i+GM_W}
    }
    if(cnt<ISL_CHIP&&ISL.base[lab[s0]]>=ISL_MIN){
      const ch=Array.from(buf.subarray(0,cnt)),c={x:0,y:0,r:0,chip:ch};craters.push(c);
      const mx=ch[0]%GM_W,my=(ch[0]/GM_W)|0;
      try{const solid=(lx,ly)=>lx>=0&&ly>=0&&lx<GM_W&&ly<GM_H&&GM[ly*GM_W+lx]===1;spawnChunks(terrainLayer,solid,{x:mx,y:my,r:9},0,0,.8);spawnDust(mx,my,10)}catch(_){}
      islandApplyClear(c,tc);changed=true;
    }
  }
  if(changed)terrainCutCount=craters.length;
}

// ===================================================================================================================
// V46 · BLOCO 3 — ANIMAÇÕES DOS ATAQUES PADRÕES (cada personagem tem a sua)
//   Kaelen: míssil com chama e fumaça · explosão com bola de fogo, onda, faíscas e estilhaços
//   Lyra:   lança de cristal com rastro de gelo e brilhos · impacto que estilhaça e solta espinhos de gelo e névoa
//   Dolmen: pedra que gira soltando poeira e pedriscos · impacto com anel de poeira, fragmentos de rocha e nuvem
//   Karaí:  lança com rastro de vento, folhas e penas · a lança FICA CRAVADA e vibra; folhas, poeira e corte
// ===================================================================================================================
const nfxEo=u=>1-Math.pow(1-Math.min(1,Math.max(0,u)),3);
function nfxTrailEmit(s){
  const spc=!!(s&&s.attack==='special');   // V62: os especiais também têm rastro (mais intenso e com o estilo de cada herói)
  if(!s||(s.attack!=='normal'&&!spc)||(s.meteor&&!spc)||!fxCx)return;
  if(s.meteor&&performance.now()<s.delayUntil)return;   // o meteoro ainda está esperando para cair
  if(PERF.k<1&&Math.random()>PERF.k+.15)return;
  if(s.slowDiv>1&&(s.sa||0)%2)return;   // em câmera lenta solta menos partículas
  const now=performance.now(),X=s.rx!==undefined?s.rx:s.x,Y=s.ry!==undefined?s.ry:s.y,R=Math.random,S=CHAR_SCALE,h=s.hero;
  const sp=Math.hypot(s.vx,s.vy)||1,ux=s.vx/sp,uy=s.vy/sp;
  if(spc){nfxSpecialTrail(s,X,Y,ux,uy,now,R,S);if(nfxP.length>NFX_CAP)nfxP.splice(0,nfxP.length-NFX_CAP);return}
  if(h==='Kaelen'){
    for(let i=0;i<2;i++)nfxP.push({k:'fl',x:X-ux*9*S+(R()-.5)*2,y:Y-uy*9*S+(R()-.5)*2,vx:-ux*.45+(R()-.5)*.5,vy:-uy*.45+(R()-.5)*.5-.08,s:(2.6+R()*2.2)*S*1.5,t:now,l:230+R()*190});
    if(R()<.6)nfxP.push({k:'sm',x:X-ux*11*S,y:Y-uy*11*S,vx:-ux*.2+(R()-.5)*.3,vy:-.22-R()*.28,s:(3+R()*3)*S*1.5,t:now,l:620+R()*520});
    if(R()<.3)nfxP.push({k:'sp',x:X-ux*9*S,y:Y-uy*9*S,vx:-ux*1.2+(R()-.5)*1.3,vy:-uy*1.2+(R()-.5)*1.3,s:1+R()*1.2,t:now,l:200+R()*160,g:.03});
  }else if(h==='Lyra'){
    for(let i=0;i<2;i++)nfxP.push({k:'fr',x:X-ux*(8+R()*10)*S+(R()-.5)*3,y:Y-uy*(8+R()*10)*S+(R()-.5)*3,vx:(R()-.5)*.35,vy:(R()-.5)*.35+.05,s:(1.6+R()*1.8)*S*1.5,t:now,l:380+R()*340});
    if(R()<.4)nfxP.push({k:'st',x:X-ux*10*S+(R()-.5)*6,y:Y-uy*10*S+(R()-.5)*6,vx:(R()-.5)*.3,vy:.12+R()*.2,s:(2.2+R()*2.2)*S*1.5,rot:R()*6.28,vr:(R()-.5)*.3,t:now,l:480+R()*380});
  }else if(h==='Dolmen'){
    if(R()<.7)nfxP.push({k:'du',x:X-ux*6*S,y:Y-uy*6*S,vx:-ux*.25+(R()-.5)*.35,vy:-.1-R()*.2,s:(3+R()*3)*S*1.5,t:now,l:520+R()*420});
    if(R()<.55)nfxP.push({k:'pb',x:X+(R()-.5)*6*S,y:Y+(R()-.5)*6*S,vx:-ux*.4+(R()-.5)*.7,vy:-uy*.4+(R()-.5)*.5,s:(1+R()*1.4)*S*1.6,rot:R()*6.28,vr:(R()-.5)*.5,g:.09,t:now,l:520+R()*380});
    if(R()<.25)nfxP.push({k:'em',x:X,y:Y,vx:-ux*.6+(R()-.5)*.8,vy:-uy*.6+(R()-.5)*.8,s:1.2+R()*1.1,g:.02,t:now,l:260+R()*200});
  }else if(h==='Karai'){
    nfxP.push({k:'sk',x:X-ux*3*S,y:Y-uy*3*S,vx:0,vy:0,ux,uy,len:(18+R()*14)*S,t:now,l:200+R()*100});
    if(R()<.35)nfxP.push({k:'lf',x:X-ux*10*S+(R()-.5)*6,y:Y-uy*10*S+(R()-.5)*6,vx:-ux*.3+(R()-.5)*.4,vy:.08+R()*.12,s:(2+R()*1.6)*S*1.5,rot:R()*6.28,vr:(R()-.5)*.35,w:90+R()*60,wa:.35,c:R()<.7?'96,196,86':'80,214,236',t:now,l:520+R()*360});
  }
  if(nfxP.length>NFX_CAP)nfxP.splice(0,nfxP.length-NFX_CAP);
}
function nfxSpecialTrail(s,X,Y,ux,uy,now,R,S){   // V62: percurso dos ESPECIAIS (cada herói tem o seu)
  const h=s.hero,bk=(d,j)=>({x:X-ux*d*S+(R()-.5)*(j||0),y:Y-uy*d*S+(R()-.5)*(j||0)}),bkp=(px,j)=>({x:X-ux*px+(R()-.5)*(j||0),y:Y-uy*px+(R()-.5)*(j||0)});   // bk: d em unidades de desenho | bkp: px de jogo
  if(h==='Kaelen'){   // V65: míssil pesado: o fogo sai da PONTA de trás (o escapamento), não do meio do míssil
    const sp=projectileSpec(s),tail=sp.w*sp.anchor,L=Math.hypot(s.vx,s.vy)||1,n=Math.max(1,Math.min(4,Math.round(L/6)));   // tail = distância (px de jogo) do ponto do projétil até a cauda do desenho | n = sub-passos para preencher o caminho andado no quadro
    for(let j=0;j<n;j++)for(let i=0;i<2;i++){const b=bkp(tail*.9+i*4+L*j/n,4);nfxP.push({k:'fl',x:b.x,y:b.y,vx:-ux*.6+(R()-.5)*.6,vy:-uy*.6+(R()-.5)*.6-.08,s:(4.5+R()*3.5)*S*1.5,t:now,l:300+R()*260})}
    {const b=bkp(tail+6,3);nfxP.push({k:'sm',x:b.x,y:b.y,vx:-ux*.25+(R()-.5)*.4,vy:-.25-R()*.3,s:(6+R()*5)*S*1.5,t:now,l:900+R()*700})}
    if(R()<.7){const b=bkp(tail*.95);nfxP.push({k:'sp',x:b.x,y:b.y,vx:-ux*1.4+(R()-.5)*1.6,vy:-uy*1.4+(R()-.5)*1.6,s:1.4+R()*1.6,t:now,l:240+R()*200,g:.03})}
    if(R()<.4){const b=bkp(tail);nfxP.push({k:'em',x:b.x,y:b.y,vx:-ux*.9+(R()-.5)*1.1,vy:-uy*.9+(R()-.5)*1.1,s:1.6+R()*1.4,g:.04,t:now,l:420+R()*320})}
  }else if(h==='Lyra'){   // meteoro de gelo: poeira de cristais, estrelas e névoa gelada
    for(let i=0;i<3;i++){const b=bk(10+R()*22,6);nfxP.push({k:'fr',x:b.x,y:b.y,vx:(R()-.5)*.5,vy:(R()-.5)*.5+.04,s:(2.4+R()*2.6)*S*1.5,t:now,l:480+R()*420})}
    if(R()<.75){const b=bk(14+R()*14,10);nfxP.push({k:'st',x:b.x,y:b.y,vx:(R()-.5)*.35,vy:.1+R()*.25,s:(3+R()*3)*S*1.5,rot:R()*6.28,vr:(R()-.5)*.3,t:now,l:620+R()*520})}
    {const b=bk(20,5);nfxP.push({k:'cp',c:'190,236,255',a0:.34,add:true,x:b.x,y:b.y,vx:-ux*.2+(R()-.5)*.3,vy:-.1-R()*.2,s:(8+R()*6)*S*1.5,t:now,l:700+R()*500})}
  }else if(h==='Dolmen'){   // V66: pedra GIRANDO: poeira e pedrinhas (antes: cauda de fogo e brasas)
    const sp=projectileSpec(s),rr=sp.w*.46,ang=(now/170)*(sp.spinK||1)*(s.vx<0?-1:1),dr=(s.vx<0?-1:1);
    const L=Math.hypot(s.vx,s.vy)||1,n=Math.max(1,Math.min(4,Math.round(L/6)));
    const DUST=['168,138,100','150,122,88','132,108,80'],PEB=['#7a746b','#5f5a53','#8a8378','#6b4f35','#a08a68'];
    for(let j=0;j<n;j++){const b=bkp(rr*.55+L*j/n,5);nfxP.push({k:'du',c:DUST[(R()*3)|0],am:1.5,x:b.x,y:b.y,vx:-ux*.35+(R()-.5)*.5,vy:-uy*.35+(R()-.5)*.5-.06,s:(5.5+R()*4.5)*S*1.7,t:now,l:620+R()*480})}
    {const b=bkp(rr*2.2,7);nfxP.push({k:'du',c:DUST[(R()*3)|0],am:1.3,x:b.x,y:b.y,vx:-ux*.2+(R()-.5)*.35,vy:-.1-R()*.2,s:(8+R()*6)*S*1.6,t:now,l:900+R()*650})}
    for(let i=0;i<2;i++)if(R()<.9){const a2=ang+R()*6.28,ca=Math.cos(a2),sa=Math.sin(a2);
      nfxP.push({k:'pb',c:PEB[(R()*5)|0],x:X+ca*rr*.9,y:Y+sa*rr*.9,vx:-ux*.5+ca*.8+(-sa)*.5*dr,vy:-uy*.5+sa*.8+ca*.5*dr,s:(1.3+R()*2)*S*1.7,rot:R()*6.28,vr:(R()-.5)*.5,g:.09,t:now,l:560+R()*420})}
    if(R()<.45){const b=bkp(rr*.8,6);nfxP.push({k:'pb',c:PEB[(R()*5)|0],x:b.x,y:b.y,vx:-ux*.9+(R()-.5)*1.2,vy:-uy*.9+(R()-.5)*1.2-.2,s:(1+R()*1.4)*S*1.7,rot:R()*6.28,vr:(R()-.5)*.6,g:.1,t:now,l:480+R()*360})}
  }else if(h==='Karai'){   // garras da noite: cortes de vento longos e folhas (cada lança do leque solta um rastro mais leve)
    const fan=!!s.fan,n=fan?1:2;
    for(let i=0;i<n;i++)nfxP.push({k:'sk',c0:'60,205,235',c1:'15,120,195',wd:3.4,x:X-ux*(3+i*7)*S,y:Y-uy*(3+i*7)*S,vx:0,vy:0,ux,uy,len:(fan?24+R()*16:42+R()*30)*S,t:now,l:330+R()*190});
    if(R()<(fan?.2:.55)){const b=bk(10,6);nfxP.push({k:'lf',x:b.x,y:b.y,vx:-ux*.3+(R()-.5)*.4,vy:.08+R()*.12,s:(2.2+R()*1.8)*S*1.5,rot:R()*6.28,vr:(R()-.5)*.35,w:90+R()*60,wa:.35,c:R()<.6?'96,196,86':'80,214,236',t:now,l:560+R()*420})}
  }else if(h==='Vespera'){   // veneno corrosivo: gás verde, gotas ácidas e faíscas
    {const b=bk(14,4);nfxP.push({k:'cp',c:'44,170,70',a0:.66,add:false,x:b.x,y:b.y,vx:-ux*.25+(R()-.5)*.35,vy:-.12-R()*.2,s:(8+R()*6)*S*1.5,t:now,l:820+R()*640})}
    if(R()<.75){const b=bk(10,3);nfxP.push({k:'cp',c:'140,245,100',a0:.55,add:false,x:b.x,y:b.y,vx:-ux*.2+(R()-.5)*.3,vy:-.08-R()*.15,s:(4+R()*3)*S*1.5,t:now,l:400+R()*320})}
    if(R()<.5){const b=bk(9,4);nfxP.push({k:'gd',x:b.x,y:b.y,vx:-ux*.15+(R()-.5)*.3,vy:-uy*.1+R()*.2,s:(1.6+R()*1.6)*S*1.5,g:.09,t:now,l:620+R()*420})}
    if(R()<.85){const b=bk(8);nfxP.push({k:'gl',x:b.x,y:b.y,vx:-ux*1.1+(R()-.5)*1.4,vy:-uy*1.1+(R()-.5)*1.4,s:1.2+R()*1.4,g:.02,t:now,l:260+R()*220})}
  }
}
function nfxProjGlow(p,X,Y){   // brilho atrás do projétil (sem shadowBlur: leve para celular)
  if(p.attack!=='normal'&&p.attack!=='special')return;
  const now=performance.now(),S=CHAR_SCALE,sp=Math.hypot(p.vx,p.vy)||1,ux=p.vx/sp,uy=p.vy/sp;
  if(p.attack==='special'){   // V62: brilho maior e na cor de cada especial
    const col={Kaelen:['255,236,170','255,140,40','255,50,10',34,1.7,.9],Dolmen:['210,180,135','160,130,92','90,70,50',30,1.5,.3,1],Vespera:['190,255,140','70,215,80','10,110,40',24,1.6,.5,1],Karai:['235,252,255','110,226,255','40,140,220',20,1.5,.6]}[p.hero];
    if(!col)return;const fl=1+.16*Math.sin(now/42),r=col[3]*S*fl,go_=(p.hero==='Kaelen')?(()=>{const q=projectileSpec(p);return q.w*q.anchor*.9})():col[3]*.3*S,gx=X-ux*go_,gy=Y-uy*go_,gr=cx.createRadialGradient(gx,gy,0,gx,gy,r*col[4]);
    gr.addColorStop(0,'rgba('+col[0]+','+col[5]+')');gr.addColorStop(.4,'rgba('+col[1]+','+col[5]*.6+')');gr.addColorStop(1,'rgba('+col[2]+',0)');
    cx.save();cx.globalCompositeOperation=col[6]?'source-over':'lighter';cx.fillStyle=gr;cx.beginPath();cx.arc(gx,gy,r*col[4],0,6.2832);cx.fill();cx.restore();return;
  }
  if(p.hero==='Kaelen'){
    const fl=1+.18*Math.sin(now/38),r=15*S*fl,gx0=X-ux*11*S,gy0=Y-uy*11*S,gr=cx.createRadialGradient(gx0,gy0,0,gx0,gy0,r*1.7);
    gr.addColorStop(0,'rgba(255,240,190,.95)');gr.addColorStop(.35,'rgba(255,160,50,.7)');gr.addColorStop(1,'rgba(255,60,10,0)');
    cx.save();cx.globalCompositeOperation='lighter';cx.fillStyle=gr;cx.beginPath();cx.arc(gx0,gy0,r*1.7,0,6.2832);cx.fill();cx.restore();
  }else if(p.hero==='Lyra'){
    const r=17*S,gr=cx.createRadialGradient(X,Y,0,X,Y,r*1.8);gr.addColorStop(0,'rgba(220,252,255,.65)');gr.addColorStop(.45,'rgba(110,220,255,.35)');gr.addColorStop(1,'rgba(60,160,255,0)');
    cx.save();cx.globalCompositeOperation='lighter';cx.fillStyle=gr;cx.beginPath();cx.arc(X,Y,r*1.8,0,6.2832);cx.fill();cx.restore();
  }
}
function drawProjFallback(p,sp,X,Y){   // quando o PNG do projétil não carregou: desenho próprio de cada personagem (nunca mais "sem imagem")
  const S=CHAR_SCALE,big=p.attack==='special'?1.7:1,now=performance.now(),a=Math.atan2(p.vy,p.vx);
  cx.save();cx.translate(X,Y);cx.rotate(a);const z=S*big;cx.lineJoin='round';
  if(p.hero==='Kaelen'){
    cx.fillStyle='#4b5361';cx.strokeStyle='#14181f';cx.lineWidth=1.4;cx.beginPath();cx.moveTo(24*z,0);cx.quadraticCurveTo(14*z,-8*z,-14*z,-7*z);cx.lineTo(-16*z,0);cx.lineTo(-14*z,7*z);cx.quadraticCurveTo(14*z,8*z,24*z,0);cx.closePath();cx.fill();cx.stroke();
    cx.fillStyle='#ff9d3a';cx.beginPath();cx.moveTo(24*z,0);cx.quadraticCurveTo(18*z,-5*z,12*z,-5.5*z);cx.lineTo(12*z,5.5*z);cx.quadraticCurveTo(18*z,5*z,24*z,0);cx.closePath();cx.fill();
  }else if(p.hero==='Lyra'){
    cx.fillStyle='rgba(190,242,255,.95)';cx.strokeStyle='#2a7fcf';cx.lineWidth=1.4;cx.beginPath();cx.moveTo(30*z,0);cx.lineTo(4*z,-6*z);cx.lineTo(-22*z,0);cx.lineTo(4*z,6*z);cx.closePath();cx.fill();cx.stroke();
    cx.strokeStyle='rgba(255,255,255,.9)';cx.lineWidth=1;cx.beginPath();cx.moveTo(26*z,0);cx.lineTo(-14*z,0);cx.stroke();
  }else if(p.hero==='Dolmen'){
    cx.rotate(now/170*(p.vx<0?-1:1)-a);cx.fillStyle='#7b7770';cx.strokeStyle='#26231f';cx.lineWidth=1.4;cx.beginPath();
    [[12,-4],[7,-11],[-4,-12],[-12,-3],[-9,8],[2,12],[11,7]].forEach((q,i)=>i?cx.lineTo(q[0]*z*1.15,q[1]*z*1.15):cx.moveTo(q[0]*z*1.15,q[1]*z*1.15));cx.closePath();cx.fill();cx.stroke();
    cx.fillStyle='rgba(255,255,255,.18)';cx.beginPath();cx.arc(-3*z,-4*z,4*z,0,6.2832);cx.fill();
  }else{
    cx.strokeStyle='#6b4a2a';cx.lineWidth=2.2*z;cx.lineCap='round';cx.beginPath();cx.moveTo(-34*z,0);cx.lineTo(22*z,0);cx.stroke();
    cx.fillStyle='#8be8ff';cx.strokeStyle='#1a6e8f';cx.lineWidth=1.2;cx.beginPath();cx.moveTo(34*z,0);cx.lineTo(20*z,-5*z);cx.lineTo(20*z,5*z);cx.closePath();cx.fill();cx.stroke();
    cx.fillStyle='#e4572e';cx.beginPath();cx.moveTo(-26*z,0);cx.lineTo(-34*z,-5*z);cx.lineTo(-30*z,0);cx.lineTo(-34*z,5*z);cx.closePath();cx.fill();
  }
  cx.restore();
}
function nfxLaunch(s){   // movimento de saída: clarão/fumaça na boca da arma, arco do arremesso etc. (só ataque padrão)
  try{
    if(!s||s.attack!=='normal'||s.meteor)return;
    const now=performance.now(),R=Math.random,S=CHAR_SCALE,pk=PERF.k,sg=s.dir||(s.vx<0?-1:1),ang=Math.atan2(s.vy,s.vx),P=[];
    if(s.hero==='Kaelen'){for(let i=0;i<Math.round(7*pk);i++)P.push({a:ang+(R()-.5)*.7,sp:(2.2+R()*3.5)*S*1.3,size:1.2+R()*1.6,life:160+R()*150});
      for(let i=0;i<3;i++)P.push({sm:1,ox:(R()-.5)*4,oy:(R()-.5)*4,vx:Math.cos(ang)*.5+(R()-.5)*.3,vy:-.25-R()*.3,s:(4+R()*3)*S*1.4,delay:40+i*50,life:600+R()*300})}
    else if(s.hero==='Lyra'){for(let i=0;i<Math.round(8*pk);i++)P.push({a:R()*6.28,sp:(1.2+R()*2.4)*S*1.3,size:(1.6+R()*1.8)*S*1.4,life:300+R()*220,rot:R()*6.28})}
    else if(s.hero==='Dolmen'){for(let i=0;i<4;i++)P.push({sm:1,ox:(R()-.5)*5,oy:(R()-.5)*4,vx:Math.cos(ang)*.35+(R()-.5)*.4,vy:-.2-R()*.35,s:(5+R()*4)*S*1.4,delay:i*40,life:700+R()*400});
      for(let i=0;i<Math.round(5*pk);i++)P.push({a:ang+(R()-.5)*1.1,sp:(1.5+R()*2.6)*S*1.3,size:1+R()*1.5,life:200+R()*160})}
    nfxI.push({k:'M'+s.hero,x:s.x,y:s.y,t:now,d:s.hero==='Karai'?420:820,sg,ang,P});
    if(nfxI.length>16)nfxI.shift();
  }catch(e){logErr('nfx-saida',e)}
}
function nfxOnImpact(s,impact,type){   // chamado em finishShot (antes de a cratera abrir)
  try{
    if(!s||s.attack!=='normal'||s.meteor||!impact||type==='outside')return;
    const now=performance.now(),R=Math.random,S=CHAR_SCALE,pk=PERF.k,h=s.hero,ang=Math.atan2(s.vy,s.vx),hit=type==='character',P={};
    if(h==='Kaelen'){
      P.sparks=[];for(let i=0;i<Math.round(16*pk);i++)P.sparks.push({a:-Math.PI/2+(R()-.5)*Math.PI*1.7,sp:(2+R()*4.8)*S*1.4,size:(1.4+R()*2.4)*S*1.5,life:380+R()*360});
      P.deb=[];for(let i=0;i<Math.round(7*pk);i++)P.deb.push({a:-Math.PI/2+(R()-.5)*Math.PI*1.5,sp:(1.6+R()*3.2)*S*1.4,size:(1.6+R()*2.2)*S*1.5,rot:R()*6.28,vr:(R()-.5)*.4,life:650+R()*400});
      P.sm=[];for(let i=0;i<4;i++)P.sm.push({ox:(R()-.5)*18*S,oy:(R()-.5)*8*S,s:(7+R()*6)*S*1.5,rise:(24+R()*26)*S,vx:(R()-.5)*.25,delay:90+i*80+R()*50,life:760+R()*420});
    }else if(h==='Lyra'){
      P.shards=[];for(let i=0;i<Math.round(11*pk);i++)P.shards.push({a:-Math.PI/2+(R()-.5)*Math.PI*1.9,sp:(1.8+R()*4.4)*S*1.4,size:(3+R()*4.5)*S*1.5,rot:R()*6.28,vr:(R()-.5)*.35,life:620+R()*420});
      P.spikes=[];for(let i=0;i<6;i++)P.spikes.push({a:-Math.PI/2+(i-2.5)*.34+(R()-.5)*.12,len:(12+R()*14)*S*1.5,w:(2.4+R()*1.8)*S*1.5});
      P.mist=[];for(let i=0;i<3;i++)P.mist.push({ox:(R()-.5)*20*S,s:(8+R()*6)*S*1.5,rise:(14+R()*20)*S,delay:60+i*90,life:720+R()*340});
      P.tw=[];for(let i=0;i<Math.round(7*pk);i++)P.tw.push({ox:(R()-.5)*50*S,oy:-R()*34*S,s:(2+R()*3)*S*1.5,delay:R()*320,life:380+R()*320});
    }else if(h==='Dolmen'){
      P.rocks=[];for(let i=0;i<Math.round(10*pk);i++){const k=5+((R()*2)|0),pts=[];for(let j=0;j<k;j++){const an=j/k*6.283+(R()-.5)*.5,rr=.65+R()*.4;pts.push([Math.cos(an)*rr,Math.sin(an)*rr])}
        P.rocks.push({a:-Math.PI/2+(R()-.5)*Math.PI*1.3,sp:(1.6+R()*4)*S*1.4,size:(2.2+R()*3.4)*S*1.6,rot:R()*6.28,vr:(R()-.5)*.4,pts,life:760+R()*480})}
      P.dust=[];for(let i=0;i<5;i++)P.dust.push({ox:(R()-.5)*34*S,s:(8+R()*7)*S*1.5,rise:(10+R()*26)*S,drift:(R()-.5)*24,delay:i*50+R()*60,life:760+R()*520});
    }else if(h==='Karai'){
      P.leaves=[];for(let i=0;i<Math.round(8*pk);i++)P.leaves.push({a:-Math.PI/2+(R()-.5)*Math.PI*1.7,sp:(1.2+R()*3)*S*1.4,size:(2.4+R()*2)*S*1.6,rot:R()*6.28,vr:(R()-.5)*.5,c:R()<.7?'96,196,86':'80,214,236',life:620+R()*420});
      P.dust=[];for(let i=0;i<3;i++)P.dust.push({ox:(R()-.5)*20*S,s:(6+R()*5)*S*1.5,rise:(8+R()*16)*S,delay:i*40,life:520+R()*300});
    }
    nfxI.push({k:h,x:impact.x,y:impact.y,t:now,d:h==='Karai'?(hit?520:1350):1250,ang,hit,type,P,dir:s.vx<0?-1:1});
    if(nfxI.length>16)nfxI.shift();
    if(h==='Dolmen'||h==='Kaelen'){const nw=performance.now();if(nw>shakeUntil){shakeDur=h==='Dolmen'?240:200;shakeAmp=h==='Dolmen'?4.5:3.5;shakeUntil=nw+shakeDur}}
  }catch(e){logErr('nfx-impacto',e)}
}
function drawNfx(){
  if(!fxCx)return;
  const g=fxCx,now=performance.now(),TAU=Math.PI*2,S=CHAR_SCALE;
  try{drawImpactPunch(g,now)}catch(e){logErr('impacto',e)}
  // ----- partículas do rastro -----
  if(nfxP.length){
    nfxP=nfxP.filter(q=>now-q.t<q.l);
    for(const q of nfxP){
      const age=now-q.t,u=age/q.l,k=age/16.667,x=q.x+q.vx*k+(q.w?Math.sin(age/q.w)*q.wa*q.s:0),y=q.y+q.vy*k+(q.g?.5*q.g*k*k:0);
      if(q.k==='fl'){const r=q.s*(1.1-.6*u),a=1-u,gr=g.createRadialGradient(x,y,0,x,y,r*1.8);gr.addColorStop(0,'rgba(255,245,200,'+a+')');gr.addColorStop(.4,'rgba(255,160,40,'+a*.8+')');gr.addColorStop(1,'rgba(255,60,10,0)');g.globalCompositeOperation='lighter';g.fillStyle=gr;g.beginPath();g.arc(x,y,r*1.8,0,TAU);g.fill();g.globalCompositeOperation='source-over'}
      else if(q.k==='sm'||q.k==='du'){const r=q.s*(1+1.5*u),a=(q.k==='sm'?.42:.36)*(q.am||1)*(1-u),c=q.c||(q.k==='sm'?'92,90,96':'150,120,86'),gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba('+c+','+a+')');gr.addColorStop(.6,'rgba('+c+','+a*.55+')');gr.addColorStop(1,'rgba('+c+',0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
      else if(q.k==='sp'||q.k==='em'){const a=1-u;g.globalCompositeOperation='lighter';g.fillStyle='rgba(255,'+Math.round(210-120*u)+',70,'+a+')';g.beginPath();g.arc(x,y,Math.max(.6,q.s*(1-.5*u)),0,TAU);g.fill();g.globalCompositeOperation='source-over'}
      else if(q.k==='fr'){const a=Math.sin(Math.min(1,u)*Math.PI),r=q.s,gr=g.createRadialGradient(x,y,0,x,y,r*2.4);gr.addColorStop(0,'rgba(255,255,255,'+a+')');gr.addColorStop(.4,'rgba(130,230,255,'+a*.7+')');gr.addColorStop(1,'rgba(60,170,255,0)');g.globalCompositeOperation='lighter';g.fillStyle=gr;g.beginPath();g.arc(x,y,r*2.4,0,TAU);g.fill();g.globalCompositeOperation='source-over'}
      else if(q.k==='st'){const a=Math.sin(Math.min(1,u)*Math.PI),r=q.s*(.7+.5*Math.sin(age/60+q.rot));g.save();g.translate(x,y);g.rotate(q.rot+q.vr*k);g.fillStyle='rgba(215,250,255,'+a+')';g.beginPath();g.moveTo(0,-r*1.7);g.lineTo(r*.3,-r*.3);g.lineTo(r*1.7,0);g.lineTo(r*.3,r*.3);g.lineTo(0,r*1.7);g.lineTo(-r*.3,r*.3);g.lineTo(-r*1.7,0);g.lineTo(-r*.3,-r*.3);g.closePath();g.fill();g.restore()}
      else if(q.k==='pb'){g.save();g.translate(x,y);g.rotate(q.rot+q.vr*k);g.globalAlpha=1-Math.max(0,(u-.6)/.4);g.fillStyle=q.c||'#6f6a63';g.fillRect(-q.s/2,-q.s/2,q.s,q.s*.8);g.strokeStyle='rgba(30,24,20,.8)';g.lineWidth=.8;g.strokeRect(-q.s/2,-q.s/2,q.s,q.s*.8);g.restore()}
      else if(q.k==='sk'){const a=(1-u)*.8,L=q.len*(1-.4*u);g.save();g.lineCap='round';const gr=g.createLinearGradient(x,y,x-q.ux*L,y-q.uy*L);gr.addColorStop(0,'rgba('+(q.c0||'235,252,255')+','+a+')');gr.addColorStop(1,'rgba('+(q.c1||'150,230,255')+',0)');g.strokeStyle=gr;g.lineWidth=(q.wd||1.8)*S*1.5*(1-.5*u);g.beginPath();g.moveTo(x,y);g.lineTo(x-q.ux*L,y-q.uy*L);g.stroke();g.restore()}
      else if(q.k==='lf'){const a=1-Math.max(0,(u-.55)/.45);g.save();g.translate(x,y);g.rotate(q.rot+q.vr*k);g.fillStyle='rgba('+q.c+','+a+')';g.beginPath();g.ellipse(0,0,q.s*1.3,q.s*.6,0,0,TAU);g.fill();g.strokeStyle='rgba(20,60,30,'+a*.7+')';g.lineWidth=.7;g.beginPath();g.moveTo(-q.s*1.3,0);g.lineTo(q.s*1.3,0);g.stroke();g.restore()}
      else if(q.k==='cp'){const r=q.s*(1+1.7*u),a=q.a0*(1-u)*Math.min(1,u*8+.25),gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba('+q.c+','+a+')');gr.addColorStop(.6,'rgba('+q.c+','+a*.55+')');gr.addColorStop(1,'rgba('+q.c+',0)');if(q.add)g.globalCompositeOperation='lighter';g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();g.globalCompositeOperation='source-over'}   // V62: nuvem colorida (gás verde / névoa gelada)
      else if(q.k==='gl'){const a=1-u;g.globalCompositeOperation='lighter';g.fillStyle='rgba('+Math.round(150+60*(1-u))+',255,'+Math.round(110+40*(1-u))+','+a+')';g.beginPath();g.arc(x,y,Math.max(.6,q.s*(1-.5*u)),0,TAU);g.fill();g.globalCompositeOperation='source-over'}   // faísca verde
      else if(q.k==='gd'){const a=1-Math.max(0,(u-.55)/.45),r=q.s;g.save();g.translate(x,y);g.globalAlpha=a;g.fillStyle='#7dff62';g.strokeStyle='rgba(10,70,20,.85)';g.lineWidth=.8;g.beginPath();g.moveTo(0,-r*1.7);g.quadraticCurveTo(r*1.2,r*.1,0,r);g.quadraticCurveTo(-r*1.2,r*.1,0,-r*1.7);g.closePath();g.fill();g.stroke();g.restore()}   // gota ácida
    }
  }
  // ----- saída (muzzle) e impactos -----
  if(!nfxI.length)return;
  nfxI=nfxI.filter(f=>now-f.t<f.d);
  const eo=nfxEo;
  for(const f of nfxI){
    const t=now-f.t,fr=t/16.667;g.save();g.translate(f.x,f.y);
    const spark=(q,col)=>{if(t>q.life)return;const u=t/q.life,D=12,pos=kk=>[Math.cos(q.a)*q.sp*D*(1-Math.exp(-kk/D)),Math.sin(q.a)*q.sp*D*(1-Math.exp(-kk/D))+.5*.05*kk*kk*S],[x1,y1]=pos(fr),[x0,y0]=pos(Math.max(0,fr-1.6));g.strokeStyle=col(u);g.lineWidth=Math.max(.7,q.size*(1-u*.6));g.lineCap='round';g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke()};
    const puff=(q,c,a0)=>{const tt=t-q.delay;if(tt<0||tt>q.life)return;const u=tt/q.life,r=q.s*(.7+1.3*u),px_=(q.ox||0)+(q.vx||0)*tt/16.667,py_=(q.oy||0)-(q.rise||0)*eo(u),a=a0*(1-u),gr=g.createRadialGradient(px_,py_,0,px_,py_,r);gr.addColorStop(0,'rgba('+c+','+a+')');gr.addColorStop(.6,'rgba('+c+','+a*.55+')');gr.addColorStop(1,'rgba('+c+',0)');g.fillStyle=gr;g.beginPath();g.arc(px_,py_,r,0,TAU);g.fill()};
    if(f.k==='MKaelen'){   // clarão + fumaça na boca do canhão
      g.globalCompositeOperation='lighter';
      if(t<130){const u=t/130,r=(12+14*(1-u))*S*1.4,gr=g.createRadialGradient(0,0,0,0,0,r);gr.addColorStop(0,'rgba(255,250,215,'+(1-u)+')');gr.addColorStop(.5,'rgba(255,170,60,'+(1-u)*.8+')');gr.addColorStop(1,'rgba(255,80,10,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,r,0,TAU);g.fill()}
      for(const q of f.P)if(!q.sm)spark(q,u=>'rgba(255,'+Math.round(220-120*u)+',80,'+(1-u)+')');
      g.globalCompositeOperation='source-over';for(const q of f.P)if(q.sm)puff(q,'92,90,96',.4);
    }else if(f.k==='MLyra'){   // anel de energia + brilhos no orbe
      const p=t/420;g.globalCompositeOperation='lighter';
      if(p<1){g.strokeStyle='rgba(170,240,255,'+(1-p)*.9+')';g.lineWidth=(3.5*(1-p)+.8)*S*1.4;g.beginPath();g.arc(0,0,(5+22*eo(p))*S*1.4,0,TAU);g.stroke()}
      if(t<160){const u=t/160,r=(11+8*(1-u))*S*1.4,gr=g.createRadialGradient(0,0,0,0,0,r);gr.addColorStop(0,'rgba(255,255,255,'+(1-u)+')');gr.addColorStop(1,'rgba(90,200,255,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,r,0,TAU);g.fill()}
      for(const q of f.P){if(t>q.life)continue;const u=t/q.life,k=t/16.667,D=12,x=Math.cos(q.a)*q.sp*D*(1-Math.exp(-k/D)),y=Math.sin(q.a)*q.sp*D*(1-Math.exp(-k/D)),r=q.size*(1-.6*u);g.fillStyle='rgba(215,250,255,'+(1-u)+')';g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
    }else if(f.k==='MDolmen'){   // fumaça da chaminé/cano + poeira
      g.globalCompositeOperation='source-over';for(const q of f.P)if(q.sm)puff(q,'110,100,92',.42);
      g.globalCompositeOperation='lighter';for(const q of f.P)if(!q.sm)spark(q,u=>'rgba(255,'+Math.round(190-110*u)+',70,'+(1-u)*.8+')');
    }else if(f.k==='MKarai'){   // arco do arremesso (corte de vento)
      const p=t/260;if(p<1){const sw=f.sg>0?1:-1,a0=-Math.PI*.62*sw,r=26*S*1.5;g.rotate(f.sg<0?Math.PI:0);g.lineCap='round';
        for(const [lw,al,col] of [[5,.35,'120,226,255'],[2.2,.95,'245,254,255']]){g.strokeStyle='rgba('+col+','+al*(1-p)+')';g.lineWidth=lw*S*1.5*(1-.5*p);g.beginPath();g.arc(0,0,r*(.8+.35*eo(p)),a0+Math.PI*.9*eo(p)-Math.PI*.55,a0+Math.PI*.9*eo(p)+Math.PI*.05);g.stroke()}}
    }else if(f.k==='Kaelen'){
      const k=1.25*S;g.globalCompositeOperation='lighter';
      if(t<110){const u=t/110;g.fillStyle='rgba(255,250,220,'+(1-u)*.95+')';g.beginPath();g.arc(0,0,(16+22*u)*k,0,TAU);g.fill()}
      const fa=Math.max(0,1-t/440);if(fa>0){const r=(10+34*eo(t/300))*k,gr=g.createRadialGradient(0,0,0,0,0,r);gr.addColorStop(0,'rgba(255,255,230,'+fa+')');gr.addColorStop(.35,'rgba(255,200,70,'+fa*.9+')');gr.addColorStop(.7,'rgba(255,90,20,'+fa*.65+')');gr.addColorStop(1,'rgba(200,30,0,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,r,0,TAU);g.fill()}
      const rp=t/380;if(rp<1){g.strokeStyle='rgba(255,196,100,'+(1-rp)*.9+')';g.lineWidth=(5*(1-rp)+1)*k;g.beginPath();g.arc(0,0,(8+50*eo(rp))*k,0,TAU);g.stroke()}
      for(const q of f.P.sparks)spark(q,u=>'rgba(255,'+Math.round(225-150*u)+','+Math.round(90-70*u)+','+(1-u)+')');
      g.globalCompositeOperation='source-over';
      for(const q of f.P.deb){if(t>q.life)continue;const u=t/q.life,D=12,x=Math.cos(q.a)*q.sp*D*(1-Math.exp(-fr/D)),y=Math.sin(q.a)*q.sp*D*(1-Math.exp(-fr/D))+.5*.07*fr*fr*S;g.save();g.translate(x,y);g.rotate(q.rot+q.vr*fr);g.globalAlpha=1-Math.max(0,(u-.6)/.4);g.fillStyle='#3a322e';g.fillRect(-q.size,-q.size*.6,q.size*2,q.size*1.2);g.strokeStyle='rgba(255,140,50,.8)';g.lineWidth=.8;g.strokeRect(-q.size,-q.size*.6,q.size*2,q.size*1.2);g.restore()}
      for(const q of f.P.sm)puff(q,'70,64,62',.5);
    }else if(f.k==='Lyra'){
      const k=1.3*S;g.globalCompositeOperation='lighter';
      if(t<120){const u=t/120,r=(16+22*u)*k,gr=g.createRadialGradient(0,0,0,0,0,r);gr.addColorStop(0,'rgba(255,255,255,'+(1-u)+')');gr.addColorStop(.5,'rgba(140,235,255,'+(1-u)*.8+')');gr.addColorStop(1,'rgba(40,150,255,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,r,0,TAU);g.fill()}
      const rp=t/420;if(rp<1){g.strokeStyle='rgba(180,245,255,'+(1-rp)*.9+')';g.lineWidth=(4*(1-rp)+1)*k;g.beginPath();g.ellipse(0,0,(8+52*eo(rp))*k,(4+20*eo(rp))*k,0,0,TAU);g.stroke()}
      g.globalCompositeOperation='source-over';
      // espinhos de gelo (crescem e somem)
      for(const sk of f.P.spikes){const u=t/700;if(u>=1)continue;const gro=eo(t/220),L=sk.len*gro,al=u<.55?1:1-(u-.55)/.45,ca=Math.cos(sk.a),sa=Math.sin(sk.a),nx=-sa,ny=ca;g.fillStyle='rgba(200,246,255,'+al*.92+')';g.strokeStyle='rgba(50,140,225,'+al+')';g.lineWidth=1;g.beginPath();g.moveTo(ca*L,sa*L);g.lineTo(nx*sk.w,ny*sk.w);g.lineTo(-nx*sk.w,-ny*sk.w);g.closePath();g.fill();g.stroke()}
      for(const q of f.P.shards){if(t>q.life)continue;const u=t/q.life,D=12,x=Math.cos(q.a)*q.sp*D*(1-Math.exp(-fr/D)),y=Math.sin(q.a)*q.sp*D*(1-Math.exp(-fr/D))+.5*.05*fr*fr*S;g.save();g.translate(x,y);g.rotate(q.rot+q.vr*fr);const al=1-Math.max(0,(u-.6)/.4);g.beginPath();g.moveTo(q.size*1.2,0);g.lineTo(0,q.size*.45);g.lineTo(-q.size*.8,0);g.lineTo(0,-q.size*.45);g.closePath();g.fillStyle='rgba(190,242,255,'+al+')';g.fill();g.strokeStyle='rgba(30,100,185,'+al+')';g.lineWidth=1.2;g.stroke();g.restore()}
      for(const q of f.P.mist)puff({ox:q.ox,s:q.s,rise:q.rise,delay:q.delay,life:q.life},'200,240,255',.5);
      g.globalCompositeOperation='lighter';
      for(const q of f.P.tw){const tt=t-q.delay;if(tt<0||tt>q.life)continue;const u=tt/q.life,a=Math.sin(u*Math.PI),r=q.s*(.6+.5*u);g.fillStyle='rgba(225,252,255,'+a+')';g.beginPath();g.moveTo(q.ox,q.oy-r*1.6);g.lineTo(q.ox+r*.3,q.oy-r*.3);g.lineTo(q.ox+r*1.6,q.oy);g.lineTo(q.ox+r*.3,q.oy+r*.3);g.lineTo(q.ox,q.oy+r*1.6);g.lineTo(q.ox-r*.3,q.oy+r*.3);g.lineTo(q.ox-r*1.6,q.oy);g.lineTo(q.ox-r*.3,q.oy-r*.3);g.closePath();g.fill()}
    }else if(f.k==='Dolmen'){
      const k=1.3*S;
      if(t<90){const u=t/90;g.globalCompositeOperation='lighter';g.fillStyle='rgba(255,210,130,'+(1-u)*.8+')';g.beginPath();g.arc(0,0,(10+14*u)*k,0,TAU);g.fill();g.globalCompositeOperation='source-over'}
      for(const [dl,mx,al] of [[0,70,.55],[110,52,.4]]){const p=(t-dl)/560;if(p<0||p>=1)continue;const rx=6+mx*eo(p)*k;g.fillStyle='rgba(160,128,92,'+al*.35*(1-p)+')';g.beginPath();g.ellipse(0,0,rx,rx*.2,0,0,TAU);g.fill();g.strokeStyle='rgba(205,176,134,'+al*(1-p)+')';g.lineWidth=(5*(1-p)+1.2)*k;g.stroke()}
      for(const q of f.P.dust)puff({ox:q.ox,s:q.s,rise:q.rise,vx:q.drift/60,delay:q.delay,life:q.life},'140,112,80',.5);
      for(const q of f.P.rocks){if(t>q.life)continue;const u=t/q.life,D=14,x=Math.cos(q.a)*q.sp*D*(1-Math.exp(-fr/D)),y=Math.sin(q.a)*q.sp*D*(1-Math.exp(-fr/D))+.5*.07*fr*fr*S;g.save();g.translate(x,y);g.rotate(q.rot+q.vr*fr);g.globalAlpha=1-Math.max(0,(u-.65)/.35);g.beginPath();q.pts.forEach((p,i)=>i?g.lineTo(p[0]*q.size,p[1]*q.size):g.moveTo(p[0]*q.size,p[1]*q.size));g.closePath();g.fillStyle='#807b73';g.fill();g.strokeStyle='rgba(34,28,24,.9)';g.lineWidth=1;g.stroke();g.restore()}
    }else if(f.k==='Karai'){
      const k=S;
      // lança cravada: vibra e some
      const img=PROJ_IMG.kLanca,w=84*S,al=t<(f.d-380)?1:Math.max(0,1-(t-(f.d-380))/380),vib=Math.sin(t/20)*.13*Math.exp(-t/240);
      g.save();g.globalAlpha=al;g.rotate(f.ang+vib);
      if(img&&img.complete&&img.naturalWidth){const h=w*img.naturalHeight/img.naturalWidth;g.drawImage(img,-w*.92,-h/2,w,h)}
      else{g.strokeStyle='#6b4a2a';g.lineWidth=2.2*S*1.2;g.lineCap='round';g.beginPath();g.moveTo(-62*S,0);g.lineTo(-2*S,0);g.stroke();g.fillStyle='#8be8ff';g.strokeStyle='#1a6e8f';g.lineWidth=1;g.beginPath();g.moveTo(8*S,0);g.lineTo(-8*S,-4*S);g.lineTo(-8*S,4*S);g.closePath();g.fill();g.stroke();g.fillStyle='#e4572e';g.beginPath();g.moveTo(-54*S,0);g.lineTo(-62*S,-5*S);g.lineTo(-58*S,0);g.lineTo(-62*S,5*S);g.closePath();g.fill()}
      g.restore();
      // corte/estalo no ponto de impacto
      if(t<150){const u=t/150,L=(26-12*u)*k*1.4;g.globalCompositeOperation='lighter';g.strokeStyle='rgba(235,252,255,'+(1-u)+')';g.lineWidth=2.6*k*1.4;g.lineCap='round';for(const an of [Math.PI/4,-Math.PI/4]){g.beginPath();g.moveTo(-Math.cos(an)*L,-Math.sin(an)*L);g.lineTo(Math.cos(an)*L,Math.sin(an)*L);g.stroke()}g.globalCompositeOperation='source-over'}
      for(const q of f.P.dust)puff({ox:q.ox,s:q.s,rise:q.rise,delay:q.delay,life:q.life},'150,128,96',.42);
      for(const q of f.P.leaves){if(t>q.life)continue;const u=t/q.life,D=12,x=Math.cos(q.a)*q.sp*D*(1-Math.exp(-fr/D))+Math.sin(t/110+q.rot)*2*S,y=Math.sin(q.a)*q.sp*D*(1-Math.exp(-fr/D))+.5*.03*fr*fr*S;g.save();g.translate(x,y);g.rotate(q.rot+q.vr*fr);g.fillStyle='rgba('+q.c+','+(1-Math.max(0,(u-.6)/.4))+')';g.beginPath();g.ellipse(0,0,q.size*1.3,q.size*.6,0,0,TAU);g.fill();g.restore()}
    }
    g.restore();
  }
}

// V46: desenho do projétil (brilho, giro do Dolmen, rastro de movimento do Karaí e desenho próprio se o PNG falhar)
function drawProjectile(p){
  if(p.meteor){const ox=p.x,oy=p.y;if(p.rx!==undefined){p.x=p.rx;p.y=p.ry}try{drawMeteor(p)}finally{p.x=ox;p.y=oy}return}
  const X=p.rx!==undefined?p.rx:p.x,Y=p.ry!==undefined?p.ry:p.y;
  try{nfxProjGlow(p,X,Y)}catch(_){}
  const sp=projectileSpec(p),img=sp.img;
  if(!img||!img.complete||!img.naturalWidth){drawProjFallback(p,sp,X,Y);return}
  const w=sp.w,h=w*img.naturalHeight/img.naturalWidth,normal=p.attack==='normal',spinOn=sp.spin||(normal&&p.hero==='Dolmen'),now=performance.now();
  const paint=(ox,oy,al,lag)=>{
    cx.save();cx.globalAlpha=al;cx.translate(X-ox,Y-oy);
    if(spinOn){cx.rotate(now/170*(sp.spinK||1)*(p.vx<0?-1:1)-(lag||0)*(p.vx<0?-1:1));cx.drawImage(img,-w/2,-h/2,w,h)}   // pedra do Dolmen gira no ar
    else{const wob=(normal&&p.hero==='Karai')?Math.sin(now/55)*.05:0;
      if(p.vx<0){cx.rotate(Math.atan2(p.vy,p.vx)-Math.PI+wob);cx.scale(-1,1)}else cx.rotate(Math.atan2(p.vy,p.vx)+wob);
      cx.drawImage(img,-w*sp.anchor,-h/2,w,h)}
    cx.restore();
  };
  if(normal&&p.hero==='Karai'){const m=Math.hypot(p.vx,p.vy)||1,k=CHAR_SCALE*2;paint(p.vx/m*5*k,p.vy/m*5*k,.22);paint(p.vx/m*10*k,p.vy/m*10*k,.1)}
  if(!normal&&p.hero==='Dolmen'){const m=Math.hypot(p.vx,p.vy)||1,k=CHAR_SCALE*2;paint(p.vx/m*6*k,p.vy/m*6*k,.3,.6);paint(p.vx/m*12*k,p.vy/m*12*k,.14,1.2)}   // V65: rastro de giro (cópias atrasadas no ângulo)   // rastro de movimento
  paint(0,0,1);
}


// ===================================================================================================================
// V46 · BLOCO 4 — EFEITO DRAMÁTICO DE MORTE
// Quando o golpe em voo VAI matar o alvo (previsto no disparo, pela mesma física do jogo), ao se aproximar dele:
//   · câmera lenta (a física anda 1 passo a cada N quadros: mesmo resultado nos dois aparelhos, só mais devagar)
//   · tela acinzentada + zoom na vítima · no impacto: clarão, tremor forte e pausa curta · depois a cor e o zoom voltam aos poucos.
// Ajuste fino em KC (bloco 1): out/in (distâncias), slow (quão lento), gray (quanto escurece), zoom.
// ===================================================================================================================
function smooth01(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
function simShot(s){   // simula o voo SEM efeitos colaterais (mesma lógica do animateShot)
  let x=s.x,y=s.y,vx=s.vx,vy=s.vy,minY=(s.minY!==undefined?s.minY:s.y);
  for(let n=0;n<3200;n++){
    const x1=x+vx,y1=y+vy;
    const ci=projectileCharacterImpact(s,x,y,x1,y1),gi=terrainImpactOnSegment(x,y,x1,y1);
    let impact=null,type='';
    if(ci&&(!gi||ci.t<=gi.t)){impact=ci;type='character'}else if(gi){impact=gi;type='terrain'}
    const pl=(s.meteor&&!s.meteorPlat)?null:platformImpactOnSegment(x,y,x1,y1);
    if(pl&&(!impact||pl.t<impact.t)){impact=pl;type='platform'}
    if(impact)return{impact,type,minY,n};
    x=x1;y=y1;if(y1<minY)minY=y1;if(!s.meteor){vx+=wind*.004;vy+=.115}
    if(x<0||x>900||y>520)return{impact:null,type:'outside',minY};
  }
  return null;
}
function shotDamage(shotHero,shotAttack,wasPlayer,impactX,shx,hMult){   // mesma conta do finishShot
  const boteM=karaiBote(shotHero,shotAttack,impactX,shx),baseDmg=baseDmgOf(shotHero,shotAttack),
    attackerStats=CHARACTER_STATS[shotHero]||{attack:5,defense:5},targetHero=wasPlayer?enemyHero:hero,defenderStats=CHARACTER_STATS[targetHero]||{attack:5,defense:5},
    attackMultiplier=1+(attackerStats.attack-5)*.075,defenseMultiplier=1-(defenderStats.defense-5)*.05,
    atkSide=wasPlayer?'player':'enemy',defSide=wasPlayer?'enemy':'player',
    chipA=itemFx[atkSide].atk>0?ITEM_CFG.atk:1,chipD=itemFx[defSide].def>0?ITEM_CFG.def:1,blocked=itemFx[defSide].shield>0;
  return{dmg:blocked?0:Math.max(1,Math.round(baseDmg*attackMultiplier*defenseMultiplier*hMult*chipA*chipD*boteM)),blocked};
}
// V56: previsão do GOLPE FATAL para qualquer projétil: tiro principal, lanças do leque do Karaí e bombas do item.
// Cada projétil que acerta é simulado (voo + dano, com a mesma conta do impacto real); somam-se os danos na ordem de chegada e
// quem leva a vida a 0 recebe .kill (é ele que ganha câmera lenta + escurecimento).
function projDmgPred(spear,wasPlayer,hMult){   // mesma conta do bombImpact
  const heroA=wasPlayer?hero:enemyHero,targetHero=wasPlayer?enemyHero:hero,ds=CHARACTER_STATS[targetHero]||{attack:5,defense:5},as=CHARACTER_STATS[heroA]||{attack:5,defense:5},
    defSide=wasPlayer?'enemy':'player',atkSide=wasPlayer?'player':'enemy',defMult=1-(ds.defense-5)*.05,chipD=itemFx[defSide].def>0?ITEM_CFG.def:1,blocked=itemFx[defSide].shield>0,
    atkMult=spear?(1+(as.attack-5)*.075)*(itemFx[atkSide].atk>0?ITEM_CFG.atk:1):1,base=spear?KARAI_SPEAR_DMG:BOMB_DAMAGE;
  return{dmg:blocked?0:Math.max(1,Math.round(base*atkMult*defMult*hMult*chipD)),blocked};
}
function killEntry(o,isMain){
  if(isMain&&o.attack==='special'&&o.hero==='Vespera'){   // V67: o 1º dano da névoa sai no impacto: entra na previsão do golpe fatal
    const sim=simShot(o);if(!sim||!sim.impact||sim.type==='outside')return null;
    const wasPlayer=o.player,side=wasPlayer?'enemy':'player',own=wasPlayer?'player':'enemy',cx=Math.max(10,Math.min(890,sim.impact.x)),g0=ground(cx),gy=g0<FALL_Y-4?g0:sim.impact.y;if(gy>=FALL_Y-4)return null;
    const aS=CHARACTER_STATS[o.hero]||{attack:5},chipA=(itemFx[own]&&itemFx[own].atk>0)?ITEM_CFG.atk:1,r=fogDmgOn((1+(aS.attack-5)*.075)*chipA,side),tx=wasPlayer?ex:px;
    return{o,hit:fogInside(cx,gy-18,FOG.r,side)&&!r.blocked,dmg:r.dmg,T:sim.n,tx,ty:ground(tx)-48*CHAR_SCALE,side};
  }
  const sim=simShot(o);if(!sim||!sim.impact)return null;
  const wasPlayer=o.player,tx=wasPlayer?ex:px,ty=ground(tx)-48*CHAR_SCALE,impact=sim.impact;let hit,r;
  if(isMain){
    const kSp=(o.attack==='special'&&o.hero==='Kaelen'),dSp=(o.attack==='special'&&o.hero==='Dolmen'),rad=kSp?KAELEN_SPECIAL_AREA:(dSp?DOLMEN_SPECIAL_AREA:50*CHAR_SCALE);
    hit=sim.type==='character'||Math.hypot(impact.x-tx,impact.y-ty)<rad;
    const reachH=o.meteor?(o.apexH||0):Math.max(0,(o.y0!==undefined?o.y0:o.y)-sim.minY);
    r=shotDamage(o.hero,o.attack,wasPlayer,impact.x,o.sx!==undefined?o.sx:(wasPlayer?px:ex),heightMult(reachH));
  }else{
    const spear=o.kind==='lanca';hit=sim.type==='character'||Math.hypot(impact.x-tx,impact.y-ty)<(spear?50*CHAR_SCALE:BOMB_AREA);
    r=projDmgPred(spear,wasPlayer,heightMult(Math.max(0,(o.y0!==undefined?o.y0:o.y)-sim.minY)));
  }
  return{o,hit:!!hit&&!r.blocked,dmg:r.dmg,T:sim.n,tx,ty,side:wasPlayer?'enemy':'player'};
}
function killPrep(s){   // chamado logo depois do disparo
  try{progOnShot(s)}catch(_){}
  try{
    if(!s||s.kill)return;
    const list=[],m=killEntry(s,true);if(m)list.push(m);
    if(s.attack==='special'&&s.hero==='Karai')for(const b of bombs)if(b.kind==='lanca'&&b.player===s.player&&!b.kill){const e=killEntry(b,false);if(e)list.push(e)}
    const now=performance.now();let hp=s.player?ehp:php;list.sort((a,b)=>a.T-b.T);
    for(const e of list){if(!e.hit)continue;e.o.arr=now+e.T*16.7;e.o.pdmg=e.dmg;hp-=e.dmg;if(hp<=0){e.o.kill={tx:e.tx,ty:e.ty,side:e.side,dmg:e.dmg};break}}
  }catch(e){logErr('golpe-final',e)}
}
function killPrepBomb(b){   // bomba do item acabou de sair: soma o dano das que ainda estão no ar e vê se esta é a fatal
  try{
    const e=killEntry(b,false);if(!e||!e.hit)return;
    const now=performance.now();b.arr=now+e.T*16.7;b.pdmg=e.dmg;
    let hp=b.player?ehp:php;for(const o of bombs)if(o!==b&&o.player===b.player&&o.pdmg&&o.arr<=b.arr)hp-=o.pdmg;
    if(hp-e.dmg<=0)b.kill={tx:e.tx,ty:e.ty,side:e.side,dmg:e.dmg};
  }catch(e){logErr('golpe-final-bomba',e)}
}
// V56: a câmera lenta vale para TODOS os projéteis no ar (não só o fatal), para a ordem de chegada prevista continuar valendo
function killDivG(){const kc=defeatFxTriggered?null:killCarrier();return kc?killDiv(kc):1}
function killCarrier(){if(shot&&shot.kill)return shot;for(const b of bombs)if(b.kill)return b;return null}
function killDiv(s){   // quantos quadros por passo de física (1 = normal)
  const k=s&&s.kill;if(!k||defeatFxTriggered)return 1;   // V56: depois que alguém já morreu, nenhum outro projétil entra em câmera lenta
  const d=Math.hypot(s.x-k.tx,s.y-k.ty);return 1+Math.round((KC.slow-1)*smooth01((KC.out-d)/(KC.out-KC.in)));
}
function killOnImpact(wasKill){if(!wasKill)return;KCV.state='impact';KCV.hold=560;KCV.flash=1;const nw=performance.now();shakeDur=620;shakeAmp=12;shakeUntil=nw+620}
function killReset(){KCV.state='idle';KCV.lvl=0;KCV.zoom=1;KCV.flash=0;KCV.hold=0;killApply()}
function killVisTick(now){
  const dt=Math.min(80,KCV.last?now-KCV.last:16);KCV.last=now;
  const kc=defeatFxTriggered?null:killCarrier();   // V56: o projétil que traz o golpe fatal (tiro, bomba ou lança)
  if(KCV.state==='idle'&&!kc)return;
  let tl=0,tz=1;
  if(kc){const k=kc.kill,d=Math.hypot(kc.x-k.tx,kc.y-k.ty),p=smooth01((KC.out-d)/(KC.out-KC.in));tl=KC.gray*p;tz=1+KC.zoom*p;KCV.ox=k.tx;KCV.oy=k.ty;KCV.state='approach'}
  else if(KCV.state==='impact'){KCV.hold-=dt;if(KCV.hold>0){tl=KC.gray;tz=1+KC.zoom}else KCV.state='recover'}
  else if(KCV.state==='approach')KCV.state='recover';   // V56: a previsão não se confirmou (ou outro golpe já matou): volta ao normal em vez de ficar preso em 'approach'
  const up=tl>KCV.lvl,a=1-Math.exp(-dt/(up?120:430)),az=1-Math.exp(-dt/(up?170:560));
  KCV.lvl+=(tl-KCV.lvl)*a;KCV.zoom+=(tz-KCV.zoom)*az;KCV.flash=Math.max(0,KCV.flash-dt/300);
  if(KCV.state!=='idle'&&KCV.state!=='approach'&&KCV.lvl<.012&&KCV.flash<=0&&Math.abs(KCV.zoom-1)<.004){KCV.state='idle';KCV.lvl=0;KCV.zoom=1}
  killApply();
}
function killApply(){
  const host=cv.parentElement;if(!host||!host.style)return;
  const layers=[cv,fxCv,document.querySelector('.sceneBg')],sprites=[domPlayer,domEnemy,HERO_CV.p,HERO_CV.e];
  if(KCV.state==='idle'){
    if(KCV.on){host.style.filter='';for(const el of layers.concat(sprites))if(el){el.style.scale='';el.style.translate='';if(layers.includes(el))el.style.transformOrigin=''}KCV.on=false}
    return;
  }
  KCV.on=true;
  host.style.filter='grayscale('+(KCV.lvl*.78).toFixed(3)+') contrast('+(1+KCV.lvl*.1).toFixed(3)+') brightness('+(1-KCV.lvl*.12+KCV.flash*1.1).toFixed(3)+')';
  // Nunca aplicar zoom ou translate aos personagens/camadas durante o fatal.
  for(const el of layers.concat(sprites))if(el){el.style.scale='';el.style.translate='';if(layers.includes(el))el.style.transformOrigin=''}
}

// ===================================================================================================================
// V46 · BLOCO 5 — RENDER-SE (desistir da batalha)
// Botão 🏳 na arena (abaixo do som e do emoji) → confirmação → quem se rende perde. Contra a IA: derrota. 2 jogadores: vale o jogador da vez.
// Online: o gesto vai para o outro aparelho como uma ação ('surr'); lá aparece "O OPONENTE SE RENDEU". Não altera a vida de ninguém.
// ===================================================================================================================
const surBtn=document.getElementById('surBtn'),surOverlay=document.getElementById('surOverlay'),surWho=document.getElementById('surWho');
function openSurrender(){
  if(gameOver||game.classList.contains('hidden')||endShown)return;
  if(shot||bombs.length||bombRun||turnFired){showToast('Aguarde o fim do tiro para se render',1800);return}
  if(online&&!canAct()){showToast('Online: só dá para se render na sua vez',2000);return}
  closeEmoPanel();if(typeof closeSndPanel==='function')closeSndPanel();
  surWho.textContent='Você quer se render?';
  surOverlay.classList.add('show');
  surPauseLast=performance.now();clearInterval(surPauseIv);
  surPauseIv=setInterval(()=>{const n=performance.now();if(turnTimerHandle)turnDeadline+=n-surPauseLast;surPauseLast=n},30);   // o relógio do turno fica parado enquanto a confirmação está aberta
}
function closeSurrender(){
  if(!surOverlay.classList.contains('show'))return;surOverlay.classList.remove('show');clearInterval(surPauseIv);surPauseIv=0;
  const n=performance.now();if(turnTimerHandle)turnDeadline+=n-surPauseLast;
}
function doSurrender(side,fromNet){
  if(gameOver)return;
  closeSurrender();surrenderSide=side;gameOver=true;stopTurnClock();try{resetAimUI()}catch(_){}
  const nm=online?(side===mySide?'Você':'O oponente'):'Você';
  status.textContent=nm+' se rendeu';showToast('\uD83C\uDFF3 '+nm+' se rendeu',2200);
  if(online&&!fromNet)netAct({t:'surr'});
  clearTimeout(endTimer);endTimer=setTimeout(showEndScreen,fromNet?500:650);
}
if(surBtn){surBtn.addEventListener('click',e=>{e.preventDefault();openSurrender()})}
document.getElementById('surYes').addEventListener('click',()=>{doSurrender(uiSide(),false)});
document.getElementById('surNo').addEventListener('click',closeSurrender);
surOverlay.addEventListener('pointerdown',e=>{if(e.target===surOverlay)closeSurrender()});
window.addEventListener('keydown',e=>{if(e.key==='Escape')closeSurrender()});

// ===================================================================================================================
// V46 · BLOCO 6 — VIGIA (rede de segurança contra travamentos)
// Se um tiro não termina, uma jogada não passa o turno ou a IA fica parada, o jogo se recupera sozinho (só offline).
// ===================================================================================================================
const WD={sig:'',since:0,shotRef:null,shotSince:0,aiTries:0};
function wdForceNext(){   // refaz a passagem de turno quando a sequência normal se perdeu
  const wasPlayer=turn==='player';aimLock=false;turnFired=false;shot=null;bombs=[];bombRun=null;attackMode='normal';stepsThisTurn=0;
  let fr0=null;try{fr0=turnEnded(wasPlayer?'player':'enemy')}catch(e){logErr('vigia-turno',e)}
  if(fr0&&fr0.killed)return;
  if(wasPlayer){turn='enemy';update();if(online)showTurnIntro('enemy');else setTimeout(aiTurnBegin,700)}
  else{turn='player';wind=+((gameRng()*4)-2).toFixed(1);update();showTurnIntro('player')}
}
setInterval(()=>{
  try{
    if(game.classList.contains('hidden')||gameOver||online)return;
    const now=performance.now();
    if(shot){if(WD.shotRef!==shot){WD.shotRef=shot;WD.shotSince=now}else if(now-WD.shotSince>30000){logErr('vigia','tiro preso');if(!isFinite(shot.x))shot.x=450;if(!isFinite(shot.y))shot.y=0;finishShot(null,'outside')}return}
    WD.shotRef=null;
    const sig=[turn,turnIntro,turnFired,bombs.length,!!bombRun,stepsThisTurn,aiMovingUntil>now].join(',');
    if(sig!==WD.sig){WD.sig=sig;WD.since=now;return}
    const idle=now-WD.since;
    if(turnIntro&&idle>6000){logErr('vigia','faixa de turno presa');turnIntro=false;turnOverlay.style.display='none';startTurnClock(turn)}
    else if(turnFired&&!bombs.length&&!bombRun&&idle>14000){logErr('vigia','jogada sem fim');wdForceNext();WD.since=now}
    else if(!online&&turn==='enemy'&&!turnFired&&!turnIntro&&aiMovingUntil<=now&&idle>9000){
      WD.since=now;WD.aiTries++;
      if(WD.aiTries<2){logErr('vigia','IA parada');chooseAiShot()}else{WD.aiTries=0;logErr('vigia','IA pulou o turno');wdForceNext()}
    }
  }catch(e){logErr('vigia',e)}
},1000);

// ===================================================================================================================
// V46 · BLOCO 7 — ganchos de início/fim de partida e checagem de arquivos
// ===================================================================================================================

// ===================================================================================================================
// V68/V69: DERROTA EXCLUSIVA POR HERÓI (só visual). DEFS[side] = {hero,t0,dur,d (direção para onde olha),ev,last}
// defTick: começa a sequência quando a vida chega a 0 e solta as partículas | defPose: movimento/cor/quadro | defPost: desmoronar/dissolver no canvas
// ===================================================================================================================
// V74: DERROTA COM ARTE NOVA. Fase 1 (0..DEF_SWAP ms): golpe no herói da partida (tremor, clarão, tranco).
// Na troca: nuvem de poeira/fumaça e a arte de derrota (DEF_ART) aparece no chão e assenta. Fica até a tela de fim.
const DEF_SWAP=380,DEF_MS={Kaelen:1700,Lyra:1800,Dolmen:1800,Karai:1700,Vespera:1800};
// largura da arte de derrota em relação à largura do sprite da partida | afunda (fração da altura da arte) para o pé encostar no chão
const DEF_ART={Kaelen:{w:1.05,sink:.02},Lyra:{w:1.02,sink:.17},Dolmen:{w:1.12,sink:.03},Karai:{w:1.12,sink:.02},Vespera:{w:1.3,sink:.03}};
const DEF_IMG={};for(const h of Object.keys(DEF_ART)){const im=new Image();im.src='imagens/derrota_'+h.toLowerCase()+'.png';DEF_IMG[h]=im}
let DEFS={player:null,enemy:null};
function defEl(tkey){const hv=HERO_CV[tkey];if(!hv)return null;if(hv._defImg)return hv._defImg;
  const im=document.createElement('img');im.className='defArt';im.alt='';im.style.cssText='position:absolute;pointer-events:none;visibility:hidden;transform-origin:50% 100%;will-change:transform';
  hv.parentElement.insertBefore(im,hv.nextSibling);hv._defImg=im;return im}
function defReset(){DEFS={player:null,enemy:null};for(const k of ['p','e']){const c=HERO_CV[k];if(c&&c._def){c.style.filter='';c._def=false}if(c&&c._defImg)c._defImg.style.visibility='hidden'}}
function defRemain(){const now=performance.now();let w=0;for(const k of ['player','enemy']){const d=DEFS[k];if(d)w=Math.max(w,d.t0+d.dur+300-now)}return w}
function defShake(amp,ms){const nw=performance.now();if(nw>shakeUntil||amp>shakeAmp){shakeAmp=amp;shakeDur=ms;shakeUntil=nw+ms}}
function defTick(now){
  for(const side of ['player','enemy']){
    const hp=side==='player'?php:ehp;
    if(!DEFS[side]&&hp<=0&&!fellSide&&!surrenderSide&&!game.classList.contains('hidden')){
      const h=side==='player'?hero:enemyHero;DEFS[side]={hero:h,t0:now,dur:DEF_MS[h]||1700,d:(side==='player'?facing:enemyFacing)<0?-1:1,ev:{},last:0};
    }
    const d=DEFS[side];if(!d)continue;
    const t=now-d.t0;if(t>=d.dur+4000)continue;
    const b=charBox(side),S=CHAR_SCALE,R=Math.random,X=b.x,top=b.yb-b.h,gy=b.yb-4*S,once=k=>{if(d.ev[k])return false;d.ev[k]=1;return true},every=ms=>{if(now-d.last<ms)return false;d.last=now;return true};
    if(once('hit')){defShake(6,300);try{addHitBurst(X,top+b.h*.45,d.hero)}catch(_){}}
    if(t>=DEF_SWAP&&once('swap')){   // troca: nuvem que esconde a passagem de uma arte para a outra
      defShake(7,360);
      const DC=d.hero==='Vespera'?['60,150,80','90,190,100','40,110,60']:(d.hero==='Lyra'?['190,200,225','160,175,210','210,220,240']:['150,128,96','130,110,84','170,150,120']);
      for(let i=0;i<18;i++){const a=R()*Math.PI*2,sp=.4+R()*1.4;nfxP.push({k:'du',c:DC[i%3],am:1.7,x:X+Math.cos(a)*b.w*.25,y:gy-b.h*(.1+R()*.45),vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.45-.25,s:(10+R()*12)*S*1.7,t:now,l:900+R()*700})}
      if(d.hero==='Kaelen'){for(let i=0;i<14;i++)nfxP.push({k:'sp',x:X+(R()-.5)*b.w*.5,y:top+b.h*(.3+R()*.4),vx:(R()-.5)*4,vy:-1.5-R()*2.5,s:1.3+R()*1.5,g:.12,t:now,l:450+R()*350})}
      else if(d.hero==='Lyra'){for(let i=0;i<20;i++)nfxP.push({k:'st',x:X+(R()-.5)*b.w*.7,y:gy-R()*b.h*.4,vx:(R()-.5)*5,vy:-1.5-R()*3.5,g:.13,s:(2.6+R()*3)*S*1.5,rot:R()*6.28,vr:(R()-.5)*.5,t:now,l:900+R()*500})}
      else if(d.hero==='Dolmen'){for(let i=0;i<18;i++)nfxP.push({k:'pb',c:['#7a746b','#5f5a53','#8a8378','#6b4f35'][i%4],x:X+(R()-.5)*b.w*.8,y:gy-R()*b.h*.5,vx:(R()-.5)*3.4,vy:-1.5-R()*2.8,g:.14,s:(2.5+R()*3.5)*S*1.7,rot:R()*6.28,vr:(R()-.5)*.5,t:now,l:900+R()*500})}
      else if(d.hero==='Karai'){for(let i=0;i<8;i++)nfxP.push({k:'lf',x:X+(R()-.5)*b.w*.8,y:top+b.h*(.3+R()*.4),vx:(R()-.5)*1.4,vy:-.7-R()*.9,g:.03,s:(2.4+R()*1.8)*S*1.5,rot:R()*6.28,vr:(R()-.5)*.4,w:90+R()*60,wa:.35,c:R()<.6?'96,196,86':'80,214,236',t:now,l:1200+R()*600})}
      else if(d.hero==='Vespera'){for(let i=0;i<12;i++)nfxP.push({k:'gd',x:X+(R()-.5)*b.w*.5,y:gy-b.h*.35,vx:(R()-.5)*3.5,vy:-1.5-R()*2.5,g:.12,s:(1.8+R()*1.8)*S*1.5,t:now,l:700+R()*400})}
    }
    if(t>DEF_SWAP+150){   // efeito contínuo de cada herói caído
      if(d.hero==='Kaelen'&&every(85)){nfxP.push({k:'sm',x:X-d.d*b.w*.18+(R()-.5)*8,y:top+b.h*.35,vx:(R()-.5)*.25,vy:-.45-R()*.35,s:(6+R()*6)*S*1.6,am:1.3,t:now,l:1300+R()*700});if(R()<.25)nfxP.push({k:'sp',x:X+(R()-.5)*b.w*.4,y:top+b.h*.55,vx:(R()-.5)*2,vy:-1-R()*1.5,s:1+R()*1.2,g:.12,t:now,l:300+R()*250})}
      else if(d.hero==='Lyra'&&every(160))nfxP.push({k:'gl',x:X+(R()-.5)*b.w*.7,y:gy-R()*b.h*.5,vx:(R()-.5)*.6,vy:-.3-R()*.5,s:1.2+R()*1.2,g:.01,t:now,l:500+R()*400});
      else if(d.hero==='Dolmen'&&every(140))nfxP.push({k:'du',c:'140,112,80',am:1.2,x:X+(R()-.5)*b.w*.8,y:gy-R()*b.h*.2,vx:(R()-.5)*.5,vy:-.15-R()*.25,s:(8+R()*8)*S*1.6,t:now,l:1100+R()*600});
      else if(d.hero==='Karai'&&every(260))nfxP.push({k:'du',c:'150,128,96',am:1,x:X+(R()-.5)*b.w,y:gy,vx:(R()-.5)*.5,vy:-.1-R()*.2,s:(6+R()*6)*S*1.6,t:now,l:900+R()*500});
      else if(d.hero==='Vespera'&&every(70))nfxP.push({k:'cp',c:R()<.6?'44,170,70':'120,230,100',a0:.5,add:false,x:X+(R()-.5)*b.w*.9,y:gy-b.h*(.05+R()*.3),vx:(R()-.5)*.4,vy:-.25-R()*.3,s:(7+R()*8)*S*1.5,t:now,l:1100+R()*700});
    }
  }
  if(nfxP.length>NFX_CAP)nfxP.splice(0,nfxP.length-NFX_CAP);
}
function defPose(d,now,k){   // fase 1: golpe no sprite da partida
  const t=now-d.t0,u=Math.min(1,t/DEF_SWAP),o={tx:0,ty:0,rot:0,sx:1,sy:1,f:'',art:t>=DEF_SWAP};
  const kk=1-u;o.tx=-d.d*10*k*Math.sin(Math.min(1,u*1.6)*Math.PI/2)+Math.sin(now/18)*3*k*kk;o.ty=-6*k*Math.sin(u*Math.PI);o.rot=-d.d*7*Math.sin(u*Math.PI)+Math.sin(now/30)*3*kk;
  o.sx=1+.05*Math.sin(u*Math.PI);o.sy=1-.07*Math.sin(u*Math.PI);
  const fl=Math.pow(kk,2);o.f='brightness('+(1+1.6*fl).toFixed(3)+') saturate('+(1-.5*u).toFixed(3)+')';
  return o;
}
function defDrawArt(tkey,d,now,cxPx,footPx,spriteW){   // posiciona a arte de derrota (img) no chão
  const im=defEl(tkey),art=DEF_ART[d.hero],src=DEF_IMG[d.hero];if(!im||!art||!src||!src.complete||!src.naturalWidth)return false;
  if(im.getAttribute('src')!==src.src)im.src=src.src;
  const t=now-d.t0-DEF_SWAP,W=spriteW*art.w,H=W*src.naturalHeight/src.naturalWidth;
  const e=Math.min(1,t/320),sq=Math.sin(Math.min(1,t/320)*Math.PI)*(1-e*.4);   // assenta: amassa e volta
  im.style.width=W.toFixed(1)+'px';im.style.height=H.toFixed(1)+'px';
  im.style.left=(cxPx-W/2).toFixed(1)+'px';im.style.top=(footPx-H*(1-art.sink)).toFixed(1)+'px';
  im.style.opacity=Math.min(1,t/120).toFixed(3);
  im.style.transform='scaleX('+(d.d<0?-1:1)+') scale('+(1+.06*sq).toFixed(3)+','+(1-.09*sq).toFixed(3)+')';
  im.style.filter='drop-shadow(0 6px 5px rgba(0,0,0,.45))';
  const hv=HERO_CV[tkey],zi=hv?getComputedStyle(hv).zIndex:'';if(zi&&im.style.zIndex!==zi)im.style.zIndex=zi;
  im.style.visibility='visible';return true;
}
function v46Reset(){HM.p=null;HM.e=null;LYS.p=null;LYS.e=null;try{defReset()}catch(_){}try{progMatchReset()}catch(_){}IMPX=[];nfxP=[];nfxI=[];surrenderSide='';try{closeSurrender()}catch(_){}try{killReset()}catch(_){}WD.sig='';WD.aiTries=0;ISL=null}
function v46Enter(){
  setTimeout(()=>{try{
    const mine=[].concat(HERO_FILES[hero]||[],HERO_FILES[enemyHero]||[]),miss=[...DIAG.missing].filter(f=>mine.some(m=>f.endsWith(m)));
    if(miss.length)showToast('\u26A0 Arquivo ausente: '+miss.join(', '),7000);
  }catch(_){}},2600);
}
function v46Audit(){   // testa de verdade se cada arquivo dos personagens existe
  try{
    const seen=new Set();
    for(const h of Object.keys(HERO_FILES))for(const f of HERO_FILES[h]){
      if(seen.has(f))continue;seen.add(f);const im=new Image();im.onerror=()=>{DIAG.missing.add('imagens/'+f)};im.src='imagens/'+f;
    }
  }catch(_){}
}
setTimeout(v46Audit,2500);
hardenAll();
try{new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n.tagName==='IMG')hardenImg(n);else if(n.querySelectorAll)n.querySelectorAll('img').forEach(hardenImg)}}).observe(document.body,{childList:true,subtree:true})}catch(_){}
for(const im of [skinVespera,vesperaWalk,battleBg,skyImg,dolmenWalk,karaiWalk,bombImg].concat(Object.values(PROJ_IMG),Object.values(itemImg),Object.values(animImg)))hardenImg(im);
if(/[?&]diag(=|&|$)/.test(location.search)){setTimeout(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;left:8px;bottom:8px;z-index:3000;max-width:92vw;max-height:40vh;overflow:auto;padding:8px 10px;border-radius:10px;background:rgba(4,10,20,.92);border:1px solid #67e8f9;color:#cfe;font:12px/1.4 Arial';
  const upd=()=>{d.textContent='V46 diag · arquivos ausentes: '+([...DIAG.missing].join(', ')||'nenhum')+' · erros: '+(DIAG.errs.join(' | ')||'nenhum')+' · PERF '+PERF.k+' ('+PERF.ema.toFixed(0)+' ms)'};upd();setInterval(upd,1000);document.body.appendChild(d)},3000)}



// ===================================================================================================================
// V73: LOBBY. Dados em PROG (localStorage 'fb_progresso'): name, fav, coins, gems (reservados), heroes{mp,g,w,b}, read[] (comunicados lidos)
// COMUNICADOS: edite esta lista para mandar comunicados oficiais (id único; o mais novo primeiro).
// ===================================================================================================================
const COMUNICADOS=[
  {id:'v73-lobby',data:'10/12/2026',de:'Equipe Frontline',titulo:'Bem-vindo ao novo Lobby!',texto:['Agora sua patente, seu XP e seu histórico de vitórias ficam sempre à vista.','No Quartel do Herói você acompanha a MAESTRIA de cada personagem: ela sobe jogando com ele (mesmo ganho do XP da conta).']},
  {id:'ranqueado-t1',data:'10/12/2026',de:'Equipe Frontline',titulo:'Temporada 1 do Ranqueado',texto:['O modo Ranqueado, valendo ELO, está em preparação.','Enquanto isso, treine contra a IA e jogue o Online casual para subir de patente.']},
  {id:'notas-v72',data:'09/12/2026',de:'Atualização',titulo:'Notas da versão V72',texto:['O Aventureiro pilota a Véspera com movimentos mais suaves.','A IA agora fica parada para atacar e só se move quando está em risco.']}
];
const LB_HEROES=['Vespera'];
// V75: nome e uma palavra de estilo por herói (aparece como "ATAQUE · MECÂNICO" sob o nome). A classe (Ataque/Defesa/Controle) vem de HERO_ROLE.
const LB_INFO={Vespera:{nm:'AVENTUREIRO',tag:'PILOTO UNIVERSAL'}};
const MAST_NEXT=[300,400,500,650,800,1000,1200,1500,1800];   // 10 níveis: Bronze I-III, Prata I-III, Ouro I-III, Mestre (total 8.150)
const MAST_T=[['BRONZE','#e3a36a','#7a4a22','linear-gradient(90deg,#c07a3f,#f0b47c)'],['PRATA','#f4f6f8','#5d6772','linear-gradient(90deg,#cbd5e1,#f8fafc)'],['OURO','#fff2a8','#b07d0a','linear-gradient(90deg,#f5b82e,#ffe58a)'],['MESTRE','#ffd0f0','#8a1238','linear-gradient(90deg,#ff5f8f,#ffd166)']];
function mastRank(mp){let i=0,base=0;while(i<MAST_NEXT.length&&mp>=base+MAST_NEXT[i]){base+=MAST_NEXT[i];i++}const max=i>=MAST_NEXT.length,t=Math.min(3,Math.floor(i/3));return{i,t,name:max?'MESTRE':MAST_T[t][0]+' '+PROG_ROM[i%3],into:mp-base,need:max?0:MAST_NEXT[i],max}}
const LB={idx:0,mode:'ai',mail:null,toastT:0};
const $lb=id=>document.getElementById(id);
function lbFmt(n){return(n||0).toLocaleString('pt-BR')}
function lbToast(t){const e=$lb('lbToast');e.textContent=t;e.classList.add('show');clearTimeout(LB.toastT);LB.toastT=setTimeout(()=>e.classList.remove('show'),1800)}
function lbFit(){const st=$lb('lbStage');if(!st)return;const k=Math.min(window.innerWidth/844,window.innerHeight/390);st.style.setProperty('--lbk',Math.max(.3,k).toFixed(4))}
function lbHeroStats(h){return PROG.heroes[h]||{mp:0,g:0,w:0,b:0}}
function lbMedalSvg(t,i,sfx){const T=MAST_T[t],rom=t===3?'★':PROG_ROM[i%3],id='lbmg'+t+(sfx||'');return '<svg viewBox="0 0 30 34" width="26" height="30"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+T[1]+'"/><stop offset="1" stop-color="'+T[2]+'"/></linearGradient></defs><path d="M15 1l13 6v10c0 8-6 13-13 16C8 30 2 25 2 17V7z" fill="url(#'+id+')" stroke="#3a2306" stroke-width="1.5"/><text x="15" y="22" text-anchor="middle" font-size="12" font-family="Georgia" font-weight="900" fill="#2b2016">'+rom+'</text></svg>'}
function lbRenderHero(dir){
  const h=LB_HEROES[LB.idx],k=heroKey(h),inf=LB_INFO[h],st=lbHeroStats(h),m=mastRank(st.mp),cs=CHARACTER_STATS[h]||{attack:5,defense:5},sp=SPECIAL_INFO[h],role=(HERO_ROLE[h]||'').toUpperCase(),fav=PROG.fav===h;
  const img=$lb('lbQHero');img.src='imagens/aventureiro_card.png';img.style.setProperty('--dx',(dir||0)*24+'px');img.classList.remove('swap');if(dir){void img.offsetWidth;img.classList.add('swap')}
  $lb('lbQName').textContent=inf.nm;$lb('lbQFav').style.display=fav?'':'none';
  $lb('lbQSub').textContent='PILOTO UNIVERSAL · VÉSPERA';
  $lb('lbMedalS').innerHTML=lbMedalSvg(m.t,m.i,'s');$lb('lbPillTx').textContent='MAESTRIA '+m.name;
  $lb('lbDots').innerHTML=LB_HEROES.map((x,i)=>'<i class="'+(i===LB.idx?'on ':'')+(x===PROG.fav?'fav':'')+'"></i>').join('');
  // janela de detalhes
  $lb('lbDName').textContent=inf.nm;$lb('lbDSub').textContent='PILOTO UNIVERSAL · VÉSPERA';
  $lb('lbMedal').innerHTML=lbMedalSvg(m.t,m.i,'d');$lb('lbMName').textContent='MAESTRIA '+m.name;
  $lb('lbMFill').style.setProperty('--mc',MAST_T[m.t][3]);$lb('lbMFill').style.width=(m.max?100:m.into/m.need*100)+'%';
  $lb('lbMTxt').textContent=m.max?'Maestria máxima · '+lbFmt(st.mp)+' pontos':lbFmt(m.into)+' / '+lbFmt(m.need)+' pontos de maestria';
  $lb('lbHG').textContent=st.g;$lb('lbHW').textContent=st.w;$lb('lbHP').textContent=st.g?Math.round(st.w/st.g*100)+'%':'–';$lb('lbHB').textContent=st.b||0;
  $lb('lbAtk').style.width=cs.attack*10+'%';$lb('lbAtkV').textContent=cs.attack;$lb('lbDef').style.width=cs.defense*10+'%';$lb('lbDefV').textContent=cs.defense;{let mv=0;try{mv=heroMovePts(h)}catch(_){}$lb('lbMov').style.width=mv*10+'%';$lb('lbMovV').textContent=mv}
  $lb('lbSpIc').src='imagens/ic_especial_'+k+'.png';$lb('lbSpN').textContent=sp?sp.nm.toUpperCase():'';$lb('lbSpD').textContent=sp?sp.ds():'';
  const fb=$lb('lbFavBtn');fb.classList.toggle('on',fav);fb.textContent=fav?'★ FAVORITO':'☆ DEFINIR FAVORITO';
}
function lbRender(){
  lbFit();const r=progRank(PROG.xp);
  $lb('lbName').textContent=PROG.name||'Jogador';$lb('lbRank').textContent=r.name.toUpperCase();progBadge($lb('lbRkBadge'),r,false);
  $lb('lbXpFill').style.width=(r.max?100:r.into/r.need*100)+'%';$lb('lbXpTxt').textContent=r.max?lbFmt(PROG.xp)+' XP':lbFmt(r.into)+' / '+lbFmt(r.need)+' XP';
  $lb('lbAv').src='imagens/av_vespera.png';
  $lb('lbCoins').textContent=lbFmt(PROG.coins);$lb('lbGems').textContent=lbFmt(PROG.gems);
  const L=Math.max(0,PROG.games-PROG.wins);$lb('lbG').textContent=PROG.games;$lb('lbW').textContent=PROG.wins;$lb('lbL').textContent=L;$lb('lbR').textContent=PROG.games?Math.round(PROG.wins/PROG.games*100)+'%':'–';
  progBadge($lb('lbSBadge'),r,true);$lb('lbSRk').textContent=r.name.toUpperCase();$lb('lbSXp').textContent=lbFmt(PROG.xp)+' XP no total';
  const un=COMUNICADOS.filter(c=>PROG.read.indexOf(c.id)<0).length,b=$lb('lbMailBadge');b.textContent=un;b.classList.toggle('zero',!un);
  lbRenderHero(0);lbRenderMode();
  if(!PROG.name)lbOpen('lbWelcome');
}
function lbRenderMode(){
  document.querySelectorAll('#lobby .lbMode').forEach(e=>{const sel=e.dataset.mode===LB.mode,t=e.querySelector('.tag');e.classList.toggle('sel',sel);
    if(t){if(sel){t.className='tag tSel';t.textContent='✓ SELECIONADO'}else if(e.dataset.ttxt){t.className='tag '+e.dataset.tcls;t.innerHTML=e.dataset.ttxt}else{t.className='tag';t.textContent=''}}});
}
function lbOpen(id){$lb(id).classList.add('show');if(id==='lbMail')lbRenderMail();if(id==='lbCfg'){$lb('lbNameIn').value=PROG.name||'';$lb('lbNameMsg').textContent='';$lb('lbVerTxt').textContent=NET_CFG.ver}if(id==='lbWelcome')setTimeout(()=>$lb('lbNameIn2').focus(),50)}
function lbClose(id){$lb(id).classList.remove('show')}
function lbRenderMail(){
  if(!LB.mail&&COMUNICADOS.length)LB.mail=(COMUNICADOS.find(c=>PROG.read.indexOf(c.id)<0)||COMUNICADOS[0]).id;
  const c=COMUNICADOS.find(x=>x.id===LB.mail);if(c&&PROG.read.indexOf(c.id)<0){PROG.read.push(c.id);progSave()}
  $lb('lbMList').innerHTML=COMUNICADOS.map(x=>'<button type="button" class="lbMi'+(PROG.read.indexOf(x.id)<0?' new':'')+(x.id===LB.mail?' on':'')+'" data-id="'+x.id+'">'+lbEsc(x.titulo)+'<small>'+lbEsc(x.data)+' · '+lbEsc(x.de)+'</small></button>').join('');
  $lb('lbMRead').innerHTML=c?'<h4>'+lbEsc(c.titulo)+'</h4><div class="d">'+lbEsc(c.de.toUpperCase())+' · '+lbEsc(c.data)+'</div>'+c.texto.map(p=>'<p>'+lbEsc(p)+'</p>').join(''):'<p>Nenhum comunicado.</p>';
  const un=COMUNICADOS.filter(x=>PROG.read.indexOf(x.id)<0).length;$lb('lbMailCount').textContent=un?un+(un>1?' NÃO LIDOS':' NÃO LIDO'):'TUDO LIDO';
  const b=$lb('lbMailBadge');b.textContent=un;b.classList.toggle('zero',!un);
}
function lbEsc(t){return String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function lbSaveName(inp,msg,after){const v=$lb(inp).value.replace(/\s+/g,' ').trim();if(v.length<2){$lb(msg).textContent='Use de 2 a 16 caracteres.';return}PROG.name=v.slice(0,16);progSave();after();lbRender()}
function lbPlay(){
  if(LB.mode==='ranked'){lbToast('Ranqueado chega em breve');return}
  if(LB.mode==='boss'){lbToast('Grande Chefe chega em breve');return}
  chooseMode(LB.mode==='online'?'online':'ai');
  try{document.querySelectorAll('#selection .heroCard').forEach(c=>c.classList.toggle('lbFavCard',c.classList.contains(heroKey(PROG.fav||'Kaelen'))))}catch(_){}
}
(function lbInit(){
  if(!$lb('lobby'))return;
  window.addEventListener('resize',lbFit);window.addEventListener('orientationchange',()=>setTimeout(lbFit,200));
  LB.idx=0;
  const go=d=>{LB.idx=(LB.idx+(d>0?1:LB_HEROES.length-1))%LB_HEROES.length;lbRenderHero(d)};
  $lb('lbPrev').addEventListener('click',()=>go(-1));
  $lb('lbNextH').addEventListener('click',()=>go(1));
  let sx=null;const qs=$lb('lbHeroWrap');
  qs.addEventListener('pointerdown',e=>{sx=e.clientX});qs.addEventListener('pointerup',e=>{if(sx===null)return;const d=e.clientX-sx;sx=null;if(Math.abs(d)>30)go(d<0?1:-1)});
  $lb('lbFavBtn').addEventListener('click',()=>{PROG.fav=LB_HEROES[LB.idx];progSave();lbRender();lbToast(LB_INFO[PROG.fav].nm+' é o seu favorito')});
  qs.addEventListener('dblclick',()=>$lb('lbFavBtn').click());
  $lb('lbDetBtn').addEventListener('click',()=>lbOpen('lbDet'));
  $lb('lbStatsBtn').addEventListener('click',()=>lbOpen('lbStatsOv'));
  document.querySelectorAll('#lobby .lbMode').forEach(e=>{const pick=()=>{if(e.dataset.mode==='ranked'){lbToast('Ranqueado chega em breve');return}if(e.dataset.mode==='boss'){lbToast('Grande Chefe chega em breve');return}LB.mode=e.dataset.mode;lbRenderMode()};
    e.addEventListener('click',pick);e.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();pick()}})});
  $lb('lbPlay').addEventListener('click',lbPlay);
  $lb('lbMailBtn').addEventListener('click',()=>lbOpen('lbMail'));
  $lb('lbCfgBtn').addEventListener('click',()=>lbOpen('lbCfg'));
  $lb('lbPlayer').addEventListener('click',()=>lbOpen('lbCfg'));
  document.querySelectorAll('#lobby [data-soon]').forEach(e=>e.addEventListener('click',()=>lbToast(e.dataset.soon+' em breve')));
  document.querySelectorAll('#lobby [data-close]').forEach(b=>b.addEventListener('click',()=>lbClose(b.dataset.close)));
  document.querySelectorAll('#lobby .lbOv').forEach(o=>o.addEventListener('click',e=>{if(e.target===o&&o.id!=='lbWelcome')lbClose(o.id)}));
  $lb('lbMList').addEventListener('click',e=>{const b=e.target.closest('.lbMi');if(b){LB.mail=b.dataset.id;lbRenderMail()}});
  $lb('lbNameOk').addEventListener('click',()=>lbSaveName('lbNameIn','lbNameMsg',()=>{lbClose('lbCfg');lbToast('Nome salvo')}));
  $lb('lbNameIn').addEventListener('keydown',e=>{if(e.key==='Enter')$lb('lbNameOk').click()});
  $lb('lbNameOk2').addEventListener('click',()=>lbSaveName('lbNameIn2','lbNameMsg2',()=>lbClose('lbWelcome')));
  $lb('lbNameIn2').addEventListener('keydown',e=>{if(e.key==='Enter')$lb('lbNameOk2').click()});
  $lb('lbSndBtn').addEventListener('click',()=>{lbClose('lbCfg');const m=document.getElementById('menuSnd');if(m)m.click()});
  new MutationObserver(()=>{const on=!modeScreen.classList.contains('hidden');document.body.classList.toggle('lbOn',on);if(on)lbRender()}).observe(modeScreen,{attributes:true,attributeFilter:['class']});
  if(!modeScreen.classList.contains('hidden')){document.body.classList.add('lbOn');lbRender()}
})();
   // V67: patente na tela inicial
// ===================================================================================================================
// V83: ECONOMIA (ouro), LOJA DE MOLDURAS, CONTA (login anônimo + e-mail), QUEDA DE CONEXÃO (10 s), PÓS-BATALHA e REVANCHE
// ===================================================================================================================
// ----- regra do ouro (o valor que vale é o do servidor: função fb_award no Supabase; aqui é só para mostrar e para o modo local) -----
const ECON={win:100,loss:40,quit:-20,ai:0};   // ai = ouro por partida contra a IA (0 = treino não dá ouro)
const FRAMES=[   // hole = raio do furo da moldura em relação à metade do lado da imagem (a moldura é desenhada maior que o avatar)
  {id:'bronze',nm:'Bronze',price:1000,hole:.626,c:'#e0975a'},
  {id:'prata',nm:'Prata',price:5000,hole:.628,c:'#dfe6ee'},
  {id:'ouro',nm:'Ouro',price:20000,hole:.630,c:'#ffd24a'},
  {id:'diamante',nm:'Diamante',price:50000,hole:.588,c:'#7fe3ff'},
  {id:'lendario',nm:'Lendário',price:100000,hole:.537,c:'#c58bff'}];
const frameOf=id=>FRAMES.find(f=>f.id===id)||null;
if(!Array.isArray(PROG.frames))PROG.frames=[];if(typeof PROG.frame!=='string')PROG.frame='';
function avFrameSet(host,id){   // põe/tira a moldura sobre um avatar redondo (host = elemento do avatar, com position:relative)
  if(!host)return;let im=host.querySelector(':scope>.avFr');const f=frameOf(id);
  if(!f){if(im)im.remove();host.classList.remove('hasFr');return}
  host.classList.add('hasFr');
  if(!im){im=document.createElement('img');im.className='avFr';im.alt='';host.appendChild(im)}
  const src='imagens/moldura_'+f.id+'.png';if(!im.src.endsWith(src))im.src=src;im.style.width=(100/(f.hole*.97)).toFixed(1)+'%';
}
function coinFmt(n){return(n|0).toLocaleString('pt-BR')}
// ===================================================================================================================
// CONTA: Supabase Auth. Ao abrir o jogo entra sozinho numa conta anônima; o jogador pode cadastrar e-mail (a conta vira permanente com o mesmo progresso).
// Ouro e compras são calculados NO SERVIDOR (funções do banco, arquivo supabase_v83.sql). Se o servidor ainda não estiver configurado, o jogo usa o modo local.
// ===================================================================================================================
const ACC={sb:null,user:null,server:false,ready:false,err:'',recovery:false};
function accRedirect(){return location.origin+location.pathname}
function accClient(){
  if(ACC.sb)return ACC.sb;
  ACC.sb=window.supabase.createClient(NET_CFG.url,NET_CFG.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'fb-auth'}});
  ACC.sb.auth.onAuthStateChange((ev,ses)=>{ACC.user=(ses&&ses.user)||null;if(ev==='PASSWORD_RECOVERY'){ACC.recovery=true;setTimeout(()=>accOpen(),300)}accRenderWin()});
  return ACC.sb;
}
async function accInit(){
  try{
    await netLoadLib();const sb=accClient();
    let ses=(await sb.auth.getSession()).data.session;
    if(!ses){const r=await sb.auth.signInAnonymously();if(r.error)throw r.error;ses=r.data.session}
    ACC.user=ses.user;await accPull();
  }catch(e){ACC.server=false;ACC.err=(e&&e.message)||String(e);logErr('conta',e)}
  ACC.ready=true;accPendingAbandon();accRenderWin();lbEconRefresh();
}
async function accPull(){
  let r=await ACC.sb.rpc('fb_get_profile',{p_name:PROG.name||''});
  if(r.error){ACC.server=false;ACC.err=r.error.message;netLog('perfil: '+r.error.message);return}
  let d=r.data||{};
  if(!d.migrated){   // V84: primeira vez desta conta no servidor: leva o XP/maestria deste aparelho UMA vez (o servidor limita os valores)
    let mig=false;try{mig=localStorage.getItem('fb_mig')==='1'}catch(_){}
    const hs={};if(!mig)for(const k in (PROG.heroes||{})){const h=PROG.heroes[k]||{};hs[k]={mp:h.mp|0,g:h.g|0,w:h.w|0,b:h.b|0}}
    const m=await ACC.sb.rpc('fb_migrate',{p_xp:mig?0:(PROG.xp|0),p_games:mig?0:(PROG.games|0),p_wins:mig?0:(PROG.wins|0),p_heroes:hs});
    if(m.error)netLog('migração: '+m.error.message);else{try{localStorage.setItem('fb_mig','1')}catch(_){}d=m.data||d}
  }
  ACC.server=true;ACC.err='';
  PROG.coins=d.coins|0;PROG.frames=Array.isArray(d.frames)?d.frames:[];PROG.frame=d.frame||'';if(d.name&&!PROG.name)PROG.name=d.name;
  PROG.xp=d.xp|0;PROG.games=d.games|0;PROG.wins=d.wins|0;PROG.heroes=(d.heroes&&typeof d.heroes==='object')?d.heroes:{};
  progSave();lbEconRefresh();try{if(document.getElementById('lobby'))lbRender()}catch(_){}
}
async function accRpc(fn,args){if(!ACC.server||!ACC.sb)return null;const r=await ACC.sb.rpc(fn,args||{});if(r.error)throw r.error;return r.data}
// ----- V84: UMA chamada ao servidor por partida registra XP da patente, maestria, histórico e ouro -----
let AWARD_P=null;
function econLocal(res,mode,active){if(mode==='ai')return ECON.ai;if(res==='surrender'||res==='abandon')return ECON.quit;if(res==='dc'||!active)return 0;return res==='win'?ECON.win:ECON.loss}
function accApply(d,hr){
  if(!d)return;PROG.coins=d.coins|0;if(typeof d.xp==='number'){PROG.xp=d.xp;PROG.games=d.games|0;PROG.wins=d.wins|0}
  if(hr&&d.hero)PROG.heroes[hr]={mp:d.hero.mp|0,g:d.hero.g|0,w:d.hero.w|0,b:d.hero.b|0};progSave();
}
function accReport(res,mode,hr,active,best){   // res: win | loss | surrender | dc | abandon · mode: pvp | ai
  liveSet(false);
  const gold=econLocal(res,mode,active);
  if(!ACC.server){PROG.coins=Math.max(0,(PROG.coins|0)+gold);progSave();lbEconRefresh();return Promise.resolve({server:false,gold,note:''})}
  return accRpc('fb_award',{p_result:res,p_mode:mode,p_hero:hr||'',p_active:!!active,p_best:Math.max(0,Math.round(best||0))})
    .then(d=>{accApply(d,hr);lbEconRefresh();return{server:true,gold:d.gold|0,xp:d.xp_gained|0,mp:d.mp_gained|0,note:d.note||''}})
    .catch(e=>{logErr('award',e);return{server:false,failed:true,gold:0,note:'Servidor indisponível: o resultado não foi registrado'}});
}
// ----- abandono: marca a partida online em andamento; se o jogo fechar no meio, o castigo (-20) é aplicado na próxima abertura -----
function liveSet(on){try{if(on)localStorage.setItem('fb_live',String(Date.now()));else localStorage.removeItem('fb_live')}catch(_){}}
function accPendingAbandon(){let t=0;try{t=+localStorage.getItem('fb_live')||0}catch(_){}if(!t)return;liveSet(false);accReport('abandon','pvp','',true,0).then(r=>{if(r.gold<0)setTimeout(()=>lbToast('Partida online abandonada: '+r.gold+' de ouro'),1200)})}
function econAbandonNow(){accReport('abandon','pvp','',true,0)}
// ----- ouro no fim da partida -----
function econAward(win){
  const row=document.getElementById('peGold');if(!row)return;
  const val=document.getElementById('peGoldV'),why=document.getElementById('peGoldW');val.textContent='+0';val.className='';why.textContent='registrando...';
  (AWARD_P||Promise.resolve({gold:0,note:''})).then(r=>{let n=r.note;
    if(!n){if(!online)n=ECON.ai?'':'Treino contra a IA não dá ouro';else if(NET.woSelf)n='Conexão perdida: sem ouro';else if(surrenderSide===progMe())n='Rendição';else if(!r.gold)n='Sem ouro: participação insuficiente';else if(NET.wo)n='Vitória por W.O.'}
    peGoldShow(r.gold|0,n)});
}
function peGoldShow(g,note){
  const val=document.getElementById('peGoldV'),why=document.getElementById('peGoldW');if(!val)return;
  why.textContent=note||'';val.className=g<0?'neg':(g===0?'zero':'');
  const t0=performance.now(),dur=Math.min(1200,300+Math.abs(g)*6);
  const step=()=>{const u=Math.min(1,(performance.now()-t0)/dur),v=Math.round(g*(1-Math.pow(1-u,3)));val.textContent=(g<0?'':'+')+coinFmt(v);if(u<1)requestAnimationFrame(step)};step();
}
// ===================================================================================================================
// PÓS-BATALHA: título, os dois heróis (vencedor com a arte normal, derrotado com a arte de derrota), XP, ouro, REVANCHE e SAIR
// ===================================================================================================================
(function peBuild(){
  const ov=endOverlay;if(!ov||document.getElementById('peHead'))return;
  const head=document.createElement('div');head.id='peHead';head.className='peHead';head.innerHTML='<div class="peTitle" id="peTitle">VITÓRIA</div>';
  const row=document.createElement('div');row.className='peHeroes';
  row.innerHTML='<div class="peH" id="peL"><div class="peImg"><img alt=""></div><b></b><small></small></div><div class="peVs">VS</div><div class="peH r" id="peR"><div class="peImg"><img alt=""></div><b></b><small></small></div>';
  ov.insertBefore(row,ov.firstChild);ov.insertBefore(head,ov.firstChild);
  const rw=document.createElement('div');rw.className='peRw';const rk=document.getElementById('rkEnd');ov.insertBefore(rw,rk);rw.appendChild(rk);
  const gold=document.createElement('div');gold.id='peGold';gold.className='peGold';gold.innerHTML='<i class="peCoin">$</i><span id="peGoldV">+0</span><small id="peGoldW"></small>';rw.appendChild(gold);
  const gm=ov.querySelector('.rkGainM');if(gm)rw.appendChild(gm);
})();
function peRender(win,leftWon){
  const L=document.getElementById('peL'),R=document.getElementById('peR'),T=document.getElementById('peTitle');
  T.textContent=win?'VITÓRIA':'DERROTA';T.className='peTitle '+(win?'win':'lose');
  const nmL=online?(mySide==='player'?'VOCÊ':'OPONENTE'):'VOCÊ',nmR=online?(mySide==='enemy'?'VOCÊ':'OPONENTE'):'IA';
  const fill=(el,h,won,who)=>{const im=el.querySelector('img');im.src=won?stageOf(h):'imagens/derrota_'+heroKey(h)+'.png';el.classList.toggle('won',won);el.classList.toggle('lost',!won);
    el.querySelector('b').textContent=who+' · '+heroDisp(h).toUpperCase();el.querySelector('small').textContent=won?'VENCEDOR':'DERROTADO'};
  fill(L,hero,leftWon,nmL);fill(R,enemyHero,!leftWon,nmR);
}
// ===================================================================================================================
// QUEDA DE CONEXÃO (online): cada aparelho manda um "sinal de vida" a cada 1,5 s. Sem sinal do oponente por 3 s -> aguarda 10 s (relógio do turno parado).
// Se ele voltar, a partida continua (as ações que ele perdeu são reenviadas). Se não voltar: vitória por W.O. No máximo 3 quedas por partida.
// Se quem caiu fui EU (sem internet), o aviso muda; passados os 10 s eu perco a partida (sem ouro).
// ===================================================================================================================
const DC={on:false,who:'',t0:0,count:0,iv:0,last:0,el:null,WAIT:10000,SILENT:3000,MAX:3};
NET.sent=[];NET.lastHb=0;NET.wo=false;NET.woSelf=false;NET.peerFrame='';NET.rmMe=false;NET.rmPeer=false;NET.rmT=0;
function dcEl(){if(DC.el)return DC.el;const d=document.createElement('div');d.className='dcOv';d.innerHTML='<div class="dcBox"><div class="olSpin"></div><b id="dcTitle">Oponente desconectado</b><span id="dcTxt">Aguardando a reconexão...</span><div class="dcNum" id="dcNum">10</div></div>';
  (document.querySelector('#game .arena')||document.body).appendChild(d);DC.el=d;return d}
function myLinkOk(){try{if(navigator.onLine===false)return false;if(NET.ch&&NET.ch.state&&NET.ch.state!=='joined')return false;if(NET.sb&&NET.sb.realtime&&NET.sb.realtime.isConnected&&!NET.sb.realtime.isConnected())return false}catch(_){}return true}
function dcStart(who){
  if(gameOver||!online||!NET.battleOn)return;
  if(DC.on){if(DC.who!==who){DC.who=who;dcText()}return}
  DC.count++;if(DC.count>DC.MAX){dcExpire(who);return}
  DC.on=true;DC.who=who;DC.t0=performance.now();DC.last=DC.t0;dcEl().classList.add('show');dcText();
  try{resetAimUI()}catch(_){}
  clearInterval(DC.iv);DC.iv=setInterval(()=>{const n=performance.now();if(turnTimerHandle)turnDeadline+=n-DC.last;DC.last=n;
    const left=Math.max(0,Math.ceil((DC.WAIT-(n-DC.t0))/1000));const nm=document.getElementById('dcNum');if(nm)nm.textContent=left;if(n-DC.t0>=DC.WAIT)dcExpire(DC.who)},100);
}
function dcText(){const me=DC.who==='me';document.getElementById('dcTitle').textContent=me?'Sua conexão caiu':'Oponente desconectado';
  document.getElementById('dcTxt').textContent=me?'Tentando reconectar... Se não voltar a tempo, você perde a partida.':'Aguardando a reconexão. Se ele não voltar, você vence por W.O.'}
function dcStop(){clearInterval(DC.iv);DC.iv=0;DC.on=false;if(DC.el)DC.el.classList.remove('show')}
function dcResume(){if(!DC.on)return;const me=DC.who==='me';dcStop();showToast(me?'Conexão restabelecida!':'Oponente reconectado! A partida continua',2200);netResend()}
function dcExpire(who){
  dcStop();if(gameOver)return;
  const peerSide=mySide==='player'?'enemy':'player';
  if(who==='me'){NET.woSelf=true;surrenderSide=mySide}else{NET.wo=true;surrenderSide=peerSide}
  gameOver=true;stopTurnClock();clearTimeout(endTimer);endTimer=setTimeout(showEndScreen,250);
}
function netResend(){const list=NET.sent.slice();list.forEach((p,i)=>setTimeout(()=>{try{NET.ch&&NET.ch.send({type:'broadcast',event:'m',payload:p})}catch(_){}},60*i))}
setInterval(()=>{   // sinal de vida + vigia da conexão
  if(!online||!NET.ch||!NET.battleOn)return;
  try{NET.ch.send({type:'broadcast',event:'m',payload:{id:NET.id,t:'hb'}})}catch(_){}
  if(gameOver)return;
  const n=performance.now(),ok=myLinkOk(),silent=n-NET.lastHb>DC.SILENT;
  if(!ok)dcStart('me');else if(silent)dcStart('peer');else if(DC.on)dcResume();
},1500);
// ===================================================================================================================
// REVANCHE online: os dois precisam aceitar (15 s). Mesmos heróis, nova semente (novo mapa, itens e vento).
// ===================================================================================================================
function rmRequest(){
  if(NET.rmMe)return;if(!NET.hadPeer){endAgain.textContent='OPONENTE SAIU';endAgain.disabled=true;return}
  NET.rmMe=true;netSendRaw({t:'rm'});endAgain.textContent=NET.rmPeer?'INICIANDO...':'AGUARDANDO...';endAgain.disabled=true;
  clearTimeout(NET.rmT);NET.rmT=setTimeout(()=>{if(NET.rmMe&&!NET.rmPeer){endAgain.textContent='SEM RESPOSTA';showToast('O oponente não aceitou a revanche',2400)}},15000);
  rmCheck();
}
function rmRecv(){NET.rmPeer=true;if(!NET.rmMe){endAgain.textContent='ACEITAR REVANCHE';endAgain.classList.add('pulse')}rmCheck()}
function rmCheck(){
  if(!(NET.rmMe&&NET.rmPeer))return;clearTimeout(NET.rmT);
  if(NET.host){const seed=Math.floor(Math.random()*2147483646)+1;NET.started=true;netSendRaw({t:'go',seed,hh:NET.myHero,gh:NET.peerHero});rmGo(seed,NET.myHero,NET.peerHero)}
}
function rmGo(seed,hh,gh){NET.rmMe=false;NET.rmPeer=false;endAgain.classList.remove('pulse');hideEndScreen();sndStopAll();matchToken++;document.body.classList.remove('playing');game.classList.add('hidden');selection.classList.remove('hidden');netStart(seed,hh,gh)}
function rmPeerGone(){if(!endShown)return;endAgain.textContent='OPONENTE SAIU';endAgain.disabled=true;endAgain.classList.remove('pulse')}
// ===================================================================================================================
// LOBBY: loja de molduras e janela da conta
// ===================================================================================================================
function lbEconRefresh(){try{const c=document.getElementById('lbCoins');if(c)c.textContent=coinFmt(PROG.coins);const s=document.getElementById('lbShopCoins');if(s)s.textContent=coinFmt(PROG.coins);
  avFrameSet(document.querySelector('#lobby .lbAv'),PROG.frame);if(document.getElementById('lbShop')&&document.getElementById('lbShop').classList.contains('show'))shopRender()}catch(_){}}
(function lbV83(){
  const st=document.getElementById('lbStage');if(!st)return;
  const mk=(html)=>{const d=document.createElement('div');d.innerHTML=html;const el=d.firstElementChild;st.appendChild(el);return el};
  mk('<div class="lbOv" id="lbShop"><div class="lbShopBox lbBrass"><button type="button" class="lbClose" data-close="lbShop" aria-label="Fechar">✕</button>'
    +'<h2>LOJA <span class="lbShopBal"><i class="peCoin">$</i><b id="lbShopCoins">0</b></span></h2>'
    +'<div class="lbShopTabs"><button type="button" class="on">MOLDURAS</button><button type="button" data-soon="Títulos">TÍTULOS</button><button type="button" data-soon="Rastros de tiro">RASTROS</button><button type="button" data-soon="Skins">SKINS</button><button type="button" data-soon="Emojis">EMOJIS</button></div>'
    +'<div class="lbShopGrid" id="lbShopGrid"></div><div class="lbMsg lbShopMsg" id="lbShopMsg"></div></div></div>');
  mk('<div class="lbOv" id="lbAcc"><div class="lbCfgBox lbBrass lbAccBox"><button type="button" class="lbClose" data-close="lbAcc" aria-label="Fechar">✕</button>'
    +'<h2>CONTA</h2><div class="lbAccSt" id="lbAccSt"></div><div id="lbAccForm"></div><div class="lbMsg" id="lbAccMsg"></div></div></div>');
  for(const id of ['lbShop','lbAcc']){const o=document.getElementById(id);o.addEventListener('click',e=>{if(e.target===o)lbClose(id)});o.querySelector('[data-close]').addEventListener('click',()=>lbClose(id))}
  document.querySelectorAll('#lbShop [data-soon]').forEach(b=>b.addEventListener('click',()=>lbToast(b.dataset.soon+' chegam em breve')));
  const coin=document.getElementById('lbCoinBtn');if(coin)coin.addEventListener('click',()=>shopOpen());
  const cfgBox=document.querySelector('#lbCfg .lbCfgBox'),sb=document.getElementById('lbSndBtn');
  if(cfgBox&&sb){const r=document.createElement('div');r.className='lbRow';sb.parentNode.insertBefore(r,sb);r.appendChild(sb);const a=document.createElement('button');a.type='button';a.className='lbOk lbSnd';a.id='lbAccBtn';a.textContent='CONTA E LOGIN';r.appendChild(a);
    a.addEventListener('click',()=>{lbClose('lbCfg');accOpen()})}
  document.getElementById('lbShopGrid').addEventListener('click',e=>{const b=e.target.closest('button[data-fr]');if(b)shopAct(b.dataset.fr,b.dataset.act)});
  document.getElementById('lbAccForm').addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(b)accAct(b.dataset.a)});
})();
function shopOpen(){lbOpen('lbShop');document.getElementById('lbShopMsg').textContent=ACC.server?'':'Modo local: o ouro e as compras ficam só neste aparelho até o servidor ser configurado.';shopRender()}
function shopRender(){
  document.getElementById('lbShopCoins').textContent=coinFmt(PROG.coins);
  const av='imagens/av_'+heroKey(PROG.fav||'Kaelen')+'.png',owned=id=>PROG.frames.indexOf(id)>=0;
  let h='<div class="shCard'+(PROG.frame===''?' eq':'')+'"><div class="shPrev"><div class="shAv"><img src="'+av+'" alt=""></div></div><b>Sem moldura</b><small>Padrão</small>'
    +(PROG.frame===''?'<button type="button" class="shBtn eq" disabled>EM USO</button>':'<button type="button" class="shBtn" data-fr="" data-act="eq">USAR</button>')+'</div>';
  for(const f of FRAMES){const o=owned(f.id),eq=PROG.frame===f.id,can=(PROG.coins|0)>=f.price;
    h+='<div class="shCard'+(eq?' eq':'')+'" style="--fc:'+f.c+'"><div class="shPrev"><div class="shAv"><img src="'+av+'" alt=""><img class="avFr" src="imagens/moldura_'+f.id+'.png" alt="" style="width:'+(100/(f.hole*.97)).toFixed(1)+'%"></div></div>'
      +'<b>'+f.nm+'</b><small>Moldura</small>'
      +(eq?'<button type="button" class="shBtn eq" disabled>EM USO</button>':(o?'<button type="button" class="shBtn" data-fr="'+f.id+'" data-act="eq">USAR</button>'
        :'<button type="button" class="shBtn buy'+(can?'':' poor')+'" data-fr="'+f.id+'" data-act="buy"><i class="peCoin">$</i>'+coinFmt(f.price)+'</button>'))+'</div>'}
  document.getElementById('lbShopGrid').innerHTML=h;
}
async function shopAct(id,act){
  const msg=document.getElementById('lbShopMsg'),f=frameOf(id);
  try{
    if(act==='buy'){
      if(!f)return;if((PROG.coins|0)<f.price){msg.textContent='Ouro insuficiente: faltam '+coinFmt(f.price-(PROG.coins|0));return}
      msg.textContent='Comprando...';
      if(ACC.server){const d=await accRpc('fb_buy_frame',{p_frame:id});PROG.coins=d.coins|0;PROG.frames=d.frames||PROG.frames}
      else{PROG.coins-=f.price;if(PROG.frames.indexOf(id)<0)PROG.frames.push(id)}
      progSave();msg.textContent='Moldura '+f.nm+' comprada!';act='eq';
    }
    if(act==='eq'){
      if(ACC.server)await accRpc('fb_equip_frame',{p_frame:id});
      PROG.frame=id;progSave();if(!msg.textContent.endsWith('comprada!'))msg.textContent=id?'Moldura '+f.nm+' em uso':'Sem moldura';
    }
  }catch(e){msg.textContent='Não foi possível concluir: '+((e&&e.message)||e)}
  lbEconRefresh();shopRender();
}
function accOpen(){lbOpen('lbAcc');document.getElementById('lbAccMsg').textContent='';accRenderWin()}
function accRenderWin(){
  const stEl=document.getElementById('lbAccSt'),fm=document.getElementById('lbAccForm');if(!stEl||!fm)return;
  const u=ACC.user,anon=!u||u.is_anonymous,pend=u&&u.new_email,conf=u&&u.email&&u.email_confirmed_at;
  if(!ACC.ready){stEl.textContent='Conectando ao servidor...';fm.innerHTML='';return}
  if(!u){stEl.innerHTML='<b class="bad">Sem conta no servidor.</b> '+lbEsc(ACC.err?('('+ACC.err+') '):'')+'O jogo funciona no modo local. No painel do Supabase ative <i>Anonymous sign-ins</i> e <i>Email</i>.';
    fm.innerHTML='<button type="button" class="lbOk" data-a="retry">TENTAR DE NOVO</button>';return}
  const srv=ACC.server?'':' <span class="bad">· servidor de ouro não configurado (rode o supabase_v83.sql)</span>';
  if(ACC.recovery){stEl.innerHTML='Crie uma <b>nova senha</b> para '+lbEsc(u.email||'')+'.';fm.innerHTML='<div class="lbRow"><input id="accPw" type="password" placeholder="Nova senha (mín. 6)" autocomplete="new-password"><button type="button" class="lbOk" data-a="pw">SALVAR</button></div>';return}
  if(anon&&!pend){
    stEl.innerHTML='Conta <b>convidado</b> (salva no servidor, mas só neste aparelho).'+srv+'<br>Cadastre um e-mail para não perder o progresso e jogar em outro aparelho.';
    fm.innerHTML='<label class="lbLbl">CADASTRAR E-MAIL</label><div class="lbRow"><input id="accEm" type="email" placeholder="seu@email.com" autocomplete="email"><button type="button" class="lbOk" data-a="link">CADASTRAR</button></div>'
      +'<label class="lbLbl">JÁ TENHO CONTA</label><div class="lbRow"><input id="accEm2" type="email" placeholder="E-mail" autocomplete="username"><input id="accPw2" type="password" placeholder="Senha" autocomplete="current-password"><button type="button" class="lbOk" data-a="login">ENTRAR</button></div>'
      +'<button type="button" class="lbLink" data-a="forgot">Esqueci a senha</button>';return}
  if(pend){stEl.innerHTML='Confirme o e-mail <b>'+lbEsc(u.new_email)+'</b>: abra o link que enviamos e volte para o jogo.'+srv;
    fm.innerHTML='<div class="lbRow"><button type="button" class="lbOk" data-a="refresh">JÁ CONFIRMEI</button><button type="button" class="lbOk" data-a="link2">REENVIAR</button></div>';return}
  stEl.innerHTML='Conectado como <b>'+lbEsc(u.email||'')+'</b>'+(conf?' ✔':'')+srv;
  fm.innerHTML='<label class="lbLbl">SENHA (para entrar em outros aparelhos)</label><div class="lbRow"><input id="accPw" type="password" placeholder="Nova senha (mín. 6)" autocomplete="new-password"><button type="button" class="lbOk" data-a="pw">SALVAR SENHA</button></div>'
    +'<button type="button" class="lbOk lbSnd" data-a="logout">SAIR DA CONTA</button>';
}
async function accAct(a){
  const msg=document.getElementById('lbAccMsg'),v=id=>{const e=document.getElementById(id);return e?e.value.trim():''},sb=ACC.sb;
  const ok=t=>{msg.style.color='#86efac';msg.textContent=t},bad=t=>{msg.style.color='';msg.textContent=t};
  try{
    if(a==='retry'){bad('');ACC.ready=false;accRenderWin();await accInit();return}
    if(!sb)return bad('Servidor indisponível.');
    if(a==='link'||a==='link2'){const em=a==='link2'?(ACC.user&&ACC.user.new_email):v('accEm');if(!/^\S+@\S+\.\S+$/.test(em||''))return bad('Digite um e-mail válido.');
      const r=await sb.auth.updateUser({email:em},{emailRedirectTo:accRedirect()});if(r.error)throw r.error;ACC.user=r.data.user;ok('Enviamos um link para '+em+'. Abra e confirme; depois crie a senha aqui.');accRenderWin();return}
    if(a==='refresh'){const r=await sb.auth.refreshSession();if(r.error)throw r.error;ACC.user=(await sb.auth.getUser()).data.user;accRenderWin();ok(ACC.user&&!ACC.user.new_email?'E-mail confirmado!':'Ainda não confirmado.');return}
    if(a==='pw'){const pw=v('accPw');if(pw.length<6)return bad('A senha precisa de 6 caracteres ou mais.');const r=await sb.auth.updateUser({password:pw});if(r.error)throw r.error;ACC.recovery=false;ok('Senha salva!');accRenderWin();return}
    if(a==='login'){const em=v('accEm2'),pw=v('accPw2');if(!em||!pw)return bad('Digite e-mail e senha.');
      if(!confirm('Entrar em outra conta? O progresso desta conta convidado fica para trás.'))return;
      const r=await sb.auth.signInWithPassword({email:em,password:pw});if(r.error)throw r.error;ACC.user=r.data.user;await accPull();ok('Bem-vindo de volta!');accRenderWin();lbRender();return}
    if(a==='forgot'){const em=v('accEm2')||v('accEm');if(!/^\S+@\S+\.\S+$/.test(em))return bad('Digite seu e-mail no campo acima.');const r=await sb.auth.resetPasswordForEmail(em,{redirectTo:accRedirect()});if(r.error)throw r.error;ok('Enviamos um link para criar uma nova senha.');return}
    if(a==='logout'){if(!confirm('Sair da conta neste aparelho?'))return;await sb.auth.signOut();const r=await sb.auth.signInAnonymously();if(r.error)throw r.error;ACC.user=r.data.user;await accPull();ok('Você saiu. Agora está como convidado.');accRenderWin();lbRender();return}
  }catch(e){bad((e&&e.message)||String(e))}
}
// ===================================================================================================================
// ganchos nas funções que já existiam
// ===================================================================================================================
{const _e=enterBattleNow;enterBattleNow=function(){
  NET.wo=false;NET.woSelf=false;NET.rmMe=false;NET.rmPeer=false;DC.count=0;dcStop();NET.lastHb=performance.now();
  _e.apply(this,arguments);
  endAgain.textContent='REVANCHE';endAgain.disabled=false;endAgain.classList.remove('pulse');endChange.textContent='SAIR';endChange.style.display='';
  if(online)liveSet(true);
  try{const pl=document.getElementById('hudPAv'),en=document.getElementById('hudEAv'),me=online?mySide:'player';
    avFrameSet(pl&&pl.parentNode,me==='player'?PROG.frame:(online?NET.peerFrame:''));avFrameSet(en&&en.parentNode,me==='enemy'?PROG.frame:(online?NET.peerFrame:''))}catch(_){}
}}
{const _b=backSelect;backSelect=function(){if(online&&NET.battleOn&&!gameOver&&!game.classList.contains('hidden'))econAbandonNow();dcStop();return _b.apply(this,arguments)}}
{const _c=canAct;canAct=function(){return !DC.on&&_c.apply(this,arguments)}}
{const _lr=lbRender;lbRender=function(){_lr.apply(this,arguments);lbEconRefresh()}}
setTimeout(accInit,400);
