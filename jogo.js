
// V17: personagens 25% menores que na V16 (0.8 -> 0.6). Sprites, hitbox, mira, projéteis, efeitos de impacto, crateras e passada acompanham este valor.
const CHAR_SCALE=0.6;
const BATTLE_VIS=1.10;   // V105: piloto + montaria 10% maiores NA BATALHA (so o desenho, a barra de vida e os efeitos). Hitbox, passos, alcance e balanceamento NAO mudam. 1 = tamanho da V104
const AUTH={on:false,id:null,state:null,queue:[],busy:false,ready:false,sending:false,pending:null,lastCmd:null,test:false,bomb:false,evSeq:0,evFail:0,dump:[],poison:{player:0,enemy:0},begun:false,ended:false,mon:null,timeoutRev:0};   // P09F: estado do combate oficial (AUTH.on = false => jogo antigo intacto)
let online=false,mySide='player',turnNo=0,gameRng=Math.random;   // V33: online = partida em rede \| mySide = meu lado ('player' = J1 anfitrião, 'enemy' = J2 convidado) \| turnNo = número do turno \| gameRng = sorteios que mudam o jogo (vento, itens)
// V16: tamanho VISUAL dos efeitos de impacto do Ignarok (1 = como antes). Não altera o raio de dano.
const KAELEN_FX=1.3;
// V25: ÁREA DE IMPACTO do especial do Ignarok (px do jogo; a arena tem 900 de largura). Quem estiver a menos de KAELEN_SPECIAL_AREA do ponto da explosão leva o dano cheio. Antes: ~43. A bola de fogo da explosão tem ~140.
const KAELEN_SPECIAL_AREA=80;   // V121: raio de dano aprovado do especial do Ignarok (antes 100)
   // V40: antes 120
// V25: raio da CRATERA que o especial do Ignarok abre no chão (antes ~34). Se quiser só a área de dano, ponha 0 para voltar ao tamanho antigo.
const KAELEN_SPECIAL_CRATER=45;   // V121: cratera aprovada do especial do Ignarok (antes 50)
const NORMAL_CRATER_K=1.15;   // V106: raio de destruicao do ataque padrao +15%

const modeScreen=document.getElementById('modeScreen'),selection=document.getElementById('selection'),game=document.getElementById('game'),selectTitle=document.getElementById('selectTitle'),selectSub=document.getElementById('selectSub'),status=document.getElementById('status'),angle=document.getElementById('angle'),angleLabel=document.getElementById('angleLabel'),fire=document.getElementById('fire'),specialBtn=document.getElementById('specialBtn'),turnOverlay=document.getElementById('turnOverlay'),arenaTimer=document.getElementById('arenaTimer'),arenaWind=document.getElementById('arenaWind'),hudPName=document.getElementById('hudPName'),hudEName=document.getElementById('hudEName'),hudPhp=document.getElementById('hudPhp'),hudEhp=document.getElementById('hudEhp'),hudPFill=document.getElementById('hudPFill'),hudEFill=document.getElementById('hudEFill'),mFire=document.getElementById('mFire'),mSpecial=document.getElementById('mSpecial'),mNormal=document.getElementById('mNormal'),normal=document.getElementById('normal'),domPlayer=document.getElementById('domPlayer'),domEnemy=document.getElementById('domEnemy');const hudPAv=document.getElementById('hudPAv'),hudEAv=document.getElementById('hudEAv'),arenaToast=document.getElementById('arenaToast'),icNormal=document.getElementById('icNormal'),icSpecial=document.getElementById('icSpecial'),mIcNormal=document.getElementById('mIcNormal'),mIcSpecial=document.getElementById('mIcSpecial'),spBadge=document.getElementById('spBadge'),mSpBadge=document.getElementById('mSpBadge');const cv=document.getElementById('cv'),cx=cv.getContext('2d');const battleBg=new Image();let groundImg=new Image();
// V88: PILOTO + MONTARIA. PIL = piloto de cada lado na partida ('m' ou 'f'); VEN_SHEET = folha única do Venex por piloto (8x4: repouso, mira, ataque, caminhada)
      const PIL={player:'m',enemy:'m'};function myPilot(){try{return PROG&&PROG.pilot==='f'?'f':'m'}catch(_){return 'm'}}function pilotOf(side){return PIL[side]==='f'?'f':'m'}
const ASSETS=[[battleBg,'imagens/cenario_kaelen_largo.jpg','cenário']];   // cenário inicial
let assetsReady=false,assetsPromise=null,assetFailures=[];
function loadImageAsset(img,src,label){return new Promise(resolve=>{img.onload=()=>resolve(true);img.onerror=()=>{assetFailures.push(label+' ('+src+')');resolve(false)};img.src=src;if(img.complete&&img.naturalWidth)resolve(true)})}
function preloadAssets(){if(assetsPromise)return assetsPromise;assetsPromise=Promise.all(ASSETS.map(a=>loadImageAsset(...a))).then(()=>{assetsReady=assetFailures.length===0;return assetsReady});return assetsPromise}
preloadAssets();let drawStarted=false;let turnDeadline=0,turnTimerHandle=0,turnIntro=false;
const CHARACTER_STATS={Ignarok:{attack:8,defense:5},Lithorn:{attack:4,defense:9},Venex:{attack:7,defense:6},Zephy:{attack:5,defense:4}};   // V99: Zephy 5/4 (ataque neutro: o especial causa 8 por raio = 40 no total; defesa baixa, em troca da mobilidade)   // V57: Ignarok 8/5, Lithorn 4/9, Venex 7/6
const HERO_ROLE={Ignarok:'Ataque',Lithorn:'Defesa',Venex:'Controle',Zephy:'Mobilidade'};   // V57: o rótulo no jogo acompanha o selo do card
// V57: MOVIMENTO. Passo (px por passo) = base * CHAR_SCALE/0.8. Pontos = passo / 1,5  ->  Lithorn 6 | Ignarok 7 | Venex 7
const HERO_STEP_BASE={Ignarok:14,Lithorn:12,Venex:14,Zephy:16};   // V99: Zephy 16 -> passo de 12 px = 8 pontos (a mais veloz)
const heroStepOld=h=>(HERO_STEP_BASE[h]||14)*CHAR_SCALE/0.8;   // V127: passo ANTIGO (só para manter a cadência visual das pernas)
const heroStepPx=h=>{try{return FBRegras.stepPx(FBRegras.MOUNTS[h].mov)}catch(_){return heroStepOld(h)}};   // V127/V128: passo = 5 + 0,12 x MOV
// ===== V23: medidas dos novos desenhos de batalha (unidades do jogo, antes de multiplicar por CHAR_SCALE) =====
// w/h = tamanho da imagem | pb = margem transparente embaixo | art = lado para onde o DESENHO original olha (1 = direita, -1 = esquerda)
// muz = [para a FRENTE, altura] da boca do canhão / ferrão: é de onde o tiro sai
// hit = retângulos de acerto [x, y, largura, altura] no sistema do desenho original (espelhados quando o personagem olha para o outro lado)
const SPR={"Ignarok": {w:171,h:113,pb:1.73,art:1,muz:[54.8,49.4],hit:[[-86,-106,171,113]]}};   // V91: Ignarok (tanque)
SPR.Lithorn={"w": 186, "h": 100, "pb": 1.96, "art": 1, "muz": [44.4, 72.7], "hit": [[-93, -93, 186, 100]], "feet": [[-68,-2],[-30,-2],[28,-2],[62,-2]]};   // V92: Lithorn. feet = 4 patas (para a poeira dos passos)
SPR.Venex={w:137,h:128,pb:1.40,art:1,muz:[-9.8,88.1],hit:[[-68,-122,137,128]]};   // V88: Venex
// V94: geometria própria do piloto masculino da Ignarok (folha nova, quadro 338x278). Os outros casos usam SPR.
const SPR_P={'Venex/m':{w:210.0,h:173.0,pb:1.37,art:1,muz:[-2.7,103.2],hit:[[-87.0,-126.6,121,133]]},'Venex/f':{w:219.0,h:182.0,pb:1.37,art:1,muz:[-0.7,133.7],hit:[[-98.5,-158.6,131,159]]},'Lithorn/m':{w:172.0,h:160.0,pb:1.22,art:1,muz:[54.4,117.4],hit:[[-49.0,-128.8,117,135]],feet:[[-41.0,-2],[-21.2,-2],[6.3,-2],[26.3,-2]]},'Lithorn/f':{w:169.0,h:140.0,pb:1.22,art:1,muz:[54.5,98.1],hit:[[-49.5,-127.8,117,134]],feet:[[-40.9,-2],[-22.3,-2],[5.4,-2],[23.7,-2]]},'Ignarok/f':{w:154.0,h:128.0,pb:1.72,art:1,muz:[45.3,73.8],hit:[[-54.0,-107.3,112,114]]},'Ignarok/m':{w:145.0,h:120.0,pb:1.73,art:1,muz:[40.8,68.7],hit:[[-54.5,-110.3,113,117]]}};
SPR_P['Zephy/m']={w:192.0,h:113.5,pb:-5.4,art:1,muz:[64.0, 75.6],hit:[[-68.4,-102.6,145,93.7]]};   // V102: quadro achatado em 0.86 (a folha do masculino esta esticada na vertical) para igualar o feminino
SPR_P['Zephy/f']={w:192.0,h:132.0,pb:-4.0,art:1,muz:[60.4, 73.6],hit:[[-68.4,-102.6,145,93.7]]};SPR.Zephy=SPR_P['Zephy/m'];   // V99: Zephy (quadro 480x330 = 192x132 un.; muz = boca do canhao na pose de ataque, canhao a 30 graus; flutua 10 un. acima do apoio)
function sprOf(name,side){return(side&&SPR_P[name+'/'+pilotOf(side)])||SPR[name]||SPR.Ignarok}
// MP08: geometria histórica mantida para o motor V1; nenhuma folha antiga é carregada.
SPR_P['Ignarok/f']={w:142.1,h:108.8,pb:1.99,art:1,muz:[62.4, 51.0],hit:[[-54.5,-110.3,113,117]]};
SPR_P['Venex/f']={w:156.2,h:160.0,pb:16.53,art:1,muz:[42.8,70.6],hit:[[-87.0,-126.6,121,133]]};
SPR_P['Zephy/f']={w:160.1,h:102.8,pb:-3.8,art:1,muz:[68.1,57.2],hit:[[-68.4,-102.6,145,93.7]]};
SPR_P['Lithorn/f']={w:180.6,h:147.3,pb:10.7,art:1,muz:[58.4,93.1],hit:[[-87,-119,177,123]],feet:[[-61,-2],[-31,-2],[2.3,-2],[37.3,-2]]};
// V93: montarias (identificador interno -> prefixo de arquivos e nome exibido)
function heroKey(h){return h==='Lithorn'?'dolmen':(h==='Venex'?'vespera':(h==='Zephy'?'zephyron':'kaelen'))}   // ícones dos ataques (ic_normal_/ic_especial_)
function heroDisp(h){return h==='Venex'?'Venex':(h==='Ignarok'?'Ignarok':(h==='Lithorn'?'Lithorn':(h==='Zephy'?'Zephy':h)))}
function stageOf(h,side,pilot){const name=side&&fbCryonSide(side)?'Cryon':h;return 'imagens/modular/cards/'+(['Ignarok','Lithorn','Venex','Zephy','Cryon'].includes(name)?name:'Ignarok').toLowerCase()+'_'+(pilot||(side?pilotOf(side):myPilot()))+'.png'}
function muzOff(name,side){if(name==='Zephy'&&fbZephyActive(side))return{dx:FB_ZEPHY_GEO.dx,dy:FB_ZEPHY_GEO.dy};if(name==='Lithorn'&&fbCryonActive(side))return{dx:FB_CRYON_GEO.dx,dy:FB_CRYON_GEO.dy};if(name==='Lithorn'&&fbLithornActive(side))return{dx:FB_LITHORN_GEO.dx,dy:FB_LITHORN_GEO.dy};if(name==='Ignarok'&&fbIgnarokActive(side))return{dx:FB_IGNAROK_GEO.dx,dy:FB_IGNAROK_GEO.dy};if(name==='Venex'&&fbVenexActive(side))return{dx:FB_VENEX_GEO.dx,dy:FB_VENEX_GEO.dy};const m=sprOf(name,side).muz;return{dx:m[0]*CHAR_SCALE*BATTLE_VIS,dy:m[1]*CHAR_SCALE*BATTLE_VIS}}   // V105: a boca do canhao acompanha o desenho 10% maior
document.addEventListener('contextmenu',e=>{if(document.body.classList.contains('playing'))e.preventDefault()});
let shotEventId=0,lastSpecialAward={player:-1,enemy:-1};
let debrisFx=[],dustFx=[],debrisLast=0;   // V29: fragmentos e poeira da destruição do cenário
/* Frontline: Ballistics — REGRAS APROVADAS (etapa 1)
 * Módulo PURO: não lê nem altera o jogo. Espelha as funções fb_math do Supabase (dano, defesa, acerto, altura, bomba, cura, energia, passo, maestria).
 * Arredondamento: Math.round (igual ao round() do Postgres para valores positivos).
 * Nomes dos heróis (V116): Ignarok | Lithorn | Venex | Zephy. Mesmo nome no jogo, no código e (após a migração) no banco.
 */
(function (root) {
  'use strict';

  // ---- Regras (iguais ao rules_snapshot das partidas oficiais) ----
  const RULES = {
    base_damage: 150, attack_per_point: 0.005,
    defense_threshold: 70, defense_low: 0.004, defense_high: 0.003,
    hit: {
      direct: 1.1, direct_without_bonus: 1.0,
      excellent: { max_radius_fraction: 0.25, mult: 0.8 },
      good:      { max_radius_fraction: 0.60, mult: 0.5 },
      partial:   { max_radius_fraction: 1.00, mult: 0.25 }
    },
    height: [{ min_px: 0, mult: 1 }, { min_px: 150, mult: 1.05 }, { min_px: 250, mult: 1.10 }, { min_px: 350, mult: 1.15 }],
    energy: { max: 100, initial: 0, normal_fire: 25, normal_enemy_damage_once: 10, special_cost: 100, special_gain: 0 },
    movement: { base_px: 5, px_per_point: 0.12 },   // V128: base 5 (antes 6); decisão do usuário em 21/12/2026. O banco ainda tem 6 (ver script de atualização)
    max_steps: 10
  };
  const ITEMS = {
    bomb: { damage: 75, occurrences: 2, atk: false, def: false, height_bonus: false, perfect_bonus: false, distance_falloff: true },
    heal: { heal: 120 },
    // Eco (tiro extra): repete o ATAQUE PADRÃO do herói pelo mesmo trajeto; causa 75% do dano; NÃO gera energia; vale ATQ/DEF, altura, tiro perfeito e os chips
    extra: { damage_mult: 0.75, energy_gain: false, atk: true, def: true, height_bonus: true, perfect_bonus: true }
  };
  // Montarias (HP 800 + 200 pontos). MOV não recebe bônus de maestria.
  const MOUNTS = {
    Ignarok:   { nome: 'Ignarok',  hp: 800, atk: 90, def: 60, mov: 50 },
    Lithorn:   { nome: 'Lithorn',  hp: 800, atk: 60, def: 90, mov: 50 },
    Venex:  { nome: 'Venex', hp: 800, atk: 65, def: 65, mov: 70 },
    Zephy: { nome: 'Zephy', hp: 800, atk: 80, def: 40, mov: 80 }
  };
  // Habilidades. damage_radius_px do ataque padrão é PROVISÓRIO (24,84 px; 31,05 px no Lithorn) até validar a geometria.
  const SKILLS = {
    normal: {
      Ignarok:   { mult: 1, damage_radius_px: 24.84, perfect_bonus: true, distance_falloff: true, height_bonus: true },
      Lithorn:   { mult: 1, damage_radius_px: 31.05, perfect_bonus: true, distance_falloff: true, height_bonus: true },
      Venex:  { mult: 1, damage_radius_px: 24.84, perfect_bonus: true, distance_falloff: true, height_bonus: true, poison: { damage: 10, target_turns: 2, stack: false, refresh: true, apply_on_positive_damage: true, coexists_with_fog: true, atk: false, def: false } },
      Zephy: { mult: 1, damage_radius_px: 24.84, perfect_bonus: true, distance_falloff: true, height_bonus: true }
    },
    special: {
      Ignarok:   { mult: 1.2,  occurrences: 1, damage_radius_px: 80, crater_radius_px: 45, perfect_bonus: true, distance_falloff: true, height_bonus: true },
      Lithorn:   { mult: 1.25, occurrences: 1, damage_radius_px: 50, crater_radius_px: 55, perfect_bonus: true, distance_falloff: true, height_bonus: true },
      Venex:  { mult: 0.8,  damage_radius_px: 75, crater_radius_px: 0, perfect_bonus: false, distance_falloff: false, height_bonus: false, target_turns: 3, initial_impact_damage: false, tick: 'target_turn_end_inside_fog' },
      Zephy: { mult: 0.6,  damage_radius_px: 25, crater_radius_px: 10, perfect_bonus: false, distance_falloff: true, height_bonus: false, offsets_px: [-17.5, 17.5, -17.5, 17.5], interval_ms: 300, occurrences: 4, initial_impact_damage: false }
    }
  };
  // Maestria: 10 níveis (XP acumulado). Os BÔNUS por nível vêm da tabela fb_battle_mastery (passe em stats()).
  const MASTERY_MIN_XP = [0, 300, 700, 1200, 1850, 2650, 3650, 4850, 6350, 8150];
  // Tabela de maestria = fb_battle_mastery (versão 1), conferida em 21/12/2026. HP, ATQ e DEF recebem bônus; MOV não.
  const MASTERY = [
    { level: 1,  rank_name: 'Bronze I',   min_mp: 0,    hp_bonus: 0,  atk_bonus: 0, def_bonus: 0 },
    { level: 2,  rank_name: 'Bronze II',  min_mp: 300,  hp_bonus: 20, atk_bonus: 0, def_bonus: 0 },
    { level: 3,  rank_name: 'Bronze III', min_mp: 700,  hp_bonus: 20, atk_bonus: 2, def_bonus: 0 },
    { level: 4,  rank_name: 'Prata I',    min_mp: 1200, hp_bonus: 20, atk_bonus: 2, def_bonus: 2 },
    { level: 5,  rank_name: 'Prata II',   min_mp: 1850, hp_bonus: 40, atk_bonus: 2, def_bonus: 2 },
    { level: 6,  rank_name: 'Prata III',  min_mp: 2650, hp_bonus: 40, atk_bonus: 4, def_bonus: 2 },
    { level: 7,  rank_name: 'Ouro I',     min_mp: 3650, hp_bonus: 40, atk_bonus: 4, def_bonus: 4 },
    { level: 8,  rank_name: 'Ouro II',    min_mp: 4850, hp_bonus: 60, atk_bonus: 4, def_bonus: 4 },
    { level: 9,  rank_name: 'Ouro III',   min_mp: 6350, hp_bonus: 60, atk_bonus: 6, def_bonus: 4 },
    { level: 10, rank_name: 'Mestre',     min_mp: 8150, hp_bonus: 60, atk_bonus: 6, def_bonus: 6 }
  ];

  const bad = (v) => typeof v !== 'number' || !isFinite(v);
  const rnd = (x) => Math.round(x);

  function defense(def, r = RULES) {
    if (bad(def) || def < 0 || def > 100) throw new Error('DEF fora do limite');
    const t = r.defense_threshold;
    return Math.min(def, t) * r.defense_low + Math.max(def - t, 0) * r.defense_high;
  }
  function height(px, enabled, r = RULES) {
    if (bad(px) || px < 0) throw new Error('Altura invalida');
    if (!enabled) return 1;
    let m = r.height[0].mult, best = -1;
    for (const v of r.height) if (v.min_px <= px && v.min_px > best) { best = v.min_px; m = v.mult; }
    return m;
  }
  // direct = acerto direto no alvo; distance = distância do impacto ao ponto mais próximo do alvo (px)
  function hit(direct, distance, radius, perfect, falloff, r = RULES) {
    if (bad(distance) || bad(radius) || distance < 0 || radius <= 0) throw new Error('Geometria invalida');
    const h = r.hit;
    if (direct) return perfect ? h.direct : h.direct_without_bonus;
    if (distance > radius) return 0;
    if (!falloff) return 1;
    if (distance <= radius * h.excellent.max_radius_fraction) return h.excellent.mult;
    if (distance <= radius * h.good.max_radius_fraction) return h.good.mult;
    return h.partial.mult;
  }
  // Dano de uma habilidade (atk/def já com bônus de maestria)
  function damage(atk, def, direct, distance, heightPx, skill, r = RULES) {
    if (bad(atk) || atk < 0 || atk > 100) throw new Error('ATQ fora do limite');
    const q = hit(direct, distance, skill.damage_radius_px, !!skill.perfect_bonus, !!skill.distance_falloff, r);
    const h = height(heightPx, !!skill.height_bonus, r);
    return rnd(r.base_damage * skill.mult * (1 + atk * r.attack_per_point) * (1 - defense(def, r)) * q * h);
  }
  // Feedback do acerto (regra ativa no banco: feedback.labels, duration_ms 2000, dano principal e altura secundária)
  const FEEDBACK = { labels: { perfect: 'PERFECT HIT!', excellent: 'EXCELLENT!', good: 'GOOD HIT!', partial: 'PARTIAL HIT', miss: 'MISS!' }, duration_ms: 2000 };
  // Qualidade do acerto: perfect = acerto DIRETO com bônus de tiro perfeito | excellent/good/partial = faixas do raio | miss = fora do raio | null = sem rótulo (ex.: sem bônus de tiro perfeito)
  function hitTier(direct, distance, radius, perfect, falloff, r = RULES) {
    if (bad(distance) || bad(radius) || distance < 0 || radius <= 0) throw new Error('Geometria invalida');
    const h = r.hit;
    if (direct) return perfect ? 'perfect' : null;
    if (distance > radius) return 'miss';
    if (!falloff) return null;
    if (distance <= radius * h.excellent.max_radius_fraction) return 'excellent';
    if (distance <= radius * h.good.max_radius_fraction) return 'good';
    return 'partial';
  }
  // Bomba: não depende de ATQ, DEF, altura nem tiro perfeito; usa proximidade e o raio padrão
  function bomb(direct, distance, radius, item = ITEMS.bomb, r = RULES) {
    return rnd(item.damage * hit(direct, distance, radius, false, true, r));
  }
  function heal(hp, max, item = ITEMS.heal) {
    if (max <= 0 || hp < 0 || hp > max) throw new Error('HP invalido');
    if (hp === 0) return 0;
    return Math.min(max, hp + item.heal);
  }
  function energy(cur, special, enemyDamage, r = RULES) {
    const e = r.energy;
    if (cur < 0 || cur > e.max) throw new Error('Energia invalida');
    if (special) { if (cur < e.special_cost) throw new Error('Energia insuficiente'); return cur - e.special_cost; }
    return Math.min(e.max, cur + e.normal_fire + (enemyDamage ? e.normal_enemy_damage_once : 0));
  }
  function stepPx(mov, r = RULES) {
    if (bad(mov) || mov < 0 || mov > 100) throw new Error('MOV invalido');
    return r.movement.base_px + mov * r.movement.px_per_point;
  }
  function poisonTick(skill) { return skill.poison.damage; }
  // espelha fb_effects.refresh_poison: só renova (sem acumular) quando o ataque padrão causou dano positivo
  function refreshPoison(remaining, positiveDamage, normalSkill) {
    if (remaining < 0 || remaining > 2) throw new Error('Duracao invalida');
    if (positiveDamage && normalSkill && normalSkill.poison) return normalSkill.poison.target_turns;
    return remaining;
  }
  // espelha fb_effects.turn_end (fim do turno do ALVO): névoa primeiro (só se estiver dentro), depois veneno; para no dano letal
  function turnEnd(hp, poisonRemaining, fogRemaining, insideFog, srcAtk, tgtDef, normalSkill, fogSkill, r = RULES) {
    if (hp < 0 || poisonRemaining < 0 || poisonRemaining > 2 || fogRemaining < 0 || fogRemaining > 3) throw new Error('Estado invalido');
    if (hp === 0) return { hp: 0, poison_damage: 0, fog_damage: 0, poison_remaining: poisonRemaining, fog_remaining: fogRemaining, lethal: true, reason: null };
    let pd = 0, fd = 0, left = hp, reason = null;
    if (fogRemaining > 0) { fogRemaining -= 1; if (insideFog) { fd = Math.min(left, damage(srcAtk, tgtDef, false, 0, 0, fogSkill, r)); left -= fd; if (left === 0) reason = 'fog'; } }
    if (left > 0 && poisonRemaining > 0) { poisonRemaining -= 1; pd = Math.min(left, poisonTick(normalSkill)); left -= pd; if (left === 0) reason = 'poison'; }
    return { hp: left, poison_damage: pd, fog_damage: fd, poison_remaining: poisonRemaining, fog_remaining: fogRemaining, lethal: left === 0, reason };
  }
  // Atributos finais = base da montaria + bônus do nível de maestria. masteryTable = [{level,min_mp,hp_bonus,atk_bonus,def_bonus}, ...]
  function stats(hero, mp, masteryTable) {
    const m = MOUNTS[hero]; if (!m) throw new Error('Montaria invalida');
    if (bad(mp) || mp < 0) throw new Error('Maestria invalida');
    let b = { level: 1, hp_bonus: 0, atk_bonus: 0, def_bonus: 0 };
    { let best = -1; for (const k of (masteryTable || MASTERY)) if (k.min_mp <= mp && k.min_mp > best) { best = k.min_mp; b = k; } }   // sem tabela = a do banco (MASTERY)
    return { max_hp: m.hp + b.hp_bonus, atk: m.atk + b.atk_bonus, def: m.def + b.def_bonus, mov: m.mov, mastery_level: b.level };
  }
  function masteryLevel(xp) { let l = 1; for (let i = 0; i < MASTERY_MIN_XP.length; i++) if (xp >= MASTERY_MIN_XP[i]) l = i + 1; return l; }

  // V150-BAL01: rules isolated from the official P09F / legacy snapshot.
  const BAL_ELEMENTS=Object.freeze({Ignarok:'Fogo',Lithorn:'Terra',Venex:'Veneno',Zephy:'Raio',Cryon:'Água'});
  const BAL_WINS=Object.freeze({Lithorn:'Zephy',Zephy:'Cryon',Cryon:'Ignarok',Ignarok:'Venex',Venex:'Lithorn'});
  const BAL_NORMAL=Object.freeze({mult:1,damage_radius_px:25,crater_radius_px:24.84,perfect_bonus:true,distance_falloff:true,height_bonus:true});
  const BAL_SPECIAL=Object.freeze(Object.fromEntries(Object.entries({
    Ignarok:{mult:1.65,damage_radius_px:55,crater_radius_px:40},
    Lithorn:{mult:1.5,damage_radius_px:57.5,crater_radius_px:48},
    Venex:{mult:1.5*.8,damage_radius_px:50,crater_radius_px:0,poison:40,turns:2},
    Zephy:{mult:1.5/4*1.05,damage_radius_px:25,crater_radius_px:10,occurrences:4},
    Cryon:{mult:1.5,damage_radius_px:50,crater_radius_px:38,push:22,steps:6}
  }).map(([k,v])=>[k,Object.freeze({...BAL_NORMAL,...v})])));
  function balElement(a,b){return BAL_WINS[a]===b?1.1:BAL_WINS[b]===a?.9:1}
  function balStats(mp, masteryTable=MASTERY){
    const st=stats('Ignarok',mp,masteryTable);
    return {max_hp:st.max_hp,atk:20+st.atk-90,def:20+st.def-60,mov:20+st.def-60,mastery_level:st.mastery_level};
  }
  function balDamage(a,b,atk,def,direct,dist,h,sk,k=1){return damage(atk,def,direct,dist,h,{...sk,mult:sk.mult*balElement(a,b)*k})}
  const BAL=Object.freeze({elements:BAL_ELEMENTS,wins:BAL_WINS,normal:BAL_NORMAL,special:BAL_SPECIAL,element:balElement,stats:balStats,damage:balDamage,step:mov=>8.6+.12*mov,qualified:(tier,dmg)=>dmg>0&&(tier==='perfect'||tier==='excellent')});
  const API = { BAL, RULES, ITEMS, MOUNTS, SKILLS, MASTERY_MIN_XP, defense, height, hit, damage, bomb, heal, energy, stepPx, poisonTick, refreshPoison, turnEnd, stats, masteryLevel, MASTERY, FEEDBACK, hitTier };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.FBRegras = API;
})(typeof window !== 'undefined' ? window : globalThis);

// ===== V115 (ETAPA 2): HP REAL 800 + DANO DO ATAQUE PADRÃO PELAS REGRAS APROVADAS =====
// php/ehp continuam sendo a PORCENTAGEM (0-100, inteira) para barras, IA e telas; o HP real fica em hpR/hpMax (800 por montaria).
// HP_K (=800/100) só converte o que ainda usa pontos antigos (heróis sem regra própria). Bomba e cura já usam HP real (V119).
const HP_K=8;
let hpR={player:800,enemy:800},hpMax={player:800,enemy:800};
function hpHeroOf(side){return side==='player'?hero:enemyHero}
// V125 (ETAPA 5): MAESTRIA. Cada lado tem o seu ponto de maestria (mp) da montaria usada: você usa o seu; a IA NÃO recebe maestria (valores-base); online, cada um envia o seu mp ao escolher a montaria.
// O bônus (HP, ATQ, DEF) vem da tabela do banco (FBRegras.MASTERY) e fica FIXO durante a partida (os 2 aparelhos calculam igual: o fim de cada tiro compara o HP real).
let MASTERY_MP={player:0,enemy:0};
function heroMp(h){try{const v=Math.floor(Number(lbHeroStats(h).mp)||0);return v>0?Math.min(v,10000000):0}catch(_){return 0}}
function clampMp(v){v=Math.floor(Number(v));return(isFinite(v)&&v>0)?Math.min(v,10000000):0}
function fbBalanceActive(){return !!AUTH.v2||(!online&&!AUTH.on)}
function fbElIcon(h){const e=FBRegras.BAL.elements[h];return e?'<img class="fbElIcon" src="imagens/elementos/'+h.toLowerCase()+'.png?v=ELE02" alt="'+e+'" title="'+e+'">':''}
function fbElAffinity(h){const b=FBRegras.BAL,w=b.wins[h],l=Object.keys(b.wins).find(k=>b.wins[k]===h);if(!w||!l)return '';return '<span class="fbElAffinity">'+fbElIcon(h)+'<b>'+b.elements[h]+'</b></span><span class="fbElPair"><span class="fbElPlus">+10% '+b.elements[w]+'</span><span class="fbElMinus">−10% '+b.elements[l]+'</span></span>'}
function fbElMatch(h,opp){const b=FBRegras.BAL,m=b.element(h,opp),pct=m>1?'+10% DANO':m<1?'−10% DANO':'0% · NEUTRO';return '<span class="fbElAffinity">'+fbElIcon(h)+'<span>'+b.elements[h]+'</span></span><span class="fbElMatch '+(m>1?'fbElPlus':m<1?'fbElMinus':'fbElNeutral')+'">'+pct+'</span>'}
function fbElQuartel(h){const e=document.getElementById('lbQSub');if(!e||!FBRegras.BAL.elements[h])return;e.innerHTML=fbElAffinity(h);e.classList.add('fbElQuartel')}
function fbElHud(){for(const [sd,el] of [['player',hudPName],['enemy',hudEName]]){const h=fbBalanceHero(sd),active=fbBalanceActive()&&FBRegras.BAL.elements[h];let img=el.previousElementSibling;if(!img||!img.classList.contains('fbElHudIcon')){if(!active)continue;img=document.createElement('img');img.className='fbElHudIcon';el.before(img)}img.hidden=!active;if(active){const opp=fbBalanceHero(sd==='player'?'enemy':'player'),m=FBRegras.BAL.element(h,opp),t=FBRegras.BAL.elements[h]+' · '+(m>1?'+10% dano':m<1?'−10% dano':'neutro');if(img.dataset.hero!==h){img.src='imagens/elementos/'+h.toLowerCase()+'.png?v=ELE02';img.dataset.hero=h}img.alt=t;img.title=t}}}
function fbBalanceHero(side){return fbCryonSide(side)?'Cryon':hpHeroOf(side)}
let fbFreeze={player:0,enemy:0};
function fbStepCap(side){return fbBalanceActive()&&fbFreeze[side]>0?6:10}
function fbBalanceSkill(side,kind){return kind==='normal'?FBRegras.BAL.normal:FBRegras.BAL.special[fbBalanceHero(side)]}
function fbBalancePoison(side){poisonLeft[side]=2;showToast('POISONED · 40 HP × 2 TURNS',2200)}
function fbBalancePush(side,ix,shotDir){
  if(hpR[side]<=0||fellSide)return;
  const x=side==='player'?px:ex,dir=Math.sign(x-ix)||Math.sign(shotDir)||1;
  const lo=side==='player'?MAPW.lo:px+130,hi=side==='player'?ex-130:MAPW.hi;
  let nx=x;
  // Sweep in 1 px increments, using the existing wall, obstacle and ledge rules.
  for(let i=0;i<22;i++){
    const next=walkReach(nx,dir,1,lo,hi);
    if(next===nx)break;
    nx=next;
    if(slippingOffLedge(nx,dir))break;
  }
  if(side==='player')px=nx;else ex=nx;
  if(nx!==x){walkVis[side]={from:x,to:nx,start:performance.now(),dur:220};fbVfxCall('push','Cryon',x,nx,ground(x)-20,performance.now())}
  if(slippingOffLedge(nx,dir))startFall(side);
}
function hpStatsOf(side){if(AUTH.v2){const p=AUTH.state?.players.find(p=>p.slot===(side==='player'?1:2));if(p)return {max_hp:p.max_hp,atk:p.atk,def:p.def,mov:p.mov}}if(fbBalanceActive())return FBRegras.BAL.stats(MASTERY_MP[side]||0);try{return FBRegras.stats(hpHeroOf(side),MASTERY_MP[side]||0)}catch(_){return{max_hp:800,atk:60,def:60,mov:50}}}
function hpPctOf(side){return hpR[side]<=0?0:Math.max(1,Math.round(hpR[side]/hpMax[side]*100))}
function hpSetPct(side){const v=hpPctOf(side);if(side==='player')php=v;else ehp=v}
function hpInit(){if(!online){MASTERY_MP={player:heroMp(fbBalanceActive()?fbBalanceHero('player'):hero),enemy:0}}
  fbFreeze={player:0,enemy:0};   // partida local: você com maestria, IA sem
  for(const sd of ['player','enemy']){const st=hpStatsOf(sd);hpMax[sd]=st.max_hp;hpR[sd]=st.max_hp;hpSetPct(sd)}en={player:0,enemy:0};poisonLeft={player:0,enemy:0};enSync()}
function hpApply(side,d){hpR[side]=Math.max(0,hpR[side]-Math.max(0,Math.round(d)));hpSetPct(side)}
function hpHeal(side,g){hpR[side]=Math.min(hpMax[side],hpR[side]+Math.max(0,Math.round(g)));hpSetPct(side)}
function hpKill(side){hpR[side]=0;hpSetPct(side)}
// distância (px do jogo) do ponto (x,y) até o ponto mais próximo do corpo do alvo (máscara de acerto; sem máscara, usa os retângulos)
function distToChar(defSide,x,y,rMax){
  const tx=defSide==='player'?px:ex,gy=ground(tx),th=hpHeroOf(defSide),S=CHAR_SCALE,flipT=(defSide==='enemy'?enemyFacing:facing)*sprOf(th).art<0,m=fbHitMask(th,defSide);
  if(!m){let best=Infinity;for(const b of getCharacterHitboxes(tx,gy,th,flipT)){const dx=Math.max(b.x-x,0,x-(b.x+b.w)),dy=Math.max(b.y-y,0,y-(b.y+b.h));best=Math.min(best,Math.hypot(dx,dy))}return best}
  let lx=(x-tx)/S;if(flipT)lx=-lx;const ly=(y-gy)/S,R=rMax/S+1.5,i0=Math.max(0,Math.floor((lx-R-m.ox)/m.cw)),i1=Math.min(m.W-1,Math.floor((lx+R-m.ox)/m.cw)),j0=Math.max(0,Math.floor((ly-R-m.oy)/m.ch)),j1=Math.min(m.H-1,Math.floor((ly+R-m.oy)/m.ch));
  let best=Infinity;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){if(m.d[j*m.W+i]!==1)continue;const cx0=m.ox+i*m.cw,cy0=m.oy+j*m.ch,dx=Math.max(cx0-lx,0,lx-(cx0+m.cw)),dy=Math.max(cy0-ly,0,ly-(cy0+m.ch)),d=Math.hypot(dx,dy);if(d<best)best=d}
  return best*S;
}
// distância HORIZONTAL (px do jogo) da coluna x=bx até a silhueta do alvo, em qualquer altura (raios caem de cima para baixo)
function distToCol(defSide,bx,rMax){
  const tx=defSide==='player'?px:ex,gy=ground(tx),th=hpHeroOf(defSide),S=CHAR_SCALE,flipT=(defSide==='enemy'?enemyFacing:facing)*sprOf(th).art<0,m=fbHitMask(th,defSide);
  if(!m){let best=Infinity;for(const b of getCharacterHitboxes(tx,gy,th,flipT))best=Math.min(best,Math.max(b.x-bx,0,bx-(b.x+b.w)));return best}
  let lx=(bx-tx)/S;if(flipT)lx=-lx;
  const R=rMax/S+1.5,i0=Math.max(0,Math.floor((lx-R-m.ox)/m.cw)),i1=Math.min(m.W-1,Math.floor((lx+R-m.ox)/m.cw));let best=Infinity;
  for(let i=i0;i<=i1;i++){let any=false;for(let j=0;j<m.H&&!any;j++)if(m.d[j*m.W+i]===1)any=true;if(!any)continue;const c0=m.ox+i*m.cw,d=Math.max(c0-lx,0,lx-(c0+m.cw));if(d<best)best=d}
  return best*S;
}
// ataque PADRÃO e especiais de IMPACTO (Ignarok e Lithorn): acerto direto/indireto + altura + ATQ/DEF (regras aprovadas). Devolve dano em HP REAL.
// null = sem regra aqui (Venex e Zephy têm cálculo próprio: névoa e raios) ou herói desconhecido.
function attackResult(wasPlayer,shHero,kind,ix,iy,direct,reachH,kMult){
  if(kind==='special'&&(shHero==='Zephy'||(!fbBalanceActive()&&shHero==='Venex')))return null;
  const atkSide=wasPlayer?'player':'enemy',defSide=wasPlayer?'enemy':'player',bal=fbBalanceActive();
  const sk=bal?fbBalanceSkill(atkSide,kind):FBRegras.SKILLS[kind]&&FBRegras.SKILLS[kind][shHero];if(!sk)return null;
  const dist=direct?0:distToChar(defSide,ix,iy,sk.damage_radius_px),hit=direct||dist<=sk.damage_radius_px,blocked=itemFx[defSide].shield>0;
  if(!hit)return{hit:false,dmg:0,blocked,hm:1,dist,tier:'miss'};
  const tier=FBRegras.hitTier(direct,direct?0:dist,sk.damage_radius_px,!!sk.perfect_bonus,!!sk.distance_falloff);   // V124
  const aS=hpStatsOf(atkSide),dS=hpStatsOf(defSide),raw=bal?FBRegras.BAL.damage(fbBalanceHero(atkSide),fbBalanceHero(defSide),aS.atk,dS.def,direct,direct?0:dist,reachH,sk,kMult||1):FBRegras.damage(aS.atk,dS.def,direct,direct?0:dist,reachH,(kMult&&kMult!==1)?Object.assign({},sk,{mult:sk.mult*kMult}):sk),chipA=itemFx[atkSide].atk>0?ITEM_CFG.atk:1,chipD=itemFx[defSide].def>0?ITEM_CFG.def:1;
  return{hit:true,dmg:blocked?0:Math.max(1,Math.round(raw*chipA*chipD)),blocked,hm:sk.height_bonus?FBRegras.height(reachH,true):1,dist,tier};
}
// Bomba (item): dano fixo por proximidade; o raio é o do ataque padrão de quem atira. Sem ATQ/DEF/altura/tiro perfeito. Escudo bloqueia; Chip de Defesa continua valendo.
function bombResult(wasP,ix,iy,direct){
  const sh=wasP?hero:enemyHero,sk=fbBalanceActive()?FBRegras.BAL.normal:FBRegras.SKILLS.normal[sh],rad=sk?sk.damage_radius_px:24.84,defSide=wasP?'enemy':'player',blocked=itemFx[defSide].shield>0;
  const dist=direct?0:distToChar(defSide,ix,iy,rad),hit=direct||dist<=rad;
  if(!hit)return{hit:false,dmg:0,blocked,dist};
  const raw=FBRegras.bomb(direct,dist,rad),chipD=itemFx[defSide].def>0?ITEM_CFG.def:1;
  return{hit:true,dmg:blocked?0:Math.max(1,Math.round(raw*chipD)),blocked,dist};
}
// ===== V116 (ETAPA 3): ENERGIA 0-100 e VENENO =====
// Energia por lado: +25 a cada disparo PADRÃO e +10 (uma vez) se ele causar dano; o especial gasta 100 e não gera energia. Os 3 cristais da tela = 34 / 68 / 100.
let en={player:0,enemy:0},poisonLeft={player:0,enemy:0};
function enLvl(e){return e>=100?3:Math.max(0,Math.min(2,Math.floor(e/34)))}
function enSync(){special=enLvl(en.player);enemySpecial=enLvl(en.enemy);aiSpecial=enLvl(en.enemy)}   // special/enemySpecial/aiSpecial continuam existindo: agora são só o nível visual
function enGain(side,caused){const b=en[side];en[side]=FBRegras.energy(b,false,!!caused);enSync();if(b<100&&en[side]>=100&&side===progMe())showToast('SPECIAL READY!',1900);try{update()}catch(_){}}
function hudEnergy(){   // V117: barra de energia do HUD (J1 = lado 'player', J2 = lado 'enemy'); no modo oficial o próprio hud() desenha a barra
  if(AUTH.on)return;
  for(const [id,v] of [['hudPEn',en.player],['hudEEn',en.enemy]]){const el=document.getElementById(id);if(!el||!el.firstChild)continue;const e=Math.max(0,Math.min(100,v));el.firstChild.style.width=e+'%';el.classList.toggle('full',e>=100);el.title='Energia '+e+'/100'}
}
function enSpend(side){en[side]=FBRegras.energy(en[side],true,false);enSync()}
function poisonApply(defSide){const was=poisonLeft[defSide];poisonLeft[defSide]=FBRegras.refreshPoison(was,true,FBRegras.SKILLS.normal.Venex);try{update()}catch(_){}if(!was)showToast('\u2620 Poisoned: 10 damage at the end of your next '+poisonLeft[defSide]+' turns',2200)}
function specialLabel(h){const k=FBRegras.SKILLS.special[h];if(!k)return '';const f=v=>String(v).replace('.',',');return h==='Venex'?f(k.mult)+'\u00d7'+k.target_turns:(h==='Zephy'?f(k.mult)+'\u00d7'+k.occurrences:'\u00d7'+f(k.mult))}
let hero='',px=135,ex=745,php=100,ehp=100,wind=.8,turn='player',shot=null,power=0,charging=false,dir=1,raf=0,facing=1,damageFx=[],hitFx=[],hpBarUntil={player:0,enemy:0},craters=[],moveFxUntil=0,moveStart=0,moveBob=0,special=0,enemySpecial=0,attackMode='normal',aimGuideUntil=0,recoilStart=0,recoilPower=0,recoilShooter='',recoilAttack='normal',stepsThisTurn=0,selectionPhase='player',enemyHero='Ignarok',aiAngle=47,aiStrength=8.8,aiMovingUntil=0,aiMoveStart=0,aiMoveFrom=745,aiMoveTo=745,aiSpecial=0,enemyMoveFxUntil=0,enemyMoveStart=0,enemyFacing=-1;
// V12: direção escolhida pelo jogador (1 = direita, -1 = esquerda). Define para onde o personagem olha, mira e atira.
// Começa virado para o oponente e permanece até o jogador virar de novo (virar NÃO gasta passos).
const aimDir={player:1,enemy:-1};
let bombs=[],bombRun=null,bombLoop=0,emoFx=[];   // V36: bombas em voo | sequência de bombas em andamento | emojis na tela
let chargePid=null;   // V19: qual dedo/ponteiro está segurando o ATIRAR (outros dedos soltando não disparam mais)
let holdState={dir:0,t0:0,side:'player',toasted:false},walkEnd={player:0,enemy:0};   // V18: seta segurada (andar contínuo) e horário em que termina o passo em andamento
// V15: trava de ação. Só 1 disparo por turno (turnFired) e nada de agir durante a faixa "SEU TURNO" (turnIntro).
let turnFired=false;
// V15: queda no buraco. Se o chão sob o personagem some até o fundo da arena (ground >= FALL_Y), ele cai e perde a partida.
const FALL_Y=455;let fellSide='',fallStart={player:0,enemy:0};
// ===== V22: o CHÃO é uma ILHA FLUTUANTE larga (imagens/piso_ceu_lyra.png, 870x160, NÃO esticada), destrutível e fina =====
// A colisão vem de uma máscara embutida aqui no código. PEDRAS e ARBUSTOS que sobressaem da grama são só enfeite (a máscara os ignora).
// CHAO.x / CHAO.y = canto superior esquerdo da imagem no jogo (a arena tem 900x470). Para subir/descer o chão, mude CHAO.y.
// V146/V148: MUNDO MAIOR. A TELA continua com 900 de largura (VIEW_W); o MUNDO tem 1170 (WORLD_W = 1,3x). O piso e 1,1x maior e fica centrado.
// As coordenadas dos mapas (MAPS) continuam escritas em 900 (como antes) e sao convertidas por wxMap(): escala FLOOR_K em torno do centro e desloca para o centro do mundo.
const VIEW_W=900,WORLD_W=1170,FLOOR_K=1.1,WORLD_CX=WORLD_W/2;   // V148: mundo 1,3x (antes 1,5x) e piso 1,1x (antes 1,25x)
const wxMap=x=>WORLD_CX+(x-450)*FLOOR_K;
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
const HERO_FILES={"Ignarok":["modular/ignarok_v01_atlas.png","modular/pilotos_v01_atlas.png","modular/cards/ignarok_m.png","modular/cards/ignarok_f.png","modular/cards/ignarok_solo.png","ic_normal_kaelen.png","ic_especial_kaelen.png","proj_missil.png","proj_missil_grande.png"],"Lithorn":["modular/lithorn_v01_atlas.png","modular/pilotos_v01_atlas.png","modular/cards/lithorn_m.png","modular/cards/lithorn_f.png","modular/cards/lithorn_solo.png","ic_normal_dolmen.png","ic_especial_dolmen.png","proj_dolmen_pedra.png","proj_dolmen_rocha.png"],"Venex":["modular/venex_v01_atlas.png","modular/pilotos_v01_atlas.png","modular/cards/venex_m.png","modular/cards/venex_f.png","modular/cards/venex_solo.png","ic_normal_vespera.png","ic_especial_vespera.png","proj_vespera_ferrao.png","proj_vespera_especial.png"],"Zephy":["modular/zephy_v01_atlas.png","modular/pilotos_v01_atlas.png","modular/cards/zephy_m.png","modular/cards/zephy_f.png","modular/cards/zephy_solo.png","ic_normal_zephyron.png","ic_especial_zephyron.png","proj_zephyron_plasma.png","proj_zephyron_especial.png"],"Cryon":["modular/cryon_v01_atlas.png","modular/pilotos_v01_atlas.png","modular/cards/cryon_m.png","modular/cards/cryon_f.png","modular/cards/cryon_solo.png"]};

   // V35: CHAO = piso do mapa em uso
const GM_W=WORLD_W,GM_H=470;   // V146: a mascara do piso cobre o MUNDO inteiro
let GM=null,colTop=null;
function scanCol(x){for(let y=0;y<GM_H-2;y++){if(GM[y*GM_W+x]&&GM[(y+1)*GM_W+x]&&GM[(y+2)*GM_W+x])return y}return 470}
// MP10: remove only pixels next to a new cut that cannot be part of a 3x3 solid patch.
function fbTrimCut(before,after,w,h,cx,cy,rx,ry){
 const out=[],x0=Math.max(2,Math.floor(cx-rx-2)),x1=Math.min(w-3,Math.ceil(cx+rx+2)),y0=Math.max(2,Math.floor(cy-ry-2)),y1=Math.min(h-3,Math.ceil(cy+ry+2));
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
  const i=y*w+x;if(!after[i])continue;let near=false,keep=false;
  for(let dy=-2;dy<=2&&!near;dy++)for(let dx=-2;dx<=2;dx++){const j=(y+dy)*w+x+dx;if(before[j]&&!after[j]){near=true;break}}
  if(!near)continue;
  for(let ay=-2;ay<=0&&!keep;ay++)for(let ax=-2;ax<=0;ax++){
   let ok=true;for(let by=0;by<3&&ok;by++)for(let bx=0;bx<3;bx++){if(!after[(y+ay+by)*w+x+ax+bx]){ok=false;break}}
   if(ok){keep=true;break}
  }
  if(!keep)out.push(i);
 }
 return out;
}
function fbApplyTrim(c,before,tc){
 if(!before)return;const rx=c.bowl?Math.max(c.r*1.6,75):c.r,ry=c.bowl?Math.max(c.r,30):c.r;
 const removed=fbTrimCut(before,GM,GM_W,GM_H,c.x,c.y,rx,ry),cols=new Set();
 for(const i of removed){GM[i]=0;const x=i%GM_W,y=(i/GM_W)|0;cols.add(x);if(tc)tc.clearRect(x,y,1,1)}
 for(const x of cols)colTop[x]=scanCol(x);colTop[GM_W]=colTop[GM_W-1];
}
function carveMask(c,tc){
  if(!GM)return;const before=c.bal?GM.slice():null;
  if(c.bowl){
    const B=bowlDims(c),x0=Math.max(0,Math.floor(c.x-B.hw)),x1=Math.min(GM_W-1,Math.ceil(c.x+B.hw));
    for(let x=x0;x<=x1;x++){const u=Math.abs(x+.5-c.x)/B.hw;if(u>=1)continue;const p=Math.sqrt(1-u*u);const y0=Math.max(0,Math.floor(c.y-B.up*p)),y1=Math.min(GM_H-1,Math.ceil(c.y+B.d*p)-1);for(let y=y0;y<=y1;y++)GM[y*GM_W+x]=0}
    for(let x=x0;x<=x1;x++)colTop[x]=scanCol(x);colTop[GM_W]=colTop[GM_W-1];fbApplyTrim(c,before,tc);return;
  }
  const r=c.r,x0=Math.max(0,Math.floor(c.x-r)),x1=Math.min(GM_W-1,Math.ceil(c.x+r)),y0=Math.max(0,Math.floor(c.y-r)),y1=Math.min(GM_H-1,Math.ceil(c.y+r));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const dx=x+.5-c.x,dy=y+.5-c.y;if(dx*dx+dy*dy<=r*r)GM[y*GM_W+x]=0}
  for(let x=x0;x<=x1;x++)colTop[x]=scanCol(x);
  colTop[GM_W]=colTop[GM_W-1];fbApplyTrim(c,before,tc);
}
const ground=x=>{if(fbCen05Stage()&&(x<0||x>=GM_W))return 465;if(!terrainLayer)buildTerrainLayer();const xi=Math.max(0,Math.min(GM_W-1,Math.floor(x))),f=Math.max(0,Math.min(1,x-xi));return Math.min(465,colTop[xi]*(1-f)+colTop[xi+1]*f)};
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
  if(fallStart[side]||(!fbBalanceActive()&&fellSide))return;triggerDefeatFx();if(!fellSide)fellSide=side;fallStart[side]=performance.now();
  hpKill(side);hpBarUntil[side]=0;
  showToast((online?(side===mySide?'Voc\u00ea':'O oponente'):(side==='player'?'Voc\u00ea':'A IA'))+' caiu no buraco!',2600);update();
}
function settleFallPair(pf,ef,legacySide){if(fbBalanceActive()){if(pf)startFall('player');if(ef)startFall('enemy')}else if(pf||ef)startFall(pf&&ef?legacySide:(pf?'player':'enemy'))}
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
// ===== V116: NOMES DOS HERÓIS = Ignarok | Lithorn | Venex | Zephy (jogo, código e perfil) =====
// O servidor (Supabase) ainda guarda os nomes ANTIGOS até a migração do banco: com SRV_NEW_NAMES=false o cliente traduz ao ENVIAR (fb_award, fb_migrate);
// ao RECEBER (e ao ler o perfil salvo no aparelho) nomes antigos e novos são aceitos. Depois de migrar o banco, troque para true.
const SRV_NEW_NAMES=true;
const HERO_TO_OLD={Ignarok:'Kaelen',Lithorn:'Dolmen',Venex:'Vespera',Zephy:'Zephyron'};
const HERO_TO_NEW={Kaelen:'Ignarok',Dolmen:'Lithorn',Vespera:'Venex',Venaurum:'Venex',Zephyron:'Zephy',Ignarok:'Ignarok',Lithorn:'Lithorn',Venex:'Venex',Zephy:'Zephy'};
function heroToSrv(h){return SRV_NEW_NAMES?h:(HERO_TO_OLD[h]||h)}
function heroFromSrv(h){return HERO_TO_NEW[h]||h}
function heroMapKeys(o){   // converte as chaves de {herói:{mp,g,w,b}}; se existirem o nome antigo e o novo, soma (b = maior)
  const r={};if(!o||typeof o!=='object')return r;
  for(const k of Object.keys(o)){const n=heroFromSrv(k),v=o[k]||{};
    if(!r[n])r[n]={mp:v.mp|0,g:v.g|0,w:v.w|0,b:v.b|0};
    else{const a=r[n];a.mp+=v.mp|0;a.g+=v.g|0;a.w+=v.w|0;a.b=Math.max(a.b,v.b|0)}}
  return r;
}
let PROG={xp:0,games:0,wins:0,name:'',fav:'Ignarok',coins:0,gems:0,heroes:{},read:[]};try{const j=JSON.parse(localStorage.getItem('fb_progresso')||'null');if(j&&typeof j.xp==='number')PROG=Object.assign(PROG,j);PROG.heroes=heroMapKeys(PROG.heroes);PROG.fav=heroFromSrv(PROG.fav)}catch(_){}
const PROG_M={shots:0,turns:0,done:false,best:0};   // contadores da partida atual
function progSave(){try{localStorage.setItem('fb_progresso',JSON.stringify(PROG))}catch(_){}}
function progRank(xp){let i=0,base=0;while(i<PROG_XP_NEXT.length&&xp>=base+PROG_XP_NEXT[i]){base+=PROG_XP_NEXT[i];i++}
  const tier=Math.floor(i/3),max=i>=PROG_XP_NEXT.length;return{i,tier,name:PROG_TIERS[tier][0]+' '+PROG_ROM[i%3],into:xp-base,need:max?0:PROG_XP_NEXT[i],max}}
const CLASS_PAT=['novato','aprendiz','combatente','guerreiro','elite','veterano','mestre','lendario'];
const CLASS_ELO=['bronze','prata','ouro','platina','diamante','mestre','lendario'];
function classArt(kind,key,count,label){
  return '<img class="classArt" src="imagens/classificacoes/'+kind+'_'+key+'.png" alt="" draggable="false"><span class="classPips" aria-hidden="true">'+ '<i></i>'.repeat(Math.max(0,Math.min(3,count)))+'</span>';
}
function progBadge(el,r,big){el.className='rkBadge classBadge t'+r.tier+(big?' big':'');el.style.setProperty('--c1',PROG_TIERS[r.tier][1]);el.style.setProperty('--c2',PROG_TIERS[r.tier][2]);el.setAttribute('aria-label',r.name);el.title=r.name;el.innerHTML=classArt('patente',CLASS_PAT[r.tier],r.i%3+1,r.name)}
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
  try{rkOnResult(res)}catch(_){}   // V139: relata o resultado ranqueado
  const G=((res==='win'||res==='loss')&&active)?PROG_GAIN[mode][res]:{xp:0,mp:0},gain=G.xp;
  let why='';if(res==='surrender')why='Rendição: sem XP';else if(res==='dc')why='Conexão perdida: sem XP';else if(!active)why='Sem XP: participação insuficiente';
  const counted=active||res==='surrender'||res==='dc';   // rendição e queda contam como derrota no histórico
  const before=progRank(PROG.xp),mh=fbBalanceActive()?fbBalanceHero(me):(online?(mySide==='enemy'?enemyHero:hero):hero);
  const g0=PROG.games|0,w0=PROG.wins|0,trn=(mode==='ai'&&counted);   // V143: treino contra a IA NAO entra nas estatisticas
  PROG.xp+=gain;if(counted){PROG.games++;if(res==='win')PROG.wins++}
  const H=PROG.heroes[mh]||(PROG.heroes[mh]={mp:0,g:0,w:0,b:0});if(counted){H.g++;if(res==='win')H.w++}H.mp+=G.mp;if(PROG_M.best>H.b)H.b=PROG_M.best;
  const g2=document.querySelector('.rkGainM');if(g2)g2.textContent=G.mp>0?'+'+G.mp+' maestria · '+heroDisp(mh):'';
  progSave();
  const g=box.querySelector('.rkGain'),fill=box.querySelector('.rkFill'),upEl=box.querySelector('.rkUp');
  AWARD_P=accReport(res,mode,mh,active,PROG_M.best).then(r=>{   // o servidor pode reduzir (limites anti-abuso): mostra o valor real
    if(trn){const dg=r.server?Math.max(0,(PROG.games|0)-g0):1,dw=r.server?Math.max(0,(PROG.wins|0)-w0):(res==='win'?1:0);PROG.tg=(PROG.tg|0)+dg;PROG.tw=(PROG.tw|0)+dw;progSave();try{lbRender()}catch(_){}}   // V143: guarda quantas partidas de treino entraram na contagem para descontar
    if(r.server&&(r.xp!==gain||r.note)){g.textContent=r.xp>0?'+'+r.xp+' XP':(r.note||why||'+0 XP');g.classList.toggle('zero',r.xp<=0);if(g2)g2.textContent=r.mp>0?'+'+r.mp+' maestria · '+heroDisp(mh):''}
    return r});
  const after=progRank(PROG.xp),up=after.i>before.i;
  progBadge(box.querySelector('.rkBadge'),before,true);box.querySelector('.rkName').textContent=before.name;box.querySelector('.rkSub').textContent=progSub(before);
  g.textContent=gain>0?'+'+gain+' XP':why;g.classList.toggle('zero',gain<=0);upEl.classList.remove('show');
  fill.style.transition='none';fill.style.width=(before.max?100:before.into/before.need*100)+'%';void fill.offsetWidth;fill.style.transition='';
  box.classList.add('show');endOverlay.classList.add('hasRk');
  setTimeout(()=>{
    if(up){fill.style.width='100%';setTimeout(()=>{progBadge(box.querySelector('.rkBadge'),after,true);box.querySelector('.rkName').textContent=after.name;box.querySelector('.rkSub').textContent=progSub(after);upEl.textContent='\u2B06 PROMOVIDO A '+after.name.toUpperCase()+'!';upEl.classList.add('show');setTimeout(()=>lvPatente(before,after),900);
      fill.style.transition='none';fill.style.width='0%';void fill.offsetWidth;fill.style.transition='';fill.style.width=(after.max?100:after.into/after.need*100)+'%'},950)}
    else{box.querySelector('.rkSub').textContent=progSub(after);fill.style.width=(after.max?100:after.into/after.need*100)+'%'}
  },700);
}
function showEndScreen(){
  if(endShown||game.classList.contains('hidden'))return;
  if(AUTH.v2&&AUTH.state?.reason==='both_disconnected'){
    endShown=true;stopTurnClock();try{dcStop()}catch(_){}document.body.classList.add('endOn');authEndScreen(false);return;
  }
  {const w=defRemain();if(w>0&&!surrenderSide&&!fellSide){clearTimeout(endTimer);endTimer=setTimeout(showEndScreen,w);return}}   // V68: deixa a derrota terminar
  if(!surrenderSide&&(ehp<=0||php<=0))triggerDefeatFx();endShown=true;stopTurnClock();try{dcStop()}catch(_){}
  const playerWon=surrenderSide?(surrenderSide==='enemy'):ehp<=0;let win,who;
  if(online){win=(mySide==='player')===playerWon;who=win?'VOC\u00ca VENCEU O COMBATE':'VOC\u00ca FOI DERROTADO'}
  else{win=playerWon;who=win?'A IA FOI DERROTADA':'VOC\u00ca FOI DERROTADO'}
  if(fellSide){who=fellSide==='player'?'VOC\u00ca CAIU NO BURACO':'A IA CAIU NO BURACO'}
  if(online&&fellSide)who=(fellSide===mySide?'VOC\u00ca CAIU NO BURACO':'O OPONENTE CAIU NO BURACO');if(surrenderSide){const sn=surrenderSide;if(online)who=(sn===mySide)?'VOC\u00ca SE RENDEU':'O OPONENTE SE RENDEU';else who=sn==='player'?'VOC\u00ca SE RENDEU':'A IA SE RENDEU'}
  if(online&&NET.wo)who='O OPONENTE SAIU \u00b7 VIT\u00d3RIA POR W.O.';if(online&&NET.woSelf)who='SUA CONEX\u00c3O CAIU';
    try{peRender(win,playerWon)}catch(e){logErr('pos-batalha',e)}
  endOverlay.className='endOverlay '+(win?'win':'lose')+' show';document.body.classList.add('endOn');endWho.textContent=who;
  if(AUTH.on){try{authEndScreen(win)}catch(e){logErr('p09f-fim',e)}}   // P09F: recompensa SÓ do servidor (sem fb_award do cliente)
  else if(fbBalanceActive()&&hpR.player===0&&hpR.enemy===0&&!surrenderSide){
    PROG_M.done=true;AWARD_P=Promise.resolve({gold:0,note:'Empate · sem recompensa'});endWho.textContent='EMPATE · SEM VENCEDOR';endOverlay.className='endOverlay lose show';document.getElementById('rkEnd').style.display='none';document.getElementById('peTitle').textContent='EMPATE';for(const id of ['peL','peR']){const el=document.getElementById(id);peStop(id);el.classList.remove('won');el.classList.add('lost');el.querySelector('img').src='imagens/lapide.png';el.querySelector('small').textContent='EMPATE'}
  }else{try{progAward(win)}catch(e){logErr('progresso',e)}
  if(!AUTH.on)try{econAward(win)}catch(e){logErr('ouro',e)}}
}
function hideEndScreen(){const ph=endOverlay.querySelector('.peHeroes');if(ph)ph.style.removeProperty('display');const rb=document.getElementById('rkEnd');if(rb)rb.style.removeProperty('display');try{peStop('peL');peStop('peR')}catch(_){}clearTimeout(endTimer);endShown=false;endOverlay.className='endOverlay';document.body.classList.remove('endOn')}
endAgain.addEventListener('click',()=>{if(AUTH.on){authLeave();return}if(online){rmRequest();return}hideEndScreen();matchToken++;sndStopAll();document.body.classList.remove('playing');game.classList.add('hidden');startPreBattle()});   // V25: nova partida = nova pré-batalha (novo sorteio de itens)
endChange.addEventListener('click',()=>{hideEndScreen();backSelect()});
// COM02: same discrete wind sequence for the solo and negotiated online engine.
let soloWindSeed=1,soloWindTurn=1;
function fbWindForTurn(seed,tn){let n=(seed+(tn-1)*7919)%2147483647;n=n*48271%2147483647;n=n*48271%2147483647;return tn===1?0:(n%61-30)/10}
function soloNextWind(){wind=fbWindForTurn(soloWindSeed,++soloWindTurn)}
const WALK_STEP_MS=520;
const TURN_SECONDS=25;   // V25: duração de cada turno (segundos). Antes: 15
function showTurnIntro(side){stopTurnClock();turnNo++;try{progOnTurn(side)}catch(_){}turnIntro=true;turnOverlay.style.display=(online&&side!==mySide)?'none':'flex';if(online&&side!==mySide)showToast('Turno do oponente',1000);arenaTimer.textContent=TURN_SECONDS;const token=matchToken,tn=turnNo;setTimeout(()=>{if(token!==matchToken||turnNo!==tn||turn!==side||gameOver||game.classList.contains('hidden'))return;turnOverlay.style.display='none';turnIntro=false;aimHintOnce(side);startTurnClock(side)},1100)}
function startTurnClock(side){stopTurnClock();if(AUTH.on){AUTH.clockStart();return}if(side!=='player'&&!online)return;turnDeadline=performance.now()+TURN_SECONDS*1000;const tick=()=>{const left=Math.max(0,Math.ceil((turnDeadline-performance.now())/1000));arenaTimer.textContent=left;arenaTimer.style.color=left<=3?'#ff7676':'#fff3c4';if(left<=0){stopTurnClock();if(!online)timeoutTurn(side);else if(side===mySide){netAct({t:'timeout'});timeoutTurn(side)}}};tick();turnTimerHandle=setInterval(tick,100)}
function timeoutTurn(side){if(shot||turn!==side)return;resetAimUI();const wasCharging=charging;{const fr=turnEnded(side);if(fr&&fr.killed){turnFired=false;charging=false;chargePid=null;return}}turnFired=false;charging=false;chargePid=null;if(wasCharging){mFire.classList.remove('active');showToast('Tempo esgotado \u00b7 disparo cancelado',1800)}cancelAnimationFrame(raf);fire.classList.remove('active');attackMode='normal';stepsThisTurn=0;if(side==='player'){turn='enemy';if(!online)soloNextWind();update();if(online){status.textContent='Tempo esgotado';showTurnIntro('enemy')}else{status.textContent='Tempo esgotado · turno da IA';setTimeout(aiTurnBegin,700)}}else{turn='player';if(online)wind=+((gameRng()*6)-3).toFixed(1);else soloNextWind();update();status.textContent='Tempo esgotado';showTurnIntro('player')}}
function chooseMode(mode){if(mode==='online'){openOnlineLobby();return}online=false;mySide='player';gameRng=Math.random;NET.battleOn=false;selectionPhase='player';modeScreen.classList.add('hidden');selection.classList.remove('hidden');selectTitle.textContent='PREPARANDO A BATALHA';selectSub.textContent='A IA terá uma montaria sorteada.'}
function selectHero(h){if(!online&&selectionPhase==='player'){PIL.player=myPilot();PIL.enemy=Math.random()<.5?'m':'f'}if(online){onlinePickHero(h);return}if(selectionPhase==='player'){hero=h;selectionPhase='opponent';h=LB_HEROES[Math.floor(Math.random()*LB_HEROES.length)]}   // V83/V93: a IA usa uma montaria sorteada
  enemyHero=h;fbCryonConfigure();if(hero==='Zephy'||enemyHero==='Zephy')fbZephyWarm();if(hero==='Venex'||enemyHero==='Venex')fbVenexWarm();if(hero==='Ignarok'||enemyHero==='Ignarok')fbIgnarokWarm();if(hero==='Lithorn'||enemyHero==='Lithorn')fbLithornWarm();if(fbCryonSide('player')||fbCryonSide('enemy'))fbCryonWarm();selectTitle.textContent='CARREGANDO BATALHA...';selectSub.textContent='Preparando cenário e personagens.';(fbCryonTest()?Promise.all([preloadAssets(),FB_CRYON_VIS.pending]):preloadAssets()).then(()=>{if(assetFailures.length){selectTitle.textContent='ERRO AO CARREGAR IMAGENS';selectSub.textContent='Arquivos ausentes: '+assetFailures.join(', ');return}selection.classList.add('hidden');startPreBattle()})}
// V25: entra na arena (depois da pré-batalha)
function enterBattle(){const t=pbToken;(mapReadyP||Promise.resolve(false)).then(ok=>{if(t===pbToken&&ok&&curMapId===mapFinalId){pbHideCount();prebattle.classList.add('hidden');prebattle.classList.remove('go');pbLocalActions(false);enterBattleNow()}})}
function enterBattleNow(){game.classList.remove('hidden');document.body.classList.add('playing');reset();status.textContent=online?'Partida online':'Sua vez · IA com precisão aproximada de 75%';startMatchIntro();NET.battleOn=online;if(!drawStarted){drawStarted=true;draw()}try{v46Enter()}catch(_){}}
function backSelect(){FB_CRYON_VIS.sides={player:false,enemy:false};FB_CRYON_VIS.compare=false;if(AUTH.on){authLeave();return}if(online)netLeave();matchToken++;pbClear();prebattle.classList.add('hidden');sndStopAll();document.body.classList.remove('playing');game.classList.add('hidden');selection.classList.add('hidden');modeScreen.classList.remove('hidden');selectionPhase='player';cancelAnimationFrame(raf)}
function reset(){try{v46Reset()}catch(_){}turnNo=0;walkEnd={player:0,enemy:0};holdState.dir=0;if(!online){soloWindSeed=1+Math.floor(gameRng()*2147483646);soloWindTurn=1;wind=0;}debrisFx=[];dustFx=[];kFx=[];boomFx=[];quakeFx=[];burstFx=[];resetPose();initPlatforms();turnFired=false;fellSide='';fallStart={player:0,enemy:0};stopTurnClock();hideEndScreen();gameOver=false;defeatFxTriggered=false;walkVis={player:null,enemy:null};arenaToast.classList.remove('show');const scenario=fbCen05Stage();px=scenario?scenario.m.spawns[0]:wxMap(135);ex=scenario?scenario.m.spawns[1]:wxMap(745);php=ehp=100;try{hpInit()}catch(_){}turn='player';try{camSnap()}catch(_){}shot=null;power=0;charging=false;aimPanel=false;aimDrag=null;bombs=[];bombRun=null;emoFx=[];setPower(0);facing=1;aimDir.player=1;aimDir.enemy=-1;damageFx=[];hitFx=[];hpBarUntil={player:0,enemy:0};craters=[];aimLock=false;lastAim.player=lastAim.enemy=null;lastImpact.player=lastImpact.enemy=null;terrainLayer=null;poisonClouds=[];FOG.ends=0;FOG.last=-1;hitReact=null;shakeUntil=0;moveFxUntil=0;moveStart=0;moveBob=0;special=0;enemySpecial=0;attackMode='normal';aimGuideUntil=0;recoilStart=0;recoilPower=0;recoilShooter='';recoilAttack='normal';stepsThisTurn=0;aiMovingUntil=0;aiMoveStart=0;aiMoveFrom=ex;aiMoveTo=ex;enemyMoveFxUntil=0;enemyMoveStart=0;enemyFacing=-1;aiSpecial=0;lastSpecialAward={player:-1,enemy:-1};if(keepItemsOnce){keepItemsOnce=false;resetItemFx()}else drawItems();update();}
function windUI(){   // V77: atualiza o indicador de vento (direção, força, cor, velocidade das rajadas e medidor)
  const w=+wind||0,m=Math.abs(w),box=document.getElementById('hudWind');if(!box)return;
  const lv=m<.1?0:m<1?1:m<1.8?2:m<2.4?3:4,words=['CALMO','BRISA','MODERADO','FORTE','TEMPESTADE'];
  arenaWind.textContent=m.toFixed(1);
  box.classList.toggle('neg',w<0);box.classList.toggle('calm',lv===0);
  box.classList.remove('l1','l2','l3','l4');box.classList.add('l'+Math.max(1,Math.min(4,lv||1)));
  box.style.setProperty('--wd',(2.4-Math.min(m,3)*.55).toFixed(2)+'s');
  document.getElementById('wgWord').textContent=words[lv];
  document.getElementById('wgFill').style.width=(Math.min(m,3)/3*50)+'%';
  box.setAttribute('aria-label','Vento '+(w<0?'para a esquerda':w>0?'para a direita':'calmo')+', '+m.toFixed(1)+' metros por segundo');
}
function update(){const activeSpecial=uiSide()==='enemy'?enemySpecial:special;specialBtn.disabled=activeSpecial<3;if(typeof mSpecial!=='undefined')mSpecial.disabled=activeSpecial<3;applyAttackUI();applyFaceUI();{const pa='imagens/avatar_piloto_'+pilotOf('player')+'.png',ea='imagens/avatar_piloto_'+pilotOf('enemy')+'.png';if(!hudPAv.src.endsWith(pa))hudPAv.src=pa;if(!hudEAv.src.endsWith(ea))hudEAv.src=ea}hudPName.textContent=online?(mySide==='player'?'VOCÊ':'OPONENTE'):'VOCÊ';hudEName.textContent=online?(mySide==='enemy'?'VOCÊ':'OPONENTE'):'IA';fbElHud();hudPhp.textContent=php+'%'+(poisonLeft.player>0?' \u2620'+poisonLeft.player:'');hudEhp.textContent=ehp+'%'+(poisonLeft.enemy>0?' \u2620'+poisonLeft.enemy:'');if(fbBalanceActive()){if(fbFreeze.player)hudPhp.textContent+=' ❄';if(fbFreeze.enemy)hudEhp.textContent+=' ❄';}hudPFill.style.width=php+'%';hudEFill.style.width=ehp+'%';try{hudEnergy()}catch(_){}try{hudRankSet()}catch(_){}windUI();if(typeof renderItemUI==='function')renderItemUI()}
// V61: removidas tank(), skinTank() e drawOpponent() (desenho antigo dos heróis no canvas principal; sem nenhuma chamada desde a V54.1).
let terrainLayer=null,terrainLayerHasImage=false,terrainCutCount=0;
// V135/V137: CRATERA OVAL. Largura e profundidade fixas POR TIRO (tabela BOWL_SPEC, chave = raio nominal da cratera); o raio de DANO nao muda.
// V137: o contorno agora e uma ELIPSE (antes: fundo reto + laterais inclinadas = parecia trapezio/triangulo). Meia-elipse para baixo (profundidade d) e para cima (up).
//   Padrao Ignarok (r 24,84): 80 x 15 | Padrao Lithorn (r 31,05): 80 x 15 | Especial Ignarok (r 45): 140 x 15 | Especial Lithorn (r 55): 170 x 25 | Raio do Zephy (r 10): 30 x 11
// Qualquer outro raio (ex.: terremoto antigo do Dolmen) usa a formula: largura = 2 x r x 1,6 e profundidade = min(14, r).
const BAL_BOWL_SPEC=[{r:40,w:100,d:25},{r:48,w:150,d:30},{r:38,w:120,d:15}];
const BOWL_SPEC=[{r:24.84,w:80,d:15},{r:31.05,w:80,d:15},{r:45,w:140,d:15},{r:55,w:170,d:25},{r:10,w:30,d:11}];
const CRATER_W=1.6,CRATER_DEPTH=14;
function bowlDims(c){
  if(c.bw)return c.bw;
  let hw=c.r*CRATER_W,d=Math.min(CRATER_DEPTH,c.r);
  for(const e of (c.bal?BAL_BOWL_SPEC.concat(BOWL_SPEC):BOWL_SPEC)){if(Math.abs(c.r-e.r)<.05){hw=e.w/2;d=e.d;break}}
  return c.bw={hw,d,up:Math.max(d,c.r*.8)};
}
function bowlPath(g,c,grow){   // contorno oval (grow = px a mais em volta, para a borda escura)
  const B=bowlDims(c),hw=B.hw+grow,N=56,top=[],bot=[];
  for(let i=0;i<=N;i++){const t=Math.PI*i/N,cx=Math.cos(t),sy=Math.sin(t);top.push([c.x+hw*cx,c.y-(B.up+grow)*sy]);bot.push([c.x+hw*cx,c.y+(B.d+grow)*sy])}
  g.beginPath();top.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));for(let i=N;i>=0;i--)g.lineTo(bot[i][0],bot[i][1]);g.closePath();
}
function carveCrater(tc,c){
  if(c.bowl){
    tc.save();tc.globalCompositeOperation='source-atop';tc.fillStyle='rgba(38,24,12,.6)';bowlPath(tc,c,6);tc.fill();tc.restore();
    tc.save();tc.globalCompositeOperation='destination-out';bowlPath(tc,c,0);tc.fill();tc.restore();return;
  }
  tc.save();tc.globalCompositeOperation='source-atop';
  const g=tc.createRadialGradient(c.x,c.y,c.r*.92,c.x,c.y,c.r+11);
  g.addColorStop(0,'rgba(38,24,12,.85)');g.addColorStop(1,'rgba(38,24,12,0)');
  tc.fillStyle=g;tc.beginPath();tc.arc(c.x,c.y,c.r+11,0,Math.PI*2);tc.fill();tc.restore();
  tc.save();tc.globalCompositeOperation='destination-out';tc.beginPath();tc.arc(c.x,c.y,c.r,0,Math.PI*2);tc.fill();tc.restore();
}
function buildTerrainLayer(){
  const scenario=fbCen05Stage();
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
  if(scenario)FrontlineCenarios.resetForeground(scenario);
  for(const c of craters){if(c.authMask){if(AUTH.v2)window.fbV2Floor(tc);else authReapply(tc);continue}if(c.col||c.chip)islandApplyClear(c,tc);else{if(!scenario)carveCrater(tc,c);carveMask(c,tc)}}
  if(scenario)FrontlineCenarios.syncRemoved(scenario,tc,GM);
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
      if(q.vy>0){const gy=(q.x>=0&&q.x<=WORLD_W)?ground(q.x):9999;
        if(gy<9000&&q.y+q.s*.45>=gy){q.y=gy-q.s*.45;q.vy=-q.vy*.3;q.vx*=.55;q.vr*=.5;q.bounces++;q.life=Math.min(q.life,age+(q.bounces>=2?500:900));if(q.bounces>=2){q.rest=true;q.vx=q.vy=q.vr=0}}}
    }
    const al=Math.min(1,(q.life-age)/350);
    g.save();g.globalAlpha=al;g.translate(q.x,q.y);g.rotate(q.rot);g.drawImage(q.img,-q.sz/2,-q.sz/2);g.restore();
    alive.push(q);
  }
  debrisFx=alive;
}
function addCrater(x,y,power=1,rOverride=0){
  const r=rOverride>0?rOverride:Math.max(26*CHAR_SCALE,Math.min(66*CHAR_SCALE,36*CHAR_SCALE*power)),cx0=Math.max(r*.5,Math.min(WORLD_W-r*.5,x));
  const c={x:cx0,y:Math.min(470,y),r};if(fbBalanceActive())c.bal=true;
  if(r>=8&&(!GM||y>=ground(cx0)-6))c.bowl=true;   // V135: tigela rasa e larga; se o impacto foi ACIMA do chao (barriga de saliencia) mantem o circulo
  spawnTerrainDebris(c);craters.push(c);
  if(!terrainLayer)buildTerrainLayer();
  else{const tc=terrainLayer.getContext('2d'),scenario=fbCen05Stage();if(!scenario)carveCrater(tc,c);carveMask(c,tc);if(scenario)FrontlineCenarios.syncRemoved(scenario,tc,GM);terrainCutCount=craters.length}
}
// CEN05B3.3: arte lateral exclusiva do Ignarok, fora da superficie caminhavel.
const fbIgnEdgeArt=['esq','dir'].map(side=>{const img=new Image();img.src='imagens/cenarios/caldeira_ignarok/precipicio_'+side+'_b33.png';return img});
function fbDrawIgnEdgeArt(){
  if(curMapId!=='cen05_ignarok'||!fbCen05Stage()||!GM)return;
  for(let side=0;side<2;side++){
    const img=fbIgnEdgeArt[side],edge=side?GM_W-1:0,dx=side?GM_W:-48;
    if(!img.complete||img.naturalWidth!==48||img.naturalHeight!==GM_H||CAM.x>=dx+48||CAM.x+CAM.w<=dx)continue;
    let start=-1;
    for(let y=0;y<=GM_H;y++){
      const solid=y<GM_H&&GM[y*GM_W+edge];
      if(solid&&start<0)start=y;
      if(!solid&&start>=0){cx.drawImage(img,0,start,48,y-start,dx,start,48,y-start);start=-1}
    }
  }
}
function drawTerrainLayer(){
  const ready=groundImg.complete&&groundImg.naturalWidth>0;
  if(!terrainLayer||terrainCutCount!==craters.length||(ready&&!terrainLayerHasImage))buildTerrainLayer();
  fbDrawIgnEdgeArt();
  const l=Math.max(0,CAM.x),r=Math.min(WORLD_W,CAM.x+CAM.w);if(r>l)cx.drawImage(terrainLayer,l,0,r-l,GM_H,l,0,r-l,GM_H);   // V146: so o trecho visivel do mundo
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
function platformImpactOnSegment(x0,y0,x1,y1,radius=(shot&&shot.radius)||3){
  if(!platforms.length)return null;
  const rr=Math.min(radius*.5,7),dx=x1-x0,dy=y1-y0,steps=Math.max(2,Math.ceil(Math.hypot(dx,dy)));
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
  const mo=muzOff(enemyHero,'enemy');let x=ex-mo.dx,y=ground(ex)-mo.dy,vx=-Math.cos(a)*str,vy=-Math.sin(a)*str;
  for(let i=0;i<500;i++){
    const x1=x+vx,y1=y+vy,pi=platformImpactOnSegment(x,y,x1,y1),gi=terrainImpactOnSegment(x,y,x1,y1),ci=projectileCharacterImpact(pr,x,y,x1,y1);
    if(pi&&(!gi||pi.t<gi.t)&&(!ci||pi.t<ci.t))return true;
    if(gi||ci)return false;
    x=x1;y=y1;vx+=wind*.004;vy+=.115;if(x<0||x>WORLD_W||y>520)break;
  }
  return false;
}
// Tiro que acerta a ilha: abre um buraco (mesmo tamanho da cratera do chão). Quando sobra quase nada, a ilha some.
function damagePlatform(p,x,y,special){
  const S=CHAR_SCALE,power=special?1.55:1,r=Math.max(26*S,Math.min(66*S,36*S*power))*PLATFORM_CRATER*(p.craterK||1)*(special?1:NORMAL_CRATER_K),c={x:x-p.x,y:y-p.y,r};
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
  miramo:{id:'miramo',name:'FORJAS DE MIRAMO',bg:'imagens/cenario_kaelen_largo.jpg',floor:'imagens/piso_kaelen.png',skyTop:'#0e2875',
    chao:{x:15,y:264,w:870,h:202,mask:MIRAMO_FLOOR_MASK},
    plats:[{id:'pilar',cx:450,cy:256,w:54,th:180,src:'imagens/pilar_kaelen.png',mask:MIRAMO_PILLAR_MASK,obstacle:true,behind:true,craterK:.9,deadRatio:.55}],
    weight:(a,b)=>(a==='Ignarok'||b==='Ignarok')?2:1},
    // V41: CAVERNA DOS CRISTAIS: piso FINO (frágil: cai fácil no abismo) + DOLMEN de pedra no centro (cobertura resistente: crateras 30% menores e só cai com 70% destruído). O dobro de chance quando há um Lithorn.
    caverna:{id:'caverna',name:'CAVERNA DOS CRISTAIS',bg:'imagens/cenario_caverna_largo.jpg',floor:'imagens/piso_caverna.png',skyTop:'#1e121a',skyBase:752,
      chao:{x:55,y:300,w:790,h:95,mask:CAVERNA_FLOOR_MASK},
      plats:[{id:'dolmen',cx:450,cy:250,w:150,th:115,src:'imagens/dolmen_obstaculo.png',mask:CAVERNA_DOLMEN_MASK,obstacle:true,behind:true,craterK:.7,deadRatio:.3}],
      weight:(a,b)=>(a==='Lithorn'||b==='Lithorn')?2:1},
    // V41: SELVA DOS ANCESTRAIS: piso IRREGULAR (morro à esquerda, vale no meio, subida à direita), sem obstáculo.
    selva:{id:'selva',name:'SELVA DOS ANCESTRAIS',bg:'imagens/cenario_selva_largo.jpg',floor:'imagens/piso_selva.png',skyTop:'#1c5d68',skyBase:752,
      chao:{x:15,y:232,w:870,h:233,mask:SELVA_FLOOR_MASK},plats:[],
      weight:()=>1},
    // V41: CÉUS DE ADIUM: 4 ILHAS FLUTUANTES espalhadas em alturas diferentes (cada jogador começa numa ponta; quem cai no vazio perde).
    ceu:{id:'ceu',name:'CÉUS DE ADIUM',bg:'imagens/cenario_ceu_lyra_largo.jpg',floor:'imagens/piso_ceu_lyra.png',skyTop:'#031039',skyBase:752,
      chao:{x:0,y:170,w:900,h:300,mask:CEU_FLOOR_MASK},plats:[],islands:true,walkLo:8,walkHi:892,
      weight:()=>1}
};
// CEN05B2: novo catálogo do treino e do multiplayer oficial V2. MAPS legado apenas para compatibilidade.
let cen05Active=null;
function fbCen05Local(){return !online&&!AUTH.on}
function fbCen05Enabled(){return fbCen05Local()||(online&&AUTH.on&&AUTH.v2)}
function fbCen05Map(id){return window.FrontlineCenarios&&Object.hasOwn(FrontlineCenarios.maps,id)?FrontlineCenarios.maps[id]:null}
function fbCen05Stage(){return fbCen05Enabled()&&cen05Active?.m.id===curMapId?cen05Active:null}
function fbMapFor(id){return Object.hasOwn(MAPS,id)?MAPS[id]:(fbCen05Enabled()?fbCen05Map(id):null)}
function fbMapPool(finalMap){return fbCen05Enabled()&&fbCen05Map(finalMap)?FrontlineCenarios.ids:Object.keys(MAPS).filter(id=>!MAPS[id].hidden||id===finalMap)}
let curMapId='ceu',mapFinalId='ceu',mapReadyP=Promise.resolve(),mapLoadGeneration=0,mapCommittedId=null;
  CHAO=thickenFloor(MAPS.ceu);   // V85: piso inicial (antes era o campo clássico, removido)
// COM01: stage images independently; a late request must not replace a newer arena.
function loadMapImg(img,src){
  return new Promise(resolve=>{
    if(img.complete&&img.naturalWidth>0&&img.src.endsWith(src)){resolve(true);return}
    let done=false;const finish=ok=>{if(done)return;done=true;clearTimeout(timer);img.onload=null;img.onerror=null;resolve(ok)};
    const timer=setTimeout(()=>finish(false),15000);
    img.onload=()=>finish(img.naturalWidth>0);img.onerror=()=>finish(false);img.src=src;
    if(img.complete&&img.naturalWidth>0)finish(true);
  });
}
function thickenFloor(m){
  // MP12: BAL01/V2 follows the original silhouette; legacy online remains unchanged.
  if(!online||AUTH.v2)return m.chao;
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

function worldChao(c){   // V146: piso 1,25x mais largo (imagem e mascara), centrado no mundo; a altura nao muda
  if(c._wc)return c._wc;
  const w2=Math.round(c.w*FLOOR_K),raw=atob(c.mask),out=new Uint8Array(Math.ceil(w2*c.h/8));
  for(let x=0;x<w2;x++){const sx=Math.min(c.w-1,Math.floor((x+.5)/FLOOR_K));for(let y=0;y<c.h;y++){const i=y*c.w+sx;if((raw.charCodeAt(i>>3)>>(7-(i&7)))&1){const j=y*w2+x;out[j>>3]|=128>>(j&7)}}}
  let bin='';for(let i=0;i<out.length;i+=8192)bin+=String.fromCharCode(...out.subarray(i,i+8192));
  return c._wc={x:Math.round(wxMap(c.x)),y:c.y,w:w2,h:c.h,mask:btoa(bin)};
}
function worldPlats(m){return m._wp||(m._wp=m.plats.map(d=>Object.assign({},d,{cx:wxMap(d.cx)})))}   // obstaculos (pilar/dolmen) mudam de lugar, nao de tamanho
// COM01: commit sky, floor, geometry and obstacles together only after all assets are ready.
async function applyMap(id,{strict=false,current=()=>true}={}){
  const generation=++mapLoadGeneration,m=fbMapFor(id);
  if(!m){if(strict||String(id).startsWith('cen05_'))return false;return applyMap('ceu',{current})}
  const valid=()=>generation===mapLoadGeneration&&current();
  if(m.cen05){
    const a=await FrontlineCenarios.prepare(m,loadMapImg,()=>valid()&&fbCen05Enabled());
    if(!a||!valid()||!fbCen05Enabled()){if(valid())netLog('mapa '+id+' não carregou');return false}
    skyImg=a.images.bg;groundImg=a.images.floor;cen05Active=a;
    curMapId=m.id;mapCommittedId=m.id;CHAO=m.chao;MAPW={lo:m.walkLo,hi:m.walkHi};
    PLATFORM_DEFS=[];SKY_TOP_FILL=m.skyTop;terrainLayer=null;
    return true;
  }
  const stage=(old,src)=>old?.complete&&old.naturalWidth>0&&old.src.endsWith(src)?old:new Image();
  const sky=stage(skyImg,m.bg),floor=stage(groundImg,m.floor);
  const props=m.plats.filter(d=>d.mask&&d.src).map(d=>[d,stage(d.img,d.src)]);
  const loaded=await Promise.all([loadMapImg(sky,m.bg),loadMapImg(floor,m.floor),...props.map(([d,img])=>loadMapImg(img,d.src))]);
  if(!valid())return false;
  if(!loaded.every(Boolean)){netLog('mapa '+id+' não carregou');return !strict&&id!=='ceu'?applyMap('ceu',{current}):false}
  const chao=worldChao(thickenFloor(m)); // geometry before committing visual references
  skyImg=sky;groundImg=floor;cen05Active=null;for(const [d,img] of props)d.img=img;
  // worldPlats caches descriptors; refresh their Image references after successful load.
  m._wp=null;const platforms=worldPlats(m);
  curMapId=m.id;mapCommittedId=m.id;CHAO=chao;MAPW={lo:wxMap(m.walkLo||50),hi:wxMap(m.walkHi||850)};
  PLATFORM_DEFS=platforms;SKY_TOP_FILL=m.skyTop;SKY_BASE_PX=m.skyBase||803;terrainLayer=null;
  return true;
}
function pickMap(){
  if(fbCen05Local()&&window.FrontlineCenarios){
    const forced=new URLSearchParams(location.search).get('cenario');
    return FrontlineCenarios.choose(gameRng,forced);
  }
  const ids=Object.keys(MAPS).filter(id=>!MAPS[id].hidden);
  // Current V2 gateway draws uniformly from the official catalogue. Keep legacy P2P weights unchanged.
  if(!online||AUTH.v2)return ids[Math.min(ids.length-1,Math.floor(gameRng()*ids.length))];
  const w=ids.map(id=>Math.max(0,MAPS[id].weight(hero,enemyHero)));let r=gameRng()*w.reduce((a,b)=>a+b,0);
  for(let i=0;i<ids.length;i++){r-=w[i];if(r<0)return ids[i]}return ids[0];
}
function mapThumbHTML(m){   // miniatura montada com as próprias imagens do mapa
  if(m.cen05)return '<div class="mapTh" style="background-image:url(\''+m.thumb+'\');background-size:cover;background-position:center"></div>';
  const px=x=>((x-(WORLD_W-VIEW_W)/2)/9).toFixed(2),py=y=>(y/4.7).toFixed(2),im=(src,x,y,w)=>'<img alt="" src="'+src+'" style="left:'+px(x)+'%;top:'+py(y)+'%;width:'+px(w)+'%">';
  let h='<div class="mapTh" style="background-size:'+Math.round(WORLD_W/VIEW_W*100)+'% auto;background-image:url(\''+m.bg+'\')">';
  for(const d of m.plats)if(d.behind)h+=im(d.src,wxMap(d.cx)-d.w/2,d.cy-d.th/2,d.w);
  h+=im(m.floor,wxMap(m.chao.x),m.chao.y,m.chao.w*FLOOR_K);
  for(const d of m.plats)if(!d.behind)h+=im(d.src,wxMap(d.cx)-d.w/2,d.cy-d.th/2,d.w);
  return h+'</div>';
}
function pbBuildMapBox(finalMap){const box=document.getElementById('pbMapBox'),nm=document.getElementById('pbMapName');box.className='pbMapBox spin';nm.className='';nm.textContent='\u00a0';box.innerHTML=fbMapPool(finalMap).map(id=>mapThumbHTML(fbMapFor(id))).join('')}
setTimeout(()=>{try{for(const id of FrontlineCenarios.ids){const i=new Image();i.src=FrontlineCenarios.maps[id].thumb}}catch(_){}},1500); // somente miniaturas do catálogo novo
function drawHpBars(){const now=performance.now();for(const side of ['player','enemy']){if(now>hpBarUntil[side])continue;const x=side==='player'?visX('player',px):visX('enemy',ex),hp=side==='player'?php:ehp,y=ground(x)+13,w=92,h=11;cx.save();cx.fillStyle='rgba(8,15,25,.88)';cx.fillRect(x-w/2-2,y-2,w+4,h+4);cx.fillStyle=hp>55?'#36d66b':hp>25?'#ffd43b':'#ff4d4d';cx.fillRect(x-w/2,y,w*(hp/100),h);cx.strokeStyle='rgba(255,255,255,.9)';cx.lineWidth=1;cx.strokeRect(x-w/2,y,w,h);cx.font='bold 10px Arial';cx.textAlign='center';cx.fillStyle='#fff';cx.fillText(hp+'%',x,y+9);cx.restore();}}
// ===== V24: o ESPECIAL enche +1 a CADA TURNO do jogador (acertando ou errando). Máximo 3. (O turno em que o especial é usado também conta.) =====
const SPECIAL_PER_TURN=1;
function gainSpecialTurn(side){}   // V116: a energia agora vem do DISPARO padrão (enGain), não do turno
// fim de turno de "side": +1 de especial para ele e passa 1 turno dos efeitos de item do OUTRO lado
function turnEnded(side){
  const fr=fogTurnEnd(side);if(fbBalanceActive())fbFreeze[side]=0;fogNextTurn();   // V63: a névoa causa o dano do especial AO FIM do turno de quem está nela
  gainSpecialTurn(side);tickItemFx(side==='player'?'enemy':'player');
  return fr;
}
// V67: IMPACTO EXPRESSIVO (vale para todo dano de projétil): clarão, linhas de impacto, onda de choque no chão e tremor proporcional ao dano
let IMPX=[];
function addImpactPunch(x,gy,dmg,heavy){
  const now=performance.now(),R=Math.random,S=CHAR_SCALE,k=Math.min(1.6,.55+(dmg/HP_K)/30)*(heavy?1.3:1),lines=[];
  for(let i=0;i<(heavy?14:9);i++)lines.push({a:R()*Math.PI*2,l:(26+R()*34)*S*k,w:(1.6+R()*2.4)*S*k});
  IMPX.push({x,y:gy-48*S,gy,t:now,k,heavy,lines});if(IMPX.length>8)IMPX.shift();
  const amp=Math.min(9,2.5+(dmg/HP_K)*.14)*(heavy?1.25:1),dur=heavy?320:220;if(now>shakeUntil||amp>shakeAmp){shakeAmp=amp;shakeDur=dur;shakeUntil=now+dur}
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
function addHitFx(x,y,dmg,heavy,k,mult,tier,element){const now=performance.now(),custom=fbVfxHas(element);if(!custom)try{addImpactPunch(x,y,dmg,heavy||tier==='perfect')}catch(_){}damageFx.push({x,y:y-(132*CHAR_SCALE+26),dmg,heavy:!!heavy,mult:mult||1,tier:tier||null,dur:tier?FBRegras.FEEDBACK.duration_ms:1500,start:now});if(!custom)hitFx.push({x,y:y-25*CHAR_SCALE,start:now,k:k||1});}   // V124: tier = qualidade do acerto (rótulo); o PERFECT também reforça o tremor
const SHOW_MISS_FX=true;   // V124: false = não mostra o 'MISS!' quando o tiro erra (o resto do feedback continua)
function addMissFx(x,y){   // V124: 'MISS!' no ponto onde o tiro caiu sem causar dano
  if(!SHOW_MISS_FX)return;const now=performance.now();damageFx.push({x,y:Math.min(y,430)-34,dmg:0,label:FBRegras.FEEDBACK.labels.miss,kind:'miss',heavy:false,mult:1,tier:null,dur:FBRegras.FEEDBACK.duration_ms,start:now});
}
const HIT_STYLE={perfect:{size:27,fill:['#fffbe0','#ffd54a','#ff9a1a'],stroke:'#4a2400'},excellent:{size:21,fill:['#fff0d6','#ffb347','#ff7a1a'],stroke:'#3a1a00'},good:{size:19,fill:['#eaffd6','#8ce36b','#2fa84a'],stroke:'#0f2a10'},partial:{size:17,fill:['#eef8ff','#9fd8ff','#4a9be0'],stroke:'#0b2036'}};   // V124: cores do rótulo por qualidade
// ===== Special-attack impact effects (overlay canvas above the characters) =====
let poisonClouds=[],hitReact=null,shakeUntil=0,shakeDur=1,shakeAmp=0,fxCv=null,fxCx=null,aimCv=null,aimCx=null;   // V43: aimCv = camada só das alças da mira (acima dos botões)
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
  if(hero==='Venex')return;   // V66: o impacto do especial da Véspera não tem tremor; só a névoa (drawFogLayer) aparece
  if(hero==='Lithorn'){if(!skipBoom)addQuakeFx(x,0,true);if(!blocked)hitReact={side,start:performance.now(),fire:true,dir};return}   // V26: terremoto do Lithorn
  if(hero==='Ignarok'){if(!skipBoom)addBigExplosion(x,y,dir);if(!blocked)hitReact={side,start:performance.now(),fire:true,dir};return}   // V24: o especial do Ignarok agora é a GRANDE EXPLOSÃO
}
// ===== V26: DOLMEN — constantes do especial TERREMOTO e do ataque comum =====
const DOLMEN_SPECIAL_AREA=50;   // V121: raio de dano aprovado do especial do Lithorn (antes 115)   // V37: antes 100 (área de DANO do terremoto, +15%)                       // área (px do jogo) em que o terremoto causa dano cheio, a partir do ponto de impacto
const DOLMEN_QUAKE={n:3,gap:48,r:40,center:1.10,outer:.90,onTarget:.70};   // V57: cratera do MEIO +10% (44), as de fora -10% (36); se o terremoto ACERTA o alvo, todas ficam 30% menores   // V40: r 38 -> 43 (+13%). Antes da V37: gap 46 / r 32   // V37: antes gap 46 / r 32 (raio de DESTRUIÇÃO de cada cratera +19%; largura total do buraco ~+15%)                // o terremoto abre 3 crateras em fila: espaçamento entre elas e raio de cada uma
const DOLMEN_NORMAL_DMG_MULT=1.15;   // V57: ataque padrão do Lithorn causa +15% de dano
function baseDmgOf(h,atk){return atk==='special'?SPECIAL_DMG:(h==='Lithorn'?10*DOLMEN_NORMAL_DMG_MULT:10)}
const DOLMEN_NORMAL_CRATER=27;                       // cratera do ataque comum do Lithorn (a padrão é ~22)
// V45: yRef (opcional) = altura REAL do impacto quando o tiro acertou a barriga de uma ilha: as crateras vizinhas procuram a borda de baixo mais próxima dessa altura
function edgeYNear(x,yRef){const xi=Math.max(0,Math.min(GM_W-1,Math.floor(x)));for(let d=0;d<=60;d++){for(const y of [yRef+d,yRef-d]){if(y>=1&&y<GM_H-3&&solidAt(xi,y)&&!solidAt(xi,y+3))return y}}return yRef}
const LITHORN_QUAKE_LEGACY=false;   // V121: false = o especial do Lithorn abre UMA cratera de 55 px (ajustada por você em 21/12/2026; antes 70) | true = volta ao terremoto antigo de 3 crateras em fileira
function lithornSpecialCrater(x,yRef){   // yRef undefined = no chão sob o impacto
  if(LITHORN_QUAKE_LEGACY){dolmenQuakeCraters(x,yRef,false);return}
  const r=FBRegras.SKILLS.special.Lithorn.crater_radius_px;addCrater(x,yRef===undefined?ground(x):yRef,1,r);
}
function dolmenQuakeCraters(x,yRef,onTarget){   // V57: onTarget=true quando o golpe acertou o alvo (direto ou na área): crateras 30% menores
  const offs=[0];for(let k=1;k<=(DOLMEN_QUAKE.n-1)/2;k++){offs.push(-k*DOLMEN_QUAKE.gap,k*DOLMEN_QUAKE.gap)}
  const kk=onTarget?DOLMEN_QUAKE.onTarget:1;
  for(const o of offs){const xx=Math.max(20,Math.min(WORLD_W-20,x+o)),rr=Math.round(DOLMEN_QUAKE.r*(o===0?DOLMEN_QUAKE.center:DOLMEN_QUAKE.outer)*kk*10)/10;addCrater(xx,yRef===undefined?ground(xx):(o===0?yRef:edgeYNear(xx,yRef)),1,rr)}
}
// ===== V26: efeito do TERREMOTO: anéis de poeira no chão, rachaduras incandescentes, pedras voando, poeira e tremor forte =====
let quakeFx=[];
function addQuakeFx(x,y,onGround){
  if(fbVfxHas('Lithorn')){shakeDur=950;shakeAmp=13;shakeUntil=performance.now()+950;return}
  const now=performance.now(),R=Math.random,gy=onGround?Math.min(ground(Math.max(0,Math.min(WORLD_W,x))),440):y,rocks=[],dust=[],cracks=[];
  for(let i=0;i<26;i++)rocks.push({a:-Math.PI/2+(R()-.5)*1.9,sp:2.2+R()*6.4,sz:2.6+R()*4.4,rot:R()*6.28,vr:(R()-.5)*.35,life:900+R()*900,glow:R()<.4,ox:(R()-.5)*110});
  for(let i=0;i<16;i++)dust.push({ox:(R()-.5)*200,sz:16+R()*22,delay:R()*260,life:900+R()*700,rise:14+R()*42,drift:(R()-.5)*44});
  for(const sg of [-1,1])for(let k=0;k<3;k++){
    const pts=[],start=64+k*10;let dx=start,cyo=0;
    for(let j=0;j<8;j++){const xx=x+sg*dx,gg=ground(Math.max(0,Math.min(WORLD_W,xx)));if(gg<FALL_Y&&gg>0)pts.push([sg*dx,gg-gy-1+cyo]);dx+=(10+R()*12)*(.8+R()*.4);cyo=(R()-.5)*4}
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
// ===== V24: GRANDE EXPLOSÃO (especial do Ignarok): clarão, bola de fogo, onda de choque, coluna de fumaça em cogumelo, estilhaços e brasas =====
let boomFx=[];const BOOM_Z=1.15;   // BOOM_Z = tamanho da explosão (1 = padrão). Aumente para ficar maior
function addBigExplosion(x,y,dir){
  if(fbVfxHas('Ignarok')){shakeDur=640;shakeAmp=15;shakeUntil=performance.now()+shakeDur;return}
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
function addHitBurst(x,y,hero,coveredByDirect=false,legacyOnly=false){
  // An illustrated direct attack already renders its primary effect on the target.
  if(!legacyOnly&&coveredByDirect&&(hero==='Cryon'||hero==='Ignarok'||hero==='Zephy'||hero==='Lithorn'||hero==='Venex')&&fbVfxHas(hero))return;
  if(!legacyOnly&&fbVfxCall('hit',hero,x,y,performance.now()))return;
  const now=performance.now(),R=Math.random,fire=(hero==='Ignarok'||hero==='Lithorn'),parts=[];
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
//  Dá tempo de sair: quem deixa a área durante o próprio turno não leva o dano da névoa. O dano sai antes da passagem de turno.
//  Visual: duas camadas (atrás e na frente dos personagens), texturas de fumaça geradas por código (ruído fractal), sem arquivos extras.
// ===================================================================================================================
const FOG={r:FBRegras.SKILLS.special.Venex.damage_radius_px,turns:FBRegras.SKILLS.special.Venex.target_turns,dyingMs:1100,enterMs:720,ends:0,last:-1};   // r e turns vêm de FBRegras.SKILLS.special.Venex (V132: raio 75, decisão do usuário em 21/12/2026; antes 60) | r = raio da névoa (px) | turns = duração em turnos | ends/last = contadores internos (1 dano por início de turno)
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
  const now=performance.now(),R=Math.random,TAU=Math.PI*2,cxp=Math.max(10,Math.min(WORLD_W-10,x)),g0=ground(cxp),gy=g0<FALL_Y-4?g0:(iy!==undefined?iy:g0);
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
    atkMult:(1+(aS.attack-5)*.075)*chipA,atk:hpStatsOf(ownerSide).atk,chipA,puffs,spores,bubbles,burst,drops:[],pulseAt:0,pulseTo:null});
  try{fogTextures()}catch(_){}
  showToast('\u2620 TOXIC FOG! Anyone inside takes damage at the end of each turn (3 turns)',2600);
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
    hpApply(side,dmg*HP_K);
    hpBarUntil[side]=now+3000;damageFx.push({x:tx,y:ground(tx)-(132*CHAR_SCALE+26),dmg:dmg*HP_K,label:'-'+(dmg*HP_K),kind:'poison',heavy:false,mult:1,start:now});res.hit=true;
    try{addHitReact(side,tx<c.x?-1:1,'Venex')}catch(_){}
    if((side==='player'?php:ehp)<=0)res.killed=true;
  }
  if(res.hit)update();
  return res;
}
// V63: FIM de um turno (depois de o personagem jogar e se mover): quem NÃO é a dona e AINDA está dentro da névoa leva o dano do especial. Devolve {killed,hit}.
// Antes (V57-V62) o dano saía no INÍCIO do turno do alvo, sem tempo de sair; agora ele joga primeiro e pode escapar da área.
function fogTurnEnd(side){
  const res={killed:false,hit:false};
  // V116: fim do turno de "side" (o ALVO): 1º a névoa (se ele ainda estiver dentro), depois o veneno do ataque padrão. Para no dano letal (igual ao servidor: fb_effects.turn_end).
  if(gameOver||(!poisonClouds.length&&!poisonLeft[side]))return res;
  const now=performance.now(),R=Math.random,tx=side==='player'?px:ex,ty=ground(tx)-43*CHAR_SCALE,sk=FBRegras.SKILLS.special.Venex;
  for(const c of poisonClouds){
    if(c.dying||c.owner===side)continue;
    if(distToChar(side,c.x,c.cy,c.r)>c.r)continue;   // dentro = a silhueta do alvo toca o raio da névoa
    const chipD=itemFx[side].def>0?ITEM_CFG.def:1,blocked=itemFx[side].shield>0,raw=FBRegras.damage(c.atk,hpStatsOf(side).def,false,0,0,sk),dmg=blocked?0:Math.min(hpR[side],Math.max(1,Math.round(raw*(c.chipA||1)*chipD)));
    c.pulseAt=now;c.pulseTo={x:tx,y:ty};c.drops=[];for(let i=0;i<12;i++)c.drops.push({sx:c.x+(R()*2-1)*c.r*.6,sy:c.gy-10-R()*50,delay:R()*260,sz:6+R()*5});
    if(blocked){addBlockFx(side,tx)}
    else{
      hpApply(side,dmg);
      hpBarUntil[side]=now+3000;damageFx.push({x:tx,y:ground(tx)-(132*CHAR_SCALE+26),dmg,label:'-'+dmg,kind:'poison',heavy:false,mult:1,start:now});res.hit=true;
      if(hpR[side]<=0){res.killed=true;break}
    }
  }
  if(!res.killed&&poisonLeft[side]>0&&hpR[side]>0){
    poisonLeft[side]--;try{update()}catch(_){}
    if(itemFx[side].shield>0){addBlockFx(side,tx)}
    else{const pd=Math.min(hpR[side],(fbBalanceActive()?40:FBRegras.poisonTick(FBRegras.SKILLS.normal.Venex)));hpApply(side,pd);hpBarUntil[side]=now+3000;damageFx.push({x:tx,y:ground(tx)-(132*CHAR_SCALE+26),dmg:pd,label:'-'+pd,kind:'poison',heavy:false,mult:1,start:now});res.hit=true;if(hpR[side]<=0)res.killed=true}
  }
  if(!res.killed)for(const c of poisonClouds)if(!c.dying&&c.owner!==side&&c.turnsLeft>0)c.turnsLeft--;   // envelhece só nos turnos do ALVO
  if(!res.killed)for(const c of poisonClouds)if(!c.dying&&c.owner!==side&&c.turnsLeft<=0)c.dying=now;   // já deu os 3 danos -> começa a se dissipar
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

function applyShake(){
  const host=cv.parentElement;if(!host||!host.style)return;const now=performance.now();
  if(now<shakeUntil){const m=shakeAmp*(shakeUntil-now)/shakeDur;host.style.transform='translate('+((Math.random()-.5)*2*m).toFixed(1)+'px,'+((Math.random()-.5)*2*m).toFixed(1)+'px)';host._shk=true}
  else if(host._shk){host.style.transform='';host._shk=false}
}
function addHitReact(side,dir,hero){hitReact={side,start:performance.now(),fire:(hero==='Ignarok'||hero==='Lithorn'),dir,small:true}}   // V24: reação do personagem atingido por ataque comum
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
// COM04A: measure all lines including outline before placing feedback in the viewport.
function hitFeedbackPosition(g,f,size,txt,x,y,now){
  const hs=f.tier&&HIT_STYLE[f.tier],lines=[{txt,size,weight:900,dy:0,sw:Math.max(6,size*.22)}];
  if(hs){const ls=Math.round(hs.size*aimK*(f.tier==='perfect'?(1+.1*Math.sin(now/80)):1));lines.push({txt:FBRegras.FEEDBACK.labels[f.tier],size:ls,weight:900,dy:-size*.78,sw:Math.max(4,ls*.26)})}
  if(f.mult>=1.05){const top=f.mult>=1.15,ls=Math.round((top?16:14)*aimK);lines.push({txt:(top?'MAX HEIGHT \u00d7':'HEIGHT \u00d7')+f.mult.toFixed(2),size:ls,weight:800,dy:size*.74,sw:Math.max(3,ls*.25)})}
  let half=0,top=0,bottom=0;
  g.save();try{g.textAlign='center';g.textBaseline='middle';for(const l of lines){
    g.font=l.weight+' '+l.size+'px Arial';const m=g.measureText(l.txt),pad=l.sw/2+3;
    half=Math.max(half,m.width/2+pad,(m.actualBoundingBoxLeft||0)+pad,(m.actualBoundingBoxRight||0)+pad);
    top=Math.min(top,l.dy-Math.max(l.size/2,m.actualBoundingBoxAscent||0)-pad);
    bottom=Math.max(bottom,l.dy+Math.max(l.size/2,m.actualBoundingBoxDescent||0)+pad);
  }}finally{g.restore()}
  const w=g.canvas.width/CAM.z,h=g.canvas.height/CAM.z;
  return {x:Math.max(CAM.x+half,Math.min(CAM.x+w-half,x)),y:Math.max(CAM.y-top,Math.min(CAM.y+h-bottom,y))};
}
const DMG_COUNT_MS=550;   // V135: duracao da contagem 0 -> dano
function drawHitFx(){
  if(!fxCx)return;
  const G=fxCx,now=performance.now();updateAimK();
  // damage numbers (overlay canvas = above the characters)
  damageFx=damageFx.filter(f=>{
    const t=(now-f.start)/(f.dur||1500);if(t>=1)return false;
    // V135: o numero de dano SOBE de 0 ate o valor (DMG_COUNT_MS, desacelerando) e, ao chegar, da um 'pop' maior. Vale para dano normal, veneno e bomba (label '-N'). Cura, BLOQUEADO e MISS seguem como antes.
    let cuN=-1;if(f.cu===undefined){f.cu=(f.label&&/^-\d+$/.test(f.label))?parseInt(f.label.slice(1),10):((!f.label&&!f.kind&&f.dmg>0)?f.dmg:-1)}cuN=f.cu;
    const el=now-f.start;let cuTxt=null,pop;
    if(cuN>0){const q=Math.min(1,el/DMG_COUNT_MS),e=1-Math.pow(1-q,3);cuTxt='-'+Math.max(1,Math.round(cuN*e));
      pop=el<DMG_COUNT_MS?.85+.2*q:1+.42*Math.max(0,1-(el-DMG_COUNT_MS)/260)*(1+.25*Math.sin((el-DMG_COUNT_MS)/28))}
    else pop=t<.12?.45+(t/.12)*.95:(t<.26?1.4-((t-.12)/.14)*.4:1);
    const rise=1-Math.pow(1-Math.min(1,t/.8),3),a=t<.65?1:Math.max(0,1-(t-.65)/.35);
    const size=(f.heavy?50:(f.kind?(f.kind==='block'?30:(f.kind==='miss'?30:44)):40))*aimK*pop,txt=cuTxt||f.label||('-'+f.dmg),{x,y}=hitFeedbackPosition(G,f,size,txt,f.x,f.y-rise*34*aimK,now);
    G.save();G.globalAlpha=a;G.translate(x,y);G.font='900 '+size+'px Arial';G.textAlign='center';G.textBaseline='middle';G.lineJoin='round';
    G.lineWidth=Math.max(6,size*.22);G.strokeStyle=f.kind==='miss'?'#10151c':'#2a0a06';G.strokeText(txt,0,0);
    const gr=G.createLinearGradient(0,-size/2,0,size/2);if(f.kind==='heal'){gr.addColorStop(0,'#eaffd0');gr.addColorStop(.5,'#7ff08a');gr.addColorStop(1,'#18b04a')}else if(f.kind==='poison'){gr.addColorStop(0,'#eaffb8');gr.addColorStop(.5,'#8cf04a');gr.addColorStop(1,'#1e9a2c')}else if(f.kind==='block'){gr.addColorStop(0,'#e6fbff');gr.addColorStop(.5,'#7fe3ff');gr.addColorStop(1,'#2a8fd6')}else if(f.kind==='miss'){gr.addColorStop(0,'#f1f4f8');gr.addColorStop(.5,'#b9c2cd');gr.addColorStop(1,'#7b8794')}else{gr.addColorStop(0,'#fff3a0');gr.addColorStop(.5,'#ffc83a');gr.addColorStop(1,'#ff6a1a')}
    G.fillStyle=gr;G.fillText(txt,0,0);
    // V124: qualidade do acerto EM CIMA do dano (o dano continua o destaque principal) | altura EMBAIXO, menor (informação secundária)
    const hs=f.tier&&HIT_STYLE[f.tier];
    if(hs){const lt=FBRegras.FEEDBACK.labels[f.tier],ls=Math.round(hs.size*aimK*(f.tier==='perfect'?(1+.1*Math.sin(now/80)):1));G.font='900 '+ls+'px Arial';G.lineWidth=Math.max(4,ls*.26);G.strokeStyle=hs.stroke;G.strokeText(lt,0,-size*.78);
      const g2=G.createLinearGradient(0,-size*.78-ls/2,0,-size*.78+ls/2);g2.addColorStop(0,hs.fill[0]);g2.addColorStop(.5,hs.fill[1]);g2.addColorStop(1,hs.fill[2]);G.fillStyle=g2;G.fillText(lt,0,-size*.78)}
    if(f.mult>=1.05){const top=f.mult>=1.15,lt=(top?'MAX HEIGHT \u00d7':'HEIGHT \u00d7')+f.mult.toFixed(2),ls=Math.round((top?16:14)*aimK);G.font='800 '+ls+'px Arial';G.lineWidth=Math.max(3,ls*.25);G.strokeStyle='#07101f';G.strokeText(lt,0,size*.74);G.fillStyle=top?'#ffe08a':'#a5f3fc';G.fillText(lt,0,size*.74)}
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
function aiCandidate(x,deg,p,mode){
  const D=combatVector('enemy',deg,p,px>x?1:-1,x,mode),tx=px,ty=ground(px)-48*CHAR_SCALE;
  let X=D.mz.x,Y=D.mz.y,vx=D.vx,vy=D.vy,miss=1e9;
  for(let i=0;i<900;i++){
    const nx=X+vx,ny=Y+vy,ci=projectileCharacterImpact({player:false},X,Y,nx,ny),gi=terrainImpactOnSegment(X,Y,nx,ny,D.rad),pi=platformImpactOnSegment(X,Y,nx,ny,D.rad);
    if(ci&&(!gi||ci.t<=gi.t)&&(!pi||ci.t<=pi.t))return 0;
    if(gi||pi){const hit=pi&&(!gi||pi.t<gi.t)?pi:gi;return Math.min(miss,Math.hypot(hit.x-tx,hit.y-ty));}
    X=nx;Y=ny;vx+=wind*.004;vy+=.115;miss=Math.min(miss,Math.hypot(X-tx,Y-ty));
    if(X<0||X>WORLD_W||Y>520)break;
  }return miss;
}
function aiBestShot(){
  let best={angle:45,power:55,miss:Infinity};
  for(let deg=28;deg<=72;deg+=4)for(let p=18;p<=100;p+=4){const miss=aiCandidate(ex,deg,p,attackMode);if(miss<best.miss)best={angle:deg,power:p,miss};if(!miss)return best;}
  return best;
}
function aiPlanShot(){return aiMistake(aiBestShot())}
function finishAiAim(){
  // Complete the AI turn after its optional repositioning.
  if(online || turn!=='enemy' || shot) return;
  const aiUsesSpecial=aiSpecial>=3 && Math.random()<0.35;
  enemyFacing=px>ex?1:-1;
  attackMode=aiUsesSpecial?'special':'normal';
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
function aiShotQ(x,coarse){
  let best=Infinity,st=coarse?12:8;
  for(let deg=28;deg<=72;deg+=st)for(let p=18;p<=100;p+=st){best=Math.min(best,aiCandidate(x,deg,p,'normal'));if(!best)return 0;}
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
  const stride=stepPx('enemy'),rem=aiIslandRem();
  const stayRisk=aiRisk(ex,rem),stayQ=aiShotQ(ex,true),noShot=stayQ>38;
  const stayScore=-stayRisk-(noShot?70:0);
  if(stayRisk<20&&!noShot)return{steps:0,target:ex};   // seguro e com tiro: fica parada e ataca
  let best={steps:0,target:ex,score:stayScore};
  for(const toward of [-1,1])for(let steps=1;steps<=fbStepCap('enemy');steps++){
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
  'Zephy/m':{W:145,H:94,ox:-68.4,oy:-102.6,cw:1,ch:1,b64:'AAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAABgBgAAAAAAAAAAAAAAAAAAAAA+Q4AAAAAAAAAAAAAAAAAAAAAP//kAAAAAAAAAAAAAAAAAACD////AAAAAAAAAAAAAAAAAAB4////wAAAAAAAAAAAAAAAAAA/////4AAAAAAAAAAAAAAAAAAP////+AAAAAAAAAAAAAAAAAAH/////AAAAAAAAAAAAAAH/gAA/////zAAAAAAAAAAAAAf//Ajf/////gAAAAAAAAAAAA///wf//////wAAAAAAAAAAAB///+H//////8AAAAAAAAAAAB////j///////AAAAAAAAAAAB////4///////gAAAAAAAAAABwA///D//////4AAAAAAAAAAAAAP//w//////8AAAAAAAAAAAAAAf////////+AAAAAAAAAAAAAAH/////////AAAAAAAAAAAAAA//////////gAAAAAAAAAAAAB//////////gAAAAAAAAAAAAD//////////gAAAAAAAAAAAAH//////////wAAAAAAAAAAAAH/////////84AAAAAAAAAAAADg////////+EAAAAAAAAAAAAAAP///////+AAAAAAAAAAH/AAAH////////AAAAAAAAAAH/+AAA////////AAAAAAAAAAB///gAD///////gAAAAAAAAAA////AAf4/////wAAAAAAAAAAP///wAAA/////wAAAAAAAAAAH///4AAH/////wAAAAAAAAAAB///+AAf/////4AAAAAAAAAAAf///gAf/////wAAAAAAAAAAAP///4A//////wAAAAAAAAAAAD///+A//////4AAAAAAAAAAAB////g//////8BwAP4AAAAAAAf///w//////+B+Af/AAAAAAAP///8///////Afgf/wAAAAAAD////f//////gPwf/8AAAAfAB///////////wPgf///////4Af//////////7Hwf///////+AP///////////zwf////////AD////////////4P////////wB/////////////P////////4Af/////////////////////8AD/////////////////////+AA//////////////////////AAP/////////////////////gAD/////////////////////wAD/////////////////////wAf/////////////////////4A//////////////////////4Af/////////////////////8AP/////////////////8AAD4AH//////////////////AAAAAB//////////////////4AAAAA//////////////////+AAAAAP//////////////////gAAAB///////////////////8AAAAP///////////////////gAAAP///////////////////4AAAP///////////////////+AAAH////////////////////AAAD////////////////////wAAf////////////////////+AAH/////////////////////gAB/////////////////////wAAP////////////////////wAAH////////////////////4AAD////////////////////8AAA////////////////////8AAAP///////////////////+AAAA////////////////////AAAAH///////////////////gAAAH///////////////////gAAAH///////////////////wAAAH///////////////////wAAAD///////////////////4AAAD///////////////////8AAAD///////////////////+AAAD///////////////////+AAAAf///////////////////AAAAD////////////////+f/AAAAB////////////////+P/AAAAAf///////////////+D+AAAAB////////////////+AAAAAAAD///////////////8AAAAAAAAP////+f////////gAAAAAAAAAP///4D////////gAAAAAAAAAD///4A////////gAAAAAAAAAAP//gAAf//////AAAAAAAAAAAAP4AAAD///8f+AAAAAAAAAAAAAAAAAA///8AAAAAAAAAA'},   // V99: silhueta do repouso da Zephy (area 9770, igual a da Ignarok); a mesma para os dois pilotos

    'Venex/m':{W:121,H:133,ox:-87.0000,oy:-126.6324,cw:1,ch:1,b64:'AAAAAAAH/AAAAAAAAAAAAAAAAAAf/8AAAAAAAAAAAAAAAAA///gAAAAAAAAAAAAAAAf///4AAAAAAAAAAAAAAB////+AAAAAAAAAAAAAAB/////gAAAAAAAAAAAAAD/////4AAAAAAAAAAAAAH/////+AAAAAAAAAAAAAH//////AAAAAAAAAAAAAP//////wAAAAAAAAAAAAP//////4AAAAAAAAAAAAP//////8AAAAAAAAAAAAP///////AAAAAAAAAAAAP///////wAAAAAAAAAAAP///////8AAAAAAAAAAAf///////+AAAAAAAAAAAf////////gAAAAAAAAAAf////////wHAAAAAAAAAf////////4H4AAAAAAAAf////////8P/AAAAAAAAP///////////5AAAAAAAP////////////wAAAAAAP////////////8AAAAAAH////+////////AAAAAAH////+A///////gAAAAAH////+AA//////4AAAAAD////+AAP/////+AAAAAD////8AAD//////gAAAAB////8AAAf/////wAAAAB////8AAAD/////4AAAAA////8AAAA/////+AAAAAf///+AAAAP/////AAAAAP///+AAAAP/////wAAAAP////AAAAP/////4AAAAH////gAAAP/////8AAAAD////gAAAD/////8AAAAB////wAAAA/////+AAAAAf///4A/D+P////+AAAAAP///8A/7///////gAAAAP///8A/////////wAAAAP///+B/////////4AAAAH///+H/////////4AAAAH////P/////////4AAAAD//////////////wAAAAB//////////////wAAAAA//////////////wAAAAAf/////////////4AAAAAP/////////////8AAAAAH/////////////8AAAAAD/////////////+AAAAAB//////////////AAAAAA//////////////wAAAAAf////w////////8AAAAAH////4H///////+AAAAAD////8B////////AAAAAB/////Af///////wAAAAA/////gH///////4AAAAAf////wB///////8AAAAAH////4Af//////8AAAAAD/////gfz/////8AAAAAB/////8f///////AAAAAAf/////////////gAAAAAP/////////////4AAAAAH//////////////AAAAAB//////////////wAAAAA//////////////+AAAAAP//////////////gAAAAD//////////////4AAAAA//////////////+AAAAAP//////////////AAAAAD//////////////wAAAAA//////////////4AAAAA//////////////8AAAAAP/////////////+AAAAAH/////////////+AAAAAB//////////////AAAAAA//////////////wAAAAAP/////////////8AAAAAP//////////////AAAAAP//////////////hwAAAP///////////////+AAAP////////////////wAAP////////////////8AAP/////////////////AAP/////////////////gAH/////////////////4AH/////////////////8AH//////////////////AH//////////////////gH//////////////////wD//////////////////4D//////////////////+B///////////////////A///////////////////gf//////////////////4f//////////////////8P///////////////////H///////////////////n///////////////////z///////////////////9////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////7////////////////3//5////////////////7//w////////////////9//wf///////////////+//wP///////////////+P/4D////////////////H/4B///v//////8//7//D/4A///3//////wP/8//A/4AP//z//////8D/+f/gf8AH//4///////h/+H/gH8AB//4P//////4f/D/gD+AA//8D+/////+H/B/gA+AAP/+A/P////+D/gfgAOAAH//APD////+A/gPgAAAAB//ADAf///+AfgDgAAAAA//gAAD///+AHgAgAAAAAP/wAAA///8ABgAAAAAAAD/4AAAP//wAAAAAAAAAAA/4AAAD//gAAAAAAAAAAAf8AAAA/8AAAAAAAAAAAAH+AAAAP8AAAAAAAAAAAAB+AAAAD+AAAAAAAAAAAAAeAAAAA+AAAAAAAAA='},   // V97: silhueta do repouso do Venex com o piloto masculino (mesma area de acerto do Venex anterior)
    'Venex/f':{W:131,H:159,ox:-98.5000,oy:-158.6316,cw:1,ch:1,b64:'AAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAf+AAAAAAAAAAAAAAAAAAAH//AAAAAAAAAAAAAAAAAAA///gAAAAAAAAAAAAAAAAAD///gAAAAAAAAAAAAAAAAAP///gAAAAAAAAAAAAAAAAH////gAAAAAAAAAAAAAAAB/////gAAAAAAAAAAAAAAAf/////AAAAAAAAAAAAAAAB//////AAAAAAAAAAAAAAAP/////+AAAAAAAAAAAAAAB//////8AAAAAAAAAAAAAAH//////4AAAAAAAAAAAAAA///////wAAAAAAAAAAAAAD///////wAAAAAAAAAAAAAP///////wAAAAAAAAAAAAB////////gAAAAAAAAAAAAH////////AAAAAAAAAAAAAP////////AAAAAAAAAAAAA////////+AAAAAAAAAAAAD////+Bg/8AAAAAAAAAAAAH///4AAAP4AAAAAAAAAAAA////gAAAH4AAAAAAAAAAAD///+AAAADwAAAAAAAAAAAf///wAAAABgAAAAAAAAAAB////AAAAAAAAAAAAAAAAAH///8AAAAAAAAAAAAAAAAAf///gAAAAAAAAAAAAAAAAB///+AAAAAAAAAAAAAAAAAD///4AAAAAAAAAAAAAAAAAP///gAAAAAAAAAAAAAAAAAf//+AAAAAAAAAAAAAAAAAB///wAAAAfwAAAAAAAAAAAD///gAAAD/wAAAAAAAAAAAP///AAAAH/wAAAAAAAAAAA///+AAAAP/wH+AAAAAAAAB///4AAAA/////AAAAAAAAH///wAAAD/////gAAAAAAAP///AAAAH/////gAAAAAAA///+AAAAf/////gAAAAAAB///4AAAB//////4AAAAAAH///wAAB///////4AAAAAAP///AAAD///////wAAAAAAf//+AAAH///////wAAAAAB///8AAAf///////gAAAAAD///wAAD////////gAAAAAH///gAAP////////AAAAAAP///AAA////////+AAAAAAf//+AAA////////8AAAAAA///4AAB////////8AAAAAB///AAAB////////4AAAAAD//+AAAD////////wAAAAAH//8AAAH////////gAAAAAf//4AAAP///////8AAAAAB///wAAAf///////wAAAAAD///gAAA///////8AAAAAAH///gAD////////4AAAAAAP///gAf////////wAAAAAAf///AH/////////gAAAAAB///+A//////////AAAAAAD///8D/////////+AAAAAAH//////////////8AAAAAAP//////////////AAAAAAAf/////////////8AAAAAAAf/////////////4AAAAAAA//////////////wAAAAAAB//////////////gAAAAAAD//////////////AAAAAAAH///+AP///////+AAAAAAAP///8AH/4H////+AAAAAAAP///4AD/gH////+AAAAAAAf///wAD8AP////+AAAAAAA////gABAAf////8AAAAAAA////AAAAA/////4AAAAAAB///+AAAAB/////wAAAAAAB////AAAAH/////gAAAAAAD////AAAAf/////AAAAAAAD////AAAA/////+AAAAAAAD////AAAH/////8AAAAAAAH////AAH//////8AAAAAAAH////AA///////+AAAAAAAP////AD///////8AAAAAAAH////AP///////8AAAAAAAH////A////////4AAAAAAAP/////////////4AAAAAAAP/////////////4AAAAAAAf/////////////4AAAAAAA//////////////8AAAAAAB//////////////4AAAAAAB//////////////4AAAAAAD//////////////wAAAAAAD//////////////gAAAAAAH//////////////gAAAAAAP//////////////AAAAAAAf//////////////AAAAAAA//////////////+AAAAAAB//////////////8AAAAAAD//////////////4AAAAAAP//////////////wAAAAAB///////////////wAAAAAP///////////////wAAAAAf///////////////gAAAAB////////////////gAAAAH////////////////gAAAAf////////////////+AAAB//////////////////AAAD//////////////////gAAP//////////////////gAAf//////////////////gAB///////////////////gAD///////////////////gAH///////////////////gAP///////////////////AA////////////////////AD///////////////////+AP///////////////////+Af///////////////////8A////////////////////4D//8D////////////////wH//gH////////////////wf//AP////////////////w//8Af////////////////x//4A/////////////////j//gB/////////////////P/8AH/////////////////f/wAP////////////////+//AAf////////////////9/+AA/////////////////7/4AB///////////////////gAD///////////////////AAH//////////////////8AAP//+D//////////////4AAf//8H////////////+/gAAf//4P//////////B/9/AAA///gf/////////+B/78AAA///A///////4H/8B/z4AAAf/+A///////gB/4D/ngAAA//8B//////AAB/wD/PAAAB//4D/////+AAB/gH8OAAAD//wD/////8AAB/AH4cAAAD//gEH////4AAB+APwQAAAH/+AAH////wAAB8APAAAAAP/8AAH////gAAD4AeAAAAAP/4AAH////gAADgA4AAAAAf/wAAH////gAAHABwAAAAAf/gAAH////gAAOADAAAAAAf/AAAH////wAAYAEAAAAAA/+AAAD////wAAAAIAAAAAA/8AAAD////4AAAAAAAAAAB/4AAAA////wAAAAAAAAAAB/wAAAAf//+AAAAAAAAAAAB/gAAAAf//AAAAAAAAAAAAB/AAAAA//wAAAAAAAAAAAAD+AAAAA8AAAAAAAAAAAAAAD8AAAAA4AAAAAAAAAAAAAAD4AAAAAgAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAAAADAAAAAAAAAAAAAAA'},   // V97: silhueta do repouso do Venex com o piloto feminino (mesma area de acerto do Venex anterior)

  'Lithorn/m':{W:177,H:123,ox:-87,oy:-119,cw:1,ch:1,b64:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAAAAAAAAAAAAAAAAAAAAAAAAAAAIcAAAAAAAAAAAAAAAAAAAAAAAAAAAZ/7AAAAAAAAAAAAAAAAAAAAAAAAAAD//8AAAAAAAAAAAAAAAAAAAAAAAAAAf//wAAAAAAAAAAAAAAAAAAAAAAAAAB///gAAAAAAAAAAAAAAAAAAAAAAAAP///+AAAAAAAAAAAAAAAAAAAAAAAAA////wAAAAAAAAAAAAAAAAAAAAAAAAf///+AAAAAAAAAAAAAAAAAAAAAAAAD////+AAAAAAAAAAAAAAAAAAAAAAAAP////wAAAAAAAAD/8AAAAAAAAAAAAB////8AAAP+AAAA//wAAAAAAAAAAAAP////gAAf/4AAAf//AAAAAAAAAAAAP////+AAP//g/////4AAAAAAAAAAAA/////wAH//+P/////gAAAAAAAAAAAD////8AB/////////8AAAAAAAAAAAAP////AAP/////////gAAAAAAAAAAAD////4AD/////////8AAAAAAAAAAAAf///+AP//////////gAAAAAAAAAAAB////wD//////////8AAAAAAAAAAAAH///4A///////////gAAAAAAAAAAAA////AP//////////4AAAAAAAAAAAAD///4B///////////AAAAAAAAAAAAAH///Af//////////wAAAAAAAAAAAAAf//wD//////////8AAAAAAAAAAAAAD//8A////////+f+AAAAAAAAAAAAAA///gH///////gAAwAAAAAAAAAAAAAP//4A///////wAf/gAAAAAAABgAAf////AH///////AH/+AAAAAAAAfAAP////4A///////////4AAAAAAAD+AH////+AH///////////AAAAAAAAf4B/////wA///////////8AAAAAAAH/gf////+AH///////////gAAAAAAA//H/////wA///////////8AAAAAAAH////////AH///////////gAAAAAAA////////4A///////////8AAAAADgP////////gP///////////gAAAAA/B/////////////////////8AAAAAH+P/////////////////////AAAAAA///////////////////////4AAAAAH//////////////////////+AAAAAA///////////////////////gAAAAAP//////////////////+AB/4AAAAAB//////////////////gAAAAAAAAAAP/////////////////4AAAAAAAYAAB//////////////////geAAAAADgAAP/////////////////+D8AAAAAeAAB//////////////////4PwAAAAD4BgP//////////////////B/AAAAAfAf4//////////////////8P8AAAAD8H////////////////////w/wBAAAfgf////////////////////n/AeAAD+D////////////////////+/8D4AAfwf//////////////////////wfgAH/D//////////////////////+D+AA/4f//////////////////////4fwAH/j///////////////////////D/AA/8P//////////////////////4f4AH/h///////////////////////D/gB/8P//////////////////////8f8AP/x///////////////////////3/wB/+H////////////////////////+Af/w/////////////////////////wD/+B////////////////////////+A//wH////////////////////////wH/+Af///////////////////////+B//wH////////////////////////4P/+D/////////////////////////j//w/////////////////////////8f/+P/////////////////////////n//z////////////////////////////+f////////////////////////////x////////////////////////////+P////////////////////////////g////////////////////////////8D////////////////////////////gP///////////////////////////4B////////////////////////////AD///////////////////////////4AH//////////////////////////+AD///////////////////////////wA///////////////////////////8AH///////////////////////////gB///////////////////////////8Af///////////////////////////gD///////////////////////////8Af///////////////////////////gD///////////////////////////4Af//////////////////////////+AD///////////////////////////wAf//////////////////////////+AB///////////////////////////wAH//////////////////////////+AAfn/////////////////////////gAAB/////////////////////////8AAA//////////////////////////AAAP/////////////////////////wAAD///////////////////8/////+AAA////////////////////gD////gAAP///////////////+///8AH///4AAB///////4////////H///AAP/++AAAP///////B//j////h///4AAH/HAAAD///////4AAAf///4P//+AAAAAAAAAf///3//+AAAD////A///wAAAAAAAAD///4f//gAAAf///wH///AAAAAAAAAf///D//8AAAD///8Af//8AAAAAAAAD///4P//wAAAf///gD///wAAAAAAAAf///h///AAAD///+AP///AAAAAAAAH///+f//8AAAf///4D///8AAAAAAAB////////wAAD////gf///wAAAAAAAP////////AAA////+H///+AAAAAAAD////////8AAP////4////4AAAAAAA/////////gAD/////P////AAAAAAAH////////8AAf////9////8AAAAAAB/////////wAD/////v////gAAAAAAP////////+AA//////////8AAAAAAB/////////wAH//////////gAAAAAAP////////+AA//////////8AAAAAAD/////8AAAAAP/////wAAf4AAAAAAAP/////gAAAAA/////+AAAAAAAAAAAA/////8AAAAAD/////wAAAAAAAAAAAAD4AfAAAAAAAAfgD+AAAAAAAAAAAAAA=='},   // V101: silhueta do repouso do Lithorn masculino na folha nova (mesma area de acerto)
  'Lithorn/f':{W:177,H:122,ox:-87,oy:-118,cw:1,ch:1,b64:'AAAAAAAAADMAAAAAAAAAAAAAAAAAAAAAAAAAAAB/4AAAAAAAAAAAAAAAAAAAAAAAAAAH//gAAAAAAAAAAAAAAAAAAAAAAAAAB//+AAAAAAAAAAAAAAAAAAAAAAAAAAYf/wAAAAAAAAAAAAAAAAAAAAAAAAAAD///AAAAAAAAAAAAAAAAAAAAAAAAAB///+AAAAAAAAAAAAAAAAAAAAAAAAD////+AAAAAAAAAAAAAAAAAAAAAAAB/////wAAAAAAAAAAAAAAAAAAAAAAAf/////AAAAAAAAAAAAAAAAAAAAAAAH/////8AAAAAAAAAf/gAAAAAAAAAAB//////gAAB/wAAAH/+AAAAAAAAAAAcf////+AAD//AAAD//4AAAAAAAAAACH/////wAB//8H/////AAAAAAAAAAAD/////+AA///x/////8AAAAAAAAAAA//////gAP/////////gAAAAAAAAAAP/////8AB/////////8AAAAAAAAAAD//////wAf/////////gAAAAAAAAAA//////+B//////////8AAAAAAAAAAH//////4f//////////gAAAAAAAAAB///////H//////////8AAAAAAAAAAO//////p///////////AAAAAAAAAABn/////5P//////////4AAAAAAAAAAM//f///L//////////+AAAAAAAAAAAj/4///4f//////////gAAAAAAAAAAAf/D//7H////////z/wAAAAAAAAAAAA/4f/+I///////8AAGAAAAAAAAAAAAH/D//gH//////+AD/8AAAAAAAAMAAD////4A///////4A//wAAAAAAAD4AD/////AH///////////AAAAAAAAfwA/////4A///////////4AAAAAAAD/AP/////AH///////////gAAAAAAA/8D/////4A///////////8AAAAAAAH/4//////AH///////////gAAAAAAA////////4A///////////8AAAAAAAH////////AH///////////gAAAAAcB////////8B///////////8AAAAAH4P/////////////////////gAAAAA/x/////////////////////4AAAAAH///////////////////////AAAAAA///////////////////////wAAAAAH//////////////////////8AAAAAB///////////////////wAP/AAAAAAP/////////////////8AAAAAAAAAAB//////////////////AAAAAAADAAAP/////////////////8DwAAAAAcAAB//////////////////wfgAAAADwAAP//////////////////B+AAAAAfAMB//////////////////4P4AAAAD4D/H//////////////////h/gAAAAfg////////////////////+H+AIAAD8D////////////////////8/4DwAAfwf////////////////////3/gfAAD+D//////////////////////+D8AA/4f//////////////////////wfwAH/D///////////////////////D+AA/8f//////////////////////4f4AH/h///////////////////////D/AA/8P//////////////////////4f8AP/h///////////////////////j/gB/+P//////////////////////+/+AP/w/////////////////////////wD/+H////////////////////////+Af/wP////////////////////////wH/+A////////////////////////+A//wD////////////////////////wP/+A/////////////////////////B//wf////////////////////////8f/+H/////////////////////////j//x/////////////////////////8//+f////////////////////////////z////////////////////////////+P////////////////////////////x////////////////////////////8H////////////////////////////gf///////////////////////////8B////////////////////////////AP///////////////////////////4Af///////////////////////////AA///////////////////////////wAf//////////////////////////+AH///////////////////////////gA///////////////////////////8AP///////////////////////////gD///////////////////////////8Af///////////////////////////gD///////////////////////////8Af///////////////////////////AD///////////////////////////wAf//////////////////////////+AD///////////////////////////wAP//////////////////////////+AA///////////////////////////wAD8/////////////////////////8AAAP/////////////////////////gAAH/////////////////////////4AAB/////////////////////////+AAAf///////////////////n/////wAAH///////////////////8Af///8AAB////////////////3///gA////AAAP///////H///////4///4AB//3wAAB///////4P/8f///8P///AAA/44AAAf///////AAAD////B///wAAAAAAAAD///+///wAAAf///4H//+AAAAAAAAAf///D//8AAAD///+A///4AAAAAAAAD///4f//gAAAf///gD///gAAAAAAAAf///B//+AAAD///8Af//+AAAAAAAAD///8P//4AAAf///wB///4AAAAAAAA////z///gAAD////Af///gAAAAAAAP///////+AAAf///8D///+AAAAAAAB////////4AAH////w////wAAAAAAAf////////gAB/////H////AAAAAAAH////////8AAf////5////4AAAAAAA/////////gAD/////v////gAAAAAAP////////+AAf////9////8AAAAAAB/////////wAH//////////gAAAAAAP////////+AA//////////8AAAAAAB/////////wAH//////////gAAAAAAf/////gAAAAB/////+AAD/AAAAAAAB/////8AAAAAH/////wAAAAAAAAAAAH/////gAAAAAf////+AAAAAAAAAAAAAfAD4AAAAAAAD8AfwAAAAAAAAAAAAA'},   // V98: silhueta do repouso do Lithorn de batalha com o piloto feminino (mesma area de acerto do Lithorn anterior)
  'Ignarok/f':{W:112,H:114,ox:-54.0000,oy:-107.2819,cw:1,ch:1,b64:'AAAAAAB//wAAAAAAAAAAAAAAAP//4AAAAAAAAAAAAAAB///wAAAAAAAAAAAAAAP///wAAAAAAAAAAAAB4////gAAAAAAAAAAAAP3///+AAAAAAAAAAAAB/////4AAAAAAAAAAAAP/////wAAAAAAAAAAAA//////4AAAAAAAAAAB///////4AAAAAAAAAAf////////wAAAAAAAAD/////////gAAAAAAAAf/////////AAAAAAAAD/////////+AAAAAAAAf/////////4AAAAAAAD//////////wAAAAAAAP//////////AAAAAAAA//////////8AAAAAAAD//////////wAAAAAAAP//////////AAAAAAAA/f////////8AAAAAAAf9/////////wAAAAAAD///////////AAAAAAAP//////////4AAAAAAA///////////wAAAAAAD///////////gAAAAAAP//////////+AAAAAAH///////////4AAAAAA////////////gAAAAAH///////////+AAAAAAf///////////wAAAAAB///////////+AAAAAAH///////////wAAAAAA///////////4AAAAAAH///////////wAAAAAAf///////////AAAAAAD///////////8AAAAAAP///////////wAAAAAA/3/////////+AAAAAAD8f/////////gAAAAAAHD/////////+AAAAAAAAf/////////+AAAAAAAD///////////gAAAAAAf///////////AAAAAAD///////////+AAAAAAf///////////8AA/4AD////////////wAf/wAP////////////wD//gB/////////////h///AH/////////////f//+A/////////////////8D/////////////////wP/////////////////g/////////////////+D/////////////////4P/////////////////w//////////////////D/////////////////8H/////////////////wf/////////////////A/////////////////8B/////////////////wH/////////////////AP////////////////8AP////////////////gAf///////////////+AB////////////////4AD////////////////AAf///////////////8AD////////////////gAf///////////////+AD////////////////wAf///////////////8AD/////////////+f/gAf/////////////+AAAD//////////////8AAAP//////////////8AAB///////////////4AAP///////////////4AA////////////////4AH////////////////wA/////////////////gD/////////////////AP////////////////+A/////////////////4D/////////////////wH/////////////////gf////////////////+B/////////////////4D/////////////////gH////////////////+A/////////////////4D/////////////////wP/////////////////A/////////////////8D/////////////////wP/////////////////A/////////////////8D/////////////////wP/////////////////A/////////////////4D/////////////////gH////////////////+Af////////////////wB/////////////////AD////////////////4AP////////////////gAf///////////////8AB////////////////gAD///////////////8AAH///////////////wAAP//////////////+AAAf//////////////gAAA//////////////4AA'},   // V95: silhueta do repouso da Ignarok com a piloto feminina (mesma área da antiga)
  'Ignarok/m':{W:113,H:117,ox:-54.5000,oy:-110.2734,cw:1,ch:1,b64:'AAAAAAAAABwAAAAAAAAAAAAAAAAAH4AAAAAAAAAAAAAAAMH/8AAAAAAAAAAAAAAA////gAAAAAAAAAAAAAD////gAAAAAAAAAAAAAH////gAAAAAAAAAAAAAH////gAAAAAAAAAAAACP////gAAAAAAAAAAAAP/////gAAAAAAAAAAAA//////gAAAAAAAAAAAB//////gAAAAAAAAAAAx//////gAAAAAAAAAAD///////gAAAAAAAAAAP///////gAAAAAAAAAAP///////AAAAAAAAAAAP//////+AAAAAAAAA4Af//////+AAAAAAAAP+Af//////8AAAAAAAB//hf//////4AAAAAAAP//n///////wAAAAAAA///////////gAAAAAAD//////////+AAAAAAAP//////////8AAAAAAA///////////wAAAAAAD///////////gAAAAAAH///////////AAAAAAAH4/////////8AAAAAAAGB/////////wAAAAAAAAP////////+AAAAAAAAA/////////4AAAAAAAAD/////////wAAAAAAAAP/////////gAAAAAAAAf/////////gAAAAAAAB/////////+AAAAAAAAD/////////8AAAAAAAADx////////4AAAAAAAA+B////////gAAAAAAAH/B////////AAAAAAAAf/A///////8AAAAAAAB//A///////wAAAAAAAH//A///////AAAAAAAAf//A////////AAAAAAB///Af///////AAAAAAH///AF///////AAAAAAf//+AP///////AAAAAA///8A////////AAD/gD///4D///////+AAf/gH///4H////////AB//gP///4P////////A///g////4/////////D///h////7/////////////j////3/////////////H//////////////////P/////////////////+f/////////////////8f/////////////////4//////////////////4//////////////////x//////////////////h//////////////////B/////////////////+B/////////////////8B/////////////////4B/////////////////gB/////////////////AB////////////////+AB////////////////8AB////////////////wAB////////////////gAP///////////////+AA////////////////8AD////////////////wAP////////////////AAf///////////////8AB//////////////H/AAH/////////////+AAAAf//////////////gAAA///////////////gAAD///////////////wAAP///////////////wAAf///////////////4AB////////////////4AH////////////////4Af////////////////4A/////////////////4B/////////////////4D/////////////////wD/////////////////wH/////////////////wH/////////////////wH/////////////////AP////////////////+A/////////////////4B/////////////////4D/////////////////wP/////////////////wf/////////////////g//////////////////B/////////////////+D/////////////////8H/////////////////wH/////////////////AH/////////////////AP////////////////8Af////////////////4A/////////////////wB/////////////////AB////////////////+AD////////////////4AD////////////////gAD///////////////+AAD///////////////4AAD///////////////gAAD//////////////+AAAD//////////////4AAAD//////////////gAAAB/////////////8AAA'},   // V94: silhueta do repouso da Ignarok com o piloto masculino (mesma área da antiga)
  Ignarok:{W:171,H:113,ox:-85.5000,oy:-106.2684,cw:1,ch:1,b64:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAAAAAAAAAAAAHwAAAAAAAAAAAAAAAAAAAAAAAAAB//wAAAAAAAAAAAAAAAAAAAAAAAAAf//AAAAAAAAAAAAAAAAAAAAAAAAAH//+AAAAAAAAAAAAAAAAAAAAAAAAB///4AAAAAAAAAAAAAAAAAAAAAAAD////gAAAAAAAAAAAAAAAAAAAAAAA////+AAAAAAAAAAAAAAAAAAAAAAAP////4AAAAAAA/AAAAAAAAAAAAAAB/////gAAAAAAf8AAAAAAAAAAAAAAf////+AAAAAAP/4AAAAAAAAAAAAAD/////wAAAAAH//gAAAAAAAAAAAPAP/////AAAAAD//+AAAAAAAAAAA//z/////4AAAAA///4AAAAAAAAAAf////////AAAAAP///AAAAAAAAAAP////////4AAAAD///8AAAAAAAAAH/////////AAAAA////wAAAAAAAAB/////////wAAAAP///+AAAAAAAAAf////////+AAAAD////wAAAAAAAAH/////////gAAAA/////AAAAAAAAB/////////4AAAAP////4AAAAAAAAf////////+AAAAD/////gAAAAAAAD/////////wAAAA/////8AAAAAAAA/////////+f/AAf/////gAAAAAAAP////////////B//////8AAAAAAAD////////////+///////gAAAAAAA////////////////////8AAAAAAAP////////////////////gAAAAAAD////////////////////8AAAAAAA/////////////////////gAAAAAAP////////////////////+AAAAAAB/////////////////////wAAAAAAf////////////////////+AAAAAAD/////////////////////4AAAAAA//////////////////////AAAAAAH/////////////////////8AAAAAA//////////////////////gAAAAAH/////////////////////8AAAAAB//////////////////////gAAAAAP/////////////////////8AAAAAA//////////////////////gAAAAAH/////////////////////8AAAAAA//////////////////////gAAAAAD/////////////////////8AAAAAAP/////////////////////AAAAAAA/////////////////////4AAAAAAD////////////////////+AAAAAAAP////////////////////wAAAAAAAf///////////////////+AAAAAAAB////////////////////gAAAAAAAf///////////////////4AAAAAAAH///////////////////+AAAAAAAB////////////////////AAAAAAAA////////////////////AAAAAAAAP///////////////////wAAAAAAAD////////////////////AAAAAAAA////////////////////+AAAAAAAP////////////////////4AAAAAAD/////////////////////gAAAAAA/////////////////////+AAAAAAH/////////////////////wAAAAAB//////////////////////AAAAAAP/////////////////////8AAAAAB//////////////////////wAAAAAH/////////////////////+AAAAAA//////////////////////4AAAAAD//////////////////////AAAAAAP/////////////////////wAAAAAB/////////////////////8AAAAAAf/////////////////////gAAAAAD/////////////////////+AAAAAAf/////////////////////wAAAAAD/////////////////////+AAAAAAf/////////////////////wAAAAAD/////////////////////+AAAAAAP/////////////////////gAAAAAA/////////////////////8AAAAAAH/////////////////////AAAAAAA/////////////////////4AAAAAAH/////////////////////AAAAAAAf////////////////////wAAAAAAD////////////////////8AAAAAAAP////////////////////AAAAAAAA////////////////////wAAAAAAAD///////////////////8AAAAAAAAP///////////////////AAAAAAAAA///////////////////wAAAAAAAAB//////////////////8AAAAAAAAAH/////////////////+AAAAAAAA=='},
  Lithorn:{W:186,H:100,ox:-93.0000,oy:-93.0421,cw:1,ch:1,b64:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB7gAAAAAAAPwAAAAAAAAAAAAAAAAAAAf/6AAAAAAA/8AAAAAAAAAAAAAAAAAAB///gAAAAAB/+AAAAAAAAAAAAAAAAAA////wAAAAAD//AAAAAAAAAAAAAAAAAB////4AAAAAf//AAAAAAAAAAAAB/wAAD/////AAAAB///gAAAAAAAAAAAH//AAH/////gAAAP///wAAAAAAAAAAAP//wAP/////wAAA////4AAAAAAAAAAAf//4Af/////4AAD////8AAAAAAAAAAAP//8A//////4AD/////8AAAAAAAAAAAH///A//////8AP/////+AAAAAAAAAAAA///h//////+Af/////+AAAAAAAAAAAAf//z//////+B//////+AAAAAAAAAAAB///7//////+D//////+AAAAAAAAAAA///////////+H//////+AAAAAAAAAAH///////////+P//////+AAAAAAAAAAf///////////+f///////wAAAAAAAAA////////////+////////8AAAAAAAAB/////////////////////+AAAAAAAAD//////////////////////AAAAAAAAH//////////////////////wAAAAAAAH//////////////////////4AAAAAAAD//////////////////////8AAAAAAAH//////////////////////+AAAAAAAP//////////////////////+AAAAAAAH///////////////////////AAAAAAAD///////////////////////AAAAAAAD///////////////////////gAAAAAAH///////////////////////gAAAAAAP///////////////////////wAAAAAAf///////////////////////wAAAAAAf///////////////////////wAAAAAAf///////////////////////wAAAAAAP7//////////////////////wAAAAAAEB//////////////////////wAAAAAAAA//////////////////////wAAAAAAAAf/////////////////////wAAAAAAAAf/////////////////////4AAAAAAAA//////////////////////4AAAAAAAB//////////////////////4AAAAAAAD//////////////////////8AAAAAAAH//////////////////////8AAAAAAAH//////////////////////8AAAAAAAH//////////////////////8AAAAAAAH//////////////////////8AAAAAAAH//////////////////////8AAAAAAD///////////////////////8AAAAAAH///////////////////////8AAAAAAP///////////////////////8AAAAAAP///////////////////////8AAAAAAP///////////////////////8AAAAAAP///////////////////////8AAAAAAP///////////////////////8AAAAAAP///////////////////////8AAAAAAP///////////////////////8AAAAAAP///////////////////////8AAAAAAH///////////////////////8AAAAAAH///////////////////////+AAAAAAH///////////////////////+AAAAAAD///////////////////////+AAAAAAB///////////////////////+AAAAAAA///////////////////////+AAAAAAA///////////////////////+AAAAAAB///////////////////////+AAAAAAB///////////////////////+AAAAAAD///////////////////////8AAAAAAD///////////////////////8AAAAAAH///////////////////////8AAAAAAH///////////////////////8AAAAAAH///////////////////////4AAAAAAP///////////////////////4AAAAAAP///////////////////////wAAAAAAP///////////////////////wAAAAAAP///////////////////////gAAAAAAP///////////////////////gAAAAAAP///////////////////////AAAAAAAP///////////////////////AAAAAAAP///////////////////////AAAAAAAH//////////////////////+AAAAAAAD//////////////////////+AAAAAAAB//////////////////////+AAAAAAAAf/////////////////////8AAAAAAAAB/////////////////////4AAAAAAAAB/////////////////////4AAAAAAAAD/////////////////////wAAAAAAAAD/////////////////////wAAAAAAAAD/////////////////////gAAAAAAAAD/////////////////////gAAAAAAAAH/////////////////////AAAAAAAAAP////////////////////+AAAAAAAAAP////////////////////+AAAAAAAAAP////////////////////8AAAAAAAAAP////////////////////8AAAAAAAAAP////////////////////4AAAAAAAAAP////////////////////wAAAAAAAAAH//////////////////9/gAAAAAAAAAD//////////////////4eAAAAAAAAAAB//////////////////gAAAAAAAA'},
  Venex:{W:137,H:128,ox:-68.5000,oy:-121.6020,cw:1,ch:1,b64:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/gAAAAAAAAAAAAAAAAAAAB//4AAAAAAAAAAAAAAAAAAA///8AAAAAAAAAAAAAAAAAAP///+AAA4AAAAAAAAAAAAAA////+AAD8AAAAAAAAAAAAAH////+AAP+AAAAAAAAAAAAA/////+AAf/AAAAAAAAAAAAD/////8B8f/ZAAAAAAAAAAAf/////8H////AAAAAAAAAAB//////8f////AAAAAAAAAAH//////8/////AAAAAAAAAAf//////4/////AAAAAAAAAB/////////////gAAAAAAAAH/////////////gAAAAAAAAf/////////////gAAAAAAAB//////////////AAAAAAAAH//////////////AAAAAAAAf/////////////+AAAAAAAA//////////////+AAAAAAAD//////////////+AAAAAAAP//////////////+AAAAAAA///////////////8AAAAAAB///////////////8AAAAAAH///////////////4AAAAAAP///////////////4AAAAAA////////////////4AAAAAD////////////////wAAAAAH////////////////gAAAAAP////////////////AAAAAA////////////////+AAAAAB/////+f/////////8AAAAAD/////wP/////////4AAAAAP/////AP/////////4AAAAAf////4B//////////wAAAAA/////wH//////////gAAAAB/////Af//////////gAAAAD////+B///////////AAAAAH////4P//////////+AAAAAH////x///////////+AAAAAf////H///////////8AAAAA/////f///////////8AAAAB/////////////////4AAAAH/////////////////wAAAAH/////////////////gAAAAP////////////////+AAAAAf////////////////8AAAAA/////////////////wAAAAB/////////////////AAAAAB////////////////+AAAAAD////////////////4AAAAAH////////////////wAAAAAH////////////////AAAAAAP///////////////8AAAAAAf///////////////gAAAAAA//////+P////////AAAAAAA///////P////////AAAAAAA////////////////AAAAAAB///////////////+AAAAAAB///////////////+AAAAAAB///////////////8AAAAAAB///////////////wAAAAAAB///////////////AAAAAAAB//////////////+AAAAAAAB//////////////+AAAAAAAB//////////////+AAAAAAAB//////////////+AAAAAAAD//////////////+AAAAAAAD//////////////+AAAAAAAD//////////////+AAAAAAAH///////////////AAAAAAAf///////////////gAAAAAB////////////////4AAAAAH////////////////8AAAAAf////////////////8AAAAB/////////////////8AAAAH/////////////////+AAAAP/////////////////+AAAA//////////////////+AAAB//////////////////+AAAH//////////////////+AAAf//////////////////8AAA///////////////////8AAB///////////////////8AAH///////////////////4AAP///////////////////4AAf///////////////////wAB////////////////////wAD////////////////////gAH////////////////////gAf////////////////////AA/////////////////////AB////////////////////+AH////////////////////8AP////////////////////4Af////////////////////wB/////////////////////gD/////////////////////AH////////////////////+AP//9/////////////////8AP//7////8////////////4Af//j////h////////////wA///H/f//D////////////AA//+H+//8H/8/////////+AB//4H4//4H/4/////////4AB//wHh//wP/w/////////gAD//gAB//gP/g//////5//AAH//AAD/+AP/Af/////j/8AAH/+AAD/8Af8AP/////H/wAAP/8AAH/4Af4AP//8f8H/AAAP/4AAH/wAfwQP//AfwH8AAAP/wAAH/gB/Bwf/wAfAAwAAAP/AAAH/AH8Hwf/gAMAAAAAAH8AAAH8AfwPgf+AAAAAAAAADwAAAHwAeAOAB4AAAAAAA='}
};
HIT_MASKS['Zephy/f']=HIT_MASKS['Zephy/m'];HIT_MASKS.Zephy=HIT_MASKS['Zephy/m'];
const HITBOX_SHRINK_PX=2;   // V128: quantos pixels (do desenho original) a máscara de acerto encolhe pela borda. 0 = igual ao desenho (V127). 2 = ~90% da área do desenho. (Medido: 1 px = ~95% | 2 px = ~90% | 3 px = ~86%)
function hitmErode(m,k){   // erosão por distância (disco de raio k): só fica sólido o pixel cujos vizinhos até k px também são sólidos
  if(!(k>0))return m.d;
  const W=m.W,H=m.H,d=new Uint8Array(W*H),offs=[];for(let dj=-k;dj<=k;dj++)for(let di=-k;di<=k;di++)if(di*di+dj*dj<=k*k)offs.push([di,dj]);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){if(m.d[j*W+i]!==1)continue;let keep=true;
    for(const [di,dj] of offs){const a=i+di,b=j+dj;if(a<0||b<0||a>=W||b>=H||m.d[b*W+a]!==1){keep=false;break}}
    if(keep)d[j*W+i]=1}
  return d;
}
const HITM={};
(function(){for(const k of Object.keys(HIT_MASKS)){const m=HIT_MASKS[k],bin=atob(m.b64),d=new Uint8Array(m.W*m.H);for(let i=0;i<d.length;i++)d[i]=(bin.charCodeAt(i>>3)>>(7-(i&7)))&1;HITM[k]={W:m.W,H:m.H,ox:m.ox,oy:m.oy,cw:m.cw,ch:m.ch,d:hitmErode({W:m.W,H:m.H,d},HITBOX_SHRINK_PX)}}})();
// SH01: máscara fixa da pose de mira, recalculada e compactada, somente no treino.
const FB_ZEPHY_MASKS=Object.fromEntries(Object.entries({"m":{"W":144,"H":104,"ox":-67,"oy":-114,"cw":1,"ch":1,"b64":"AcAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAPgAAAAAAAAAAAAAAAAAAAAAAP4AABgAAAAAwAAAAAAAAAAAAP+AABwAAAAA8AAAAAAAAAAAAP/gAB8AAAAA+AAAAAAAAAAAAH/4AB+AAAAA/gAcAAAAAAAAAH/+AB/gAAAA/wAfAAAAAAAAAH//gB/wAAAA/8APgAAAAAAAAD//4A/8AAAAf/AP4AwAAAAAAD//+A//AAAAf/wP+A4AAAAAAD///g//gAAAf/8P/g8AAAAAAB///4//4AAAP//P/w/AAAAAwB//////+AAwf//////gAAAA8A///////AB////////4AAAA/Af//////wB////////8AAAA/wf//////8B////////+AAAAf4f//////+B/////////gAAAf/////////H/////////wAAAf///////////////////8AAAP////////////////////4AAP////////////////////8AAH/////////////////////AAH/////////////////////gAD/////////////////////wAB/////////////////////4AB/////////////////////8AA/////////////////////+AAf/////////////////////AAP/////////////////////AAH/////////////////////gAD/////////////////////gAB/////////////////////gYA/////////////////////wfx/////////////////////4P//////////////////////4H//////////////////////4H//////////////////////4D//////////////////////8B//////////////////////8A//////////////////////8Af/////////////////////8AP/////////////////////8AH/////////////////////+AD/////////////////////+AA//////////////////////AAP/////////////////////AAH/////////////////////AAP/////////////////////AH//////////////////////AH//////////////////////AD///////////////////4D/AB///////////////////AAeAAf/////////////////+AAOAAP/////////////////sAAMAAD////////////////+AAAEAAA////////////////+AAAAAAAH///////////////8AAAAAAAAf//////////////8AAAAAAAAf//////////////+AAAAAAAAf//////////////+AAAAAAAB///////////////+AAAAAAAB///////////////+AAAAAAAAP//////////////8AAAAAAAAAA/////////////8AAAAAAAAAAf////////////8AAAAAAAAAA/////////////4AAAAAAAAAD/////////////4AAAAAAAAAP/////////////wAAAAAAAAA//////////////gAAAAAAAAD//////////////gAAAAAAAAP//////////////gAAAAAAAA///////////////AAAAAAAAB//////////////+AAAAAAAAH//////////////+AAAAAAAAH//////////////+AAAAAAAAD//////////////+AAAAAAAAD//////////////+AAAAAAAAD//////////////8AAAAAAAAP//////////////4AAAAAAAAf//////////////wAAAAAAAB///////+f/+P/+AAAAAAAAAD///////8f/8A/4AAAAAAAAAH///////gf+AAfwAAAAAAAAAP//////+A/8AAf4AAAAAAAAAfw/////+A/8AA/4AAAAAAAAA+Af////8A/8AA/4AAAAAAAABwA/////wA/8AA/4AAAAAAAACAD/////gAf4AAfwAAAAAAAAAAH/////AAH4AAHwAAAAAAAAAAP/////AAH4AAD4AAAAAAAAAAf////+AAD8AAD4AAAAAAAAAA/////8AAD/EED+c4AAAAAAAD/////4AAH///H//+AAAAAAAH///H/wAA////////AAAAAAAP//8D/AAB////////gAAAAAAP//wH+AABn//////xgAAAAAAf//AH4AACB/8+YBwwAAAAAAA//8APwAAAAA4MIAQAAAAAAAB//gAPAAAAAAYEAAAAAAAAAAD/8AAcAAAAAAIAAAAAAAAAAAD/gAAAAAAAAAAAAAAAAAAAAAH4AAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAA"},"f":{"W":144,"H":104,"ox":-67,"oy":-114,"cw":1,"ch":1,"b64":"AcAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAPgAAAAAAAAAAAAAAAAAAAAAAP4AABgAAAAAwAAAAAAAAAAAAP+AABwAAAAA8AAAAAAAAAAAAP/gAB8AAAAA+AAAAAAAAAAAAH/4AB+AAAAA/gAcAAAAAAAAAH/+AB/gAAAA/wAfAAAAAAAAAH//gB/wAAAA/8APgAAAAAAAAD//4A/8AAAAf/AP4AwAAAAAAD//+A//AADAf/wP+A4AAAAAAD///g//gA/8f/8P/g8AAAAAAB///4//4D/////P/w/AAAAAwB//////+H/////////gAAAA8A///////P/////////4AAAA/Af////////////////8AAAA/wf////////////////+AAAAf4f/////////////////gAAAf///////////////////wAAAf///////////////////8AAAP////////////////////4AAP////////////////////8AAH/////////////////////AAH/////////////////////gAD/////////////////////wAB/////////////////////4AB/////////////////////8AA/////////////////////+AAf/////////////////////AAP/////////////////////AAH/////////////////////gAD/////////////////////gAB/////////////////////gYA/////////////////////wfx/////////////////////4P//////////////////////4H//////////////////////4H//////////////////////4D//////////////////////8B//////////////////////8A//////////////////////8Af/////////////////////8AP/////////////////////8AH/////////////////////+AD/////////////////////+AA//////////////////////AAP/////////////////////AAH/////////////////////AAP/////////////////////AH//////////////////////AH//////////////////////AD///////////////////4D/AB///////////////////AAeAAf/////////////////+AAOAAP/////////////////sAAMAAD////////////////+AAAEAAA////////////////+AAAAAAAH///////////////8AAAAAAAAf//////////////8AAAAAAAAf//////////////+AAAAAAAAf//////////////+AAAAAAAB///////////////+AAAAAAAB///////////////+AAAAAAAAP//////////////8AAAAAAAAAA/////////////8AAAAAAAAAAf////////////8AAAAAAAAAA/////////////4AAAAAAAAAD/////////////4AAAAAAAAAP/////////////wAAAAAAAAA//////////////gAAAAAAAAD//////////////gAAAAAAAAP//////////////gAAAAAAAA///////////////AAAAAAAAB//////////////+AAAAAAAAH//////////////+AAAAAAAAH//////////////+AAAAAAAAD//////////////+AAAAAAAAD//////////////+AAAAAAAAD//////////////8AAAAAAAAP//////////////4AAAAAAAAf//////////////wAAAAAAAB///////+f/+P/+AAAAAAAAAD///////8f/8A/4AAAAAAAAAH///////gf+AAfwAAAAAAAAAP//////+A/8AAf4AAAAAAAAAfw/////+A/8AA/4AAAAAAAAA+Af////8A/8AA/4AAAAAAAABwA/////wA/8AA/4AAAAAAAACAD/////gAf4AAfwAAAAAAAAAAH/////AAH4AAHwAAAAAAAAAAP/////AAH4AAD4AAAAAAAAAAf////+AAD8AAD4AAAAAAAAAA/////8AAD/EED+c4AAAAAAAD/////4AAH///H//+AAAAAAAH///H/wAA////////AAAAAAAP//8D/AAB////////gAAAAAAP//wH+AABn//////xgAAAAAAf//AH4AACB/8+YBwwAAAAAAA//8APwAAAAA4MIAQAAAAAAAB//gAPAAAAAAYEAAAAAAAAAAD/8AAcAAAAAAIAAAAAAAAAAAD/gAAAAAAAAAAAAAAAAAAAAAH4AAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAA"}}).map(([k,m])=>{const b=atob(m.b64),d=new Uint8Array(m.W*m.H);for(let i=0;i<d.length;i++)d[i]=(b.charCodeAt(i>>3)>>(7-(i&7)))&1;return [k,{...m,d}]}));
// SH01: máscara fixa da pose de mira, recalculada e compactada, somente no treino.
const FB_VENEX_MASKS=Object.fromEntries(Object.entries({"m":{"W":149,"H":114,"ox":-74,"oy":-116,"cw":1,"ch":1,"b64":"AAAAAAAAAADgAAAAAAAAAAAAAAAAAAAAAA//wAAAAAAAAAAAAAAAAABwAAf//4AAAAAAAAAAAAAAAAB//gH///4AAAAAAAAAAAAAAAAf//w////4AAAAAAAAAAAAAAAD////////4AAAAAAAAAAAAAAAH////////4AAAAAAAAAAAAAAAD////////wAAAAAAAAAAAAAAAH////////wAAAAAAAAAAAAAAD/////////wAAAAAAAAAAAAAAf/////////gAAAAAAAAAAAAAD//////////gAAAAAAAAAAAAAP//////////AAAAAAAAAAAAAA//////4Bwf+AAAAAAAAAAAAAD//////AAAH+AAAAAAAAAAAAAO/////+AAAD8AAAAAAAAAAAAAA/////4AAAD4AAAAAAAAAAAAAD////fgAAABwAAAAAAAAAAAAAP//8AAAAAADgAAAAAAAAAAAAA///wAAAAAADAAAAAAAAAAAAAD///gAAAAAACAAAAAAAAAAAAAP//+AAAAAAAEAAAAAAAAAAAAAf//4AAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAAA///gAAAAAAAAAAAAAAAAAAAAD//+AAAAAAAAAAAAAAAAAAAAAf//4AAAAAAAAAAAAAAAAAAAAB///gAAAAAAAAAAAAAAAAAAAAD//+AAAAAAAAAAAAAAAAAAAAAP//4AAAAAAAAAAAAAAAAAAAAA///wAAAAAAAAAAAAAAAAAAAAB///gAAAAAAACAAAAAAAAAAAAD///AAAAAAAAHAAAAAAAAAAAAP//8AAAAAABwPwQAAAAAAAAAAf//4AAAAAAD//5wAAAAAAAAAA3//wAAAAAAD///wAAAAAAAAABH/+AAAAAAAH///wAAAAAAAAAAP/8AAAAAAAf///wAAAAAAAAAAf/8AAAAAAD////gAAAAAAAAAA//4AAAAAB/////gAAAAAAAAAI//4AAAAAB/////AAAAAAAAAAR//4AAAAAD////+AAAAAAAAAAz//4AAAAAD////8AAAAAAAAAB///4AAAAAH////4gAAAAAAAAD///4AAAAAP////7AAAAAAAAAH///8AAAAA/////8AAAAAAAAAP///8AAAAB/////4AAAAAAAAAf///8AQAAB/////wAAAAAAAAA////8BwAAB/////4AAAAAAAAA////4DgAAD////+QAgAAAAAAB////4HgAAH////8AA4AAAAAAB////4fAAAP////4AB8AAAAAAD////8/AB4P////8AB8AAAAAAD//////AP8P/////gB+AAAAAAD//////A/8//////8D+AAAAAAD//////B/////////n+AAAAAAH//////h//////z///+AAAAAAP//////3/////4H///+AAAAAAP////////////gH///+AAAAAAf///////////wAH///+AAAAAA////////////gcH///+AAAAAA////////////A+////8AAAAAA///////////8D/////8AAAAAAf//////////wP/////8AAAAAAf//////////w//////4AAAAAAf/////////////////4AAAAAAf/////////////////wAAAAAACP////////////////wAAAAAAAP////////////////gAAAAAAAf////////////////gAAAAAAAf////////////////AAAAAAAAf///////////////+AAAAAAAAf///////////////+AAAAAAAAf///////////////8AAAAAAAA////////////////4AAAAAAAB////////////////wD+AAAAAD////////////////0f/AAAAAD///////////////////gAAAAH///////////////////gAAAAP///////////////////AAAA/////////////////////AAAA/////////////////////AAAA////////////////////+AAAA////////////////////8AAAA////////////////////8AAAA////////////////////wAAAAf////////////////+D/AAAAAH////////////////8A+AAAAAH////////////////8A8AAAAAH////////////////+AYAAAAAH////////////////+AwAAAAAf////////////////+AgAAAAP/////////////////+AAAAAB//////////////////8AAAAAH//////////////////8AAAAAf//////////////////8AAAAA///////////////////8AAAAD////////////j//////4AAAAH///////////8D//////4AAAAf///////////gD/////HwAAAB/////n/////8AH////8AwAAAD/5+/+P//n8PAAH///8AAAAAAH/z4/wfH+HwAAAD///4AAAAAAf4Dj/A+P4PAAAAB///wAAAAAA/gHH8A4fgeAAAAB///wAAAAAB+AMPwBw/AcAAAAB///4AAAAADwAYfADh8A4AAAAB///8AAAAAHgAQ+AHB4AwAAAAA////8AAAAOAAB4AEDwAgAAAAA////wAAAAYAABgAAHAAAAAAAAf//+AAAAAwAADAAAGAAAAAAAAD//gAAAABAAAGAAAMAAAAAAAAAPAAAAAAAAAAAAAAIAAAAAAAAAAAAAA"},"f":{"W":149,"H":114,"ox":-74,"oy":-116,"cw":1,"ch":1,"b64":"AAAAAAAAAADgAAAAAAAAAAAAAAAAAAAAAA//wAAAAAAAAAAAAAAAAABwAAf//4AAAAAAAAAAAAAAAAB//gH///4AAAAAAAAAAAAAAAAf//w////4AAAAAAAAAAAAAAAD////////4AAAAAAAAAAAAAAAH////////4AAAAAAAAAAAAAAAD////////wAAAAAAAAAAAAAAAH////////wAAAAAAAAAAAAAAD/////////wAAAAAAAAAAAAAAf/////////gAAAAAAAAAAAAAD//////////gAAAAAAAAAAAAAP//////////AAAAAAAAAAAAAA//////4Bwf+AAAAAAAAAAAAAD//////AAAH+AAAAAAAAAAAAAO/////+AAAD8AAAAAAAAAAAAAA/////4AAAD4AAAAAAAAAAAAAD////fgAAABwAAAAAAAAAAAAAP//8AAAAAADgAAAAAAAAAAAAA///wAAAAAADAAAAAAAAAAAAAD///gAAAAAACAAAAAAAAAAAAAP//+AAAAAAAEAAAAAAAAAAAAAf//4AAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAAA///gAAAAAAAAAAAAAAAAAAAAD//+AAAAAAAAAAAAAAAAAAAAAf//4AAAAAAAAAAAAAAAAAAAAB///gAAAAAAAAAAAAAAAAAAAAD//+AAAAAAAAAAAAAAAAAAAAAP//4AAAAAAAAAAAAAAAAAAAAA///wAAAAAAYAAAAAAAAAAAAAB///gAAAAAP/AAAAAAAAAAAAAD///AAAAAB//gAAAAAAAAAAAAP//8AAAAAH//sAAAAAAAAAAAAf//4AAAAAf//8AAAAAAAAAAAA3//wAAAAB///4AAAAAAAAAAABH/+AAAAAH///4AAAAAAAAAAAAP/8AAAAAP///wAAAAAAAAAAAAf/8AAAAAf///4AAAAAAAAAAAA//4AAAAB////+AAAAAAAAAAAI//4AAAAB////+QAAAAAAAAAAR//4AAAAD/////wAAAAAAAAAAz//4AAAAH/////wAAAAAAAAAB///4AAAAf/////wAAAAAAAAAD///4AAAA//////wAAAAAAAAAH///8AAAj//////gAAAAAAAAAP///8AAB///////gAAAAAAAAAf///8AQB///////AAAAAAAAAA////8BwB//////+AAAAAAAAAA////4DgD//////+AAgAAAAAAB////4Hgf/7////+AA4AAAAAAB////4fB//j////8AB8AAAAAAD////8/HwIH////8AB8AAAAAAD//////MAAH/////gB+AAAAAAD//////wAAH/////8D+AAAAAAD//////gAAH//////n+AAAAAAH//////n4Af//5////+AAAAAAP////////D///jH///+AAAAAAP////////v//+EH///+AAAAAAf///////////8YH///+AAAAAA////////////4cH///+AAAAAA////////////A+////8AAAAAA///////////wH/////8AAAAAAf//////////gf/////8AAAAAAf//////////B//////4AAAAAAf/////////////////4AAAAAAf/////////////////wAAAAAACP////////////////wAAAAAAAP////////////////gAAAAAAAf////////////////gAAAAAAAf////////////////AAAAAAAAf///////////////+AAAAAAAAf///////////////+AAAAAAAAf///////////////8AAAAAAAA////////////////4AAAAAAAB////////////////wD+AAAAAD////////////////0f/AAAAAD///////////////////gAAAAH///////////////////gAAAAP///////////////////AAAA/////////////////////AAAA/////////////////////AAAA////////////////////+AAAA////////////////////8AAAA////////////////////8AAAA////////////////////wAAAAf////////////////+D/AAAAAH////////////////8A+AAAAAH////////////////8A8AAAAAH////////////////+AYAAAAAH////////////////+AwAAAAAf////////////////+AgAAAAP/////////////////+AAAAAB//////////////////8AAAAAH//////////////////8AAAAAf//////////////////8AAAAA///////////////////8AAAAD////////////j//////4AAAAH///////////8D//////4AAAAf///////////gD/////HwAAAB/////n/////8AH////8AwAAAD/5+/+P//n8PAAH///8AAAAAAH/z4/wfH+HwAAAD///4AAAAAAf4Dj/A+P4PAAAAB///wAAAAAA/gHH8A4fgeAAAAB///wAAAAAB+AMPwBw/AcAAAAB///4AAAAADwAYfADh8A4AAAAB///8AAAAAHgAQ+AHB4AwAAAAA////8AAAAOAAB4AEDwAgAAAAA////wAAAAYAABgAAHAAAAAAAAf//+AAAAAwAADAAAGAAAAAAAAD//gAAAABAAAGAAAMAAAAAAAAAPAAAAAAAAAAAAAAIAAAAAAAAAAAAAA"}}).map(([k,m])=>{const b=atob(m.b64),d=new Uint8Array(m.W*m.H);for(let i=0;i<d.length;i++)d[i]=(b.charCodeAt(i>>3)>>(7-(i&7)))&1;return [k,{...m,d}]}));
// IG01: pose de mira, chama da cauda e FX excluídos, treino apenas.
const FB_IGNAROK_MASKS=Object.fromEntries(Object.entries({"m":{"W":142,"H":97,"ox":-71,"oy":-98,"cw":1,"ch":1,"b64":"AAAAAAAAAAAAAAAGAAAAAAAAAAAAAAAAAAACAAAYAAAAAAAAAAAAAAAAAAAPAABwAAAAAAAAAAAAAAAAAD9/hAHgAAAAAAAAAAAAAAAAAP//uAfAAAAAAAAAAAAAAAAAA///8B+AAAAAAAAAAAAAAAAAD///4D8ACAAAAAAAAAAAAAAA////wP8AOAAAAAAAAAAAAAA/////A/8AeAAAAAAAAAAAAAD////+B/+B/AAAAAAAAAAAAAP////4H/+H/AAAAAAAAAAAAAf////gP/+f+AAAAAAAAAAAAB////+Af///+AAAAAAAAAAAAD////4g////8AAAAAAAAAAAAf////8B////4AAAAAAAAAAAB/////wB////gAAAAAAAAAAAH/////AD////AAAAAAAAAAAAP////+AP///8AAAAAAAAAAAA/////EA////4AAAAAAAAAAAD////8Pj////4AAAAAAAAAAAH////wf/////wAAAAAAAAAAAf////g//////wAAAAAAAAAfh////+B//////gAAAAAAAAD/P////4B//////AAAAAAAAAf//////AH/////+AAAAAAAAA//////4Af/////4AAAAAAAAD/////4AH//////wAAGAAAAAd/////AB///////AABwAAAAAD////AAH//////8AAPAAAAAAf///8AAP//////wAD4AAAAAB////4AAf//////AAfAAAAAOP/////+A//////+AD8AAAAA///////8A//////+AfwAAAAB///////8D//////8D+AAAAAD///////4P//////wf4AAAAAH///////w///////D/gAAAAAf///////3//////8P8AAADAB///////////////x/wAAAHgP//////////5////P/AAAAf////////////B///8/8AAAB/////////////H//Pn/wAAAD///////////////4cf/EAAAP///////////////gj//wAAAf//////////////+AP//AAAA///////////////4A//+AAAB///////////////gD//4AAAH//////////////AAP//gAAAf/////////////8AA///AAAD//////////////wQD//8EAAP///////////////AP//4YA5/////////////h/4A///x4D/////////////8B/gD////wH/////////////wD8AH////gf/////////////APgAf////h/////////////4AcAB///////////////////gAAAD//////////////////+AAAAP//////////////////4AAAAf//////////////////gAAAB//////////////////+AAAAD//////////////////4AAAAH//////////////////gAAAAf//////////////////AAAAA//////////////////+AAAAB//////////////////8AAAAD//////////////////wAAAAH//////////////////AAAAAP/////////////////+AAAAAP/////////////////4AAAAAf/////////////////gAAAAAf////////////////8AAAAAAf////////////////wAAAAAAf////////////////AAAAAAAP///////////////8AAAAAAAD//gP///////////wAAAAAAAAAAA////////////gAAAAAAAAAAD///////////8AAAAAAAAAAAf///////////wAAAAAAAAAAD////////////AAAAAAAAAAAf////////////AAAAAAAAAAB//4///wH/////wAAAAAAAAAP//D//+AP/////wAAAAAAAAA//8P//8AP/////4AAAAAAAAD//w///4Af/////wAAAAAAAAP//z///4A//////gAAAAAAAAf//////wD//////AAAAAAAAB///////AP/////+AAAAAAAAD//////+A//////4AAAAAAAAP//////4D//////gAAAAAAAA//////8gP////xgAAAAAAAAD/////wgA////+AAAAAAAAAAP////2AAD////4AAAAAAAAAA////+AAAH////gAAAAAAAAAD////4AAAP///iAAAAAAAAAAH//PggAAAAfwcAAAAAAAAAAAAA8GAAAAAAGAAAAAAAAAAAAAAAgAAAAAAAAAAAAA"},"f":{"W":142,"H":97,"ox":-71,"oy":-98,"cw":1,"ch":1,"b64":"AAAAAAAAAA/AAAAGAAAAAAAAAAAAAAAAAf/gAAAYAAAAAAAAAAAAAAAAD//AAABwAAAAAAAAAAAAAAAAf//wAAHgAAAAAAAAAAAAAAAD///gAAfAAAAAAAAAAAAAAAAf//+AAB+AAAAAAAAAAAAAAAD///8AAD8ACAAAAAAAAAAAAAP///wAAP8AOAAAAAAAAAAAAA////4AA/8AeAAAAAAAAAAAAD////4AB/+B/AAAAAAAAAAAAP////+AH/+H/AAAAAAAAAAAA/////8AP/+f+AAAAAAAAAAAD/////4Af///+AAAAAAAAAAAf/////wA////8AAAAAAAAAAB//////gB////4AAAAAAAAAD//////+AB////gAAAAAAAAAH//////4AD////AAAAAAAAAAP//////wAP///8AAAAAAAAAA///////AA////4AAAAAAAAAH//////+Pj////4AAAAAAAAB//j////4f/////wAAAAAAAAHw4P////w//////wAAAAAAAAQAA/////B//////gAAAAAAAAAAP////8B//////AAAAAAAAAAD/////gH/////+AAAAAAAAAA////88Af/////4AAAAAAAAP/////hAH//////wAAGAAAABP////8AB///////AABwAAAAAH////wAH//////8AAPAAAAAAf////AAP//////wAD4AAAAAB////8AAf//////AAfAAAAAOP/////8A//////+AD8AAAAA///////4A//////+AfwAAAAB///////8D//////8D+AAAAAD///////4P//////wf4AAAAAH///////w///////D/gAAAAAf///////3//////8P8AAADAB///////////////x/wAAAHgP//////////5////P/AAAAf////////////B///8/8AAAB/////////////H//Pn/wAAAD///////////////4cf/EAAAP///////////////gj//wAAAf//////////////+AP//AAAA///////////////4A//+AAAB///////////////gD//4AAAH//////////////AAP//gAAAf/////////////8AA///AAAD//////////////wQD//8EAAP///////////////AP//4YA5/////////////h/4A///x4D/////////////8B/gD////wH/////////////wD8AH////gf/////////////APgAf////h/////////////4AcAB///////////////////gAAAD//////////////////+AAAAP//////////////////4AAAAf//////////////////gAAAB//////////////////+AAAAD//////////////////4AAAAH//////////////////gAAAAf//////////////////AAAAA//////////////////+AAAAB//////////////////8AAAAD//////////////////wAAAAH//////////////////AAAAAP/////////////////+AAAAAP/////////////////4AAAAAf/////////////////gAAAAAf////////////////8AAAAAAf////////////////wAAAAAAf////////////////AAAAAAAP///////////////8AAAAAAAD//gP///////////wAAAAAAAAAAA////////////gAAAAAAAAAAD///////////8AAAAAAAAAAAf///////////wAAAAAAAAAAD////////////AAAAAAAAAAAf////////////AAAAAAAAAAB//4///wH/////wAAAAAAAAAP//D//+AP/////wAAAAAAAAA//8P//8AP/////4AAAAAAAAD//w///4Af/////wAAAAAAAAP//z///4A//////gAAAAAAAAf//////wD//////AAAAAAAAB///////AP/////+AAAAAAAAD//////+A//////4AAAAAAAAP//////4D//////gAAAAAAAA//////8gP////xgAAAAAAAAD/////wgA////+AAAAAAAAAAP////2AAD////4AAAAAAAAAA////+AAAH////gAAAAAAAAAD////4AAAP///iAAAAAAAAAAH//PggAAAAfwcAAAAAAAAAAAAA8GAAAAAAGAAAAAAAAAAAAAAAgAAAAAAAAAAAAA"}}).map(([k,m])=>{const b=atob(m.b64),d=new Uint8Array(m.W*m.H);for(let i=0;i<d.length;i++)d[i]=(b.charCodeAt(i>>3)>>(7-(i&7)))&1;return [k,{...m,d}]}));
// LT01: pose de mira sem pedra e FX, exclusivamente treino.
const FB_LITHORN_MASKS=Object.fromEntries(Object.entries({"m":{"W":128,"H":107,"ox":-64,"oy":-109,"cw":1,"ch":1,"b64":"AAAAAAAAcAAAAAAAAAAAAAAAAAAAfP4AAAAAAAAAAAAAAAAAAH//mAAAAAAAAAAAAAAAAAB///wAAAAAAAAAAAAAAAAAf//+AAAAAAAAAAAAAAAAAf///wAAAAAAAAAAAAAAwAf///8AAAAAAAAAAAAAAOAf////gAwAAAAAAAAAAADwD////4AfAAAAAAAAAAAB+A////+AH4AAAAAAAAAAAfwH////gB/gAAAAAAAADgH/B////8A/8AAAAAAAAA+D/4/////4P/AAAAAAAAAf9////////n/4AAAAAAAAH///////////+AAAAAAAAB/////////////gAAAAAAAf////////////+AAAAAAAH/////////////wAAAAAAD/////////////+AAAAAAA//////////////4AAAAAAP//////////////wAAAAAD//////////////+AAAAAA///////////////wAAAAAH///////////////AAAAAB///////////////4AAAAAf///////////////AAAB4H///////////////4AAAf/////////////////AAAH/////////////////wAAB/////////////////+AAAf/////////////////gAAH/////////////////8AAB//////////////////AAAf/////////////////wAAH/////////////////+AAB//////////////////gAAP/////////////////4AAB/////////////////+AAAP/////////////////wAAD/////////////////4AAAf////////////////+AAAD/////////////////AAAA/////////////////gAAAH////////////////4AAAB/////////////////AAAA/////////////////4AAA//////////////////AAAP/////////////////74AD///////////////////AB///////////////////4Af///////////////////AH///////////////////4B////////////////////Af///////////////////4D////////////////////AP///////////////////wD///////////////////8Af///////////////////AH///////////////////wD///////////////////+B////////////////////g////////////////////4f///////////////////+H////////////////////z////////////////////9////////////////////+f////////////////////n////////////////////7////////////////////8f////////////////////H////////////////////5////////////////////8P////////////////////D////////////////////wf///////////////////4D///////////////////8AP//////////////////+AA///////////////////AAP//////////////////gAB//////////////////wAA//////////////////4AAP///////8f////////+AAH///////+H/////////AAB///////+A/////////gAA///////wAH////////4AAf//////4AA///g/////AAH///4//8AAD//wP////4AD///AH/+AAAP/4B/////AA///AB//gAAB/8Af////4AH//gAf/4AAAf+AD/////gB//4AP/+AAAH/AAP////8Af/+AH//AAAA/gAB/////AP//gB//wAAAHgAAP////4H//wAf/8AAAAAAAB////+B//+AP//gAAAAAAAf////g///gD///wAAAAAAB////8P///g////wAAAAAAP////j////f///+AAAAAAD////4/////////wAAAAAAf////P////////+AAAAAAH////z/////////gAAAAAB////8/////////4AAAAAAf///+f////////wAAAAAAH////n/////wP4AAAAAAAB////7/////4AAAAAAAAAAP///4f////8AAAAAAAAAAAD+eAA///+AAAAAAAAAAAAAAAAA="},"f":{"W":128,"H":109,"ox":-64,"oy":-111,"cw":1,"ch":1,"b64":"AAAAAAfgAAAAAAAAAAAAAAAAAAA/+AAAAAAAAAAAAAAAAAAAf/wAAAAAAAAAAAAAAAAAAf//wAAAAAAAAAAAAAAAAAP//+AAAAAAAAAAAAAAAAAD///gAAAAAAAAAAAAAAAAB///8AAAAAAAAAAAAAAAAAf///gAAAAAAAAAAAAAAADP///+AAAAAAAAAAAAAAAA/////4AADAAAAAAAAAAAAP/////oAB8AAAAAAAAAAAH//////AAfgAAAAAAAAAAB//////4AH+AAAAAAAAAOAf//////AD/wAAAAAAAAD4P///////A/8AAAAAAAAB/3///////+f/gAAAAAAAAf///////////4AAAAAAAAH////////////+AAAAAAAB/////////////4AAAAAAAf/////////////AAAAAAAP/////////////4AAAAAAD//////////////gAAAAAA///////////////AAAAAAP//////////////4AAAAAD///////////////AAAAAAf//////////////8AAAAAH///////////////gAAAAB///////////////8AAAHgf///////////////gAAB/////////////////8AAAf/////////////////AAAH/////////////////4AAB/////////////////+AAAf/////////////////wAAH/////////////////8AAB//////////////////AAAf/////////////////4AAH/////////////////+AAA//////////////////gAAH/////////////////4AAA//////////////////AAAP/////////////////gAAB/////////////////4AAAP////////////////8AAAD////////////////+AAAAf////////////////gAAAH////////////////8AAAD/////////////////gAAD/////////////////8AAA//////////////////vgAP//////////////////8AH///////////////////gB///////////////////8Af///////////////////gH///////////////////8B////////////////////gP///////////////////8A////////////////////AP///////////////////wB///////////////////8Af///////////////////AP///////////////////4H///////////////////+D////////////////////h////////////////////4f////////////////////P////////////////////3////////////////////5////////////////////+f////////////////////v////////////////////x////////////////////8f////////////////////n////////////////////w////////////////////8P////////////////////B////////////////////gP///////////////////wA///////////////////4AD//////////////////8AA//////////////////+AAH//////////////////AAD//////////////////gAA////////x/////////4AAf///////4f////////8AAH///////4D////////+AAD///////AAf////////gAB///////gAD//+D////8AAf///j//wAAP//A/////gAP//8Af/4AAA//gH////8AD//8AH/+AAAH/wB/////gAf/+AB//gAAB/4AP////+AH//gA//4AAAf8AA/////wB//4Af/8AAAD+AAH////8A//+AH//AAAAeAAA/////gf//AB//wAAAAAAAH////4H//4A//+AAAAAAAB////+D//+AP///AAAAAAAH////w///+D////AAAAAAA////+P///9////4AAAAAAP////j/////////AAAAAAB////8/////////4AAAAAAf////P////////+AAAAAAH////z/////////gAAAAAB////5/////////AAAAAAAf///+f/////A/gAAAAAAAH////v/////gAAAAAAAAAA////h/////wAAAAAAAAAAAP54AD///4AAAAAAAAAAAAAAAAA=="}}).map(([k,m])=>{const b=atob(m.b64),d=new Uint8Array(m.W*m.H);for(let i=0;i<d.length;i++)d[i]=(b.charCodeAt(i>>3)>>(7-(i&7)))&1;return [k,{...m,d}]}));
// CY01: Cryon protótipo visual de Lithorn; máscara exclusiva do treino optativo.
const FB_CRYON_MASKS=Object.fromEntries(Object.entries({"m":{"W":135,"H":106,"ox":-69,"oy":-107,"cw":1,"ch":1,"b64":"AAAAAAAAPAAAAAAAAAAAAAAAAAAAAH7/CAAAAAAAAAAAAAAAAAAA//+QAAAAAAAAAAAAAAAAAAH///gAAAAAAAAAAAAAAAAAA///+AAAAAAAAAAAAAAAAAAf///wAAAAAAAAAAAAAAAAA/////AAAAAAAAAAAAAAAAAH////4AAAAAAAAAAAAAAAAA/////gAAAAAAAAAAAAAAAAD////8AAAAAAAAAAAAAAAAAP////gAAAAAAAAAAAAAAAAB////8AAAAAAAAAAAAAAAAAP////0AAAAAAAAAAAAAAAAD/////AAAAAAAAAAAAAAAAAP////4AAAAAAAAAAAAAAAAA/////wAAAAAAAAAAAAAAAAH/////AAAAAAAAAAAAAAAAB/////+OAAAAAAAAAAAAAAAH//////4AAAAAAAAAAAAAAAf//////wAAAAAAAAAAAAB+D///////AAAAAAAAAAAAAf4f//////8AAAAAAAeAAAAH/n///////wAAAAAAHwAAAA//////////wAAAAAD+AAAAP//////////gAAAAB/wAAAB///////////AAAAAf+AAAAP//////////8AAAAH/4AAAD///////////wAAAB/+AAAAf///////////AAAAP/gAAAD///////////4AAAD/gAABg////////////gAAAf4AAAP////////////8AAAD+AAAB/////////////gAAA/wAAAP////////////8AAAP8AAAB/////////////gAAD/gAAAf////////////8AAAf8AAAD/////////////wAAH/gAAAP/////////////gAB/8AAAB/////////////8AAf/AAAAP/////////////wAH/wAAAD/////////////+AAf+AAAH//////////////wAH/gAAB//////////////8AA/8AAAH//////////////AAf/gAAA//////////////8BH/4AAAD//////////////gf/+AAAAf/////////////////wAAAB/////////////////8AAAAP/////////////////gAAAB/////////////////4AAAAf////////////////+AAAAD/////////////////gAAAA/////////////////4AAAAP////////////////+AAAAB/////////////////wAAAAP////////////////+AAAAD/////////////////4AAAAf///////////////+HAAAAD///////////////3w4AAAA//////////////8IeHgAAAf//////////////gDx8AAAH//////////////8A/fgAAB///////////////wH/8AAAP///////////////B//AAAB//////////////////4AAAf//////////////////AAAP//////////////////wAAB//////////////////8AAAP//////////////////AAAD//////////////////wAAAf/////////////////8AAAD/////////////////+AAAAf////////////////gAAAAD////////////////gAAAAAf//////////////+AAAAAAD///////////////wAAAAAAf//////////////+AAAAAAH///////////////gAAAAAA///////////////8AAAAAAH//////+/m//////AAAAAAAf//////D4D/////4AAAAAAB//////4MAf/////AAAAAAAP//////AAD/////8AAAAAAB//////4AAf/////wAAAAAAP//////gAB/////+AAAAAAB//////+AAH/////4AAAAAAH//////4AA//////AAAAAAA///////AAH/////8AAAAAAH//////8AA//////gAAAAAB///////gAH/////8AAAAAAP//////8AB//////gAAAAAB///////gAP/////8AAAAAAf//////8AB//////wAAAAAD///////gAP//////AAAAAAP//////+AB//////4AAAAAB///////4AP//////gAAAAAH///////gB//////8AAAAAA///////8AP//////wAAAAAH///////wB//////8AAAAAB///////+Af/////wAAAAAAP///////wD////4AAAAAAAB//////+AAf////AAAAAAAAf////AAAAD////4AAAAAAAB////4AAAAP////AAAAAAAAA///+AAAAAf///4AAAAAAAAAAAAAAAAAAB48AAAAAAAAAA=="},"f":{"W":135,"H":108,"ox":-69,"oy":-109,"cw":1,"ch":1,"b64":"AAAAAAPwAAAAAAAAAAAAAAAAAAAAP/gAAAAAAAAAAAAAAAAAAAD//AAAAAAAAAAAAAAAAAAAA///gAAAAAAAAAAAAAAAAAAP//+AAAAAAAAAAAAAAAAAAD///wAAAAAAAAAAAAAAAAAA////AAAAAAAAAAAAAAAAAAH///4AAAAAAAAAAAAAAAAAA////4AAAAAAAAAAAAAAAAAH////wAAAAAAAAAAAAAAAAA/////4AAAAAAAAAAAAAAAAH/////gAAAAAAAAAAAAAAAA/////+AAAAAAAAAAAAAAAAH/////4AAAAAAAAAAAAAAAB//////AAAAAAAAAAAAAAAA//////8AAAAAAAAAAAAAAAf//////gAAAAAAAAAAAAAAB//////+AAAAAAAAAAAAAAAP//////+AAAAAAAAAAAAAAD/+f////+OAAAAAAAAAAAAB//D//////4AAAAAAAAAAAAOAAP//////wAAAAAAAAAAABAAB///////AAAAAAAAAAAAAAAH//////8AAAAAAAeAAAAAAAf//////wAAAAAAHwAAAAwAD///////wAAAAAD+AAAAPwA////////gAAAAB/wAAAD/gf////////AAAAAf+AAAAf//////////8AAAAH/4AAAD///////////wAAAB/+AAAAf///////////AAAAP/gAAAD///////////4AAAD/gAABg////////////gAAAf4AAAP////////////8AAAD+AAAB/////////////gAAA/wAAAP////////////8AAAP8AAAB/////////////gAAD/gAAAf////////////8AAAf8AAAD/////////////wAAH/gAAAP/////////////gAB/8AAAB/////////////8AAf/AAAAP/////////////wAH/wAAAD/////////////+AAf+AAAH//////////////wAH/gAAB//////////////8AA/8AAAH//////////////AAf/gAAA//////////////8BH/4AAAD//////////////gf/+AAAAf/////////////////wAAAB/////////////////8AAAAP/////////////////gAAAB/////////////////4AAAAf////////////////+AAAAD/////////////////gAAAA/////////////////4AAAAP////////////////+AAAAB/////////////////wAAAAP////////////////+AAAAD/////////////////4AAAAf///////////////+HAAAAD///////////////3w4AAAA//////////////8IeHgAAAf//////////////gDx8AAAH//////////////8A/fgAAB///////////////wH/8AAAP///////////////B//AAAB//////////////////4AAAf//////////////////AAAP//////////////////wAAB//////////////////8AAAP//////////////////AAAD//////////////////wAAAf/////////////////8AAAD/////////////////+AAAAf////////////////gAAAAD////////////////gAAAAAf//////////////+AAAAAAD///////////////wAAAAAAf//////////////+AAAAAAH///////////////gAAAAAA///////////////8AAAAAAH//////+/m//////AAAAAAAf//////D4D/////4AAAAAAB//////4MAf/////AAAAAAAP//////AAD/////8AAAAAAB//////4AAf/////wAAAAAAP//////gAB/////+AAAAAAB//////+AAH/////4AAAAAAH//////4AA//////AAAAAAA///////AAH/////8AAAAAAH//////8AA//////gAAAAAB///////gAH/////8AAAAAAP//////8AB//////gAAAAAB///////gAP/////8AAAAAAf//////8AB//////wAAAAAD///////gAP//////AAAAAAP//////+AB//////4AAAAAB///////4AP//////gAAAAAH///////gB//////8AAAAAA///////8AP//////wAAAAAH///////wB//////8AAAAAB///////+Af/////wAAAAAAP///////wD////4AAAAAAAB//////+AAf////AAAAAAAAf////AAAAD////4AAAAAAAB////4AAAAP////AAAAAAAAA///+AAAAAf///4AAAAAAAAAAAAAAAAAAB48AAAAAAAAAA="}}).map(([k,m])=>{const b=atob(m.b64),d=new Uint8Array(m.W*m.H);for(let i=0;i<d.length;i++)d[i]=(b.charCodeAt(i>>3)>>(7-(i&7)))&1;return [k,{...m,d}]}));
// VAL01: só no laboratório de comparação local, sem recompensa; máscara nominal
// girada com a pose visual. Não altera o motor nem habilita no multiplayer.
const FB_VAL_ROTATE=new URLSearchParams(location.search).get('fb_rotated_hitboxes')==='1';
const FB_VAL_ROTATED_CACHE=new WeakMap();
function fbRotateNominal(m,angle){
 if(!angle)return m;
 let cache=FB_VAL_ROTATED_CACHE.get(m);if(!cache){cache=new Map();FB_VAL_ROTATED_CACHE.set(m,cache)}
 if(cache.has(angle)){const q=cache.get(angle);cache.delete(angle);cache.set(angle,q);return q}
 const t=angle*Math.PI/180,c=Math.cos(t),s=Math.sin(t),xs=[],ys=[];
 for(const x of [m.ox,m.ox+m.W*m.cw])for(const y of [m.oy,m.oy+m.H*m.ch]){xs.push(c*x-s*y);ys.push(s*x+c*y)}
 const ox=Math.floor(Math.min(...xs)),oy=Math.floor(Math.min(...ys)),W=Math.ceil(Math.max(...xs))-ox,H=Math.ceil(Math.max(...ys))-oy,d=new Uint8Array(W*H);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const x=ox+i+.5,y=oy+j+.5,ix=Math.floor((c*x+s*y-m.ox)/m.cw),iy=Math.floor((-s*x+c*y-m.oy)/m.ch);if(ix>=0&&iy>=0&&ix<m.W&&iy<m.H)d[j*W+i]=m.d[iy*m.W+ix]}
 const out={W,H,ox,oy,cw:1,ch:1,d};cache.set(angle,out);
 if(cache.size>8)cache.delete(cache.keys().next().value);
 return out;
}
function fbValMask(m,h,side){
 if(!fbZephyAllowed()||(!(typeof fbBalanceActive==='function'&&fbBalanceActive())&&(!FB_VAL_ROTATE||!FB_CRYON_VIS.compare)))return m;
 const hv=HERO_CV[side==='player'?'p':'e'],f=(side==='player'?facing:enemyFacing)*sprOf(h).art<0?-1:1;
 const angle=Math.round((Number(hv._fbTilt)||0)*f);
 return fbRotateNominal(m,angle);
}
function fbHitMask(h,side){const p=pilotOf(side);if(h==='Lithorn'&&fbCryonActive(side))return fbValMask(FB_CRYON_MASKS[p],h,side);if(h==='Lithorn'&&fbLithornActive(side))return fbValMask(FB_LITHORN_MASKS[p],h,side);if(h==='Ignarok'&&fbIgnarokActive(side))return fbValMask(FB_IGNAROK_MASKS[p],h,side);if(h==='Venex'&&fbVenexActive(side))return fbValMask(FB_VENEX_MASKS[p],h,side);if(h==='Zephy'&&fbZephyActive(side))return fbValMask(FB_ZEPHY_MASKS[p],h,side);return HITM[h+'/'+p]||HITM[h]}
function hitmSolid(m,lx,ly){const i=Math.floor((lx-m.ox)/m.cw),j=Math.floor((ly-m.oy)/m.ch);return i>=0&&j>=0&&i<m.W&&j<m.H&&m.d[j*m.W+i]===1}
function projectileCharacterImpact(p,x0,y0,x1,y1){
  const tx=p.player?ex:px,gy=ground(tx),targetHero=p.player?enemyHero:hero,flipT=(p.player?enemyFacing:facing)*sprOf(targetHero).art<0,m=fbHitMask(targetHero,p.player?'enemy':'player');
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
function terrainImpactOnSegment(x0,y0,x1,y1,radius=(shot&&shot.radius)||3){
  const distance=Math.hypot(x1-x0,y1-y0),steps=Math.max(2,Math.ceil(distance));
  let previousT=0;
  for(let i=0;i<=steps;i++){
    const t=i/steps,x=x0+(x1-x0)*t,y=y0+(y1-y0)*t;
    if(hitsGround(x,y,radius)){
      let lo=previousT,hi=t;
      for(let j=0;j<10;j++){
        const m=(lo+hi)/2,mx=x0+(x1-x0)*m,my=y0+(y1-y0)*m;
        if(hitsGround(mx,my,radius))hi=m;else lo=m;
      }
      const tt=hi,ix=Math.max(0,Math.min(WORLD_W,x0+(x1-x0)*tt)),iy0=y0+(y1-y0)*tt;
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
// V60/V93: MONTARIAS EM CANVAS PRÓPRIO. Cada montaria é desenhada num <canvas> dela (heroCvP / heroCvE) na resolução do aparelho,
// a partir da folha única do piloto (MOUNTS: 8x4 = repouso, mira, ataque, caminhada). ANIM_DESC = tamanho do quadro de cada folha.
// Esses canvases são elementos normais da página: o piscar/tremer ao levar dano (applyReact) e a queda no buraco (applyFall) agem neles.
// ===================================================================================================================
const HERO_CV={p:document.getElementById('heroCvP'),e:document.getElementById('heroCvE')};
const ANIM_DESC={"kaelen": {"cols": 8, "rows": 4, "cw": 395, "ch": 260, "a": 1, "ox": 0, "oy": 0, "W": 395, "H": 260}, "dolmen": {"cols": 8, "rows": 4, "cw": 475, "ch": 256, "a": 1, "ox": 0, "oy": 0, "W": 475, "H": 256}, "vespera": {"cols": 8, "rows": 4, "cw": 294, "ch": 274, "a": 1, "ox": 0, "oy": 0, "W": 294, "H": 274}, "zephyron": {"cols": 8, "rows": 4, "cw": 480, "ch": 330, "a": 1, "ox": 0, "oy": 0, "W": 480, "H": 330}};
// pré-decodifica as folhas das montarias (senão a 1ª vez que cada uma é desenhada decodifica na hora e causa um engasgo no meio da partida)
const warmImgs=(list)=>{for(const im of list)try{if(im&&im.decode)im.decode().catch(()=>{})}catch(_){}};

const HA={p:{ak:'',aks:0},e:{ak:'',aks:0}};   // estado atual (repouso/mira/ataque) e quando começou
function actGeo(name){const d=ANIM_DESC[heroKey(name)];return{fx0:d.ox/d.W,fy0:d.oy/d.H,fw:d.cw*d.a/d.W,fh:d.ch*d.a/d.H}}
const _heroBox={};
function heroBox(name){   // caixa do canvas da montaria, em frações do retângulo do sprite
  if(_heroBox[name])return _heroBox[name];const q=actGeo(name);
  return _heroBox[name]={x0:Math.min(0,q.fx0),y0:Math.min(0,q.fy0),x1:Math.max(1,q.fx0+q.fw),y1:Math.max(1,q.fy0+q.fh)};
}
function layerOf(img,cols,rows,fi,ri,geo){const cw=img.naturalWidth/cols,ch=img.naturalHeight/rows;return{img,sx:fi*cw,sy:ri*ch,sw:cw,sh:ch,fx0:geo.fx0,fy0:geo.fy0,fw:geo.fw,fh:geo.fh}}
// Renderer optimization: keep only the last static raster per destination canvas.
const FB_RENDER_CACHE=new WeakMap();
const FB_RENDER_STATS={painted:0,reused:0};
window.fbRenderStats=()=>({fpsApprox:Math.round(1000/PERF.ema),...FB_RENDER_STATS});
function paintHero(cvEl,box,L){
  const staticFrame=!L.b&&!L.u&&!L.o;
  const signature=staticFrame?[cvEl.width,cvEl.height,box.x0,box.y0,box.x1,box.y1,L.img,L.img.src,L.img.naturalWidth,L.img.naturalHeight,L.sx,L.sy,L.sw,L.sh,L.fx0,L.fy0,L.fw,L.fh]:null;
  const previous=FB_RENDER_CACHE.get(cvEl);
  if(signature&&previous&&signature.every((v,i)=>v===previous[i])){FB_RENDER_STATS.reused++;return;}
  FB_RENDER_CACHE.delete(cvEl);FB_RENDER_STATS.painted++;

  const g=cvEl.getContext('2d'),W=cvEl.width,Hh=cvEl.height,bwF=box.x1-box.x0,bhF=box.y1-box.y0;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,Hh);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  const dr=(Q,a)=>{if(a<=.001)return;g.globalAlpha=a;g.drawImage(Q.img,Q.sx,Q.sy,Q.sw,Q.sh,(Q.fx0-box.x0)/bwF*W,(Q.fy0-box.y0)/bhF*Hh,Q.fw/bwF*W,Q.fh/bhF*Hh)};
  if(staticFrame){dr(L,1);g.globalAlpha=1;FB_RENDER_CACHE.set(cvEl,signature);return}   // caminho normal (as outras montarias): um quadro so
  // V99.2: mistura linear de quadros ('lighter' soma as cores ja multiplicadas pelo alfa = mistura correta, tambem nas bordas)
  g.globalCompositeOperation='lighter';
  const ua=L.u?L.ua:1;
  if(L.u){const Q=L.u,w=1-ua;if(Q.b){dr(Q,w*(1-Q.ba));dr(Q.b,w*Q.ba)}else dr(Q,w)}
  if(L.b){dr(L,ua*(1-L.ba));dr(L.b,ua*L.ba)}else dr(L,ua);
  g.globalCompositeOperation='source-over';
  if(L.o)dr(L.o,1);   // piscada: pálpebras por cima
  g.globalAlpha=1;
}

// ===================================================================================================================
// V71: TRANSIÇÕES. HM[tkey] = estado das molas (inclinação, compressão, tranco). Só visual (CSS do canvas da montaria).
// Sinais: mdir = para onde a montaria olha na tela (+1 direita, -1 esquerda).
// ===================================================================================================================
const HM={p:null,e:null};
const HM_CFG={   // lean = inclinação ao andar (graus) | fk/fl/fs = tranco, inclinação para trás e compressão no disparo
  Ignarok:{lean:1.6,fk:5,fl:3.2,fs:.05},Lithorn:{lean:1.1,fk:2.5,fl:1.6,fs:.04},Venex:{lean:1.8,fk:3.5,fl:2.6,fs:.05},Zephy:{lean:1.1,fk:3,fl:2.8,fs:.04,an:.2,sk:.25,lz:.8}};   // V99.2: Zephy voa: pouca antecipacao, freada suave e mola bem amortecida (sem balanco ao parar)
function zBlink(A,now,c){   // V99.2: piscada a cada 2,4–5,8 s (às vezes dupla): meio fechado 50 ms, fechado 80 ms, meio 60 ms
  if(!A.bn)A.bn=now+1600+Math.random()*2400;
  if(A.bs){const t=now-A.bs;if(t<50)return c.half;if(t<130)return c.shut;if(t<190)return c.half;A.bs=0;A.bn=now+2400+Math.random()*3400;if(Math.random()<.16)A.bn=now+260;return -1}
  if(now>=A.bn){A.bs=now;return c.half}return -1;
}
function zHover(A,now,H,key){   // V99.2: balanco vertical suave (seno a 60 fps), amplitude e velocidade mudam sem saltos (unidades do jogo; negativo = sobe)
  const dt=Math.min(.05,Math.max(0,(now-(A.hvt||now))/1000));A.hvt=now;
  if(A.hva===undefined){A.hva=0;A.hvw=2*Math.PI*1000/H.idle[1];A.hvp=Math.random()*6.28}
  const w=key==='walk',k=(key==='aim'||key==='fire')?H.still:1,ta=(w?H.walk[0]:H.idle[0])*k,tw=2*Math.PI*1000/(w?H.walk[1]:H.idle[1]);
  A.hva+=(ta-A.hva)*(1-Math.exp(-dt*7));A.hvw+=(tw-A.hvw)*(1-Math.exp(-dt*5));A.hvp+=A.hvw*dt;
  return -Math.sin(A.hvp)*A.hva;
}
function hmGet(tkey,name,now){let h=HM[tkey];if(!h||h.name!==name)h=HM[tkey]={name,t:now,st:'idle',rs:-1,lean:0,leanV:0,sq:0,sqV:0,kick:0,kickV:0};return h}
function hmSpring(v,vel,target,dt,w,z){const a=w*w*(target-v)-2*z*w*vel;vel+=a*dt;v+=vel*dt;return[v,vel]}
function hmStep(h,state,now,mdir,side,name){   // devolve {tx,rot,sx,sy} (tx em px do jogo, rot em graus de tela)
  const dt=Math.min(.05,Math.max(0,(now-h.t)/1000));h.t=now;const c=HM_CFG[name]||HM_CFG.Ignarok;
  if(state!==h.st){   // eventos de troca de estado
    if(state==='walk'&&h.st!=='walk')h.leanV-=c.lean*14*(c.an===undefined?1:c.an);            // antecipação: recua um tiquinho antes de inclinar para a frente
    if(h.st==='walk'&&state!=='walk')h.sqV-=.9*(c.sk===undefined?1:c.sk);                     // freada: assenta o peso
    if(state==='aim'&&h.st==='idle')h.sqV-=.7;                      // começa a mirar: agacha de leve
    h.st=state;
  }
  if(recoilShooter===side&&recoilStart!==h.rs&&now>=recoilStart&&now-recoilStart<200){   // disparo: tranco + inclina para trás + comprime
    h.rs=recoilStart;h.kickV-=c.fk*40;h.leanV-=c.fl*20;h.sqV-=c.fs*30;
  }
  const leanT=state==='walk'?c.lean:(state==='aim'?-.6:0),sqT=state==='aim'?-.018:0;
  [h.lean,h.leanV]=hmSpring(h.lean,h.leanV,leanT,dt,14,c.lz||.42);
  [h.sq,h.sqV]=hmSpring(h.sq,h.sqV,sqT,dt,22,.38);
  [h.kick,h.kickV]=hmSpring(h.kick,h.kickV,0,dt,16,.55);
  const sq=Math.max(-.08,Math.min(.06,h.sq));
  return{tx:h.kick*mdir,rot:h.lean*mdir,sx:1-sq*.55,sy:1+sq};
}
// MP08 — piloto/montaria modular em todos os modos; física V1 preservada.
// Nenhuma alteração em SPR, muzzle(), HITM, HP, dano, energia, turnos ou rede.
const FB_ZEPHY_GEO=Object.freeze({W:140,H:110,OX:70,OY:92,K:.081,AX:1232.9992,AY:524.6216,dx:44.946,dy:37.752});
const FB_ZEPHY_VIS={runtime:null,pending:null,failed:false,disabled:false};
function fbZephyAllowed(){return AUTH.v2||(!online&&!AUTH.on)} // geometria física modular: V2 e treino, como MP07C
function fbZephyActive(side){return !!(FB_ZEPHY_VIS.runtime&&(side==='player'||side==='enemy')&&fbZephyAllowed()&&!DEFS[side]&&document.body.classList.contains('playing')&&HERO_CV[side==='player'?'p':'e'].dataset.fbModular==='Zephy')}
function fbZephyWarm(){
 if(FB_ZEPHY_VIS.pending||FB_ZEPHY_VIS.runtime||FB_ZEPHY_VIS.failed)return;
 const api=window.FrontlineMontarias;
 if(!api||typeof api.loadZephyAtlases!=='function'){FB_ZEPHY_VIS.failed=true;return}
 FB_ZEPHY_VIS.pending=Promise.resolve().then(()=>api.loadZephyAtlases()).then(r=>{FB_ZEPHY_VIS.runtime=r}).catch(e=>{FB_ZEPHY_VIS.failed=true;logErr('Zephy modular',e)});
}
// A escala e a âncora são puramente visuais: bico alinhado a muzOff na pose de mira.
// ZT02: máscara modular exclusiva do treino; multiplayer mantém HITM V149.
function fbZephyPaint(hv,el,info){
 const {x,y,name,face,moving,tkey,side,slope,now,sx,sy,offsetLeft,offsetTop}=info;
 if(name!=='Zephy'||DEFS[side]||!document.body.classList.contains('playing')){
  if(hv.dataset.fbModular)delete hv.dataset.fbModular;
  return false;
 }
 if(!FB_ZEPHY_VIS.runtime){if(hv.dataset.fbModular)delete hv.dataset.fbModular;fbZephyWarm();return false}
 if(fbZephyAllowed()&&shot&&hv.dataset.fbModular!=='Zephy')return false;
 const r=FB_ZEPHY_VIS.runtime,A=HA[tkey];
 const fireAge=(now-recoilStart)/1000,firing=recoilShooter===side&&fireAge>=0&&fireAge<.83;
 const hr=hitReact,hurtAge=hr&&hr.side===side?(now-hr.start)/1000:-1;
 const hurt=hurtAge>=0&&hurtAge<.7;
 const aiAim=side==='enemy'&&turn==='enemy'&&!shot&&status.textContent==='IA mirando...';
 const aiming=turn===side&&((online?side===mySide:side==='player')?(aimPanel||charging):aiAim);
 const key=firing?'fire':hurt?'damage':moving?'fly':aiming?'aim':'idle';
 if(A.fbMode!==key){A.fbMode=key;A.fbModeAt=now}
 const charge=(online?side===mySide:side==='player')?power:(aiAim?(aiStrength-1.8)/.078:0);
 const clampP=v=>Math.max(0,Math.min(100,Number(v)||0));
 // Canvas dedicado da V149: agora com margem para asas/FX, pivot no chão real.
 const {W,H,OX,OY,K,AX,AY,dx,dy}=FB_ZEPHY_GEO;
 const dp=Math.min(window.devicePixelRatio||1,3),pw=Math.max(16,Math.round(W*sx*dp)),ph=Math.max(16,Math.round(H*sy*dp));
 const bx=offsetLeft+(x-CAM.x)*sx,by=offsetTop+(y-5*CHAR_SCALE-CAM.y)*sy;
 try{
  if(hv.width!==pw||hv.height!==ph){hv.width=pw;hv.height=ph}
  FB_RENDER_CACHE.delete(hv);
  const g=hv.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,pw,ph);
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.save();
  try{
   g.scale(pw/W,ph/H);
   r.draw('Zephy',g,{x:OX+dx-AX*K,y:OY-dy-AY*K,scale:K,
    mode:key==='fire'?'aim':key,time:now/1000,elapsed:key==='damage'?hurtAge:Math.max(0,(now-A.fbModeAt)/1000),
    fireElapsed:firing?fireAge+.12:null,gender:pilotOf(side)==='f'?'F':'M',
    power:clampP(charge),shotPower:clampP(recoilPower),showPilot:true,showFX:!(fbVfxHas('Zephy')&&(key==='aim'||key==='fire')),demoProjectile:false});
  }finally{g.restore()}
  hv.style.width=W*sx+'px';hv.style.height=H*sy+'px';
  hv.style.left=bx-OX*sx+'px';hv.style.top=by-OY*sy+'px';
  hv.style.transformOrigin=OX*sx+'px '+OY*sy+'px';
  // IA lança sem tilt na V149; na sua fase de mira/tiro alinhar arte ao mesmo referencial.
  hv._fbTilt=(side==='enemy'&&(aiming||firing))?0:slope;
  hv.style.transform='rotate('+hv._fbTilt.toFixed(2)+'deg) scaleX('+(face?-1:1)+')';
  if(hv._def){hv.style.filter='';hv._def=false}
  if(hv._defImg)hv._defImg.style.visibility='hidden';
  hv.dataset.fbModular='Zephy';hv.style.visibility='visible';el.style.visibility='hidden';el.style.filter='';
  return true;
 }catch(e){
  FB_ZEPHY_VIS.runtime=null;FB_ZEPHY_VIS.failed=true;delete hv.dataset.fbModular;
  logErr('Zephy modular render',e);return false;
 }
}
// V149-VN01 — geometria do atlas aprovado. Escala comum dos pilotos, base do corpo no chão.
const FB_VENEX_GEO=Object.freeze({W:140,H:116,OX:70,OY:91,K:.095,AX:799.5,AY:909,dx:2.6707478838728207,dy:55.88823580328564});
const FB_VENEX_VIS={runtime:null,pending:null,failed:false};
function fbVenexActive(side){
 return !!(FB_VENEX_VIS.runtime&&(side==='player'||side==='enemy')&&fbZephyAllowed()&&!DEFS[side]&&document.body.classList.contains('playing')&&HERO_CV[side==='player'?'p':'e'].dataset.fbModular==='Venex');
}
function fbVenexWarm(){
 if(FB_VENEX_VIS.pending||FB_VENEX_VIS.runtime||FB_VENEX_VIS.failed)return;
 const api=window.FrontlineMontarias;
 if(!api||typeof api.loadVenexAtlases!=='function'){FB_VENEX_VIS.failed=true;return}
 FB_VENEX_VIS.pending=Promise.resolve().then(()=>api.loadVenexAtlases()).then(r=>{FB_VENEX_VIS.runtime=r}).catch(e=>{FB_VENEX_VIS.failed=true;logErr('Venex modular',e)});
}
// CEN05R4: visual-only temporal stabilization, independent for each mount canvas.
let fbContactEpoch=0;
function fbPartialVisualSupport(x){
  const y=ground(x);
  return [-30,-22,22,30].some(d=>{
    const wx=x+d,gy=ground(wx);
    return gy>=FALL_Y||!solidAt(wx,gy+2)||gy-y>32;
  });
}
function fbStableContact(hv,name,x,base,face,pose,sx,sy,now,moving,locked,enabled){
  if(!enabled){delete hv._fbContactState;return {tilt:base,offset:0};}
  const old=hv._fbContactState;
  const fresh=!old||old.epoch!==fbContactEpoch||old.name!==name||Math.abs(x-old.x)>45||now-old.t>250||now<old.t;
  const dt=fresh?0:Math.max(0,now-old.t);
  // Walking uses a fixed sole profile for tilt, rather than alternating lifted feet.
  // CEN05R5: retain the last displayed support when entering aim/fire.
  if(locked&&!fresh&&Math.abs(x-old.x)<.01){
    old.t=now;return {tilt:old.tilt,offset:old.offset};
  }
  // CEN05R6: partial support must not alternate between slope candidates.
  const edge=fbPartialVisualSupport(x);
  if(edge&&!fresh){
    old.x=x;old.t=now;return {tilt:old.tilt,offset:old.offset};
  }
  const goal=FrontlineCenarios.contactTilt(name,x,base,face,ground,solidAt,(moving||edge)?null:pose,sx,sy);
  const tilt=fresh?goal:old.tilt+(goal-old.tilt)*(1-Math.exp(-dt/100));
  const raw=FrontlineCenarios.contactOffset(cx,name,x,tilt,face,ground,solidAt,edge?null:pose,sx,sy);
  const offset=fresh?raw:Math.min(raw+2,Math.max(raw-4,old.offset+(raw-old.offset)*(1-Math.exp(-dt/85))));
  hv._fbContactState={epoch:fbContactEpoch,name,x,t:now,tilt,offset};
  return {tilt,offset};
}
function fbVenexPaint(hv,el,info){
 const {x,y,name,face,moving,tkey,side,slope,now,sx,sy,offsetLeft,offsetTop}=info;
 if(name!=='Venex'||DEFS[side]||!document.body.classList.contains('playing')){
  if(hv.dataset.fbModular==='Venex')delete hv.dataset.fbModular;
  return false;
 }
 if(!FB_VENEX_VIS.runtime){if(hv.dataset.fbModular==='Venex')delete hv.dataset.fbModular;fbVenexWarm();return false}
 // Não alternar a origem física do disparo durante um projétil já em voo.
 if(fbZephyAllowed()&&shot&&hv.dataset.fbModular!=='Venex')return false;
 const r=FB_VENEX_VIS.runtime,A=HA[tkey];
 const fireAge=(now-recoilStart)/1000,firing=recoilShooter===side&&fireAge>=0&&fireAge<1;
 const hr=hitReact,hurtAge=hr&&hr.side===side?(now-hr.start)/1000:-1;
 const hurt=hurtAge>=0&&hurtAge<.7;
 const aiAim=side==='enemy'&&turn==='enemy'&&!shot&&status.textContent==='IA mirando...';
 const aiming=turn===side&&((online?side===mySide:side==='player')?(aimPanel||charging):aiAim);
 const key=firing?'fire':hurt?'damage':moving?'walk':aiming?'aim':'idle';
 if(A.fbVenexMode!==key){A.fbVenexMode=key;A.fbVenexModeAt=now}
 const charge=(online?side===mySide:side==='player')?power:(aiAim?(aiStrength-1.8)/.078:0);
 const clampP=v=>Math.max(0,Math.min(100,Number(v)||0));
 // Canvas com margem para carga verde e recuo; pivô no chão real.
 const {W,H,OX,OY,K,AX,AY}=FB_VENEX_GEO;
 const dp=Math.min(window.devicePixelRatio||1,3),pw=Math.max(16,Math.round(W*sx*dp)),ph=Math.max(16,Math.round(H*sy*dp));
 const bx=offsetLeft+(x-CAM.x)*sx,by=offsetTop+(y-5*CHAR_SCALE-CAM.y)*sy;
 try{
  if(hv.width!==pw||hv.height!==ph){hv.width=pw;hv.height=ph}
  FB_RENDER_CACHE.delete(hv);
  const contactEnabled=!!fbCen05Stage()&&!fallStart[side],contacts=contactEnabled?[]:null;
  const g=hv.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,pw,ph);
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.save();
  try{
   g.scale(pw/W,ph/H);
   r.draw('Venex',g,{contacts,x:OX-AX*K,y:OY-AY*K,scale:K,
    mode:key==='fire'?'aim':key,time:now/1000,elapsed:key==='damage'?hurtAge:Math.max(0,(now-A.fbVenexModeAt)/1000),
    fireElapsed:firing?fireAge:null,gender:pilotOf(side)==='f'?'F':'M',
    power:clampP(charge),shotPower:clampP(recoilPower),showPilot:true,showFX:!(fbVfxHas('Venex')&&(key==='aim'||key==='fire')),demoProjectile:false});
  }finally{g.restore()}
  hv.style.width=W*sx+'px';hv.style.height=H*sy+'px';
  const pose=contacts?.map(p=>[p[0]*W/pw-OX,p[1]*H/ph-OY]);
  const baseTilt=(side==='enemy'&&(aiming||firing))?0:slope;
  const {tilt:targetTilt,offset:contact}=fbStableContact(hv,'Venex',x,baseTilt,face,pose,sx,sy,now,moving,aiming||firing,contactEnabled);
  hv.style.left=bx-OX*sx+'px';hv.style.top=by-OY*sy+contact*sy+'px';
  hv.style.transformOrigin=OX*sx+'px '+OY*sy+'px';
  // IA lança sem tilt na V149; na sua fase de mira/tiro alinhar arte ao mesmo referencial.
  hv._fbTilt=targetTilt;
  hv.style.transform='rotate('+hv._fbTilt.toFixed(2)+'deg) scaleX('+(face?-1:1)+')';
  if(hv._def){hv.style.filter='';hv._def=false}
  if(hv._defImg)hv._defImg.style.visibility='hidden';
  hv.dataset.fbModular='Venex';hv.style.visibility='visible';el.style.visibility='hidden';el.style.filter='';
  return true;
 }catch(e){
  FB_VENEX_VIS.runtime=null;FB_VENEX_VIS.failed=true;delete hv.dataset.fbModular;
  logErr('Venex modular render',e);return false;
 }
}
// V149-IG01 — geometria do atlas aprovado. Escala comum dos pilotos, base do corpo no chão.
const FB_IGNAROK_GEO=Object.freeze({W:140,H:116,OX:70,OY:91,K:.10175,AX:722,AY:854,dx:36.97676898479464,dy:32.02235173881053,pilotCompensation:0.9090909090909091});
const FB_IGNAROK_VIS={runtime:null,pending:null,failed:false};
function fbIgnarokActive(side){
 return !!(FB_IGNAROK_VIS.runtime&&(side==='player'||side==='enemy')&&fbZephyAllowed()&&!DEFS[side]&&document.body.classList.contains('playing')&&HERO_CV[side==='player'?'p':'e'].dataset.fbModular==='Ignarok');
}
function fbIgnarokWarm(){
 if(FB_IGNAROK_VIS.pending||FB_IGNAROK_VIS.runtime||FB_IGNAROK_VIS.failed)return;
 const api=window.FrontlineMontarias;
 if(!api||typeof api.loadIgnarokAtlases!=='function'){FB_IGNAROK_VIS.failed=true;return}
 FB_IGNAROK_VIS.pending=Promise.resolve().then(()=>api.loadIgnarokAtlases()).then(r=>{FB_IGNAROK_VIS.runtime=r}).catch(e=>{FB_IGNAROK_VIS.failed=true;logErr('Ignarok modular',e)});
}
function fbIgnarokPaint(hv,el,info){
 const {x,y,name,face,moving,tkey,side,slope,now,sx,sy,offsetLeft,offsetTop}=info;
 if(name!=='Ignarok'||DEFS[side]||!document.body.classList.contains('playing')){
  if(hv.dataset.fbModular==='Ignarok')delete hv.dataset.fbModular;
  return false;
 }
 if(!FB_IGNAROK_VIS.runtime){if(hv.dataset.fbModular==='Ignarok')delete hv.dataset.fbModular;fbIgnarokWarm();return false}
 // Não alternar a origem física do disparo durante um projétil já em voo.
 if(fbZephyAllowed()&&shot&&hv.dataset.fbModular!=='Ignarok')return false;
 const r=FB_IGNAROK_VIS.runtime,A=HA[tkey];
 const fireAge=(now-recoilStart)/1000,firing=recoilShooter===side&&fireAge>=0&&fireAge<.83;
 const hr=hitReact,hurtAge=hr&&hr.side===side?(now-hr.start)/1000:-1;
 const hurt=hurtAge>=0&&hurtAge<.7;
 const aiAim=side==='enemy'&&turn==='enemy'&&!shot&&status.textContent==='IA mirando...';
 const aiming=turn===side&&((online?side===mySide:side==='player')?(aimPanel||charging):aiAim);
 const key=firing?'fire':hurt?'damage':moving?'walk':aiming?'aim':'idle';
 if(A.fbIgnarokMode!==key){A.fbIgnarokMode=key;A.fbIgnarokModeAt=now}
 const charge=(online?side===mySide:side==='player')?power:(aiAim?(aiStrength-1.8)/.078:0);
 const clampP=v=>Math.max(0,Math.min(100,Number(v)||0));
 // Canvas com margem para carga de fogo e recuo; pivô no chão real.
 const {W,H,OX,OY,K,AX,AY,pilotCompensation}=FB_IGNAROK_GEO;
 const dp=Math.min(window.devicePixelRatio||1,3),pw=Math.max(16,Math.round(W*sx*dp)),ph=Math.max(16,Math.round(H*sy*dp));
 const bx=offsetLeft+(x-CAM.x)*sx,by=offsetTop+(y-5*CHAR_SCALE-CAM.y)*sy;
 try{
  if(hv.width!==pw||hv.height!==ph){hv.width=pw;hv.height=ph}
  FB_RENDER_CACHE.delete(hv);
  const contactEnabled=!!fbCen05Stage()&&!fallStart[side],contacts=contactEnabled?[]:null;
  const g=hv.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,pw,ph);
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.save();
  try{
   g.scale(pw/W,ph/H);
   r.draw('Ignarok',g,{contacts,x:OX-AX*K,y:OY-AY*K,scale:K,pilotCompensation,
    mode:key==='fire'?'aim':key,time:now/1000,elapsed:key==='damage'?hurtAge:Math.max(0,(now-A.fbIgnarokModeAt)/1000),
    fireElapsed:firing?fireAge+.12:null,gender:pilotOf(side)==='f'?'F':'M',
    power:clampP(charge),shotPower:clampP(recoilPower),showPilot:true,showFX:!(fbVfxHas('Ignarok')&&(key==='aim'||key==='fire')),demoProjectile:false});
  }finally{g.restore()}
  hv.style.width=W*sx+'px';hv.style.height=H*sy+'px';
  const pose=contacts?.map(p=>[p[0]*W/pw-OX,p[1]*H/ph-OY]);
  const baseTilt=(side==='enemy'&&(aiming||firing))?0:slope;
  const {tilt:targetTilt,offset:contact}=fbStableContact(hv,'Ignarok',x,baseTilt,face,pose,sx,sy,now,moving,aiming||firing,contactEnabled);
  hv.style.left=bx-OX*sx+'px';hv.style.top=by-OY*sy+contact*sy+'px';
  hv.style.transformOrigin=OX*sx+'px '+OY*sy+'px';
  // IA lança sem tilt na V149; na sua fase de mira/tiro alinhar arte ao mesmo referencial.
  hv._fbTilt=targetTilt;
  hv.style.transform='rotate('+hv._fbTilt.toFixed(2)+'deg) scaleX('+(face?-1:1)+')';
  if(hv._def){hv.style.filter='';hv._def=false}
  if(hv._defImg)hv._defImg.style.visibility='hidden';
  hv.dataset.fbModular='Ignarok';hv.style.visibility='visible';el.style.visibility='hidden';el.style.filter='';
  return true;
 }catch(e){
  FB_IGNAROK_VIS.runtime=null;FB_IGNAROK_VIS.failed=true;delete hv.dataset.fbModular;
  logErr('Ignarok modular render',e);return false;
 }
}
// V149-LT01 — geometria do atlas aprovado. Escala comum dos pilotos, base do corpo no chão.
const FB_LITHORN_GEO=Object.freeze({W:140,H:116,OX:70,OY:91,K:.101,AX:800,AY:914,dx:30.534089801283727,dy:44.99487025083505});
const FB_LITHORN_VIS={runtime:null,pending:null,failed:false};
function fbLithornActive(side){
 return !!(FB_LITHORN_VIS.runtime&&(side==='player'||side==='enemy')&&fbZephyAllowed()&&!DEFS[side]&&document.body.classList.contains('playing')&&HERO_CV[side==='player'?'p':'e'].dataset.fbModular==='Lithorn');
}
function fbLithornWarm(){
 if(FB_LITHORN_VIS.pending||FB_LITHORN_VIS.runtime||FB_LITHORN_VIS.failed)return;
 const api=window.FrontlineMontarias;
 if(!api||typeof api.loadLithornAtlases!=='function'){FB_LITHORN_VIS.failed=true;return}
 FB_LITHORN_VIS.pending=Promise.resolve().then(()=>api.loadLithornAtlases()).then(r=>{FB_LITHORN_VIS.runtime=r}).catch(e=>{FB_LITHORN_VIS.failed=true;logErr('Lithorn modular',e)});
}
function fbLithornPaint(hv,el,info){
 const {x,y,name,face,moving,tkey,side,slope,now,sx,sy,offsetLeft,offsetTop}=info;
 if(name!=='Lithorn'||DEFS[side]||!document.body.classList.contains('playing')){
  if(hv.dataset.fbModular==='Lithorn')delete hv.dataset.fbModular;
  return false;
 }
 if(!FB_LITHORN_VIS.runtime){if(hv.dataset.fbModular==='Lithorn')delete hv.dataset.fbModular;fbLithornWarm();return false}
 // Não alternar a origem física do disparo durante um projétil já em voo.
 if(fbZephyAllowed()&&shot&&hv.dataset.fbModular!=='Lithorn')return false;
 const r=FB_LITHORN_VIS.runtime,A=HA[tkey];
 const fireAge=(now-recoilStart)/1000,firing=recoilShooter===side&&fireAge>=0&&fireAge<.69;
 const hr=hitReact,hurtAge=hr&&hr.side===side?(now-hr.start)/1000:-1;
 const hurt=hurtAge>=0&&hurtAge<.7;
 const aiAim=side==='enemy'&&turn==='enemy'&&!shot&&status.textContent==='IA mirando...';
 const aiming=turn===side&&((online?side===mySide:side==='player')?(aimPanel||charging):aiAim);
 const key=firing?'fire':hurt?'damage':moving?'walk':aiming?'aim':'idle';
 if(A.fbLithornMode!==key){A.fbLithornMode=key;A.fbLithornModeAt=now}
 const charge=(online?side===mySide:side==='player')?power:(aiAim?(aiStrength-1.8)/.078:0);
 const clampP=v=>Math.max(0,Math.min(100,Number(v)||0));
 // Canvas com margem para preparação da pedra e arremesso; pivô no chão real.
 const {W,H,OX,OY,K,AX,AY}=FB_LITHORN_GEO;
 const dp=Math.min(window.devicePixelRatio||1,3),pw=Math.max(16,Math.round(W*sx*dp)),ph=Math.max(16,Math.round(H*sy*dp));
 const bx=offsetLeft+(x-CAM.x)*sx,by=offsetTop+(y-5*CHAR_SCALE-CAM.y)*sy;
 try{
  if(hv.width!==pw||hv.height!==ph){hv.width=pw;hv.height=ph}
  FB_RENDER_CACHE.delete(hv);
  const contactEnabled=!!fbCen05Stage()&&!fallStart[side],contacts=contactEnabled?[]:null;
  const g=hv.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,pw,ph);
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.save();
  try{
   g.scale(pw/W,ph/H);
   r.draw('Lithorn',g,{contacts,x:OX-AX*K,y:OY-AY*K,scale:K,
    mode:key==='fire'?'aim':key,time:now/1000,elapsed:key==='damage'?hurtAge:Math.max(0,(now-A.fbLithornModeAt)/1000),
    fireElapsed:firing?fireAge+.26:null,gender:pilotOf(side)==='f'?'F':'M',
    power:clampP(charge),shotPower:clampP(recoilPower),showPilot:true,showFX:!(fbVfxHas('Lithorn')&&(key==='aim'||key==='fire')),demoProjectile:false});
  }finally{g.restore()}
  hv.style.width=W*sx+'px';hv.style.height=H*sy+'px';
  const pose=contacts?.map(p=>[p[0]*W/pw-OX,p[1]*H/ph-OY]);
  const baseTilt=(side==='enemy'&&(aiming||firing))?0:slope;
  const {tilt:targetTilt,offset:contact}=fbStableContact(hv,'Lithorn',x,baseTilt,face,pose,sx,sy,now,moving,aiming||firing,contactEnabled);
  hv.style.left=bx-OX*sx+'px';hv.style.top=by-OY*sy+contact*sy+'px';
  hv.style.transformOrigin=OX*sx+'px '+OY*sy+'px';
  // IA lança sem tilt na V149; na sua fase de mira/tiro alinhar arte ao mesmo referencial.
  hv._fbTilt=targetTilt;
  hv.style.transform='rotate('+hv._fbTilt.toFixed(2)+'deg) scaleX('+(face?-1:1)+')';
  if(hv._def){hv.style.filter='';hv._def=false}
  if(hv._defImg)hv._defImg.style.visibility='hidden';
  hv.dataset.fbModular='Lithorn';hv.style.visibility='visible';el.style.visibility='hidden';el.style.filter='';
  return true;
 }catch(e){
  FB_LITHORN_VIS.runtime=null;FB_LITHORN_VIS.failed=true;delete hv.dataset.fbModular;
  logErr('Lithorn modular render',e);return false;
 }
}
// V149-CY01 — geometria do atlas aprovado. Escala comum dos pilotos, base do corpo no chão.
const FB_CRYON_GEO=Object.freeze({W:140,H:116,OX:70,OY:91,K:.102,AX:812,AY:857,dx:41.62161757128642,dy:45.799362097299586});
const FB_CRYON_VIS={runtime:null,pending:null,failed:false,sides:{player:false,enemy:false},compare:false,portraits:{},menuRequested:false};
// Prototipo visual optativo: nunca registrar Cryon no catálogo/servidor.
function fbCryonTest(){return fbZephyAllowed()&&(FB_CRYON_VIS.compare||FB_CRYON_VIS.sides.player||FB_CRYON_VIS.sides.enemy)}
function fbCryonSide(side){return !!(fbCryonTest()&&FB_CRYON_VIS.sides[side]&&(side==='player'?hero:enemyHero)==='Lithorn')}
function fbCryonConfigure(){
 FB_CRYON_VIS.sides={player:false,enemy:false};FB_CRYON_VIS.compare=false;
 const fromMenu=FB_CRYON_VIS.menuRequested;FB_CRYON_VIS.menuRequested=false;
 if(!fbZephyAllowed())return;
 if(fromMenu){FB_CRYON_VIS.sides.player=true;hero='Lithorn'}
 if(Math.random()<.2){FB_CRYON_VIS.sides.enemy=true;enemyHero='Lithorn'}
}
// SH01: sobreposição apenas na comparação local, usando a própria máscara do motor.
const FB_SH01_DEBUG=new URLSearchParams(location.search).get('fb_hitboxes')==='1';
const FB_SH01_MASK_IMAGES=new WeakMap();
function fbDrawHitboxes(g){
 if(!FB_SH01_DEBUG||!g||!fbZephyAllowed()||!FB_CRYON_VIS.compare||!document.body.classList.contains('playing'))return;
 for(const [side,h,x,dir] of [['player',hero,px,facing],['enemy',enemyHero,ex,enemyFacing]]){
  if(DEFS[side])continue;
  const m=fbHitMask(h,side);if(!m)continue;
  let img=FB_SH01_MASK_IMAGES.get(m);
  if(!img){img=document.createElement('canvas');img.width=m.W;img.height=m.H;const c=img.getContext('2d'),im=c.createImageData(m.W,m.H);
   for(let i=0;i<m.d.length;i++)if(m.d[i]){const k=i*4;im.data[k]=36;im.data[k+1]=240;im.data[k+2]=122;im.data[k+3]=125}
   c.putImageData(im,0,0);FB_SH01_MASK_IMAGES.set(m,img);
  }
  const flip=dir*sprOf(h).art<0;g.save();try{g.translate(x,ground(x));g.scale(flip?-1:1,1);g.imageSmoothingEnabled=false;g.drawImage(img,m.ox*CHAR_SCALE,m.oy*CHAR_SCALE,m.W*m.cw*CHAR_SCALE,m.H*m.ch*CHAR_SCALE)}finally{g.restore()}
 }
}
function fbCryonPortrait(side){
 if(!fbCryonSide(side))return null;
 return fbCryonPreview(pilotOf(side))||stageOf('Cryon',side);
}
function fbCryonPreview(p){
 if(!FB_CRYON_VIS.runtime)return null;
 if(FB_CRYON_VIS.portraits[p])return FB_CRYON_VIS.portraits[p];
 try{const c=document.createElement('canvas');c.width=320;c.height=260;const g=c.getContext('2d'),k=FB_CRYON_GEO.K*3.5;
  FB_CRYON_VIS.runtime.draw('Cryon',g,{mode:'idle',time:0,gender:p==='f'?'F':'M',x:160-FB_CRYON_GEO.AX*k,y:245-FB_CRYON_GEO.AY*k,scale:k,power:0,showFX:false,demoProjectile:false});
  return FB_CRYON_VIS.portraits[p]=c.toDataURL('image/png');
 }catch(e){logErr('Cryon card',e);return null}
}
function fbCryonActive(side){
 return !!(FB_CRYON_VIS.runtime&&fbCryonSide(side)&&!DEFS[side]&&document.body.classList.contains('playing')&&HERO_CV[side==='player'?'p':'e'].dataset.fbModular==='Cryon');
}
function fbCryonWarm(preview=false){
 if((preview?((AUTH.on&&!AUTH.v2)||FB_ZEPHY_VIS.disabled):!fbZephyAllowed())||FB_CRYON_VIS.pending||FB_CRYON_VIS.runtime||FB_CRYON_VIS.failed)return;
 const api=window.FrontlineMontarias;
 if(!api||typeof api.loadCryonAtlases!=='function'){FB_CRYON_VIS.failed=true;return}
 FB_CRYON_VIS.pending=Promise.resolve().then(()=>api.loadCryonAtlases()).then(r=>{FB_CRYON_VIS.runtime=r}).catch(e=>{FB_CRYON_VIS.failed=true;logErr('Cryon modular',e)});
}
function fbCryonPaint(hv,el,info){
 const {x,y,name,face,moving,tkey,side,slope,now,sx,sy,offsetLeft,offsetTop}=info;
 if(!fbCryonSide(side)||name!=='Lithorn'||DEFS[side]||!document.body.classList.contains('playing')){
  if(hv.dataset.fbModular==='Cryon')delete hv.dataset.fbModular;
  return false;
 }
 if(!FB_CRYON_VIS.runtime){if(hv.dataset.fbModular==='Cryon')delete hv.dataset.fbModular;fbCryonWarm();return false}
 // Não alternar a origem física do disparo durante um projétil já em voo.
 if(fbZephyAllowed()&&shot&&hv.dataset.fbModular!=='Cryon')return false;
 const r=FB_CRYON_VIS.runtime,A=HA[tkey];
 const fireAge=(now-recoilStart)/1000,firing=recoilShooter===side&&fireAge>=0&&fireAge<.69;
 const hr=hitReact,hurtAge=hr&&hr.side===side?(now-hr.start)/1000:-1;
 const hurt=hurtAge>=0&&hurtAge<.7;
 const aiAim=side==='enemy'&&turn==='enemy'&&!shot&&status.textContent==='IA mirando...';
 const aiming=turn===side&&((online?side===mySide:side==='player')?(aimPanel||charging):aiAim);
 const key=firing?'fire':hurt?'damage':moving?'walk':aiming?'aim':'idle';
 if(A.fbCryonMode!==key){A.fbCryonMode=key;A.fbCryonModeAt=now}
 const charge=(online?side===mySide:side==='player')?power:(aiAim?(aiStrength-1.8)/.078:0);
 const clampP=v=>Math.max(0,Math.min(100,Number(v)||0));
 // Canvas com margem para carga glacial e recuo; pivô no chão real.
 const {W,H,OX,OY,K,AX,AY}=FB_CRYON_GEO;
 const dp=Math.min(window.devicePixelRatio||1,3),pw=Math.max(16,Math.round(W*sx*dp)),ph=Math.max(16,Math.round(H*sy*dp));
 const bx=offsetLeft+(x-CAM.x)*sx,by=offsetTop+(y-5*CHAR_SCALE-CAM.y)*sy;
 try{
  if(hv.width!==pw||hv.height!==ph){hv.width=pw;hv.height=ph}
  FB_RENDER_CACHE.delete(hv);
  const contactEnabled=!!fbCen05Stage()&&!fallStart[side],contacts=contactEnabled?[]:null;
  const g=hv.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,pw,ph);
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.save();
  try{
   g.scale(pw/W,ph/H);
   r.draw('Cryon',g,{contacts,x:OX-AX*K,y:OY-AY*K,scale:K,
    mode:key==='fire'?'aim':key,time:now/1000,elapsed:key==='damage'?hurtAge:Math.max(0,(now-A.fbCryonModeAt)/1000),
    fireElapsed:firing?fireAge+.26:null,gender:pilotOf(side)==='f'?'F':'M',
    power:clampP(charge),shotPower:clampP(recoilPower),showPilot:true,showFX:!(fbVfxHas('Cryon')&&(key==='aim'||key==='fire')),demoProjectile:false});
  }finally{g.restore()}
  hv.style.width=W*sx+'px';hv.style.height=H*sy+'px';
  const pose=contacts?.map(p=>[p[0]*W/pw-OX,p[1]*H/ph-OY]);
  const baseTilt=(side==='enemy'&&(aiming||firing))?0:slope;
  const {tilt:targetTilt,offset:contact}=fbStableContact(hv,'Cryon',x,baseTilt,face,pose,sx,sy,now,moving,aiming||firing,contactEnabled);
  hv.style.left=bx-OX*sx+'px';hv.style.top=by-OY*sy+contact*sy+'px';
  hv.style.transformOrigin=OX*sx+'px '+OY*sy+'px';
  // IA lança sem tilt na V149; na sua fase de mira/tiro alinhar arte ao mesmo referencial.
  hv._fbTilt=targetTilt;
  hv.style.transform='rotate('+hv._fbTilt.toFixed(2)+'deg) scaleX('+(face?-1:1)+')';
  if(hv._def){hv.style.filter='';hv._def=false}
  if(hv._defImg)hv._defImg.style.visibility='hidden';
  hv.dataset.fbModular='Cryon';hv.style.visibility='visible';el.style.visibility='hidden';el.style.filter='';
  return true;
 }catch(e){
  FB_CRYON_VIS.runtime=null;FB_CRYON_VIS.failed=true;delete hv.dataset.fbModular;
  logErr('Cryon modular render',e);return false;
 }
}
// MP08: carregar todos os atlases antes das transições de tela; card atual cobre qualquer falha.
fbZephyWarm();fbVenexWarm();fbIgnarokWarm();fbLithornWarm();fbCryonWarm(true);
function syncDomCharacters(){
 const offsetLeft=cv.offsetLeft,offsetTop=cv.offsetTop,rect=cv.getBoundingClientRect(),sx=rect.width/900*CAM.z,sy=rect.height/470*CAM.z,S=CHAR_SCALE,now=performance.now();
 const setSrc=(el,file)=>{if(!el.src.endsWith(file))el.src=file};
 const set=(el,x,y,name,face,moving=false,mdir=0,tkey='p')=>{
    const sp=sprOf(name,tkey==='p'?'player':'enemy'),slope=slopeFor(tkey,x,sp.w*S);
    if(!moving)gaitFrame(tkey,x,false,name);
    const hv=HERO_CV[tkey],cn='domSprite'+(moving?' walking':'');
    const grounded=!!fbCen05Stage()&&name!=='Zephy';if(grounded){if(hv.dataset.fbContact!=='1')hv.dataset.fbContact='1'}else if(hv.dataset.fbContact)delete hv.dataset.fbContact;
    if(el.className!==cn)el.className=cn;if(hv.className!==cn)hv.className=cn;
    const w=sp.w*S*sx*BATTLE_VIS,h=sp.h*S*sy*BATTLE_VIS,yb=y+sp.pb*S;
    const side=(tkey==='p'?'player':'enemy'),A=HA[tkey];
    if(fbCryonPaint(hv,el,{x,y,name,face,moving,tkey,side,slope,now,sx,sy,offsetLeft,offsetTop})){if(moving)gaitFrame(tkey,x,true,name);return;}
    if(fbLithornPaint(hv,el,{x,y,name,face,moving,tkey,side,slope,now,sx,sy,offsetLeft,offsetTop})){if(moving)gaitFrame(tkey,x,true,name);return;}
    if(fbIgnarokPaint(hv,el,{x,y,name,face,moving,tkey,side,slope,now,sx,sy,offsetLeft,offsetTop})){if(moving)gaitFrame(tkey,x,true,name);return;}
    if(fbVenexPaint(hv,el,{x,y,name,face,moving,tkey,side,slope,now,sx,sy,offsetLeft,offsetTop})){if(moving)gaitFrame(tkey,x,true,name);return;}
    if(fbZephyPaint(hv,el,{x,y,name,face,moving,tkey,side,slope,now,sx,sy,offsetLeft,offsetTop}))return;
    const dD=DEFS[side],dO=dD?defPose(dD,now,S*sx):null;
    if(dD&&dO.art&&defDrawArt(tkey,dD,now,offsetLeft+(x-CAM.x)*sx,offsetTop+(yb-CAM.y)*sy,w/BATTLE_VIS)){hv.style.visibility='hidden';el.style.visibility='hidden';return}
    if(hv._defImg&&!dD)hv._defImg.style.visibility='hidden';
    delete hv.dataset.fbModular;
    // caminho de segurança: a folha ainda não carregou (ou falta o arquivo) -> card da montaria com o piloto
    hv.style.visibility='hidden';
    el.style.width=w+'px';el.style.height=h+'px';el.style.left=(offsetLeft+(x-CAM.x)*sx-w/2)+'px';el.style.top=(offsetTop+(yb-CAM.y)*sy-h)+'px';
    el.style.visibility='visible';setSrc(el,stageOf(name,side));el.style.objectFit='contain';el.style.objectPosition='50% 100%';
    el.style.filter=dO?dO.f:'';el.style.transform=(dO?'translate('+dO.tx.toFixed(2)+'px,'+dO.ty.toFixed(2)+'px) ':'')+'rotate('+(slope+(dO?dO.rot:0)).toFixed(2)+'deg) scaleX('+(face?-1:1)+')'+(dO?' scale('+dO.sx.toFixed(3)+','+dO.sy.toFixed(3)+')':'');
  };
 // AI walking: move ex smoothly (it used to jump at the end) and face the walking direction
 const aiMoving=!online&&now<aiMovingUntil;
 if(aiMoving){const mp=Math.max(0,Math.min(1,(now-aiMoveStart)/Math.max(1,aiMovingUntil-aiMoveStart)));const me=mp;ex=aiMoveFrom+(aiMoveTo-aiMoveFrom)*me;enemyFacing=aiMoveTo<aiMoveFrom?-1:1}
 const enemyMoving=aiMoving||now<enemyMoveFxUntil;
 let vP=visX('player',px),vE=(!online&&aiMoving)?ex:visX('enemy',ex);
   visPos.player=vP;visPos.enemy=vE;
 set(domPlayer,vP,ground(vP)+5*S,hero,facing*sprOf(hero).art<0,now<moveFxUntil,facing,'p');
 set(domEnemy,vE,ground(vE)+5*S,enemyHero,enemyFacing*sprOf(enemyHero).art<0,enemyMoving,enemyFacing,'e');
 applyReact(domPlayer,'player');applyReact(domEnemy,'enemy');applyFall(domPlayer,'player',sy);applyFall(domEnemy,'enemy',sy);
 applyReact(HERO_CV.p,'player');applyReact(HERO_CV.e,'enemy');applyFall(HERO_CV.p,'player',sy);applyFall(HERO_CV.e,'enemy',sy);   // V60: as montarias são desenhadas nestes canvases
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
// ===== V19: a caminhada acompanha o deslocamento (sem "deslizar"): o quadro da folha vem da distância andada =====
const KAELEN_STRIDE_PX=14;   // quanto o Ignarok avança (px do jogo) a cada ciclo completo de 8 quadros (= 2 passos). MAIOR = pernas mais lentas; MENOR = mais rápidas
const gait={p:{on:false,dist:0,lastX:0,carry:0,lastFr:-1},e:{on:false,dist:0,lastX:0,carry:0,lastFr:-1}};
const DOLMEN_STRIDE_PX=13.32;   // V71: casada com a nova folha (rig)   // V26: quanto o Lithorn avança (px do jogo) a cada ciclo de 8 quadros (4 patas, 2 pisadas pesadas por ciclo). MAIOR = pisadas mais espaçadas
const GAIT_CFG={Venex:{stride:12,steps:[0,4]},Ignarok:{stride:KAELEN_STRIDE_PX,steps:[2,6]},Lithorn:{stride:DOLMEN_STRIDE_PX,steps:[0,4]},Zephy:{stride:16,steps:[]}};   // V99: Zephy voa: sem som de passo nem poeira   // steps = quadros em que o(s) pé(s) encosta(m) no chão
function gaitFrame(key,x,walking,heroName){
  const g=gait[key],cfg0=GAIT_CFG[heroName||'Ignarok']||GAIT_CFG.Ignarok,cfg=Object.assign({},cfg0,{stride:cfg0.stride*(heroStepPx(heroName||'Ignarok')/heroStepOld(heroName||'Ignarok'))});   // V127: o passo cresceu; o ciclo de pernas acompanha
  if(!walking){if(g.on){g.on=false;g.carry=Math.round((((g.carry+g.dist/(g.stride||KAELEN_STRIDE_PX))%1+1)%1)*16)/16}return 0}   // ao parar, guarda a fase: o próximo passo começa na outra perna
  if(!g.on){g.on=true;g.dist=0;g.lastX=x;g.lastFr=-1;g.stride=cfg.stride}   // (g.stride guarda o valor já ajustado)
  g.dist+=Math.abs(x-g.lastX);g.lastX=x;
  const fr=Math.min(7,Math.floor(((g.carry+g.dist/g.stride)%1)*8));
  if(fr!==g.lastFr&&cfg.steps.indexOf(fr)>=0&&g.lastFr>=0)sfxStep(key,x,heroName,fr);   // o pé encosta no chão -> som de passo (e poeira, no Lithorn)
  g.lastFr=fr;return fr;
}
// ===== V21: a mira (linha, ângulo de saída e disparo) acompanha a INCLINAÇÃO do personagem =====
// COM03: deterministic combat slope; slopeFor remains visual only.
function combatTilt(side,x=side==='enemy'?ex:px){
  const h=fbBalanceHero(side),f=pilotOf(side)==='f',w=.6*(h==='Ignarok'?(f?154:145):h==='Venex'?(f?219:210):h==='Zephy'?192:(f?169:172)),hw=w*.28;
  return Math.max(-38,Math.min(38,Math.atan2(ground(x+hw)-ground(x-hw),2*hw)*180/Math.PI));
}
function tiltOf(side){return combatTilt(side)}
function muzzle(side,fireDir,x,noTilt){   // boca do canhão / ferrão, girada junto com o sprite
  const o=muzOff(side==='enemy'?enemyHero:hero,side),t=(noTilt?0:combatTilt(side,x))*Math.PI/180,dx=fireDir*o.dx,dy=-o.dy,c=Math.cos(t),sn=Math.sin(t);
  return{x:x+dx*c-dy*sn,y:ground(x)+dx*sn+dy*c};
}
function resetPose(){fbContactEpoch++;for(const k of ['p','e']){slopeS[k].t=0;slopeS[k].a=0;gait[k].on=false;gait[k].carry=0;gait[k].dist=0}}
// ===== V23: poeira dos passos das montarias (kFx) =====
let kFx=[];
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
// ===== V26: Lithorn: poeira (e tremor leve) a cada pisada =====
function dolmenStepFx(key,x,fr){   // fr 4 = patas do par A encostam (NB, FF) | fr 0 = par B (NF, FB)
  const S=CHAR_SCALE,R=Math.random,sp=sprOf('Lithorn',key==='p'?'player':'enemy'),now=performance.now(),face=(key==='p'?facing:enemyFacing)<0,sg=face?-1:1,gy=ground(x),idx=(fr===4)?[0,3]:[1,2];
  /* V101: a poeira dos passos ja esta desenhada na folha do Lithorn; as particulas por cima foram removidas (so o tremor leve continua) */
  if(now>=shakeUntil){shakeDur=120;shakeAmp=1.3;shakeUntil=now+120}
}
let skyImg=new Image();skyImg.src='imagens/cenario_ceu_lyra_largo.jpg';   // V146: fundos 1,5x mais largos (cenario_*_largo.jpg)
// ===== V27/V29: CÂMERA QUE ACOMPANHA O PROJÉTIL (SÓ NA VERTICAL) =====
// Só entra em ação quando o projétil sobe acima do topo da tela: a câmera sobe junto, mantendo-o visível. Nas laterais NÃO acompanha.
// Com o projétil em altura normal a câmera fica parada (idêntica à V26). Ao terminar o tiro, volta suavemente ao enquadramento normal.
const CAM_TOP_MARGIN=70,CAM_HARD_MARGIN=24,CAM_FOLLOW=.28,CAM_RETURN=.12;   // margem desejada | margem mínima (o projétil nunca passa dela) | suavidade ao seguir | ao voltar
let CAM={x:0,fx:0,y:0,z:1,w:900,h:470,on:false,last:0,lastTx:450,holdUntil:0};   // V146: x = camera horizontal (inteira, para tudo alinhar); fx = valor suave
// CEN05B3.1: margem exclusivamente visual; nunca altera coordenadas fisicas.
const CAM_EDGE_PAD=120;
function camBounds(w,newStage){const pad=newStage?CAM_EDGE_PAD:0;return [-pad,WORLD_W+pad-w]}
function camClamp(x,w,newStage){const [lo,hi]=camBounds(w,newStage);return Math.max(lo,Math.min(hi,x))}
function camSafeFrame(a,b,overview){
  const nearLeft=Math.min(a,b)<CAM_EDGE_PAD,nearRight=Math.max(a,b)>WORLD_W-CAM_EDGE_PAD;
  const left=overview?Math.min(a,b)-90:a-90,right=overview?Math.max(a,b)+90:a+90;
  return {left:nearLeft&& (overview||a<CAM_EDGE_PAD)?Math.min(left,-CAM_EDGE_PAD):left,right:nearRight&&(overview||a>WORLD_W-CAM_EDGE_PAD)?Math.max(right,WORLD_W+CAM_EDGE_PAD):right};
}
function camUpdate(){
  const now=performance.now(),dt=Math.min(64,CAM.last?now-CAM.last:16.7);CAM.last=now;
  const trk=shot?shot:(bombs.length?bombs.reduce((a,b)=>b.y<a.y?b:a):null);   // V36: sem tiro em voo, acompanha a bomba mais alta
  const active=!!(trk&&!gameOver);
  const newStage=!!fbCen05Stage(),locked=newStage&&!!aimDrag&&!active;
  const overview=newStage&&!active&&!gameOver&&(now>=CAM.holdUntil||aimPanel||charging)&&(!holdState.dir||aimPanel||charging);
  const a=turn==='enemy'?ex:px,b=turn==='enemy'?px:ex,frame=camSafeFrame(a,b,overview);
  const desired=overview?Math.min(1,VIEW_W/Math.max(VIEW_W,frame.right-frame.left)):1;
  // Keep pointer-to-world mapping stable during a sling gesture.
  if(!locked){CAM.z=newStage?CAM.z+(desired-CAM.z)*(1-Math.exp(-dt/105)):1;if(Math.abs(CAM.z-desired)<.001)CAM.z=desired;CAM.w=VIEW_W/CAM.z;CAM.h=470/CAM.z}
  const baseY=470-CAM.h;
  const ty=active?Math.min(baseY,trk.y-CAM_TOP_MARGIN):baseY,k=1-Math.pow(1-(active?CAM_FOLLOW:CAM_RETURN),dt/16.667);
  if(!locked)CAM.y+=(ty-CAM.y)*k;
  if(active&&trk.y-CAM.y<CAM_HARD_MARGIN)CAM.y=trk.y-CAM_HARD_MARGIN;   // nunca deixa o projétil sair pelo topo
  if(!active){if(CAM.y>baseY||Math.abs(CAM.y-baseY)<.5)CAM.y=baseY;}
  // V146: horizontal. Com tiro em voo acompanha o projétil; 0,8 s depois do impacto ainda mostra a explosão; depois enquadra o jogador da vez (e o adversário, se couber).
  let tx;
  if(active){CAM.lastTx=trk.x;CAM.holdUntil=now+800;tx=Math.max(0,Math.min(WORLD_W-VIEW_W,trk.x-VIEW_W/2))}
  else if(now<CAM.holdUntil)tx=Math.max(0,Math.min(WORLD_W-VIEW_W,CAM.lastTx-VIEW_W/2));
  else tx=camFocusX(false);
  if(overview)tx=camClamp((frame.left+frame.right-CAM.w)/2,CAM.w,newStage);
  else if(newStage&&!active&&now>=CAM.holdUntil&&!gameOver){
    if(a<CAM_EDGE_PAD)tx=Math.min(tx,-CAM_EDGE_PAD*(1-a/CAM_EDGE_PAD));
    if(a>WORLD_W-CAM_EDGE_PAD)tx=Math.max(tx,WORLD_W-CAM.w+CAM_EDGE_PAD*(1-(WORLD_W-a)/CAM_EDGE_PAD));
  }
  const kx=1-Math.pow(1-(active?CAM_FOLLOW:.08),dt/16.667);
  CAM.fx+=(tx-CAM.fx)*kx;if(Math.abs(tx-CAM.fx)<.3)CAM.fx=tx;
  if(!locked){CAM.x=camClamp(Math.round(CAM.fx),CAM.w,newStage);if(overview&&Math.abs(CAM.z-desired)<.001){const [min,max]=camBounds(CAM.w,newStage),lo=Math.max(min,frame.right-CAM.w),hi=Math.min(max,frame.left);if(lo<=hi)CAM.x=Math.max(lo,Math.min(hi,CAM.x));CAM.fx=CAM.x}}
  CAM.on=CAM.y!==0||CAM.x!==0;
}
function camFocusX(raw){   // enquadramento da vez: o jogador ativo; se os dois cabem na tela (com 45 de margem) centraliza entre os dois
  const a=turn==='enemy'?'enemy':'player',o=a==='player'?'enemy':'player',P=raw?{player:px,enemy:ex}:visPos,pa=isFinite(P[a])?P[a]:(a==='player'?px:ex),po=isFinite(P[o])?P[o]:(o==='player'?px:ex);
  const M=45,span=Math.abs(pa-po);let left;
  if(span<=VIEW_W-2*M)left=(pa+po)/2-VIEW_W/2;else left=pa-(po>pa?.3:.7)*VIEW_W;   // longe demais: o ativo fica num dos lados e a tela mostra o lado do adversário
  return Math.max(0,Math.min(WORLD_W-VIEW_W,left));
}
function camSnap(){CAM.z=1;CAM.w=VIEW_W;CAM.h=470;CAM.fx=camFocusX(true);CAM.x=Math.round(CAM.fx);CAM.y=0;CAM.holdUntil=0;CAM.on=CAM.x!==0}
// COM04A: isolate canvas state; a failed impact/particle renderer must never
// leave a camera translation, clip or alpha active on subsequent frames.
const FB_CANVAS_STACK=new WeakMap();
function canvasStack(g){
  let st=FB_CANVAS_STACK.get(g);if(st)return st;
  const save=g.save.bind(g),restore=g.restore.bind(g);
  st={depth:0,floor:0,save,restore};
  g.save=function(){save();st.depth++};
  g.restore=function(){if(st.depth>st.floor){restore();st.depth--}};
  FB_CANVAS_STACK.set(g,st);return st;
}
function canvasScope(g,paint){
  const st=canvasStack(g),depth=st.depth,floor=st.floor;
  st.save();st.depth++;st.floor=st.depth;
  try{return paint()}
  finally{st.floor=floor;while(st.depth>depth){st.restore();st.depth--}}
}
function canvasLayer(g,paint){
  if(!g)return;
  canvasStack(g);
  // Clear in DEVICE/canvas coordinates, not world coordinates (even when the camera moves).
  g.setTransform(1,0,0,1,0,0);
  g.clearRect(0,0,g.canvas.width,g.canvas.height);g.beginPath();
  try{canvasScope(g,()=>{g.scale(CAM.z,CAM.z);g.translate(-CAM.x,-CAM.y);paint()})}
  finally{g.setTransform(1,0,0,1,0,0)}
}
function canvasFx(g,tag,paint){try{canvasScope(g,paint)}catch(e){logErr(tag,e)}}
// ===== V31: CENÁRIO ÚNICO (cenário + céu em UMA imagem) =====
// imagens/cenario_ceu_lyra_largo.jpg é o cenário sem chão com o céu continuando para cima (mesma imagem, sem emenda nem diferença de tom).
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
  try{const W=skyImg.naturalWidth,H=skyImg.naturalHeight,sc=WORLD_W/W/2,lw=Math.max(8,Math.round(W*sc)),lh=Math.max(8,Math.round(H*sc));
    const c=document.createElement('canvas');c.width=lw;c.height=lh;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(skyImg,0,0,lw,lh);
    const id=g.getImageData(0,0,lw,lh),d=id.data,t=new Uint8ClampedArray(d.length);
    for(let p=0,np=[0,1,2,4][Math.min(3,Math.max(0,BG_BLUR|0))];p<np;p++){boxPass(d,t,lw,lh,true);boxPass(t,d,lw,lh,false)}
    g.putImageData(id,0,0);SKYB={src:skyImg.src,cv:c,sx:lw/W,sy:lh/H};
  }catch(e){logErr('desfoque',e);SKYB=null}
}
let SKY_BASE_PX=803;   // V41: por mapa (skyBase)   // altura (em pixels) do cenário original dentro da imagem: é a parte que ocupa a tela com a câmera parada
function drawSky(g){
  if(!(skyImg.complete&&skyImg.naturalWidth>0)){g.fillStyle='#3aa9f0';g.fillRect(CAM.x,CAM.y,VIEW_W,470);return}
  const W=skyImg.naturalWidth,H=skyImg.naturalHeight,sy=SKY_BASE_PX/470,extU=Math.max(0,(H-SKY_BASE_PX)/sy);   // extU = altura do céu extra (unidades do jogo) acima do cenário
  const topW=Math.max(CAM.y,-extU),vh=CAM.y+470-topW;                                                         // trecho visível que cai dentro da imagem
  const kx=W/WORLD_W,sxw=VIEW_W*kx,sx0=Math.max(0,Math.min(W-sxw,CAM.x*kx));                                   // V146: a imagem (1,5x mais larga) cobre o MUNDO; recorta o trecho visivel
  if(CAM.y<-extU){g.fillStyle=SKY_TOP_FILL;g.fillRect(CAM.x,CAM.y-2,VIEW_W,-extU-CAM.y+3)}
  if(skyTried!==skyImg.src)buildSkyBlur();
  if(vh>0){if(SKYB&&SKYB.src===skyImg.src)g.drawImage(SKYB.cv,sx0*SKYB.sx,(topW+extU)*sy*SKYB.sy,sxw*SKYB.sx,vh*sy*SKYB.sy,CAM.x,topW,VIEW_W,vh);else g.drawImage(skyImg,sx0,(topW+extU)*sy,sxw,vh*sy,CAM.x,topW,VIEW_W,vh)}
}
function draw(){if(game.classList.contains('hidden')){drawStarted=false;return}try{draw0()}catch(e){logErr('quadro',e);requestAnimationFrame(draw)}}
function fbCameraExtendBackground(g,scenario){
  // Extend only the decorative background, never the terrain or collision mask.
  const w=g.canvas.width,h=g.canvas.height,z=CAM.z;
  const left=Math.max(0,Math.min(w,Math.round(-CAM.x*z))),right=Math.max(0,Math.min(w,Math.round((CAM.x+CAM.w-WORLD_W)*z)));
  if(!left&&!right)return;
  g.save();g.setTransform(1,0,0,1,0,0);
  if(left&&2*left<=w){g.save();g.translate(2*left,0);g.scale(-1,1);g.drawImage(g.canvas,left,0,left,h,left,0,left,h);g.restore()}
  if(right&&2*right<=w){const edge=w-right;g.save();g.translate(2*edge,0);g.scale(-1,1);g.drawImage(g.canvas,edge-right,0,right,h,edge-right,0,right,h);g.restore()}
  g.restore();
}
function draw0(){
  const tn=performance.now();perfTick(tn);fbVfxCall('setQuality',PERF.k);killVisTick(tn);try{defTick(tn)}catch(e){logErr('derrota',e)}
  syncAngleLimit();document.body.classList.toggle('aiming',!!(aimPanel&&canAct()));renderSteps();holdTick();netPump();camUpdate();
  canvasLayer(cx,()=>{
    const scenario=fbCen05Stage();
    if(scenario)canvasFx(cx,'cen05-fundo',()=>{FrontlineCenarios.drawBack(cx,scenario,CAM,tn,PERF.k);fbCameraExtendBackground(cx,scenario)});else drawSky(cx);
    drawPlatforms(true);drawTerrainLayer();
    if(scenario)canvasFx(cx,'cen05-frente',()=>FrontlineCenarios.drawFront(cx,scenario,CAM,tn,PERF.k,GM));
    drawPlatforms(false);drawFogLayer(cx,false);drawAimGuide();syncDomCharacters();drawHpBars();
    if(shot){try{nfxTrailEmit(shot)}catch(_){}drawProjectile(shot)}
    drawBombs();
  });
  ensureFxCanvas();
  canvasLayer(fxCx,()=>{
    drawPoisonClouds();canvasFx(fxCx,'tempestade',drawStorms);
    drawDebrisFx();drawKaelenFx();drawBoomFx();drawQuakeFx();drawBurstFx();drawItemFx();drawRockFx();
    canvasFx(fxCx,'nfx',drawNfx);
    canvasFx(fxCx,'elemental-vfx',()=>fbVfxOverlay(fxCx,tn));
    drawAimOverlay();drawEmoFx();fbDrawEdgeWarning(fxCx,tn);drawHitFx();fbDrawHitboxes(fxCx);
  });
  canvasLayer(aimCx,drawSling);
  applyShake();requestAnimationFrame(draw)
}
// ===== Walking: wider stride, max steps per turn, and the pit rule =====
const CHAR_K=CHAR_SCALE/0.8;   // fator em relação ao tamanho da V16: a passada e a altura máxima de subida acompanham o tamanho do personagem
const MAX_STEPS=10;   // V57: passos vêm da tabela HERO_STEP_BASE (início do script). 10 passos por turno
function stepPx(side){if(fbBalanceActive())return FBRegras.BAL.step(hpStatsOf(side).mov);return heroStepPx(side==='player'?hero:enemyHero)}
const CLIMB_MAX=30*CHAR_K,CLIMB_LOOK=Math.round(16*CHAR_K);   // altura máxima de subida e alcance da "olhada à frente" acompanham o tamanho do personagem        // a wall taller than CLIMB_MAX within CLIMB_LOOK px ahead cannot be climbed
let walkVis={player:null,enemy:null},toastTimer=0;const WALL_MSG='Preso! Destrua a borda do buraco para abrir uma rampa';
function showToast(msg,ms){arenaToast.textContent=msg;arenaToast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>arenaToast.classList.remove('show'),ms||2400)}
function wallAhead(x,dir){const feet=ground(x);let rise=0;for(let d=1;d<=CLIMB_LOOK;d++){const xx=x+dir*d;if(xx<0||xx>WORLD_W)break;rise=Math.max(rise,feet-ground(xx))}return rise}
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
// CEN05R5: local advisory only; same step and fall predicates as move().
function fbEdgeSteps(x,dir,sp,lo,hi){
  for(let n=1;n<=2;n++){
    const next=walkReach(x,dir,sp,lo,hi);
    if(Math.abs(next-x)<2)return 0;
    if(slippingOffLedge(next,dir))return n;
    x=next;
  }
  return 0;
}
let fbEdgeCache=null;
const fbEdgeIcon=new Image();
fbEdgeIcon.src='imagens/alerta_queda_cen05r6.png';
function fbDrawEdgeWarning(g,now){
  const side=online?mySide:'player';
  if(!fbCen05Stage()||gameOver||turn!==side||fallStart[side]||shot||turnFired||turnIntro){fbEdgeCache=null;return;}
  // Durante a confirmação de um passo pelo servidor, preservar aviso e som anteriores.
  if(!canAct()&&!(AUTH.v2&&fbEdgeCache))return;
  const x=side==='player'?px:ex,dir=aimDir[side]<0?-1:1,sp=stepPx(side);
  const lo=side==='player'?MAPW.lo:px+130,hi=side==='player'?ex-130:MAPW.hi;
  const key=[matchToken,turnNo,side,x,dir,sp,lo,hi,craters.length].join('|');
  if(!fbEdgeCache||fbEdgeCache.key!==key||fbEdgeCache.layer!==terrainLayer){
    const old=fbEdgeCache,a=fbEdgeSteps(x,dir,sp,lo,hi),b=fbEdgeSteps(x,-dir,sp,lo,hi),level=a&&b?Math.min(a,b):a||b;
    fbEdgeCache={key,layer:terrainLayer,level};
    if(level&&(!old||!old.level))sndPlay('emoji_pop',{pan:sfxPan(x),rate:1});
  }
  const level=fbEdgeCache.level;if(!level)return;
  const b=charBox(side),r=13/Math.max(.5,CAM.z||1);
  const y=Math.max(CAM.y+r+8,b.yb-b.h-r-10);
  const pulse=1+(level===1?.16:.07)*Math.sin(now/(level===1?95:220));
  g.save();g.translate(b.x,y);g.globalAlpha=.92+.08*Math.sin(now/(level===1?95:220));
  const h=r*2.5*pulse;
  if(fbEdgeIcon.complete&&fbEdgeIcon.naturalWidth){
    const w=h*fbEdgeIcon.naturalWidth/fbEdgeIcon.naturalHeight;
    g.drawImage(fbEdgeIcon,-w/2,-h/2,w,h);
  }else{
    g.fillStyle='#ffc329';g.strokeStyle='#633511';g.lineWidth=2;
    g.font='bold '+Math.round(h)+'px Arial';g.textAlign='center';g.textBaseline='middle';
    g.strokeText('!',0,0);g.fillText('!',0,0);
  }
  g.restore();
}
function visX(side,x){
  let w=walkVis[side];if(!w)return x;const now=performance.now();
  while(w.next&&now>=w.start+w.dur){w=w.next;walkVis[side]=w}
  const t=Math.max(0,(now-w.start)/w.dur);if(t>=1){walkVis[side]=null;return x}
  return w.from+(w.to-w.from)*t;
}
// Queue only server-confirmed steps. Never predict logical X or collision.
function fbQueueWalkVisual(sd,oldX,newX,now){
  const from=visX(sd,oldX),current=walkVis[sd];let last=current;
  while(last?.next)last=last.next;
  const chain=last&&Math.abs(last.to-oldX)<.01&&now<last.start+last.dur;
  const start=chain?last.start+last.dur:now;
  const seg={from:chain?oldX:from,to:newX,start,dur:WALK_STEP_MS,chain:!!chain};
  if(chain)last.next=seg;else walkVis[sd]=seg;
  walkEnd[sd]=start+WALK_STEP_MS;
  const extra=holdState.side===sd&&holdState.dir?70:0;
  if(sd==='player'){if(!chain)moveStart=start;moveFxUntil=walkEnd[sd]+extra}else{if(!chain)enemyMoveStart=start;enemyMoveFxUntil=walkEnd[sd]+extra}
}
function move(d,chain,startAt){
  if(AUTH.on){authMove(d);return}   // P09F: comando ao servidor, sem simular localmente
  if(gameOver||shot||turnIntro||turnFired)return;
  if(online?(turn!==mySide&&!NET.applying):turn!=='player')return;   // V111: ação REMOTA (NET.applying) passa; só bloqueia toque local fora da vez
  if(stepsThisTurn>=fbStepCap(turn)){showToast('Máximo de '+fbStepCap(turn)+' passos por turno');return}
  const side=turn==='player'?'player':'enemy',x0=side==='player'?px:ex,lo=side==='player'?MAPW.lo:px+130,hi=side==='player'?ex-130:MAPW.hi;
  const sp=stepPx(side),x1=walkReach(x0,d,sp,lo,hi);
  if(Math.abs(x1-x0)<2){showToast(wallAhead(x1,d)>CLIMB_MAX?WALL_MSG:'Não dá para avançar mais por aqui');return}
  if(Math.abs(x1-x0)<sp-.5&&wallAhead(x1,d)>CLIMB_MAX)showToast(WALL_MSG);
  const t0=startAt||performance.now();   // passos encadeados começam EXATAMENTE quando o anterior termina (sem paradinha entre eles)
  stepsThisTurn++;walkVis[side]={from:visX(side,x0),to:x1,start:t0,dur:WALK_STEP_MS,chain:!!chain};walkEnd[side]=t0+WALK_STEP_MS;
  // V18: andar vira o personagem para o lado em que anda (mira, régua e tiro acompanham). Para virar SEM andar, toque na seta contrária (grátis).
  aimDir[side]=d;const extra=(holdState.dir===d)?70:0;   // segurando: o sprite continua em "andando" entre um passo e o próximo (sem piscar)
  if(side==='player'){moveStart=t0;moveFxUntil=moveStart+WALK_STEP_MS+extra;facing=d;px=x1;status.textContent='Passos '+stepsThisTurn+'/'+fbStepCap(side)}
  else{enemyMoveStart=t0;enemyMoveFxUntil=enemyMoveStart+WALK_STEP_MS+extra;enemyFacing=d;ex=x1;status.textContent='Passos '+stepsThisTurn+'/'+fbStepCap(side)}
  applyFaceUI();
  if(online)netAct({t:'move',d:d,c:chain?1:0});if(slippingOffLedge(x1,d)){gameOver=true;stopTurnClock();setTimeout(()=>{if(game.classList.contains('hidden'))return;startFall(side);endTimer=setTimeout(showEndScreen,1900)},540)}
}
// V12: VIRAR — escolhe para que lado o personagem olha, mira e atira. Não gasta passos e não consome o turno.
// Guia de mira, régua, ângulo, DIST e disparo passam a seguir esta direção (útil para destruir a parede de um buraco e escapar).
function turnAim(d){
  if(AUTH.on){authFace(d);return}   // P09F
  if(gameOver||shot||charging||turnIntro||turnFired)return;
  if(online?(turn!==mySide&&!NET.applying):turn!=='player')return;   // V111: ação REMOTA (NET.applying) passa; só bloqueia toque local fora da vez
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
function worldPt(e){const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*CAM.w+CAM.x,y:(e.clientY-r.top)/r.height*CAM.h+CAM.y}}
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
  const f=Math.max(0,Math.min(1,(len-cr)/(SLING_PULL-cr))),dist=Math.round(f*fbPowerMaxDist()),old=Math.round(power*fbPowerMaxDist()/100);
  if(Math.floor(dist/100)!==Math.floor(old/100)){slingPulseAt=performance.now();try{if(navigator.vibrate)navigator.vibrate(10)}catch(_){}}   // a cada 100 de DIST: número "pula" e o aparelho vibra de leve
  setPower(dist/(fbPowerMaxDist()/100));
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
function combatVector(side,rel,pw,fd,sx,mode){
  const tilt=combatTilt(side,sx),aDeg=launchAngle(rel,tilt,fd),a=aDeg*Math.PI/180,hr=side==='enemy'?enemyHero:hero,mz=muzzle(side,fd,sx,false),
    rad=projectileSpec({attack:mode==='special'?'special':'normal',hero:hr}).radius,
    str=speedForRange(pw*fbPowerMaxDist()/100,(aDeg>90?180-aDeg:aDeg),rad,(aDeg>90?-1:1)*fd*(mz.x-sx),ground(sx)-mz.y);
  return{fd,aDeg,mz,sx,rad,vx:fd*Math.cos(a)*str,vy:-Math.sin(a)*str,str};
}
function slingData(side,rel,pw){return combatVector(side,rel,pw,aimDir[side],side==='enemy'?ex:px,attackMode)}
function slingTrace(side){   // trajetória real (terreno, ilhas e personagem), sem vento; em cache enquanto nada muda
  const rel=Math.round(+angle.value),pw=power,fd=aimDir[side],sx=side==='enemy'?ex:px,tx=side==='enemy'?px:ex,now=performance.now(),
    key=[side,fd,rel,pw,tiltOf(side).toFixed(1),Math.round(sx),Math.round(tx),attackMode,hero,enemyHero,craters.length,platforms.length].join('|');
  if(slingTr.key===key&&now-slingTr.t<1200)return slingTr;
  const D=slingData(side,rel,pw),p={x:D.mz.x,y:D.mz.y,vx:D.vx,vy:D.vy,player:side==='player'},pts=[[p.x,p.y]];let end=null;
  {
    for(let i=0;i<900;i++){
      const x1=p.x+p.vx,y1=p.y+p.vy,ci=projectileCharacterImpact(p,p.x,p.y,x1,y1),gi=terrainImpactOnSegment(p.x,p.y,x1,y1,D.rad),pi=platformImpactOnSegment(p.x,p.y,x1,y1,D.rad);
      let bi=null,bt=1e9;for(const im of [ci,gi,pi])if(im&&im.t<bt){bt=im.t;bi=im}
      if(bi){pts.push([bi.x,bi.y]);end={x:bi.x,y:bi.y};break}
      p.x=x1;p.y=y1;p.vy+=.115;pts.push([p.x,p.y]);
      if(p.x<-40||p.x>WORLD_W+40||p.y>520)break;   // V148: limite do mundo (antes 940 = mira cortada)
    }
  }
  slingTr={key,t:now,pts,end};return slingTr;
}
function slingSimple(side,rel,pw){   // trajetória leve (só para a dica animada): sem colisão, até o chão
  const key=side+'|'+rel+'|'+pw+'|'+Math.round(side==='enemy'?ex:px);
  if(slingDemo.key===key)return slingDemo.pts;
  const D=slingData(side,rel,pw),pts=[[D.mz.x,D.mz.y]];let x=D.mz.x,y=D.mz.y,vx=D.vx,vy=D.vy;
  for(let i=0;i<700;i++){x+=vx;y+=vy;vy+=.115;pts.push([x,y]);if(y>=ground(Math.max(0,Math.min(WORLD_W-1,x)))&&vy>0)break;if(x<-40||x>WORLD_W+40)break}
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
  const T=(now%2800)/2800,A={x:CAM.x+CAM.w/2,y:CAM.y+150};let prog,alpha;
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
  return;   // V135: sem bandeira e sem rotulos SHORT/LONG/RANGE/HIT/OUT (o MISS! e o dano continuam)
  const li=lastImpact[side];if(!li)return;
  const col=li.kind==='short'?'#ffb347':li.kind==='long'?'#7dd3fc':li.kind==='hit'?'#4ade80':'#cbd5e1';
  if(layer==='ground'){gx=cx;drawFlag(li.x,li.y,col);return}
  gx=fxCx;
  const lx=Math.max(CAM.x+50,Math.min(CAM.x+CAM.w-50,li.x+8));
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
function drawAimGuide(){}   // V135: REGUA DE DISTANCIA REMOVIDA (tracos no chao, numeros 100/200..., bandeira e rotulos SHORT/LONG/HIT). Ficam: mostrador de angulo, elastico, bolinhas e anel de queda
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
  // V135: removida a pilula 'DIST n' sobre o alvo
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
function fbPowerMaxDist(){return fbCen05Stage()?WORLD_W:900}
const PWR_TICK=100,CHARGE_RATE=1.1;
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
const SPECIAL_MISSILE_VIS=0.35;   // V27: tamanho do DESENHO do míssil grande do Ignarok (0.7 = 30% menor). Não muda o raio de colisão. Voltar ao antigo: 1
const DOLMEN_SPECIAL_VIS=1.625;   // V57: 1,3 -> 1,625 (+25% no desenho)     // V27: tamanho do DESENHO da pedra do especial do Lithorn (1.3 = 30% maior). Não muda o raio de colisão. Voltar ao antigo: 1   // size of Ignarok's special missile relative to the normal missile (change here)
const PROJ_IMG={missil:new Image(),missilGrande:new Image(),dPedra:new Image(),dEsp:new Image(),vFerr:new Image(),vEsp:new Image(),zPl:new Image(),zEsp:new Image()};
PROJ_IMG.zPl.src='imagens/proj_zephyron_plasma.png';PROJ_IMG.zEsp.src='imagens/proj_zephyron_especial.png';
PROJ_IMG.vFerr.src='imagens/proj_vespera_ferrao.png';PROJ_IMG.vEsp.src='imagens/proj_vespera_especial.png';
PROJ_IMG.missil.src='imagens/proj_missil.png';PROJ_IMG.missilGrande.src='imagens/proj_missil_grande.png';PROJ_IMG.dPedra.src='imagens/proj_dolmen_pedra.png';PROJ_IMG.dEsp.src='imagens/proj_dolmen_rocha.png';
function projectileSpec(p){
  const special=p.attack==='special';
  if(p.hero==='Lithorn')return special?{img:PROJ_IMG.dEsp,w:46*CHAR_SCALE*DOLMEN_SPECIAL_VIS,anchor:.5,radius:12*CHAR_SCALE,spin:true,spinK:1.45}:{img:PROJ_IMG.dPedra,w:58*CHAR_SCALE,anchor:.62,radius:6*CHAR_SCALE,spin:false};   // V26: pedra de morteiro / pedra-meteoro
  if(p.hero==='Zephy')return special?{img:PROJ_IMG.zEsp,w:104*CHAR_SCALE,anchor:.82,radius:8*CHAR_SCALE,spin:false}:{img:PROJ_IMG.zPl,w:66*CHAR_SCALE,anchor:.85,radius:5*CHAR_SCALE,spin:false};   // V99: plasma ciano / esfera de tempestade
  if(p.hero==='Venex')return special?{img:PROJ_IMG.vEsp,w:96*CHAR_SCALE,anchor:.92,radius:8*CHAR_SCALE,spin:false}:{img:PROJ_IMG.vFerr,w:72*CHAR_SCALE,anchor:.8,radius:5*CHAR_SCALE,spin:false};
  return special?{img:PROJ_IMG.missilGrande,w:56*CHAR_SCALE*SPECIAL_MISSILE_SCALE*SPECIAL_MISSILE_VIS,anchor:.76,radius:(6+4*SPECIAL_MISSILE_SCALE)*CHAR_SCALE,spin:false}:{img:PROJ_IMG.missil,w:56*CHAR_SCALE,anchor:.76,radius:5*CHAR_SCALE,spin:false};
}
function launch(player,p){if(gameOver||turnFired)return;const enemyTurn=online&&turn==='enemy';if(enemyTurn)player=false;
    // V12: jogador humano atira na direção escolhida (aimDir); a IA continua atirando para a esquerda. Online: o oponente humano é o lado 'enemy'.
const human=player||enemyTurn,humanSide=enemyTurn?'enemy':'player';
  const relDeg=(enemyTurn||player)?+angle.value:aiAngle,fireDir=human?aimDir[humanSide]:enemyFacing,sx=player?px:ex,sd0=player?'player':'enemy',tiltDeg=combatTilt(sd0,sx),aDeg=launchAngle(relDeg,tiltDeg,fireDir),a=aDeg*Math.PI/180,sy=ground(sx)-39*CHAR_SCALE,shooterHero=player?hero:enemyHero,mz=muzzle(sd0,fireDir,sx,false),str=speedForRange(p*fbPowerMaxDist()/100,(aDeg>90?180-aDeg:aDeg),projectileSpec({attack:attackMode==='special'?'special':'normal',hero:shooterHero}).radius,(aDeg>90?-1:1)*fireDir*(mz.x-sx),ground(sx)-mz.y),currentSpecial=player?special:(online?enemySpecial:aiSpecial),usingSpecial=attackMode==='special';if(usingSpecial&&currentSpecial<3){status.textContent='Especial ainda não está carregado';return}turnFired=true;stopTurnClock();aimGuideUntil=0;resetAimUI();{const sd=player?'player':'enemy';lastAim[sd]={angle:Math.round(relDeg),power:Math.round(p),dist:Math.round(p*fbPowerMaxDist()/100),dir:fireDir};lastImpact[sd]=null}const eventId=++shotEventId;shot={x:mz?mz.x:sx+fireDir*28*CHAR_SCALE,y:mz?mz.y:sy-8*CHAR_SCALE,vx:fireDir*Math.cos(a)*str,vy:-Math.sin(a)*str,player,attack:usingSpecial?'special':'normal',hero:shooterHero,actualHero:fbBalanceActive()?fbBalanceHero(sd0):shooterHero,eventId,sx,dir:(aDeg>90?-fireDir:fireDir),back:aDeg>90};shot.radius=projectileSpec(shot).radius;shot.tn=turnNo;shot.y0=shot.y;shot.minY=shot.y;takeItemShots(sd0,shot);if(usingSpecial){try{enSpend(player?'player':'enemy')}catch(e){logErr('energia',e)}attackMode='normal'}try{killPrep(shot);nfxLaunch(shot)}catch(e){logErr('lancar',e)}recoilStart=performance.now();recoilPower=p;recoilShooter=player?'player':'enemy';recoilAttack=usingSpecial?'special':'normal';sfxLaunch(shot);update();animateShot()}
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
  if(!SPF.raf&&SPF.list.some(o=>o.el.classList.contains('ready')&&!o.el.classList.contains('fbCryonAtk')&&!o.el.classList.contains('fbIgnarokAtk')&&!o.el.classList.contains('fbZephyAtk')&&!o.el.classList.contains('fbLithornAtk')&&!o.el.classList.contains('fbVenexAtk'))){SPF.last=performance.now();SPF.raf=requestAnimationFrame(spfLoop)}
}
function spfLoop(now){
  SPF.raf=0;let any=false;const dt=Math.min(.05,Math.max(0,(now-SPF.last)/1000));SPF.last=now;
  const still=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  for(const o of SPF.list){
    if(!o.el.classList.contains('ready')||o.el.classList.contains('fbCryonAtk')||o.el.classList.contains('fbIgnarokAtk')||o.el.classList.contains('fbZephyAtk')||o.el.classList.contains('fbLithornAtk')||o.el.classList.contains('fbVenexAtk')||!o.el.offsetParent)continue;any=true;
    const D=o.icon.offsetWidth||40,dp=Math.min(window.devicePixelRatio||1,2),W=Math.round(D*2.4),H=Math.round(D*3),cxI=o.icon.offsetLeft+o.icon.offsetWidth/2,cyI=o.icon.offsetTop+o.icon.offsetHeight/2,cy=H-D*.85;
    if(o.D!==D){o.D=D;for(const c of [o.b,o.f]){c.width=Math.round(W*dp);c.height=Math.round(H*dp);c.style.width=W+'px';c.style.height=H+'px'}}
    for(const c of [o.b,o.f]){c.style.left=(cxI-W/2)+'px';c.style.top=(cyI-cy)+'px'}
    SPFIRE.step(o.sys,still?0:dt);if(still&&o.sys.t<.6)for(let i=0;i<40;i++)SPFIRE.step(o.sys,1/60);
    for(const [c,front] of [[o.b,false],[o.f,true]]){const g=c.getContext('2d');g.setTransform(dp,0,0,dp,0,0);SPFIRE.draw(o.sys,g,W,H,W/2,cy,D,front)}
  }
  if(any&&!still)SPF.raf=requestAnimationFrame(spfLoop);
}
function applyAttackUI(){
  const side=uiSide(),h=side==='enemy'?enemyHero:hero,key=heroKey(h),visual=fbBalanceHero(side);
  const human=(turn==='player'||online),spec=side==='enemy'?enemySpecial:special;
  const gfxN=fbVfxCall('icon',visual,'normal'),gfxS=fbVfxCall('icon',visual,'special'),iN=gfxN||'imagens/ic_normal_'+key+'.png',iS=gfxS||'imagens/ic_especial_'+key+'.png';
  for(const [el,f] of [[icNormal,iN],[mIcNormal,iN],[icSpecial,iS],[mIcSpecial,iS]])if(el&&!el.src.endsWith(f))el.src=f;
  const selN=human&&attackMode==='normal',selS=human&&attackMode==='special',ready=spec>=3;
  for(const el of [normal,mNormal])if(el)el.classList.toggle('sel',selN);
  for(const el of [specialBtn,mSpecial])if(el){el.classList.toggle('sel',selS);el.classList.toggle('ready',ready);el.classList.toggle('fbCryonAtk',visual==='Cryon'&&!!gfxS);el.classList.toggle('fbIgnarokAtk',visual==='Ignarok'&&!!gfxS);el.classList.toggle('fbZephyAtk',visual==='Zephy'&&!!gfxS);el.classList.toggle('fbLithornAtk',visual==='Lithorn'&&!!gfxS);el.classList.toggle('fbVenexAtk',visual==='Venex'&&!!gfxS)}
  try{spfEnsure()}catch(e){logErr('fogo-icone',e)}
  // V117: os 3 cristais do botão do especial saíram; a energia (0-100) aparece na barra do HUD, abaixo da vida
  {const sm=specialBtn&&specialBtn.querySelector('small');if(sm){const t=fbBalanceActive()?({Ignarok:'×1,65',Lithorn:'×1,50',Venex:'VENENO',Zephy:'4 RAIOS',Cryon:'GEADA'}[fbBalanceHero(side)]||'×1,50'):specialLabel(h);if(sm.textContent!==t)sm.textContent=t}}   // V116: mostra o multiplicador do especial
}
function selectNormal(){if(gameOver)return;attackMode='normal';applyAttackUI()}
function selectSpecial(){if(gameOver)return;const available=uiSide()==='enemy'?enemySpecial:special;if(available<3)return;attackMode='special';applyAttackUI()}
// ----- V36: ATIRAR só dispara (ângulo e potência já foram ajustados puxando o estilingue, V82) -----
function fireNow(e){
  if(e&&e.preventDefault)e.preventDefault();
  if(AUTH.on){authFire();return}   // P09F
  if(!canAct())return;
  if(power<3){showToast('Puxe para trás em qualquer ponto da tela (estilingue) para dar ângulo e potência',2600);openAimPanel();return}
  const sd=turn==='player'?'player':'enemy',p=power;
  if(online)netAct({t:'fire',p:p,a:+angle.value,m:attackMode,d:aimDir[sd],tl:tiltOf(sd)});
  launch(!(online&&turn==='enemy'),p);
}
// V105: o voo anda 1 passo de fisica por quadro (como antes). Se o aparelho atrasar (quadro > 24 ms), recupera os passos perdidos (ate 3) em vez de deixar o tiro em
// camera lenta. Em telas rapidas (120 Hz) continua 1 passo por quadro. O numero de passos do voo e o mesmo em qualquer aparelho (online continua igual).
let _shotQ=0;
function animateShot(){
  const s0=shot;let n=1;
  if(s0){const now=performance.now(),last=s0._pt||0;s0._pt=now;if(last&&!(s0.slowDiv>1)){const dt=now-last;if(dt>24)n=Math.min(3,Math.round(dt/16.667))}}
  _shotQ=0;
  for(let i=0;i<n&&shot&&shot===s0;i++){
    try{animateShot0()}catch(e){logErr('tiro',e);try{finishShot(null,'outside')}catch(e2){logErr('tiro2',e2);shot=null;turnFired=false;aimLock=false}break}
  }
  if(_shotQ&&shot&&shot===s0)requestAnimationFrame(animateShot);
}
function animateShot0(){
  if(!shot)return;
  if(shot.auth){authStep();return}   // P09F: reprodução visual de um tiro oficial
  {const dv=killDivG();shot.slowDiv=dv;if(dv>1){shot.sa=(shot.sa||0)+1;const ph=shot.sa%dv;if(ph){const f=ph/dv;shot.rx=shot.x+shot.vx*f;shot.ry=shot.y+shot.vy*f;_shotQ=1;return}}shot.rx=undefined;shot.ry=undefined}   // V46: câmera lenta do golpe final
  sfxFlightStart(shot);
  const x0=shot.x,y0=shot.y,x1=x0+shot.vx,y1=y0+shot.vy;
  const charImpact=projectileCharacterImpact(shot,x0,y0,x1,y1);
  const groundImpact=terrainImpactOnSegment(x0,y0,x1,y1);
  let impact=null,impactType='';
  if(charImpact&&(!groundImpact||charImpact.t<=groundImpact.t)){impact=charImpact;impactType='character'}
  else if(groundImpact){impact=groundImpact;impactType='terrain'}
  const platImpact=platformImpactOnSegment(x0,y0,x1,y1);
  if(platImpact&&(!impact||platImpact.t<impact.t)){impact=platImpact;impactType='platform'}
  if(!impact){
    shot.x=x1;shot.y=y1;if(y1<shot.minY)shot.minY=y1;shot.vx+=wind*.004;shot.vy+=.115;
    if(shot.x<0||shot.x>WORLD_W||shot.y>520){finishShot(null,'outside');return}
    _shotQ=1;return;
  }
  shot.x=impact.x;shot.y=impact.y;finishShot(impact,impactType);
}
function finishShot(impact,impactType){const shotTn=shot?shot.tn:0;
  if(!shot)return;
  sfxImpact(shot,impact,impactType);nfxOnImpact(shot,impact,impactType);
  const reachH=Math.max(0,(shot.y0!==undefined?shot.y0:shot.y)-(shot.minY!==undefined?shot.minY:shot.y)),hMult=heightMult(reachH),wasPlayer=shot.player,shotAttack=shot.attack,shotHero=shot.hero,fxK=shotHero==='Ignarok'?KAELEN_FX:1;
  const tx=wasPlayer?ex:px,ty=ground(tx)-48*CHAR_SCALE,impactX=impact?impact.x:shot.x,impactY=impact?impact.y:shot.y;
  const bal=fbBalanceActive(),srcSide=wasPlayer?'player':'enemy',realHero=bal?fbBalanceHero(srcSide):shotHero,crySpecial=bal&&realHero==='Cryon'&&shotAttack==='special',balSk=bal?fbBalanceSkill(srcSide,shotAttack):null;
  const kSpecial=(shotAttack==='special'&&shotHero==='Ignarok'),dSpecial=(shotAttack==='special'&&shotHero==='Lithorn'&&!crySpecial),impactRadius=kSpecial?KAELEN_SPECIAL_AREA:(dSpecial?DOLMEN_SPECIAL_AREA:50*CHAR_SCALE),craterReach=(kSpecial||dSpecial)?72*CHAR_SCALE:50*CHAR_SCALE,craterR0=kSpecial?FBRegras.SKILLS.special.Ignarok.crater_radius_px:((shotHero==='Lithorn'&&!dSpecial)?DOLMEN_NORMAL_CRATER:0),craterR=bal?balSk.crater_radius_px:((shotAttack==='special')?craterR0:(craterR0>0?craterR0:36*CHAR_SCALE)*NORMAL_CRATER_K);
  const directHit=impactType==='character',vSpecial=(!bal&&shotAttack==='special'&&shotHero==='Venex'),zSpecial=(shotAttack==='special'&&shotHero==='Zephy');   // V99: zSpecial = Tempestade de Raios: o projetil nao causa dano nem destroi o cenario   // V57: vSpecial = especial da Véspera: sem dano de impacto e sem destruir o cenário
  const nrm=(bal&&!zSpecial||shotAttack==='normal'||kSpecial||dSpecial)?attackResult(wasPlayer,shotHero,shotAttack,impactX,impactY,directHit,reachH):null;   // V115/V116: ataque padrão e especiais de impacto pelas regras aprovadas
  const hit=bal&&impactType==='outside'?false:(nrm?nrm.hit:(directHit||Math.hypot(impactX-tx,impactY-ty)<impactRadius));
  const floorAtImpact=impactX>=0&&impactX<=WORLD_W?ground(impactX):9999;
  const underHit=!!(impact&&impact.under&&impactType==='terrain'),craterY=underHit?impactY:floorAtImpact,fxY=underHit?impactY:Math.min(impactY,floorAtImpact);   // V45: tiro pela barriga: cratera e efeito no ponto real do impacto
  if(vSpecial||zSpecial||(bal&&balSk.crater_radius_px===0)){}
  else if(impactType==='terrain'){if(!fbVfxHas(realHero))hitFx.push({x:impactX,y:fxY-4,start:performance.now(),heavy:shotAttack==='special',k:fxK});if(dSpecial){if(bal)addCrater(impactX,craterY,1,craterR);else lithornSpecialCrater(impactX,underHit?impactY:undefined);addQuakeFx(impactX,underHit?impactY:0,!underHit)}else{addCrater(impactX,craterY,(shotAttack==='special'?1.55:1),craterR);if(shotAttack==='special'&&shotHero==='Ignarok')addBigExplosion(impactX,fxY-8,shot.dir||(wasPlayer?1:-1))}}
  else if(impactType==='platform'){if(!fbVfxHas(realHero))hitFx.push({x:impactX,y:impactY,start:performance.now(),heavy:shotAttack==='special',k:fxK});damagePlatform(impact.plat,impactX,impactY,shotAttack==='special');if(shotAttack==='special'&&shotHero==='Ignarok')addBigExplosion(impactX,impactY,shot.dir||(wasPlayer?1:-1));if(dSpecial)addQuakeFx(impactX,impactY,false)}
  else if(directHit&&kSpecial){addCrater(impactX,floorAtImpact,1,craterR)}   // V27/V121: o especial do Ignarok que acerta o oponente também destrói o cenário, agora com a cratera aprovada de 45 px
  else if(directHit&&dSpecial){if(bal)addCrater(impactX,floorAtImpact,1,craterR);else lithornSpecialCrater(impactX,undefined)}   // V36/V121: o especial do Lithorn destrói o chão MESMO acertando o alvo (o grande diferencial dele): cratera aprovada de 70 px
  else if(directHit&&floorAtImpact-impactY<=craterReach){addCrater(impactX,floorAtImpact,(shotAttack==='special'?1.55:1),craterR)}
  {try{islandCheck()}catch(e){logErr('ilha',e)}const pf=slippingOffLedge(px,facing||1),ef=slippingOffLedge(ex,enemyFacing||-1);settleFallPair(pf,ef,wasPlayer?'player':'enemy')}
  if(vSpecial&&impactType!=='outside'){addPoisonCloud(impactX,wasPlayer?'player':'enemy',shotHero,impactY)}   // V116: a névoa NÃO causa dano no impacto (regra aprovada): o dano vem no fim de cada turno de quem está dentro
  if(hit&&!vSpecial&&!zSpecial){
    const baseDmg=baseDmgOf(shotHero,shotAttack),attackerStats=CHARACTER_STATS[shotHero]||{attack:5,defense:5},targetHero=wasPlayer?enemyHero:hero,defenderStats=CHARACTER_STATS[targetHero]||{attack:5,defense:5},attackMultiplier=1+(attackerStats.attack-5)*.075,defenseMultiplier=1-(defenderStats.defense-5)*.05,atkSide=wasPlayer?'player':'enemy',defSide=wasPlayer?'enemy':'player',chipA=itemFx[atkSide].atk>0?ITEM_CFG.atk:1,chipD=itemFx[defSide].def>0?ITEM_CFG.def:1,blocked=itemFx[defSide].shield>0,dmg=nrm?nrm.dmg:(blocked?0:HP_K*Math.max(1,Math.round(baseDmg*attackMultiplier*defenseMultiplier*hMult*chipA*chipD))),dirS0=shot.dir||(wasPlayer?1:-1),boomDone=!!(impactType==='terrain'||impactType==='platform')&&shotAttack==='special'&&(shotHero==='Ignarok'||shotHero==='Lithorn');
    const ix=directHit?(impactX+tx)/2:tx,iy=directHit?(impactY+ty)/2:ty;
    if(shotAttack==='special'){if(crySpecial||bal&&realHero==='Venex'){if(!blocked){addHitReact(defSide,dirS0,fbVfxHero(realHero,shotHero));addHitBurst(ix,iy,fbVfxHero(realHero,crySpecial?'Zephy':'Venex'),directHit)}}else addSpecialImpactFx(ix,iy,shotHero,defSide,dirS0,blocked,boomDone)}
    else if(!blocked){addHitReact(defSide,dirS0,fbVfxHero(realHero,shotHero));addHitBurst(directHit?impactX:tx,directHit?impactY:ty,fbVfxHero(realHero,shotHero),directHit);shakeDur=170;shakeAmp=4;shakeUntil=performance.now()+170}
    {const tX2=wasPlayer?ex:px;
      if(blocked){addBlockFx(defSide,tX2)}
      else{hpApply(defSide,dmg);if(!bal&&shotAttack==='normal'&&shotHero==='Venex'&&dmg>0)poisonApply(defSide);if(bal&&shotAttack==='special'&&hpR[defSide]>0&&nrm&&FBRegras.BAL.qualified(nrm.tier,dmg)){if(realHero==='Venex')fbBalancePoison(defSide);if(crySpecial){fbFreeze[defSide]=1;fbBalancePush(defSide,impactX,dirS0);if(!fellSide)showToast('LENTIDÃO · 6 PASSOS',1800)}}try{progDmg(wasPlayer?'player':'enemy',Math.round(dmg/HP_K))}catch(_){}hpBarUntil[defSide]=performance.now()+3000;addHitFx(tX2,ground(tX2),dmg,shotAttack==='special',fxK,nrm?nrm.hm:hMult,nrm?nrm.tier:null,realHero);if((wasPlayer?ehp:php)<=0)triggerDefeatFx()}}
    update();
  }
  if(nrm&&!nrm.hit){try{addMissFx(impactX,impactY)}catch(_){}}   // V124: errou o alvo: MISS!
  // V12: Curto/Longo usa a direção real do tiro (shot.dir). Se o tiro foi para o lado oposto ao oponente, mostra o alcance a partir do atirador.
  {const sd=wasPlayer?'player':'enemy',dirS=shot.dir||(wasPlayer?1:-1),shx=(shot.sx!==undefined?shot.sx:(wasPlayer?px:ex)),info=lastAim[sd]||{angle:0,power:0},cxp=Math.max(6,Math.min(fbPowerMaxDist()-6,impactX));
   let lab,kind;
   if(impactType==='outside'){lab='OUT';kind='out'}
   else if(hit){lab='HIT!';kind='hit'}
   else if(Math.sign(tx-shx)!==dirS){lab='RANGE '+Math.round(Math.abs(impactX-shx));kind='out'}
   else{const v=Math.round(dirS*(impactX-tx));if(v<0){lab='SHORT '+(-v);kind='short'}else{lab='LONG '+v;kind='long'}}
   lastImpact[sd]={x:cxp,y:(impactType==='outside'||!impact)?ground(cxp):impact.y,lab,kind,angle:info.angle,power:info.power,dist:info.dist};aimLock=true}
  if((wasPlayer?ehp:php)<=0)triggerDefeatFx();
  if(shotAttack==='normal'){try{enGain(wasPlayer?'player':'enemy',!!((!bal||hit)&&nrm&&nrm.hit&&!nrm.blocked&&nrm.dmg>0))}catch(e){logErr('energia',e)}}   // V116: +25 por disparo padrão, +10 se causou dano
  const itemPlansNow=itemPlans(shot,wasPlayer,shotHero);   // V36/V120: Bomba e/ou Eco armados saem depois do impacto, pela mesma trajetória
  const zPlan=(zSpecial&&impactType!=='outside')?{x:directHit?tx:impactX,player:wasPlayer,tn:shotTn,hero:shotHero,reachH}:((shotHero==='Zephy'&&shotAttack!=='special'&&impactType!=='outside')?{x:impactX,player:wasPlayer,tn:shotTn,hero:shotHero,single:true}:null);   // V106: ataque padrao = 1 raio do ceu no ponto de queda (so visual)   // V99: a tempestade cai sobre o alvo (se acertou) ou onde o projetil caiu
  shot=null;
  const _after=()=>{
  netShotDone(wasPlayer?'player':'enemy',shotTn);if(ehp<=0||php<=0){gameOver=true;status.textContent=fellSide?(fellSide==='player'?'Caiu no buraco!':'O oponente caiu no buraco!'):(ehp<=0?'VITÓRIA!':'DERROTA');endTimer=setTimeout(showEndScreen,fellSide?1900:1300);return}
  status.textContent='Finalizando jogada...';
  setTimeout(()=>{if(gameOver)return;aimLock=false;turnFired=false;{const fr=turnEnded(wasPlayer?'player':'enemy');if(fr&&fr.killed)return}   // V63: a névoa matou: a partida acaba aqui (o fim de jogo já foi agendado)
    if(wasPlayer){turn='enemy';stepsThisTurn=0;attackMode='normal';if(!online)soloNextWind();if(online){update();status.textContent='Turno do oponente';showTurnIntro('enemy')}else{update();status.textContent='Turno inimigo';setTimeout(aiTurnBegin,700)}}
    else{turn='player';attackMode='normal';stepsThisTurn=0;if(online)wind=+((gameRng()*6)-3).toFixed(1);else soloNextWind();update();status.textContent='Seu turno';showTurnIntro('player')}
  },1200);
  };
  const _go=()=>runItemPlans(itemPlansNow,shotTn,_after);
  if(zPlan&&ehp>0&&php>0&&!fellSide)runStorm(zPlan,_go);else _go();   // V99: o turno so passa depois da tempestade   // V37: com a bomba armada, 2 bombas saem 0,75 s depois do ataque; o turno só passa quando elas acabam
}
// V36: ATIRAR é um toque simples (não carrega mais). A potência é ajustada puxando a alça de baixo (veja a MIRA INTERATIVA)
fire.addEventListener('click',fireNow);mFire.addEventListener('click',fireNow);mFire.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('blur',()=>{if(aimDrag){aimDrag=null;sliderHeld=false}});
// ===================================================================================================================
// V20: SONS.  Arquivos na pasta "sons" (ao lado do index.html).  Se um arquivo faltar, aquele som simplesmente não toca.
//   Web Audio (baixa latência, com pan estéreo pela posição) quando o jogo roda num servidor/hospedagem;
//   se o navegador bloquear (abrindo o index.html direto do arquivo, file://), usa <audio> comum como reserva.
// ===================================================================================================================
const SND_DIR='sons/';
const SND_FILES={
 k_tiro:'kaelen_tiro.mp3',k_voo:'kaelen_missil_voo.wav',k_imp:'kaelen_impacto.mp3',
 k_etiro:'kaelen_especial_tiro.mp3',k_evoo:'kaelen_especial_voo.wav',k_eimp:'kaelen_especial_impacto.mp3',
 l_tiro:'lyra_tiro.mp3',l_voo:'lyra_lanca_voo.wav',l_imp:'lyra_impacto.mp3',l_einv:'lyra_especial_invocar.mp3',   // V93: sons do Venex (os arquivos mantêm o nome antigo)
 k_p1:'kaelen_esteira_1.mp3',k_p2:'kaelen_esteira_2.mp3',
 d_tiro:'dolmen_tiro.mp3',d_voo:'dolmen_voo.wav',d_imp:'dolmen_impacto.mp3',d_etiro:'dolmen_especial_tiro.mp3',d_eimp:'dolmen_especial_impacto.mp3',d_p1:'dolmen_passo_1.mp3',d_p2:'dolmen_passo_2.mp3',v_p1:'venaurum_passo_1.wav',v_p2:'venaurum_passo_2.wav',
 pb_giro:'sorteio_giro.wav',pb_tick:'sorteio_tick.mp3',pb_trava:'sorteio_trava.mp3',pb_revela:'sorteio_revela.mp3',cd_bip:'contagem_bip.mp3',cd_ja:'contagem_ja.mp3',bomba_lanca:'bomba_lanca.wav',bomba_impacto:'bomba_impacto.wav',emoji_pop:'emoji_pop.wav',
 z_tiro:'zephyron_tiro.wav',z_voo:'zephyron_voo.wav',z_imp:'zephyron_impacto.wav',z_etiro:'zephyron_especial_tiro.wav',z_evoo:'zephyron_especial_voo.wav',z_eimp:'zephyron_especial_trovao.wav'};   // V99 | V102: trovao grave (5 trovoes sincronizados com os raios)
// Volume relativo de cada som (0 a 1). Se algum ficar alto ou baixo demais, ajuste aqui.
const SND_VOL={v_p1:.8,v_p2:.8,k_tiro:.85,k_voo:.22,k_imp:.95,k_etiro:1,k_evoo:.28,k_eimp:1,l_tiro:.7,l_voo:.2,l_imp:.8,l_einv:.7,k_p1:.62,k_p2:.62,d_tiro:.9,d_voo:.25,d_imp:.95,d_etiro:1,d_eimp:1,d_p1:.8,d_p2:.8,pb_giro:.5,pb_tick:.6,pb_trava:.95,pb_revela:.85,cd_bip:.85,cd_ja:.95,bomba_lanca:.9,bomba_impacto:1,emoji_pop:.8,z_tiro:.85,z_voo:.22,z_imp:.9,z_etiro:1,z_evoo:.26,z_eimp:.95};
const SND={ctx:null,master:null,buf:{},el:{},ready:{},on:true,vol:.9,active:new Set()};
// ===== V24: configuração do MENU DE SOM (salva no aparelho) =====
// music/fx = ligado ou desligado | musicVol/fxVol = volume de 0 a 1
const SNDCFG={music:true,fx:true,musicVol:1,fxVol:1};
try{const j=JSON.parse(localStorage.getItem('fb_som_cfg')||'null');if(j&&typeof j==='object'){for(const k of Object.keys(SNDCFG))if(j[k]!==undefined)SNDCFG[k]=j[k]}else if(localStorage.getItem('fb_som')==='0'){SNDCFG.fx=false;SNDCFG.music=false}}catch(_){}
SND.on=!!SNDCFG.fx;SND.vol=.9*Math.max(0,Math.min(1,+SNDCFG.fxVol));
const rr=a=>1+(Math.random()*2-1)*a,sfxPan=x=>Math.max(-.7,Math.min(.7,((x-CAM.x)/900-.5)*1.4));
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
  const k=s.hero==='Ignarok',sp=s.attack==='special',d=s.hero==='Lithorn';
  if(s.hero==='Zephy'){sndPlay(sp?'z_etiro':'z_tiro',{pan:sfxPan(s.sx!==undefined?s.sx:s.x),rate:sp?1:rr(.03)});s.sfxFlightAt=performance.now()+(sp?300:70);return}   // V99
  if(d){sndPlay(sp?'d_etiro':'d_tiro',{pan:sfxPan(s.sx!==undefined?s.sx:s.x),rate:rr(.03)});s.sfxFlightAt=performance.now()+(sp?260:90);return}
  if(k)sndPlay(sp?'k_etiro':'k_tiro',{pan:sfxPan(s.sx!==undefined?s.sx:s.x),rate:rr(.03)});
  else if(sp)sndPlay('l_einv',{pan:sfxPan(s.x)});                       // Venex: especial
  else sndPlay('l_tiro',{pan:sfxPan(s.sx!==undefined?s.sx:s.x),rate:rr(.03)});
  s.sfxFlightAt=performance.now()+(k?(sp?120:90):70);                  // o som de voo começa logo depois do estampido
}
function sfxFlightStart(s){   // chamado a cada quadro durante o voo: começa o som de voo uma vez e acompanha a posição (pan)
  if(s.sndFlight){if(s.sndFlight.pan)s.sndFlight.pan.pan.value=sfxPan(s.x);return}
  if(s.sfxFlying)return;
  const k=s.hero==='Ignarok',sp=s.attack==='special',now=performance.now();
  if(s.hero==='Zephy'){if(now<s.sfxFlightAt)return;s.sfxFlying=true;s.sndFlight=sndPlay(sp?'z_evoo':'z_voo',{loop:true,pan:sfxPan(s.x)});return}   // V99
  if(s.hero==='Lithorn'){if(now<s.sfxFlightAt)return;s.sfxFlying=true;s.sndFlight=sndPlay('d_voo',{loop:true,rate:sp?.82:1,pan:sfxPan(s.x)});return}
  if(now<s.sfxFlightAt)return;s.sfxFlying=true;
  s.sndFlight=sndPlay(k?(sp?'k_evoo':'k_voo'):'l_voo',{loop:true,pan:sfxPan(s.x)});
}
function sfxImpact(s,impact,type){
  if(s.sndFlight){s.sndFlight.stop(.06);s.sndFlight=null}
  if(type==='outside'||!impact)return;                                   // saiu da tela: sem explosão
  const k=s.hero==='Ignarok',sp=s.attack==='special';
  if(s.hero==='Venex'&&sp&&!fbBalanceActive())return;                                      // V66: o especial da Véspera não tem som de impacto
  if(s.hero==='Zephy'){sndPlay(sp?'z_eimp':'z_imp',{pan:sfxPan(impact.x),rate:sp?1:rr(.03)});return}   // V99: o arquivo do especial traz a trovoada dos 5 raios
  if(s.hero==='Lithorn'){sndPlay(sp?'d_eimp':'d_imp',{pan:sfxPan(impact.x),rate:rr(.03)});return}
  sndPlay(k?(sp?'k_eimp':'k_imp'):'l_imp',{pan:sfxPan(impact.x),rate:rr(.03)});
}
const sfxT={stomp:{p:0,e:0},alt:{p:0,e:0}};
function sfxStep(key,x,heroName,fr){   // V24: Ignarok = ronco de motor + esteira | V26: Lithorn = pisada de pedra + poeira nas patas que encostam
  const now=performance.now();
  if(heroName==='Lithorn'){if(now-sfxT.stomp[key]<260)return;sfxT.stomp[key]=now;sfxT.alt[key]^=1;
    sndPlay(sfxT.alt[key]?'d_p1':'d_p2',{pan:sfxPan(x),rate:rr(.04),vol:.9+Math.random()*.2});dolmenStepFx(key,x,fr);return}
  if(heroName==='Venex'){if(now-sfxT.stomp[key]<150)return;sfxT.stomp[key]=now;sfxT.alt[key]^=1;   // V101: patas metalicas do Venex (antes: som da esteira do tanque)
      sndPlay(sfxT.alt[key]?'v_p1':'v_p2',{pan:sfxPan(x),rate:rr(.05),vol:.85+Math.random()*.25});return}
    if(now-sfxT.stomp[key]<180)return;sfxT.stomp[key]=now;sfxT.alt[key]^=1;
  sndPlay(sfxT.alt[key]?'k_p1':'k_p2',{pan:sfxPan(x),rate:rr(.04),vol:.9+Math.random()*.2});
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
// ITEM_CFG.atk = multiplicador do dano causado (Chip de Ataque) | ITEM_CFG.def = multiplicador do dano recebido (Chip de Defesa) | (a cura do Kit e o dano da Bomba vêm de FBRegras.ITEMS)
// "rounds" = duração: conta rodadas (seu turno + o turno do oponente). Chips: 2 rodadas (2 tiros seus / 2 tiros do oponente). Escudo: 1 rodada (1 tiro do oponente).
const ITEM_DEFS={
 atk:{name:'Chip de Ataque',sub:'+20% de dano · 2 turnos',desc:'+20% de dano nos seus ataques por 2 turnos',img:'imagens/item_chip_ataque.png',rounds:2,col:'255,150,40'},
 def:{name:'Chip de Defesa',sub:'+20% de defesa · 2 turnos',desc:'+20% de defesa (recebe 20% menos dano) por 2 turnos',img:'imagens/item_chip_defesa.png',rounds:2,col:'90,170,255'},
 kit:{name:'Kit de Socorro',sub:'Cura 120 de vida',desc:'Kit de Primeiros Socorros: cura 120 de vida na hora',img:'imagens/item_kit_socorro.png',rounds:0,col:'90,240,140'},
 shield:{name:'Escudo',sub:'Imune · 1 turno',desc:'Escudo: não recebe dano por 1 turno',img:'imagens/item_escudo.png',rounds:1,col:'110,235,255'},
 bomb:{name:'Bomba',sub:'2 bombas após o ataque',desc:'Bomba: depois do seu ataque saem 2 bombas (75 de dano cada, destroem o chão)',img:'imagens/item_bomba.png',rounds:1,col:'255,130,50'},
 extra:{name:'Eco',sub:'Repete o tiro · 75%',desc:'Eco: repete seu ataque padrão pelo mesmo trajeto (75% do dano)',img:'imagens/item_tiro_extra.png',rounds:1,col:'190,100,255'}};
const ITEM_KEYS=['atk','def','kit','shield','bomb','extra'];
const ITEM_OFF=['atk','bomb','extra'],ITEM_DEF=['def','kit','shield'];   // V135: o sorteio sempre da 1 OFENSIVO (casa 1) + 1 DEFENSIVO (casa 2); mesmas chances dentro de cada grupo
const ITEM_CFG={atk:1.2,def:.8,slots:2};   // V36: o Kit de Socorro cura 20 (antes 30)
const itemImg={};for(const k of ITEM_KEYS){const im=new Image();im.src=ITEM_DEFS[k].img;itemImg[k]=im}
let items={player:[],enemy:[]},itemFx={player:{atk:0,def:0,shield:0,bomb:0,extra:0},enemy:{atk:0,def:0,shield:0,bomb:0,extra:0}},itemArm=null,itemVfx=[],shieldHits=[],visPos={player:135,enemy:745},lastItemUI=0;
let keepItemsOnce=false;   // V25: a pré-batalha já sorteou os itens; o reset() da partida não pode sortear de novo
let itemTurn={player:-1,enemy:-1};   // V119: turno (turnNo) em que cada lado usou um item: só 1 por turno
function resetItemFx(){itemTurn={player:-1,enemy:-1};itemFx={player:{atk:0,def:0,shield:0,bomb:0,extra:0},enemy:{atk:0,def:0,shield:0,bomb:0,extra:0}};itemArm=null;itemVfx=[];shieldHits=[]}
function drawItems(){   // V36: UM sorteio só (2 itens diferentes) que vale para os DOIS jogadores; cada um usa os seus (o "usado" é separado)
  const pick=[ITEM_OFF[Math.floor(gameRng()*ITEM_OFF.length)],ITEM_DEF[Math.floor(gameRng()*ITEM_DEF.length)]];   // V135: 1 ofensivo + 1 defensivo (mesmo sorteio para os dois jogadores)
  for(const side of ['player','enemy'])items[side]=pick.map(k=>({key:k,used:false}));
  itemTurn={player:-1,enemy:-1};itemFx={player:{atk:0,def:0,shield:0,bomb:0,extra:0},enemy:{atk:0,def:0,shield:0,bomb:0,extra:0}};itemArm=null;itemVfx=[];shieldHits=[];
}
function itemSide(){return uiSide()}
function canUseItems(side){return !(gameOver||shot||turnIntro||turnFired||charging)&&turn===side&&(online?side===mySide:side==='player')&&itemTurn[side]!==turnNo}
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
    const st=left>0?((it.key==='bomb'||it.key==='extra')?(it.key==='bomb'?'armada':'armado')+' · sai após o tiro':'ativo · resta '+left):(it.used?'usado':d.sub);if(sm&&sm.textContent!==st)sm.textContent=st;
    if(bd){const v=(left>0&&it.key!=='bomb'&&it.key!=='extra')?String(left):'';if(bd.textContent!==v)bd.textContent=v}
    el.title=d.name+' — '+d.desc;el.setAttribute('aria-label',d.name+'. '+d.desc);
  });
}
function onItemTap(slot){
  const side=itemSide(),it=items[side]&&items[side][slot];if(!it)return;const d=ITEM_DEFS[it.key],now=performance.now();
  if(it.used){showToast(d.name+' já foi usado',1600);return}
  if(itemTurn[side]===turnNo&&turn===side){showToast('Only 1 item per turn',1800);return}
  if(!canUseItems(side)){showToast(d.desc+' · use no seu turno, antes de atirar',2600);return}
  if(itemArm&&itemArm.side===side&&itemArm.slot===slot&&now<itemArm.until){itemArm=null;if(useItem(side,slot)&&online)netAct({t:'item',i:slot});return}
  itemArm={side,slot,until:now+3500};showToast(d.desc+' · toque de novo para usar',3400);renderItemUI();
}
function useItem(side,slot,byAI){
  const it=items[side][slot];if(!it||it.used)return false;if(itemTurn[side]===turnNo)return false;   // V119: só 1 item por turno
  const d=ITEM_DEFS[it.key],x=visPos[side],now=performance.now();
  const who=online?(side===mySide?'Você':'O oponente'):(side==='player'?'Você':'A IA');
  if(it.key==='kit'){
    const hp0=hpR[side],gain=FBRegras.heal(hp0,hpMax[side])-hp0;
    if(gain<=0){if(!byAI)showToast('A vida já está cheia',1800);return false}
    it.used=true;itemTurn[side]=turnNo;hpHeal(side,gain);hpBarUntil[side]=now+3000;
    damageFx.push({x,y:ground(x)-(132*CHAR_SCALE+26),dmg:0,label:'+'+gain,kind:'heal',heavy:false,mult:1,start:now});
  }else{it.used=true;itemTurn[side]=turnNo;itemFx[side][it.key]=d.rounds}
  itemVfx.push({side,key:it.key,start:now,seed:Math.random()*100});
  itemArm=null;showToast(who+' usou '+d.name+' · '+d.desc.replace(/^Kit de Primeiros Socorros: |^Escudo: |^Eco: /,''),2600);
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
  if((i=find('extra'))>=0&&Math.random()<.6)return void useItem('enemy',i,true);   // V120: Eco
}
function addBlockFx(side,x){   // golpe barrado pelo escudo
  const now=performance.now();shieldHits.push({side,start:now});
  damageFx.push({x,y:ground(x)-(132*CHAR_SCALE+26),dmg:0,label:'BLOCKED',kind:'block',heavy:false,mult:1,start:now});
  shakeDur=160;shakeAmp=3;shakeUntil=now+160;
}
function charBox(side){const sp=sprOf(side==='player'?hero:enemyHero,side),S=CHAR_SCALE,x=visPos[side],yb=ground(x)+5*S+sp.pb*S;return{x,yb,w:sp.w*S*BATTLE_VIS,h:sp.h*S*BATTLE_VIS}}
function drawItemFx(){
  if(!fxCx)return;const g=fxCx,now=performance.now(),T=now/1000,TAU=Math.PI*2,K=Math.max(1,aimK||1);
  if(now-lastItemUI>150){lastItemUI=now;renderItemUI()}
  shieldHits=shieldHits.filter(h=>now-h.start<520);itemVfx=itemVfx.filter(v=>now-v.start<1400);
  const eo=u=>1-Math.pow(1-Math.min(1,Math.max(0,u)),3);
  const arrow=(x,y,s)=>{g.beginPath();g.moveTo(x,y-s);g.lineTo(x+s*.8,y+s*.15);g.lineTo(x+s*.3,y+s*.15);g.lineTo(x+s*.3,y+s);g.lineTo(x-s*.3,y+s);g.lineTo(x-s*.3,y+s*.15);g.lineTo(x-s*.8,y+s*.15);g.closePath();g.fill()};
  for(const side of ['player','enemy']){
    const fx=itemFx[side],pz=poisonLeft[side]||0;if(!(fx.atk>0||fx.def>0||fx.shield>0||fx.bomb>0||fx.extra>0||pz>0))continue;   // V123: pz = turnos de veneno que faltam
    if(fellSide===side)continue;
    const b=charBox(side),c0x=b.x,c0y=b.yb-b.h*.5;
    g.save();g.globalCompositeOperation='lighter';
    if(fx.atk>0){   // aura de fogo + setas subindo
      const r=b.w*.62*(1+.06*Math.sin(T*5)),gr=g.createRadialGradient(c0x,c0y,r*.2,c0x,c0y,r);gr.addColorStop(0,'rgba(255,140,40,0)');gr.addColorStop(.72,'rgba(255,120,30,.24)');gr.addColorStop(1,'rgba(255,70,20,0)');g.fillStyle=gr;g.beginPath();g.ellipse(c0x,c0y,r,r*.82,0,0,TAU);g.fill();
      for(let i=0;i<3;i++){const u=(T*.85+i/3)%1;g.globalAlpha=Math.sin(u*Math.PI)*.9;g.fillStyle='rgb(255,176,64)';arrow(c0x+(i-1)*b.w*.3,b.yb-u*b.h*1.05,5.5)}g.globalAlpha=1}
    if(pz>0&&!fbVfxCall('poisonStatus','Venex',g,c0x,c0y,b.w,b.h,now)){   // V123: fallback da aura e gotas
      const r=b.w*.6*(1+.07*Math.sin(T*3.2)),gr=g.createRadialGradient(c0x,c0y,r*.2,c0x,c0y,r);gr.addColorStop(0,'rgba(120,255,80,0)');gr.addColorStop(.7,'rgba(110,240,70,.26)');gr.addColorStop(1,'rgba(60,200,40,0)');g.fillStyle=gr;g.beginPath();g.ellipse(c0x,c0y,r,r*.82,0,0,TAU);g.fill();
      for(let i=0;i<3;i++){const u=(T*.7+i/3)%1;g.globalAlpha=Math.sin(u*Math.PI)*.85;g.fillStyle='rgb(150,255,90)';g.beginPath();g.arc(c0x+(i-1)*b.w*.26+Math.sin(T*2+i)*3,b.yb-u*b.h*1.0,2.6,0,TAU);g.fill()}g.globalAlpha=1}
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
    const act=[];if(pz>0)act.push(['poison',pz]);for(const k of ['atk','def','shield','bomb','extra'])if(fx[k]>0)act.push([k,fx[k]]);
    const bw=22*K,gap=4*K,tot=act.length*bw+(act.length-1)*gap;let bx=c0x-tot/2;const by=b.yb-b.h-bw-6*K;
    for(const [k,r] of act){
      g.save();g.fillStyle='rgba(5,14,28,.86)';g.strokeStyle='rgba('+(k==='poison'?'120,235,70':ITEM_DEFS[k].col)+',.98)';g.lineWidth=1.6;g.beginPath();g.arc(bx+bw/2,by+bw/2,bw/2,0,TAU);g.fill();g.stroke();
      if(k==='poison'){const mx=bx+bw/2,my=by+bw/2,u=bw/22;g.fillStyle='#b6ff7a';g.beginPath();g.arc(mx,my-1.2*u,6.2*u,0,TAU);g.fill();g.fillRect(mx-3.6*u,my+2.2*u,7.2*u,4*u);g.fillStyle='#0b2a10';g.beginPath();g.arc(mx-2.4*u,my-1.2*u,1.7*u,0,TAU);g.arc(mx+2.4*u,my-1.2*u,1.7*u,0,TAU);g.fill();g.fillRect(mx-.6*u,my+.8*u,1.2*u,1.6*u);g.fillRect(mx-1.9*u,my+3.6*u,.8*u,2.6*u);g.fillRect(mx+1.1*u,my+3.6*u,.8*u,2.6*u)}
      else{const im=itemImg[k];if(im&&im.complete&&im.naturalWidth)g.drawImage(im,bx+3*K,by+3*K,bw-6*K,bw-6*K)}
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
// V119: cada bomba causa 75 de dano por PROXIMIDADE (direto 100%, até 25% do raio 80%, até 60% 50%, resto 25%; raio = o do ataque padrão de quem atira). ATQ, DEF, altura e tiro perfeito NÃO entram. Abre cratera quando cai direto no chão.
// ===================================================================================================================
// ===================================================================================================================
// V99: ZEPHYRON — ESPECIAL TEMPESTADE DE RAIOS
//  O projétil do especial NÃO causa dano nem destrói o cenário. No ponto do impacto (no alvo, se acertou; senão onde caiu) abre-se uma tempestade:
//  5 raios caem ESPALHADOS (1 no centro e 2 de cada lado, STORM.gap px entre eles; V102: 32 -> 24, mais juntos). Cada raio causa STORM.bolt de dano (5 x 8 = 40 se todos acertarem), antes da defesa do alvo,
//  e acerta quem estiver na coluna do raio (inclusive a própria Zephy). Os raios não destroem o chão. Chip de ataque/defesa e escudo valem como nos outros ataques.
//  Linha do tempo (ms desde o impacto): nuvem escurece 100-700 | marcadores no chão a partir de 250 | raios em 950, 1200, 1450, 1700 e 1950 (ordem STORM.order) | estalo final 2200 | o turno só passa em doneAt.
//  Os tempos foram definidos com a referência sonora antiga (arquivada fora da publicação). Para ajustar o jogo: gap (espaçamento), rad (largura do raio que acerta), bolt (dano por raio).
// ===================================================================================================================
const STORM_ONE={markAt:80,firstAt:420,stepAt:0,finalAt:760,doneAt:800,endAt:1250};
const STORM={n:4,span:35,offs:[-17.5,17.5,-17.5,17.5],rad:25,markAt:250,firstAt:950,stepAt:300,finalAt:2100,doneAt:2150,endAt:2800,order:[0,1,2,3]};   // V116: 4 raios alternando 2 pontos (±17,5 px), 1 a cada 300 ms, raio de dano 25 (regras aprovadas)
let storms=[],stormRun=null;
function stormX(i,x0){return Math.max(8,Math.min(fbPowerMaxDist()-8,x0+STORM.offs[i]))}
function stormZig(x0,y0,x1,y1){   // polilinha em zigue-zague, de cima (y0) até o chão (y1)
  const n=Math.max(6,Math.round((y1-y0)/15)),pts=[[x0,y0]];
  for(let k=1;k<n;k++){const u=k/n;pts.push([x0+(x1-x0)*u+(Math.random()-.5)*24*Math.sin(u*Math.PI),y0+(y1-y0)*u])}
  pts.push([x1,y1]);return pts;
}
function stormHitsSide(side,bx){   // o raio (coluna de largura 2*rad) toca a silhueta (por pixel) do personagem?
  const tx=side==='player'?px:ex,h=side==='player'?hero:enemyHero,S=CHAR_SCALE,flip=(side==='player'?facing:enemyFacing)*sprOf(h,side).art<0,m=fbHitMask(h,side);
  if(!m)return Math.abs(bx-tx)<=STORM.rad+34*S;
  const r=STORM.rad;
  for(const d of [-r,-r/2,0,r/2,r]){
    const lx=(bx+d-tx)/S,lm=flip?-lx:lx;
    for(let ly=m.oy;ly<m.oy+m.H*m.ch;ly+=2)if(hitmSolid(m,lm,ly))return true;
  }
  return false;
}
function runStorm(plan,done){
  const now=performance.now(),R=Math.random,X=Math.max(20,Math.min(WORLD_W-20,plan.x)),owner=plan.player?'player':'enemy',bolts=[],ONE=!!plan.single,TT=ONE?STORM_ONE:STORM,NB=ONE?1:STORM.n;
  for(let i=0;i<NB;i++){
    const bx=ONE?Math.max(8,Math.min(fbPowerMaxDist()-8,X)):stormX(i,X),g0=ground(bx);
    bolts.push({i,x:bx,gy:g0,voidCol:g0>=FALL_Y-4,at:ONE?TT.firstAt:STORM.firstAt+STORM.stepAt*STORM.order.indexOf(i),fired:0,pts:null,br:null});
  }
  const cols=bolts.filter(b=>!b.voidCol).map(b=>b.gy),gyC=cols.length?Math.min.apply(null,cols):Math.min(300,ground(X)),Wd=(ONE?0:STORM.span)+(ONE?110:170),puffs=[];
  for(let k=0;k<16;k++){const u=k/15,ox=(u-.5)*Wd*.92+(R()-.5)*20,edge=Math.abs(u-.5)*2;puffs.push({ox,oy:(R()-.5)*18*(1-edge*.5)-(1-edge)*10,r:(34+R()*22)*(1-edge*.35),ph:R()*6.28})}
  const st={single:ONE,T:TT,x:X,t0:now,owner,hero:plan.hero,reachH:plan.reachH||0,bolts,cloudY:Math.max(34,gyC-190),puffs,Wd,tn:plan.tn,tot:{player:0,enemy:0},blocked:{player:false,enemy:false}};
  storms.push(st);if(storms.length>3)storms.shift();
  stormRun={tn:plan.tn,st,done};
  if(!ONE){status.textContent='Lightning Storm!';showToast('LIGHTNING STORM!',1800)}
  try{spawnDust(X,ground(X)<FALL_Y?ground(X):gyC,26)}catch(_){}
  for(const b of bolts)setTimeout(()=>{try{stormStrike(st,b)}catch(e){logErr('raio',e)}},b.at);
  setTimeout(()=>{if(stormRun&&stormRun.st===st){const r=stormRun;stormRun=null;r.done()}},TT.doneAt);
}
function stormStrike(st,b){
  b.fired=performance.now();if(b.voidCol)return;
  const now=b.fired,R=Math.random;
  b.pts=stormZig(b.x+(R()-.5)*10,st.cloudY+24,b.x,b.gy);
  b.br=[];for(let k=0;k<2;k++){const j=1+Math.floor(R()*Math.max(1,b.pts.length-3)),p=b.pts[j],dr=R()<.5?-1:1;b.br.push([[p[0],p[1]],[p[0]+dr*(12+R()*12),p[1]+14+R()*12],[p[0]+dr*(18+R()*18),p[1]+30+R()*20]])}
  if(!fbVfxCall('rayImpact','Zephy',b.x,b.gy,now,st.T===STORM_ONE)){
  for(let i=0;i<10;i++){const a=-Math.PI*(.04+R()*.92),sp=1.6+R()*3.6;nfxP.push({k:'zs',x:b.x,y:b.gy-2,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,s:1.3+R()*1.7,g:.09,t:now,l:380+R()*340})}
  for(let i=0;i<4;i++){const a=-Math.PI*(.1+R()*.8),sp=1.2+R()*2.6;nfxP.push({k:'sp',x:b.x,y:b.gy-2,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,s:1.2+R()*1.3,g:.08,t:now,l:300+R()*260})}
  }
  try{spawnDust(b.x,b.gy,12)}catch(_){}
  if(now>shakeUntil||shakeAmp<3){shakeDur=170;shakeAmp=3;shakeUntil=now+170}
  if(st.single)return;   // V106: o raio do ataque padrao e so efeito (o dano ja veio do projetil)
  {const bal=fbBalanceActive(),sk=bal?FBRegras.BAL.special.Zephy:FBRegras.SKILLS.special.Zephy;
  for(const side of ['player','enemy']){
    if(hpR[side]<=0||fellSide===side)continue;
    const dist=distToCol(side,b.x,sk.damage_radius_px);if(dist>sk.damage_radius_px)continue;   // V116: o raio acerta quem estiver a até 25 px da coluna (silhueta)
    const tx=side==='player'?px:ex,chipA=(itemFx[st.owner]&&itemFx[st.owner].atk>0)?ITEM_CFG.atk:1,chipD=itemFx[side].def>0?ITEM_CFG.def:1,blocked=itemFx[side].shield>0,
      raw=bal?FBRegras.BAL.damage('Zephy',fbBalanceHero(side),hpStatsOf(st.owner).atk,hpStatsOf(side).def,dist===0,dist,st.reachH,sk):FBRegras.damage(hpStatsOf(st.owner).atk,hpStatsOf(side).def,false,dist,0,sk),dmg=blocked?0:Math.max(1,Math.round(raw*chipA*chipD));
    if(blocked){if(!st.blocked[side]){st.blocked[side]=true;addBlockFx(side,tx)}continue}
    hpApply(side,dmg);
    st.tot[side]+=dmg;if(side!==st.owner){try{progDmg(st.owner,Math.round(st.tot[side]/HP_K))}catch(_){}}
    hpBarUntil[side]=now+3000;
    try{if(!fbZephyRayTarget(side,now))addImpactPunch(tx,ground(tx),dmg,false)}catch(_){}
    damageFx.push({x:tx,y:ground(tx)-(132*CHAR_SCALE+26),dmg,heavy:false,mult:1,start:now});
    try{addHitReact(side,b.x<tx?-1:1,'Zephy')}catch(_){}
    if(hpR[side]<=0)triggerDefeatFx();
    update();
  }
  // V116: cada raio abre uma cratera de 10 px no chão (regra aprovada); depois do dano, para ninguém cair antes de levar o raio
  try{if(ground(b.x)<FALL_Y-4)addCrater(b.x,ground(b.x),1,sk.crater_radius_px)}catch(e){logErr('cratera-raio',e)}
  {try{islandCheck()}catch(e){logErr('ilha',e)}const pf=slippingOffLedge(px,facing||1),ef=slippingOffLedge(ex,enemyFacing||-1);settleFallPair(pf,ef,st.owner)}}
}
function fbZephyRayTarget(side,now){
  if(!fbVfxHas('Zephy'))return false;
  const c=fbVfxTargetCenter({player:side==='enemy'},null),tx=side==='player'?px:ex;
  return fbVfxCall('rayTarget','Zephy',c?.x??tx,c?.y??ground(tx)-48*CHAR_SCALE,now);
}
function drawStorms(){
  if(!fxCx||!storms.length)return;
  const g=fxCx,now=performance.now(),TAU=Math.PI*2,eo=nfxEo;
  storms=storms.filter(s=>now-s.t0<(s.T||STORM).endAt+250);
  for(const st of storms){const TS=st.T||STORM;
    const t=now-st.t0,X=st.x,cu=eo((t-100)/600),fadeOut=t>TS.finalAt+120?Math.min(1,(t-TS.finalAt-120)/(TS.endAt-TS.finalAt-120)):0,ca=cu*(1-fadeOut);
    g.save();
    // ----- clarão do impacto do projétil (t=0) -----
    if(t<300&&!(fbVfxHas('Zephy')&&(TS===STORM_ONE||fbVfxCall('stormMarker','Zephy',g,X,ground(X)<FALL_Y?ground(X)-14:st.cloudY+176,t/300)))){const u=t/300,r=(26+54*eo(u))*1.0,gy0=ground(X)<FALL_Y?ground(X):st.cloudY+190,gr=g.createRadialGradient(X,gy0-14,0,X,gy0-14,r);g.globalCompositeOperation='lighter';gr.addColorStop(0,'rgba(240,252,255,'+(1-u)+')');gr.addColorStop(.4,'rgba(100,215,255,'+(.7*(1-u))+')');gr.addColorStop(1,'rgba(20,110,255,0)');g.fillStyle=gr;g.beginPath();g.arc(X,gy0-14,r,0,TAU);g.fill();g.globalCompositeOperation='source-over'}
    // ----- marcadores no chão (aviso) e vestígio depois do raio -----
    for(const b of st.bolts){
      if(b.voidCol)continue;
      const tm=t-TS.markAt;if(tm<=0)continue;
      if(!b.fired||now-b.fired<0){
        const u=eo(tm/350),pulse=.7+.3*Math.sin(now/90+b.i),rx=(7+(STORM.rad+9)*u)*1.0,ry=rx*.3;
        g.globalAlpha=.9*u*pulse;g.strokeStyle='rgba(120,225,255,1)';g.lineWidth=2.4;g.beginPath();g.ellipse(b.x,b.gy-1,rx,ry,0,0,TAU);g.stroke();
        g.globalAlpha=.35*u*pulse;g.fillStyle='rgba(90,200,255,1)';g.fill();
        g.globalAlpha=.5*u;g.strokeStyle='rgba(210,248,255,1)';g.lineWidth=1.4;g.beginPath();g.moveTo(b.x-rx*.55,b.gy-1);g.lineTo(b.x+rx*.55,b.gy-1);g.moveTo(b.x,b.gy-1-ry*.9);g.lineTo(b.x,b.gy-1+ry*.9);g.stroke();
        g.globalAlpha=.1*u;g.strokeStyle='rgba(150,230,255,1)';g.lineWidth=2;g.setLineDash([5,6]);g.lineDashOffset=-now/40;g.beginPath();g.moveTo(b.x,st.cloudY+30);g.lineTo(b.x,b.gy-3);g.stroke();g.setLineDash([]);
        g.globalAlpha=1;
      }else{
        const u=(now-b.fired)/700;if(u<1){g.globalAlpha=.7*(1-u);g.strokeStyle='rgba(170,238,255,1)';g.lineWidth=2.2*(1-u)+.6;g.beginPath();g.ellipse(b.x,b.gy-1,(STORM.rad+6)*(1+u*1.4),(STORM.rad+6)*(1+u*1.4)*.28,0,0,TAU);g.stroke();g.globalAlpha=1}
      }
    }
    // ----- nuvem de tempestade -----
    if(ca>.01){
      const cy=st.cloudY,lit=(()=>{let m=0;for(const b of st.bolts)if(b.fired){const k=1-(now-b.fired)/260;if(k>m)m=k}if(t>TS.finalAt&&t<TS.finalAt+240)m=Math.max(m,1-(t-TS.finalAt)/240);return m})();
      if(!fbVfxCall('stormCloud','Zephy',g,X,cy,st.Wd*1.28,ca,lit)){
      for(const p of st.puffs){
        const sway=Math.sin(now/900+p.ph)*3,x=X+p.ox+sway,y=cy+p.oy+Math.cos(now/1100+p.ph)*2,r=p.r*(.8+.2*ca),gr=g.createRadialGradient(x,y,0,x,y,r);
        gr.addColorStop(0,'rgba(34,44,78,'+(.95*ca)+')');gr.addColorStop(.6,'rgba(24,32,60,'+(.7*ca)+')');gr.addColorStop(1,'rgba(14,20,42,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
      }
      g.globalCompositeOperation='lighter';
      for(const p of st.puffs){const x=X+p.ox,y=cy+p.oy-p.r*.18,r=p.r*.62,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(90,120,190,'+(.16*ca)+')');gr.addColorStop(1,'rgba(90,120,190,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
      if(lit>0){const gr=g.createRadialGradient(X,cy+10,0,X,cy+10,st.Wd*.55);gr.addColorStop(0,'rgba(200,245,255,'+(.55*lit*ca)+')');gr.addColorStop(.5,'rgba(70,170,255,'+(.25*lit*ca)+')');gr.addColorStop(1,'rgba(40,110,255,0)');g.fillStyle=gr;g.beginPath();g.ellipse(X,cy+10,st.Wd*.55,st.Wd*.22,0,0,TAU);g.fill()}
      g.globalCompositeOperation='source-over';
      }
    }
    // ----- raios -----
    g.globalCompositeOperation='lighter';g.lineJoin='round';g.lineCap='round';
    for(const b of st.bolts){
      if(!b.fired||b.voidCol||!b.pts)continue;
      const u=(now-b.fired)/230;if(u<0||u>=1)continue;
      if(fbVfxCall('stormBolt','Zephy',g,b.x,st.cloudY+24,b.gy,u,b.i))continue;
      const a=(u<.5?1:1-(u-.5)/.5)*(.78+.22*Math.random());
      const stroke=(pts,w1,w2,w3)=>{
        g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));
        g.globalAlpha=.30*a;g.strokeStyle='rgb(60,170,255)';g.lineWidth=w1;g.stroke();
        g.globalAlpha=.80*a;g.strokeStyle='rgb(140,228,255)';g.lineWidth=w2;g.stroke();
        g.globalAlpha=a;g.strokeStyle='rgb(255,255,255)';g.lineWidth=w3;g.stroke();
      };
      stroke(b.pts,17,7,2.8);for(const br of b.br)stroke(br,8,3.4,1.4);
      const gy1=b.gy-2,r=(30+30*u)*1.0,gr=g.createRadialGradient(b.x,gy1,0,b.x,gy1,r);gr.addColorStop(0,'rgba(255,255,255,'+(.95*a)+')');gr.addColorStop(.4,'rgba(110,215,255,'+(.6*a)+')');gr.addColorStop(1,'rgba(30,120,255,0)');g.globalAlpha=1;g.fillStyle=gr;g.beginPath();g.ellipse(b.x,gy1,r,r*.5,0,0,TAU);g.fill();
    }
    g.globalAlpha=1;g.globalCompositeOperation='source-over';
    g.restore();
  }
}
const SPECIAL_DMG=20;   // V40: dano base do ESPECIAL das montarias
const BOMB_COUNT=2,BOMB_DELAY_MS=100,EXTRA_DELAY_MS=100,BOMB_GAP_MS=450,BOMB_VIS=30;   // V120: 1ª bomba e o Eco saem 0,10 s depois do impacto; BOMB_GAP_MS = intervalo entre as 2 bombas   // BOMB_VIS = tamanho do desenho (V119: dano e raio vêm de FBRegras / bombResult)
const bombImg=new Image();bombImg.src='imagens/item_bomba.png';
function sndAny(a,b,o){return sndPlay(a,o)||sndPlay(b,o)}
// V120: o disparo leva consigo os itens "pós-tiro" armados: Bomba (2 projéteis) e/ou Eco (1 ataque padrão extra), ambos pela MESMA trajetória do disparo
function takeItemShots(bs,sh){
  sh.bombs=(itemFx[bs]&&itemFx[bs].bomb>0)?BOMB_COUNT:0;sh.extra=(itemFx[bs]&&itemFx[bs].extra>0)?1:0;
  if(sh.bombs||sh.extra){if(sh.bombs)itemFx[bs].bomb=0;if(sh.extra)itemFx[bs].extra=0;sh.bombPath={x:sh.x,y:sh.y,vx:sh.vx,vy:sh.vy};renderItemUI()}
}
function itemPlans(sh,wasPlayer,shHero){
  const dir=sh.dir||(wasPlayer?1:-1),L=[];
  if(sh.bombs&&sh.bombPath)L.push({kind:'bomb',n:sh.bombs,path:sh.bombPath,player:wasPlayer,dir});
  if(sh.extra&&sh.bombPath)L.push({kind:'extra',n:1,path:sh.bombPath,player:wasPlayer,dir,hero:shHero,actualHero:sh.actualHero});
  return L;
}
function runItemPlans(plans,tn,after){   // roda um item de cada vez; se alguém caiu ou morreu, pula os que faltam
  const nx=(i)=>{const pl=plans[i];
    if(pl&&ehp>0&&php>0&&!fellSide)runBombs(pl,tn,()=>nx(i+1));
    else if(bombs.length){bombRun={tn,left:0,done:after};if(!bombLoop){bombLoop=1;requestAnimationFrame(bombTick)}}
    else after()};
  nx(0);
}
function runBombs(plan,tn,done){
  const isEx=plan.kind==='extra',run={tn,left:plan.n,done};bombRun=run;
  if(isEx){status.textContent='Echo incoming...';showToast('ECHO!',1100)}else{status.textContent='Bombs incoming...';showToast('BOMBS INCOMING!',1300)}
  for(let k=0;k<plan.n;k++)setTimeout(()=>{
    if(bombRun!==run)return;
    if(gameOver||fellSide||ehp<=0||php<=0){run.left=0;bombCheckEnd();return}
    run.left--;
    const p=plan.path,b={x:p.x,y:p.y,vx:p.vx,vy:p.vy,player:plan.player,dir:plan.dir,radius:3,y0:p.y,minY:p.y,rot:0,trail:[]};
    if(isEx){b.kind='extra';b.hero=plan.hero;b.actualHero=plan.actualHero;b.attack='normal';b.sx=p.x}   // Eco: projétil do ATAQUE PADRÃO do herói
    bombs.push(b);killPrepBomb(b);
    if(isEx){try{sfxLaunch(b);fbVfxCall('launch',b,performance.now())}catch(e){logErr('eco-som',e)}}else sndAny('bomba_lanca','k_tiro',{pan:sfxPan(p.x),rate:rr(.03)});
    if(!bombLoop){bombLoop=1;requestAnimationFrame(bombTick)}
  },(isEx?EXTRA_DELAY_MS:BOMB_DELAY_MS)+k*BOMB_GAP_MS);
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
    const ci=projectileCharacterImpact(b,x0,y0,x1,y1),gi=terrainImpactOnSegment(x0,y0,x1,y1,3),pi=platformImpactOnSegment(x0,y0,x1,y1,3);
    let impact=null,type='';
    if(ci&&(!gi||ci.t<=gi.t)){impact=ci;type='character'}else if(gi){impact=gi;type='terrain'}
    if(pi&&(!impact||pi.t<impact.t)){impact=pi;type='platform'}
    if(!impact){
      b.trail.push({x:b.x,y:b.y});if(b.trail.length>9)b.trail.shift();
      b.x=x1;b.y=y1;if(y1<b.minY)b.minY=y1;b.vx+=wind*.004;b.vy+=.115;b.rot+=.22;
      if(b.x<0||b.x>WORLD_W||b.y>520)bombs.splice(bombs.indexOf(b),1);
    }else{
      b.x=impact.x;b.y=impact.y;bombs.splice(bombs.indexOf(b),1);bombImpact(b,impact,type);
    }
  }
  requestAnimationFrame(bombTick);
}
function bombImpact(b,impact,type){
  if(b.kind==='extra'){extraImpact(b,impact,type);return}
  const now=performance.now(),wasP=b.player,tx=wasP?ex:px,ty=ground(tx)-48*CHAR_SCALE,ix=impact.x,iy=impact.y;
  const underB=(type==='terrain'&&!!impact.under),directHit=type==='character',floorAt=(ix>=0&&ix<=WORLD_W)?ground(ix):9999,br=bombResult(wasP,ix,iy,directHit),hit=br.hit;
  sndAny('bomba_impacto','k_imp',{pan:sfxPan(ix),rate:rr(.03)});
  hitFx.push({x:ix,y:(underB?iy:Math.min(iy,floorAt))-4,start:now,heavy:false,k:1.25});addHitBurst(ix,(underB?iy:Math.min(iy,floorAt))-4,'Ignarok',false,true);
  shakeDur=210;shakeAmp=5;shakeUntil=now+shakeDur;
  if(type==='terrain')addCrater(ix,underB?iy:floorAt,1,0);                              // caiu direto no chão: destrói o chão
  else if(type==='platform')damagePlatform(impact.plat,ix,iy,false);
  else if(directHit&&floorAt-iy<=50*CHAR_SCALE)addCrater(ix,floorAt,1,0);      // acertou o alvo rente ao chão: cratera, como o ataque comum
  {try{islandCheck()}catch(e){logErr('ilha',e)}const pf=slippingOffLedge(px,facing||1),ef=slippingOffLedge(ex,enemyFacing||-1);settleFallPair(pf,ef,wasP?'player':'enemy')}
  if(hit){
    const defSide=wasP?'enemy':'player',dmg=br.dmg;
    if(br.blocked)addBlockFx(defSide,tx);
    else{
      hpApply(defSide,dmg);try{progDmg(wasP?'player':'enemy',Math.round(dmg/HP_K))}catch(_){}
      hpBarUntil[defSide]=now+3000;addHitReact(defSide,b.dir,'Ignarok');addHitFx(tx,ground(tx),dmg,false,1,1);
      if(hpR[defSide]<=0)triggerDefeatFx();
    }
  }
  update();
}
// Impacto do Eco: igual ao do ataque padrão (cratera, efeitos, acerto direto/indireto, altura, ATQ/DEF, chips, veneno da Venex), com 75% do dano. NÃO gera energia.
function extraImpact(b,impact,type){
  const now=performance.now(),wasP=b.player,hh=b.hero,defSide=wasP?'enemy':'player',tx=wasP?ex:px,ix=impact.x,iy=impact.y,directHit=type==='character';
  const floorAt=(ix>=0&&ix<=WORLD_W)?ground(ix):9999,underHit=(type==='terrain'&&!!impact.under),craterY=underHit?iy:floorAt,fxY=underHit?iy:Math.min(iy,floorAt),fxK=hh==='Ignarok'?KAELEN_FX:1;
  const nr=attackResult(wasP,hh,'normal',ix,iy,directHit,Math.max(0,b.y0-b.minY),FBRegras.ITEMS.extra.damage_mult);
  try{sfxImpact(b,impact,type);nfxOnImpact(b,impact,type)}catch(e){logErr('eco-fx',e)}
  const craterR0=(hh==='Lithorn')?DOLMEN_NORMAL_CRATER:0,craterR=fbBalanceActive()?FBRegras.BAL.normal.crater_radius_px:(craterR0>0?craterR0:36*CHAR_SCALE)*NORMAL_CRATER_K,craterReach=50*CHAR_SCALE;
  if(type==='terrain'){if(!fbVfxHas(b.actualHero))hitFx.push({x:ix,y:fxY-4,start:now,heavy:false,k:fxK});addCrater(ix,craterY,1,craterR)}
  else if(type==='platform'){if(!fbVfxHas(b.actualHero))hitFx.push({x:ix,y:iy,start:now,heavy:false,k:fxK});damagePlatform(impact.plat,ix,iy,false)}
  else if(directHit&&floorAt-iy<=craterReach){addCrater(ix,floorAt,1,craterR)}
  {try{islandCheck()}catch(e){logErr('ilha',e)}const pf=slippingOffLedge(px,facing||1),ef=slippingOffLedge(ex,enemyFacing||-1);settleFallPair(pf,ef,wasP?'player':'enemy')}
  if(nr&&nr.hit){
    const dmg=nr.dmg,dirE=b.dir||(wasP?1:-1);
    if(nr.blocked)addBlockFx(defSide,tx);
    else{
      addHitReact(defSide,dirE,fbVfxHero(b.actualHero,hh));addHitBurst(directHit?ix:tx,directHit?iy:ground(tx)-48*CHAR_SCALE,fbVfxHero(b.actualHero,hh),directHit);shakeDur=170;shakeAmp=4;shakeUntil=now+170;
      hpApply(defSide,dmg);if(!fbBalanceActive()&&hh==='Venex'&&dmg>0)poisonApply(defSide);
      try{progDmg(wasP?'player':'enemy',Math.round(dmg/HP_K))}catch(_){}
      hpBarUntil[defSide]=now+3000;addHitFx(tx,ground(tx),dmg,false,fxK,nr.hm,nr.tier,b.actualHero);
      if(hpR[defSide]<=0)triggerDefeatFx();
    }
  }
  if(nr&&!nr.hit){try{addMissFx(ix,iy)}catch(_){}}   // V124
  if(hh==='Zephy'){try{runStorm({x:ix,player:wasP,tn:turnNo,hero:hh,single:true},()=>{})}catch(e){logErr('eco-raio',e)}}   // o ataque padrão da Zephy também tem o raio visual
  update();
}
function drawBombs(){
  for(const b0 of bombs){
    if(b0.kind==='extra'){canvasFx(cx,'eco-desenho',()=>{nfxTrailEmit(b0);drawProjectile(b0)});continue}   // V120: o Eco usa o desenho e o rastro do ataque padrão do herói
    const b=b0.rx!==undefined?Object.assign({},b0,{x:b0.rx,y:b0.ry}):b0;   // V56: posição suavizada durante a câmera lenta
    for(let i=0;i<b.trail.length;i++){const q=b.trail[i],u=(i+1)/b.trail.length;cx.beginPath();cx.arc(q.x,q.y,(1.2+2.6*u)*CHAR_SCALE*1.5,0,Math.PI*2);cx.fillStyle='rgba(255,'+Math.round(110+100*u)+',50,'+(.1+.4*u).toFixed(2)+')';cx.fill()}
    cx.save();cx.translate(b.x,b.y);cx.rotate(b.rot);
    if(bombImg.complete&&bombImg.naturalWidth)cx.drawImage(bombImg,-BOMB_VIS/2,-BOMB_VIS/2,BOMB_VIS,BOMB_VIS);
    else{cx.fillStyle='#1c1c24';cx.beginPath();cx.arc(0,0,BOMB_VIS*.42,0,Math.PI*2);cx.fill();cx.fillStyle='#ffb347';cx.beginPath();cx.arc(BOMB_VIS*.32,-BOMB_VIS*.32,3,0,Math.PI*2);cx.fill()}
    cx.restore();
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
// V145: FRASES RAPIDAS (chat da partida). Sao uma lista FECHADA: so a chave viaja pela rede, e o outro aparelho so aceita chaves desta lista (sem texto livre = sem ofensa/spam).
const PHRASES=[{k:'p_gg',nm:'Bom jogo!'},{k:'p_boa',nm:'Boa jogada!'},{k:'p_vamos',nm:'Vamos lá!'},{k:'p_ops',nm:'Ops!'},{k:'p_valeu',nm:'Valeu!'},{k:'p_calma',nm:'Calma!'}];
for(const p of PHRASES)p.txt=p.nm;
const EMO_ALL=EMOS.concat(PHRASES);
let CHAT_MUTE=false;try{CHAT_MUTE=localStorage.getItem('fb_mute_chat')==='1'}catch(_){}
let emoLastSend=-1e9,emoLastRecv=-1e9;
const emoBtn=document.getElementById('emoBtn'),emoPanel=document.getElementById('emoPanel');
const emoRow1=document.createElement('div'),emoRow2=document.createElement('div'),emoRow3=document.createElement('div');emoRow1.className='emoRow';emoRow2.className='emoRow phr';emoRow3.className='emoRow mute';
emoPanel.appendChild(emoRow1);emoPanel.appendChild(emoRow2);emoPanel.appendChild(emoRow3);
for(const p of PHRASES){const b=document.createElement('button');b.type='button';b.className='emoPhr';b.textContent=p.nm;b.addEventListener('click',ev=>{ev.preventDefault();sendEmoji(p.k)});emoRow2.appendChild(b)}
const emoMuteBtn=document.createElement('button');emoMuteBtn.type='button';emoMuteBtn.className='emoMute';emoRow3.appendChild(emoMuteBtn);
function emoMuteSync(){emoMuteBtn.textContent=CHAT_MUTE?'\uD83D\uDD07 Oponente silenciado (toque para ouvir)':'\uD83D\uDD0A Silenciar emojis e frases do oponente';emoMuteBtn.classList.toggle('on',CHAT_MUTE)}
emoMuteBtn.addEventListener('click',ev=>{ev.preventDefault();CHAT_MUTE=!CHAT_MUTE;try{localStorage.setItem('fb_mute_chat',CHAT_MUTE?'1':'0')}catch(_){}emoMuteSync()});emoMuteSync();
for(const e of EMOS){
  const bt=document.createElement('button');bt.type='button';bt.className='emoItem';bt.title=e.nm;bt.setAttribute('aria-label',e.nm);
  const im=document.createElement('img');im.alt='';im.src='imagens/emoji_'+e.k+'.png';im.onerror=()=>{const t=document.createElement('div');t.className='emoTxt';t.textContent=e.u;im.replaceWith(t)};
  const lb=document.createElement('span');lb.textContent=e.nm;bt.appendChild(im);bt.appendChild(lb);
  bt.addEventListener('click',ev=>{ev.preventDefault();sendEmoji(e.k)});emoRow1.appendChild(bt);
}
emoBtn.querySelector('img').onerror=function(){const t=document.createElement('span');t.textContent='\uD83D\uDE02';t.style.fontSize='20px';this.replaceWith(t)};
function closeEmoPanel(){emoPanel.classList.remove('show')}
emoBtn.addEventListener('click',ev=>{ev.preventDefault();if(gameOver)return;emoPanel.classList.toggle('show')});
document.addEventListener('pointerdown',ev=>{if(emoPanel.classList.contains('show')&&!emoPanel.contains(ev.target)&&!emoBtn.contains(ev.target))closeEmoPanel()},true);
function sendEmoji(key){
  if(AUTH.on){showToast('Emojis indispon\u00edveis na partida oficial',1500);return}   // P09F: sem canal P2P
  if(gameOver||!document.body.classList.contains('playing'))return;
  const now=performance.now();
  if(now-emoLastSend<EMO_COOLDOWN){showToast('Calma! Espere um instante para mandar outro',1100);return}
  emoLastSend=now;closeEmoPanel();
  showEmoji(uiSide(),key);
  if(online)netSendRaw({t:'emo',k:key});
}
function showEmoji(side,key){
  const e=EMO_ALL.find(x=>x.k===key);if(!e)return;
  emoFx=emoFx.filter(f=>f.side!==side);emoFx.push({side,e,start:performance.now()});
  sndPlay('emoji_pop',{pan:sfxPan(visPos[side]),rate:rr(.04)});
}
function drawEmoFx(){
  if(!fxCx||!emoFx.length)return;
  const g=fxCx,now=performance.now(),K=Math.max(1,aimK||1),PI=Math.PI;
  emoFx=emoFx.filter(f=>now-f.start<EMO_MS);
  for(const f of emoFx){
    const t=now-f.start,u=t/EMO_MS,x0=t/260,c1=1.70158,c3=c1+1,pop=t<260?(1+c3*Math.pow(x0-1,3)+c1*Math.pow(x0-1,2)):1,al=u>.8?1-(u-.8)/.2:1;
    const b=charBox(f.side),sz=62*K*Math.max(.05,pop),bx=Math.max(CAM.x+sz*.6,Math.min(CAM.x+CAM.w-sz*.6,b.x)),by=Math.max(CAM.y+sz*.6+6,b.yb-b.h-36*K-6*K*Math.sin(Math.min(1,u*1.4)*PI)),rot=t<700?Math.sin(t/70)*.12*(1-t/700):0;
    if(f.e.txt){   // V145: frase rapida = balao de texto
      const fs=Math.round(15*Math.min(K,1.5)),tx=f.e.txt;g.save();g.globalAlpha=al;g.font='900 '+fs+'px Arial';
      const tw=g.measureText(tx).width,bw=tw+fs*1.4,bh=fs*1.9,px=Math.max(CAM.x+bw/2+4,Math.min(CAM.x+CAM.w-bw/2-4,b.x)),py=Math.max(CAM.y+bh/2+6,b.yb-b.h-30*K-6*K*Math.sin(Math.min(1,u*1.4)*PI)),s2=pop;
      g.translate(px,py);g.scale(s2,s2);g.rotate(rot*.6);
      g.beginPath();if(g.roundRect)g.roundRect(-bw/2,-bh/2,bw,bh,bh/2);else g.rect(-bw/2,-bh/2,bw,bh);g.moveTo(-fs*.4,bh/2-1);g.lineTo(0,bh/2+fs*.7);g.lineTo(fs*.4,bh/2-1);g.closePath();
      g.fillStyle='rgba(255,255,255,.95)';g.fill();g.lineWidth=2.2;g.strokeStyle='rgba(7,16,31,.9)';g.lineJoin='round';g.stroke();
      g.fillStyle='#10223a';g.textAlign='center';g.textBaseline='middle';g.fillText(tx,0,1);g.restore();continue}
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
function pbClear(){pbLocalActions(false);pbToken++;for(const t of pbTimers){clearTimeout(t);clearInterval(t)}pbTimers=[];keepItemsOnce=false;if(pbGiro){try{pbGiro.stop(.04)}catch(_){}pbGiro=null}pbCount.classList.remove('show');prebattle.classList.remove('go');prebattle.classList.remove('counting')}
function pbTick(){const n=performance.now();if(n-pbLastTick<55)return;pbLastTick=n;sndPlay('pb_tick',{rate:.94+Math.random()*.14})}
function pbFillSide(side,heroName,role){
  const L=side==='L',sd=L?'player':'enemy',isCryon=fbCryonSide(sd),cryonCard=fbCryonPortrait(sd);
  const img=document.getElementById('pbImg'+side);img.src=cryonCard||stageOf(heroName,sd);
  // os cards olham para a direita: o jogador 1 fica à esquerda (olhando para a direita) e o oponente à direita (espelhado)
  img.style.transform='';img.style.setProperty('--pbFlip',L?'1':'-1');
  fbUiBind(img,isCryon?'Cryon':heroName,pilotOf(sd),true,'prebatalha',!L);
  document.getElementById('pbName'+side).textContent=isCryon?(FB_CRYON_VIS.compare?'CRYON · TESTE':'CRYON'):heroDisp(heroName).toUpperCase();
  document.getElementById('pbRole'+side).textContent=role;
  const tag=document.getElementById('pbTag'+side);const roleTxt=isCryon?'Controle · Água':fbBalanceActive()?FBRegras.BAL.elements[heroName]:(HERO_ROLE[heroName]||'Ataque'),isAtk=roleTxt!=='Defesa';if(fbBalanceActive()){const h=fbBalanceHero(sd),opp=fbBalanceHero(L?'enemy':'player');tag.innerHTML=fbElMatch(h,opp);tag.className='pbTag fbElPB'}else{tag.textContent=roleTxt.toUpperCase();tag.className='pbTag '+(isAtk?'atk':'def')};   // V58: segue a classe da montaria
}
function pbBuildItemSlots(){   // V37: UM quadro de sorteio no centro (os mesmos itens valem para os dois jogadores)
  const box=document.getElementById('pbSlotsC');box.innerHTML='';
  for(let i=0;i<ITEM_CFG.slots;i++){const d=document.createElement('div');d.className='pbSlot';d.innerHTML='<div class="pbBox spin"><img alt=""></div><div class="pbName"><span class="pbN"></span><small class="pbS"></small></div>';box.appendChild(d)}
}
function pbSlotEls(side,i){const d=document.getElementById('pbSlots'+side).children[i];return{box:d.querySelector('.pbBox'),img:d.querySelector('img'),name:d.querySelector('.pbName'),n:d.querySelector('.pbN'),s:d.querySelector('.pbS')}}
// COM01: one cancellable preparation gate for offline and official online.
function pbHideCount(){pbCount.classList.remove('show');prebattle.classList.remove('counting')}
function pbLocalActions(show,retry=null){
  const el=document.getElementById('pbLocalActions');if(!el)return;
  el.classList.toggle('hidden',!show);el.style.display=show?'flex':'none';
  const btn=document.getElementById('pbLocalRetry');btn.classList.toggle('hidden',!retry);btn.style.display=retry?'':'none';btn.onclick=retry;
  document.getElementById('pbLocalLeave').onclick=show?()=>backSelect():null;
}
function pbShowLocked(finalItems,finalMap){
  pbBuildItemSlots();finalItems.forEach((k,i)=>{const d=ITEM_DEFS[k],el=pbSlotEls('C',i);el.img.src=d.img;el.box.classList.remove('spin');el.box.classList.add('lock');el.box.style.setProperty('--ic','rgb('+d.col+')');el.box.style.setProperty('--icg','rgba('+d.col+',.7)');el.n.textContent=d.name;el.s.textContent=d.sub;el.name.classList.add('show')});
  const box=document.getElementById('pbMapBox'),name=document.getElementById('pbMapName');
  box.className='pbMapBox lock';box.innerHTML=mapThumbHTML(fbMapFor(finalMap));box.firstElementChild?.classList.add('on');name.textContent=fbMapFor(finalMap).name;name.classList.add('show');
  prebattle.classList.remove('hidden');prebattle.classList.add('go');fbUiWake();
}
function pbPrepare(finalItems,finalMap,{current=()=>true,alreadyReady=false,onReady,onError}){
  const tk=pbToken,active=()=>tk===pbToken&&current();
  if(!fbMapFor(finalMap)||finalItems.length!==ITEM_CFG.slots||finalItems.some(k=>!Object.hasOwn(ITEM_DEFS,k)))throw Error('Sorteio de pré-batalha inválido');
  mapFinalId=finalMap;
  const loading=Promise.resolve().then(()=>active()?applyMap(finalMap,{strict:true,current:active}):false).catch(e=>{logErr('com01-mapa',e);return false});
  mapReadyP=loading;let reported=false,completed=false;
  const gate=async()=>{
    if(!active())return false;
    pbSub.textContent='CARREGANDO CENÁRIO…';
    const ok=await loading;
    if(!active())return false;
    if(!ok||curMapId!==finalMap){if(!reported){reported=true;pbHideCount();pbSub.textContent='NÃO FOI POSSÍVEL CARREGAR O CENÁRIO';onError?.()}return false}
    return true;
  };
  const finish=()=>{if(active()&&!completed){completed=true;pbHideCount();onReady()}};
  if(alreadyReady){pbShowLocked(finalItems,finalMap);gate().then(ok=>{if(ok)finish()});}
  else pbAnimate(finalItems,finalMap,finish,gate);
}
function startPreBattle(){
  pbClear();drawItems();
  const map=pickMap(),finalItems=items.player.map(i=>i.key);
  pbFillSide('L',hero,online?(mySide==='player'?'VOCÊ':'OPONENTE'):'VOCÊ');pbFillSide('R',enemyHero,online?(mySide==='enemy'?'VOCÊ':'OPONENTE'):'IA');
  const prepare=()=>{
    pbClear();
    pbPrepare(finalItems,map,{onReady:()=>{keepItemsOnce=true;enterBattle()},onError:()=>pbLocalActions(true,prepare)});
    pbLocalActions(!online);
  };
  prepare();
}
// MP14: shared visual roulette. The caller supplies already selected items and map.
function pbAnimate(finalItems,finalMap,onComplete,gate=()=>Promise.resolve(true)){
  const tk=pbToken,T=PB_TIMING;pbBuildItemSlots();
  prebattle.classList.remove('hidden');fbUiWake();prebattle.classList.remove('go');pbCount.classList.remove('show');pbSub.textContent='\u00a0';
  void prebattle.offsetWidth;prebattle.classList.add('go');
  // roleta: 4 casas (2 do jogador 1 + 2 do oponente); cada uma desacelera e trava em um horário
  const cells=[];for(let i=0;i<ITEM_CFG.slots;i++)cells.push({el:pbSlotEls('C',i),final:finalItems[i],pool:(i===0?ITEM_OFF:ITEM_DEF).map(k=>ITEM_KEYS.indexOf(k)),cur:0,state:'wait',timer:0,slot:i,side:'L'});for(const c of cells)c.cur=c.pool[Math.floor(Math.random()*c.pool.length)];   // V135: a casa 1 gira so entre ofensivos e a casa 2 so entre defensivos   // V37: 2 casas só (o sorteio vale para os dois)
  const setIcon=(c,idx)=>{c.cur=idx;c.el.img.src=ITEM_DEFS[ITEM_KEYS[idx]].img};
  for(const c of cells)setIcon(c,c.cur);
    pbBuildMapBox(finalMap);
  const t0=T.intro;   // quando a roleta começa
  pbAt(t0-500,()=>{pbSub.textContent='SORTEANDO: 1 OFENSIVO + 1 DEFENSIVO · OS MESMOS PARA OS DOIS...'},tk);
  pbAt(t0,()=>{
    pbGiro=sndPlay('pb_giro',{loop:true});
    for(const c of cells){c.state='spin';c.timer=setInterval(()=>{if(tk!==pbToken||c.state!=='spin')return;setIcon(c,c.pool[(c.pool.indexOf(c.cur)+1+Math.floor(Math.random()*(c.pool.length-1)))%c.pool.length])},82);pbTimers.push(c.timer)}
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
          let nk;do{nk=c.pool[Math.floor(Math.random()*c.pool.length)]}while(nk===c.cur||(j===steps-2&&ITEM_KEYS[nk]===c.final));
          setIcon(c,nk);pbTick();
        }
      },tk)});
    },tk);
  });
    // V35: roleta do CAMPO DE BATALHA (a 5ª casa): gira entre os mapas, desacelera e trava no sorteado (o resultado já foi decidido pelo gerador combinado)
    {
      const ids=fbMapPool(finalMap),n=ids.length,fin=ids.indexOf(finalMap),box=document.getElementById('pbMapBox'),nameEl=document.getElementById('pbMapName'),ths=[...box.children];
      let cur=Math.floor(Math.random()*n),state='wait',tmr=0;const show=i=>{cur=i;ths.forEach((t,j)=>t.classList.toggle('on',j===i))};show(cur);
      pbAt(t0,()=>{if(n>1){state='spin';tmr=setInterval(()=>{if(tk!==pbToken||state!=='spin')return;show((cur+1)%n)},110);pbTimers.push(tmr)}},tk);
      pbAt(t0+T.decelFirst+ITEM_CFG.slots*T.decelGap,()=>{
        state='decel';clearInterval(tmr);const steps=7,seq=[];let acc=0;for(let j=0;j<steps;j++){acc+=90+Math.pow(j/(steps-1),1.7)*300;seq.push(acc)}const sc=T.decelLen/acc;
        seq.forEach((at,j)=>pbAt(at*sc,()=>{
          if(j===steps-1){show(fin);box.classList.remove('spin');box.classList.add('lock');nameEl.textContent=fbMapFor(finalMap).name;nameEl.classList.add('show');state='done';sndPlay('pb_trava',{rate:.9});if(pbGiro){pbGiro.stop(.05);pbGiro=null}}
          else{show((fin+(steps-1-j))%n);pbTick()}
        },tk));
      },tk);
    }
    const tLast=t0+T.decelFirst+ITEM_CFG.slots*T.decelGap+T.decelLen;   // quando a última casa (o CAMPO) trava
  pbAt(tLast+150,()=>{pbSub.textContent='ITENS SORTEADOS · VALEM PARA OS DOIS!';sndPlay('pb_revela',{})},tk);
  // Gate the countdown on the exact selected arena, without re-rolling either result.
  pbAt(tLast+T.afterLast-350,async()=>{
    if(!await gate()||tk!==pbToken)return;
    pbSub.textContent='PREPARAR...';
    for(let n=T.countSecs;n>=1;n--){
      pbAt(350+(T.countSecs-n)*1000,()=>{prebattle.classList.add('counting');pbCount.classList.add('show');pbCountLbl.style.display='';pbNum.className='pbNum';pbNum.textContent=n;pbNum.style.animation='none';void pbNum.offsetWidth;pbNum.style.animation='';sndPlay('cd_bip',{rate:1+(T.countSecs-n)*.06})},tk);
    }
    const tGo=350+T.countSecs*1000;
    pbAt(tGo,()=>{pbCountLbl.style.display='none';pbNum.className='pbNum ja';pbNum.textContent='JÁ!';pbNum.style.animation='none';void pbNum.offsetWidth;pbNum.style.animation='';sndPlay('cd_ja',{})},tk);
    pbAt(tGo+750,onComplete,tk);
  },tk);
}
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
  if(AUTH.on){authHoldTick();return}   // P09F
  const d=holdState.dir;if(!d)return;
  if(!canAct()||currentSide()!==holdState.side){holdState.dir=0;return}
  const now=performance.now();
  if(now-holdState.t0<HOLD_MS)return;
  const side=holdState.side;
  if(now<walkEnd[side])return;   // passo em andamento
  if(stepsThisTurn>=fbStepCap(side)){if(!holdState.toasted){holdState.toasted=true;showToast('Máximo de '+fbStepCap(side)+' passos por turno')}return}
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
  const cap=AUTH.v2&&AUTH.state?((AUTH.state.players.find(p=>p.slot===AUTH.state.my_slot)?.freeze_turns||0)>0?6:10):fbStepCap(uiSide()),sig=stepsThisTurn+'/'+cap;if(lastPips===sig)return;lastPips=sig;
  const left=Math.max(0,cap-stepsThisTurn);
  for(const id of ['mPips','dPips']){const el=document.getElementById(id);if(!el)continue;if(el.children.length!==MAX_STEPS)el.innerHTML='<i></i>'.repeat(MAX_STEPS);[...el.children].forEach((c,k)=>c.classList.toggle('on',k<left))}
  const l=document.getElementById('stepsLabel');if(l)l.textContent=stepsThisTurn+'/'+cap;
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
  build:'V150-MP13',
  ver:'V149'                                               // os dois aparelhos precisam estar na mesma versão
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
function olOnlyLobby(){try{chClose();rkHide()}catch(_){}modeScreen.classList.add('hidden');selection.classList.add('hidden');prebattle.classList.add('hidden');$o('selLeave').style.display='none';$o('onlineLobby').classList.remove('hidden')}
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
  Object.assign(NET,{ranked:false,rkSeq:0,peerUid:'',code,host,auto:!!auto,role:host?'host':'guest',state:'connecting',seq:0,exp:1,q:[],started:false,hadPeer:false,myHero:'',peerHero:'',resBuf:{},joinTs:Date.now(),desync:0});
  online=true;mySide=host?'player':'enemy';
  olStatus('Conectando ao servidor...');$o('olCreate').disabled=true;$o('olJoin').disabled=true;
  return netLoadLib().then(()=>{
    const sb=window.supabase.createClient(NET_CFG.url,NET_CFG.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'fb-room'}});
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
  selectionPhase='online';selectTitle.textContent='PREPARANDO A BATALHA';selectSub.textContent=NET.myHero?'Aguardando o oponente escolher...':'Seu oponente também está escolhendo.';
  $o('selLeave').style.display='';
}
function onlinePickHero(h){
  if(NET.myHero||!NET.hadPeer)return;
  NET.myHero=h;NET.myMp=heroMp(h);netSendRaw({t:'hero',h,fr:PROG.frame||'',pl:myPilot(),mp:NET.myMp,rx:PROG.xp|0,uid:(ACC.user&&ACC.user.id)||''});
  selectTitle.textContent='AGUARDANDO O OPONENTE...';selectSub.textContent='Sua montaria: '+heroDisp(h)+'. Esperando o outro jogador.';
  netMaybeStart();
}
function netMaybeStart(){
  if(!NET.host||NET.started||!NET.myHero||!NET.peerHero)return;
  const seed=(Math.floor(Math.random()*2147483646)+1);NET.started=true;
  netSendRaw({t:'go',seed,hh:NET.myHero,gh:NET.peerHero});netStart(seed,NET.myHero,NET.peerHero);
}
function netStart(seed,hh,gh){
  netLog('partida: '+hh+' x '+gh+' semente '+seed);
  online=true;mySide=NET.host?'player':'enemy';hero=hh;enemyHero=gh;MASTERY_MP=NET.host?{player:clampMp(NET.myMp),enemy:clampMp(NET.peerMp)}:{player:clampMp(NET.peerMp),enemy:clampMp(NET.myMp)};netLog('maestria: J1 '+MASTERY_MP.player+' | J2 '+MASTERY_MP.enemy);PIL[mySide]=myPilot();PIL[mySide==='player'?'enemy':'player']=NET.peerPilot==='f'?'f':'m';gameRng=mulberry32(seed);wind=.8;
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
  if(p.t==='hero'){NET.peerHero=p.h;NET.peerPilot=p.pl==='f'?'f':'m';NET.peerFrame=p.fr||'';NET.peerUid=(typeof p.uid==='string'&&/^[0-9a-fA-F-]{36}$/.test(p.uid))?p.uid.toLowerCase():'';NET.peerMp=clampMp(p.mp);NET.peerXp=(typeof p.rx==='number'&&isFinite(p.rx))?Math.max(0,p.rx|0):null;netMaybeStart();return}
  if(p.t==='go'){if(!NET.host&&(!NET.started||endShown)){NET.started=true;if(endShown)rmGo(p.seed,p.hh,p.gh);else netStart(p.seed,p.hh,p.gh)}return}
  if(p.t==='bye'){if(NET.hadPeer){NET.hadPeer=false;netPeerLeft()}return}
  if(p.t==='emo'){if(CHAT_MUTE)return;const nw=performance.now();if(online&&!game.classList.contains('hidden')&&!gameOver&&nw-emoLastRecv>400){emoLastRecv=nw;showEmoji(mySide==='player'?'enemy':'player',p.k)}return}   // V36: emoji do oponente (fora da fila de ações: vale em qualquer turno)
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
      case 'res':if((shot&&shot.tn===m.tn)||(bombRun&&bombRun.tn===m.tn)||(stormRun&&stormRun.tn===m.tn))NET.resBuf[m.tn]=m;else netCompare(m);break;
    }
  }catch(e){netLog('erro ao aplicar '+m.t+': '+(e&&e.message))}
  NET.applying=false;
}
function netShotDone(shooter,tn){   // chamado no fim de cada tiro
  if(!online)return;
  if(shooter===mySide)netAct({t:'res',php:php,ehp:ehp,h1:hpR.player,h2:hpR.enemy,e1:en.player,e2:en.enemy,p1:poisonLeft.player,p2:poisonLeft.enemy,px:px,ex:ex,cr:craters.length,mp:curMapId,pl:platforms.map(p=>p.dead?0:p.solid).join(',')});
  else{const b=NET.resBuf[tn];if(b){delete NET.resBuf[tn];netCompare(b)}}
}
function netCompare(m){
  const bad=[];
  if(m.php!==php)bad.push('vida J1 '+m.php+' x '+php);if(m.ehp!==ehp)bad.push('vida J2 '+m.ehp+' x '+ehp);if(m.h1!==undefined&&m.h1!==hpR.player)bad.push('HP J1 '+m.h1+' x '+hpR.player);if(m.h2!==undefined&&m.h2!==hpR.enemy)bad.push('HP J2 '+m.h2+' x '+hpR.enemy);if(m.e1!==undefined&&(m.e1!==en.player||m.e2!==en.enemy))bad.push('energia '+m.e1+'/'+m.e2+' x '+en.player+'/'+en.enemy);if(m.p1!==undefined&&(m.p1!==poisonLeft.player||m.p2!==poisonLeft.enemy))bad.push('veneno '+m.p1+'/'+m.p2+' x '+poisonLeft.player+'/'+poisonLeft.enemy);
  if(Math.abs(m.px-px)>.5)bad.push('posição J1 '+m.px+' x '+px);if(Math.abs(m.ex-ex)>.5)bad.push('posição J2 '+m.ex+' x '+ex);if(m.cr!==craters.length)bad.push('crateras '+m.cr+' x '+craters.length);if(m.mp!==curMapId)bad.push('mapa '+m.mp+' x '+curMapId);if(m.pl!==platforms.map(p=>p.dead?0:p.solid).join(','))bad.push('plataformas/pilar');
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
const Q_SEARCH_MS=60000;   // V129: tempo MÁXIMO da busca automática por adversário (a contagem começa no clique em JOGAR ONLINE e inclui a conexão)
const Q={sb:null,ch:null,id:'',t:0,st:'off',seen:{},partner:'',offerTo:'',code:'',timer:0,tick:0,hb:0,note:'',noteUntil:0,deadline:0,cd:0,retry:0,conn:false,ranked:false,pts:0};   // st: off | connecting | seeking | offered | accepted | V139/V140: ranked = fila ranqueada (canal proprio) | pts = meus PONTOS enviados aos outros
const Q_HB_MS=4000,Q_LIVE_MS=11000,Q_OFFER_MS=2000,Q_ACCEPT_MS=4500;
const RK={data:null,top:null,tab:'rank',view:'general',mode:'1v1',from:false,back:'lobby',loading:false,topLoading:false,cur:null,msg:''};   // V140: estado do Ranqueado (view: general | league | back: sel | lobby)
function qBefore(t1,i1,t2,i2){return t1<t2||(t1===t2&&i1<i2)}
function qQuiet(fn){try{const p=fn();if(p&&p.catch)p.catch(()=>{})}catch(_){}}
function olShowAuto(msg,err){
  $o('olAuto').classList.remove('hidden');$o('olMenu').classList.add('hidden');$o('olRoom').classList.add('hidden');
  $o('olSpin').style.display=err?'none':'';$o('olQN').style.display=err?'none':'';$o('olRetry').style.display=err?'':'none';
  $o('olBack').textContent=err?'\u2190 VOLTAR':'\u2190 CANCELAR BUSCA';olStatus(msg,err);
}
function qCdStop(){clearInterval(Q.cd);Q.cd=0;Q.deadline=0;const e=$o('olCD');if(e){e.innerHTML='';e.classList.remove('low')}}
function qCdTick(){   // V129: atualiza o contador a cada 0,25 s; ao zerar, encerra a busca
  if(!Q.deadline)return;const left=Math.max(0,Q.deadline-Date.now()),sec=Math.ceil(left/1000),e=$o('olCD');
  if(e){e.classList.toggle('low',sec<=10);e.innerHTML='<b>'+sec+' s</b><small>tempo restante da busca</small>'}
  if(left<=0)qTimeout();
}
function qTimeout(){   // V129: 60 s sem pareamento: sai do canal (remove você da fila e evita solicitações abertas) e oferece nova busca
  if(Q.st==='off'||Q.st==='accepted')return;
  const sc=Math.round(Q_SEARCH_MS/1000);netLog('fila: tempo limite de '+sc+' s ('+(Q.conn?'conectado, sem adversario':'sem conseguir conectar')+')');
  qFail(Q.conn?('Nenhum oponente encontrado em '+sc+' segundos. Toque em BUSCAR DE NOVO ou jogue com um amigo.'):('N\u00e3o foi poss\u00edvel conectar ao servidor online em '+sc+' segundos. Verifique a internet e toque em BUSCAR DE NOVO.'));
}
function qStop(keepMs){
  qCdStop();clearTimeout(Q.timer);clearTimeout(Q.retry);Q.retry=0;clearInterval(Q.tick);clearInterval(Q.hb);Q.tick=0;Q.hb=0;
  const ch=Q.ch,sb=Q.sb;Q.ch=null;Q.sb=null;Q.st='off';Q.seen={};Q.partner='';Q.offerTo='';
  if(ch){qQuiet(()=>ch.untrack());setTimeout(()=>{qQuiet(()=>ch.unsubscribe());qQuiet(()=>sb&&sb.removeChannel(ch))},keepMs||60)}
}
function qFail(msg){qStop();olShowAuto(msg,true)}
function qOpen(me,n){   // V130: abre o canal da fila. Se o servidor demorar (TIMED_OUT) ou der erro AO CONECTAR, tenta de novo até o fim dos 60 s (antes: desistia na 1ª falha)
  if(Q.st!=='connecting'||Q.id!==me)return;
  const sb=window.supabase.createClient(NET_CFG.url,NET_CFG.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'fb-queue'}});
  const ch=sb.channel('fq'+(Q.ranked?'r':'')+'-'+NET_CFG.ver,{config:{broadcast:{ack:true,self:false},presence:{key:Q.id}}});
  Q.sb=sb;Q.ch=ch;
  ch.on('broadcast',{event:'q'},m=>qRecv(m&&m.payload));
  ch.on('presence',{event:'sync'},qEval);
  ch.subscribe(st=>{
    if(Q.ch!==ch)return;
    if(st==='SUBSCRIBED'){
      Q.conn=true;Q.st='seeking';qQuiet(()=>ch.track({id:Q.id,t:Q.t,ver:NET_CFG.ver,pts:Q.pts|0}));
      olStatus(Q.note&&performance.now()<Q.noteUntil?Q.note:'Procurando oponente...');
      Q.tick=setInterval(qEval,1000);Q.hb=setInterval(()=>qSend({t:'hb'}),Q_HB_MS);qEval();
    }else if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'){
      netLog('fila: '+st+' ao conectar (tentativa '+n+')');
      if(Q.st==='connecting'){   // ainda conectando: fecha este canal; o relógio de 60 s é quem decide quando desistir
        Q.ch=null;Q.sb=null;qQuiet(()=>ch.unsubscribe());qQuiet(()=>sb.removeChannel(ch));
        if(Q.deadline-Date.now()>3000){olStatus('O servidor demorou a responder. Tentando de novo... (tentativa '+(n+1)+')');clearTimeout(Q.retry);Q.retry=setTimeout(()=>qOpen(me,n+1),Math.min(1500*n,5000))}
        // se sobram menos de 3 s, não vale abrir outro canal: o relógio encerra com a mensagem do limite
      }else{qFail('N\u00e3o foi poss\u00edvel conectar ao servidor online ('+st+'). Verifique a internet e tente de novo.')}
    }
  });
}
function qStart(msg){
  qStop();NET.auto=false;
  Q.id=Math.random().toString(36).slice(2,10);Q.t=Date.now();Q.st='connecting';Q.seen={};
  Q.deadline=Date.now()+Q_SEARCH_MS;qCdTick();Q.cd=setInterval(qCdTick,250);   // V129: relógio de 60 s da busca
  online=true;mySide='player';gameRng=Math.random;
  Q.note=msg||'';Q.noteUntil=performance.now()+6000;   // aviso (ex.: "O oponente saiu") fica visível por 6 s
  olShowAuto(msg||'Conectando ao servidor...');
  const me=Q.id;Q.conn=false;
  netLoadLib().then(()=>qOpen(me,1)).catch(()=>{if(Q.id===me&&Q.st==='connecting')qFail('N\u00e3o foi poss\u00edvel carregar o servi\u00e7o online. Verifique a internet.')});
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
    if(id===Q.id){L.push({id,t:Q.t,pts:Q.pts|0});continue}
    if(Q.seen[id]===undefined)Q.seen[id]=now;
    if(now-Q.seen[id]<Q_LIVE_MS)L.push({id,t:m.t||0,pts:m.pts|0});
  }
  L.sort((a,b)=>(a.t-b.t)||(a.id<b.id?-1:a.id>b.id?1:0));return L;
}
function qEval(){
  if(!Q.ch||Q.st==='off'||Q.st==='connecting')return;
  if(Q.note&&performance.now()>=Q.noteUntil){Q.note='';if(Q.st==='seeking'||Q.st==='offered')olStatus('Procurando oponente...')}
  const L=qList(),others=L.length-1,el=$o('olQN');
  if(el)el.textContent=others>0?('Outros jogadores na fila: '+others+' \u00b7 pareando...'):'Ningu\u00e9m na fila ainda. Quando outro jogador clicar em JOGAR ONLINE, voc\u00eas ser\u00e3o pareados.';
  if(Q.ranked&&el)el.textContent=others>0?('Jogadores na fila ranqueada: '+others+' \u00b7 buscando pontos próximos (±'+rkWinPts(Q.t)+')...'):'Ninguém na fila ranqueada ainda. Quando outro jogador buscar partida ranqueada, vocês serão pareados.';
  if(Q.st==='seeking'&&L.length>=2){if(Q.ranked){const c=rkPick(L);if(c)qOffer(c)}else if(L[0].id===Q.id)qOffer(L[1])}   // V139: ranqueada = convida o ELO mais proximo dentro da janela; casual = como antes
}
// V140: janela de PONTOS da busca ranqueada: 120 (uma divisao) + 20 por segundo de espera, maximo 1200 (a busca dura no maximo 60 s).
// Quem esta ha mais tempo na fila convida, entre os que entraram depois, o de pontos mais proximos dentro da janela.
function rkWinPts(t0){const s=Math.max(0,(Date.now()-(t0||Date.now()))/1000);return Math.min(1200,Math.round(120+20*s))}
function rkPick(L){
  const me=L.find(x=>x.id===Q.id);if(!me)return null;let best=null,bd=1e9;
  for(const o of L){if(o.id===Q.id||!qBefore(me.t,me.id,o.t,o.id))continue;
    const d=Math.abs((o.pts|0)-(me.pts|0));if(d<=rkWinPts(me.t)&&d<bd){bd=d;best=o}}
  return best}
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
  qStop(keepMs);olShowAuto('Oponente encontrado! Conectando...');netConnect(code,host,true);NET.ranked=!!Q.ranked;NET.rkSeq=0;   // V139: esta partida e ranqueada?
}

// ---------- botões do lobby ----------
$o('olCreate').addEventListener('click',()=>{qStop();olStatus('');window.fbV2Friend('create')});
$o('olJoin').addEventListener('click',()=>{
  const c=($o('olCode').value||'').trim().toUpperCase();
  if(!/^[A-F0-9]{8}$/.test(c)){olStatus('Digite o código V2 de 8 caracteres.',true);return}
  qStop();olStatus('');window.fbV2Friend('join',c);
});
$o('olCode').addEventListener('keydown',e=>{if(e.key==='Enter')$o('olJoin').click()});
$o('olCode').addEventListener('input',e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'')});
$o('olCopy').addEventListener('click',()=>{
  const link=location.origin+location.pathname+'?sala='+NET.code;
  const ok=()=>olStatus('Link copiado! Mande para o seu amigo.');
  try{navigator.clipboard.writeText(link).then(ok,()=>window.prompt('Copie o link:',link))}catch(_){window.prompt('Copie o link:',link)}
});
$o('olBack').addEventListener('click',()=>{if(window.fbV2CancelSearch?.())return;qStop();NET.auto=false;netTeardown(false);online=false;mySide='player';gameRng=Math.random;$o('onlineLobby').classList.add('hidden');chBackTo()});   // V136: volta para a tela CASUAL (se veio dela)
$o('selLeave').addEventListener('click',e=>{e.preventDefault();backSelect()});
$o('olToFriend').addEventListener('click',()=>{qStop();if(window.fbV2CancelSearch?.())return;olShowMenu('')});          // V34: jogar com amigo (c\u00f3digo)
$o('olToAuto').addEventListener('click',()=>{qStart()});                           // volta para a busca autom\u00e1tica
$o('olRetry').addEventListener('click',()=>{qStart()});
// entrar direto pelo link (?sala=CODIGO)
try{const q=new URLSearchParams(location.search).get('sala');if(q&&/^[A-Za-z0-9]{4,8}$/.test(q)){setTimeout(()=>{chStart('friend');$o('olCode').value=q.toUpperCase();$o('olJoin').click()},60)}}catch(_){}

// ===================================================================================================================
// V43: RESUMO DO ESPECIAL nos cards da seleção. Os números vêm das mesmas constantes do jogo (se você mudar o dano, o card acompanha).
// ===================================================================================================================
// ===================================================================================================================
// V44: HUD PARA 4. O topo tem 2 "times" (esquerda e direita). Cada time pode mostrar 1 ou 2 cartões (hudLayout).
// Cartões extras: ids hudP2* e hudE2*. Para preencher: hudCardSet('hudP2',{name,hp,hpMax,av,active,dead}).
// ===================================================================================================================
function hudMakeExtra(team,pre,enemy){
  const c=document.createElement('div');c.className='hudCard hudCard2'+(enemy?' enemy':'');c.id=pre+'Card';
  c.innerHTML='<div class="hudAv"><img id="'+pre+'Av" alt=""></div><div class="hudInfo"><div class="hudLine"><b id="'+pre+'Name">J</b><span id="'+pre+'hp">100</span></div><div class="hudBar"><div id="'+pre+'Fill" class="hudFill" style="width:100%"></div></div><div class="fbEn" id="'+pre+'En"><i></i></div></div>';
  team.appendChild(c);return c;
}
const hudTeamP=document.getElementById('hudTeamP'),hudTeamE=document.getElementById('hudTeamE');
hudMakeExtra(hudTeamP,'hudP2',false);hudMakeExtra(hudTeamE,'hudE2',true);
function hudCardSet(pre,d){
  const g=id=>document.getElementById(pre+id);if(!g('Name'))return;
  const hpMax=d.hpMax||100;
  if(d.name!==undefined)g('Name').textContent=d.name;
  if(d.hp!==undefined){g('hp').textContent=Math.max(0,Math.round(d.hp));g('Fill').style.width=Math.max(0,Math.min(100,d.hp/hpMax*100))+'%'}
  if(d.energy!==undefined&&g('En')){const e=Math.max(0,Math.min(100,d.energy));g('En').firstChild.style.width=e+'%';g('En').classList.toggle('full',e>=100)}   // V117: energia 0-100 (barra abaixo da vida)
  if(d.av!==undefined)g('Av').src=d.av;
  const card=document.getElementById(pre+'Card')||g('Name').closest('.hudCard');
  if(card){if(d.active!==undefined)card.classList.toggle('active',!!d.active);if(d.dead!==undefined)card.classList.toggle('dead',!!d.dead)}
}
function hudLayout(nLeft,nRight){hudTeamP.classList.toggle('duo',nLeft>1);hudTeamE.classList.toggle('duo',nRight>1)}   // 1 = como hoje | 2 = dois cartões lado a lado

// ===================================================================================================================
// TELA DE ABERTURA em camadas: fundo e pilotos, emblema (imagens/abertura_emblema.png) e logotipo em curvas (SVG); partículas, dicas, barra de carregamento e "TOQUE PARA COMEÇAR".
// O toque libera o áudio do navegador (a música do menu começa aqui).
// ===================================================================================================================
const ABERTURA_TELA_CHEIA=false,ABERTURA_MIN_MS=1500,ABERTURA_INTRO_MS=3900,ABERTURA_AUTO_AVANCA=true,ABERTURA_AUTO_MS=1400;   // V102: AUTO_AVANCA = com o toque inicial (que libera a musica) a abertura segue sozinha para o menu AUTO_MS depois do fim da entrada; false = pede outro toque no fim   // INTRO_MS = duração da entrada (o "toque para começar" aparece depois dela; tocar antes, com tudo carregado, já começa)   // ABERTURA_TELA_CHEIA=true: no celular, o toque também pede tela cheia e horizontal
const SPLASH_PRELOAD=["imagens/abertura_fundo.jpg","imagens/abertura_emblema.png","imagens/abertura_piloto_m.png","imagens/abertura_piloto_f.png","imagens/avatar_piloto_m.png","imagens/avatar_piloto_f.png","imagens/piloto_m_corpo.png","imagens/piloto_f_corpo.png","imagens/lapide.png","imagens/cenario_kaelen_largo.jpg","imagens/cenario_ceu_lyra_largo.jpg","imagens/cenario_caverna_largo.jpg","imagens/cenario_selva_largo.jpg","imagens/dolmen_obstaculo.png","imagens/pilar_kaelen.png","imagens/piso_caverna.png","imagens/piso_ceu_lyra.png","imagens/piso_kaelen.png","imagens/piso_selva.png","imagens/emoji_risada.png","imagens/ic_mira.png","imagens/ic_normal_kaelen.png","imagens/ic_especial_kaelen.png","imagens/item_bomba.png","imagens/item_chip_ataque.png","imagens/item_chip_defesa.png","imagens/item_escudo.png","imagens/item_kit_socorro.png","imagens/proj_missil.png","imagens/proj_missil_grande.png","imagens/proj_dolmen_pedra.png","imagens/proj_dolmen_rocha.png","imagens/proj_vespera_ferrao.png","imagens/proj_vespera_especial.png","imagens/seu_turno_centrado.png","imagens/proj_zephyron_plasma.png","imagens/proj_zephyron_especial.png","imagens/ic_normal_zephyron.png","imagens/ic_especial_zephyron.png","imagens/modular/ignarok_v01_atlas.png","imagens/modular/pilotos_v01_atlas.png","imagens/modular/cards/ignarok_m.png","imagens/modular/cards/ignarok_f.png","imagens/modular/cards/ignarok_solo.png","imagens/modular/lithorn_v01_atlas.png","imagens/modular/cards/lithorn_m.png","imagens/modular/cards/lithorn_f.png","imagens/modular/cards/lithorn_solo.png","imagens/modular/venex_v01_atlas.png","imagens/modular/cards/venex_m.png","imagens/modular/cards/venex_f.png","imagens/modular/cards/venex_solo.png","imagens/modular/zephy_v01_atlas.png","imagens/modular/cards/zephy_m.png","imagens/modular/cards/zephy_f.png","imagens/modular/cards/zephy_solo.png","imagens/modular/cryon_v01_atlas.png","imagens/modular/cards/cryon_m.png","imagens/modular/cards/cryon_f.png","imagens/modular/cards/cryon_solo.png"];
(function(){
  const sp=document.getElementById('splash');if(!sp)return;
  const q=new URLSearchParams(location.search);
  if(q.get('sala')||q.has('pular')){sp.style.display='none';return}      // link de sala e ?pular: sem abertura
  const $=id=>document.getElementById(id);
  const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches,touch=matchMedia('(pointer:coarse)').matches;
  $('abVer').textContent=NET_CFG.build;$('abCredVer').textContent=NET_CFG.build;
  const fill=$('abBarFill'),tx=$('abLoadTx'),tap=$('abTap'),tipEl=$('abTip'),cred=$('abCred'),bg=$('abBg'),lg=$('abLogo');
  tap.textContent=touch?'TOQUE PARA COMEÇAR':'CLIQUE PARA COMEÇAR';
  // ----- créditos -----
  $('abCredBtn').addEventListener('click',e=>{e.stopPropagation();cred.classList.add('show')});
  cred.addEventListener('click',e=>{e.stopPropagation();if(e.target===cred||e.target.closest('button'))cred.classList.remove('show')});
  // ----- V100: botao de musica da abertura (liga/desliga a musica do menu) -----
  const abSnd=$('abSnd'),ICON_ON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 8.6a5 5 0 0 1 0 6.8"/><path d="M19.2 6a8.6 8.6 0 0 1 0 12"/></svg>',ICON_OFF='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg>';
  const abSndUi=()=>{const on=!!SNDCFG.music;abSnd.innerHTML=on?ICON_ON:ICON_OFF;abSnd.setAttribute('aria-pressed',on?'true':'false')};
  abSnd.addEventListener('click',e=>{e.stopPropagation();SNDCFG.music=!SNDCFG.music;if(SNDCFG.music&&SNDCFG.musicVol<.02)SNDCFG.musicVol=.6;sndApply();abSndUi()});
  abSndUi();
  // ----- V102: a MUSICA precisa tocar DURANTE a abertura. Os navegadores so liberam o som depois do 1o toque: se o autoplay for bloqueado,
  // a abertura espera 1 toque (TOQUE PARA COMEÇAR) e so entao entra com a musica; se o navegador/app deixar tocar sozinho (ou a musica estiver desligada), nao pede toque. -----
  let gated=false,gateDone=false,gateOpen=()=>{};const gateP=new Promise(r=>{gateOpen=r});
  const tryAuto=()=>new Promise(res=>{const a=MUS.el.intro;if(!SNDCFG.music||!a){res(true);return}let to=setTimeout(()=>res(true),1500);   // o bloqueio de autoplay rejeita NA HORA; se nada rejeitou em 1,5 s o arquivo so esta carregando (libera, sem pedir toque a toa)
    try{const p=a.play();if(p&&p.then)p.then(()=>{clearTimeout(to);res(true)}).catch(()=>{clearTimeout(to);res(false)});else{clearTimeout(to);res(!a.paused)}}catch(_){clearTimeout(to);res(false)}});
  const openGate=()=>{if(!gated||gateDone)return;gateDone=true;sp.classList.remove('gate');try{sndUnlock();musSync()}catch(_){}gateOpen()};
  tryAuto().then(ok=>{if(ok){gateOpen();return}gated=true;sp.classList.add('gate','gated')});
  // ----- carregamento real (mesma lista de arquivos de antes) -----
  let ready=false,done=false,skipped=false,raf=0,introT0=0,introEnd=Infinity;
  const t0=performance.now(),total=ASSETS.length+SPLASH_PRELOAD.length;let n=0;
  const tick=()=>{n++;const p=Math.min(1,n/total);fill.style.width=(p*100).toFixed(0)+'%';tx.textContent='CARREGANDO... '+(p*100).toFixed(0)+'%'};
  assetsPromise=Promise.all(ASSETS.map(a=>loadImageAsset(...a).then(r=>{tick();return r}))).then(()=>{assetsReady=assetFailures.length===0;return assetsReady});
  const extra=SPLASH_PRELOAD.map(u=>new Promise(res=>{const im=new Image();im.onload=im.onerror=()=>{tick();res()};im.src=u}));
  const schedTap=()=>{if(!ready||!introT0)return;setTimeout(()=>{if(done)return;if(ABERTURA_AUTO_AVANCA&&gated){setTimeout(()=>{if(!done)go()},ABERTURA_AUTO_MS)}else sp.classList.add('tap')},Math.max(0,introEnd-performance.now())+30)};
  const finish=()=>{if(ready)return;ready=true;fill.style.width='100%';sp.classList.add('ready');schedTap()};
  Promise.all([assetsPromise,...extra]).then(()=>setTimeout(finish,Math.max(0,ABERTURA_MIN_MS-(performance.now()-t0))));
  setTimeout(finish,15000);   // rede lenta: libera o toque mesmo assim (o jogo avisa se faltar alguma imagem)
  // ----- dicas (todas conferidas com as regras do jogo) -----
  const TIPS=['Puxe para trás em qualquer ponto da tela, como um estilingue: a direção dá o ângulo e o tamanho dá a força.',
    'Tiros que sobem mais alto causam mais dano: até o dobro.',
    'A cada turno o especial ganha 1 carga. Com 3 cargas você solta o especial.',
    'A névoa do Venex cobra o dano ao fim do seu turno: saia da área antes de passar a vez.',
    'O escudo bloqueia um golpe inteiro. Guarde-o para o especial do oponente.',
    'Cuidado com os buracos: cair no vazio encerra a partida na hora.',
    'O Lithorn é o mais lento, mas é quase impossível de derrubar.'];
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
  // ----- V100: pilotos da abertura (pulinho ao toque, pulos aleatorios e comemoracao do logotipo) -----
  const pilots=[...sp.querySelectorAll('.abP')];let nextHop=Infinity;
  const sparkle=(x,y,n)=>{if(reduce||skipped)return;for(let i=0;i<n;i++){const a=Math.random()*6.283,v=1.4+Math.random()*4.6;P.push({k:'s',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-1.1,r:1+Math.random()*2.2,l:0,max:26+Math.random()*34,c:Math.random()<.65?'255,214,120':'140,236,255'})}};
  const hop=(h,fx)=>{const j=h.querySelector('.abHj');if(!j)return;j.classList.remove('hop');void j.offsetWidth;j.classList.add('hop');if(fx){const r=h.getBoundingClientRect();sparkle(r.left+r.width/2,r.top+r.height*.4,22)}};
  const pilotAt=(x,y)=>{for(const h of pilots){if(!h.classList.contains('in'))continue;const r=h.getBoundingClientRect();if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)return h}return null};
  const celebrate=()=>{if(done)return;pilots.forEach((h,i)=>setTimeout(()=>hop(h,true),i*90));const r=lg.getBoundingClientRect();sparkle(r.left+r.width/2,r.top+r.height*.55,46)};
  const hopT=setInterval(()=>{if(done){clearInterval(hopT);return}if(!ready||reduce||lite)return;const t=performance.now();if(nextHop===Infinity){nextHop=t+900;return}if(t<nextHop)return;const on=pilots.filter(h=>h.classList.contains('in'));if(on.length)hop(on[(Math.random()*on.length)|0],false);nextHop=t+1800+Math.random()*1400},400);
  // ----- linha do tempo da entrada -----
  const loadP=u=>new Promise(res=>{const i=new Image();i.onload=i.onerror=()=>res();i.src=u});
  const introGo=gateP.then(()=>Promise.race([Promise.all([loadP('imagens/abertura_fundo.jpg'),loadP('imagens/abertura_emblema.png')]),new Promise(r=>setTimeout(r,3000))])).then(()=>{
    introT0=performance.now();introEnd=introT0+(reduce?900:ABERTURA_INTRO_MS);sp.classList.add('play');schedTap();
    if(!reduce){setTimeout(burst,1700);setTimeout(celebrate,3300)}});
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
    try{pilots.forEach((h,i)=>setTimeout(()=>hop(h,true),i*70))}catch(_){}
    if(ABERTURA_TELA_CHEIA&&touch){try{const el=document.documentElement;(el.requestFullscreen||el.webkitRequestFullscreen||(()=>{})).call(el)}catch(_){}try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})}catch(_){}}
    bg.style.transform='';lg.style.transform='';hp.forEach(el=>el.style.transform='');
    sp.classList.add('out');cancelAnimationFrame(raf);clearInterval(tipT);
    setTimeout(()=>{sp.style.display='none';window.removeEventListener('resize',size)},780);   // o 'clique' do mesmo toque não pode cair num botão do menu que está embaixo: a abertura segura o toque até sumir
  }
  sp.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('.abNoGo'))return;if(gated&&!gateDone){openGate();return}const ph=pilotAt(e.clientX,e.clientY);if(ph){hop(ph,true);if(!ready)return}if(!ready&&!done)skipIntro();go(e)});
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&cred.classList.contains('show')){cred.classList.remove('show');return}if(gated&&!gateDone&&e.key!=='Tab'&&e.key!=='Escape'){openGate();return}if(!done&&ready&&e.key!=='Tab')go(e)});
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
// V46 · BLOCO 3 — ANIMAÇÕES DOS ATAQUES PADRÕES (cada montaria tem a sua)
//   Ignarok: míssil com chama e fumaça · explosão com bola de fogo, onda, faíscas e estilhaços
//   Lithorn: pedra que gira soltando poeira e pedriscos · impacto com anel de poeira, fragmentos de rocha e nuvem
// ===================================================================================================================
const nfxEo=u=>1-Math.pow(1-Math.min(1,Math.max(0,u)),3);
// COM04B: profile lookup uses the explicit visual identity, not the legacy physics alias.
function fbVfxHas(name){return !!globalThis.FrontlineVFX?.has(name)}
function fbVfxHero(actual,legacy){return fbVfxHas(actual)?actual:legacy}
function fbVfxCall(method,...args){try{return globalThis.FrontlineVFX?.[method]?.(...args)}catch(e){logErr('vfx-'+method,e);return false}}
function fbVfxOverlay(g,now){
  if(!globalThis.FrontlineVFX||!g)return;
  fbVfxCall('draw',g,now);
  for(const sd of ['player','enemy']){
    if(fbFreeze[sd]>0&&hpR[sd]>0&&fellSide!==sd&&!DEFS[sd]){
      const x=visPos[sd];if(Number.isFinite(x))fbVfxCall('slow','Cryon',g,x,ground(x),now)
    }
  }
  if(shot||gameOver||turnIntro||turnFired)return;
  const sd=turn==='enemy'?'enemy':'player',local=online?sd===mySide:sd==='player',aiAim=!online&&sd==='enemy'&&status.textContent==='IA mirando...';
  if(!(local&&(aimPanel||charging)||aiAim))return;
  const h=fbBalanceHero(sd);if(!fbVfxHas(h))return;
  const x=sd==='player'?px:ex,fd=aiAim?enemyFacing:aimDir[sd],mz=muzzle(sd,fd,x,false),rel=aiAim?aiAngle:+angle.value,a=launchAngle(rel,combatTilt(sd,x),fd)*Math.PI/180,dir=Math.atan2(-Math.sin(a),fd*Math.cos(a));
  fbVfxCall('charge',h,g,mz.x,mz.y,dir,aiAim?(aiStrength-1.8)/.078:power,attackMode==='special',now)
}
function nfxTrailEmit(s){
  const spc=!!(s&&s.attack==='special');   // V62: os especiais também têm rastro (mais intenso e com o estilo de cada herói)
  if(!s||(s.attack!=='normal'&&!spc)||!fxCx)return;
  if(fbVfxCall('trail',s,performance.now()))return;
  if(PERF.k<1&&Math.random()>PERF.k+.15)return;
  if(s.slowDiv>1&&(s.sa||0)%2)return;   // em câmera lenta solta menos partículas
  const now=performance.now(),X=s.rx!==undefined?s.rx:s.x,Y=s.ry!==undefined?s.ry:s.y,R=Math.random,S=CHAR_SCALE,h=s.hero;
  const sp=Math.hypot(s.vx,s.vy)||1,ux=s.vx/sp,uy=s.vy/sp,bk=(d,j)=>({x:X-ux*d*S+(R()-.5)*(j||0),y:Y-uy*d*S+(R()-.5)*(j||0)});   // V105: bk faltava aqui (erro a cada quadro no tiro comum da Zephy)
  if(spc){nfxSpecialTrail(s,X,Y,ux,uy,now,R,S);if(nfxP.length>NFX_CAP)nfxP.splice(0,nfxP.length-NFX_CAP);return}
  if(h==='Ignarok'){
    for(let i=0;i<2;i++)nfxP.push({k:'fl',x:X-ux*9*S+(R()-.5)*2,y:Y-uy*9*S+(R()-.5)*2,vx:-ux*.45+(R()-.5)*.5,vy:-uy*.45+(R()-.5)*.5-.08,s:(2.6+R()*2.2)*S*1.5,t:now,l:230+R()*190});
    if(R()<.6)nfxP.push({k:'sm',x:X-ux*11*S,y:Y-uy*11*S,vx:-ux*.2+(R()-.5)*.3,vy:-.22-R()*.28,s:(3+R()*3)*S*1.5,t:now,l:620+R()*520});
    if(R()<.3)nfxP.push({k:'sp',x:X-ux*9*S,y:Y-uy*9*S,vx:-ux*1.2+(R()-.5)*1.3,vy:-uy*1.2+(R()-.5)*1.3,s:1+R()*1.2,t:now,l:200+R()*160,g:.03});
  }else if(h==='Zephy'){   // V99: plasma ciano: brilho e faiscas
    {const b=bk(12,3);nfxP.push({k:'cp',c:'90,215,255',a0:.5,add:true,x:b.x,y:b.y,vx:-ux*.3+(R()-.5)*.3,vy:-uy*.3+(R()-.5)*.3,s:(3.4+R()*2.4)*S*1.5,t:now,l:260+R()*200})}
    if(R()<.5){const b=bk(8);nfxP.push({k:'zs',x:b.x,y:b.y,vx:-ux*1.1+(R()-.5)*1.4,vy:-uy*1.1+(R()-.5)*1.4,s:1+R()*1.2,g:.02,t:now,l:220+R()*180})}
  }else if(h==='Lithorn'){
    if(R()<.7)nfxP.push({k:'du',x:X-ux*6*S,y:Y-uy*6*S,vx:-ux*.25+(R()-.5)*.35,vy:-.1-R()*.2,s:(3+R()*3)*S*1.5,t:now,l:520+R()*420});
    if(R()<.55)nfxP.push({k:'pb',x:X+(R()-.5)*6*S,y:Y+(R()-.5)*6*S,vx:-ux*.4+(R()-.5)*.7,vy:-uy*.4+(R()-.5)*.5,s:(1+R()*1.4)*S*1.6,rot:R()*6.28,vr:(R()-.5)*.5,g:.09,t:now,l:520+R()*380});
    if(R()<.25)nfxP.push({k:'em',x:X,y:Y,vx:-ux*.6+(R()-.5)*.8,vy:-uy*.6+(R()-.5)*.8,s:1.2+R()*1.1,g:.02,t:now,l:260+R()*200});
  }
  if(nfxP.length>NFX_CAP)nfxP.splice(0,nfxP.length-NFX_CAP);
}
function nfxSpecialTrail(s,X,Y,ux,uy,now,R,S){   // V62: percurso dos ESPECIAIS (cada herói tem o seu)
  const h=s.hero,bk=(d,j)=>({x:X-ux*d*S+(R()-.5)*(j||0),y:Y-uy*d*S+(R()-.5)*(j||0)}),bkp=(px,j)=>({x:X-ux*px+(R()-.5)*(j||0),y:Y-uy*px+(R()-.5)*(j||0)});   // bk: d em unidades de desenho | bkp: px de jogo
  if(h==='Ignarok'){   // V65: míssil pesado: o fogo sai da PONTA de trás (o escapamento), não do meio do míssil
    const sp=projectileSpec(s),tail=sp.w*sp.anchor,L=Math.hypot(s.vx,s.vy)||1,n=Math.max(1,Math.min(4,Math.round(L/6)));   // tail = distância (px de jogo) do ponto do projétil até a cauda do desenho | n = sub-passos para preencher o caminho andado no quadro
    for(let j=0;j<n;j++)for(let i=0;i<2;i++){const b=bkp(tail*.9+i*4+L*j/n,4);nfxP.push({k:'fl',x:b.x,y:b.y,vx:-ux*.6+(R()-.5)*.6,vy:-uy*.6+(R()-.5)*.6-.08,s:(4.5+R()*3.5)*S*1.5,t:now,l:300+R()*260})}
    {const b=bkp(tail+6,3);nfxP.push({k:'sm',x:b.x,y:b.y,vx:-ux*.25+(R()-.5)*.4,vy:-.25-R()*.3,s:(6+R()*5)*S*1.5,t:now,l:900+R()*700})}
    if(R()<.7){const b=bkp(tail*.95);nfxP.push({k:'sp',x:b.x,y:b.y,vx:-ux*1.4+(R()-.5)*1.6,vy:-uy*1.4+(R()-.5)*1.6,s:1.4+R()*1.6,t:now,l:240+R()*200,g:.03})}
    if(R()<.4){const b=bkp(tail);nfxP.push({k:'em',x:b.x,y:b.y,vx:-ux*.9+(R()-.5)*1.1,vy:-uy*.9+(R()-.5)*1.1,s:1.6+R()*1.4,g:.04,t:now,l:420+R()*320})}
  }else if(h==='Lithorn'){   // V66: pedra GIRANDO: poeira e pedrinhas (antes: cauda de fogo e brasas)
    const sp=projectileSpec(s),rr=sp.w*.46,ang=(now/170)*(sp.spinK||1)*(s.vx<0?-1:1),dr=(s.vx<0?-1:1);
    const L=Math.hypot(s.vx,s.vy)||1,n=Math.max(1,Math.min(4,Math.round(L/6)));
    const DUST=['168,138,100','150,122,88','132,108,80'],PEB=['#7a746b','#5f5a53','#8a8378','#6b4f35','#a08a68'];
    for(let j=0;j<n;j++){const b=bkp(rr*.55+L*j/n,5);nfxP.push({k:'du',c:DUST[(R()*3)|0],am:1.5,x:b.x,y:b.y,vx:-ux*.35+(R()-.5)*.5,vy:-uy*.35+(R()-.5)*.5-.06,s:(5.5+R()*4.5)*S*1.7,t:now,l:620+R()*480})}
    {const b=bkp(rr*2.2,7);nfxP.push({k:'du',c:DUST[(R()*3)|0],am:1.3,x:b.x,y:b.y,vx:-ux*.2+(R()-.5)*.35,vy:-.1-R()*.2,s:(8+R()*6)*S*1.6,t:now,l:900+R()*650})}
    for(let i=0;i<2;i++)if(R()<.9){const a2=ang+R()*6.28,ca=Math.cos(a2),sa=Math.sin(a2);
      nfxP.push({k:'pb',c:PEB[(R()*5)|0],x:X+ca*rr*.9,y:Y+sa*rr*.9,vx:-ux*.5+ca*.8+(-sa)*.5*dr,vy:-uy*.5+sa*.8+ca*.5*dr,s:(1.3+R()*2)*S*1.7,rot:R()*6.28,vr:(R()-.5)*.5,g:.09,t:now,l:560+R()*420})}
    if(R()<.45){const b=bkp(rr*.8,6);nfxP.push({k:'pb',c:PEB[(R()*5)|0],x:b.x,y:b.y,vx:-ux*.9+(R()-.5)*1.2,vy:-uy*.9+(R()-.5)*1.2-.2,s:(1+R()*1.4)*S*1.7,rot:R()*6.28,vr:(R()-.5)*.6,g:.1,t:now,l:480+R()*360})}
  }else if(h==='Zephy'){   // V99: esfera de tempestade: brilho ciano, faiscas e fagulhas douradas
    const sp=projectileSpec(s),tail=sp.w*sp.anchor*.8;
    {const b=bkp(tail*.5,4);nfxP.push({k:'cp',c:'120,225,255',a0:.55,add:true,x:b.x,y:b.y,vx:-ux*.25+(R()-.5)*.35,vy:-uy*.25+(R()-.5)*.35,s:(6+R()*4)*S*1.5,t:now,l:380+R()*260})}
    for(let i=0;i<2;i++){const b=bkp(tail*(.2+R()*.7),6);nfxP.push({k:'zs',x:b.x,y:b.y,vx:-ux*1.2+(R()-.5)*2,vy:-uy*1.2+(R()-.5)*2,s:1.2+R()*1.6,g:.02,t:now,l:260+R()*220})}
    if(R()<.3){const b=bkp(tail*.3,3);nfxP.push({k:'sp',x:b.x,y:b.y,vx:-ux*.8+(R()-.5)*1.4,vy:-uy*.8+(R()-.5)*1.4,s:1.2+R()*1.2,t:now,l:240+R()*200,g:.03})}
  }else if(h==='Venex'){   // veneno corrosivo: gás verde, gotas ácidas e faíscas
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
    const col={Ignarok:['255,236,170','255,140,40','255,50,10',34,1.7,.9],Lithorn:['210,180,135','160,130,92','90,70,50',30,1.5,.3,1],Venex:['190,255,140','70,215,80','10,110,40',24,1.6,.5,1],Zephy:['215,250,255','90,215,255','20,110,230',26,1.6,.7]}[p.hero];
    if(!col)return;const fl=1+.16*Math.sin(now/42),r=col[3]*S*fl,go_=(p.hero==='Ignarok')?(()=>{const q=projectileSpec(p);return q.w*q.anchor*.9})():col[3]*.3*S,gx=X-ux*go_,gy=Y-uy*go_,gr=cx.createRadialGradient(gx,gy,0,gx,gy,r*col[4]);
    gr.addColorStop(0,'rgba('+col[0]+','+col[5]+')');gr.addColorStop(.4,'rgba('+col[1]+','+col[5]*.6+')');gr.addColorStop(1,'rgba('+col[2]+',0)');
    cx.save();cx.globalCompositeOperation=col[6]?'source-over':'lighter';cx.fillStyle=gr;cx.beginPath();cx.arc(gx,gy,r*col[4],0,6.2832);cx.fill();cx.restore();return;
  }
  if(p.hero==='Ignarok'){
    const fl=1+.18*Math.sin(now/38),r=15*S*fl,gx0=X-ux*11*S,gy0=Y-uy*11*S,gr=cx.createRadialGradient(gx0,gy0,0,gx0,gy0,r*1.7);
    gr.addColorStop(0,'rgba(255,240,190,.95)');gr.addColorStop(.35,'rgba(255,160,50,.7)');gr.addColorStop(1,'rgba(255,60,10,0)');
    cx.save();cx.globalCompositeOperation='lighter';cx.fillStyle=gr;cx.beginPath();cx.arc(gx0,gy0,r*1.7,0,6.2832);cx.fill();cx.restore();
  }else if(p.hero==='Zephy'){   // V99
    const fl=1+.16*Math.sin(now/36),r=13*S*fl,gx0=X-ux*8*S,gy0=Y-uy*8*S,gr=cx.createRadialGradient(gx0,gy0,0,gx0,gy0,r*1.7);
    gr.addColorStop(0,'rgba(225,252,255,.9)');gr.addColorStop(.4,'rgba(90,210,255,.55)');gr.addColorStop(1,'rgba(30,110,255,0)');
    cx.save();cx.globalCompositeOperation='lighter';cx.fillStyle=gr;cx.beginPath();cx.arc(gx0,gy0,r*1.7,0,6.2832);cx.fill();cx.restore();
  }
}
function drawProjFallback(p,sp,X,Y){   // quando o PNG do projétil não carregou: desenho próprio de cada personagem (nunca mais "sem imagem")
  const S=CHAR_SCALE,big=p.attack==='special'?1.7:1,now=performance.now(),a=Math.atan2(p.vy,p.vx);
  cx.save();cx.translate(X,Y);cx.rotate(a);const z=S*big;cx.lineJoin='round';
  if(p.hero==='Ignarok'){
    cx.fillStyle='#4b5361';cx.strokeStyle='#14181f';cx.lineWidth=1.4;cx.beginPath();cx.moveTo(24*z,0);cx.quadraticCurveTo(14*z,-8*z,-14*z,-7*z);cx.lineTo(-16*z,0);cx.lineTo(-14*z,7*z);cx.quadraticCurveTo(14*z,8*z,24*z,0);cx.closePath();cx.fill();cx.stroke();
    cx.fillStyle='#ff9d3a';cx.beginPath();cx.moveTo(24*z,0);cx.quadraticCurveTo(18*z,-5*z,12*z,-5.5*z);cx.lineTo(12*z,5.5*z);cx.quadraticCurveTo(18*z,5*z,24*z,0);cx.closePath();cx.fill();
  }else if(p.hero==='Lithorn'){
    cx.rotate(now/170*(p.vx<0?-1:1)-a);cx.fillStyle='#7b7770';cx.strokeStyle='#26231f';cx.lineWidth=1.4;cx.beginPath();
    [[12,-4],[7,-11],[-4,-12],[-12,-3],[-9,8],[2,12],[11,7]].forEach((q,i)=>i?cx.lineTo(q[0]*z*1.15,q[1]*z*1.15):cx.moveTo(q[0]*z*1.15,q[1]*z*1.15));cx.closePath();cx.fill();cx.stroke();
    cx.fillStyle='rgba(255,255,255,.18)';cx.beginPath();cx.arc(-3*z,-4*z,4*z,0,6.2832);cx.fill();
  }else if(p.hero==='Zephy'){   // V99: esfera de plasma (reserva)
    const g1=cx.createLinearGradient(-30*z,0,6*z,0);g1.addColorStop(0,'rgba(80,200,255,0)');g1.addColorStop(1,'rgba(120,225,255,.85)');
    cx.fillStyle=g1;cx.beginPath();cx.moveTo(-30*z,0);cx.lineTo(0,-7*z);cx.lineTo(0,7*z);cx.closePath();cx.fill();
    const g2=cx.createRadialGradient(0,0,0,0,0,10*z);g2.addColorStop(0,'rgba(255,255,255,1)');g2.addColorStop(.45,'rgba(140,235,255,.95)');g2.addColorStop(1,'rgba(40,150,255,0)');
    cx.fillStyle=g2;cx.beginPath();cx.arc(0,0,10*z,0,6.2832);cx.fill();
  }else{   // ferrão do Venex
    cx.fillStyle='#7dff62';cx.strokeStyle='#0a4a1a';cx.lineWidth=1.2;cx.beginPath();cx.moveTo(22*z,0);cx.lineTo(-10*z,-5*z);cx.lineTo(-16*z,0);cx.lineTo(-10*z,5*z);cx.closePath();cx.fill();cx.stroke();
  }
  cx.restore();
}
function nfxLaunch(s){   // movimento de saída: clarão/fumaça na boca da arma, arco do arremesso etc. (só ataque padrão)
  try{
    if(!s)return;
    if(fbVfxCall('launch',s,performance.now()))return;
    if(s.attack!=='normal')return;
    const now=performance.now(),R=Math.random,S=CHAR_SCALE,pk=PERF.k,sg=s.dir||(s.vx<0?-1:1),ang=Math.atan2(s.vy,s.vx),P=[];
    if(s.hero==='Ignarok'){for(let i=0;i<Math.round(7*pk);i++)P.push({a:ang+(R()-.5)*.7,sp:(2.2+R()*3.5)*S*1.3,size:1.2+R()*1.6,life:160+R()*150});
      for(let i=0;i<3;i++)P.push({sm:1,ox:(R()-.5)*4,oy:(R()-.5)*4,vx:Math.cos(ang)*.5+(R()-.5)*.3,vy:-.25-R()*.3,s:(4+R()*3)*S*1.4,delay:40+i*50,life:600+R()*300})}
    else if(s.hero==='Lithorn'){for(let i=0;i<4;i++)P.push({sm:1,ox:(R()-.5)*5,oy:(R()-.5)*4,vx:Math.cos(ang)*.35+(R()-.5)*.4,vy:-.2-R()*.35,s:(5+R()*4)*S*1.4,delay:i*40,life:700+R()*400});
      for(let i=0;i<Math.round(5*pk);i++)P.push({a:ang+(R()-.5)*1.1,sp:(1.5+R()*2.6)*S*1.3,size:1+R()*1.5,life:200+R()*160})}
    else if(s.hero==='Zephy'){for(let i=0;i<Math.round(8*pk);i++)P.push({a:ang+(R()-.5)*.8,sp:(2+R()*3.4)*S*1.3,size:1.1+R()*1.5,life:170+R()*150});
      for(let i=0;i<2;i++)P.push({sm:1,ox:(R()-.5)*4,oy:(R()-.5)*4,vx:Math.cos(ang)*.4+(R()-.5)*.3,vy:-.2-R()*.25,s:(3+R()*2.5)*S*1.4,delay:30+i*50,life:480+R()*260})}   // V99
    nfxI.push({k:'M'+s.hero,x:s.x,y:s.y,t:now,d:820,sg,ang,P});
    if(nfxI.length>16)nfxI.shift();
  }catch(e){logErr('nfx-saida',e)}
}
// GFX02: anchor the direct Cryon VFX in the target silhouette, never change the collision coordinates.
function fbVfxTargetCenter(p,impact){
  try{
    if(typeof p.player!=='boolean')return null;
    const sd=p.player?'enemy':'player',tx=p.player?ex:px,gy=ground(tx),h=hpHeroOf(sd),S=CHAR_SCALE,
      flip=(sd==='enemy'?enemyFacing:facing)*sprOf(h).art<0,m=fbHitMask(h,sd);
    if(m&&[m.ox,m.oy,m.W,m.H,m.cw,m.ch].every(Number.isFinite)&&m.W>0&&m.H>0&&m.cw>0&&m.ch>0){
      return {x:tx+(flip?-1:1)*(m.ox+m.W*m.cw/2)*S,y:gy+(m.oy+m.H*m.ch/2)*S}
    }
    const boxes=getCharacterHitboxes(tx,gy,h,flip);
    if(boxes.length){const l=Math.min(...boxes.map(b=>b.x)),r=Math.max(...boxes.map(b=>b.x+b.w)),t=Math.min(...boxes.map(b=>b.y)),b=Math.max(...boxes.map(b=>b.y+b.h));return {x:(l+r)/2,y:(t+b)/2}}
    return {x:tx,y:gy-48*S};
  }catch(_){return null}
}
function nfxOnImpact(s,impact,type){   // chamado em finishShot (antes de a cratera abrir)
  try{
    if(!s||!impact||type==='outside')return;
    const visualHero=s.actualHero||s.hero,visualCenter=type==='character'&&(visualHero==='Cryon'||visualHero==='Ignarok'||visualHero==='Zephy'||visualHero==='Lithorn'||visualHero==='Venex')&&fbVfxHas(visualHero)?fbVfxTargetCenter(s,impact):null;
    if(fbVfxCall('impact',s,visualCenter?{...impact,visualCenter}:impact,type,performance.now())){
      // Preserve legacy normal fire/earth shake; special shake remains in its respective helper.
      if((visualHero==='Ignarok'||visualHero==='Lithorn')&&s.attack==='normal'){const nw=performance.now();if(nw>shakeUntil){shakeDur=240;shakeAmp=4.5;shakeUntil=nw+shakeDur}}return
    }
    if(s.attack!=='normal')return;
    const now=performance.now(),R=Math.random,S=CHAR_SCALE,pk=PERF.k,h=s.hero,ang=Math.atan2(s.vy,s.vx),hit=type==='character',P={};
    if(h==='Ignarok'){
      P.sparks=[];for(let i=0;i<Math.round(16*pk);i++)P.sparks.push({a:-Math.PI/2+(R()-.5)*Math.PI*1.7,sp:(2+R()*4.8)*S*1.4,size:(1.4+R()*2.4)*S*1.5,life:380+R()*360});
      P.deb=[];for(let i=0;i<Math.round(7*pk);i++)P.deb.push({a:-Math.PI/2+(R()-.5)*Math.PI*1.5,sp:(1.6+R()*3.2)*S*1.4,size:(1.6+R()*2.2)*S*1.5,rot:R()*6.28,vr:(R()-.5)*.4,life:650+R()*400});
      P.sm=[];for(let i=0;i<4;i++)P.sm.push({ox:(R()-.5)*18*S,oy:(R()-.5)*8*S,s:(7+R()*6)*S*1.5,rise:(24+R()*26)*S,vx:(R()-.5)*.25,delay:90+i*80+R()*50,life:760+R()*420});
    }else if(h==='Lithorn'){
      P.rocks=[];for(let i=0;i<Math.round(10*pk);i++){const k=5+((R()*2)|0),pts=[];for(let j=0;j<k;j++){const an=j/k*6.283+(R()-.5)*.5,rr=.65+R()*.4;pts.push([Math.cos(an)*rr,Math.sin(an)*rr])}
        P.rocks.push({a:-Math.PI/2+(R()-.5)*Math.PI*1.3,sp:(1.6+R()*4)*S*1.4,size:(2.2+R()*3.4)*S*1.6,rot:R()*6.28,vr:(R()-.5)*.4,pts,life:760+R()*480})}
      P.dust=[];for(let i=0;i<5;i++)P.dust.push({ox:(R()-.5)*34*S,s:(8+R()*7)*S*1.5,rise:(10+R()*26)*S,drift:(R()-.5)*24,delay:i*50+R()*60,life:760+R()*520});
    }else if(h==='Zephy'){   // V99: estouro de plasma: faiscas e arcos eletricos curtos
      P.sparks=[];for(let i=0;i<Math.round(14*pk);i++)P.sparks.push({a:-Math.PI/2+(R()-.5)*Math.PI*1.8,sp:(2+R()*4.4)*S*1.4,size:(1.2+R()*2)*S*1.5,life:340+R()*300});
      P.arcs=[];for(let i=0;i<4;i++){const an=-Math.PI/2+(R()-.5)*Math.PI*1.7,L=(22+R()*26)*S,pts=[];for(let j=1;j<=5;j++){const r=L*j/5;pts.push([Math.cos(an)*r+(R()-.5)*7*S,Math.sin(an)*r+(R()-.5)*7*S])}P.arcs.push(pts)}
    }
    nfxI.push({k:h,x:impact.x,y:impact.y,t:now,d:1250,ang,hit,type,P,dir:s.vx<0?-1:1});
    if(nfxI.length>16)nfxI.shift();
    if(h==='Lithorn'||h==='Ignarok'){const nw=performance.now();if(nw>shakeUntil){shakeDur=h==='Lithorn'?240:200;shakeAmp=h==='Lithorn'?4.5:3.5;shakeUntil=nw+shakeDur}}
  }catch(e){logErr('nfx-impacto',e)}
}
const _gsp={};
function gradSprite(key,stops){   // V105: bola de gradiente radial 64x64 pre-renderizada (alfa 1); o alfa da particula vem do globalAlpha
  let c=_gsp[key];if(c)return c;
  c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);
  for(const [p,col] of stops)gr.addColorStop(p,col);g.fillStyle=gr;g.fillRect(0,0,64,64);return _gsp[key]=c;
}
const _FLS=[[0,'rgba(255,245,200,1)'],[.4,'rgba(255,160,40,.8)'],[1,'rgba(255,60,10,0)']];
function nfxBall(g,spr,x,y,r,a){if(a<=.004)return;g.globalAlpha=a;g.drawImage(spr,x-r,y-r,r*2,r*2);g.globalAlpha=1}
function drawNfx(){
  if(!fxCx)return;
  const g=fxCx,now=performance.now(),TAU=Math.PI*2,S=CHAR_SCALE;
  canvasFx(g,'impacto',()=>drawImpactPunch(g,now))
  // ----- partículas do rastro -----
  if(nfxP.length){
    nfxP=nfxP.filter(q=>now-q.t<q.l);
    for(const q of nfxP){
      const age=now-q.t,u=age/q.l,k=age/16.667,x=q.x+q.vx*k+(q.w?Math.sin(age/q.w)*q.wa*q.s:0),y=q.y+q.vy*k+(q.g?.5*q.g*k*k:0);
      if(q.k==='fl'){const r=q.s*(1.1-.6*u),a=1-u;g.globalCompositeOperation='lighter';nfxBall(g,gradSprite('fl',_FLS),x,y,r*1.8,a);g.globalCompositeOperation='source-over'}
      else if(q.k==='sm'||q.k==='du'){const r=q.s*(1+1.5*u),a=(q.k==='sm'?.42:.36)*(q.am||1)*(1-u),c=q.c||(q.k==='sm'?'92,90,96':'150,120,86');nfxBall(g,gradSprite('s'+c,[[0,'rgba('+c+',1)'],[.6,'rgba('+c+',.55)'],[1,'rgba('+c+',0)']]),x,y,r,Math.min(1,a))}
      else if(q.k==='sp'||q.k==='em'){const a=1-u;g.globalCompositeOperation='lighter';g.fillStyle='rgba(255,'+Math.round(210-120*u)+',70,'+a+')';g.beginPath();g.arc(x,y,Math.max(.6,q.s*(1-.5*u)),0,TAU);g.fill();g.globalCompositeOperation='source-over'}
      else if(q.k==='pb'){g.save();g.translate(x,y);g.rotate(q.rot+q.vr*k);g.globalAlpha=1-Math.max(0,(u-.6)/.4);g.fillStyle=q.c||'#6f6a63';g.fillRect(-q.s/2,-q.s/2,q.s,q.s*.8);g.strokeStyle='rgba(30,24,20,.8)';g.lineWidth=.8;g.strokeRect(-q.s/2,-q.s/2,q.s,q.s*.8);g.restore()}
      else if(q.k==='cp'){const r=q.s*(1+1.7*u),a=q.a0*(1-u)*Math.min(1,u*8+.25);if(q.add)g.globalCompositeOperation='lighter';nfxBall(g,gradSprite('s'+q.c,[[0,'rgba('+q.c+',1)'],[.6,'rgba('+q.c+',.55)'],[1,'rgba('+q.c+',0)']]),x,y,r,Math.min(1,a));g.globalCompositeOperation='source-over'}   // V62: nuvem colorida (gás verde / névoa gelada)
      else if(q.k==='gl'){const a=1-u;g.globalCompositeOperation='lighter';g.fillStyle='rgba('+Math.round(150+60*(1-u))+',255,'+Math.round(110+40*(1-u))+','+a+')';g.beginPath();g.arc(x,y,Math.max(.6,q.s*(1-.5*u)),0,TAU);g.fill();g.globalCompositeOperation='source-over'}   // faísca verde
      else if(q.k==='zs'){const a=1-u;g.globalCompositeOperation='lighter';g.fillStyle='rgba('+Math.round(120+80*(1-u))+','+Math.round(220+30*(1-u))+',255,'+a+')';g.beginPath();g.arc(x,y,Math.max(.6,q.s*(1-.5*u)),0,TAU);g.fill();g.globalCompositeOperation='source-over'}   // V99: faisca ciano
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
    }else if(f.k==='MDolmen'){   // fumaça da chaminé/cano + poeira
      g.globalCompositeOperation='source-over';for(const q of f.P)if(q.sm)puff(q,'110,100,92',.42);
      g.globalCompositeOperation='lighter';for(const q of f.P)if(!q.sm)spark(q,u=>'rgba(255,'+Math.round(190-110*u)+',70,'+(1-u)*.8+')');
    }else if(f.k==='MZephyron'){   // V99: clarao ciano na boca do canhao
      g.globalCompositeOperation='lighter';
      if(t<140){const u=t/140,r=(11+16*(1-u))*S*1.4,gr=g.createRadialGradient(0,0,0,0,0,r);gr.addColorStop(0,'rgba(240,252,255,'+(1-u)+')');gr.addColorStop(.5,'rgba(90,215,255,'+(1-u)*.8+')');gr.addColorStop(1,'rgba(30,120,255,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,r,0,TAU);g.fill()}
      for(const q of f.P)if(!q.sm)spark(q,u=>'rgba('+Math.round(140-60*u)+','+Math.round(235-60*u)+',255,'+(1-u)+')');
      g.globalCompositeOperation='source-over';for(const q of f.P)if(q.sm)puff(q,'120,200,235',.3);
    }else if(f.k==='Zephy'){   // V99: impacto do plasma
      const k=1.15*S;g.globalCompositeOperation='lighter';
      if(t<120){const u=t/120;g.fillStyle='rgba(235,252,255,'+(1-u)*.95+')';g.beginPath();g.arc(0,0,(14+20*u)*k,0,TAU);g.fill()}
      const fa=Math.max(0,1-t/420);if(fa>0){const r=(10+30*eo(t/280))*k,gr=g.createRadialGradient(0,0,0,0,0,r);gr.addColorStop(0,'rgba(240,255,255,'+fa+')');gr.addColorStop(.35,'rgba(110,220,255,'+fa*.9+')');gr.addColorStop(.75,'rgba(30,120,255,'+fa*.55+')');gr.addColorStop(1,'rgba(10,60,200,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,r,0,TAU);g.fill()}
      const rp=t/360;if(rp<1){g.strokeStyle='rgba(150,235,255,'+(1-rp)*.9+')';g.lineWidth=(4*(1-rp)+1)*k;g.beginPath();g.arc(0,0,(8+46*eo(rp))*k,0,TAU);g.stroke()}
      for(const q of f.P.sparks)spark(q,u=>'rgba('+Math.round(150-70*u)+','+Math.round(235-80*u)+',255,'+(1-u)+')');
      if(t<260){const u=t/260;g.strokeStyle='rgba(210,248,255,'+(1-u)+')';g.lineWidth=1.6*k;g.lineJoin='round';for(const L of f.P.arcs){g.beginPath();g.moveTo(0,0);for(const p of L)g.lineTo(p[0]*(.4+u*.8),p[1]*(.4+u*.8));g.stroke()}}
      g.globalCompositeOperation='source-over';
    }else if(f.k==='Ignarok'){
      const k=1.25*S;g.globalCompositeOperation='lighter';
      if(t<110){const u=t/110;g.fillStyle='rgba(255,250,220,'+(1-u)*.95+')';g.beginPath();g.arc(0,0,(16+22*u)*k,0,TAU);g.fill()}
      const fa=Math.max(0,1-t/440);if(fa>0){const r=(10+34*eo(t/300))*k,gr=g.createRadialGradient(0,0,0,0,0,r);gr.addColorStop(0,'rgba(255,255,230,'+fa+')');gr.addColorStop(.35,'rgba(255,200,70,'+fa*.9+')');gr.addColorStop(.7,'rgba(255,90,20,'+fa*.65+')');gr.addColorStop(1,'rgba(200,30,0,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,r,0,TAU);g.fill()}
      const rp=t/380;if(rp<1){g.strokeStyle='rgba(255,196,100,'+(1-rp)*.9+')';g.lineWidth=(5*(1-rp)+1)*k;g.beginPath();g.arc(0,0,(8+50*eo(rp))*k,0,TAU);g.stroke()}
      for(const q of f.P.sparks)spark(q,u=>'rgba(255,'+Math.round(225-150*u)+','+Math.round(90-70*u)+','+(1-u)+')');
      g.globalCompositeOperation='source-over';
      for(const q of f.P.deb){if(t>q.life)continue;const u=t/q.life,D=12,x=Math.cos(q.a)*q.sp*D*(1-Math.exp(-fr/D)),y=Math.sin(q.a)*q.sp*D*(1-Math.exp(-fr/D))+.5*.07*fr*fr*S;g.save();g.translate(x,y);g.rotate(q.rot+q.vr*fr);g.globalAlpha=1-Math.max(0,(u-.6)/.4);g.fillStyle='#3a322e';g.fillRect(-q.size,-q.size*.6,q.size*2,q.size*1.2);g.strokeStyle='rgba(255,140,50,.8)';g.lineWidth=.8;g.strokeRect(-q.size,-q.size*.6,q.size*2,q.size*1.2);g.restore()}
      for(const q of f.P.sm)puff(q,'70,64,62',.5);
    }else if(f.k==='Lithorn'){
      const k=1.3*S;
      if(t<90){const u=t/90;g.globalCompositeOperation='lighter';g.fillStyle='rgba(255,210,130,'+(1-u)*.8+')';g.beginPath();g.arc(0,0,(10+14*u)*k,0,TAU);g.fill();g.globalCompositeOperation='source-over'}
      for(const [dl,mx,al] of [[0,70,.55],[110,52,.4]]){const p=(t-dl)/560;if(p<0||p>=1)continue;const rx=6+mx*eo(p)*k;g.fillStyle='rgba(160,128,92,'+al*.35*(1-p)+')';g.beginPath();g.ellipse(0,0,rx,rx*.2,0,0,TAU);g.fill();g.strokeStyle='rgba(205,176,134,'+al*(1-p)+')';g.lineWidth=(5*(1-p)+1.2)*k;g.stroke()}
      for(const q of f.P.dust)puff({ox:q.ox,s:q.s,rise:q.rise,vx:q.drift/60,delay:q.delay,life:q.life},'140,112,80',.5);
      for(const q of f.P.rocks){if(t>q.life)continue;const u=t/q.life,D=14,x=Math.cos(q.a)*q.sp*D*(1-Math.exp(-fr/D)),y=Math.sin(q.a)*q.sp*D*(1-Math.exp(-fr/D))+.5*.07*fr*fr*S;g.save();g.translate(x,y);g.rotate(q.rot+q.vr*fr);g.globalAlpha=1-Math.max(0,(u-.65)/.35);g.beginPath();q.pts.forEach((p,i)=>i?g.lineTo(p[0]*q.size,p[1]*q.size):g.moveTo(p[0]*q.size,p[1]*q.size));g.closePath();g.fillStyle='#807b73';g.fill();g.strokeStyle='rgba(34,28,24,.9)';g.lineWidth=1;g.stroke();g.restore()}
    }
    g.restore();
  }
}

// V46: desenho do projétil (brilho, giro da pedra do Lithorn e desenho próprio se o PNG falhar)
function drawProjectile(p){
  if(fbVfxCall('projectile',cx,p,performance.now()))return;
  const X=p.rx!==undefined?p.rx:p.x,Y=p.ry!==undefined?p.ry:p.y;
  try{nfxProjGlow(p,X,Y)}catch(_){}
  const sp=projectileSpec(p),img=sp.img;
  if(!img||!img.complete||!img.naturalWidth){drawProjFallback(p,sp,X,Y);return}
  const w=sp.w,h=w*img.naturalHeight/img.naturalWidth,normal=p.attack==='normal',spinOn=sp.spin||(normal&&p.hero==='Lithorn'),now=performance.now();
  const paint=(ox,oy,al,lag)=>{
    cx.save();cx.globalAlpha=al;cx.translate(X-ox,Y-oy);
    if(spinOn){cx.rotate(now/170*(sp.spinK||1)*(p.vx<0?-1:1)-(lag||0)*(p.vx<0?-1:1));cx.drawImage(img,-w/2,-h/2,w,h)}   // pedra do Lithorn gira no ar
    else{
      if(p.vx<0){cx.rotate(Math.atan2(p.vy,p.vx)-Math.PI);cx.scale(-1,1)}else cx.rotate(Math.atan2(p.vy,p.vx));
      cx.drawImage(img,-w*sp.anchor,-h/2,w,h)}
    cx.restore();
  };
  if(!normal&&p.hero==='Lithorn'){const m=Math.hypot(p.vx,p.vy)||1,k=CHAR_SCALE*2;paint(p.vx/m*6*k,p.vy/m*6*k,.3,.6);paint(p.vx/m*12*k,p.vy/m*12*k,.14,1.2)}   // V65: rastro de giro (cópias atrasadas no ângulo)   // rastro de movimento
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
    const ci=projectileCharacterImpact(s,x,y,x1,y1),gi=terrainImpactOnSegment(x,y,x1,y1,s.radius||3);
    let impact=null,type='';
    if(ci&&(!gi||ci.t<=gi.t)){impact=ci;type='character'}else if(gi){impact=gi;type='terrain'}
    const pl=platformImpactOnSegment(x,y,x1,y1,s.radius||3);
    if(pl&&(!impact||pl.t<impact.t)){impact=pl;type='platform'}
    if(impact)return{impact,type,minY,n};
    x=x1;y=y1;if(y1<minY)minY=y1;vx+=wind*.004;vy+=.115;
    if(x<0||x>WORLD_W||y>520)return{impact:null,type:'outside',minY};
  }
  return null;
}
function shotDamage(shotHero,shotAttack,wasPlayer,impactX,shx,hMult){   // mesma conta do finishShot
  const baseDmg=baseDmgOf(shotHero,shotAttack),
    attackerStats=CHARACTER_STATS[shotHero]||{attack:5,defense:5},targetHero=wasPlayer?enemyHero:hero,defenderStats=CHARACTER_STATS[targetHero]||{attack:5,defense:5},
    attackMultiplier=1+(attackerStats.attack-5)*.075,defenseMultiplier=1-(defenderStats.defense-5)*.05,
    atkSide=wasPlayer?'player':'enemy',defSide=wasPlayer?'enemy':'player',
    chipA=itemFx[atkSide].atk>0?ITEM_CFG.atk:1,chipD=itemFx[defSide].def>0?ITEM_CFG.def:1,blocked=itemFx[defSide].shield>0;
  return{dmg:blocked?0:Math.max(1,Math.round(baseDmg*attackMultiplier*defenseMultiplier*hMult*chipA*chipD)),blocked};
}
// V56: previsão do GOLPE FATAL para qualquer projétil: tiro principal e bombas do item.
// Cada projétil que acerta é simulado (voo + dano, com a mesma conta do impacto real); somam-se os danos na ordem de chegada e
// quem leva a vida a 0 recebe .kill (é ele que ganha câmera lenta + escurecimento).
function killEntry(o,isMain){
  if(isMain&&o.attack==='special'&&(o.hero==='Zephy'||o.hero==='Venex'))return null;   // V116: raios e névoa não têm dano de impacto: sem previsão de golpe final   // V99: o especial da Zephy nao tem dano de impacto (os raios caem depois): sem previsao de golpe final
  const sim=simShot(o);if(!sim||!sim.impact)return null;
  const wasPlayer=o.player,tx=wasPlayer?ex:px,ty=ground(tx)-48*CHAR_SCALE,impact=sim.impact;let hit,r;
  if(isMain){
    const kSp=(o.attack==='special'&&o.hero==='Ignarok'),dSp=(o.attack==='special'&&o.hero==='Lithorn'),rad=kSp?KAELEN_SPECIAL_AREA:(dSp?DOLMEN_SPECIAL_AREA:50*CHAR_SCALE);
    hit=sim.type==='character'||Math.hypot(impact.x-tx,impact.y-ty)<rad;
    const reachH=Math.max(0,(o.y0!==undefined?o.y0:o.y)-sim.minY);
    const nr=attackResult(wasPlayer,o.hero,o.attack,impact.x,impact.y,sim.type==='character',reachH);   // V115/V116
    if(nr){hit=nr.hit;r={dmg:nr.dmg,blocked:nr.blocked}}
    else{r=shotDamage(o.hero,o.attack,wasPlayer,impact.x,o.sx!==undefined?o.sx:(wasPlayer?px:ex),heightMult(reachH));r={dmg:r.dmg*HP_K,blocked:r.blocked}}
  }else{
    if(o.kind==='extra'){const nr=attackResult(wasPlayer,o.hero,'normal',impact.x,impact.y,sim.type==='character',Math.max(0,(o.y0!==undefined?o.y0:o.y)-sim.minY),FBRegras.ITEMS.extra.damage_mult);hit=nr?nr.hit:false;r={dmg:nr?nr.dmg:0,blocked:nr?nr.blocked:false}}   // V120: Eco
    else{const br=bombResult(wasPlayer,impact.x,impact.y,sim.type==='character');hit=br.hit;r={dmg:br.dmg,blocked:br.blocked}}   // V119
  }
  return{o,hit:!!hit&&!r.blocked,dmg:r.dmg,T:sim.n,tx,ty,side:wasPlayer?'enemy':'player'};
}
function killPrep(s){   // chamado logo depois do disparo
  try{progOnShot(s)}catch(_){}
  try{
    if(!s||s.kill)return;
    const list=[],m=killEntry(s,true);if(m)list.push(m);
    const now=performance.now();let hp=hpR[s.player?'enemy':'player'];list.sort((a,b)=>a.T-b.T);
    for(const e of list){if(!e.hit)continue;e.o.arr=now+e.T*16.7;e.o.pdmg=e.dmg;hp-=e.dmg;if(hp<=0){e.o.kill={tx:e.tx,ty:e.ty,side:e.side,dmg:e.dmg};break}}
  }catch(e){logErr('golpe-final',e)}
}
function killPrepBomb(b){   // bomba do item acabou de sair: soma o dano das que ainda estão no ar e vê se esta é a fatal
  try{
    const e=killEntry(b,false);if(!e||!e.hit)return;
    const now=performance.now();b.arr=now+e.T*16.7;b.pdmg=e.dmg;
    let hp=hpR[b.player?'enemy':'player'];for(const o of bombs)if(o!==b&&o.player===b.player&&o.pdmg&&o.arr<=b.arr)hp-=o.pdmg;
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
  if(kc){const k=kc.kill,d=Math.hypot(kc.x-k.tx,kc.y-k.ty),p=smooth01((KC.out-d)/(KC.out-KC.in));tl=KC.gray*p;tz=1+KC.zoom*p;KCV.ox=k.tx-CAM.x;KCV.oy=k.ty;KCV.state='approach'}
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
  if(AUTH.on){authSurrender();return}   // P09F: a rendição é oficial (servidor)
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
  if(wasPlayer){turn='enemy';if(!online)soloNextWind();update();if(online)showTurnIntro('enemy');else setTimeout(aiTurnBegin,700)}
  else{turn='player';if(online)wind=+((gameRng()*6)-3).toFixed(1);else soloNextWind();update();showTurnIntro('player')}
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
// V74/V90: DERROTA. Fase 1 (0..DEF_SWAP ms): golpe na montaria (tremor, clarão, tranco).
// Na troca: nuvem de poeira e a LÁPIDE cai no lugar dela, com o fantasma flutuando. Fica até a tela de fim.
const DEF_SWAP=380,DEF_MS={Ignarok:1700,Lithorn:1800,Venex:1800};
const DEF_TOMB=new Image();DEF_TOMB.src='imagens/lapide.png';   // V90: lápide única (fantasma em cima: 0..DEF_GY da altura)
const DEF_GY=.40,DEF_W=125;   // DEF_GY: onde termina o fantasma e começa a lápide | DEF_W: largura da lápide em unidades do jogo (igual para todos)
let DEFS={player:null,enemy:null};
function defEl(tkey){const hv=HERO_CV[tkey];if(!hv)return null;if(hv._defImg)return hv._defImg;
  const im=document.createElement('canvas');im.className='defArt';im.style.cssText='position:absolute;pointer-events:none;visibility:hidden;transform-origin:50% 100%;will-change:transform';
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
    if(once('hit')){defShake(6,300);try{addHitBurst(X,top+b.h*.45,d.hero,false,d.hero==='Ignarok')}catch(_){}}
    if(t>=DEF_SWAP&&once('swap')){   // troca: nuvem que esconde a passagem de uma arte para a outra
      defShake(7,360);
      const DC=['150,140,125','125,118,108','175,168,155'];   // V90: poeira igual para todos (a lápide é a mesma)
      for(let i=0;i<18;i++){const a=R()*Math.PI*2,sp=.4+R()*1.4;nfxP.push({k:'du',c:DC[i%3],am:1.7,x:X+Math.cos(a)*b.w*.25,y:gy-b.h*(.1+R()*.45),vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.45-.25,s:(10+R()*12)*S*1.7,t:now,l:900+R()*700})}
    }
    if(t>=DEF_SWAP+DEF_FALL&&once('land')){   // V90: a lápide bate no chão
      defShake(5,260);
      for(let i=0;i<14;i++){const sd=i%2?1:-1,sp=.8+R()*1.8;nfxP.push({k:'du',c:['140,132,120','118,110,100','165,158,146'][i%3],am:1.4,x:X+sd*b.w*(.15+R()*.25),y:gy-2*S,vx:sd*sp,vy:-.15-R()*.45,s:(7+R()*9)*S*1.6,t:now,l:700+R()*500})}
      for(let i=0;i<6;i++)nfxP.push({k:'pb',c:['#7a746b','#5f5a53','#8a8378'][i%3],x:X+(R()-.5)*b.w*.7,y:gy-R()*6*S,vx:(R()-.5)*3,vy:-1.4-R()*1.8,g:.14,s:(2+R()*2.5)*S*1.5,rot:R()*6.28,vr:(R()-.5)*.5,t:now,l:600+R()*300});
    }
    if(t>DEF_SWAP+DEF_FALL+500&&every(240)){   // brilhinhos azuis saindo do fantasma
      nfxP.push({k:'cp',c:R()<.5?'110,200,255':'170,230,255',a0:.45,add:true,x:X+(R()-.5)*b.w*.35,y:gy-b.h*(.75+R()*.25),vx:(R()-.5)*.3,vy:-.25-R()*.3,s:(3+R()*4)*S*1.4,t:now,l:900+R()*600});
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
const DEF_FALL=280;   // V90: tempo de queda da lápide (ms)
function defDrawArt(tkey,d,now,cxPx,footPx,spriteW){   // V90: lápide no chão + fantasma flutuando (canvas)
  const cv=defEl(tkey),src=DEF_TOMB;if(!cv||!src.complete||!src.naturalWidth)return false;
  let sw=spriteW/(sprOf(d.hero,tkey==='p'?'player':'enemy').w||120);if(!(sw>0))sw=spriteW/120;
  const W=DEF_W*sw,H=W*src.naturalHeight/src.naturalWidth,LIFT=H*.14,PAD=W*.12;   // folga em cima e nas laterais para o fantasma balançar
  const dpr=Math.min(2,window.devicePixelRatio||1),CW=Math.round((W+2*PAD)*dpr),CH=Math.round((H+LIFT)*dpr);
  if(cv.width!==CW||cv.height!==CH){cv.width=CW;cv.height=CH}
  cv.style.width=(W+2*PAD).toFixed(1)+'px';cv.style.height=(H+LIFT).toFixed(1)+'px';
  const t=now-d.t0-DEF_SWAP;
  // queda (acelera) -> amassa e volta
  const fu=Math.min(1,Math.max(0,t)/DEF_FALL),drop=(1-fu*fu)*H*.55;
  const st=Math.max(0,t-DEF_FALL),sq=st<360?Math.sin(st/360*Math.PI)*Math.exp(-st/260):0;
  cv.style.left=(cxPx-W/2-PAD).toFixed(1)+'px';cv.style.top=(footPx-(H+LIFT)+H*.015-drop).toFixed(1)+'px';
  cv.style.opacity=Math.min(1,Math.max(0,t)/90).toFixed(3);
  cv.style.transform='scale('+(1+.07*sq).toFixed(4)+','+(1-.10*sq).toFixed(4)+')';
  cv.style.filter='drop-shadow(0 6px 5px rgba(0,0,0,.45))';
  const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W+2*PAD,H+LIFT);
  const iw=src.naturalWidth,ih=src.naturalHeight,ky=H/ih,gy=Math.round(ih*DEF_GY),ox=PAD,oy=LIFT;
  g.drawImage(src,0,gy,iw,ih-gy,ox,oy+gy*ky,W,(ih-gy)*ky);   // lápide (parada)
  // fantasma: aparece saindo da lápide e flutua; o balanço cresce para cima (a cauda presa na lápide quase não mexe)
  const gt=t-DEF_FALL+80,ga=Math.min(1,Math.max(0,gt)/420),rise=(1-ga)*(1-ga)*H*.10;
  if(ga>0){
    const ph=now/1000*Math.PI*2/2.6,amp=H*.045,ampx=W*.018,band=ih*.30,step=Math.max(2,Math.round(ih/260));
    g.globalAlpha=ga;
    for(let y=0;y<gy;y+=step){
      const hgt=Math.min(step,gy-y),u=Math.min(1,Math.max(0,(gy-y)/band)),w=u*u*(3-2*u);
      const dy=-amp*w*(.5+.5*Math.sin(ph))+rise*w,dx=ampx*w*Math.sin(ph*.5+.9);
      g.drawImage(src,0,y,iw,hgt,ox+dx,oy+y*ky+dy,W,hgt*ky+.6);
    }
    g.globalAlpha=1;
  }
  const hv=HERO_CV[tkey],zi=hv?getComputedStyle(hv).zIndex:'';if(zi&&cv.style.zIndex!==zi)cv.style.zIndex=zi;
  cv.style.visibility='visible';return true;
}
function v46Reset(){fbVfxCall('reset');HM.p=null;HM.e=null;storms=[];stormRun=null;try{defReset()}catch(_){}try{progMatchReset()}catch(_){}IMPX=[];nfxP=[];nfxI=[];surrenderSide='';try{closeSurrender()}catch(_){}try{killReset()}catch(_){}WD.sig='';WD.aiTries=0;ISL=null}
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
for(const im of [battleBg,skyImg,bombImg,DEF_TOMB].concat(Object.values(PROJ_IMG),Object.values(itemImg)))hardenImg(im);



// ===================================================================================================================
// V73: LOBBY. Dados em PROG (localStorage 'fb_progresso'): name, fav, coins, gems (reservados), heroes{mp,g,w,b}, read[] (comunicados lidos)
// COMUNICADOS: edite esta lista para mandar comunicados oficiais (id único; o mais novo primeiro).
// ===================================================================================================================
const COMUNICADOS=[
  {id:'ranqueado-aberto',data:'22/12/2026',de:'Equipe Frontline',titulo:'Ranqueado aberto: Temporada 1',texto:['O Ranqueado já está disponível. Escolha 1 contra 1 e seja pareado com jogadores de pontos próximos. O 2 contra 2 chega em breve.','Cada vitória vale +10 pontos e cada derrota tira 8. São 7 ligas (Bronze, Prata, Ouro, Platina, Diamante, Mestre e Lendário) com 3 divisões cada, de 120 pontos. Quem perde pontos pode cair de divisão e de liga; ao subir de liga, a partida seguinte é protegida.','Há dois rankings: o geral (top 100) e o da sua liga (top 100 com as divisões I, II e III juntas).','Cada temporada dura 60 dias. Quem fizer 10 ou mais partidas ranqueadas concorre às molduras: Top 1 (Lendário), 2 a 10 (Diamante), 11 a 20 (Ouro), 21 a 30 (Prata) e 31 a 40 (Bronze). A moldura vale por 60 dias e deixou de ser vendida na loja.','Partidas ranqueadas válidas rendem +20% de XP e de ouro. Bom jogo!']},
  {id:'v73-lobby',data:'10/12/2026',de:'Equipe Frontline',titulo:'Bem-vindo ao novo Lobby!',texto:['Agora sua patente, seu XP e seu histórico de vitórias ficam sempre à vista.','No Quartel do Herói você acompanha a MAESTRIA de cada personagem: ela sobe jogando com ele (mesmo ganho do XP da conta).']},
];
const LB_HEROES=['Ignarok','Lithorn','Venex','Zephy'];   // V93: montarias disponíveis (Ignarok, Lithorn, Venex)
// V75: nome e uma palavra de estilo por montaria (aparece como "ATAQUE · BLINDADO" sob o nome). A classe (Ataque/Defesa/Controle) vem de HERO_ROLE.
const LB_INFO={Ignarok:{nm:'IGNAROK',tag:'BLINDADO'},Lithorn:{nm:'LITHORN',tag:'COLOSSO'},Venex:{nm:'VENEX',tag:'VENENOSA'},Zephy:{nm:'ZEPHY',tag:'TROVÃO'}};
const MAST_NEXT=[300,400,500,650,800,1000,1200,1500,1800];   // 10 níveis: Bronze I-III, Prata I-III, Ouro I-III, Mestre (total 8.150)
const MAST_T=[['BRONZE','#e3a36a','#7a4a22','linear-gradient(90deg,#c07a3f,#f0b47c)'],['PRATA','#f4f6f8','#5d6772','linear-gradient(90deg,#cbd5e1,#f8fafc)'],['OURO','#fff2a8','#b07d0a','linear-gradient(90deg,#f5b82e,#ffe58a)'],['MESTRE','#ffd0f0','#8a1238','linear-gradient(90deg,#ff5f8f,#ffd166)']];
function mastRank(mp){let i=0,base=0;while(i<MAST_NEXT.length&&mp>=base+MAST_NEXT[i]){base+=MAST_NEXT[i];i++}const max=i>=MAST_NEXT.length,t=Math.min(3,Math.floor(i/3));return{i,t,name:max?'MESTRE':MAST_T[t][0]+' '+PROG_ROM[i%3],into:mp-base,need:max?0:MAST_NEXT[i],max}}
const LB={mode:'ai',mail:null,toastT:0,play:'',cryon:false}; // CM01: seleção transitória, não perfil.
const $lb=id=>document.getElementById(id);
function lbFmt(n){return(n||0).toLocaleString('pt-BR')}
function lbToast(t){const e=$lb('lbToast');e.textContent=t;e.classList.add('show');clearTimeout(LB.toastT);LB.toastT=setTimeout(()=>e.classList.remove('show'),1800)}
function lbFit(){const st=$lb('lbStage');if(!st)return;const k=Math.min(window.innerWidth/844,window.innerHeight/390);st.style.setProperty('--lbk',Math.max(.3,k).toFixed(4))}
function lbHeroStats(h){return PROG.heroes[h]||{mp:0,g:0,w:0,b:0}}
function lbMedalSvg(t,i,sfx){const T=MAST_T[t],rom=t===3?'★':PROG_ROM[i%3],id='lbmg'+t+(sfx||'');return '<svg viewBox="0 0 30 34" width="26" height="30"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+T[1]+'"/><stop offset="1" stop-color="'+T[2]+'"/></linearGradient></defs><path d="M15 1l13 6v10c0 8-6 13-13 16C8 30 2 25 2 17V7z" fill="url(#'+id+')" stroke="#3a2306" stroke-width="1.5"/><text x="15" y="22" text-anchor="middle" font-size="12" font-family="Georgia" font-weight="900" fill="#2b2016">'+rom+'</text></svg>'}
// V149-UI01 — prévias de repouso; camada de apresentação, independente da partida.
const FB_UI_PREVIEWS=new Map(),FB_UI_RUNTIME=new Map();
let fbUiRaf=0,fbUiLast=-Infinity,fbUiInstalled=false;
const FB_UI_MOTION=window.matchMedia?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
function fbUiGeometry(name){
 return {Zephy:FB_ZEPHY_GEO,Venex:FB_VENEX_GEO,Ignarok:FB_IGNAROK_GEO,Lithorn:FB_LITHORN_GEO,Cryon:FB_CRYON_GEO}[name];
}
function fbUiLoad(name){
 if(FB_ZEPHY_VIS.disabled||!fbUiGeometry(name))return Promise.resolve(null);
 if(name==='Cryon'){
  if(AUTH.on)return Promise.resolve(null);
  fbCryonWarm(true);return Promise.resolve(FB_CRYON_VIS.pending).then(()=>FB_CRYON_VIS.runtime);
 }
 const battle={Zephy:FB_ZEPHY_VIS,Venex:FB_VENEX_VIS,Ignarok:FB_IGNAROK_VIS,Lithorn:FB_LITHORN_VIS}[name];
 if(battle.runtime)return Promise.resolve(battle.runtime);
 if(battle.pending&&!battle.failed)return battle.pending.then(()=>battle.runtime||fbUiLoadOwn(name));
 return fbUiLoadOwn(name);
}
function fbUiLoadOwn(name){
 if(FB_UI_RUNTIME.has(name))return FB_UI_RUNTIME.get(name);
 const api=window.FrontlineMontarias,load=api&&api['load'+name+'Atlases'];
 if(typeof load!=='function')return Promise.resolve(null);
 const p=Promise.resolve().then(()=>load()).catch(e=>{FB_UI_RUNTIME.delete(name);logErr('Prévia '+name,e);return null});
 FB_UI_RUNTIME.set(name,p);return p;
}
function fbUiRemove(img){
 const r=FB_UI_PREVIEWS.get(img);
 if(r){r.canvas.remove();FB_UI_PREVIEWS.delete(img)}
 img.classList.remove('fbIdleFallback');
}
function fbUiVisible(r){
 if(document.hidden||!r.img.isConnected||!r.img.parentElement.getClientRects().length)return false;
 if(r.surface==='quartel'&&document.querySelector('#lobby .lbOv.show'))return false;
 return true;
}
// Mesmo referencial e escala relativa da SH01; a ampliação da tela é uniforme para as cinco.
function fbUiPaint(r,t){
 const cv=r.canvas,g=cv.getContext('2d'),geo=fbUiGeometry(r.name),z=cv.width/112;
 g.setTransform(z,0,0,z,0,0);g.clearRect(0,0,112,88);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 g.save();try{
  if(r.flip){g.translate(112,0);g.scale(-1,1)}
  r.runtime.draw(r.name,g,{x:56-geo.AX*geo.K+(r.name==='Zephy'?geo.dx:0),y:82-geo.AY*geo.K-(r.name==='Zephy'?geo.dy:0),scale:geo.K,pilotCompensation:geo.pilotCompensation??1,
   mode:'idle',time:t,elapsed:0,gender:r.pilot==='f'?'F':'M',showPilot:r.showPilot,showFX:true,power:0,demoProjectile:false});
 }finally{g.restore()}
 if(!r.presented){cv.style.display='';r.img.classList.add('fbIdleFallback');r.presented=true}r.dirty=false;
}
function fbUiWake(){
 if(!fbUiRaf&&!document.hidden&&[...FB_UI_PREVIEWS.values()].some(r=>r.runtime&&fbUiVisible(r)&&(r.dirty||!FB_UI_MOTION?.matches)))fbUiRaf=requestAnimationFrame(fbUiFrame);
}
function fbUiFrame(now){
 fbUiRaf=0;
 const reduced=!!FB_UI_MOTION?.matches,draw=now-fbUiLast>=1000/24;
 if(draw)fbUiLast=now;
 for(const [img,r] of FB_UI_PREVIEWS){
  if(!img.isConnected){fbUiRemove(img);continue}
  if(!r.runtime||!fbUiVisible(r)||(!r.dirty&&(!draw||reduced)))continue;
  try{fbUiPaint(r,reduced?0:now/1000)}catch(e){fbUiRemove(img);logErr('Prévia repouso '+r.name,e)}
 }
 fbUiWake();
}
function fbUiInstall(){
 if(fbUiInstalled)return;fbUiInstalled=true;
 const wake=()=>{for(const [img] of FB_UI_PREVIEWS)if(!img.isConnected)fbUiRemove(img);fbUiWake()};
 if(typeof MutationObserver==='function'){
  const ob=new MutationObserver(wake);
  for(const el of [document.getElementById('modeScreen'),document.getElementById('prebattle')])if(el)ob.observe(el,{attributes:true,attributeFilter:['class']});
 }
 document.addEventListener('visibilitychange',wake);
 if(FB_UI_MOTION?.addEventListener)FB_UI_MOTION.addEventListener('change',()=>{for(const r of FB_UI_PREVIEWS.values())r.dirty=true;wake()});
}
function fbUiBind(img,name,pilot,showPilot,surface,flip=false){
 if(!img)return;
 const prev=FB_UI_PREVIEWS.get(img);
 if(FB_ZEPHY_VIS.disabled||!fbUiGeometry(name)||(name==='Cryon'&&AUTH.on&&!AUTH.v2)){fbUiRemove(img);return}
 if(prev&&prev.name===name&&prev.pilot===pilot&&prev.showPilot===showPilot&&prev.flip===flip){fbUiWake();return}
 fbUiRemove(img);fbUiInstall();
 const cv=document.createElement('canvas'),z=surface==='selecao'?2:surface==='quartel'?3:4;
 cv.width=112*z;cv.height=88*z;cv.className='fbIdleCanvas';cv.setAttribute('aria-hidden','true');cv.style.display='none';img.after(cv);
 const r={img,canvas:cv,name,pilot,showPilot,surface,flip,runtime:null,dirty:true};FB_UI_PREVIEWS.set(img,r);
 fbUiLoad(name).then(rt=>{
  if(FB_UI_PREVIEWS.get(img)!==r)return;
  if(!img.isConnected||!rt){fbUiRemove(img);return}
  r.runtime=rt;fbUiWake();
 }).catch(e=>{if(FB_UI_PREVIEWS.get(img)===r)fbUiRemove(img);logErr('Prévia '+name,e)});
}
  function lbMount(){const m=PROG.mount;return LB_HEROES.indexOf(m)>=0?m:''}   // V89: montaria equipada ('' = nenhuma)
  function lbRenderHero(dir){
    const mnt=lbMount(),img=$lb('lbQHero');
    img.style.setProperty('--dx',(dir||0)*24+'px');img.classList.remove('swap');if(dir){void img.offsetWidth;img.classList.add('swap')}
    const pill=document.querySelector('#lobby .lbPill'),det=$lb('lbDetBtn');
    if(LB.cryon){
      const pilot=myPilot();img.src=stageOf('Cryon',null,pilot);fbUiBind(img,'Cryon',pilot,true,'quartel');
      $lb('lbQName').textContent='CRYON';fbElQuartel('Cryon');
      if(pill)pill.style.display='';const m=mastRank(lbHeroStats('Cryon').mp);$lb('lbMedalS').innerHTML=lbMedalSvg(m.t,m.i,'s');$lb('lbPillTx').textContent='MAESTRIA '+m.name;det.textContent='TROCAR MONTARIA';
      // FB_UI handles the idle preview and card fallback. Asset failures cannot overwrite elemental metadata.
      return;
    }
    if(!mnt){   // só o piloto
      fbUiRemove(img);img.src='imagens/piloto_'+myPilot()+'_corpo.png';
      $lb('lbQName').textContent=(PROG.name||'PILOTO').toUpperCase();
      if(pill)pill.style.display='none';$lb('lbQSub').classList.remove('fbElQuartel');$lb('lbQSub').textContent='SEM MONTARIA EQUIPADA';
      det.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="#3a2306" stroke-width="3" stroke-linecap="round"/></svg>ESCOLHER MONTARIA';
      return;
    }
    if(pill)pill.style.display='';
    const h=mnt,inf=LB_INFO[h],m=mastRank(lbHeroStats(h).mp),role=(HERO_ROLE[h]||'').toUpperCase();
    img.src=stageOf(h);fbUiBind(img,h,myPilot(),true,'quartel');
    $lb('lbQName').textContent=inf.nm;
    fbElQuartel(h);
    $lb('lbMedalS').innerHTML=lbMedalSvg(m.t,m.i,'s');$lb('lbPillTx').textContent='MAESTRIA '+m.name;
    det.innerHTML='<svg viewBox="0 0 24 24"><path d="M4 8h16M4 16h16M9 4l-4 4 4 4M15 12l4 4-4 4" fill="none" stroke="#3a2306" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>TROCAR MONTARIA';
  }
  // V89: janela ESCOLHER MONTARIA
  function mtOpen(){if(!$lb('lbMount'))mtBuild();mtRender();lbOpen('lbMount')}
  function mtBuild(){
    const css=document.createElement('style');css.textContent='#lobby .lbMtBox{width:720px;padding:12px 14px 14px;display:flex;flex-direction:column;gap:9px}'
      +'#lobby .lbMtGrid{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}'
      +'#lobby .mtC{display:flex;flex-direction:column;align-items:center;gap:3px;padding:7px 5px 8px;border-radius:12px;background:rgba(0,0,0,.28);border:1px solid rgba(255,214,120,.2);cursor:pointer;color:#eef6ff;font-family:inherit}'
      +'#lobby .mtC:focus-visible{outline:2px solid #ffd166}#lobby .mtC.eq{border-color:#86efac;box-shadow:0 0 0 1px rgba(134,239,172,.4) inset,0 0 14px rgba(134,239,172,.25)}'
      +'#lobby .mtC .im{width:100%;height:92px;display:flex;align-items:flex-end;justify-content:center}#lobby .mtC img{max-width:100%;max-height:100%;object-fit:contain;filter:drop-shadow(0 4px 4px rgba(0,0,0,.5))}'
      +'#lobby .mtC b{font:900 12.5px Georgia,serif;letter-spacing:.05em;color:#f6d98e}#lobby .mtC small{font:700 8.5px Arial;letter-spacing:.08em;color:#9fb3c8;text-align:center}'
      +'#lobby .mtC .bt{margin-top:4px;width:94%;height:24px;border-radius:8px;font:900 10px Arial;letter-spacing:.06em;display:flex;align-items:center;justify-content:center;color:#2a1205;background:linear-gradient(180deg,#fff1b0,#ffd166 40%,#e5932a);box-shadow:0 2px 0 #6b3a08}'
      +'#lobby .mtC.eq .bt{background:rgba(134,239,172,.15);color:#86efac;box-shadow:none;border:1px solid rgba(134,239,172,.5)}'
      +'#lobby .mtFoot{display:flex;gap:8px;align-items:center;justify-content:space-between}#lobby .mtFoot small{font:600 10.5px Arial;color:#b9c4da}'
      +'#lobby .mtNone{border:1px solid rgba(255,214,120,.5);background:rgba(0,0,0,.3);color:#ffe7a8;border-radius:9px;padding:6px 12px;font:800 10px Arial;letter-spacing:.06em}';
    document.head.appendChild(css);
    const d=document.createElement('div');d.className='lbOv';d.id='lbMount';
    d.innerHTML='<div class="lbMtBox lbBrass"><button type="button" class="lbClose" aria-label="Fechar">✕</button><h2>ESCOLHER MONTARIA</h2>'
      +'<div class="lbMtGrid" id="lbMtGrid"></div><div class="fbElCycle" id="fbElCycle"></div><div class="mtFoot"><small>Sem montaria equipada, o JOGAR sorteia uma para você.</small><button type="button" class="mtNone" id="lbMtNone">FICAR SEM MONTARIA</button></div></div>';
    $lb('lbStage').appendChild(d);
    const cycle=['Ignarok','Venex','Lithorn','Zephy','Cryon','Ignarok'];$lb('fbElCycle').innerHTML='<span>Vantagem elemental:</span>'+cycle.map(h=>fbElIcon(h)).join('<span class="fbElArrow">›</span>')+'<span>+10% dano · inverso −10% · demais neutros</span>';
    d.addEventListener('click',e=>{if(e.target===d)lbClose('lbMount')});d.querySelector('.lbClose').addEventListener('click',()=>lbClose('lbMount'));
    $lb('lbMtNone').addEventListener('click',()=>{mtEquip('')});
    $lb('lbMtGrid').addEventListener('click',e=>{const c=e.target.closest('.mtC');if(c)mtEquip(c.dataset.h)});
  }
  // V106: nos cards de ESCOLHER MONTARIA aparece so a montaria (camada de tras + camada da frente, sem o piloto).
  // Montarias que ainda nao tem as camadas separadas (Lithorn, Zephy) continuam com a imagem do card.
  function mtRender(){
    const cur=LB.cryon?'Cryon':lbMount();
    $lb('lbMtGrid').innerHTML=LB_HEROES.map(h=>{const inf=LB_INFO[h],m=mastRank(lbHeroStats(h).mp),eq=h===cur;
      return '<button type="button" class="mtC'+(eq?' eq':'')+'" data-h="'+h+'"><div class="im"><img data-mo="'+h+'" src="'+stageOf(h,null,'solo')+'" alt=""></div><b>'+inf.nm+'</b><small>'+'MAESTRIA '+m.name+'</small><span class="bt">'+(eq?'✓ EQUIPADA':'EQUIPAR')+'</span></button>'}).join('')+'<button type="button" class="mtC'+(LB.cryon?' eq':'')+'" data-h="Cryon"><div class="im"><img data-cryon src="'+stageOf('Cryon',null,'solo')+'" alt="Cryon"></div><b>CRYON</b><small>MAESTRIA '+mastRank(lbHeroStats('Cryon').mp).name+'</small><span class="bt">'+(LB.cryon?'✓ SELECIONADA':'SELECIONAR')+'</span></button>';
    $lb('lbMtGrid').querySelectorAll('.mtC').forEach(c=>{const v=document.createElement('div');v.className='fbElCard';v.innerHTML=fbElAffinity(c.dataset.h);c.querySelector('b').after(v)});
    const cp=$lb('lbMtGrid').querySelector('[data-cryon]'),pilot=myPilot();
    fbUiBind(cp,'Cryon',pilot,false,'selecao');fbCryonWarm(true);Promise.resolve(FB_CRYON_VIS.pending).then(()=>{if(cp&&cp.isConnected){const card=fbCryonPreview(pilot);if(!card)cp.setAttribute('alt','Cryon')}});
    $lb('lbMtGrid').querySelectorAll('img[data-mo]').forEach(im=>{const h=im.dataset.mo;fbUiBind(im,h,pilot,false,'selecao');});   // V106
    $lb('lbMtNone').style.display=cur?'':'none';
    $lb('lbMount').querySelector('.mtFoot small').textContent=LB.cryon?'Cryon disponível no treino e multiplayer V2.':'Sem montaria equipada, o JOGAR sorteia uma para você.';
  }
  function mtEquip(h){
    if(h==='Cryon'){
      if(FB_ZEPHY_VIS.disabled||AUTH.on){lbToast('Cryon indisponível nesta sessão');return}
      LB.cryon=true;LB.play='';lbClose('lbMount');lbRenderHero(1);lbRenderMode();lbToast('Cryon selecionado');return;
    }
    if(h!==''&&!LB_HEROES.includes(h))return;
    LB.cryon=false;
    PROG.mount=h;if(h)PROG.fav=h;progSave();lbClose('lbMount');lbRenderHero(1);
    lbToast(h?LB_INFO[h].nm+' equipada':'Sem montaria: o jogo sorteia uma ao jogar');
  }
  function lbPickMount(){const m=lbMount();return m||LB_HEROES[Math.floor(Math.random()*LB_HEROES.length)]}
function lbRender(){
  lbFit();const r=progRank(PROG.xp);
  $lb('lbName').textContent=PROG.name||'Jogador';$lb('lbRank').textContent=r.name.toUpperCase();progBadge($lb('lbRkBadge'),r,false);
  $lb('lbXpFill').style.width=(r.max?100:r.into/r.need*100)+'%';$lb('lbXpTxt').textContent=r.max?lbFmt(PROG.xp)+' XP':lbFmt(r.into)+' / '+lbFmt(r.need)+' XP';
  $lb('lbAv').src='imagens/avatar_piloto_'+myPilot()+'.png';
  $lb('lbCoins').textContent=curFmt(PROG.coins);$lb('lbGems').textContent=curFmt(PROG.gems);
  const sg=Math.max(0,(PROG.games|0)-(PROG.tg|0)),sw=Math.min(sg,Math.max(0,(PROG.wins|0)-(PROG.tw|0)));   // V143: estatisticas SEM o treino
  const L=Math.max(0,sg-sw);$lb('lbG').textContent=sg;$lb('lbW').textContent=sw;$lb('lbL').textContent=L;$lb('lbR').textContent=sg?Math.round(sw/sg*100)+'%':'–';
  progBadge($lb('lbSBadge'),r,true);$lb('lbSRk').textContent=r.name.toUpperCase();$lb('lbSXp').textContent=lbFmt(PROG.xp)+' XP no total';
  const un=COMUNICADOS.filter(c=>PROG.read.indexOf(c.id)<0).length,b=$lb('lbMailBadge');b.textContent=un;b.classList.toggle('zero',!un);
  lbRenderHero(0);lbRenderMode();
  if(!PROG.pilot||!PROG.name)pilOpen();
}
function lbRenderMode(){
  document.querySelectorAll('#lobby .lbMode').forEach(e=>{const sel=e.dataset.mode===LB.mode,t=e.querySelector('.tag');e.classList.toggle('sel',sel);
    if(t){if(sel){t.className='tag tSel';t.textContent='✓ SELECIONADO'}else if(e.dataset.ttxt){t.className='tag '+e.dataset.tcls;t.innerHTML=e.dataset.ttxt}else{t.className='tag';t.textContent=''}}});
}
function lbOpen(id){$lb(id).classList.add('show');fbUiWake();if(id==='lbChat')chatShown(true);if(id==='lbMail')lbRenderMail();if(id==='lbCfg'){lbCfgName();$lb('lbVerTxt').textContent=NET_CFG.build}}
function lbClose(id){$lb(id).classList.remove('show');fbUiWake();if(id==='lbChat')chatShown(false)}
function lbRenderMail(){
  if(!LB.mail&&COMUNICADOS.length)LB.mail=(COMUNICADOS.find(c=>PROG.read.indexOf(c.id)<0)||COMUNICADOS[0]).id;
  const c=COMUNICADOS.find(x=>x.id===LB.mail);if(c&&PROG.read.indexOf(c.id)<0){PROG.read.push(c.id);progSave()}
  $lb('lbMList').innerHTML=COMUNICADOS.map(x=>'<button type="button" class="lbMi'+(PROG.read.indexOf(x.id)<0?' new':'')+(x.id===LB.mail?' on':'')+'" data-id="'+x.id+'">'+lbEsc(x.titulo)+'<small>'+lbEsc(x.data)+' · '+lbEsc(x.de)+'</small></button>').join('');
  $lb('lbMRead').innerHTML=c?'<h4>'+lbEsc(c.titulo)+'</h4><div class="d">'+lbEsc(c.de.toUpperCase())+' · '+lbEsc(c.data)+'</div>'+c.texto.map(p=>'<p>'+lbEsc(p)+'</p>').join(''):'<p>Nenhum comunicado.</p>';
  const un=COMUNICADOS.filter(x=>PROG.read.indexOf(x.id)<0).length;$lb('lbMailCount').textContent=un?un+(un>1?' NÃO LIDOS':' NÃO LIDO'):'TUDO LIDO';
  const b=$lb('lbMailBadge');b.textContent=un;b.classList.toggle('zero',!un);
}
function lbEsc(t){return String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function lbCfgName(){const i=$lb('lbNameIn'),b=$lb('lbNameOk'),n=PROG.tickets|0;i.value=PROG.name||'';i.readOnly=true;b.textContent=n>0?'TROCAR NOME':'COMPRAR TICKET';
  $lb('lbNameMsg').textContent=n>0?('Você tem '+n+' Ticket'+(n>1?'s':'')+' de Codinome.'):'O nome só muda com um Ticket de Codinome (loja de ouro > Diversos).'}   // V137: nome travado
function lbSaveName(inp,msg,after){const v=$lb(inp).value.replace(/\s+/g,' ').trim();if(v.length<2){$lb(msg).textContent='Use de 2 a 16 caracteres.';return}PROG.name=v.slice(0,16);progSave();after();lbRender()}
function lbPlay(){
  if(LB.cryon){
    if(LB.mode==='online'){chOpen();return}
    if(LB.mode==='ranked'){rkSelOpen();return}if(LB.mode!=='ai'){return}
    if(FB_ZEPHY_VIS.disabled||AUTH.on){lbToast('Cryon indisponível nesta sessão');return}
    if(!FB_CRYON_VIS.runtime){fbCryonWarm(true);lbToast(FB_CRYON_VIS.failed?'Arte do Cryon indisponível':'Carregando Cryon. Tente jogar novamente.');return}
    LB.play='';FB_CRYON_VIS.menuRequested=true;chooseMode('ai');selectionPhase='player';selectHero('Lithorn');return;
  }
  if(LB.mode==='ranked'){rkSelOpen();return}   // V140: RANQUEADO abre a tela de selecao (1 contra 1 / 2 contra 2)
  if(LB.mode==='boss'){lbToast('Grande Chefe chega em breve');return}
  if(LB.mode==='online'){chOpen();return}   // V136: CASUAL abre a tela com as opcoes (partida online / contra um amigo); a montaria e escolhida ao tocar numa delas
  const hPick=lbPickMount();LB.play=hPick;if(!lbMount())lbToast('Montaria sorteada: '+LB_INFO[hPick].nm);   // V89: montaria equipada ou sorteada
  chooseMode('ai');selectionPhase='player';selectHero(hPick);return;
}
(function lbInit(){
  if(!$lb('lobby'))return;
  window.addEventListener('resize',lbFit);window.addEventListener('orientationchange',()=>setTimeout(lbFit,200));
  $lb('lbHeroWrap').addEventListener('click',()=>mtOpen());   // V89: tocar na montaria abre ESCOLHER MONTARIA
  
  $lb('lbDetBtn').addEventListener('click',()=>mtOpen());
  $lb('lbStatsBtn').addEventListener('click',()=>lbOpen('lbStatsOv'));
  document.querySelectorAll('#lobby .lbMode').forEach(e=>{const pick=()=>{if(e.dataset.mode==='boss'){lbToast('Grande Chefe chega em breve');return}LB.mode=e.dataset.mode;lbRenderMode()};
    e.addEventListener('click',pick);e.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();pick()}})});
  $lb('lbPlay').addEventListener('click',lbPlay);
  $lb('lbMailBtn').addEventListener('click',()=>lbOpen('lbMail'));
  $lb('lbCfgBtn').addEventListener('click',()=>lbOpen('lbCfg'));
  $lb('lbPlayer').addEventListener('click',()=>lbOpen('lbCfg'));
  document.querySelectorAll('#lobby [data-soon]').forEach(e=>e.addEventListener('click',()=>lbToast(e.dataset.soon+' em breve')));
  document.querySelectorAll('#lobby [data-close]').forEach(b=>b.addEventListener('click',()=>lbClose(b.dataset.close)));
  document.querySelectorAll('#lobby .lbOv').forEach(o=>o.addEventListener('click',e=>{if(e.target===o)lbClose(o.id)}));
  $lb('lbMList').addEventListener('click',e=>{const b=e.target.closest('.lbMi');if(b){LB.mail=b.dataset.id;lbRenderMail()}});
  $lb('lbNameOk').addEventListener('click',()=>{lbClose('lbCfg');if((PROG.tickets|0)>0)renameOpen();else shopOpen('gold','misc')});   // V137: troca de nome so com Ticket
  $lb('lbNameIn').addEventListener('keydown',e=>{if(e.key==='Enter')$lb('lbNameOk').click()});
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
// V136: valor nas pilulas do lobby: ate 9.999 inteiro; acima disso compacto (12,3K / 1,2M) para caber na pilula
function curFmt(n){n=Math.max(0,+n||0);if(n<10000)return Math.floor(n).toLocaleString('pt-BR');if(n<1e6)return(n/1e3).toFixed(n<1e5?1:0).replace('.',',').replace(/,0$/,'')+'K';return(n/1e6).toFixed(n<1e7?2:1).replace('.',',').replace(/,?0+$/,'')+'M'}
// ===================================================================================================================
// CONTA: Supabase Auth. Ao abrir o jogo entra sozinho numa conta anônima; o jogador pode cadastrar e-mail (a conta vira permanente com o mesmo progresso).
// Ouro e compras são calculados NO SERVIDOR (funções do banco, arquivo supabase_v83.sql). Se o servidor ainda não estiver configurado, o jogo usa o modo local.
// ===================================================================================================================
const ACC={sb:null,user:null,server:false,ready:false,err:'',recovery:false,p3:false,tkPrice:0};   // p3 = servidor com cristais/identidade (01_estrutura.sql do Pacote 3)
// V143: o link do e-mail volta para o jogo com o resultado na URL (#access_token=...&type=... ou #error=...). O supabase-js apaga isso da URL, por isso guardamos aqui ANTES.
const ACC_URL=(function(){try{const p=new URLSearchParams((location.hash||'').replace(/^#/,'')),q=new URLSearchParams(location.search||''),g=k=>p.get(k)||q.get(k)||'';
  const err=g('error_description')||g('error');return{type:g('type'),err:err?String(err).replace(/\+/g,' '):'',code:g('error_code'),has:!!(g('access_token')||g('code')||err||g('type')),done:false}}catch(_){return{has:false,done:true}}})();
function accRedirect(){return location.origin+location.pathname.replace(/index\.html$/i,'')}   // sem 'index.html': e o endereco que precisa estar na lista de Redirect URLs do Supabase
function accErrMsg(e){const m=String((e&&e.message)||e||'');
  if(/already|registered|exists|taken/i.test(m))return 'Este e-mail já tem conta. Use "JÁ TENHO CONTA" para entrar com ele.';
  if(/rate.?limit|too many|seconds/i.test(m))return 'Muitos pedidos em pouco tempo. Aguarde alguns minutos e tente de novo.';
  if(/redirect/i.test(m))return 'O endereço do jogo não está liberado no Supabase (Authentication > URL Configuration > Redirect URLs).';
  return m||'Não foi possível concluir.'}
function accUrlNotice(){
  if(!ACC_URL||!ACC_URL.has||ACC_URL.done)return;ACC_URL.done=true;
  try{const q=new URLSearchParams(location.search);['code','error','error_code','error_description'].forEach(k=>q.delete(k));const qs=q.toString();history.replaceState(null,'',location.pathname+(qs?'?'+qs:''))}catch(_){}
  if(ACC_URL.type==='recovery'&&!ACC_URL.err)return;   // o fluxo de nova senha abre a janela sozinho
  const msg=document.getElementById('lbAccMsg');if(!msg)return;
  accOpen();
  if(ACC_URL.err){const exp=ACC_URL.code==='otp_expired'||/expired|invalid|used/i.test(ACC_URL.err);
    msg.style.color='';msg.textContent=exp?'O link de confirmação expirou ou já foi usado. Toque em REENVIAR (ou cadastre o e-mail de novo) e abra o link mais recente.':'Não foi possível confirmar o e-mail: '+ACC_URL.err;return}
  const u=ACC.user;
  if(u&&u.email&&!u.is_anonymous&&!u.new_email){msg.style.color='#86efac';msg.textContent='E-mail confirmado! Agora crie uma senha abaixo para entrar em outros aparelhos.';try{lbToast('E-mail confirmado!')}catch(_){}}
  else if(u&&u.new_email){msg.style.color='';msg.textContent='Quase lá: ainda falta confirmar '+u.new_email+'.'}
}
document.addEventListener('visibilitychange',()=>{   // V143: voltou do app de e-mail: confere sozinho se o e-mail ja foi confirmado
  if(document.hidden||!ACC.sb||!ACC.user||!ACC.user.new_email)return;
  ACC.sb.auth.refreshSession().then(r=>{const nu=r&&r.data&&r.data.user;if(nu&&!nu.new_email&&nu.email){ACC.user=nu;accRenderWin();try{lbToast('E-mail confirmado!')}catch(_){}}}).catch(()=>{})});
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
  ACC.ready=true;accPendingAbandon();accRenderWin();lbEconRefresh();try{accUrlNotice()}catch(_){}
}
async function accPull(){
  let r=await ACC.sb.rpc('fb_get_profile',{p_name:PROG.name||''});
  if(r.error){ACC.server=false;ACC.err=r.error.message;netLog('perfil: '+r.error.message);return}
  let d=r.data||{};
  if(!d.migrated){   // V84: primeira vez desta conta no servidor: leva o XP/maestria deste aparelho UMA vez (o servidor limita os valores)
    let mig=false;try{mig=localStorage.getItem('fb_mig')==='1'}catch(_){}
    const hs={};if(!mig)for(const k in (PROG.heroes||{})){const h=PROG.heroes[k]||{};hs[heroToSrv(k)]={mp:h.mp|0,g:h.g|0,w:h.w|0,b:h.b|0}}
    const m=await ACC.sb.rpc('fb_migrate',{p_xp:mig?0:(PROG.xp|0),p_games:mig?0:(PROG.games|0),p_wins:mig?0:(PROG.wins|0),p_heroes:hs});
    if(m.error)netLog('migração: '+m.error.message);else{try{localStorage.setItem('fb_mig','1')}catch(_){}d=m.data||d}
  }
  ACC.server=true;ACC.err='';
  PROG.coins=d.coins|0;PROG.frames=Array.isArray(d.frames)?d.frames:[];PROG.frame=d.frame||'';if(d.name&&!PROG.name)PROG.name=d.name;
  PROG.xp=d.xp|0;PROG.games=d.games|0;PROG.wins=d.wins|0;PROG.heroes=heroMapKeys((d.heroes&&typeof d.heroes==='object')?d.heroes:{});
  try{const md=ACC.user&&ACC.user.user_metadata;if(md&&(md.pilot==='m'||md.pilot==='f')){PROG.pilot=md.pilot;if(md.pilot_name&&!PROG.name)PROG.name=md.pilot_name}}catch(_){}
  await accIdentity();   // V137: piloto/nome travados, cristais e tickets vem do servidor
    progSave();lbEconRefresh();try{if(document.getElementById('lobby'))lbRender()}catch(_){}
}
// ----- V137: identidade travada + cristais + Ticket de Codinome (fb_me / fb_identity_create / fb_buy_rename_ticket / fb_rename) -----
function accIdApply(d){
  if(!d||typeof d!=='object')return;
  if(typeof d.coins==='number')PROG.coins=Math.max(0,d.coins|0);   // V138: a compra do pacote de ouro devolve o ouro novo
  PROG.gems=Math.max(0,Number(d.gems)||0);PROG.tickets=Math.max(0,d.rename_tickets|0);if((d.ticket_price|0)>0)ACC.tkPrice=d.ticket_price|0;
  if(d.exists){PROG.name=String(d.name||PROG.name||'');PROG.pilot=d.pilot==='f'?'f':'m'}
  progSave();try{lbEconRefresh();if(document.getElementById('lobby'))lbRender()}catch(_){}
}
async function accGoldPacks(){   // V138: pacotes de ouro vindos do servidor (fb_gold_pack_list)
  try{const r=await ACC.sb.rpc('fb_gold_pack_list');
    if(!r.error&&Array.isArray(r.data)&&r.data.length)ACC.goldPacks=r.data.map(x=>({code:String(x.code),gems:x.gems_price|0,coins:x.coins|0})).filter(x=>x.code&&x.gems>0&&x.coins>0)}
  catch(_){}
}
async function accIdentity(){
  try{const r=await ACC.sb.rpc('fb_me',{p_name:PROG.name||'',p_pilot:PROG.pilot||''});
    if(r.error){ACC.p3=false;netLog('cristais/identidade: '+r.error.message);return}
    ACC.p3=true;accIdApply(r.data);await accGoldPacks();await rkMeQuiet()}
  catch(e){ACC.p3=false}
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
  return accRpc('fb_award',{p_result:res,p_mode:mode,p_hero:heroToSrv(hr||''),p_active:!!active,p_best:Math.max(0,Math.round(best||0))})
    .then(d=>{accApply(d,hr);lbEconRefresh();return{server:true,gold:d.gold|0,xp:d.xp_gained|0,mp:d.mp_gained|0,note:d.note||''}})
    .catch(e=>{logErr('award',e);return{server:false,failed:true,gold:0,note:'Servidor indisponível: o resultado não foi registrado'}});
}
// ----- abandono: marca a partida online em andamento; se o jogo fechar no meio, o castigo (-20) é aplicado na próxima abertura -----
function liveSet(on){try{if(on)localStorage.setItem('fb_live',String(Date.now()));else localStorage.removeItem('fb_live')}catch(_){}}
function accPendingAbandon(){let t=0;try{t=+localStorage.getItem('fb_live')||0}catch(_){}if(!t)return;liveSet(false);accReport('abandon','pvp','',true,0).then(r=>{if(r.gold<0)setTimeout(()=>lbToast('Partida online abandonada: '+r.gold+' de ouro'),1200)})}
function econAbandonNow(){try{if(NET.ranked)rkReport('surrender',true)}catch(_){}accReport('abandon','pvp','',true,0)}   // V139: sair no meio de partida ranqueada = rendicao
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
const PE_ANIM={};   // V106: animacao de vitoria no pos-batalha
function peStop(id){
  if(PE_ANIM[id]){clearInterval(PE_ANIM[id]);delete PE_ANIM[id]}
  const box=document.querySelector('#'+id+' .peImg');if(!box)return;
  const im=box.querySelector('img');if(im){fbUiRemove(im);im.style.display=''}
}
function peVictory(id,h,side){
 const im=document.querySelector('#'+id+' .peImg img');if(!im)return false;
 fbUiBind(im,fbCryonSide(side)?'Cryon':h,pilotOf(side),true,'posbatalha',false);return true;
}
function peRender(win,leftWon){
  const L=document.getElementById('peL'),R=document.getElementById('peR'),T=document.getElementById('peTitle');
  T.textContent=win?'VITÓRIA':'DERROTA';T.className='peTitle '+(win?'win':'lose');
  const nmL=online?(mySide==='player'?'VOCÊ':'OPONENTE'):'VOCÊ',nmR=online?(mySide==='enemy'?'VOCÊ':'OPONENTE'):'IA';
  const fill=(el,h,won,who)=>{const im=el.querySelector('img'),sd=el.id==='peL'?'player':'enemy';peStop(el.id);const cryonCard=fbCryonPortrait(sd);im.src=won?(cryonCard||stageOf(h,sd)):'imagens/lapide.png';if(won)peVictory(el.id,h,sd);el.classList.toggle('won',won);el.classList.toggle('lost',!won);
    el.querySelector('b').textContent=who+' · '+(cryonCard?(AUTH.v2?'CRYON':'CRYON · TESTE'):heroDisp(h).toUpperCase());el.querySelector('small').textContent=won?'VENCEDOR':'DERROTADO'};
  fill(L,hero,leftWon,nmL);fill(R,enemyHero,!leftWon,nmR);
}
// ===================================================================================================================
// QUEDA DE CONEXÃO (online): cada aparelho manda um "sinal de vida" a cada 1,5 s. Sem sinal do oponente por 3 s -> aguarda 10 s (relógio do turno parado).
// Se ele voltar, a partida continua (as ações que ele perdeu são reenviadas). Se não voltar: vitória por W.O. No máximo 3 quedas por partida.
// Se quem caiu fui EU (sem internet), o aviso muda; passados os 10 s eu perco a partida (sem ouro).
// ===================================================================================================================
const DC={on:false,who:'',t0:0,count:0,iv:0,last:0,el:null,WAIT:10000,SILENT:3000,MAX:3};
NET.sent=[];NET.lastHb=0;NET.wo=false;NET.woSelf=false;NET.peerFrame='';NET.peerXp=null;NET.rmMe=false;NET.rmPeer=false;NET.rmT=0;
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
function lbEconRefresh(){try{const c=document.getElementById('lbCoins');if(c)c.textContent=curFmt(PROG.coins);const gm=document.getElementById('lbGems');if(gm)gm.textContent=curFmt(PROG.gems);const s=document.getElementById('lbShopCoins');if(s)s.textContent=coinFmt(PROG.coins);
  avFrameSet(document.querySelector('#lobby .lbAv'),PROG.frame);if(document.getElementById('lbShop')&&document.getElementById('lbShop').classList.contains('show'))shopRender()}catch(_){}}
(function lbV83(){
  const st=document.getElementById('lbStage');if(!st)return;
  const mk=(html)=>{const d=document.createElement('div');d.innerHTML=html;const el=d.firstElementChild;st.appendChild(el);return el};
  mk('<div class="lbOv" id="lbShop"><div class="lbShopBox lbBrass"><button type="button" class="lbClose" data-close="lbShop" aria-label="Fechar">✕</button>'
    +'<h2>LOJA<div class="lbShopCur" id="lbShopCur"><button type="button" class="on" data-cur="gold" aria-label="Loja de ouro"><i class="peCoin"></i><b id="lbShopCoins">0</b></button><button type="button" data-cur="gem" aria-label="Loja de cristais"><i class="peGem"></i><b id="lbShopGems">0</b></button></div></h2>'
    +'<div class="lbShopPane" id="lbShopGold"><div class="lbShopTabs" id="lbShopCats"></div><div class="lbShopGrid" id="lbShopGrid"></div></div>'
    +'<div class="lbShopPane hidden" id="lbShopGem"><div class="lbShopTabs"><button type="button" class="on">PACOTES DE CRISTAIS</button><span class="lbShopRate">R$ 1 = 5 cristais</span></div><div class="lbShopGrid gem" id="lbShopGemGrid"></div></div>'
    +'<div class="lbMsg lbShopMsg" id="lbShopMsg"></div></div></div>');
  mk('<div class="lbOv" id="lbRename"><div class="lbCfgBox lbBrass lbRnBox"><button type="button" class="lbClose" data-close="lbRename" aria-label="Fechar">✕</button>'
    +'<h2>TROCAR NOME</h2><div class="lbRnInfo">Nome atual: <b id="lbRnCur"></b><br>Gasta 1 Ticket de Codinome (você tem <b id="lbRnTk">0</b>).</div>'
    +'<label class="lbLbl" for="lbRnIn">Novo nome</label><div class="lbRow"><input id="lbRnIn" maxlength="16" autocomplete="off" placeholder="2 a 16 caracteres"><button type="button" id="lbRnOk" class="lbOk">CONFIRMAR</button></div>'
    +'<div class="lbMsg" id="lbRnMsg"></div></div></div>');
  mk('<div class="lbOv" id="lbAcc"><div class="lbCfgBox lbBrass lbAccBox"><button type="button" class="lbClose" data-close="lbAcc" aria-label="Fechar">✕</button>'
    +'<h2>CONTA</h2><div class="lbAccSt" id="lbAccSt"></div><div id="lbAccForm"></div><div class="lbMsg" id="lbAccMsg"></div></div></div>');
  for(const id of ['lbShop','lbAcc','lbRename']){const o=document.getElementById(id);o.addEventListener('click',e=>{if(e.target===o)lbClose(id)});o.querySelector('[data-close]').addEventListener('click',()=>lbClose(id))}
  const coin=document.getElementById('lbCoinBtn');if(coin)coin.addEventListener('click',()=>shopOpen('gold'));
  const gemB=document.getElementById('lbGemBtn');if(gemB)gemB.addEventListener('click',()=>shopOpen('gem'));   // V136: o '+' do cristal abre a aba CRISTAL
  document.getElementById('lbShopCur').addEventListener('click',e=>{const b=e.target.closest('button[data-cur]');if(b)shopTab(b.dataset.cur)});
  for(const id of ['lbChat']){const o=document.getElementById(id);if(o)o.addEventListener('click',e=>{if(e.target===o)lbClose(id)})}
  const cfgBox=document.querySelector('#lbCfg .lbCfgBox'),sb=document.getElementById('lbSndBtn');
  if(cfgBox&&sb){const r=document.createElement('div');r.className='lbRow';sb.parentNode.insertBefore(r,sb);r.appendChild(sb);const a=document.createElement('button');a.type='button';a.className='lbOk lbSnd';a.id='lbAccBtn';a.textContent='CONTA E LOGIN';r.appendChild(a);
    a.addEventListener('click',()=>{lbClose('lbCfg');accOpen()})}
  if(cfgBox){const fb=document.createElement('button');fb.type='button';fb.className='lbOk lbSnd';fb.id='lbFramesBtn';fb.textContent='MINHAS MOLDURAS';fb.addEventListener('click',()=>{lbClose('lbCfg');lbFramesOpen()});
    const sp=document.createElement('button');sp.type='button';sp.className='lbOk lbSnd';sp.id='lbSupBtn';sp.textContent='SUPORTE';sp.addEventListener('click',()=>{lbClose('lbCfg');supOpen()});   // V143
    const fr=document.createElement('div');fr.className='lbRow';fr.appendChild(fb);fr.appendChild(sp);cfgBox.insertBefore(fr,cfgBox.querySelector('.lbVer'))}   // V139
  document.getElementById('lbShopGrid').addEventListener('click',e=>{const b=e.target.closest('button[data-fr]');if(b){shopAct(b.dataset.fr,b.dataset.act);return}const g=e.target.closest('button[data-gp]');if(g){shopGoldPack(g.dataset.gp,g);return}const t=e.target.closest('button[data-tk]');if(t){shopTicket(t.dataset.tk,t);return}const sh=e.target.closest('button[data-sh]');if(sh)shopShield(sh.dataset.sh,sh)});
  document.getElementById('lbShopCats').addEventListener('click',e=>{const b=e.target.closest('button[data-cat]');if(b)shopCat(b.dataset.cat)});
  document.getElementById('lbShopGemGrid').addEventListener('click',e=>{if(e.target.closest('button[data-pack]'))document.getElementById('lbShopMsg').textContent='Compra de cristais com dinheiro real: em breve.'});
  document.getElementById('lbRnOk').addEventListener('click',()=>renameDo());document.getElementById('lbRnIn').addEventListener('keydown',e=>{if(e.key==='Enter')renameDo()});
  document.getElementById('lbAccForm').addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(b)accAct(b.dataset.a)});
})();
// V137: LOJA. Secao CRISTAL = so os pacotes (V143: R$ 1 = 5 cristais; sem cobranca ainda). Secao OURO = a loja de verdade, com categorias; cada item pode custar ouro, cristal ou os dois.
const SHIELD={gems:50,coins:1000,losses:2};   // V144: ESCUDO DE ELO: 50 cristais OU 1.000 ouro (1 cristal = 20 ouro) = 2 protecoes; 1 uso por dia (zera 0:00, Brasilia). O servidor e quem manda.
const GEM_PER_REAL=5;   // V143: quantos cristais valem R$ 1 (troque aqui e no texto 'R$ 1 = 5 cristais' da loja)
const GEM_PACKS=[{g:100,s:30},{g:250,s:36},{g:500,s:42},{g:1000,s:50}].map(p=>({g:p.g,s:p.s,rs:p.g/GEM_PER_REAL}));   // V144: pacotes de 100/250/500/1000 cristais; o preco em R$ sai de GEM_PER_REAL
const SHOP_CATS=[{id:'misc',nm:'DIVERSOS'},{id:'skins',nm:'SKINS'},{id:'emojis',nm:'EMOJIS'},{id:'relics',nm:'RELÍQUIAS'}];   // 'RELÍQUIAS' = nome PROVISORIO da categoria de joias/artefatos: troque aqui
const SHOP_CAT_SOON={skins:'Skins para montarias e pilotos chegam em breve.',emojis:'Novos emojis de batalha chegam em breve.',relics:'Joias e artefatos com bônus chegam em breve.'};
const TICKET_RENAME={nm:'Ticket de Codinome',price:1000};   // o preco de verdade vem do servidor (fb_me.ticket_price)
let SHOP_TAB='gold',SHOP_CAT='misc';
// V138: pacotes de OURO comprados com CRISTAIS (1 cristal = 20 ouro). A lista e os precos vem do servidor (fb_gold_pack_list); esta e so a reserva para exibir.
const GOLD_PACKS_FALLBACK=[{code:'gold_2000',gems:100,coins:2000},{code:'gold_5000',gems:250,coins:5000},{code:'gold_10000',gems:500,coins:10000}];
function goldPacks(){return(ACC.goldPacks&&ACC.goldPacks.length)?ACC.goldPacks:GOLD_PACKS_FALLBACK}
// confirmacao com segundo toque (3,5 s) para gastar cristais (valem dinheiro real)
const CONF={key:'',t:0};let SHOP_BUSY=false;
function shopConfirm(key,btn){
  if(CONF.key===key&&Date.now()-CONF.t<3500)return true;
  CONF.key=key;CONF.t=Date.now();if(btn){btn.classList.add('conf');btn.textContent='CONFIRMAR?'}
  setTimeout(()=>{if(CONF.key===key){CONF.key='';try{if(document.getElementById('lbShop').classList.contains('show'))shopRender()}catch(_){}}},3600);
  return false}
function shopTab(t){SHOP_TAB=t==='gem'?'gem':'gold';document.querySelectorAll('#lbShopCur button').forEach(b=>b.classList.toggle('on',b.dataset.cur===SHOP_TAB));
  document.getElementById('lbShopGold').classList.toggle('hidden',SHOP_TAB==='gem');document.getElementById('lbShopGem').classList.toggle('hidden',SHOP_TAB!=='gem');
  document.getElementById('lbShopMsg').textContent=SHOP_TAB==='gem'?'Compra de cristais com dinheiro real: em breve.':(ACC.server?'':'Modo local: o ouro e as compras ficam só neste aparelho até o servidor ser configurado.')}
function shopCat(c){if(!SHOP_CATS.some(x=>x.id===c))c='misc';SHOP_CAT=c;document.getElementById('lbShopMsg').textContent='';shopRender()}
function shopOpen(t,c){lbOpen('lbShop');if(c&&SHOP_CATS.some(x=>x.id===c))SHOP_CAT=c;shopTab(t||'gold');shopRender()}
function shopGemRender(){
  document.getElementById('lbShopGemGrid').innerHTML=GEM_PACKS.map(p=>'<div class="shCard gem"><div class="shPrev"><i class="peGem big" style="--gs:'+p.s+'px"></i></div><b>'+p.g.toLocaleString('pt-BR')+'</b><small>cristais</small><button type="button" class="shBtn real" data-pack="'+p.g+'">R$ '+p.rs+',00</button></div>').join('');
}
function shopGoldCard(p,i){
  const can=(PROG.gems|0)>=p.gems&&ACC.server&&ACC.p3,sz=[30,38,48][i]||48;
  return '<div class="shCard gold"><div class="shPrev"><i class="peCoin big" style="--gs:'+sz+'px"></i></div><b>'+coinFmt(p.coins)+'</b><small>ouro</small>'
    +'<button type="button" class="shBtn buy'+(can?'':' poor')+'" data-gp="'+p.code+'"><i class="peGem"></i>'+coinFmt(p.gems)+'</button></div>';
}
function shopShieldCard(){
  const s=PROG.sh||{},pg=s.pg||SHIELD.gems,pc=s.pc||SHIELD.coins,have=s.stock|0,on=!!ACC.sh,canG=on&&(PROG.gems|0)>=pg,canC=on&&(PROG.coins|0)>=pc,armed=s.armed|0;
  const sub=armed>0?'ATIVO · protege '+armed+(armed>1?' derrotas':' derrota'):(have>0?'Você tem '+have+' · ative no Ranqueado':'Protege '+SHIELD.losses+' derrotas · você ativa');
  return '<div class="shCard shield"><div class="shPrev"><svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><defs><linearGradient id="shG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bdf3ff"/><stop offset="1" stop-color="#2b70c9"/></linearGradient></defs><path d="M32 4l24 9v18c0 15-10 25-24 30C18 56 8 46 8 31V13z" fill="url(#shG)" stroke="#ffe28a" stroke-width="3" stroke-linejoin="round"/><path d="M32 12l16 6v12c0 10-7 17-16 21-9-4-16-11-16-21V18z" fill="rgba(255,255,255,.22)"/><path d="M24 31l6 6 11-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></div>'
    +'<b>Escudo de ELO</b><small>'+sub+'</small>'
    +'<button type="button" class="shBtn buy sm'+(canC?'':' poor')+'" data-sh="coins"><i class="peCoin"></i>'+coinFmt(pc)+'</button>'
    +'<button type="button" class="shBtn buy sm'+(canG?'':' poor')+'" data-sh="gems"><i class="peGem"></i>'+coinFmt(pg)+'</button></div>';
}
function shopTicketCard(){
  const price=ACC.tkPrice||TICKET_RENAME.price,n=PROG.tickets|0,can=(PROG.gems|0)>=price&&ACC.server&&ACC.p3;
  return '<div class="shCard tkt"><div class="shPrev"><svg viewBox="0 0 64 40" width="64" height="40" aria-hidden="true"><path d="M4 6h56v10a4 4 0 000 8v10H4V24a4 4 0 000-8z" fill="#f4d27a" stroke="#6b3f0a" stroke-width="2.5"/><path d="M42 8v24" stroke="#6b3f0a" stroke-width="2" stroke-dasharray="3 3"/><path d="M12 14h22M12 20h18M12 26h14" stroke="#8a5b12" stroke-width="2.5" stroke-linecap="round"/></svg></div>'
    +'<b>'+TICKET_RENAME.nm+'</b><small>'+(n>0?'Você tem '+n:'Troca de nome · 1 uso')+'</small>'
    +(n>0?'<button type="button" class="shBtn" data-tk="use">USAR TICKET</button>':'')
    +'<button type="button" class="shBtn buy'+(can?'':' poor')+(n>0?' sm':'')+'" data-tk="buy"><i class="peGem"></i>'+coinFmt(price)+'</button></div>';
}
function shopRender(){
  document.getElementById('lbShopCoins').textContent=curFmt(PROG.coins);document.getElementById('lbShopGems').textContent=curFmt(PROG.gems);shopGemRender();
  document.getElementById('lbShopCats').innerHTML=SHOP_CATS.map(c=>'<button type="button" data-cat="'+c.id+'"'+(c.id===SHOP_CAT?' class="on"':'')+'>'+c.nm+'</button>').join('');
  const grid=document.getElementById('lbShopGrid');
  if(SHOP_CAT!=='misc'){grid.innerHTML='<div class="shSoon"><b>EM BREVE</b><span>'+(SHOP_CAT_SOON[SHOP_CAT]||'')+'</span></div>';return}
  // V139: as molduras NAO sao mais vendidas: viraram recompensa do Ranqueado (quem ja comprou continua com a sua, permanente)
  let h=shopTicketCard()+shopShieldCard()+goldPacks().map(shopGoldCard).join('');
  grid.innerHTML=h;
}
// V137: compra do Ticket de Codinome (cristais) e troca de nome. Tudo calculado no servidor (fb_buy_rename_ticket / fb_rename).
function idErrMsg(e){const m=String((e&&e.message)||e||'');
  if(/insufficient_gems/.test(m))return 'Cristais insuficientes.';
  if(/insufficient_coins/.test(m))return 'Ouro insuficiente.';
  if(/shield_disabled/.test(m))return 'O Escudo de ELO chega em breve.';
  if(/no_ticket/.test(m))return 'Você não tem Ticket de Codinome. Compre um na loja.';
  if(/same_name/.test(m))return 'Esse já é o seu nome atual.';
  if(/invalid_name/.test(m))return 'Nome inválido: use 2 a 16 caracteres (letras, números e espaço).';
  if(/invalid_pilot/.test(m))return 'Escolha o piloto.';
  if(/identity_exists/.test(m))return 'Seu piloto e nome já estão definidos.';
  if(/item_unavailable/.test(m))return 'Item indisponível no momento.';
  if(/no_profile/.test(m))return 'Perfil não encontrado no servidor. Feche e abra o jogo.';
  if(/login_required|JWT/i.test(m))return 'Sem conexão com a conta. Tente de novo.';
  return 'Não foi possível concluir: '+m}
async function shopTicket(act,btn){
  const msg=document.getElementById('lbShopMsg');
  if(act==='use'){if((PROG.tickets|0)>0){lbClose('lbShop');renameOpen()}return}
  if(!(ACC.server&&ACC.p3)){msg.textContent='Indisponível: o servidor de cristais ainda não está ativo (rode o 01_estrutura.sql).';return}
  const price=ACC.tkPrice||TICKET_RENAME.price;
  if((PROG.gems|0)<price){msg.textContent='Cristais insuficientes: faltam '+coinFmt(price-(PROG.gems|0));return}
  if(SHOP_BUSY)return;
  if(!shopConfirm('tk',btn)){msg.textContent='Toque de novo para confirmar: Ticket de Codinome por '+coinFmt(price)+' cristais.';return}
  CONF.key='';SHOP_BUSY=true;msg.textContent='Comprando...';
  try{const d=await accRpc('fb_buy_rename_ticket');accIdApply(d);msg.textContent='Ticket de Codinome comprado! Use em USAR TICKET ou em Configurações.'}
  catch(e){msg.textContent=idErrMsg(e)}
  SHOP_BUSY=false;lbEconRefresh();
}
function shieldApply(d){   // d vem do servidor: {stock, armed_left, losses, price_gems, price_coins, enabled, gems?, coins?}
  if(!d||typeof d!=='object')return;
  PROG.sh={stock:Math.max(0,d.stock|0),armed:Math.max(0,d.armed_left|0),pg:(d.price_gems|0)||SHIELD.gems,pc:(d.price_coins|0)||SHIELD.coins,losses:(d.losses|0)||SHIELD.losses,on:d.enabled!==false};
  if(typeof d.coins==='number')PROG.coins=Math.max(0,d.coins|0);if(typeof d.gems==='number')PROG.gems=Math.max(0,Number(d.gems)||0);
  progSave();try{lbEconRefresh();const s=document.getElementById('lbShop');if(s&&s.classList.contains('show'))shopRender();rkSelRender()}catch(_){}}
async function shieldMe(){   // estoque e estado do escudo (ACC.sh=false se o 09_escudo_elo_parte1.sql ainda nao foi instalado)
  if(!(ACC.server&&ACC.p3&&ACC.sb))return;
  try{const d=await accRpc('fb_shield_me');ACC.sh=true;shieldApply(d)}catch(e){ACC.sh=false}}
async function shopShield(cur,btn){
  const msg=document.getElementById('lbShopMsg');if(SHOP_BUSY)return;
  if(!(ACC.server&&ACC.p3&&ACC.sh)){msg.textContent='Escudo de ELO ainda não está ativo no servidor (falta rodar o 09_escudo_elo_parte1.sql).';return}
  if(PROG.sh&&PROG.sh.on===false){msg.textContent='O Escudo de ELO chega em breve.';return}
  const s=PROG.sh||{},isG=cur==='gems',price=isG?(s.pg||SHIELD.gems):(s.pc||SHIELD.coins);
  if((isG?(PROG.gems|0):(PROG.coins|0))<price){msg.textContent=(isG?'Cristais':'Ouro')+' insuficientes: faltam '+coinFmt(price-(isG?(PROG.gems|0):(PROG.coins|0)));return}
  if(!shopConfirm('sh:'+cur,btn)){msg.textContent='Toque de novo para confirmar: Escudo de ELO por '+coinFmt(price)+(isG?' cristais.':' de ouro.');return}
  CONF.key='';SHOP_BUSY=true;msg.textContent='Comprando...';
  try{const d=await accRpc('fb_buy_elo_shield',{p_currency:cur});shieldApply(d);msg.textContent='Escudo de ELO comprado! Ative no Ranqueado quando quiser: ele protege '+SHIELD.losses+' derrotas.'}
  catch(e){msg.textContent=idErrMsg(e)}
  SHOP_BUSY=false;lbEconRefresh();
}
let SH_CONF=0;
async function shieldActivate(){   // botao da tela RANQUEADO: toque duplo para confirmar
  const b=document.getElementById('rsShield'),s=PROG.sh||{};if(!b||!ACC.sh||(s.stock|0)<1||(s.armed|0)>0)return;
  const now=Date.now();if(now-SH_CONF>3500){SH_CONF=now;b.textContent='TOQUE DE NOVO PARA ATIVAR';setTimeout(()=>{if(Date.now()-SH_CONF>=3400)rkSelRender()},3600);return}
  SH_CONF=0;b.disabled=true;
  try{const d=await accRpc('fb_shield_activate');shieldApply(d);rkToast('Escudo de ELO ativo: suas próximas '+SHIELD.losses+' derrotas ranqueadas não tiram pontos.')}
  catch(e){const m=String((e&&e.message)||e);rkToast(/match_active/.test(m)?'Termine a partida ranqueada em andamento antes de ativar.':(/already_armed/.test(m)?'O escudo já está ativo.':(/no_stock/.test(m)?'Você não tem Escudo de ELO. Compre na loja.':'Não foi possível ativar agora.')));shieldMe()}
  b.disabled=false;rkSelRender()}
async function shopGoldPack(code,btn){
  const msg=document.getElementById('lbShopMsg'),p=goldPacks().find(x=>x.code===code);if(!p||SHOP_BUSY)return;
  if(!(ACC.server&&ACC.p3)){msg.textContent='Indisponível: o servidor de cristais ainda não está ativo (rode o 01_estrutura.sql e o 04_pacotes_ouro.sql).';return}
  if((PROG.gems|0)<p.gems){msg.textContent='Cristais insuficientes: faltam '+coinFmt(p.gems-(PROG.gems|0));return}
  if(!shopConfirm('gp:'+code,btn)){msg.textContent='Toque de novo para confirmar: '+coinFmt(p.coins)+' de ouro por '+coinFmt(p.gems)+' cristais.';return}
  CONF.key='';SHOP_BUSY=true;msg.textContent='Comprando...';
  try{const d=await accRpc('fb_buy_gold_pack',{p_code:code});accIdApply(d);msg.textContent='+'+coinFmt(p.coins)+' de ouro!'}
  catch(e){msg.textContent=idErrMsg(e)}
  SHOP_BUSY=false;lbEconRefresh();
}
function renameOpen(){lbOpen('lbRename');$lb('lbRnIn').value='';$lb('lbRnMsg').textContent='';$lb('lbRnCur').textContent=PROG.name||'';$lb('lbRnTk').textContent=(PROG.tickets|0);setTimeout(()=>{try{$lb('lbRnIn').focus()}catch(_){}},60)}
async function renameDo(){
  const msg=$lb('lbRnMsg'),v=$lb('lbRnIn').value.replace(/\s+/g,' ').trim();
  if(!(ACC.server&&ACC.p3)){msg.textContent='Indisponível: servidor de cristais não ativo.';return}
  if(v.length<2||v.length>16||!/^[A-Za-zÀ-ÿ0-9 ]+$/.test(v)){msg.textContent='Use 2 a 16 caracteres: letras, números e espaço.';return}
  if(v===PROG.name){msg.textContent='Esse já é o seu nome atual.';return}
  $lb('lbRnOk').disabled=true;msg.textContent='Salvando...';
  try{const d=await accRpc('fb_rename',{p_name:v});accIdApply(d);lbClose('lbRename');lbToast('Nome alterado para '+PROG.name)}
  catch(e){msg.textContent=idErrMsg(e)}
  $lb('lbRnOk').disabled=false;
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
  if(pend){stEl.innerHTML='Confirme o e-mail <b>'+lbEsc(u.new_email)+'</b>: abra o link que enviamos e volte para o jogo (se não chegou, veja o spam ou toque em REENVIAR).'+srv;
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
      const r=await sb.auth.updateUser({email:em},{emailRedirectTo:accRedirect()});if(r.error)throw r.error;ACC.user=r.data.user;ok('Enviamos um link para '+em+'. Abra o link (veja também o spam), volte ao jogo e toque em JÁ CONFIRMEI.');accRenderWin();return}
    if(a==='refresh'){const r=await sb.auth.refreshSession();if(r.error)throw r.error;ACC.user=(await sb.auth.getUser()).data.user;accRenderWin();ok(ACC.user&&!ACC.user.new_email?'E-mail confirmado!':'Ainda não confirmado.');return}
    if(a==='pw'){const pw=v('accPw');if(pw.length<6)return bad('A senha precisa de 6 caracteres ou mais.');const r=await sb.auth.updateUser({password:pw});if(r.error)throw r.error;ACC.recovery=false;ok('Senha salva!');accRenderWin();return}
    if(a==='login'){const em=v('accEm2'),pw=v('accPw2');if(!em||!pw)return bad('Digite e-mail e senha.');
      if(!confirm('Entrar em outra conta? O progresso desta conta convidado fica para trás.'))return;
      const r=await sb.auth.signInWithPassword({email:em,password:pw});if(r.error)throw r.error;ACC.user=r.data.user;await accPull();ok('Bem-vindo de volta!');accRenderWin();lbRender();return}
    if(a==='forgot'){const em=v('accEm2')||v('accEm');if(!/^\S+@\S+\.\S+$/.test(em))return bad('Digite seu e-mail no campo acima.');const r=await sb.auth.resetPasswordForEmail(em,{redirectTo:accRedirect()});if(r.error)throw r.error;ok('Enviamos um link para criar uma nova senha.');return}
    if(a==='logout'){if(!confirm('Sair da conta neste aparelho?'))return;await sb.auth.signOut();const r=await sb.auth.signInAnonymously();if(r.error)throw r.error;ACC.user=r.data.user;await accPull();ok('Você saiu. Agora está como convidado.');accRenderWin();lbRender();return}
  }catch(e){bad(accErrMsg(e))}
}
// ===================================================================================================================
// ganchos nas funções que já existiam
// ===================================================================================================================
{const _e=enterBattleNow;enterBattleNow=function(){
  NET.wo=false;NET.woSelf=false;NET.rmMe=false;NET.rmPeer=false;DC.count=0;dcStop();NET.lastHb=performance.now();
  _e.apply(this,arguments);
  endAgain.textContent='REVANCHE';endAgain.disabled=false;endAgain.classList.remove('pulse');endChange.textContent='SAIR';endChange.style.display='';
  if(online)liveSet(true);
  try{if(online&&NET.ranked)rkJoin()}catch(_){}   // V139: registra a partida ranqueada no servidor
  try{const pl=document.getElementById('hudPAv'),en=document.getElementById('hudEAv'),me=online?mySide:'player';
    avFrameSet(pl&&pl.parentNode,me==='player'?PROG.frame:(online?NET.peerFrame:''));avFrameSet(en&&en.parentNode,me==='enemy'?PROG.frame:(online?NET.peerFrame:''))}catch(_){}
}}
{const _b=backSelect;backSelect=function(){if(online&&NET.battleOn&&!gameOver&&!game.classList.contains('hidden'))econAbandonNow();dcStop();return _b.apply(this,arguments)}}
{const _c=canAct;canAct=function(){return !DC.on&&_c.apply(this,arguments)}}
{const _lr=lbRender;lbRender=function(){_lr.apply(this,arguments);lbEconRefresh()}}
setTimeout(accInit,400);
  // ===================================================================================================================
  // V88: TELA "ESCOLHA SEU PILOTO" (primeiro acesso; depois em Configurações > TROCAR PILOTO).
  // Salva PROG.pilot ('m' ou 'f') e PROG.name no aparelho e, se houver conta no servidor, nos metadados do usuário (Supabase Auth).
  // ===================================================================================================================
  var PILUI;   // sem valor inicial: pilOpen pode ser chamada antes desta linha (lbRender roda cedo)
  function pilCss(){
    if(document.getElementById('pilCss'))return;const st=document.createElement('style');st.id='pilCss';
    st.textContent='#pilScr{position:fixed;inset:0;z-index:1400;display:none;overflow:auto;font-family:Inter,Arial,sans-serif;color:#f3ecd6;background:radial-gradient(ellipse at 50% 30%,#22345e 0%,#101a33 55%,#070b16 100%);-webkit-user-select:none;user-select:none}'
    +'#pilScr.show{display:block}#pilScr .pw{max-width:1000px;margin:0 auto;padding:max(10px,2vh) 14px 14px;min-height:100%;display:flex;flex-direction:column}'
    +'#pilScr h1{margin:0;text-align:center;font:900 clamp(18px,5vh,34px) Georgia,serif;letter-spacing:.12em;color:#ffd257;text-shadow:0 3px 0 #7a4b00,0 0 18px #ffb20055}'
    +'#pilScr .ps{text-align:center;color:#a9b8da;margin:.4vh 0 1.4vh;font-size:clamp(11px,2.4vh,14px)}'
    +'#pilScr .pb{flex:1;display:flex;gap:14px;align-items:stretch;min-height:0}'
    +'#pilScr .pc{flex:1;position:relative;border:3px solid #33466f;border-radius:18px;background:linear-gradient(180deg,#1b2a4d,#0e1730);cursor:pointer;padding:8px;text-align:center;display:flex;flex-direction:column;outline:none;transition:transform .15s,border-color .15s,box-shadow .15s}'
    +'#pilScr .pc:focus-visible{box-shadow:0 0 0 3px #8fd3ff}#pilScr .pc.sel{border-color:#ffc83d;box-shadow:0 0 0 2px #ffc83d55,0 0 28px #ffb30044;background:linear-gradient(180deg,#2a3c6a,#131f40)}'
    +'#pilScr .st{flex:1;min-height:clamp(120px,40vh,380px);display:flex;align-items:flex-end;justify-content:center}'
    +'#pilScr .st img{max-height:clamp(120px,44vh,380px);max-width:100%;object-fit:contain;filter:saturate(.75) brightness(.8);transition:filter .2s,transform .2s}#pilScr .pc.sel img{filter:none;transform:scale(1.03)}'
    +'#pilScr .lb{margin-top:6px;font:800 clamp(12px,3vh,18px) Arial;letter-spacing:.14em}'
    +'#pilScr .ck{position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:50%;background:#ffc83d;color:#3a2500;font:900 15px/28px Arial;display:none}#pilScr .pc.sel .ck{display:block}'
    +'#pilScr .pf{flex:1.1;align-self:center;background:#0d1630cc;border:2px solid #2d4070;border-radius:16px;padding:12px;min-width:0}'
    +'#pilScr label{display:block;font:800 12px Arial;margin-bottom:6px;color:#ffd257;letter-spacing:.08em}'
    +'#pilScr .rw{display:flex;gap:8px}#pilScr input{flex:1;min-width:0;font:700 17px Arial;padding:10px 12px;border-radius:10px;border:2px solid #3a5288;background:#081024;color:#fff;-webkit-user-select:text;user-select:text}#pilScr input:focus{outline:none;border-color:#8fd3ff}'
    +'#pilScr .dc{border:2px solid #3a5288;background:#1c2c52;color:#fff;border-radius:10px;font:800 12px Arial;letter-spacing:.06em;padding:0 10px;cursor:pointer}'
    +'#pilScr .ht{font:600 12px Arial;color:#8fa0c6;margin-top:6px;min-height:16px}#pilScr .ht.er{color:#ff8a7a}'
    +'#pilScr .go{display:block;width:100%;margin-top:10px;padding:12px;border:0;border-radius:12px;font:900 18px Georgia,serif;letter-spacing:.12em;cursor:pointer;color:#3a2500;background:linear-gradient(#ffe07a,#ffb21e);box-shadow:0 4px 0 #9a5b00}#pilScr .go:disabled{filter:grayscale(1) brightness(.6);cursor:not-allowed;box-shadow:none}'
    +'#pilScr .nt{font:600 11px Arial;color:#8fa0c6;text-align:center;margin-top:8px}#pilScr .cancel{display:block;margin:8px auto 0;background:none;border:1px solid #3a5288;color:#cfe;border-radius:9px;padding:6px 14px;cursor:pointer}'
    +'#pilScr .dn{display:none;text-align:center}#pilScr.done .pk{display:none}#pilScr.done .dn{display:block}'
    +'#pilScr .bd{display:flex;align-items:center;justify-content:center;gap:12px;margin:1vh 0}#pilScr .bd img{width:clamp(40px,10vh,74px);height:auto}#pilScr .bd b{font:900 clamp(18px,5vh,26px) Georgia,serif;color:#ffd257}#pilScr .bd small{display:block;color:#a9b8da;font:600 13px Arial}'
    +'#pilScr .cd{max-height:44vh;max-width:min(520px,100%);filter:drop-shadow(0 10px 18px #0009)}'
    +'@media(max-width:620px){#pilScr .pb{flex-wrap:wrap}#pilScr .pc{flex:1 1 40%}#pilScr .pf{flex:1 1 100%}}';
    document.head.appendChild(st);
  }
  function pilBuild(){
    if(PILUI)return PILUI;pilCss();
    const d=document.createElement('section');d.id='pilScr';d.setAttribute('aria-label','Escolha seu piloto');
    d.innerHTML='<div class="pw"><div class="pk" style="display:flex;flex-direction:column;flex:1"><h1>ESCOLHA SEU PILOTO</h1><div class="ps">Escolha seu piloto e o nome com que você vai aparecer no jogo.</div>'
      +'<div class="pb" role="radiogroup" aria-label="Piloto">'
      +'<div class="pc" role="radio" tabindex="0" aria-checked="false" data-p="m"><span class="ck">✓</span><div class="st"><img src="imagens/piloto_m_corpo.png" alt="Piloto masculino"></div><div class="lb">PILOTO</div></div>'
      +'<div class="pc" role="radio" tabindex="0" aria-checked="false" data-p="f"><span class="ck">✓</span><div class="st"><img src="imagens/piloto_f_corpo.png" alt="Pilota feminina"></div><div class="lb">PILOTA</div></div>'
      +'<form class="pf" novalidate><label for="pilNm">NOME DO PILOTO</label><div class="rw"><input id="pilNm" maxlength="16" autocomplete="off" placeholder="Digite seu nome"><button type="button" class="dc" id="pilDice" aria-label="Sugerir nome">SORTEAR</button></div>'
      +'<div class="ht" id="pilHt" aria-live="polite">2 a 16 caracteres: letras, números e espaço.</div><button type="submit" class="go" id="pilGo" disabled>CONFIRMAR</button>'
      +'<div class="nt">Atenção: o piloto <b>não pode ser trocado depois</b>. O nome só muda com o Ticket de Codinome (loja).</div><button type="button" class="cancel" id="pilCancel" style="display:none">CANCELAR</button></form></div></div>'
      +'<div class="dn"><h1>BEM-VINDO AO FRONT!</h1><div class="bd"><img id="pilAv" alt=""><div style="text-align:left"><b id="pilDn"></b><small>Montaria inicial: <b style="font-size:13px">Venex</b></small></div></div>'
      +'<img class="cd" id="pilCd" alt="Piloto no Venex"><button type="button" class="go" id="pilEnter" style="max-width:360px;margin:12px auto 0">ENTRAR NO QUARTEL</button></div></div>';
    document.body.appendChild(d);
    const ui={el:d,p:'',cards:[...d.querySelectorAll('.pc')],nm:d.querySelector('#pilNm'),ht:d.querySelector('#pilHt'),go:d.querySelector('#pilGo')};
    const SUG={m:['Ravex','Tarik','Kael Rush','Dex','Volt','Brasa'],f:['Nyra','Kaira','Sol','Ayla Flux','Mira','Zara']};
    const valid=v=>{v=v.replace(/\s+/g,' ').trim();if(v.length<2)return[false,'Mínimo de 2 caracteres.'];if(v.length>16)return[false,'Máximo de 16 caracteres.'];if(!/^[A-Za-zÀ-ÿ0-9 ]+$/.test(v))return[false,'Use só letras, números e espaço.'];return[true,v]};
    const check=()=>{const v=ui.nm.value;let ok=false;if(!v){ui.ht.textContent='2 a 16 caracteres: letras, números e espaço.';ui.ht.classList.remove('er')}
      else{const r=valid(v);ok=r[0];ui.ht.textContent=ok?'Nome válido ✓':r[1];ui.ht.classList.toggle('er',!ok)}
      if(ok&&!ui.p){ui.ht.textContent='Agora escolha seu piloto.';ui.ht.classList.remove('er')}ui.go.disabled=!(ok&&ui.p)};
    const pick=p=>{ui.p=p;ui.cards.forEach(c=>{const on=c.dataset.p===p;c.classList.toggle('sel',on);c.setAttribute('aria-checked',on)});check()};
    ui.pick=pick;ui.check=check;
    ui.cards.forEach(c=>{c.addEventListener('click',()=>pick(c.dataset.p));c.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();pick(c.dataset.p)}})});
    ui.nm.addEventListener('input',check);
    d.querySelector('#pilDice').addEventListener('click',()=>{const l=SUG[ui.p||'m'];ui.nm.value=l[Math.floor(Math.random()*l.length)];check()});
    d.querySelector('#pilCancel').addEventListener('click',()=>d.classList.remove('show'));
    d.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();if(ui.go.disabled)return;let name=valid(ui.nm.value)[1];
      if(ACC.server&&ACC.p3){   // V137: o servidor grava piloto e nome UMA vez (depois so o Ticket de Codinome troca o nome)
        ui.go.disabled=true;ui.ht.textContent='Salvando...';ui.ht.classList.remove('er');
        try{const r=await ACC.sb.rpc('fb_identity_create',{p_name:name,p_pilot:ui.p});if(r.error)throw r.error;accIdApply(r.data);name=PROG.name}
        catch(er){const m=String((er&&er.message)||er);if(/identity_exists/.test(m)){try{await accIdentity()}catch(_){}d.classList.remove('show','done');try{lbRender()}catch(_){}return}
          ui.ht.textContent=idErrMsg(er);ui.ht.classList.add('er');ui.go.disabled=false;return}
      }else{PROG.pilot=ui.p;PROG.name=name;progSave()}
      try{if(ACC.sb&&ACC.user)ACC.sb.auth.updateUser({data:{pilot:ui.p,pilot_name:name}}).catch(()=>{})}catch(_){}
      d.querySelector('#pilAv').src='imagens/avatar_piloto_'+ui.p+'.png';d.querySelector('#pilCd').src=stageOf('Venex',null,ui.p);d.querySelector('#pilDn').textContent=name;
      d.classList.remove('show','done');try{lbRender();lbToast('Bem-vindo, '+name+'!')}catch(_){}});   // V89: vai direto para o lobby
    d.querySelector('#pilEnter').addEventListener('click',()=>{d.classList.remove('show','done');try{lbRender()}catch(_){}});
    PILUI=ui;return ui;
  }
  function pilOpen(canCancel){
    const ui=pilBuild();ui.el.classList.remove('done');ui.el.classList.add('show');
    ui.el.querySelector('#pilCancel').style.display=canCancel?'':'none';
    ui.nm.value=PROG.name||'';ui.p='';ui.cards.forEach(c=>{c.classList.remove('sel');c.setAttribute('aria-checked','false')});
    if(PROG.pilot)ui.pick(PROG.pilot);else ui.check();
  }
  (function pilHooks(){
    // Configurações > TROCAR PILOTO
    // V137: REMOVIDO o botao TROCAR PILOTO: o piloto (sexo) e escolhido UMA vez, na criacao da conta, e o servidor trava.
    // online: entra direto com a montaria do Quartel (sem tela de seleção)
    const _o=openOnlineSelection;openOnlineSelection=function(){_o.apply(this,arguments);try{if(online&&!NET.myHero&&NET.hadPeer&&!NET.started)onlinePickHero(LB.play||lbPickMount())}catch(_){}};
    // primeiro acesso de quem ainda não escolheu piloto
    if(!PROG.pilot&&!modeScreen.classList.contains('hidden'))pilOpen();
  })();

// P09C: mastery details, read-only; no changes to legacy combat.
(()=>{
 const button=document.getElementById('fbMasterInfo');
 const dialog=document.createElement('dialog');dialog.id='fbMasterDialog';dialog.setAttribute('aria-labelledby','fbMasterTitle');
 dialog.innerHTML=`<header><h2 id="fbMasterTitle"></h2><button type="button" id="fbMasterClose" aria-label="Fechar detalhes">&#10005;</button></header><p id="fbMasterRank"></p><progress id="fbMasterProgress" aria-label="Progresso da maestria"></progress><p id="fbMasterXp"></p><small id="fbMasterSource" aria-live="polite"></small><table><thead><tr><th>Atributo</th><th>Base</th><th>Maestria</th><th>Total</th></tr></thead><tbody id="fbMasterRows"></tbody></table><div class="next" id="fbMasterNext"></div><p><small>A maestria evolui os atributos conforme as regras BAL01. No treino, a IA joga com os valores-base.</small></p>`;
 document.body.appendChild(dialog);const q=id=>dialog.querySelector('#'+id);const base=FBRegras.BAL.elements;let opening=0;
 function masteryValues(hero,xp){if(!base[hero])throw Error('Montaria desconhecida');xp=Math.max(0,Math.floor(Number(xp)||0));const vals=x=>{const a=FBRegras.BAL.stats(x);return [a.max_hp,a.atk,a.def,a.mov]},b=vals(0),total=vals(xp),m=mastRank(xp),g=total.map((v,j)=>v-b[j]);return {b,g,m,xp,total};}
 function draw(hero,xp,source){const {b,g,m,total}=masteryValues(hero,xp);q('fbMasterTitle').textContent=heroDisp(hero).toUpperCase();q('fbMasterRank').textContent='MAESTRIA '+m.name+' | Nível '+(m.i+1)+'/10';q('fbMasterProgress').max=m.max?1:m.need;q('fbMasterProgress').value=m.max?1:m.into;q('fbMasterXp').textContent=(m.max?'Maestria máxima':m.into+' / '+m.need+' XP | '+(m.into/m.need*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%')+' | XP acumulado: '+xp;q('fbMasterSource').textContent=source;q('fbMasterRows').innerHTML=['Vida','Ataque','Defesa','Movimento'].map((n,i)=>`<tr><th scope="row">${n}</th><td>${b[i]}</td><td class="gain">+${g[i]}</td><td><b>${total[i]}</b></td></tr>`).join('');q('fbMasterNext').textContent=m.max?'Todas as recompensas conquistadas':'Próxima recompensa: '+mastRank(xp+m.need-m.into).name+' | '+['+20 HP','+2 ATQ','+2 DEF / MOV'][m.i%3];}
 button.addEventListener('click',async()=>{const hero=LB.cryon?'Cryon':lbMount();if(!base[hero])return;const token=++opening;const cached=Math.max(0,Number(lbHeroStats(hero).mp)||0);draw(hero,cached,'XP do perfil carregado; atualização pendente.');dialog.showModal();if(!ACC.server||!ACC.user||!ACC.sb){q('fbMasterSource').textContent='XP local disponível (não confirmado pelo servidor).';return;}try{const {data,error}=await ACC.sb.from('fb_heroes').select('mp').eq('user_id',ACC.user.id).eq('hero',hero).maybeSingle();if(error)throw error;if(token!==opening||!dialog.open)return;draw(hero,Math.max(0,Number(data?.mp)||0),'XP consultado no Supabase.');}catch(e){if(token===opening&&dialog.open)q('fbMasterSource').textContent='Sem confirmação do servidor; exibindo XP do perfil carregado.';}});
 q('fbMasterClose').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{opening++;button.focus();});
})();


// P09D: read-only official match monitor, isolated from legacy battle/rewards.
function fbCreateSyncMonitor(client,render,report,clock=globalThis){
 let id=null,channel=null,timer=null,epoch=0,busy=false,dirty=false,state=null;
 function stop(){epoch++;if(timer!==null)clock.clearInterval(timer);timer=null;if(channel)client.removeChannel(channel);channel=null;id=null;state=null;busy=false;dirty=false;}
 async function refresh(){if(!id)return;if(busy){dirty=true;return;}busy=true;const e=epoch,match=id;try{do{dirty=false;const old=state;const {data,error}=await client.rpc('fb_battle_sync',{p_session:match,p_terrain_revision:old?.terrain_revision??-1});if(e!==epoch)return;if(error)throw Error(error.message);if(!data||data.session_id!==match||!Number.isSafeInteger(data.revision)||!Array.isArray(data.players)||data.players.length!==2||![1,2].includes(data.my_slot))throw Error('Partida indisponivel');if(old&&data.revision<old.revision)continue;if(data.terrain===null){if(!old?.terrain||old.terrain_revision!==data.terrain_revision)throw Error('Terreno incompleto');data.terrain=old.terrain;}state=data;render(data);report('Estado oficial recebido');if(data.status==='finished'||data.status==='cancelled'){dirty=false;if(timer!==null)clock.clearInterval(timer);timer=null;if(channel)client.removeChannel(channel);channel=null;break;}}while(dirty&&e===epoch);}catch(err){if(e===epoch)report(err.message);}finally{if(e===epoch)busy=false;}}
 function start(match){if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(match))throw Error('ID invalido');stop();id=match;const e=epoch;channel=client.channel('fb09d:'+match+':'+e).on('postgres_changes',{event:'UPDATE',schema:'public',table:'fb_battle_sessions',filter:'id=eq.'+match},()=>{if(e===epoch)refresh();}).subscribe(status=>{if(e!==epoch)return;if(status==='SUBSCRIBED')refresh();else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status))report('Realtime indisponivel; consulta periodica ativa');});timer=clock.setInterval(refresh,4000);return refresh();}
 return {start,stop,refresh,state:()=>state};
}


// P09D2: authoritative arena adapter. No local damage or reward calculation.
function fbD2Command(s,kind,args,request){
 if(!s||s.status!=='active'||s.phase!=='aim'||s.turn_slot!==s.my_slot)throw Error('Aguarde seu turno');
 const p=s.players.find(p=>p.slot===s.my_slot);if(!p||p.hp<=0)throw Error('Montaria indisponivel');let c={};
 if(kind==='move'||kind==='face'){if(![-1,1].includes(args.dir))throw Error('Direcao invalida');if(kind==='move'&&p.steps_used>=10)throw Error('Limite de passos');c.dir=args.dir;}
 else if(kind==='normal'||kind==='special'){if(kind==='special'&&p.energy<100)throw Error('Energia insuficiente');if(!Number.isFinite(args.angle)||args.angle<0||args.angle>120||!Number.isFinite(args.power)||args.power<0||args.power>100)throw Error('Mira invalida');c={angle:args.angle,power:args.power};if(args.bomb){const i=p.items.indexOf('bomb');if(i<0)throw Error('Bomba indisponivel');c.bomb_slot=i;}}
 else if(kind==='heal'){const i=p.items.indexOf('heal');if(i<0)throw Error('Cura indisponivel');c.slot=i;}else if(kind!=='pass')throw Error('Comando invalido');
 return {p_session:s.session_id,p_request:request,p_revision:s.revision,p_kind:kind,p_command:c};
}
function fbD2Mask(g){if(!g||g.width!==900||g.height!==470||g.format!=='byte-mask-base64-v1')throw Error('Geometria invalida');const a=atob(g.floor),b=atob(g.obstacles);if(a.length!==423000||b.length!==423000)throw Error('Mascara incompleta');return [a,b];}

// Opt-in arena preview, independent of legacy loop. Server snapshots only.


// ===================================================================================================================
// P09F — COMBATE ORIGINAL LIGADO AO MOTOR AUTORITATIVO (Supabase)
// O servidor decide posição, dano, energia, itens, terreno, turno, relógio e resultado. Este bloco só ENVIA COMANDOS e
// MOSTRA o estado oficial no renderizador original (mesma tela, mesmos sprites em 3 camadas, Render Opt A1 intacto).
// Nada aqui calcula dano, XP, ouro ou maestria. O modo contra a IA e o online P2P antigo não são alterados (AUTH.on = false).
// MP13: acesso V1 desativado; adaptadores preservados enquanto dependências são auditadas.
// ===================================================================================================================
(()=>{
 const TEST_URL=false; // MP13: no public V1/test entry.
 const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
 const sideOf=slot=>slot===1?'player':'enemy';
 const pl=(s,slot)=>s&&s.players.find(p=>p.slot===slot)||null;
 const pct=p=>p.hp<=0?0:Math.max(1,Math.round(p.hp/p.max_hp*100));
 const lvl=e=>e>=100?3:Math.max(0,Math.min(2,Math.floor(e/34)));
 const DEF_BAK={};
 let off=0,clockIv=0,toastedNet=0,debrisToken=0;

 // ---------- utilidades ----------
 function note(msg,ms){try{showToast(msg,ms||2200)}catch(_){}}
 function mapIdOf(s){const id=s.map||s.map_id||s.arena||s.stage||(s.config&&s.config.map)||'';if(MAPS[id])return id;AUTH.mapWarn=true;return 'miramo'}
 function sleep(ms){return new Promise(r=>setTimeout(r,ms))}
 function serverNow(){return Date.now()+off}

 // ---------- transporte de comandos (idempotente) ----------
 const transient=e=>{const m=String((e&&e.message)||e||'');return !(e&&e.code)&&/fetch|network|timeout|abort|offline|conex/i.test(m)};
 function build(s,kind,args){
  if(kind==='timeout')return {p_session:s.session_id,p_request:crypto.randomUUID(),p_revision:s.revision,p_kind:'timeout',p_command:{}};
  if(kind==='surrender')return {p_session:s.session_id,p_request:crypto.randomUUID(),p_revision:s.revision,p_kind:'surrender',p_command:{}};
  return fbD2Command(s,kind,args,crypto.randomUUID());
 }
 async function rpcSend(p){
  const sur=p.p_kind==='surrender';
  const fn=sur?(AUTH.test?'fb_battle_test_surrender':'fb_battle_surrender'):(AUTH.test?'fb_battle_test_command':'fb_battle_command');
  const args=sur?{p_session:p.p_session,p_request:p.p_request,p_revision:p.p_revision}:p;
  const {data,error}=await ACC.sb.rpc(fn,args);
  if(error)throw error;return data;
 }
 // envia UM comando por vez; se a rede falhar, reenvia a MESMA chave (o servidor não duplica)
 async function send(kind,args,opts){
  opts=opts||{};
  if(!AUTH.on||!AUTH.state)throw Error('Partida oficial inativa');
  if(AUTH.sending){if(!opts.quiet)note('Aguarde a resposta do servidor',1200);return false}
  const s=AUTH.state;
  if(s.status!=='active'&&kind!=='timeout')throw Error('Partida encerrada');
  let p=AUTH.pending;
  if(p){if(kind!==p.kind&&!opts.force){note('Reenviando comando anterior...',1400);}}
  else{p={kind,payload:build(s,kind,args||{}),tries:0};AUTH.pending=p;
   if(kind==='normal'||kind==='special'){const c=p.payload.p_command;AUTH.lastCmd={kind,rev:p.payload.p_revision,angle:c.angle,power:c.power,bomb:c.bomb_slot!==undefined,slot:s.my_slot,at:performance.now()}}}
  AUTH.sending=true;
  try{
   for(;;){
    try{
     const data=await rpcSend(p.payload);
     AUTH.pending=null;AUTH.lastResult=data;
     AUTH.sending=false;
     try{AUTH.mon&&AUTH.mon.refresh()}catch(_){}
     return true;
    }catch(e){
     p.tries++;
     if(transient(e)&&p.tries<4){setBanner('Reconectando... comando mantido');await sleep(500*p.tries);continue}
     if(transient(e)){setBanner('Sem conexão: comando pendente. Toque na ação de novo para reenviar.');AUTH.sending=false;return false}
     AUTH.pending=null;AUTH.sending=false;AUTH.lastCmd=null;
     throw e;
    }
   }
  }finally{AUTH.sending=false;clearBannerSoon()}
 }
 async function act(kind,args,onFail){
  try{return await send(kind,args)}
  catch(e){
   const m=(e&&e.message)||String(e);
   if(onFail)try{onFail()}catch(_){}
   if(/Could not find the function|PGRST202|does not exist/i.test(m)){note('Função do servidor ausente: '+m.slice(0,90)+' (instale o SQL 02 do 09F)',5000);try{AUTH.mon&&AUTH.mon.refresh()}catch(_){}return false}
   note(/gateway|fechad|closed|disabled|not enabled|indispon/i.test(m)&&!/Partida indisponivel/.test(m)?'Servidor de combate indisponível':m,2800);
   try{AUTH.mon&&AUTH.mon.refresh()}catch(_){}
   return false;
  }
 }
 let bannerEl=null,bannerT=0;
 function setBanner(t){try{if(!bannerEl){bannerEl=document.createElement('div');bannerEl.style.cssText='position:absolute;left:50%;top:64px;transform:translateX(-50%);z-index:40;background:rgba(20,35,56,.92);color:#ffe9a8;border:1px solid #b48c49;border-radius:10px;padding:6px 12px;font:700 12px Arial;pointer-events:none';(document.querySelector('#game .arena')||game).appendChild(bannerEl)}bannerEl.textContent=t;bannerEl.style.display='block';clearTimeout(bannerT)}catch(_){}}
 function clearBannerSoon(){clearTimeout(bannerT);bannerT=setTimeout(()=>{if(bannerEl)bannerEl.style.display='none'},1800)}

 // ---------- terreno oficial -> máscara/camadas do renderizador original ----------
 // GM (piso) e platforms (ilhas/obstáculos) são reduzidos ao que o servidor ainda mantém. Só REMOVE pixels (nunca cria).
 function terrain(s){
  const key=s.session_id+':'+s.terrain_revision;if(AUTH.terrainKey===key)return;
  const [fl,ob]=fbD2Mask(s.terrain),N=900*470,U=new Uint8Array(N);
  for(let i=0;i<N;i++)U[i]=(fl.charCodeAt(i)|ob.charCodeAt(i))?1:0;
  if(!AUTH.cut)AUTH.cut=new Uint8Array(N);
  if(!terrainLayer)buildTerrainLayer();
  const cut=AUTH.cut,prevU=AUTH.prevU;let nCut=0;
  if(prevU){for(let i=0;i<N;i++)if(prevU[i]&&!U[i]&&!cut[i]){cut[i]=1;nCut++}}
  else{ // baseline: só buracos cercados por piso oficial abaixo (evita apagar piso espesso que o servidor não rastreia)
   for(let x=0;x<900;x++){let below=0;for(let y=469;y>=0;y--){const i=y*900+x;if(U[i])below=1;else if(below&&GM[i]&&!cut[i]){cut[i]=1;nCut++}}}
  }
  AUTH.prevU=U;AUTH.terrainKey=key;AUTH.cutCount=(AUTH.cutCount||0)+nCut;
  // plataformas rastreadas (sobreposição >= 25% com a máscara oficial na primeira leitura)
  if(!AUTH.tracked){AUTH.tracked={};for(const p of platforms){let sol=0,ov=0;for(let ly=0;ly<p.h;ly++)for(let lx=0;lx<p.w;lx++){if(p.alpha[ly*p.w+lx]>PLATFORM_ALPHA){sol++;const gx=p.x+lx,gy=p.y+ly;if(gx>=0&&gx<900&&gy>=0&&gy<470&&U[gy*900+gx])ov++}}AUTH.tracked[p.id]=sol>0&&ov/sol>=.25}}
  if(!craters.some(c=>c.authMask))craters.push({x:0,y:0,r:0,authMask:true});
  terrainLayer=null;buildTerrainLayer();   // reaplica o corte (ver authReapply)
  for(const p of platforms){if(!AUTH.tracked[p.id]||p.dead)continue;
   let rem=0;const m=document.createElement('canvas');m.width=p.w;m.height=p.h;const mg=m.getContext('2d'),im=mg.createImageData(p.w,p.h);
   for(let ly=0;ly<p.h;ly++)for(let lx=0;lx<p.w;lx++){const k=ly*p.w+lx;if(p.alpha[k]<=PLATFORM_ALPHA)continue;const gx=p.x+lx,gy=p.y+ly;if(gx<0||gx>=900||gy<0||gy>=470)continue;if(!U[gy*900+gx]){p.alpha[k]=0;im.data[k*4+3]=255;rem++}}
   if(rem){mg.putImageData(im,0,0);const g=p.canvas.getContext('2d');g.save();g.globalCompositeOperation='destination-out';g.drawImage(m,0,0);g.restore();p.solid=Math.max(0,p.solid-rem);if(p.solid<=PLATFORM_DEAD_RATIO*p.solid0)p.dead=true}}
 }
 window.authReapply=function(tc){ // chamado por buildTerrainLayer
  const cut=AUTH.cut;if(!cut||!GM)return;
  const m=document.createElement('canvas');m.width=900;m.height=470;const mg=m.getContext('2d'),im=mg.createImageData(900,470);let any=0;
  for(let i=0;i<cut.length;i++)if(cut[i]){GM[i]=0;im.data[i*4+3]=255;any=1}
  if(any){mg.putImageData(im,0,0);tc.save();tc.globalCompositeOperation='destination-out';tc.drawImage(m,0,0);tc.restore()}
  for(let x=0;x<900;x++)colTop[x]=scanCol(x);colTop[900]=colTop[899];
 };

 // ---------- estado oficial -> variáveis do renderizador original ----------
 function placeSide(side,p,old){
  const x=p.x,dir=p.facing===-1?-1:1;
  if(old&&Math.abs(old.x-x)>.5&&Math.abs(old.x-x)<=60){
   const t0=performance.now(),dur=Math.max(260,Math.min(520,Math.abs(old.x-x)*38));
   walkVis[side]={from:visX(side,old.x),to:x,start:t0,dur,chain:false};walkEnd[side]=t0+dur;
   if(side==='player'){moveStart=t0;moveFxUntil=t0+dur}else{enemyMoveStart=t0;enemyMoveFxUntil=t0+dur}
  }else if(!old||Math.abs(old.x-x)>60){walkVis[side]=null}
  if(side==='player'){px=x;facing=dir}else{ex=x;enemyFacing=dir}
  aimDir[side]=dir;
 }
 function syncItems(s){
  for(const slot of [1,2]){
   const p=pl(s,slot),sd=sideOf(slot),cur=(p.items||[]).map(k=>k==='heal'?'kit':k);
   if(!AUTH.items0)AUTH.items0={};
   if(!AUTH.items0[slot])AUTH.items0[slot]=cur.slice();
   const ini=AUTH.items0[slot],list=ini.map(k=>({key:k,used:false}));
   for(const k of new Set(ini)){let n=ini.filter(x=>x===k).length-cur.filter(x=>x===k).length;for(const it of list)if(n>0&&it.key===k&&!it.used){it.used=true;n--}}
   items[sd]=list;
  }
 }
 function effects(s){
  AUTH.poison={player:0,enemy:0};
  const fx=Array.isArray(s.effects)?s.effects:[];
  let fogs=[];
  for(const e of fx){
   if(!e||!(e.remaining_turns>0))continue;
   if(/poison|veneno/i.test(String(e.kind))&&[1,2].includes(e.target_slot)){const sd=sideOf(e.target_slot);AUTH.poison[sd]=Math.max(AUTH.poison[sd],e.remaining_turns|0)}
   else if(/fog|mist|nevoa|cloud/i.test(String(e.kind))&&Number.isFinite(+e.x))fogs.push(e);
  }
  // névoa do Venex: só visual, espelha o que o servidor mantém
  const alive=poisonClouds.filter(c=>!c.dying);
  for(const c of alive)if(!fogs.some(e=>Math.abs(e.x-c.x)<12))c.dying=performance.now();
  for(const e of fogs){const cur=alive.find(c=>Math.abs(c.x-e.x)<12);if(cur){cur.turnsLeft=e.remaining_turns;continue}const own=sideOf(e.owner_slot||(e.target_slot===1?2:1));try{addPoisonCloud(e.x,own,own==='player'?hero:enemyHero,Number.isFinite(+e.y)?+e.y:undefined);const c=poisonClouds[poisonClouds.length-1];if(c)c.turnsLeft=e.remaining_turns}catch(_){}}
 }
 function hud(){
  if(!AUTH.on||!AUTH.state)return;
  const s=AUTH.state,P1=pl(s,1),P2=pl(s,2);if(!P1||!P2)return;
  for(const [el,p,sd,id] of [[hudPhp,P1,'player','hudPFill'],[hudEhp,P2,'enemy','hudEFill']]){
   el.textContent=pct(p)+'%'+(AUTH.poison&&AUTH.poison[sd]?' \u2620'+AUTH.poison[sd]:'');
   const info=document.getElementById(id).closest('.hudInfo');let en=info.querySelector('.fbEn');
   if(!en){en=document.createElement('div');en.className='fbEn';en.style.cssText='height:4px;margin-top:3px;border-radius:3px;background:rgba(255,255,255,.14);overflow:hidden';en.innerHTML='<i style="display:block;height:100%;width:0;background:#429ce1;transition:width .3s"></i>';info.appendChild(en)}
   const bar=en.firstChild;bar.style.width=Math.max(0,Math.min(100,p.energy))+'%';bar.style.background=p.energy>=100?'#e8b84f':'#429ce1';en.title='Energia '+Math.round(p.energy)+'/100';
  }
  const me=pl(s,s.my_slot);
  for(const el of [specialBtn,mSpecial])if(el&&me)el.title='Energia '+Math.round(me.energy)+'/100';
 }

 // ---------- reprodução do tiro (só visual; dano/terreno/HP vêm do estado oficial) ----------
 function cmdFor(prev,s){const c=AUTH.lastCmd;if(!c)return null;if(performance.now()-c.at>15000){AUTH.lastCmd=null;return null}return c.slot===prev.turn_slot&&s.revision>c.rev?c:null}
 function shotLike(prev,s){
  const a0=pl(prev,prev.turn_slot),a1=pl(s,prev.turn_slot);if(!a0||!a1)return false;
  const fs=prev.turn_slot===1?2:1,foe=pl(s,fs),foe0=pl(prev,fs);
  const advanced=s.turn_no>prev.turn_no||s.turn_slot!==prev.turn_slot||s.status!=='active';
  const terr=s.terrain_revision!==prev.terrain_revision,energy=a1.energy!==a0.energy;
  const itemsDec=!!(a1.items&&a0.items&&a1.items.length<a0.items.length&&a1.hp<=a0.hp);
  const poisoned=(prev.effects||[]).some(e=>/poison|veneno/i.test(String(e.kind))&&e.target_slot===fs&&e.remaining_turns>0);
  const foeDrop=foe.hp<foe0.hp&&!(poisoned&&foe0.hp-foe.hp<=12),selfDrop=a1.hp<a0.hp;
  if(cmdFor(prev,s))return advanced||terr||energy||itemsDec||foeDrop||selfDrop;
  if(!advanced)return false;
  return terr||energy||itemsDec||foeDrop||selfDrop;
 }
 function centroid(prevU,U){
  let sx=0,sy=0,n=0;for(let i=0;i<prevU.length;i++)if(prevU[i]&&!U[i]){sx+=i%900;sy+=(i/900)|0;n++}
  return n?{x:sx/n,y:sy/n,n}:null;
 }
 function pts(arr){if(!Array.isArray(arr)||arr.length<2)return null;const o=[];for(const q of arr){const x=Array.isArray(q)?q[0]:q&&q.x,y=Array.isArray(q)?q[1]:q&&q.y;if(!Number.isFinite(+x)||!Number.isFinite(+y))return null;o.push({x:+x,y:+y})}return o}
 const PATH_KEYS=/^(path|points|trajectory|trail|positions|flight|samples|track)$/i,IMP_KEYS=/(impact|hit|landing|land|explosion|crater|end|target|point)/i;
 function scan(o,out,depth){ // procura trajetória (lista de pontos) e impactos em qualquer lugar de result
  if(!o||typeof o!=='object'||depth>5)return;
  if(Array.isArray(o)){const p=pts(o);if(p&&p.length>=4){if(!out.path||p.length>out.path.length)out.path=p;return}for(const v of o.slice(0,40))scan(v,out,depth+1);return}
  for(const k of Object.keys(o)){const v=o[k];
   if(PATH_KEYS.test(k)){const p=pts(v);if(p&&(!out.path||p.length>out.path.length)){out.path=p;continue}}
   if(IMP_KEYS.test(k)&&v&&typeof v==='object'&&!Array.isArray(v)&&Number.isFinite(+v.x)&&Number.isFinite(+v.y)){out.imps.push({x:+v.x,y:+v.y,type:String(v.type||v.kind||k)});continue}
   if(IMP_KEYS.test(k)&&Array.isArray(v)){for(const q of v.slice(0,8)){if(q&&Number.isFinite(+q.x)&&Number.isFinite(+q.y))out.imps.push({x:+q.x,y:+q.y,type:String(q.type||q.kind||k)})}}
   scan(v,out,depth+1)}
 }
 function fromEvents(evs){
  const out={path:null,imps:[]};
  for(const e of evs||[])if(e&&/^(normal|special)$/.test(String(e.kind||'')))scan(e.result,out,0);
  if(!out.path&&!out.imps.length)for(const e of evs||[])scan(e&&e.result,out,0);
  return out.path||out.imps.length?{path:out.path,imp:out.imps[0]||null,all:out.imps}:null;
 }
 async function getEvents(prev,s){
  if(AUTH.evFail>=3)return [];
  try{
   const r=await Promise.race([ACC.sb.rpc('fb_battle_events',{p_session:s.session_id,p_after:Math.max(0,prev?prev.revision:0)}),sleep(1500).then(()=>({error:{message:'timeout'}}))]);
   if(r.error)throw r.error;
   const rows=(Array.isArray(r.data)?r.data:[]).filter(e=>e&&Number.isFinite(+e.resulting_revision)&&e.resulting_revision<=s.revision&&e.resulting_revision>(prev?prev.revision:0));
   for(const e of rows)if(e.resulting_revision>AUTH.evSeq)AUTH.evSeq=e.resulting_revision;
   AUTH.dump=AUTH.dump.concat(rows).slice(-60);AUTH.evFail=0;return rows;
  }catch(e){AUTH.evFail++;return []}
 }
 function plan(prev,s,evs){
  const slot=prev.turn_slot,a0=pl(prev,slot),a1=pl(s,slot),sd=sideOf(slot),foe=pl(s,slot===1?2:1),foe0=pl(prev,slot===1?2:1);
  const cmd=cmdFor(prev,s);
  const special=cmd?cmd.kind==='special':(a1.energy<a0.energy);
  const dir=a1.facing===-1?-1:1,x0=a0.x,hp=slot===1?hero:enemyHero;
  const mz=muzzle(sd,dir,x0,false),ang=(cmd&&Number.isFinite(cmd.angle)?cmd.angle:50)*Math.PI/180;
  let imp=null,type='outside',ev=fromEvents(evs);
  const tx=foe.x,ty=ground(tx)-48*CHAR_SCALE,dmgFoe=foe0.hp-foe.hp;
  if(!ev&&evs&&evs.length&&AUTH.dump.length)AUTH.shape=true;
  if(ev&&ev.imp){imp={x:ev.imp.x,y:ev.imp.y};type=dmgFoe>0?'character':'terrain'}
  else if(ev&&ev.path){const e=ev.path[ev.path.length-1];imp={x:e.x,y:e.y};type=dmgFoe>0?'character':(s.terrain_revision!==prev.terrain_revision?'terrain':'outside')}
  else if(s.terrain_revision!==prev.terrain_revision&&AUTH.prevUnionNew){const c=centroid(AUTH.prevUnionOld,AUTH.prevUnionNew);if(c){imp={x:c.x,y:c.y};type='terrain'}}
  if(!imp&&dmgFoe>0){imp={x:tx,y:ty};type='character'}
  if(!imp&&cmd){const d=Math.max(40,Math.min(fbPowerMaxDist()-50,cmd.power*fbPowerMaxDist()/100*.9));const ix=Math.max(8,Math.min(fbPowerMaxDist()-8,mz.x+dir*d));imp={x:ix,y:ground(ix)};type='outside'}
  if(!imp){const ix=Math.max(8,Math.min(fbPowerMaxDist()-8,x0+dir*260));imp={x:ix,y:ground(ix)};type='outside'}
  let path=ev&&ev.path;
  if(!path){const D=Math.abs(imp.x-mz.x),H=Math.max(30,Math.min(260,D*Math.tan(Math.min(1.35,Math.max(.2,ang)))/4)),N=Math.max(34,Math.min(88,Math.round(Math.hypot(imp.x-mz.x,imp.y-mz.y)/9)));path=[];for(let i=0;i<=N;i++){const t=i/N;path.push({x:mz.x+(imp.x-mz.x)*t,y:mz.y+(imp.y-mz.y)*t-4*H*t*(1-t)})}}
  const bomb=cmd?cmd.bomb:(a1.items&&a0.items&&a1.items.length<a0.items.length);
  return {slot,side:sd,hero:hp,attack:special?'special':'normal',dir,path,imp,type,bomb,power:cmd?cmd.power:55,mz};
 }
 function play(pn,done){
  const sd=pn.side;
  turnFired=true;
  shot={x:pn.path[0].x,y:pn.path[0].y,vx:pn.dir*3,vy:-1,player:sd==='player',attack:pn.attack,hero:pn.hero,eventId:++shotEventId,sx:pn.mz.x,dir:pn.dir,back:false,auth:true,apath:pn.path,ai:0,aimp:pn.imp,atype:pn.type,adone:done,aplan:pn};
  shot.radius=projectileSpec(shot).radius;shot.tn=turnNo;shot.y0=shot.y;shot.minY=shot.y;shot.bombs=0;
  try{nfxLaunch(shot)}catch(_){}
  recoilStart=performance.now();recoilPower=pn.power;recoilShooter=sd;recoilAttack=pn.attack;
  try{sfxLaunch(shot)}catch(_){}
  const ref=shot;setTimeout(()=>{if(shot===ref&&ref.auth){logErr('p09f','tiro visual preso');shot=null;done()}},12000);
  animateShot();
 }
 window.authStep=function(){ // chamado por animateShot0 quando shot.auth
  const s=shot;if(!s)return;
  try{authStep0(s)}catch(e){logErr('p09f-voo',e);const d=s.adone;shot=null;if(d)d()}
 };
 function authStep0(s){
  const nxt=Math.min(s.apath.length-1,s.ai+1),a=s.apath[s.ai],b=s.apath[nxt];
  if(s.ai<s.apath.length-1){s.vx=b.x-a.x||s.vx;s.vy=b.y-a.y;s.ai=nxt;s.x=b.x;s.y=b.y;if(s.y<s.minY)s.minY=s.y;try{sfxFlightStart(s)}catch(_){}_shotQ=1;return}
  impactFx(s);
 }
 function impactFx(s){
  const pn=s.aplan,im=pn.imp,now=performance.now(),special=pn.attack==='special',k=pn.hero==='Ignarok'?KAELEN_FX:1;
  const type=pn.type,fake={x:im.x,y:im.y,t:1};
  try{sfxImpact(s,type==='outside'?null:fake,type);nfxOnImpact(s,type==='outside'?null:fake,type==='character'?'character':type)}catch(e){logErr('p09f-imp',e)}
  if(type==='terrain'){if(!((pn.hero==='Ignarok'||pn.hero==='Zephy'||pn.hero==='Lithorn'||pn.hero==='Venex')&&fbVfxHas(pn.hero)))hitFx.push({x:im.x,y:im.y-4,start:now,heavy:special,k});if(!(special&&pn.hero==='Venex'&&fbVfxHas('Venex')))try{spawnTerrainDebris({x:im.x,y:im.y,r:(special?55:36)*CHAR_SCALE})}catch(_){}if(special&&pn.hero==='Ignarok')try{addBigExplosion(im.x,im.y-8,pn.dir)}catch(_){}if(special&&pn.hero==='Lithorn')try{addQuakeFx(im.x,0,true)}catch(_){}}
  else if(type==='character'){if(!((pn.hero==='Ignarok'||pn.hero==='Zephy'||pn.hero==='Lithorn'||pn.hero==='Venex')&&fbVfxHas(pn.hero)))hitFx.push({x:im.x,y:im.y,start:now,heavy:special,k})}
  if(special&&pn.hero==='Zephy'&&type!=='outside'){for(let i=0;i<4;i++)setTimeout(()=>{if(!AUTH.on)return;const bx=im.x+(i%2?17.5:-17.5),by=ground(bx);if(!(by<FALL_Y-4&&fbVfxCall('rayImpact','Zephy',bx,by,performance.now(),false)))hitFx.push({x:bx,y:by-6,start:performance.now(),heavy:false,k:1});try{spawnDust(bx,ground(bx),10)}catch(_){}if(i===0)try{sndPlay('z_eimp',{pan:sfxPan(bx)})}catch(_){}},i*300)}
  if(pn.bomb){setTimeout(()=>{if(!AUTH.on)return;try{sndPlay('bomba_lanca',{})}catch(_){}},400);for(let i=0;i<2;i++)setTimeout(()=>{if(!AUTH.on)return;const bx=im.x+(i?24:-24);hitFx.push({x:bx,y:ground(bx)-6,start:performance.now(),heavy:false,k:1});try{sndPlay('bomba_impacto',{pan:sfxPan(bx)})}catch(_){}try{spawnDust(bx,ground(bx),10)}catch(_){}},1200+i*220)}
  lastImpact[pn.side]={x:Math.max(6,Math.min(fbPowerMaxDist()-6,im.x)),y:im.y,lab:type==='character'?'HIT!':(type==='outside'?'OUT':'IMPACT'),kind:type==='character'?'hit':'out',angle:0,power:Math.round(pn.power),dist:0};
  const done=s.adone;shot=null;setTimeout(done,type==='outside'?60:Math.max(260,pn.bomb?1600:(special&&pn.hero==='Zephy'?1300:300)));
 }
 // dano/cura oficiais (diferenças de HP): só mostra; os valores vêm do servidor
 function hpFeedback(prev,s,shotPn){
  const now=performance.now();
  for(const slot of [1,2]){
   const a=pl(prev,slot),b=pl(s,slot),sd=sideOf(slot),x=slot===1?px:ex,d=Math.round(b.hp-a.hp);
   if(!d)continue;hpBarUntil[sd]=now+3000;
   if(d<0){const dmg=-d,sp=!!(shotPn&&shotPn.attack==='special'),poisonTick=!shotPn;
    if(poisonTick)damageFx.push({x,y:ground(x)-(132*CHAR_SCALE+26),dmg,label:'-'+dmg,kind:'poison',heavy:false,mult:1,start:now});
    else{try{addHitFx(x,ground(x),dmg,sp,shotPn.hero==='Ignarok'?KAELEN_FX:1,1,null,(shotPn.hero==='Ignarok'||shotPn.hero==='Zephy'||shotPn.hero==='Lithorn'||shotPn.hero==='Venex')?shotPn.hero:null)}catch(_){}try{addHitReact(sd,shotPn.dir,shotPn.hero);if(!(shotPn.hero==='Zephy'&&sp&&fbZephyRayTarget(sd,now)))addHitBurst(x,ground(x)-30,shotPn.hero,(shotPn.hero==='Ignarok'||shotPn.hero==='Zephy'||shotPn.hero==='Lithorn'||shotPn.hero==='Venex')&&shotPn.type==='character')}catch(_){}if(sp)try{addSpecialImpactFx(x,ground(x)-30,shotPn.hero,sd,shotPn.dir,false,shotPn.type==='terrain')}catch(_){}shakeDur=170;shakeAmp=sp?6:4;shakeUntil=now+170}
   }else damageFx.push({x,y:ground(x)-(132*CHAR_SCALE+26),dmg:0,label:'+'+d,kind:'heal',heavy:false,mult:1,start:now});
  }
 }

 // ---------- aplicação do estado ----------
 function applyFinal(s,prev,shotPn){
  AUTH.state=s;
  const st=Date.parse(s.server_time);if(Number.isFinite(st))off=st-Date.now();
  try{terrain(s)}catch(e){logErr('p09f-terreno',e);note('Terreno oficial indisponível: '+e.message,3000)}
  const P1=pl(s,1),P2=pl(s,2);
  placeSide('player',P1,prev&&pl(prev,1));placeSide('enemy',P2,prev&&pl(prev,2));
  php=pct(P1);ehp=pct(P2);special=lvl(P1.energy);enemySpecial=lvl(P2.energy);
  wind=Number.isFinite(+s.wind)?+s.wind:0;
  syncItems(s);
  effects(s);
  const actor=pl(s,s.turn_slot);stepsThisTurn=actor?(actor.steps_used|0):0;
  if(prev)hpFeedback(prev,s,shotPn);
  const newTurn=sideOf(s.turn_slot),changed=!prev||s.turn_no!==prev.turn_no||s.turn_slot!==prev.turn_slot;
  turn=newTurn;shot=null;turnFired=false;aimLock=false;
  if(changed){attackMode='normal';try{resetAimUI()}catch(_){}AUTH.bomb=false;itemFx.player.bomb=0;itemFx.enemy.bomb=0}
  update();
  if(s.status==='active'){
   gameOver=false;
   if(changed){status.textContent=newTurn===mySide?'Seu turno':'Turno do oponente';showTurnIntro(newTurn)}
   else if(!turnIntro&&!turnTimerHandle)startTurnClock(newTurn);
  }else if(s.status==='finished'||s.status==='cancelled')finish(s);
  else{gameOver=false;status.textContent='Aguardando o in\u00edcio da partida oficial';arenaTimer.textContent='--'}
  hud();
 }
 function finish(s){
  if(AUTH.ended)return;AUTH.ended=true;
  gameOver=true;stopTurnClock();turnIntro=false;turnOverlay.style.display='none';
  const me=pl(s,s.my_slot),r=s.result||{},reason=String(r.reason||'');
  const mySd=sideOf(s.my_slot),foeSd=mySd==='player'?'enemy':'player';
  const loserSide=r.winner_team==null?null:(r.winner_team===me.team?foeSd:mySd);
  const P1=pl(s,1),P2=pl(s,2);
  if(P1.hp<=0)php=0;if(P2.hp<=0)ehp=0;
  if(loserSide&&P1.hp>0&&P2.hp>0)surrenderSide=loserSide;   // fim sem morte (rendição, tempo, desconexão): o perdedor é o do servidor
  AUTH.endInfo={win:r.winner_team!=null&&r.winner_team===me.team,draw:r.winner_team==null,reason};
  update();
  clearTimeout(endTimer);endTimer=setTimeout(showEndScreen,(P1.hp<=0||P2.hp<=0)?1300:700);
 }
 window.authEndScreen=function(win){ // chamado por showEndScreen (substitui progAward/econAward)
  const info=AUTH.endInfo||{},reasonTxt={surrender:'RENDI\u00c7\u00c3O',timeout:'TEMPO ESGOTADO',disconnect:'DESCONEX\u00c3O',abandon:'ABANDONO',cancelled:'PARTIDA CANCELADA'};
  const why=reasonTxt[String(info.reason).toLowerCase()]||'';
  if(info.draw){endWho.textContent='PARTIDA ENCERRADA \u00b7 SEM VENCEDOR';try{document.getElementById('peTitle').textContent='ENCERRADA'}catch(_){}}
  else if(why)endWho.textContent=(info.win?'VOC\u00ca VENCEU':'VOC\u00ca PERDEU')+' \u00b7 '+why;
  PROG_M.done=true;
  try{endAgain.textContent='VOLTAR AO LOBBY'}catch(_){}
  if(info.draw)endOverlay.className='endOverlay lose show';
  const box=document.getElementById('rkEnd'),g=box&&box.querySelector('.rkGain');
  if(g){g.textContent='Registrando resultado oficial...';g.classList.add('zero')}
  const me=pl(AUTH.state,AUTH.state.my_slot),mh=me&&me.hero,before={xp:PROG.xp|0,coins:PROG.coins|0,mp:((PROG.heroes[mh]||{}).mp)|0};
  try{liveSet(false)}catch(_){}
  const row=document.getElementById('peGold');if(row){const v=document.getElementById('peGoldV'),w=document.getElementById('peGoldW');v.textContent='+0';w.textContent='registrando...'}
  (async()=>{
   let ok=false,after=before;
   for(let i=0;i<4&&AUTH.on;i++){await sleep(i?1500:800);try{await accPull();after={xp:PROG.xp|0,coins:PROG.coins|0,mp:((PROG.heroes[mh]||{}).mp)|0};if(after.xp!==before.xp||after.coins!==before.coins||after.mp!==before.mp){ok=true;break}}catch(_){}}
   if(!AUTH.on)return;
   const dx=after.xp-before.xp,dg=after.coins-before.coins,dm=after.mp-before.mp,r=(AUTH.state.result||{}).rewards;
   try{const rk=progRank(PROG.xp);progBadge(box.querySelector('.rkBadge'),rk,true);box.querySelector('.rkName').textContent=rk.name;box.querySelector('.rkSub').textContent=progSub(rk);box.querySelector('.rkFill').style.width=(rk.max?100:rk.into/rk.need*100)+'%';box.classList.add('show');endOverlay.classList.add('hasRk')}catch(_){}
   if(g){g.textContent=dx>0?'+'+dx+' XP':(ok||AUTH.test?'+0 XP':'Resultado registrado');g.classList.toggle('zero',dx<=0)}
   const gm=document.querySelector('.rkGainM');if(gm)gm.textContent=dm>0?'+'+dm+' maestria \u00b7 '+heroDisp(mh):'';
   peGoldShow(dg,(AUTH.test&&dg===0&&dx===0)?'Partida de teste: sem recompensas':((dg||dx||dm||r)?'Pagamento oficial do servidor':'Aguardando o servidor concluir o pagamento'));
  })();
 };

 // ---------- fila de estados (tiros tocam inteiros antes de mostrar o resultado) ----------
 function enqueue(s){
  if(!AUTH.on||s.session_id!==AUTH.id)return;
  if(AUTH.state&&s.revision<=AUTH.state.revision)return;
  AUTH.queue.push(s);
  if(AUTH.queue.length>6){const last=AUTH.queue[AUTH.queue.length-1];AUTH.queue=AUTH.queue.filter((q,i)=>i>=AUTH.queue.length-3||q.turn_no!==last.turn_no||q.status!==last.status)}
  pump();
 }
 async function pump(){
  if(AUTH.busy||!AUTH.ready)return;
  const s=AUTH.queue.shift();if(!s)return;
  if(AUTH.state&&s.revision<=AUTH.state.revision)return pump();
  AUTH.busy=true;
  const prev=AUTH.state;
  try{
   let pn=null;
   const evAll=(prev&&s.revision>prev.revision)?await getEvents(prev,s):[];
   const evShot=evAll.some(e=>/^(normal|special)$/.test(String(e.kind||'')));
   if(prev&&(evShot||shotLike(prev,s))){
    const evs=evAll;
    AUTH.prevUnionOld=AUTH.prevU;
    // pré-calcula máscara nova para inferir o ponto de impacto (sem alterar nada ainda)
    try{if(s.terrain_revision!==prev.terrain_revision){const [fl,ob]=fbD2Mask(s.terrain),U=new Uint8Array(900*470);for(let i=0;i<U.length;i++)U[i]=(fl.charCodeAt(i)|ob.charCodeAt(i))?1:0;AUTH.prevUnionNew=U}else AUTH.prevUnionNew=null}catch(_){AUTH.prevUnionNew=null}
    pn=plan(prev,s,evs);AUTH.lastCmd=null;
   }
   if(pn){await new Promise(res=>play(pn,res))}
   else if(AUTH.lastCmd&&prev&&s.revision>AUTH.lastCmd.rev)AUTH.lastCmd=null;
   if(AUTH.on&&AUTH.id===s.session_id)applyFinal(s,prev,pn);
  }catch(e){logErr('p09f-estado',e);try{shot=null;turnFired=false;if(AUTH.on&&AUTH.id===s.session_id)applyFinal(s,prev,null)}catch(e2){logErr('p09f-estado2',e2)}}
  finally{AUTH.busy=false;if(AUTH.queue.length)setTimeout(pump,0)}
 }

 // ---------- relógio do turno (servidor) ----------
 function clockStart(){
  stopTurnClock();
  const tick=()=>{
   const s=AUTH.state;if(!s||s.status!=='active'||!s.deadline){arenaTimer.textContent='--';return}
   const dl=Date.parse(s.deadline),left=Math.max(0,Math.ceil((dl-serverNow())/1000));
   arenaTimer.textContent=left;arenaTimer.style.color=left<=3?'#ff7676':'#fff3c4';
   if(left<=0&&AUTH.timeoutRev!==s.revision&&!AUTH.sending&&!AUTH.busy){
    AUTH.timeoutRev=s.revision;
    setTimeout(()=>{const c=AUTH.state;if(c&&c.revision===s.revision&&c.status==='active'&&AUTH.on)send('timeout',{},{quiet:true,force:true}).catch(()=>{})},900+(s.turn_slot===s.my_slot?0:1500));
   }
  };
  tick();turnTimerHandle=setInterval(tick,200);
 }

 // ---------- ações dos controles originais ----------
 window.authMove=function(d){
  if(!canAct())return;
  const s=AUTH.state,p=pl(s,s.my_slot);
  if(stepsThisTurn>=MAX_STEPS){showToast('M\u00e1ximo de '+MAX_STEPS+' passos por turno');return}
  const sd=sideOf(s.my_slot);
  if(p.steps_used>=10)return;
  act('move',{dir:d});
 };
 window.authFace=function(d){
  if(!canAct())return;
  d=d<0?-1:1;const s=AUTH.state,sd=sideOf(s.my_slot);
  aimDir[sd]=d;if(sd==='player')facing=d;else enemyFacing=d;aimGuideUntil=performance.now()+AIM_GUIDE_MS;applyFaceUI();
  act('face',{dir:d});
 };
 window.authFire=function(){
  if(!canAct())return;
  if(power<3){showToast('Puxe para tr\u00e1s em qualquer ponto da tela (estilingue) para dar \u00e2ngulo e pot\u00eancia',2600);openAimPanel();return}
  const kind=attackMode==='special'?'special':'normal',a=+angle.value,p=power,bomb=AUTH.bomb;
  turnFired=true;
  act(kind,{angle:Math.max(0,Math.min(120,a)),power:Math.max(0,Math.min(100,p)),bomb},()=>{turnFired=false});
  try{resetAimUI()}catch(_){}
 };
 window.authSurrender=function(){
  closeSurrender();
  act('surrender',{});
 };
 const _useItem=useItem;
 useItem=function(side,slot,byAI){
  if(AUTH.v2)return window.fbV2UseItem(side,slot,byAI);
  if(!AUTH.on)return _useItem.apply(this,arguments);
  const it=items[side]&&items[side][slot];if(!it||it.used)return false;
  const me=pl(AUTH.state,AUTH.state.my_slot);
  if(it.key==='kit'){if(me.hp>=me.max_hp){showToast('A vida j\u00e1 est\u00e1 cheia',1800);return false}itemArm=null;act('heal',{});return false}
  if(it.key==='bomb'){AUTH.bomb=true;itemFx[side].bomb=1;itemArm=null;itemVfx.push({side,key:'bomb',start:performance.now(),seed:Math.random()*100});showToast('Bomba armada \u00b7 sai com o pr\u00f3ximo ataque',2200);renderItemUI();return false}
  if(it.key==='extra'){showToast('Item indisponível no modo oficial',1800);return false}
  return false;
 };
 const _canAct=canAct;
 canAct=function(){return _canAct()&&(!AUTH.on||(!!AUTH.state&&AUTH.state.status==='active'&&AUTH.state.phase==='aim'&&!AUTH.sending&&!AUTH.busy))};
 const _update=update;
 update=function(){_update();if(AUTH.v2){window.fbV2Hud?.()}else if(AUTH.on)hud()};
 window.authHoldTick=function(){ // andar segurando a seta: 1 comando por vez, no ritmo do servidor
  const d=holdState.dir;if(!d)return;
  if(!canAct()||currentSide()!==holdState.side){holdState.dir=0;return}
  const now=performance.now();if(now-holdState.t0<HOLD_MS||now<walkEnd[holdState.side]||AUTH.sending)return;
  if(aimDir[holdState.side]!==d||stepsThisTurn>=MAX_STEPS)return;
  authMove(d);
 };

 // ---------- entrada e saída ----------
 function leaveSilent(){
  try{AUTH.mon&&AUTH.mon.stop()}catch(_){}AUTH.mon=null;
  stopTurnClock();clearTimeout(endTimer);
  for(const k in DEF_BAK){ITEM_DEFS[k].sub=DEF_BAK[k].sub;ITEM_DEFS[k].desc=DEF_BAK[k].desc;delete DEF_BAK[k]}
  document.querySelectorAll('.fbEn').forEach(e=>e.remove());
  craters=craters.filter(c=>!c.authMask);
  Object.assign(AUTH,{on:false,id:null,state:null,queue:[],busy:false,ready:false,sending:false,pending:null,lastCmd:null,bomb:false,items0:null,cut:null,prevU:null,tracked:null,terrainKey:'',ended:false,endInfo:null,evSeq:0,evFail:0,poison:{player:0,enemy:0},begun:false,timeoutRev:0});
  online=false;mySide='player';
  try{endAgain.textContent='JOGAR NOVAMENTE'}catch(_){}
  if(bannerEl)bannerEl.style.display='none';
 }
 function leave(){
  const was=AUTH.on;leaveSilent();
  if(was){try{hideEndScreen()}catch(_){}surrenderSide='';fellSide='';gameOver=false;terrainLayer=null;try{backSelect()}catch(_){}}
 }
 async function begin(s){
  const me=pl(s,s.my_slot),P1=pl(s,1),P2=pl(s,2);
  if(!me||!P1||!P2)throw Error('Partida sem dois participantes');
  AUTH.on=true;AUTH.cutCount=0;AUTH.slot=s.my_slot;AUTH.test=TEST_URL||!!s.is_test;AUTH.queue=[];AUTH.state=null;AUTH.ended=false;AUTH.items0=null;AUTH.cut=null;AUTH.prevU=null;AUTH.tracked=null;AUTH.terrainKey='';AUTH.poison={player:0,enemy:0};
  online=true;mySide=sideOf(s.my_slot);NET.battleOn=false;
  hero=P1.hero;enemyHero=P2.hero;PIL.player=P1.pilot==='f'?'f':'m';PIL.enemy=P2.pilot==='f'?'f':'m';
  modeScreen.classList.add('hidden');selection.classList.add('hidden');prebattle.classList.add('hidden');
  try{document.getElementById('onlineLobby').classList.add('hidden')}catch(_){}
  // textos dos itens conforme as regras oficiais (cura 120; bomba 2 impactos de 50)
  if(!DEF_BAK.kit){DEF_BAK.kit={sub:ITEM_DEFS.kit.sub,desc:ITEM_DEFS.kit.desc};DEF_BAK.bomb={sub:ITEM_DEFS.bomb.sub,desc:ITEM_DEFS.bomb.desc}}
  ITEM_DEFS.kit.sub='Cura 120 de vida';ITEM_DEFS.kit.desc='Kit de Primeiros Socorros: cura 120 de vida (at\u00e9 o m\u00e1ximo)';
  ITEM_DEFS.bomb.sub='2 impactos de 50';ITEM_DEFS.bomb.desc='Bomba: depois do seu ataque ca\u00edem 2 bombas (50 de dano cada)';
  const mid=mapIdOf(s);mapFinalId=mid;mapReadyP=applyMap(mid);await mapReadyP;
  if(!AUTH.on)return;
  keepItemsOnce=true;
  game.classList.remove('hidden');document.body.classList.add('playing');
  reset();PROG_M.done=true;surrenderSide='';fellSide='';
  craters=craters.filter(c=>!c.authMask);
  if(!drawStarted){drawStarted=true;draw()}
  try{v46Enter()}catch(_){}
  AUTH.ready=true;applyFinal(s,null,null);
  if(AUTH.mapWarn)note('Mapa oficial n\u00e3o informado no estado: usando Miramo',3000);
  if(AUTH.queue.length)pump();
 }
 function onState(s){
  if(!AUTH.begun){AUTH.begun=true;AUTH.id=s.session_id;begin(s).catch(e=>{logErr('p09f-inicio',e);note('Falha ao abrir a partida oficial: '+e.message,4000);leave()});return}
  enqueue(s);
 }
 function report(m){if(/recebido/i.test(m)){if(bannerEl)clearBannerSoon();toastedNet=0;return}const n=Date.now();if(n-toastedNet>6000){toastedNet=n;setBanner('Reconectando ao servidor oficial...')}}
 async function start(id){
  if(!UUID.test(id))throw Error('ID invalido');
  if(!ACC.sb||!ACC.user)throw Error('Login necessario');
  if(AUTH.on||AUTH.begun)leaveSilent();
  AUTH.id=id;AUTH.begun=false;AUTH.mon=fbCreateSyncMonitor(ACC.sb,onState,report);
  await AUTH.mon.start(id);
 }
 async function list(){if(!ACC.sb||!ACC.user)throw Error('Login necessario');const {data,error}=await ACC.sb.rpc('fb_battle_resume');if(error)throw Error(error.message);return Array.isArray(data)?data:[]}
 async function resume(){
  const rows=(await list()).filter(r=>r&&UUID.test(r.session_id));
  if(!rows.length){try{lbToast('Nenhuma partida oficial aberta')}catch(_){}return null}
  if(rows.length===1){await start(rows[0].session_id);return rows[0].session_id}
  return chooser(rows);
 }
 function chooser(rows){
  return new Promise(res=>{
   const d=document.createElement('dialog');d.style.cssText='background:#142338;color:#f6e5b5;border:1px solid #b48c49;border-radius:12px;padding:14px;min-width:260px';
   d.innerHTML='<b>Partidas oficiais abertas</b><div data-l style="display:flex;flex-direction:column;gap:6px;margin:10px 0"></div><button type="button" data-x>Fechar</button>';
   document.body.appendChild(d);
   for(const r of rows){const b=document.createElement('button');b.type='button';b.textContent=(r.status||'')+' \u00b7 '+String(r.session_id).slice(0,8);b.onclick=()=>{d.close();d.remove();start(r.session_id).then(()=>res(r.session_id)).catch(e=>{note(e.message,3000);res(null)})};d.querySelector('[data-l]').appendChild(b)}
   d.querySelector('[data-x]').onclick=()=>{d.close();d.remove();res(null)};d.showModal();
  });
 }
 window.authLeave=leave;
 // gatilhos de reconexão
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&AUTH.on&&!AUTH.v2)try{AUTH.mon&&AUTH.mon.refresh()}catch(_){}});
 window.addEventListener('online',()=>{if(AUTH.on&&!AUTH.v2)try{AUTH.mon&&AUTH.mon.refresh()}catch(_){}});

 AUTH.clockStart=clockStart;AUTH.sleep=sleep;
})();

// ===================================================================================================================
// V136: TELA CASUAL (nova). Lobby > JOGAR (com CASUAL selecionado) abre esta tela com as opcoes: PARTIDA ONLINE (busca automatica de 60 s)
// e CONTRA UM AMIGO (sala por codigo/link). Voltar na busca/sala retorna para ela. Ranqueado (futuro 2v2/ELO) e Treino nao passam por aqui.
// ===================================================================================================================
const CH={from:false};
function chFit(){const st=document.getElementById('chStage');if(!st)return;st.style.setProperty('--chk',Math.max(.3,Math.min(window.innerWidth/844,window.innerHeight/390)).toFixed(4))}
function chHint(){const m=lbMount(),e=document.getElementById('chHint');if(e)e.textContent=LB.cryon?'SUA MONTARIA: CRYON':m?('SUA MONTARIA: '+LB_INFO[m].nm):'SUA MONTARIA SERÁ SORTEADA NA PARTIDA'}
function chOpen(){CH.from=false;modeScreen.classList.add('hidden');document.getElementById('casualHub').classList.remove('hidden');document.body.classList.add('chOn');chFit();chHint()}
function chClose(){const h=document.getElementById('casualHub');if(h)h.classList.add('hidden');document.body.classList.remove('chOn')}
function chBackTo(){if(RK.from){rkSelBack();return}if(CH.from){document.getElementById('casualHub').classList.remove('hidden');document.body.classList.add('chOn');chFit();chHint();return}modeScreen.classList.remove('hidden')}
function chStart(kind){
  Q.ranked=false;RK.from=false;   // V139: casual / amigo nao valem ELO
  const hPick=LB.cryon?'Cryon':lbPickMount();LB.play=hPick;CH.from=true;chClose();
  document.getElementById('olTitle').textContent=kind==='friend'?'CONTRA UM AMIGO':'PARTIDA ONLINE';
  document.getElementById('olSub').textContent=kind==='friend'?'Crie uma sala ou entre com o código de um amigo':'1 contra 1 · busca automática de adversário';
  if(kind==='friend'){online=true;NET.battleOn=false;gameRng=Math.random;olOnlyLobby();olShowMenu('')}
  else chooseMode('online');
}
(function chInit(){
  const on=document.querySelector('#casualHub #chOnline'),fr=document.getElementById('chFriend'),bk=document.getElementById('chBack');if(!on||!fr||!bk)return;
  const bind=(el,fn)=>{el.addEventListener('click',fn);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn()}})};
  bind(on,()=>chStart('auto'));bind(fr,()=>chStart('friend'));
  bk.addEventListener('click',()=>{CH.from=false;chClose();modeScreen.classList.remove('hidden')});
  window.addEventListener('resize',chFit);window.addEventListener('orientationchange',()=>setTimeout(chFit,200));chFit();
})();
// ===================================================================================================================
// V136: PATENTE NO HUD DA BATALHA (insignia sobre o avatar, igual ao lobby). O adversario online manda o XP no 'hero' (rx); contra a IA so aparece a sua.
// ===================================================================================================================
function hudRkOne(id,xp){const el=document.getElementById(id);if(!el)return;
  if(xp===null||xp===undefined||!isFinite(xp)){if(el.dataset.k!=='x'){el.dataset.k='x';el.classList.add('hudRk','off');el.textContent=''}return}
  const r=progRank(xp|0),k=String(r.i);if(el.dataset.k===k)return;el.dataset.k=k;progBadge(el,r,false);el.classList.add('hudRk');el.title=r.name;el.setAttribute('aria-label','Patente '+r.name)}
function hudRankSet(){const me=online?mySide:'player',mine=PROG.xp|0,peer=(online&&typeof NET.peerXp==='number')?NET.peerXp:null;
  hudRkOne('hudPRk',me==='player'?mine:peer);hudRkOne('hudERk',me==='enemy'?mine:peer)}
// ===================================================================================================================

// ===================================================================================================================
// V140: MODO RANQUEADO (cliente). Servidor: sql/07_ranqueado.sql. Telas: lobby > RANQUEADO > JOGAR > (1 contra 1 | 2 contra 2 EM BREVE).
// - pontos FIXOS por partida (1v1 +10/-8), 7 ligas de 120 pontos por divisao, rebaixamento possivel, protecao de 1 partida ao subir de liga
// - fila propria (canal 'fqr-<versao>'), pareia por pontos proximos (a janela cresce com a espera)
// - no INICIO da batalha cada jogador registra a partida (fb_ranked_join); no FIM relata o resultado (fb_ranked_report)
// - pontos, ligas, temporadas (60 dias), bonus de +20% e molduras de premio sao calculados SO no servidor
// ===================================================================================================================
const RK_REWARDS_FALLBACK=[{min_rank:1,max_rank:1,frame:'lendario'},{min_rank:2,max_rank:10,frame:'diamante'},{min_rank:11,max_rank:20,frame:'ouro'},{min_rank:21,max_rank:30,frame:'prata'},{min_rank:31,max_rank:40,frame:'bronze'}];
const RK_LG=[{n:'Bronze',c:'#e0975a',d:'#7a4a22'},{n:'Prata',c:'#eef2f7',d:'#6b7684'},{n:'Ouro',c:'#ffd84a',d:'#b07a08'},{n:'Platina',c:'#86f2dc',d:'#1c8a7b'},{n:'Diamante',c:'#9be9ff',d:'#2b70c9'},{n:'Mestre',c:'#ff8fcf',d:'#a01f68'},{n:'Lendário',c:'#dcb0ff',d:'#6b2cc0'}];
let RK_UID=0;
const rkSleep=ms=>new Promise(r=>setTimeout(r,ms));
function rkEsc(t){return String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function rkDays(sec){sec=Math.max(0,sec|0);if(sec>=86400){const d=Math.ceil(sec/86400);return d+(d===1?' dia':' dias')}const h=Math.floor(sec/3600);return h>=1?h+' h':Math.max(1,Math.floor(sec/60))+' min'}   // dias arredondados para cima
function rkD(){return(RK.data&&(RK.data.division_pts|0)>0)?RK.data.division_pts|0:120}
function rkMode(m){return RK.data&&RK.data.modes&&RK.data.modes[m||'1v1']||null}
// liga a partir dos pontos: 0 Bronze ... 6 Lendario (sem divisao). Divisao III e a de baixo, I a de cima.
function lgInfo(pts,D){
  D=D||rkD();pts=Math.max(0,pts|0);const S=3*D,idx=Math.min(6,Math.floor(pts/S)),div=idx>=6?0:3-Math.floor((pts%S)/D),B=RK_LG[idx];
  const start=idx>=6?idx*S:idx*S+(3-div)*D,into=idx>=6?0:pts-start;
  const next=idx>=6?'':(div>1?B.n+' '+'I'.repeat(div-1):(idx+1>=6?'Lendário':RK_LG[idx+1].n+' III'));
  return{idx,div,name:idx>=6?'Lendário':B.n+' '+'I'.repeat(div),base:B.n,c:B.c,d:B.d,into,need:D,next,max:idx>=6}}
function lgBadge(L,px){
  return '<span class="lgB classBadge" role="img" aria-label="'+rkEsc(L.name)+'" title="'+rkEsc(L.name)+'" style="--classSize:'+px+'px;--c1:'+L.c+'">'+classArt('elo',CLASS_ELO[L.idx],L.max?0:4-L.div,L.name)+'</span>'}

function rkFrameList(){   // molduras equipaveis: compradas (permanentes) + ganhas em temporada (ainda validas). Se for das duas, vale a permanente.
  const out=[],now=Date.now(),perm={};
  for(const id of (PROG.frames||[]))if(frameOf(id)){perm[id]=1}
  for(const t of (PROG.tempFrames||[])){const ex=Date.parse(t.expires_at);if(ex>now&&frameOf(t.frame)&&!perm[t.frame]){out.push({id:t.frame,temp:true,left:Math.floor((ex-now)/1000),season:t.season,place:t.place})}}
  for(const id of Object.keys(perm))out.push({id,temp:false});
  return out}
function rkFrameHtml(id,px){const f=id?frameOf(id):null,av='imagens/avatar_piloto_'+myPilot()+'.png';
  return '<div class="rhFr" style="--s:'+px+'px"><img src="'+av+'" alt="">'+(f?'<img class="avFr" src="imagens/moldura_'+f.id+'.png" alt="" style="width:'+(100/(f.hole*.97)).toFixed(1)+'%">':'')+'</div>'}
function rkApplyMe(d){   // guarda o que o servidor mandou: molduras de temporada, moldura equipada, meus pontos (para a fila), XP e ouro
  if(!d||!d.season||!d.modes)return;
  PROG.tempFrames=(Array.isArray(d.frames)?d.frames:[]).map(x=>({frame:String(x.frame),expires_at:x.expires_at,season:x.season,place:x.place}));
  if(typeof d.frame==='string')PROG.frame=d.frame;
  const m1=d.modes['1v1'];if(m1&&typeof m1.pts==='number')Q.pts=m1.pts|0;
  if(typeof d.xp==='number')PROG.xp=d.xp|0;if(typeof d.coins==='number')PROG.coins=d.coins|0;   // o servidor e a fonte da verdade (o bonus do ranqueado entra por la)
  progSave();try{lbEconRefresh();if(document.getElementById('lobby'))lbRender()}catch(_){}
  try{const seen=JSON.parse(localStorage.getItem('fb_rk_seen')||'[]'),fresh=PROG.tempFrames.filter(f=>seen.indexOf(f.season+':'+f.frame)<0);
    if(fresh.length){localStorage.setItem('fb_rk_seen',JSON.stringify(seen.concat(fresh.map(f=>f.season+':'+f.frame)).slice(-40)));
      const f0=fresh[0],nm=(frameOf(f0.frame)||{nm:f0.frame}).nm;setTimeout(()=>{try{lbToast('Temporada '+f0.season+': você ficou em #'+f0.place+' e ganhou a moldura '+nm+'!')}catch(_){}},1600)}}catch(_){}
}
async function rkMeQuiet(){try{shieldMe()}catch(_){}try{const d=await accRpc('fb_ranked_me');if(d&&d.season&&d.modes){RK.data=d;ACC.rk=true;rkApplyMe(d)}else ACC.rk=false}catch(e){ACC.rk=false}}
async function rkLoadTop(quiet){
  if(!(ACC.server&&ACC.p3&&ACC.rk))return;
  const want=RK.mode+'|'+RK.view;RK.topLoading=true;if(!quiet)rkRender();
  try{const t=await accRpc('fb_ranked_top',{p_mode:RK.mode,p_view:RK.view,p_limit:100});if(want===RK.mode+'|'+RK.view)RK.top=t}
  catch(e){if(want===RK.mode+'|'+RK.view){RK.top=null;RK.msg='Não foi possível carregar o ranking. Tente de novo.'}}
  RK.topLoading=false;if(!quiet)rkRender()}
async function rkLoad(){
  if(RK.loading)return;RK.loading=true;RK.msg='';
  try{
    if(!(ACC.server&&ACC.p3)){RK.msg='Ranqueado indisponível: servidor offline.'}
    else{const d=await accRpc('fb_ranked_me');RK.data=d;ACC.rk=!!(d&&d.season&&d.modes);if(ACC.rk){rkApplyMe(d);await rkLoadTop(true)}else RK.msg='Ranqueado indisponível.'}
  }catch(e){const m=String((e&&e.message)||e);ACC.rk=false;RK.msg=/does not exist|schema cache|PGRST202|42883|Could not find/i.test(m)?'O Ranqueado ainda não está instalado no servidor (rode o 07_ranqueado.sql).':'Não foi possível carregar o Ranqueado. Tente de novo.'}
  RK.loading=false}
function rkFit(){const k=Math.max(.3,Math.min(window.innerWidth/844,window.innerHeight/390)).toFixed(4);for(const id of ['rhStage','rsStage']){const st=document.getElementById(id);if(st){st.style.setProperty('--rhk',k);st.style.setProperty('--chk',k)}}}
let rkToastT=0;function rkToast(t){const e=document.getElementById('rsToast');if(!e)return;e.textContent=t;e.classList.add('show');clearTimeout(rkToastT);rkToastT=setTimeout(()=>e.classList.remove('show'),2600)}
function rkHide(){for(const id of ['rankSel','rankBoard']){const h=document.getElementById(id);if(h)h.classList.add('hidden')}document.body.classList.remove('rhOn');rkPrizeClose()}
// ---- contador: quantos dias faltam para encerrar a temporada ----
function rkLeftTxt(sec){sec=sec|0;if(sec<=0)return 'ENCERRANDO...';if(sec>=86400){const d=Math.ceil(sec/86400);return d===1?'FALTA 1 DIA':'FALTAM '+d+' DIAS'}const h=Math.floor(sec/3600);return h>=1?'FALTAM '+h+' H':'FALTAM '+Math.max(1,Math.floor(sec/60))+' MIN'}
function rkDaysFill(id){
  const el=document.getElementById(id);if(!el)return;const d=RK.data;
  if(!(ACC.server&&ACC.p3&&ACC.rk&&d&&d.season)){el.classList.add('hidden');return}
  const sec=d.season.seconds_left|0,dt=new Date(d.season.ends_at),ds=isNaN(dt.getTime())?'':dt.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'});
  el.classList.remove('hidden');el.querySelector('b').textContent=rkLeftTxt(sec);el.querySelector('small').textContent=ds?('ENCERRA EM '+ds):'FIM DA TEMPORADA';el.classList.toggle('low',sec<7*86400)}
// ---- tela RANQUEADO (selecao 1 contra 1 / 2 contra 2) ----
function rkSelShow(){document.getElementById('rankBoard').classList.add('hidden');document.getElementById('rankSel').classList.remove('hidden');document.body.classList.add('rhOn');rkFit();rkSelRender()}
function rkSelOpen(){RK.from=false;modeScreen.classList.add('hidden');rkSelShow();rkLoad().then(()=>{rkSelRender();rkPrizeRender()})}
function rkSelBack(){rkSelShow();rkLoad().then(()=>rkSelRender())}   // volta da busca (os pontos podem ter mudado)
function rkSelClose(){RK.from=false;rkHide();modeScreen.classList.remove('hidden')}
function rkSelRender(){
  const h=document.getElementById('rankSel');if(!h||h.classList.contains('hidden'))return;
  const d=RK.data,ok=!!(ACC.server&&ACC.p3&&ACC.rk&&d&&d.season&&d.modes),$h=id=>document.getElementById(id);
  const m1=ok?d.modes['1v1']:null,m2=ok?d.modes['2v2']:null;
  $h('rsSeason').textContent=ok?String(d.season.name||'').toUpperCase():(RK.loading?'CARREGANDO...':'ESCOLHA O MODO');
  rkDaysFill('rsDays');
  $h('rsW1').textContent='VITÓRIA +'+(m1?m1.pts_win:10);
  const shS=PROG.sh||{},shOn=!!(ACC.sh&&(shS.armed|0)>0);   // V146: escudo ATIVO = a derrota nao tira pontos
  $h('rsL1').textContent=shOn?'DERROTA 0 \u00b7 ESCUDO ('+(shS.armed|0)+')':'DERROTA \u2212'+(m1?m1.pts_loss:8);$h('rsL1').classList.toggle('sh',shOn);
  const sb=$h('rsShield');if(sb){const st=shS.stock|0,ar=shS.armed|0;sb.classList.toggle('hidden',!(ACC.sh&&(st>0||ar>0)));sb.classList.toggle('on',ar>0);sb.disabled=ar>0;
    sb.textContent=ar>0?'\uD83D\uDEE1 ESCUDO ATIVO \u00b7 '+ar+(ar>1?' derrotas':' derrota'):'\uD83D\uDEE1 ATIVAR ESCUDO ('+st+')'}
  $h('rsW2').textContent='VITÓRIA +'+(m2?m2.pts_win:14);$h('rsL2').textContent='DERROTA \u2212'+(m2?m2.pts_loss:10);
  if(m1){const L=lgInfo(m1.pts);$h('rsB1').innerHTML=lgBadge(L,38)+'<div><b style="color:'+L.c+'">'+L.name.toUpperCase()+'</b><span>'+lbFmt(m1.pts)+' PTS</span></div>'}else $h('rsB1').innerHTML='';
  h.querySelector('#rsC1').classList.toggle('off',!ok);
  let hint='';
  if(!ok)hint=RK.loading?'Carregando o Ranqueado...':(RK.msg||'Ranqueado indisponível.');
  else if(m1.position)hint='SUA POSIÇÃO NO RANKING GERAL: #'+m1.position+' · '+(m1.wins|0)+'V '+(m1.losses|0)+'D';
  else hint=m1.qualified?'':Math.max(0,(m1.min_matches|0)-(m1.matches|0))+' PARTIDAS PARA ENTRAR NO RANKING E CONCORRER AOS PRÊMIOS ('+(m1.matches|0)+'/'+(m1.min_matches|0)+')';
  $h('rsHint').textContent=hint}
// ---- PREMIOS: so dentro da tela Ranqueado (janela sobre a selecao) ----
function rkPrizeOpen(){const o=document.getElementById('rsPrizeOv');if(!o)return;o.classList.remove('hidden');rkPrizeRender();try{document.getElementById('rsPrizeX').focus()}catch(_){}}
function rkPrizeClose(){const o=document.getElementById('rsPrizeOv');if(o)o.classList.add('hidden')}
function rkPrizeRender(){
  const o=document.getElementById('rsPrizeOv'),b=document.getElementById('rsPrizeBody');if(!o||!b||o.classList.contains('hidden'))return;
  const d=RK.data,ok=!!(ACC.server&&ACC.p3&&ACC.rk&&d&&d.season);let left='';
  if(ok){const dt=new Date(d.season.ends_at),ds=isNaN(dt.getTime())?'':dt.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'});left='<div class="rsPrDays">'+rkLeftTxt(d.season.seconds_left|0)+(ds?' · ENCERRA EM '+ds:'')+'</div>'}
  b.innerHTML=left+rkPaneRewards()}
// ---- tela RANKING (so o ranking; aberta pelo icone do lobby) ----
function rkBoardOpen(){RK.from=false;modeScreen.classList.add('hidden');document.getElementById('rankSel').classList.add('hidden');
  document.getElementById('rankBoard').classList.remove('hidden');document.body.classList.add('rhOn');rkFit();rkRender();rkLoad().then(()=>rkRender())}
function rkBoardClose(){document.getElementById('rankBoard').classList.add('hidden');document.body.classList.remove('rhOn');modeScreen.classList.remove('hidden')}
function rkRender(){
  const h=document.getElementById('rankBoard');if(!h||h.classList.contains('hidden'))return;
  const d=RK.data,ok=!!(ACC.server&&ACC.p3&&ACC.rk&&d&&d.season&&d.modes),$h=id=>document.getElementById(id),M=ok?d.modes['1v1']:null;
  $h('rhNm').textContent=PROG.name||'Jogador';
  try{$h('rhRk').textContent=progRank(PROG.xp|0).name.toUpperCase()}catch(_){}
  $h('rhAvImg').src='imagens/avatar_piloto_'+myPilot()+'.png';avFrameSet($h('rhAv'),PROG.frame);
  rkDaysFill('rhDays');
  if(ok){
    const L=lgInfo(M.pts),min=M.min_matches|0||10,mt=M.matches|0;
    $h('rhSeason').textContent=String(d.season.name||'').toUpperCase();
    $h('rhLg').innerHTML=lgBadge(L,60)+'<div><b style="color:'+L.c+'">'+L.name.toUpperCase()+'</b><span>'+lbFmt(M.pts)+' PONTOS</span></div>';
    $h('rhProgFill').style.width=(L.max?100:Math.min(100,L.into/L.need*100))+'%';
    $h('rhProgTx').textContent=L.max?'Liga máxima · os pontos continuam subindo':(L.need-L.into)+' pontos para '+L.next.toUpperCase()+(M.protect>0?' · protegido':'');
    $h('rhPos').textContent=(M.position?'#'+M.position+' GERAL':'FORA DO RANKING GERAL')+(M.league_position?' · #'+M.league_position+' NA LIGA':'');
    $h('rhWL').textContent=(M.wins|0)+'V · '+(M.losses|0)+'D';
    $h('rhQual').textContent=M.qualified?'Você está no ranking geral':(Math.max(0,min-mt)+' partida'+(min-mt===1?'':'s')+' para entrar no ranking geral ('+mt+'/'+min+')');
    $h('rhViewLg').textContent='MINHA LIGA · '+L.base.toUpperCase();
    $h('rhMsg').textContent='';
  }else{
    $h('rhSeason').textContent=RK.loading?'CARREGANDO...':'INDISPONÍVEL';
    $h('rhLg').innerHTML='';$h('rhProgFill').style.width='0%';$h('rhProgTx').textContent='';$h('rhPos').textContent='';$h('rhWL').textContent='';$h('rhQual').textContent='';$h('rhViewLg').textContent='MINHA LIGA';
    $h('rhMsg').textContent=RK.loading?'Carregando o ranking...':(RK.msg||'Ranqueado indisponível.');
  }
  document.querySelectorAll('#rhSub button').forEach(b=>b.classList.toggle('on',b.dataset.view===RK.view));
  $h('rhPane').innerHTML=rkPaneRank();
}
function rkPaneRank(){
  const t=RK.top,rows=(t&&t.rows)||[],M=rkMode(),min=(M&&M.min_matches)||10,lg=RK.view==='league';
  if(!(ACC.server&&ACC.p3&&ACC.rk))return '<div class="rhEmpty"><b>RANKING INDISPONÍVEL</b><span>'+rkEsc(RK.loading?'Carregando...':(RK.msg||'Ranqueado indisponível.'))+'</span></div>';
  if(RK.topLoading&&!rows.length)return '<div class="rhEmpty"><span>Carregando o ranking...</span></div>';
  if(!rows.length)return '<div class="rhEmpty"><b>'+(lg?'LIGA VAZIA':'RANKING VAZIO')+'</b><span>'+(lg?'Ninguém da sua liga jogou partidas ranqueadas nesta temporada ainda.':'Faça '+min+' partidas ranqueadas na temporada para aparecer aqui.')+'</span></div>';
  let h='<div class="rhHead">'+(lg?'LIGA '+rkEsc(String(t.league||'').toUpperCase())+' · DIVISÕES I, II E III JUNTAS':'TODAS AS LIGAS · TOP 100')+' · '+(t.total|0)+' JOGADOR'+((t.total|0)===1?'':'ES')+'</div><div class="rhList">'+rows.map(r=>{
    const f=frameOf(r.frame),L=lgInfo(r.pts);
    return '<div class="rhRow'+(r.me?' me':'')+(r.place<=3?' p'+r.place:'')+(r.qualified?'':' nq')+'"><i class="rhPl">'+r.place+'</i>'+lgBadge(L,22)+'<span class="rhN">'+rkEsc(r.name)+'</span>'+(f?'<em class="rhFd" style="background:'+f.c+'" title="'+rkEsc(f.nm)+'"></em>':'')+'<b>'+lbFmt(r.pts)+'</b><small>'+(r.wins|0)+'V '+(r.losses|0)+'D</small></div>'}).join('')+'</div>';
  if(t.my_place&&!rows.some(r=>r.me))h+='<div class="rhYou">VOCÊ: #'+t.my_place+(lg?' NA LIGA':' NO RANKING')+'</div>';
  if(lg&&rows.some(r=>!r.qualified))h+='<div class="rhNote">Jogadores apagados ainda não fizeram '+min+' partidas e não concorrem aos prêmios.</div>';
  return h}
// V141: premios em TABELA (Posicao no ranking geral | Moldura). As faixas vem do servidor (fb_season_rewards); sem servidor usa a reserva.
function rkPaneRewards(){
  const rw=(RK.data&&Array.isArray(RK.data.rewards)&&RK.data.rewards.length)?RK.data.rewards:RK_REWARDS_FALLBACK,M=rkMode(),min=(M&&M.min_matches)||10,fd=(RK.data&&RK.data.frame_days)||60;
  return '<table class="rhTb"><thead><tr><th scope="col">Posição no ranking geral</th><th scope="col">Moldura</th></tr></thead><tbody>'
    +rw.map(x=>{const f=frameOf(x.frame),lbl=x.min_rank===x.max_rank?'Top '+x.min_rank:'Top '+x.min_rank+' ao '+x.max_rank;
      return '<tr><td>'+lbl+'</td><td style="--fc:'+(f?f.c:'#e2e8f0')+'"><span class="rhTbF">'+rkFrameHtml(x.frame,20)+'<b>'+rkEsc(f?f.nm:x.frame)+'</b></span></td></tr>'}).join('')
    +'</tbody></table>'
    +'<div class="rhNote">Vale para quem fizer pelo menos '+min+' partidas ranqueadas na temporada. A moldura dura '+fd+' dias a partir do fim da temporada e não é mais vendida na loja.</div>'}
function rkFrameCard(id,x){const f=id?frameOf(id):null,eq=(PROG.frame||'')===id;
  return '<div class="rhFc'+(eq?' eq':'')+'" style="--fc:'+(f?f.c:'#e2e8f0')+'">'+rkFrameHtml(id,42)+'<b>'+(f?rkEsc(f.nm):'Sem moldura')+'</b><small>'+(!f?'Padrão':(x.temp?'Expira em '+rkDays(x.left):'Permanente'))+'</small>'
    +(eq?'<button type="button" class="rhBtn eq" disabled>EM USO</button>':'<button type="button" class="rhBtn" data-eq="'+id+'">USAR</button>')+'</div>'}
// ---- trocar de moldura (usado por MINHAS MOLDURAS) ----
async function rkEquipFrame(id,say){
  try{
    if(ACC.server&&ACC.rk)await accRpc('fb_equip_frame_v2',{p_frame:id});
    else if(ACC.server)await accRpc('fb_equip_frame',{p_frame:id});
    PROG.frame=id;progSave();try{lbEconRefresh()}catch(_){}say(id?'Moldura equipada.':'Moldura removida.');return true}
  catch(e){const m=String((e&&e.message)||e);say(/frame_not_owned/.test(m)?'Você não tem essa moldura (ou ela expirou).':'Não foi possível equipar agora. Tente de novo.');if(/frame_not_owned/.test(m))await rkMeQuiet();return false}}
// ---- MINHAS MOLDURAS (Configuracoes): so as molduras, sem ranking e sem premios ----
function lbFramesRender(){
  const g=document.getElementById('lbFrGrid');if(!g)return;const list=rkFrameList();
  g.innerHTML='<div class="rhFrames">'+rkFrameCard('',null)+list.map(x=>rkFrameCard(x.id,x)).join('')+'</div>'
    +(list.length?'':'<div class="rhNote">Você ainda não tem molduras. Elas são prêmios das temporadas do Ranqueado.</div>')}
function lbFramesOpen(){const m=document.getElementById('lbFrMsg');if(m)m.textContent='';lbOpen('lbFrames');lbFramesRender();rkMeQuiet().then(()=>{if(document.getElementById('lbFrames').classList.contains('show'))lbFramesRender()})}
async function lbFramesEquip(id){await rkEquipFrame(id,t=>{const m=document.getElementById('lbFrMsg');if(m)m.textContent=t});lbFramesRender()}
// ---- iniciar a busca (1 contra 1) ----
function rkStart(){
  const d=RK.data,warn=t=>rkToast(t);
  if(!(ACC.server&&ACC.p3&&ACC.rk&&d&&d.season&&d.modes)){warn(RK.msg||'Ranqueado indisponível.');return}
  if(!PROG.name||!PROG.pilot){warn('Escolha seu piloto e nome antes de jogar o Ranqueado.');return}
  const m1=d.modes['1v1'],L=lgInfo(m1.pts);
  const hPick=LB.cryon?'Cryon':lbPickMount();LB.play=hPick;RK.from=true;RK.back='sel';rkHide();
  document.getElementById('olTitle').textContent='PARTIDA RANQUEADA 1 CONTRA 1';document.getElementById('olSub').textContent=d.season.name+' · '+L.name+' · '+lbFmt(m1.pts)+' pontos';
  Q.ranked=true;Q.pts=m1.pts|0;
  chooseMode('online')}
// ---- partida ranqueada: registrar no inicio, relatar no fim ----
function rkEloLine(html,cls){const e=document.getElementById('rkEloEnd');if(!e)return;e.innerHTML=(String(html).indexOf('<div')===0)?html:'<div class="r1">'+html+'</div>';e.className='rkEloEnd show '+(cls||'')}
async function rkJoin(){
  NET.rkSeq=(NET.rkSeq|0)+1;
  const c=RK.cur={room:NET.code+'#'+NET.rkSeq,joined:false,fail:false,reported:false,skip:false};
  const e=document.getElementById('rkEloEnd');if(e){e.className='rkEloEnd';e.innerHTML=''}
  if(!(ACC.server&&ACC.p3&&ACC.rk)||!NET.peerUid){c.skip=true;showToast('Partida ranqueada sem validação: você ou o adversário está sem conta no servidor. Não vale pontos.',4600);return}
  for(let i=0;i<4&&RK.cur===c;i++){
    try{await accRpc('fb_ranked_join',{p_room:c.room,p_opp:NET.peerUid});c.joined=true;return}
    catch(er){const m=String((er&&er.message)||er);if(/match_conflict|invalid_|mode_unavailable/.test(m)){c.fail=true;showToast('Não foi possível registrar a partida ranqueada. Não vale pontos.',4600);return}await rkSleep([1200,2500,4000][i]||4000)}}
  c.fail=true;if(RK.cur===c)showToast('Sem conexão para registrar a partida ranqueada. Não vale pontos.',4600)}
function rkOnResult(res){if(!online||!NET.ranked)return;rkReport(res==='win'?'win':(res==='surrender'?'surrender':'loss'))}
function rkShowResult(d,silent){
  if(!d)return false;
  if(d.status==='settled'){
    if(d.rated){
      Q.pts=d.pts|0;if(typeof d.xp==='number')PROG.xp=d.xp|0;if(typeof d.coins==='number')PROG.coins=d.coins|0;progSave();
      const dl=d.delta|0,sign=dl>0?'+':(dl<0?'\u2212':'\u00b1'),cls=dl>0?'up':(dl<0?'down':'flat'),changed=d.league!==d.league_before;
      let ex=[];
      if(changed)ex.push((dl>0?'\u2B06 SUBIU PARA ':'\u2B07 CAIU PARA ')+String(d.league).toUpperCase());
      else if(d.protected)ex.push('PROTEÇÃO DE LIGA: você não foi rebaixado');
      if(d.shield_used){ex.unshift('ESCUDO DE ELO: seus pontos foram protegidos'+(typeof d.shield_left==='number'?' · restam '+(d.shield_left|0)+(d.shield_left===1?' derrota':' derrotas'):''));PROG.sh=Object.assign(PROG.sh||{},{armed:typeof d.shield_left==='number'?d.shield_left|0:Math.max(0,((PROG.sh||{}).armed|0)-1)});progSave()}   // V146
      const bn=[];if((d.bonus_xp|0)>0)bn.push('+'+(d.bonus_xp|0)+' XP');if((d.bonus_gold|0)>0)bn.push('+'+(d.bonus_gold|0)+' ouro');
      if(bn.length)ex.push('BÔNUS RANQUEADO '+bn.join(' · '));
      const html='<div class="r1">'+lgBadge(lgInfo(d.pts),32)+'<small>RANQUEADO</small><b>'+sign+Math.abs(dl)+' PONTOS</b><span>'+rkEsc(String(d.league).toUpperCase())+' · '+lbFmt(d.pts)+' pts</span></div>'+(ex.length?'<div class="r2">'+rkEsc(ex.join('  ·  '))+'</div>':'');
      if(!silent)rkEloLine(html,cls+(changed?(dl>0?' promo':' demo'):''));
      if(!silent&&changed&&dl>0)setTimeout(()=>lvElo(d),700);   // V143: tela de promocao de ELO
      else try{lbToast('Ranqueado: '+sign+Math.abs(dl)+' pts · '+d.league)}catch(_){}
      setTimeout(()=>{rkMeQuiet()},1500);   // sincroniza XP, ouro e posicao com o servidor
    }
    else if(!silent)rkEloLine('<small>RANQUEADO</small><span>Não valeu pontos: limite de partidas contra o mesmo adversário em 24 h.</span>','warn');
    return true}
  if(d.status==='void'){if(!silent)rkEloLine('<small>RANQUEADO</small><span>Partida anulada: os resultados enviados não batem.</span>','warn');return true}
  return false}
async function rkReport(result,silent){
  const c=RK.cur;if(!c||c.reported||c.skip||!NET.ranked)return;c.reported=true;
  if(!silent)rkEloLine('<small>RANQUEADO</small><span>Calculando pontos...</span>','wait');
  for(let i=0;i<22&&!c.joined&&!c.fail;i++)await rkSleep(300);
  if(!c.joined){if(!silent)rkEloLine('<small>RANQUEADO</small><span>Partida sem validação: não valeu pontos.</span>','warn');return}
  let d=null,ok=false;
  for(let i=0;i<4&&!ok;i++){
    try{d=await accRpc('fb_ranked_report',{p_room:c.room,p_result:result});ok=true}
    catch(e){const m=String((e&&e.message)||e);if(/match_not_active|no_match|invalid_/.test(m)){if(!silent)rkEloLine('<small>RANQUEADO</small><span>Partida sem validação: não valeu pontos.</span>','warn');return}await rkSleep(900*(i+1))}}
  if(ok&&rkShowResult(d,silent))return;
  if(!silent)rkEloLine('<small>RANQUEADO</small><span>'+(ok?'Aguardando o adversário confirmar...':'Sem conexão: os pontos serão calculados quando o servidor responder.')+'</span>','wait');
  rkPoll(c,silent)}
async function rkPoll(c,silent){   // espera o servidor fechar (o adversario relata, ou passam 90 s e o servidor fecha sozinho)
  for(let i=0;i<48;i++){await rkSleep(i===0?1200:(i<3?1800:3000));if(RK.cur!==c)return;
    try{const d=await accRpc('fb_ranked_result',{p_room:c.room});if(d&&(d.status==='settled'||d.status==='void')){rkShowResult(d,silent||game.classList.contains('hidden'));return}}catch(_){}}}
const RK_ICONS={a:'icone_ranking_a_trofeu.png',b:'icone_ranking_b_podio.png',c:'icone_ranking_c_brasao.png'};
const RK_ICON='b';   // V142: icone do RANKING no lobby: 'a' troféu | 'b' pódio (padrao) | 'c' brasão (arquivos em imagens/ui)
(function rkInit(){
  const sel=document.getElementById('rankSel'),brd=document.getElementById('rankBoard');if(!sel||!brd)return;
  const bind=(el,fn)=>{el.addEventListener('click',fn);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn()}})};
  // tela RANQUEADO
  document.getElementById('rsBack').addEventListener('click',rkSelClose);
  document.getElementById('rsPrize').addEventListener('click',rkPrizeOpen);
  document.getElementById('rsShield').addEventListener('click',shieldActivate);
  document.getElementById('rsPrizeX').addEventListener('click',rkPrizeClose);
  document.getElementById('rsPrizeOv').addEventListener('click',e=>{if(e.target===e.currentTarget)rkPrizeClose()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')rkPrizeClose()});
  bind(document.getElementById('rsC1'),rkStart);
  bind(document.getElementById('rsC2'),()=>rkToast('Ranqueado 2 contra 2 chega em breve. Os pontos já estão definidos: vitória +14 e derrota −10.'));
  // tela RANKING (icone do lobby)
  const ico=document.getElementById('lbRankIco');if(ico)ico.src='imagens/ui/'+(RK_ICONS[RK_ICON]||RK_ICONS.b);
  const rb=document.getElementById('lbRankBtn');if(rb)rb.addEventListener('click',rkBoardOpen);
  document.getElementById('rhBack').addEventListener('click',rkBoardClose);
  document.getElementById('rhSub').addEventListener('click',e=>{const b=e.target.closest('button[data-view]');if(b&&b.dataset.view!==RK.view){RK.view=b.dataset.view;RK.top=null;rkLoadTop(false)}});
  // MINHAS MOLDURAS (Configuracoes)
  const fo=document.getElementById('lbFrames');
  if(fo){fo.addEventListener('click',e=>{if(e.target===fo)lbClose('lbFrames')});
    document.getElementById('lbFrGrid').addEventListener('click',e=>{const b=e.target.closest('button[data-eq]');if(b)lbFramesEquip(b.dataset.eq)})}
  window.addEventListener('resize',rkFit);window.addEventListener('orientationchange',()=>setTimeout(rkFit,200));rkFit();
})();


// ===================================================================================================================
// V143: SUPORTE (Configuracoes > SUPORTE). Servidor: sql/08_suporte.sql (tabela fb_support + funcao fb_support_send). Limite: 200 caracteres.
// ===================================================================================================================
const SUP={kind:'ajuda',busy:false,max:200};
function supOpen(){lbOpen('lbSup');const m=$lb('lbSupMsg');m.textContent='';m.classList.remove('okk');supCount()}
function supCount(){const t=$lb('lbSupTx'),n=t.value.length,c=$lb('lbSupCnt');c.textContent=n+' / '+SUP.max;c.classList.toggle('warn',n>=SUP.max-20&&n<SUP.max);c.classList.toggle('max',n>=SUP.max)}
function supErr(e){const m=String((e&&e.message)||e||'');
  if(/rate_limited/.test(m))return 'Você já enviou várias mensagens. Tente de novo mais tarde.';
  if(/msg_too_short/.test(m))return 'Escreva pelo menos 5 caracteres.';
  if(/not_authenticated/.test(m))return 'Entre na conta (CONTA E LOGIN) e tente de novo.';
  if(/function|PGRST202|schema cache|does not exist/i.test(m))return 'Suporte ainda não ativado no servidor (rode o 08_suporte.sql).';
  return 'Não foi possível enviar agora. Tente de novo em instantes.'}
async function supSend(){
  if(SUP.busy)return;const msg=$lb('lbSupMsg'),tx=$lb('lbSupTx'),btn=$lb('lbSupSend');
  const bad=t=>{msg.classList.remove('okk');msg.textContent=t};
  const text=tx.value.replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,SUP.max);
  if(text.length<5)return bad('Escreva pelo menos 5 caracteres.');
  if(!(ACC.server&&ACC.sb))return bad('Sem conexão com o servidor. Tente de novo em instantes.');
  SUP.busy=true;btn.disabled=true;msg.classList.remove('okk');msg.textContent='Enviando...';
  try{await accRpc('fb_support_send',{p_kind:SUP.kind,p_msg:text,p_ver:String(NET_CFG.ver||''),p_name:String(PROG.name||'').slice(0,16)});
    tx.value='';supCount();msg.classList.add('okk');msg.textContent='Mensagem enviada! Obrigado.';try{lbToast('Mensagem enviada ao suporte')}catch(_){}setTimeout(()=>lbClose('lbSup'),1400)}
  catch(e){logErr('suporte',e);bad(supErr(e))}
  SUP.busy=false;btn.disabled=false}
(function supInit(){
  const k=document.getElementById('lbSupKinds'),t=document.getElementById('lbSupTx'),b=document.getElementById('lbSupSend');if(!k||!t||!b)return;
  k.addEventListener('click',e=>{const x=e.target.closest('button[data-k]');if(!x)return;SUP.kind=x.dataset.k;k.querySelectorAll('button').forEach(y=>{const on=y===x;y.classList.toggle('on',on);y.setAttribute('aria-checked',on?'true':'false')})});
  t.addEventListener('input',()=>{if(t.value.length>SUP.max)t.value=t.value.slice(0,SUP.max);supCount()});
  for(const ev of ['keydown','keyup','keypress'])t.addEventListener(ev,e=>e.stopPropagation());
  b.addEventListener('click',supSend);
})();

// ===================================================================================================================
// V143: TELA DE PROMOCAO (patente e ELO). Aparece sobre tudo quando o jogador sobe de patente (XP) ou de divisao/liga (ranqueado).
// Sequencia: entra com a insignia ANTERIOR > carrega (treme e brilha) > flash + ondas + faiscas > nova insignia, nome, barra e CONTINUAR.
// Sem premio inventado: mostra so o que o jogo ja calcula (nome novo, XP/pontos e o que falta para o proximo nivel). Toque pula a animacao.
// ===================================================================================================================
const LV={q:[],on:false,el:null,cv:null,ctx:null,raf:0,parts:[],ready:false,timers:[],cur:null,major:false,burstAt:0};
function lvRgb(h){h=String(h||'#ffd84a').replace('#','');if(h.length===3)h=h.replace(/./g,'$&$&');const n=parseInt(h,16);return isNaN(n)?[255,216,74]:[(n>>16)&255,(n>>8)&255,n&255]}
function lvT(fn,ms){const id=setTimeout(fn,ms);LV.timers.push(id);return id}
function lvBuild(){
  if(LV.el)return LV.el;const d=document.createElement('div');d.id='lvUp';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label','Promoção');
  d.innerHTML='<div class="lvBg"></div><div class="lvRays"></div><canvas class="lvFx"></canvas><div class="lvFlash"></div>'
   +'<div class="lvWrap"><div class="lvKick"><i></i><span id="lvKick"></span><i></i></div>'
   +'<div class="lvStage"><div class="lvHalo"></div><div class="lvRing"></div><div class="lvRing r2"></div><div class="lvBadge old" id="lvOld"></div><div class="lvBadge new" id="lvNew"></div></div>'
   +'<div class="lvPips" id="lvPips"></div><div class="lvName" id="lvName"></div>'
   +'<div class="lvFromTo"><span id="lvFrom"></span><b>\u279C</b><span id="lvTo"></span></div>'
   +'<div class="lvProg"><div class="lvBar"><i id="lvBar"></i></div><small id="lvProgTx"></small></div>'
   +'<button type="button" class="lvBtn" id="lvBtn">CONTINUAR</button></div>';
  document.body.appendChild(d);LV.el=d;LV.cv=d.querySelector('.lvFx');LV.ctx=LV.cv.getContext('2d');
  d.addEventListener('click',e=>{e.stopPropagation();lvTap()});
  document.addEventListener('keydown',e=>{if(LV.on&&(e.key==='Enter'||e.key===' '||e.key==='Escape')){e.preventDefault();lvTap()}});
  window.addEventListener('resize',lvSize);return d;
}
function lvSize(){const cv=LV.cv;if(!cv)return;const dpr=Math.min(2,window.devicePixelRatio||1);cv.width=Math.round(window.innerWidth*dpr);cv.height=Math.round(window.innerHeight*dpr);cv.dataset.dpr=dpr}
function lvArt(slot,art,c,d){   // imagem da insignia (imagens/classificacoes/...); se faltar o arquivo, desenha um escudo colorido
  slot.className='lvBadge '+(slot.id==='lvOld'?'old':'new');slot.style.setProperty('--b1',c);slot.style.setProperty('--b2',d);slot.innerHTML='';
  const im=new Image();im.alt='';im.draggable=false;im.onerror=()=>{im.remove();slot.classList.add('noimg')};im.src='imagens/classificacoes/'+art+'.png';slot.appendChild(im)}
function lvPipsSet(n,total){const box=document.getElementById('lvPips');box.innerHTML='';for(let i=0;i<total;i++){const p=document.createElement('i');if(i<n)p.className='on'+(i===n-1?' new':'');box.appendChild(p)}}
function lvUpShow(o){LV.q.push(o);if(!LV.on)lvNext()}
function lvNext(){
  const o=LV.q.shift();if(!o){LV.on=false;return}
  LV.on=true;LV.cur=o;LV.ready=false;LV.major=!!o.major;
  const el=lvBuild();el.className='';el.classList.toggle('major',LV.major);
  const rgb=lvRgb(o.to.c);el.style.setProperty('--cr',rgb.join(','));el.style.setProperty('--c1',o.to.c);el.style.setProperty('--c2',o.to.d);
  document.getElementById('lvKick').textContent=o.kick;
  lvArt(document.getElementById('lvOld'),o.from.art,o.from.c,o.from.d);lvArt(document.getElementById('lvNew'),o.to.art,o.to.c,o.to.d);
  const nw=document.getElementById('lvNew');const sh=document.createElement('i');sh.className='lvShine';nw.appendChild(sh);
  lvPipsSet(o.to.pips|0,o.to.pipsTotal|0);
  document.getElementById('lvName').textContent=o.to.name;document.getElementById('lvFrom').textContent=o.from.name;document.getElementById('lvTo').textContent=o.to.name;
  document.getElementById('lvProgTx').textContent=o.bar.tx;const bar=document.getElementById('lvBar');bar.style.transition='none';bar.style.width='0%';
  const btn=document.getElementById('lvBtn');btn.textContent=LV.q.length?'PRÓXIMA':'CONTINUAR';
  lvSize();LV.parts=[];el.classList.add('show');void el.offsetWidth;
  const rm=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  try{if(document.activeElement&&document.activeElement.blur)document.activeElement.blur()}catch(_){}
  lvLoop();
  if(rm){lvT(()=>{el.classList.add('s2');lvT(lvReady,200)},200);return}
  lvT(()=>{el.classList.add('s1');lvSnd('charge')},700);
  lvT(lvReveal,1850);
  lvT(lvReady,3000);
}
function lvReveal(){const el=LV.el;if(!el||!LV.on||el.classList.contains('s2'))return;el.classList.remove('s1');el.classList.add('s2');lvSnd('reveal');try{if(navigator.vibrate)navigator.vibrate([40,50,90])}catch(_){}lvBurst(LV.major?190:110)}
function lvReady(){const el=LV.el;if(!el||!LV.on||LV.ready)return;if(!el.classList.contains('s2'))lvReveal();LV.ready=true;el.classList.add('s3');
  const bar=document.getElementById('lvBar');bar.style.transition='';void bar.offsetWidth;bar.style.width=Math.max(2,Math.min(100,LV.cur.bar.pct))+'%'}
function lvTap(){if(!LV.on)return;if(!LV.ready){if(LV.el.classList.contains('s2')&&performance.now()-LV.burstAt<500)return;lvReveal();lvT(lvReady,350);return}lvClose()}
function lvClose(){
  LV.timers.forEach(clearTimeout);LV.timers=[];const el=LV.el;if(el)el.classList.remove('show','s1','s2','s3');
  LV.ready=false;LV.on=false;if(LV.q.length)lvT(lvNext,250);else{cancelAnimationFrame(LV.raf);LV.raf=0;LV.parts=[]}}
function lvBurst(n){
  const cv=LV.cv;if(!cv)return;const dpr=+cv.dataset.dpr||1,cx=cv.width/2,cy=cv.height*.44,rgb=lvRgb(LV.cur&&LV.cur.to.c),pal=['#ffffff','#fff0b0','#ffd860','rgb('+rgb.join(',')+')'];LV.burstAt=performance.now();
  for(let i=0;i<n&&LV.parts.length<420;i++){const a=Math.random()*Math.PI*2,sp=(2+Math.random()*(LV.major?13:9))*dpr,conf=LV.major&&Math.random()<.3;
    LV.parts.push({x:cx,y:cy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-2.5*dpr,g:(conf?.1:.07)*dpr,life:1,dec:.006+Math.random()*.011,r:(conf?3+Math.random()*3:1+Math.random()*2.6)*dpr,c:pal[(Math.random()*pal.length)|0],conf,rot:Math.random()*6.28,vr:(Math.random()-.5)*.4})}}
function lvLoop(){
  cancelAnimationFrame(LV.raf);const cv=LV.cv,cx=LV.ctx;if(!cv||!cx)return;
  const rm=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const step=()=>{
    if(!LV.on&&!LV.parts.length){cx.clearRect(0,0,cv.width,cv.height);LV.raf=0;return}
    const dpr=+cv.dataset.dpr||1;cx.clearRect(0,0,cv.width,cv.height);cx.globalCompositeOperation='lighter';
    if(LV.on&&!rm&&LV.parts.length<260&&Math.random()<.5){const rgb=lvRgb(LV.cur&&LV.cur.to.c);LV.parts.push({x:Math.random()*cv.width,y:cv.height+6*dpr,vx:(Math.random()-.5)*.6*dpr,vy:-(1+Math.random()*2.2)*dpr,g:0,life:1,dec:.004+Math.random()*.006,r:(.8+Math.random()*1.8)*dpr,c:Math.random()<.5?'#ffd860':'rgb('+rgb.join(',')+')',conf:false,rot:0,vr:0})}
    for(const p of LV.parts){p.x+=p.vx;p.y+=p.vy;p.vy+=p.g;p.vx*=.992;p.life-=p.dec;p.rot+=p.vr;if(p.life<=0)continue;
      cx.globalAlpha=Math.max(0,Math.min(1,p.life*1.4));cx.fillStyle=p.c;
      if(p.conf){cx.save();cx.translate(p.x,p.y);cx.rotate(p.rot);cx.fillRect(-p.r,-p.r*.5,p.r*2,p.r);cx.restore()}else{cx.beginPath();cx.arc(p.x,p.y,p.r,0,6.283);cx.fill()}}
    cx.globalAlpha=1;LV.parts=LV.parts.filter(p=>p.life>0&&p.y<cv.height+40&&p.y>-60);
    LV.raf=requestAnimationFrame(step)};
  LV.raf=requestAnimationFrame(step)}
function lvSnd(kind){try{
  const c=SND.ctx;if(!c||!SND.on||c.state!=='running')return;const m=SND.master||c.destination,t=c.currentTime;
  const tone=(f,t0,d,type,v)=>{const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.0001,t+t0);g.gain.exponentialRampToValueAtTime(v,t+t0+.02);g.gain.exponentialRampToValueAtTime(.0001,t+t0+d);o.connect(g);g.connect(m);o.start(t+t0);o.stop(t+t0+d+.05)};
  if(kind==='charge'){const o=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter();o.type='sawtooth';o.frequency.setValueAtTime(160,t);o.frequency.exponentialRampToValueAtTime(1000,t+1.1);f.type='lowpass';f.frequency.setValueAtTime(350,t);f.frequency.exponentialRampToValueAtTime(5200,t+1.1);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.13,t+1);g.gain.exponentialRampToValueAtTime(.0001,t+1.15);o.connect(f);f.connect(g);g.connect(m);o.start(t);o.stop(t+1.2)}
  else{[[523.25,0],[659.25,.09],[783.99,.18],[1046.5,.27],[1318.5,.42]].forEach(a=>tone(a[0],a[1],.95,'triangle',.2));tone(130.8,0,1,'sine',.3);tone(261.6,0,.9,'square',.05);tone(2093,.5,.7,'sine',.08);tone(2637,.58,.8,'sine',.06);tone(3136,.68,.7,'sine',.04)}
}catch(_){}}
function lvPatente(b,a){try{
  const major=a.tier>b.tier,xpLeft=a.max?0:Math.max(0,a.need-a.into),nx=a.max?'':PROG_TIERS[Math.floor((a.i+1)/3)][0]+' '+PROG_ROM[(a.i+1)%3],T=PROG_TIERS;
  lvUpShow({kind:'patente',major,kick:major?'NOVA PATENTE':'SUBIU DE NÍVEL',
    from:{name:b.name,art:'patente_'+CLASS_PAT[b.tier],c:T[b.tier][1],d:T[b.tier][2]},
    to:{name:a.name,art:'patente_'+CLASS_PAT[a.tier],c:T[a.tier][1],d:T[a.tier][2],pips:a.i%3+1,pipsTotal:3},
    bar:{pct:a.max?100:a.into/a.need*100,tx:a.max?'Patente máxima · '+lbFmt(PROG.xp)+' XP':'Próximo: '+nx+' · faltam '+lbFmt(xpLeft)+' XP'}})
}catch(e){logErr('promocao-patente',e)}}
function lvElo(d){try{
  const dl=d.delta|0,to=lgInfo(d.pts|0),fr=lgInfo(Math.max(0,(d.pts|0)-dl)),lv=x=>x.idx*3+(x.max?3:3-x.div);if(lv(to)<=lv(fr))return;
  const major=to.idx>fr.idx,left=to.max?0:Math.max(0,to.need-to.into);
  lvUpShow({kind:'elo',major,kick:major?'NOVA LIGA':'SUBIU DE DIVISÃO',
    from:{name:fr.name,art:'elo_'+CLASS_ELO[fr.idx],c:fr.c,d:fr.d},
    to:{name:to.name,art:'elo_'+CLASS_ELO[to.idx],c:to.c,d:to.d,pips:to.max?0:4-to.div,pipsTotal:to.max?0:3},
    bar:{pct:to.max?100:to.into/to.need*100,tx:to.max?'Liga máxima · '+lbFmt(d.pts)+' pontos':'Próxima: '+to.next+' · faltam '+lbFmt(left)+' pontos'}})
}catch(e){logErr('promocao-elo',e)}}


// ===================================================================================================================
// V149: CHAT DO LOBBY. Global, so contas com e-mail confirmado, mensagens de ate 100 caracteres.
// Servidor: sql/10_chat_lobby.sql (fb_chat_list / fb_chat_send / fb_chat_report). Filtro de palavroes, links e telefones e feito no SERVIDOR.
// Mensagens novas chegam pelo tempo real (postgres_changes) e, por seguranca, por uma consulta periodica (10 s com a janela aberta, 60 s fechada).
// Silenciar jogador = lista guardada neste aparelho. Denunciar = grava no servidor; 3 pessoas diferentes escondem a mensagem.
// ===================================================================================================================
const CHT={max:100,open:false,msgs:[],last:0,unread:0,mute:new Set(),sendAt:0,busy:false,rt:null,rtOk:false,poll:0,loading:false,sig:''};
try{JSON.parse(localStorage.getItem('fb_chat_mute')||'[]').forEach(u=>CHT.mute.add(String(u)))}catch(_){}
function chatCan(){const u=ACC&&ACC.user;return !!(ACC&&ACC.server&&ACC.sb&&u&&u.email&&u.email_confirmed_at)}
function chatMe(){return ACC&&ACC.user?String(ACC.user.id):''}
function chatNorm(r){return{id:+r.id,u:String(r.user_id||r.u||''),n:String(r.name||r.n||'Jogador'),x:Math.max(0,r.xp|0),m:String(r.msg||r.m||''),t:r.created_at?Date.parse(r.created_at):Date.now()}}
function chatErr(e){const m=String((e&&e.message)||e||'');
  if(/email_required/.test(m))return 'Confirme seu e-mail para usar o chat.';
  if(/msg_blocked/.test(m))return 'Mensagem não permitida (palavrões, links e contatos são bloqueados).';
  if(/too_fast/.test(m))return 'Calma! Espere 3 segundos entre mensagens.';
  if(/rate_limited/.test(m))return 'Muitas mensagens em pouco tempo. Aguarde um instante.';
  if(/duplicate/.test(m))return 'Você já enviou essa mensagem.';
  if(/chat_banned/.test(m))return 'Seu chat está suspenso.';
  if(/msg_too_short/.test(m))return 'Escreva alguma coisa.';
  if(/msg_too_long/.test(m))return 'Máximo de 100 caracteres.';
  if(/no_identity/.test(m))return 'Escolha seu piloto e nome antes de usar o chat.';
  if(/function|PGRST202|schema cache|does not exist/i.test(m))return 'Chat ainda não ativado no servidor (rode o 10_chat_lobby.sql).';
  return 'Não foi possível agora. Tente de novo.'}
function chatMsg(t,ok){const e=$lb('chMsg');if(!e)return;e.textContent=t||'';e.classList.toggle('okk',!!ok)}
function chatTime(t){const d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
function chatAdd(rows){
  let n=0;const me=chatMe(),have=new Set(CHT.msgs.map(m=>m.id));
  for(const r of rows){const m=chatNorm(r);if(!m.id||have.has(m.id)||!m.m)continue;have.add(m.id);CHT.msgs.push(m);if(m.id>CHT.last)CHT.last=m.id;if(m.u!==me&&!CHT.mute.has(m.u))n++}
  CHT.msgs.sort((a,b)=>a.id-b.id);if(CHT.msgs.length>100)CHT.msgs=CHT.msgs.slice(-100);
  return n}
function chatDot(){const d=$lb('lbChatDot');if(d)d.classList.toggle('on',CHT.unread>0&&!CHT.open)}
function chatRender(stick){
  const box=$lb('chList');if(!box)return;
  const can=chatCan();$lb('chLock').classList.toggle('hidden',can);$lb('chForm').classList.toggle('hidden',!can);
  if(!can){box.innerHTML='';return}
  const near=box.scrollHeight-box.scrollTop-box.clientHeight<60,me=chatMe(),opened=box.querySelector('.chM.open'),openId=opened?opened.dataset.id:'';
  const rows=CHT.msgs.filter(m=>m.u===me||!CHT.mute.has(m.u));
  box.innerHTML=rows.length?rows.map(m=>{const r=progRank(m.x),own=m.u===me;
    return '<div class="chM'+(own?' me':'')+(String(m.id)===openId?' open':'')+'" data-id="'+m.id+'" data-u="'+lbEsc(m.u)+'"><div class="chHd"><img class="chRk" src="imagens/classificacoes/patente_'+CLASS_PAT[r.tier]+'.png" alt="" title="'+lbEsc(r.name)+'" draggable="false"><button type="button" class="chN"'+(own?' tabindex="-1"':'')+'>'+lbEsc(m.n)+'</button><span class="chT">'+chatTime(m.t)+'</span></div><div class="chX">'+lbEsc(m.m)+'</div>'
      +(own?'':'<div class="chAct"><button type="button" data-a="mute">SILENCIAR</button><button type="button" class="dg" data-a="rep">DENUNCIAR</button></div>')+'</div>'}).join(''):'<div class="chEmpty">Nenhuma mensagem nas últimas 24 horas.<br>Diga olá!</div>';
  if(stick||near)box.scrollTop=box.scrollHeight}
async function chatLoad(full){
  if(!chatCan()||CHT.loading)return;CHT.loading=true;
  try{const rows=await accRpc('fb_chat_list',{p_after:full?0:CHT.last,p_limit:50});
    if(!Array.isArray(rows))return;
    if(full){const keep=new Set(rows.map(r=>+r.id));CHT.msgs=CHT.msgs.filter(m=>keep.has(m.id)||m.id>(rows.length?+rows[rows.length-1].id:0))}   // some quem foi escondido
    const n=chatAdd(rows);
    if(!CHT.open){CHT.unread+=n;chatDot()}else{CHT.unread=0;chatRender(false)}
  }catch(e){if(CHT.open)chatMsg(chatErr(e))}
  finally{CHT.loading=false}}
function chatRtStart(){
  if(CHT.rt||!ACC.sb||!chatCan())return;
  try{CHT.rt=ACC.sb.channel('fb-chat').on('postgres_changes',{event:'INSERT',schema:'public',table:'fb_chat'},p=>{
      const n=chatAdd([p.new]);if(CHT.open){CHT.unread=0;chatRender(false)}else{CHT.unread+=n;chatDot()}})
    .subscribe(st=>{CHT.rtOk=st==='SUBSCRIBED'})}catch(_){CHT.rt=null}}
function chatRtStop(){try{if(CHT.rt&&ACC.sb)ACC.sb.removeChannel(CHT.rt)}catch(_){}CHT.rt=null;CHT.rtOk=false}
function chatTick(){
  clearTimeout(CHT.poll);
  const lobbyOn=document.body.classList.contains('lbOn')&&!document.hidden;
  if(lobbyOn&&chatCan())chatLoad(CHT.open);
  CHT.poll=setTimeout(chatTick,CHT.open?10000:60000)}
function chatShown(on){
  CHT.open=!!on;
  if(on){CHT.unread=0;chatDot();chatMsg('');chatCount();chatRender(true);
    if(chatCan()){chatLoad(true).then(()=>chatRender(true));chatRtStart()}
    clearTimeout(CHT.poll);CHT.poll=setTimeout(chatTick,10000);
    setTimeout(()=>{try{if(chatCan()&&!/Android|iPhone|iPad/i.test(navigator.userAgent))$lb('chIn').focus()}catch(_){}},150)}
  else{chatRtStop();clearTimeout(CHT.poll);CHT.poll=setTimeout(chatTick,60000)}}
function chatCount(){const t=$lb('chIn'),n=t.value.length,c=$lb('chCnt');c.textContent=n+' / '+CHT.max;c.classList.toggle('warn',n>=CHT.max-15&&n<CHT.max);c.classList.toggle('max',n>=CHT.max)}
async function chatSend(){
  if(CHT.busy||!chatCan())return;
  const t=$lb('chIn'),btn=$lb('chSend'),text=t.value.replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,CHT.max);
  if(!text)return chatMsg('Escreva alguma coisa.');
  const wait=3000-(Date.now()-CHT.sendAt);if(wait>0)return chatMsg('Calma! Espere '+Math.ceil(wait/1000)+' s para enviar outra.');
  CHT.busy=true;btn.disabled=true;chatMsg('');
  try{const r=await accRpc('fb_chat_send',{p_msg:text});CHT.sendAt=Date.now();t.value='';chatCount();if(r&&r.id){chatAdd([r]);chatRender(true)}}
  catch(e){logErr('chat',e);chatMsg(chatErr(e))}
  CHT.busy=false;btn.disabled=false;try{t.focus()}catch(_){}}
function chatAction(row,a){
  const id=+row.dataset.id,u=row.dataset.u;
  if(a==='mute'){if(!confirm('Silenciar este jogador? Você não verá mais as mensagens dele neste aparelho.'))return;CHT.mute.add(u);try{localStorage.setItem('fb_chat_mute',JSON.stringify([...CHT.mute]))}catch(_){}chatRender(false);chatMsg('Jogador silenciado.',true);return}
  if(a==='rep'){if(!confirm('Denunciar esta mensagem? Três denúncias de pessoas diferentes a escondem do chat.'))return;
    accRpc('fb_chat_report',{p_chat_id:id,p_reason:'ofensa'}).then(r=>{chatMsg('Denúncia enviada. Obrigado!',true);if(r&&r.hidden){CHT.msgs=CHT.msgs.filter(m=>m.id!==id);chatRender(false)}}).catch(e=>chatMsg(chatErr(e)))}}
(function chatInit(){
  const btn=$lb('lbChatBtn'),inp=$lb('chIn'),list=$lb('chList');if(!btn||!inp||!list)return;
  btn.addEventListener('click',()=>lbOpen('lbChat'));
  $lb('chSend').addEventListener('click',chatSend);
  inp.addEventListener('input',()=>{if(inp.value.length>CHT.max)inp.value=inp.value.slice(0,CHT.max);chatCount()});
  inp.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();chatSend()}});
  for(const ev of ['keyup','keypress'])inp.addEventListener(ev,e=>e.stopPropagation());
  $lb('chLockBtn').addEventListener('click',()=>{lbClose('lbChat');accOpen()});
  list.addEventListener('click',e=>{
    const a=e.target.closest('button[data-a]');if(a){chatAction(a.closest('.chM'),a.dataset.a);return}
    const n=e.target.closest('.chN');if(n){const row=n.closest('.chM');if(row.classList.contains('me'))return;const was=row.classList.contains('open');list.querySelectorAll('.chM.open').forEach(x=>x.classList.remove('open'));if(!was)row.classList.add('open')}});
  CHT.poll=setTimeout(chatTick,8000);   // primeira checagem de mensagens novas (bolinha vermelha) logo depois de abrir o jogo
})();


/* V150 MP07C — V2 integrada ao fluxo casual normal; autorização do servidor preservada. */
(() => {
'use strict';
const W=1170,H=470,N=W*H, HEROES=['Ignarok','Lithorn','Venex','Zephy','Cryon'];
const $=id=>document.getElementById(id), side=n=>n===1?'player':'enemy', clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const L={active:false,cancelRequested:false,readyAt:0,preparing:false,session:null,slot:null,phase:'idle',state:null,ready:false,searching:false,searchAt:0,pollAt:0,polling:false,pollTask:null,busy:false,pending:null,user:null,cursor:0,floor:null,obstacles:null,fHash:null,oHash:null,started:false,pre:false,offset:0,fx:[],initialItems:{},error:'',lastOK:0,timeoutRev:null,selection:null,mode:'casual',room:'',waiting:false,visualState:null,renderFloor:null,presenting:false,ingestChain:Promise.resolve(),endScheduled:false,terminalKind:null,terminalFall:null,reward:null,fatalCarrier:null,introTimer:0,moveRtt:100,clockPendingShown:false,opponentSeenAt:null};
const original={move:window.authMove,face:window.authFace,fire:window.authFire,surrender:window.authSurrender,leave:window.authLeave,hold:window.authHoldTick,end:window.authEndScreen,can:canAct,drawNfx,drawPlatforms,clock:AUTH.clockStart,qStart,accRenderWin,killCarrier};
const bar=document.createElement('div');bar.id='fbV2StatusBar';bar.style.cssText='position:fixed;z-index:2147482001;left:8px;bottom:5px;max-width:calc(100vw - 16px);background:#132337ef;color:#ffedc0;border:1px solid #a9894d;border-radius:8px;padding:5px;font:11px Arial;display:none;gap:6px;align-items:center;flex-wrap:wrap';
bar.innerHTML='<span id="v2Live"></span><button id="v2Leave">Sair</button><button id="v2Retry2">Reenviar</button><button id="v2Sync">Reconectar</button>';
document.body.appendChild(bar);
for(const e of bar.querySelectorAll('button'))e.style.cssText='padding:6px 9px;cursor:pointer;border:1px solid #a8894d;border-radius:6px;background:#243d55;color:#fff2cc;font:inherit';
function notice(m){L.error=m||'';paint()}
function me(){return L.state?.players.find(p=>p.slot===L.slot)}
function expired(){return L.phase==='battle'&&!!L.state?.deadline&&Date.now()+L.offset>=Date.parse(L.state.deadline)}
function turnPending(s=L.state){return !!(s?.clock_v2&&s.turn_open_at&&Date.now()+L.offset<Date.parse(s.turn_open_at))}
function turnCanRelease(){return turnPending()&&Date.now()+L.offset>=Date.parse(L.state.turn_open_at)-2400}
function moveLead(){return Math.max(0,Math.min(180,Math.round(L.moveRtt+15)))}
function maybeTurnReady(){
  if(!AUTH.v2||!L.started||L.phase!=='battle'||L.busy||L.pending||L.presenting||turnIntro||document.hidden||L.state?.turn_slot!==L.slot||!turnCanRelease())return false;
  const sid=L.session,tn=L.state.turn_no;
  run(async()=>{if(L.session!==sid||L.state?.turn_no!==tn||!turnCanRelease()||L.state.turn_slot!==L.slot||L.phase!=='battle')return;
    await ingest(await rpc('turn_ready',{session_id:sid,turn_no:tn,...syncPayload()}));
  });return true;
}
function opponentSilent(){return L.phase==='battle'&&Number.isFinite(L.opponentSeenAt)&&Date.now()+L.offset-L.opponentSeenAt>=15000}
function paint(){
  if(!L.active){bar.style.display='none';return}
  const inGame=L.started||L.pre,needsHelp=!!L.pending||!!L.error||L.pre&&!L.preparing&&L.readyAt===Infinity;
  const opponentAway=opponentSilent();
  bar.style.display=inGame&&(needsHelp||opponentAway||L.phase==='prebattle'||L.phase==='finished'&&!L.started)?'flex':'none';
  $('v2Leave').style.display=L.phase==='prebattle'||L.phase==='finished'&&!L.presenting?'':'none';$('v2Leave').disabled=L.busy;
  $('v2Retry2').style.display=L.pending?'':'none';$('v2Retry2').disabled=L.busy;
  $('v2Sync').style.display=needsHelp&&!L.pending?'':'none';$('v2Sync').disabled=L.busy;
  const label=L.error||(L.pre&&!L.preparing&&L.readyAt===Infinity?'Cenário indisponível · reconectar':null)||(L.pending?'Comando pendente · reenviar':null)||(opponentAway?'Oponente sem resposta · aguardando reconexão':null)||(L.phase==='prebattle'?(L.preparing?'Carregando cenário…':L.ready?'Aguardando adversário…':'Preparando batalha…'):L.phase==='finished'?'Partida encerrada':'Reconectando…');
  $('v2Live').textContent=label;
  if(!inGame){
    if(L.waiting&&!L.error){NET.code=L.room;olShowRoom('Aguardando seu amigo');return}
    const e=$('olCD'),qn=$('olQN');if(qn)qn.textContent=(L.mode==='ranked'?'Ranqueado 1 contra 1':'Casual 1 contra 1');
    if(e)e.textContent=L.searching?Math.max(0,Math.ceil((L.searchAt+60000-Date.now())/1000))+' s restantes':'';
    if(L.error){if(L.mode==='friend'&&!L.waiting){olShowMenu(L.error,true)}else olShowAuto(L.error,true)}else if(L.searching)olStatus('Procurando oponente…');
  }
}
function persist(){try{const k='fb-mp07b-pending';if(L.pending)sessionStorage.setItem(k,JSON.stringify({user:L.user,payload:L.pending}));else sessionStorage.removeItem(k)}catch(_){}}
function restore(){try{const x=JSON.parse(sessionStorage.getItem('fb-mp07b-pending')||'null');if(x?.user===L.user)L.pending=x.payload}catch(_){}}
function saveSession(id){try{if(id)sessionStorage.setItem('fb-mp13-session',JSON.stringify({user:L.user,id}));else sessionStorage.removeItem('fb-mp13-session')}catch(_){}}
function restoreSession(){try{const x=JSON.parse(sessionStorage.getItem('fb-mp13-session')||'null');return x?.user===L.user&&typeof x.id==='string'?x.id:null}catch(_){return null}}
async function rpc(action,payload={}){
  if(!ACC.sb||!ACC.user||ACC.user.id!==L.user)throw Error('Sessão indisponível ou conta alterada. Recarregue.');
  const r=await ACC.sb.rpc('fb_v2_mp09',{p_action:action,p_payload:payload});
  if(r.error){const e=Error(/Conta nao autorizada|Sessao nao autorizada/.test(r.error.message)?'Servidor de combate indisponível ou conta não autorizada. Nenhum motor legado foi iniciado.':r.error.message);e.code=r.error.code;throw e}L.lastOK=Date.now();if(r.data&&typeof r.data==='object')r.data._receivedAt=L.lastOK;return r.data;
}
async function run(fn){
  if(L.busy)return;L.busy=true;AUTH.sending=!!AUTH.v2;paint();
  try{if(L.pollTask)await L.pollTask;await fn();notice('')}catch(e){notice(e.message||String(e))}finally{L.busy=false;AUTH.sending=false;L.pollAt=Date.now();paint();if(L.started&&!L.presenting)try{update()}catch(e){logErr('mp13-hud',e)}}
}
function bytes(s){const b=atob(s);if(b.length!==N)throw Error('Máscara V2 incompleta');const a=new Uint8Array(N);for(let i=0;i<N;i++)a[i]=b.charCodeAt(i);return a}
function validate(r){
  const s=r.state;
  if(!s||typeof s.is_test!=='boolean'||s.id!==r.session_id||s.world_width!==W||s.world_height!==H||!Number.isSafeInteger(s.revision)||![1,2].includes(r.slot)||!Array.isArray(s.players)||s.players.length!==2||!['prebattle','battle','finished'].includes(r.phase))throw Error('Estado V2 inválido');
  if(!Object.hasOwn(MAPS,s.map_id)&&!fbCen05Map(s.map_id))throw Error('Mapa V2 não instalado: '+s.map_id);
  if(new Set(s.players.map(p=>p.slot)).size!==2||!s.players.every(p=>[1,2].includes(p.slot)&&HEROES.includes(p.hero)&&['m','f'].includes(p.pilot)&&[p.x,p.y,p.hp,p.max_hp,p.energy].every(Number.isFinite)&&p.max_hp>0&&p.x>=0&&p.x<=W&&p.hp>=0&&p.hp<=p.max_hp&&Array.isArray(p.items)&&p.items.length===2))throw Error('Jogadores V2 inválidos');
}
function readTerrain(r){
  const t=r.terrain,s=r.state;
  if(t){if(t.width!==W||t.height!==H||t.format!=='byte-mask-base64-v1'||t.floor_md5!==s.terrain_md5||t.obstacle_md5!==s.obstacle_md5)throw Error('Dimensões ou revisão do terreno inválidas');
    const f=bytes(t.floor),o=bytes(t.obstacles);
    const m=fbCen05Map(s.map_id);
    if(m){const initial=FrontlineCenarios.decode(m);
      for(let i=0;i<N;i++)if(o[i]!==0||f[i]>1||f[i]>initial[i]||(r.phase==='prebattle'&&f[i]!==initial[i]))throw Error('Máscara oficial CEN05 incompatível com a arte instalada');
    }
    L.floor=f;L.obstacles=o;L.fHash=t.floor_md5;L.oHash=t.obstacle_md5;return true}
  if(!L.floor||!L.obstacles||L.fHash!==s.terrain_md5||L.oHash!==s.obstacle_md5)throw Error('Servidor não enviou a máscara atual; sincronize novamente');
  return false;
}
function maskCanvas(mask,w,h,color=[87,115,68]){
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),im=g.createImageData(w,h);
  for(let i=0;i<mask.length;i++)if(mask[i]){const p=i*4;im.data[p]=color[0];im.data[p+1]=color[1];im.data[p+2]=color[2];im.data[p+3]=255}
  g.putImageData(im,0,0);return c;
}
// MP12: the authoritative mask is collision data, not terrain artwork.
window.fbV2Floor=function(g){
  const floor=L.renderFloor||L.floor;if(!floor)return;
  const originalFloor=GM;GM=floor.slice();for(let x=0;x<W;x++)colTop[x]=scanCol(x);colTop[W]=colTop[W-1];
  if(fbCen05Stage())return; // syncRemoved cuida do recorte e da borda sem duplicar a sombra
  // Preserve the original alpha, including grass/rock fringes. Erase only actual damage.
  const removed=Uint8Array.from(originalFloor,(v,i)=>v&&!floor[i]?1:0);
  if(!removed.some(Boolean))return;
  g.save();g.globalCompositeOperation='destination-out';g.drawImage(maskCanvas(removed,W,H),0,0);g.restore();
  const im=g.getImageData(0,0,W,H),d=im.data;
  for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){const i=y*W+x;if(!GM[i]||!d[i*4+3])continue;if(removed[i-1]||removed[i+1]||removed[i-W]||removed[i+W]||removed[i-2]||removed[i+2]||removed[i-2*W]||removed[i+2*W]){d[i*4]*=.68;d[i*4+1]*=.58;d[i*4+2]*=.48}}
  g.putImageData(im,0,0);
};
function applyTerrain(){
  L.renderFloor=L.floor;initPlatforms();const covered=new Uint8Array(N);
  for(const p of platforms){
    const originalAlpha=p.alpha,m=new Uint8Array(p.w*p.h),removed=new Uint8Array(m.length);let total=0;
    for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){const i=y*p.w+x,gx=p.x+x,gy=p.y+y;if(gx<0||gx>=W||gy<0||gy>=H)continue;const j=gy*W+gx;if(originalAlpha[i]>PLATFORM_ALPHA){if(L.obstacles[j]){m[i]=255;covered[j]=1;total++}else removed[i]=1}}
    p.alpha=m;p.solid=total;p.dead=!total;
    if(removed.some(Boolean)){const g=p.canvas.getContext('2d');g.save();g.globalCompositeOperation='destination-out';g.drawImage(maskCanvas(removed,p.w,p.h),0,0);g.restore()}
  }
  if(L.obstacles.some((v,i)=>v&&!covered[i]))logErr('mp12-obstaculo','Mascara oficial difere do mapa instalado');
  craters=[{authMask:true}];terrainLayer=null;buildTerrainLayer();
}
killCarrier=function(){return original.killCarrier()||(AUTH.v2?L.fatalCarrier:null)};
function setHeroes(s){
  const [a,b]=[1,2].map(n=>s.players.find(p=>p.slot===n));
  hero=a.hero==='Cryon'?'Lithorn':a.hero;enemyHero=b.hero==='Cryon'?'Lithorn':b.hero;
  FB_CRYON_VIS.compare=false;FB_CRYON_VIS.sides={player:a.hero==='Cryon',enemy:b.hero==='Cryon'};PIL.player=a.pilot;PIL.enemy=b.pilot;
  fbZephyWarm();fbVenexWarm();fbIgnarokWarm();fbLithornWarm();fbCryonWarm();
}
function hideLobby(){for(const id of ['modeScreen','selection','onlineLobby','chooseScreen'])$(id)?.classList.add('hidden');modeScreen.classList.add('hidden');selection.classList.add('hidden');}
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
  pbClear();pbFillSide('L',hero,L.slot===1?'VOCÊ':'OPONENTE');pbFillSide('R',enemyHero,L.slot===2?'VOCÊ':'OPONENTE');
  const p=s.players.find(p=>p.slot===L.slot),finalItems=p.items.map(itemKey);
  L.pre=true;L.preparing=true;L.readyAt=Infinity;const sid=L.session;
  const current=()=>L.session===sid&&L.pre&&L.phase==='prebattle';
  pbPrepare(finalItems,s.map_id,{current,alreadyReady:L.ready||s.status==='finished',
    onReady:()=>{L.preparing=false;L.readyAt=Date.now();pbSub.textContent='AGUARDANDO ADVERSÁRIO…';paint()},
    onError:()=>{L.preparing=false;L.readyAt=Infinity;notice('Não foi possível carregar o cenário. Reconecte para tentar novamente.')}
  });
}
async function begin(s){
  AUTH.on=true;AUTH.v2=true;AUTH.state={...s,my_slot:L.slot,phase:'aim'};online=true;mySide=side(L.slot);NET.battleOn=false;setHeroes(s);hideLobby();
  mapFinalId=s.map_id;if(mapCommittedId!==s.map_id||!L.pre){if(!await applyMap(s.map_id,{strict:true}))throw Error('Não foi possível carregar a arte do mapa '+s.map_id)}if(curMapId!==s.map_id)throw Error('Não foi possível carregar a arte do mapa '+s.map_id);
  pbClear();prebattle.classList.add('hidden');game.classList.remove('hidden');document.body.classList.add('playing');
  keepItemsOnce=true;reset();PROG_M.done=true;surrenderSide='';fellSide='';L.started=true;L.pre=false;applyTerrain();
}
function applyState(s,prev){
  AUTH.state={...s,my_slot:L.slot,phase:L.phase==='battle'?'aim':L.phase};AUTH.id=L.session;
  for(const p of s.players){
    const sd=side(p.slot),old=prev?.players.find(a=>a.slot===p.slot),now=performance.now();
    if(old&&p.slot===L.slot&&p.x===old.x&&L.pending?.kind==='move')holdState.dir=0;
    if(old&&Math.abs(old.x-p.x)>.5&&Math.abs(old.x-p.x)<=60){
      const isWalk=prev.turn_no===s.turn_no&&p.steps_used>old.steps_used;
      if(isWalk&&p.steps_used===old.steps_used+1)fbQueueWalkVisual(sd,old.x,p.x,now);
      else {const dur=isWalk?WALK_STEP_MS:clamp(Math.abs(old.x-p.x)*35,180,500);walkVis[sd]={from:visX(sd,old.x),to:p.x,start:now,dur,chain:false};walkEnd[sd]=now+dur;if(sd==='player'){moveStart=now;moveFxUntil=now+dur}else{enemyMoveStart=now;enemyMoveFxUntil=now+dur}}
    }else if(!old||old.x!==p.x){walkVis[sd]=null;walkEnd[sd]=0;}
    hpR[sd]=p.hp;hpMax[sd]=p.max_hp;hpSetPct(sd);en[sd]=p.energy;poisonLeft[sd]=p.poison||0;aimDir[sd]=p.facing;fbFreeze[sd]=p.freeze_turns||0;
    if(sd==='player'){px=p.x;facing=p.facing;special=Math.floor(p.energy*3/100)}else{ex=p.x;enemyFacing=p.facing;enemySpecial=Math.floor(p.energy*3/100)}
    if(old&&old.hp!==p.hp&&!(L.phase==='finished'&&L.terminalKind==='surrender'&&s.winner===3-p.slot&&p.hp===0)){const poisoned=p.hp<old.hp&&old.poison>0&&p.poison<old.poison;hpBarUntil[sd]=now+3000;damageFx.push({x:p.x,y:p.y-70,dmg:Math.abs(old.hp-p.hp),label:(p.hp<old.hp?'-':'+')+Math.abs(old.hp-p.hp),kind:poisoned?'poison':p.hp<old.hp?'hit':'heal',heavy:false,mult:1,start:now})}
    if(old?.items)for(let i=0;i<p.items.length;i++)if(old.items[i]&&!p.items[i]){const key=itemKey(old.items[i]),d=ITEM_DEFS[key];if(d){itemVfx.push({side:sd,key,start:now,seed:Math.random()*100});showToast((sd===mySide?'Você':'O oponente')+' usou '+d.name,1800)}}
  }
  syncItems(s);wind=+s.wind||0;turn=side(s.turn_slot);turnNo=s.turn_no;stepsThisTurn=s.players.find(p=>p.slot===s.turn_slot)?.steps_used||0;
  const newTurn=!prev||prev.turn_no!==s.turn_no||prev.turn_slot!==s.turn_slot;
  if(newTurn){attackMode='normal';resetAimUI();holdState.dir=0;L.timeoutRev=null}
  gameOver=L.phase==='finished';turnFired=false;aimLock=false;status.textContent=gameOver?'Partida encerrada':turn===mySide?'Seu turno':'Turno do oponente';
  if(gameOver){
    clearTimeout(L.introTimer);turnIntro=false;turnOverlay.style.display='none';stopTurnClock();
    // Only an explicit surrender skips the death animation. Never infer surrender from a winner.
    if(L.terminalKind==='surrender'&&(s.winner===1||s.winner===2))surrenderSide=side(3-s.winner);
    else if(!L.endScheduled){
      const fall=s.players.find(p=>p.hp<=0&&(p.slot===L.terminalFall||p.y>=455));
      if(fall&&!fellSide){fellSide=side(fall.slot);fallStart[fellSide]=performance.now();hpBarUntil[fellSide]=0}
      if(s.winner==null)for(const p of s.players)if(p.hp<=0&&p.y>=455&&!fallStart[side(p.slot)]){fallStart[side(p.slot)]=performance.now();hpBarUntil[side(p.slot)]=0}
      if(s.players.some(p=>p.hp<=0)){triggerDefeatFx();if(!fellSide)try{defTick(performance.now())}catch(e){logErr('mp12-derrota',e)}}
    }
    if(!L.endScheduled&&!endShown){L.endScheduled=true;const sid=L.session;clearTimeout(endTimer);endTimer=setTimeout(()=>{if(AUTH.v2&&L.session===sid&&L.phase==='finished')showEndScreen()},surrenderSide?700:fellSide?1050:1300)}
  }else if(newTurn||!L.turnShown){
    L.turnShown=true;clearTimeout(L.introTimer);turnIntro=true;turnOverlay.style.display=turn===mySide?'flex':'none';
    if(turn!==mySide)showToast('Turno do oponente',1000);
    const sid=L.session,tn=s.turn_no;L.introTimer=setTimeout(()=>{if(!AUTH.v2||L.session!==sid||L.state?.turn_no!==tn)return;turnIntro=false;turnOverlay.style.display='none';aimHintOnce(turn);update();maybeTurnReady()},1100);
  }
  update();if(!drawStarted){drawStarted=true;draw()}
}
window.fbV2Hud=function(){
  const s=L.visualState||L.state;if(!s)return;
  // HP percentages and status icons are rendered by the common HUD. Energy remains a bar.
  for(const p of s.players){const b=$(p.slot===1?'hudPEn':'hudEEn');if(b?.firstChild){b.firstChild.style.width=p.energy+'%';b.classList.toggle('full',p.energy>=100);b.title='Energia '+p.energy+'/100'}}
  const p=s.players.find(p=>p.slot===L.slot);if(p){specialBtn.disabled=p.energy<100||!canAct();if(mSpecial)mSpecial.disabled=specialBtn.disabled}
};
function clock(){if(!AUTH.v2||!L.started||!L.state)return;if(L.presenting){arenaTimer.textContent='—';return}if(turnPending()){L.clockPendingShown=true;arenaTimer.textContent=TURN_SECONDS;arenaTimer.style.color='#fff3c4';return}if(L.clockPendingShown){L.clockPendingShown=false;update()}const ms=Date.parse(L.state.deadline)-Date.now()-L.offset;const n=L.phase==='battle'&&Number.isFinite(ms)?Math.max(0,Math.ceil(ms/1000)):null;arenaTimer.textContent=n===null?'--':String(n);arenaTimer.style.color=n!==null&&n<=3?'#ff7676':'#fff3c4'}
AUTH.clockStart=function(){if(AUTH.v2)clock();else return original.clock?.apply(this,arguments)};
// MP11: presentation only. The server resolves damage, position, collision and terrain;
// client flight and hit effects use its launch, impact and targets, never local damage/physics.
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function replayValid(a){return ['normal','special'].includes(a.kind)&&a.launch&&a.impact&&[a.launch.x,a.launch.y,a.launch.vx,a.launch.vy,a.impact.x,a.impact.y,a.impact.tick].every(Number.isFinite)&&a.impact.tick>=0}
function replayPath(l,im,wind,u){
 const k=u*im.tick,t=im.tick,raw=Number.isFinite(im.raw_y)?im.raw_y:im.y;
 const x=l.x+l.vx*k+wind*.004*k*(k-1)/2,y=l.y+l.vy*k+.115*k*(k-1)/2;
 const endX=l.x+l.vx*t+wind*.004*t*(t-1)/2,endY=l.y+l.vy*t+.115*t*(t-1)/2;
 // Last partial collision step is authoritative. Correct only the last step.
 const f=clamp(k-t+1,0,1);
 return {x:x+(im.x-endX)*f,y:y+(raw-endY)*f,vx:l.vx+wind*.004*k,vy:l.vy+.115*k};
}
function fatalTarget(event){return (event?.targets||[]).find(t=>Number.isFinite(t.hp)&&t.hp<=0&&t.damage>0&&L.visualState?.players.some(v=>v.slot===t.slot&&v.hp>0))}
function fatalMark(event){const t=fatalTarget(event);return t?{tx:event.x,ty:Number.isFinite(event.raw_y)?event.raw_y:event.y,side:side(t.slot),dmg:t.damage}:null}
async function flyVisual(a,im,source,kind,wind,event=null){
 if(![im.x,im.y,im.tick].every(Number.isFinite)||im.tick<0)throw Error('Evento de voo inválido');
 const l=a.launch,sd=side(a.actor),h=source==='Cryon'?'Lithorn':source,primary=kind==='main',isBomb=kind==='bomb',duration=clamp(im.tick*16.667,120,4000);
 const p={x:l.x,y:l.y,vx:l.vx,vy:l.vy,hero:h,actualHero:source,attack:primary?a.kind:'normal',kind:primary?'main':kind,player:a.actor===1,dir:l.vx<0?-1:1,sx:l.x,y0:l.y,minY:l.y,tn:turnNo,trail:[],rot:0,auth:true};
 p.kill=fatalMark(event);
  if(document.hidden)return p;
 if(primary){shot=p;recoilStart=performance.now();recoilShooter=sd;recoilPower=+a.cmd?.power||0;recoilAttack=a.kind;try{sfxLaunch(p);nfxLaunch(p)}catch(_){}}
 else{bombs.push(p);try{if(isBomb)sndPlay('bomba_lanca',{pan:sfxPan(p.x)});else{sfxLaunch(p);nfxLaunch(p)}}catch(_){}}
 const start=performance.now();let last=start,elapsed=0;
 try{await new Promise(resolve=>{
  function frame(){if(!AUTH.v2||!L.presenting||document.hidden){resolve();return}const now=performance.now(),dt=Math.max(0,now-last);last=now;elapsed+=dt/(p.kill?Math.max(1,killDiv(p)):1);
    const u=clamp(Math.max(elapsed,now-start-1600)/duration,0,1);Object.assign(p,replayPath(l,im,wind,u));p.minY=Math.min(p.minY,p.y);
   if(isBomb){p.rot+=.2;p.trail.push({x:p.x,y:p.y});if(p.trail.length>14)p.trail.shift()}else try{sfxFlightStart(p)}catch(_){}
   if(u>=1){resolve();return}setTimeout(frame,16)}
  frame();
 })}finally{if(primary&&shot===p)shot=null;else bombs=bombs.filter(v=>v!==p);if(p.sndFlight){try{p.sndFlight.stop(.06)}catch(_){}p.sndFlight=null}}
 return p;
}
function replayStorm(events,source){
 const rays=events.filter(e=>e.kind==='ray'),x=rays.reduce((sum,e)=>sum+e.x,0)/rays.length,valid=rays.filter(e=>!e.void),gy=valid.length?Math.min(...valid.map(e=>e.y)):300;
 const st={single:true,T:STORM,x,t0:performance.now(),owner:side(source),hero:'Zephy',bolts:rays.map((e,i)=>({i,x:e.x,gy:e.y,voidCol:!!e.void,at:+e.delay_ms||0,fired:0,pts:null,br:null})),cloudY:Math.max(34,gy-190),puffs:[],Wd:205};
 for(let i=0;i<16;i++){const u=i/15,edge=Math.abs(u-.5)*2;st.puffs.push({ox:(u-.5)*185,oy:(Math.random()-.5)*18-10,r:(34+Math.random()*22)*(1-edge*.35),ph:Math.random()*6.28})}
 storms.push(st);if(storms.length>3)storms.shift();return st;
}
function eventImpact(a,event,p,source,storm,index){
 if(event.void||event.impact_kind==='outside'||(event.kind==='main'&&a.impact.kind==='outside'))return;
 if(!Number.isFinite(event.x)||!Number.isFinite(event.y))return;
 const type=event.impact_kind||a.impact.kind,sp=a.kind==='special'&&event.kind==='main',dir=p.dir||1,now=performance.now(),x=event.x,y=event.y;
 if(event.kind==='ray'){if(storm)try{stormStrike(storm,storm.bolts[index])}catch(e){logErr('mp11-raio',e)}}
 else if(event.kind==='bomb'){try{sndPlay('bomba_impacto',{pan:sfxPan(x)});addHitBurst(x,y,'Ignarok',false,true)}catch(_){}hitFx.push({x,y,start:now,heavy:false,k:1.25})}
 else{
  try{sfxImpact(p,{x,y},type);nfxOnImpact(p,{x,y},type)}catch(e){logErr('mp11-impacto',e)}
  if(sp&&source==='Ignarok'){try{addBigExplosion(x,y,dir)}catch(_){}}
  else if(sp&&source==='Lithorn'){try{addQuakeFx(x,y,false)}catch(_){}}
  else if(source==='Cryon'&&!fbVfxHas(source)){try{addHitBurst(x,y,'Zephy')}catch(_){}}
  else if(sp&&source==='Venex'&&!fbVfxHas('Venex')){try{addHitBurst(x,y,'Venex')}catch(_){}}
  if(!fbVfxHas(source))hitFx.push({x,y,start:now,heavy:sp,k:source==='Ignarok'?KAELEN_FX:1});
  if((type==='terrain'||type==='platform')&&!(sp&&source==='Venex'&&fbVfxHas('Venex')))try{spawnTerrainDebris({x,y,r:sp?45:25})}catch(_){}
 }
 let hit=false;const fatal=fatalTarget(event);if(fatal)triggerDefeatFx();if(L.terminalFall&&event.targets?.some(t=>t.slot===L.terminalFall&&t.hp<=0)&&!fellSide){fellSide=side(L.terminalFall);fallStart[fellSide]=now;hpBarUntil[fellSide]=0}
 for(const t of event.targets||[]){
  const v=L.visualState?.players.find(v=>v.slot===t.slot);if(!v||!Number.isFinite(t.hp))continue;
  const sd=side(t.slot),tx=sd==='player'?px:ex,d=Math.max(0,+t.damage||0);
  if(t.shielded&&t.tier!=='miss'){try{addBlockFx(sd,tx)}catch(_){}hit=true}
  // HP is the authoritative result after this individual impact (including any fall).
  v.hp=clamp(t.hp,0,v.max_hp);hpR[sd]=v.hp;hpSetPct(sd);
  if(d>0){hit=true;hpBarUntil[sd]=now+3000;try{const eh=event.kind==='bomb'?null:source,vh=fbVfxHero(eh,source==='Cryon'?'Zephy':source);addHitFx(tx,ground(tx),d,sp,source==='Ignarok'?KAELEN_FX:1,1,t.tier==='miss'?null:t.tier,eh);addHitReact(sd,dir,vh);if(!(event.kind==='ray'&&source==='Zephy'&&fbZephyRayTarget(sd,now)))addHitBurst(tx,ground(tx)-30,vh,type==='character'&&event.kind!=='bomb',event.kind==='bomb'&&(vh==='Ignarok'||vh==='Zephy'||vh==='Lithorn'||vh==='Venex'))}catch(_){}}
  if(t.effects?.poison_hp){v.poison=2;poisonLeft[sd]=2;showToast('ENVENENADO · 40 HP × 2 TURNOS',1800)}
  if(Number.isFinite(t.effects?.push_to)){v.freeze_turns=1;fbFreeze[sd]=1;const nx=t.effects.push_to;fbVfxCall('push','Cryon',tx,nx,ground(tx)-20,now);walkVis[sd]={from:tx,to:nx,start:now,dur:220,chain:false};v.x=nx;if(sd==='player')px=nx;else ex=nx;showToast('LENTIDÃO · 6 PASSOS',1800)}
 }
 if(!hit&&event.kind==='main'&&event.targets?.length)try{addMissFx(x,y)}catch(_){}
 update();
}
async function animate(a,prev){
 if(!replayValid(a))return false;
 const source=prev.players.find(p=>p.slot===a.actor)?.hero||L.state.players.find(p=>p.slot===a.actor)?.hero;
 const wind=+prev.wind||0,im=a.impact,events=Array.isArray(a.events)?a.events:[],main=events.find(e=>e.kind==='main'),rays=events.filter(e=>e.kind==='ray'),items=events.filter(e=>e.kind==='extra'||e.kind==='bomb');
 const p=await flyVisual(a,im,source,'main',wind,main);
 if(!AUTH.v2||!L.presenting)return false;
 if(main)eventImpact(a,main,p,source,null,0);
 else if(!rays.length&&im.kind!=='outside')eventImpact(a,{...im,kind:'main',impact_kind:im.kind,targets:[]},p,source,null,0);
 if(rays.length){
  try{sfxImpact(p,{x:im.x,y:im.y},im.kind)}catch(_){}
  const st=replayStorm(rays,a.actor),start=performance.now();showToast('TEMPESTADE ELÉTRICA!',1800);
  for(let i=0;i<rays.length;i++){const e=rays[i],k=fatalMark(e),wait=Math.max(0,(+e.delay_ms||0)-(performance.now()-start));
    if(!document.hidden){if(k){await delay(Math.max(0,wait-350));L.fatalCarrier={x:e.x,y:e.y-45,kill:k};await delay(350);L.fatalCarrier=null}else await delay(wait)}
    if(!L.presenting||!AUTH.v2)return false;eventImpact(a,e,p,source,st,i)}
 }else if(source==='Zephy'&&a.kind==='normal'&&im.kind!=='outside'){
  // A normal Zephy strike has one cosmetic lightning bolt, no extra damage.
  const st=replayStorm([{kind:'ray',x:im.x,y:im.y,delay_ms:420}],a.actor);st.T=STORM_ONE;
  if(!document.hidden)await delay(420);try{stormStrike(st,st.bolts[0])}catch(_){}
 }
 // Armed bomb/ECO events are replays of the server's own subsequent trajectories.
 // Schedule launches concurrently, but apply results strictly in server event order.
 const itemStart=performance.now();
 const flights=items.map(async e=>{if(!document.hidden)await delay(Math.max(0,(+e.delay_ms||0)-(performance.now()-itemStart)));if(!AUTH.v2||!L.presenting)return null;return flyVisual(a,e,source,e.kind,wind,e)});
 for(let i=0;i<items.length;i++){const q=await flights[i];if(q)eventImpact(a,items[i],q,source,null,0)}
 return true;
}
function fresh(){
  clearTimeout(L.introTimer);Object.assign(L,{searching:false,waiting:false,room:'',readyAt:0,preparing:false,session:null,slot:null,phase:'idle',state:null,ready:false,cursor:0,floor:null,obstacles:null,fHash:null,oHash:null,started:false,pre:false,fx:[],visualState:null,renderFloor:null,presenting:false,initialItems:{},timeoutRev:null,endScheduled:false,terminalKind:null,terminalFall:null,reward:null,fatalCarrier:null,introTimer:0,turnShown:false,moveRtt:100,clockPendingShown:false,opponentSeenAt:null});
}
function ingest(r){const task=L.ingestChain.then(()=>ingestNow(r));L.ingestChain=task.catch(()=>{});return task}
async function ingestNow(r){
  if(!r)return;if(r.server_time)L.offset=Date.parse(r.server_time)-(r._receivedAt??Date.now());
  if(r.status==='waiting'){L.waiting=true;L.searching=true;L.room=r.code;NET.code=r.code;return}if(['idle','cancelled','searching'].includes(r.status)){L.waiting=false;L.searching=r.status==='searching';return}
  validate(r);const newSession=L.session!==r.session_id;
  if(newSession){if(L.started||L.pre)throw Error('Outra sessão encontrada; saia antes de alternar');fresh();L.session=r.session_id;saveSession(L.session)}
  if(L.state&&r.state.revision<L.state.revision)return;
  const prev=L.state;
  if(Object.prototype.hasOwnProperty.call(r,'opponent_seen_at'))L.opponentSeenAt=r.opponent_seen_at?Date.parse(r.opponent_seen_at):null;
  // Readiness/deadline may change without a new action revision; preserve those transitions.
  if(prev&&L.started&&r.phase==='battle'&&L.phase===r.phase&&L.ready===!!r.ready&&prev.revision===r.state.revision&&prev.deadline===r.state.deadline&&prev.turn_open_at===r.state.turn_open_at&&prev.status===r.state.status&&L.fHash===r.state.terrain_md5&&L.oHash===r.state.obstacle_md5&&!r.terrain){L.cursor=Math.max(L.cursor,r.state.revision);paint();return}
  const changed=readTerrain(r);L.slot=r.slot;L.phase=r.phase;L.ready=!!r.ready;L.searching=false;L.waiting=false;L.state=r.state;
   if(r.mode)L.mode=r.mode;if(r.initial_items)for(const [slot,arr] of Object.entries(r.initial_items))if(Array.isArray(arr)&&arr.length===2)L.initialItems[slot]=arr.map(itemKey);
   if(L.phase==='finished'){L.terminalKind=r.terminal_kind||(r.actions||[]).find(a=>a.revision===r.state.revision)?.kind||L.terminalKind;L.terminalFall=r.fall_slot||null;L.reward=r.official_reward||r.development_reward||r.reward_preview||null}
  if(L.phase==='finished'&&r.state.reason==='both_disconnected'){
    holdState.dir=0;L.pending=null;persist();saveSession(null);clearTimeout(L.introTimer);
    if(!L.started){L.pre=true;pbClear();pbSub.textContent='PARTIDA ENCERRADA POR INATIVIDADE · SEM PREMIAÇÃO';paint();return}
    L.cursor=Math.max(L.cursor,r.state.revision);L.visualState=r.state;applyState(r.state,prev);paint();return;
  }
  if(L.phase==='prebattle'){if(!L.pre)prebattleShow(r.state);else AUTH.state={...r.state,my_slot:L.slot,phase:'prebattle'}}
  else if(L.phase==='battle'||L.phase==='finished'&&(L.started||r.state.reason!=='prebattle_cancelled'&&r.state.reason!=='prebattle_expired')){
    const wasStarted=L.started;let shown=prev;
    if(!wasStarted){L.visualState=r.state;await begin(r.state)}
    else{
      const actions=(r.actions||[]).filter(a=>a.revision>L.cursor&&prev&&a.revision>prev.revision);
      if(actions.filter(replayValid).length===1){
        clearTimeout(L.introTimer);turnIntro=false;turnOverlay.style.display='none';L.presenting=true;L.visualState={...prev,players:prev.players.map(p=>({...p}))};status.textContent='Reproduzindo ataque…';turnFired=true;aimLock=true;holdState.dir=0;resetAimUI();update();
        try{const i=actions.findIndex(replayValid),a=actions[i],prior=i>0?actions[i-1].snapshot:null;
          if(prior?.players){L.visualState={...prev,...prior,players:prior.players.map(p=>({...p}))};for(const v of L.visualState.players){const sd=side(v.slot);hpR[sd]=v.hp;hpMax[sd]=v.max_hp;hpSetPct(sd);en[sd]=v.energy;poisonLeft[sd]=v.poison||0;fbFreeze[sd]=v.freeze_turns||0;aimDir[sd]=v.facing;if(sd==='player')px=v.x;else ex=v.x}syncItems(L.visualState);wind=+L.visualState.wind||0;update()}
          await animate(a,L.visualState)}catch(e){logErr('mp11-replay',e)}
        finally{shot=null;bombs=[];L.fatalCarrier=null;shown=L.visualState;L.presenting=false}
      }
      if(changed)applyTerrain();
    }
    // Snapshot already includes all revisions, even if action history was capped at 32.
    L.cursor=Math.max(L.cursor,r.state.revision);
    L.visualState=r.state;applyState(r.state,shown);
  }else{if(!L.pre)prebattleShow(r.state);pbClear();L.pre=true;L.preparing=false;pbSub.textContent='PRÉ-BATALHA ENCERRADA · SAIA PARA TENTAR NOVAMENTE'}
  paint();
}
function syncPayload(){return {after:L.cursor,floor:L.fHash,obstacles:L.oHash}}
async function sync(){const p=syncPayload();await ingest(await rpc(L.session?'sync':'resume',L.session?{session_id:L.session,...p}:p))}
function pollBattle(){
  if(L.polling||L.busy||!L.started||!L.session)return;
  L.polling=true;const id=L.session;
  L.pollTask=(async()=>{
    try{const r=await rpc('sync',{session_id:id,...syncPayload()});if(L.session===id&&L.started)await ingest(r);if(!L.busy&&!L.pending)notice('')}
    catch(e){if(L.session===id&&!L.busy)notice(e.message||String(e))}
    finally{L.polling=false;L.pollTask=null;L.pollAt=Date.now()}
  })();
  return L.pollTask;
}
async function retry(){
  if(!L.pending)return;const p=L.pending;
  try{const started=performance.now();const result=await rpc('command',p);if(p.kind==='move')L.moveRtt=.7*L.moveRtt+.3*Math.min(600,performance.now()-started);if(!L.session)L.session=p.session_id;if(result?.session_id===p.session_id&&result?.state)await ingest(result);else await sync();L.pending=null;persist()}
  catch(e){if(['P0001','22P02','22003','42501'].includes(e.code)){L.pending=null;L.timeoutRev=null;persist();try{await sync()}catch(_){} }throw e}
}
async function send(kind,cmd={}){
  if(!L.session||L.phase!=='battle'||!L.state||L.pending)return;
  L.pending={session_id:L.session,request_id:crypto.randomUUID(),revision:L.state.revision,kind,cmd,...(L.state.is_test===false?syncPayload():{})};persist();await retry();
}
function command(kind,cmd={},force=false){if(L.busy||L.pending||L.presenting||(!force&&!canAct()))return;const rev=L.state?.revision,sid=L.session;return run(()=>{if(L.session!==sid||L.state?.revision!==rev||L.phase!=='battle'||L.presenting)return;if(!force&&(L.state.turn_slot!==L.slot||expired()||turnPending()))return;return send(kind,cmd)})}
canAct=function(){return original.can()&&(!AUTH.v2||(L.phase==='battle'&&!L.busy&&!L.pending&&!L.presenting&&!expired()&&!turnPending()&&Date.now()-L.lastOK<7000))};
window.authMove=d=>{
  if(!AUTH.v2)return original.move(d);
  const sd=side(L.slot);if(!canAct()||performance.now()<walkEnd[sd]-moveLead()||stepsThisTurn>=(me()?.freeze_turns?6:10))return;
  return command('move',{dir:d<0?-1:1});
};
window.authFace=d=>AUTH.v2?command('face',{dir:d<0?-1:1}):original.face(d);
window.authFire=()=>{if(!AUTH.v2)return original.fire();if(!canAct())return;if(power<3){openAimPanel();return}const kind=attackMode==='special'?'special':'normal',p={angle:clamp(+angle.value,0,120),power:clamp(power,0,100)};if(kind==='special'&&me()?.energy<100)return;command(kind,p);resetAimUI()};
window.authHoldTick=()=>{
  if(!AUTH.v2)return original.hold();
  if(!holdState.dir||!canAct())return;const sd=side(L.slot),now=performance.now();
  if(holdState.side!==sd||aimDir[sd]!==holdState.dir)return;
  if(stepsThisTurn>=(me()?.freeze_turns?6:10)){if(!holdState.toasted){holdState.toasted=true;showToast('Máximo de '+(me()?.freeze_turns?6:10)+' passos por turno')}return}
  // One confirmed step may arrive before the previous animation ends. Single flight protects revisions.
  if(now-holdState.t0>=HOLD_MS&&now>=walkEnd[sd]-moveLead())window.authMove(holdState.dir);
};
window.fbV2UseItem=(sd,i,ai)=>{if(!ai&&sd===mySide&&canAct()&&me()?.items[i]&&me()?.item_turn!==L.state.turn_no)command('item',{slot:i});return false};
window.authSurrender=()=>{if(!AUTH.v2)return original.surrender();
  if(L.phase!=='battle'||!L.session)return;
  if(L.busy||L.pending||L.presenting){showToast('Aguarde a ação em andamento e confirme novamente.',1800);return}
  const sid=L.session;holdState.dir=0;closeSurrender();
  // Surrender is terminal: wait for an in-flight sync and use the current revision of the same battle.
  return run(()=>{if(L.session===sid&&L.phase==='battle'&&!L.presenting)return send('surrender',{})});
};
window.authEndScreen=()=>{if(!AUTH.v2)return original.end();PROG_M.done=true;$('rkEnd').style.display='none';endAgain.textContent='VOLTAR AO LOBBY';
 if(L.state.reason==='both_disconnected'){
   endOverlay.className='endOverlay lose show';endWho.textContent='PARTIDA ENCERRADA POR INATIVIDADE';
   $('peTitle').textContent='SEM RESULTADO';$('peTitle').className='peTitle';
   for(const id of ['peL','peR'])peStop(id);const ph=endOverlay.querySelector('.peHeroes');if(ph)ph.style.display='none';
   peGoldShow(0,'Conexão perdida pelos dois jogadores · sem premiação ou alteração de ELO.');return;
 }
 if(L.state.winner==null){endOverlay.className='endOverlay lose show';endWho.textContent='PARTIDA ENCERRADA · SEM VENCEDOR';$('peTitle').textContent='EMPATE';$('peTitle').className='peTitle';for(const id of ['peL','peR']){const el=$(id);peStop(id);el.classList.remove('won');el.classList.add('lost');el.querySelector('img').src='imagens/lapide.png';el.querySelector('small').textContent='EMPATE'}}
 const r=L.reward,box=$('rkEnd'),h=me()?.hero;
 if(r?.is_official===true){
   try{
     const delta=r.rank?.status==='settled'?(r.rank.delta>=0?'+':'')+r.rank.delta+' pontos de ELO':r.rank?.status==='void'?'Ranqueada sem pontuação':'';
     peGoldShow(r.coins||0,[r.note,'+'+(r.xp||0)+' XP','+'+(r.mp||0)+' MP',delta].filter(Boolean).join(' · '));
     if(r.profile&&h){accApply(r.profile,h);lbEconRefresh()}
     if(box){box.style.removeProperty('display');const rk=progRank(PROG.xp);progBadge(box.querySelector('.rkBadge'),rk,true);box.querySelector('.rkName').textContent=rk.name;box.querySelector('.rkSub').textContent=progSub(rk);box.querySelector('.rkFill').style.width=(rk.max?100:rk.into/rk.need*100)+'%';const g=box.querySelector('.rkGain');g.textContent='+'+(r.xp||0)+' XP';g.classList.toggle('zero',!r.xp);box.querySelector('.rkGainM').textContent='+'+(r.mp||0)+' maestria · '+heroDisp(h);box.classList.add('show');endOverlay.classList.add('hasRk')}
     void accPull().then(()=>rkMeQuiet()).catch(e=>logErr('mp13-perfil',e));
   }catch(e){logErr('mp13-premio',e)}
 }else{
   // Existing MP12 sessions never become official retroactively.
   peGoldShow(0,L.state.is_test?'Servidor ainda não registra esta partida na conta oficial.':'Crédito oficial não confirmado · reconecte.');
 }

};
function home(){
  saveSession(null);AUTH.on=false;AUTH.v2=false;AUTH.state=null;AUTH.id=null;online=false;mySide='player';NET.battleOn=false;stopTurnClock();hideEndScreen();pbClear();prebattle.classList.add('hidden');game.classList.add('hidden');document.body.classList.remove('playing');FB_CRYON_VIS.sides={player:false,enemy:false};sndStopAll();gameOver=false;fresh();L.active=false;L.cancelRequested=false; $('onlineLobby').classList.add('hidden');$('lobby')?.classList.remove('hidden');modeScreen.classList.remove('hidden');chClose();CH.from=false;paint();
}
window.authLeave=()=>{if(!AUTH.v2)return original.leave();if(L.presenting)return;if(L.phase==='finished')home();else if(L.phase==='prebattle')run(async()=>{await ingest(await rpc('leave',{session_id:L.session}));home()});else notice('Use rendição para encerrar esta partida.')};
$('v2Leave').onclick=()=>window.authLeave();
$('v2Sync').onclick=()=>run(async()=>{await sync();if(L.pre&&L.phase==='prebattle'&&!L.preparing&&L.readyAt===Infinity)prebattleShow(L.state)});
$('v2Retry2').onclick=()=>run(retry);
accRenderWin=function(){original.accRenderWin.apply(this,arguments);const st=$('lbAccSt');if(!st||!ACC.user||!ACC.ready)return;const row=document.createElement('div');row.style.cssText='margin-top:8px;overflow-wrap:anywhere;font-size:11px';row.textContent='ID do jogador: '+ACC.user.id+' ';const copy=document.createElement('button');copy.type='button';copy.className='lbOk';copy.textContent='COPIAR ID';copy.onclick=()=>{const id=ACC.user?.id;if(id)navigator.clipboard.writeText(id).then(()=>lbToast('ID copiado')).catch(()=>window.prompt('Copie o ID:',id))};row.appendChild(copy);st.appendChild(row)};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function account(){
  for(let i=0;i<40&&!ACC.user;i++)await sleep(200);
  if(!ACC.sb||!ACC.user)throw Error('Entre na sua conta e tente novamente.');
  if(L.user!==ACC.user.id){L.user=ACC.user.id;L.pending=null;restore()}
}
async function cancelNow(){
  if(!L.user&&!L.searching&&!L.session){home();return}
  if(L.pre||L.started){if(L.pre&&!L.started){await rpc('leave',{session_id:L.session});home()}else notice('Partida iniciada. Use rendição.');return}
  const r=await rpc('cancel');if(r&&r.status==='matched'){await ingest(r);if(L.pre&&!L.started){await rpc('leave',{session_id:L.session});home()}else notice('Partida iniciada. Use rendição.');return}
  home();
}
window.fbV2CancelSearch=function(){
  if(!L.active||L.started||L.pre)return false;
  L.cancelRequested=true;if(!L.busy)run(cancelNow);return true;
};
function startNative(msg,mode=Q.ranked?'ranked':'casual',action='search',code=''){
  if(L.busy||L.started||L.pre)return;
  qStop();if(NET.ch)netTeardown(false);fresh();L.active=true;L.cancelRequested=false;L.error='';L.searchAt=Date.now();L.mode=mode;L.selection={hero:LB.cryon?'Cryon':(LB.play||lbPickMount()),pilot:myPilot()};
  online=true;mySide='player';NET.battleOn=false;NET.ranked=false;olOnlyLobby();olShowAuto('Conectando ao servidor…',false);
  if(mode==='ranked')$('olSub').textContent='Ranqueado 1 contra 1';
  return run(async()=>{
    await account();const remembered=restoreSession();
    if(remembered){let recovered=null;try{recovered=await rpc('sync',{session_id:remembered,after:0,floor:null,obstacles:null})}catch(e){if(!['P0001','22P02','42501'].includes(e.code))throw e;saveSession(null)}
    if(recovered?.state){
      // A new search must not reopen a completed battle stored by a previous browser session.
      if(recovered.phase==='finished'||recovered.state.status==='finished'){
        saveSession(null);if(L.pending?.session_id===remembered){L.pending=null;persist()}
        void accPull().then(()=>rkMeQuiet()).catch(e=>logErr('mp15-perfil',e));
      }else{await ingest(recovered);if(L.pending&&L.pending.session_id===remembered)await retry();if(L.cancelRequested)await cancelNow();return}
    }}
    const r=await rpc('resume',{after:0,floor:null,obstacles:null});
    if(r?.status==='matched'){await ingest(r);if(L.cancelRequested)await cancelNow();else if(L.pending)await retry();return}
    if(L.pending){await retry();if(L.started||L.pre)return}
    if(L.cancelRequested){home();return}
    // Negotiate only for new matches; old gateway returns P0001 for unknown action.
    const c=await rpc('capabilities');
    if(c?.cen05!==true)throw Error('Servidor do novo catálogo ainda indisponível. Tente novamente.');
    L.selection.cen05=true;
    if(c?.clock_v2===true)L.selection.clock_v2=true;
    if(L.cancelRequested){home();return}
    const payload={...L.selection};if(action==='search')payload.mode=mode;if(action==='join')payload.code=code;
    await ingest(await rpc(action,payload));if(L.cancelRequested)await cancelNow();
  });
}
window.fbV2Friend=(action,code='')=>{Q.ranked=false;RK.from=false;CH.from=true;return startNative('', 'friend',action,code)};
qStart=function(msg){return startNative(msg,Q.ranked?'ranked':'casual')};
setInterval(()=>{
  if(!L.active)return;
  if(L.user&&ACC.user?.id!==L.user){notice('Conta alterada. Reabra a partida online.');return}
  clock();
  if(L.busy||L.presenting||!L.user||Date.now()-L.pollAt<1200)return;
  L.pollAt=Date.now();
  if(L.cancelRequested){L.cancelRequested=false;run(cancelNow)}
  else if(L.searching)run(async()=>{if(Date.now()-L.searchAt>60000){const r=await rpc('cancel');await ingest(r);if(!L.pre&&!L.started){L.searching=false;L.waiting=false;L.error='Nenhum oponente encontrado. Tente novamente.';throw Error(L.error)}}else if(L.waiting)await ingest(await rpc('wait',{code:L.room,cen05:L.selection?.cen05===true}));else await ingest(await rpc('search',{...L.selection,mode:L.mode}))});
  else if(maybeTurnReady())return;
  else if(L.session&&L.phase==='battle'&&expired()&&!L.pending&&(L.state.turn_slot===L.slot||Date.now()+L.offset>=Date.parse(L.state.deadline)+2000)&&L.timeoutRev!==L.state.revision){L.timeoutRev=L.state.revision;command('timeout',{},true)}
  else if(L.session&&L.phase==='battle'&&L.started){const moving=holdState.dir&&turn===mySide&&canAct()&&stepsThisTurn<(me()?.freeze_turns?6:10)&&aimDir[side(L.slot)]===holdState.dir&&performance.now()>=walkEnd[side(L.slot)]-moveLead()-100;if(!moving||Date.now()-L.lastOK>1500)pollBattle();}
  else if(L.session&&L.phase==='prebattle'&&!L.ready&&!L.preparing&&Date.now()>=L.readyAt)run(async()=>ingest(await rpc('ready',{session_id:L.session})));
  else if(L.session&&L.phase==='prebattle')run(sync);
  else paint();
},250);
window.fbV2Status=()=>({active:L.active,phase:L.phase,session:L.session,slot:L.slot,revision:L.state?.revision,terrain:[L.fHash,L.oHash],pending:!!L.pending,polling:L.polling,presenting:L.presenting,error:L.error});
paint();
})();
