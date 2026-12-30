const {test,expect}=require('./fixtures.cjs');

test('abertura: carregamento, créditos, som, entrada e limpeza',async({page,ui},info)=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/');
  await expect(page.locator('#splash')).toBeVisible();
  await expect(page.locator('.ror-particle')).toHaveCount(42);
  await expect(page.locator('#abTap')).toBeEnabled({timeout:22000});
  await expect(page.locator('#abLoad')).toBeHidden();
  await ui.action('#abCredBtn');await expect(page.locator('#abCred')).toBeVisible();
  await ui.action('#abCredClose');await expect(page.locator('#abCred')).toBeHidden();
  const pressed=await page.locator('#abSnd').getAttribute('aria-pressed');
  await ui.action('#abSnd');await expect(page.locator('#abSnd')).toHaveAttribute('aria-pressed',String(pressed!=='true'));
  await ui.capture(info,'abertura');
  await ui.action('#abTap');await expect(page.locator('#splash')).toBeHidden();await expect(page.locator('#lbDetBtn')).toBeVisible();
  await expect(page.locator('.ror-particle')).toHaveCount(0);
});

test('lobby: menus, seletor de batalha, interatividade e movimento reduzido',async({page,ui},info)=>{
  await ui.enter();
  await expect(page.locator('.lbNavigation button')).toHaveCount(6);
  for(const label of ['Montarias','Maestria','Missões','Mochila','Ranking','Loja']) await expect(page.getByRole('button',{name:label,exact:true})).toBeVisible();
  await ui.capture(info,'lobby');
  await ui.action('#lbPlay');await expect(page.locator('#lbBattleMenu')).toBeVisible();
  for(const mode of ['TREINO','CASUAL','RANQUEADO'])await expect(page.locator('#lbBattleMenu').getByText(mode,{exact:true})).toBeVisible();
  await ui.capture(info,'batalhar');
  await ui.action('#lbBattleMenu .lbClose');await expect(page.locator('#lbBattleMenu')).toBeHidden();
  await page.emulateMedia({reducedMotion:'reduce'});
  expect(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  expect(await page.locator('#lbPlay').evaluate(e=>getComputedStyle(e,'::before').animationName)).toBe('none');
  expect(await page.locator('#lbDetBtn').evaluate(e=>getComputedStyle(e,'::after').animationName)).toBe('none');
  await ui.open();await ui.close();
  await ui.action('#lbPlay');await expect(page.locator('#lbBattleMenu')).toBeVisible();
});

test('montarias: cartões, equipar, Cryon transitório, retirar e persistência',async({page,ui},info)=>{
  await ui.enter();
  for(const hero of ['Zephy','Venex','Lithorn','Ignarok']){
    await ui.open();await expect(page.locator('.mpCard')).toHaveCount(5);
    const prior=await ui.equipped();
    await ui.select(hero);expect(await ui.equipped()).toBe(prior);
    await expect(page.locator('#mpEquip')).toBeEnabled();
    await ui.action('#mpEquip');await expect(page.locator('#lbMount')).toBeHidden();
    expect(await ui.equipped()).toBe(hero);
    expect(await page.evaluate(()=>JSON.parse(localStorage.fb_progresso).mount)).toBe(hero);
  }
  await ui.open();await ui.select('Cryon');await ui.action('#mpEquip');
  expect(await page.evaluate(()=>LB.cryon)).toBe(true);expect(await ui.equipped()).toBe('Ignarok');
  await ui.open();await ui.action('#mpNone');expect(await ui.equipped()).toBe('');expect(await page.evaluate(()=>LB.cryon)).toBe(false);
  await ui.open();await ui.select('Zephy');await ui.capture(info,'montarias');
  await ui.action('#mpEquip');await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('#lbDetBtn')).toBeVisible();expect(await ui.equipped()).toBe('Zephy');
  expect(await page.evaluate(()=>lbMount())).toBe('Zephy');
});

test('maestria: cinco cartões, setas, abas, atributos e integridade da seleção',async({page,ui},info)=>{
  await ui.enter();await ui.open();await ui.select('Zephy');await ui.action('#mpEquip');
  await page.evaluate(()=>{PROG.heroes.Venex={mp:300,g:0,w:0,b:0};PROG.heroes.Lithorn={mp:8150,g:0,w:0,b:0};});
  await ui.open('maestria');
  for(const h of ['Ignarok','Venex','Lithorn','Cryon','Zephy']){
    await ui.select(h);expect(await ui.equipped()).toBe('Zephy');
    await expect(page.locator('#mpRows tr')).toHaveCount(4);
    await expect(page.locator('#mpProgress')).toBeVisible();
    await expect(page.locator('#mpActions')).toBeHidden();
    if(h==='Venex'){await expect(page.locator('#mpLevel')).toContainText('Nível 2');await expect(page.locator('#mpSource')).toContainText('300 XP total');}
    if(h==='Lithorn'){await expect(page.locator('#mpLevel')).toContainText('Nível 10');await expect(page.locator('#mpXp')).toHaveText('Maestria máxima');}
  }
  await ui.action('.mpArrow.next');await expect(page.locator('#mpTitle')).toHaveText('Venex');
  await ui.action('.mpArrow.prev');await expect(page.locator('#mpTitle')).toHaveText('Zephy');
  await ui.capture(info,'maestria');
  await ui.action('#mpTabMount');await expect(page.locator('#mpTabMount')).toHaveAttribute('aria-selected','true');
  await ui.action('#mpTabMaster');await expect(page.locator('#mpTabMaster')).toHaveAttribute('aria-selected','true');
  await ui.close();expect(await ui.equipped()).toBe('Zephy');
  const dup=await page.evaluate(()=>Array.from(document.querySelectorAll('[id]'),e=>e.id).filter((id,i,a)=>a.indexOf(id)!==i));
  expect(dup).toEqual([]);
});

test('mobile: orientação vertical exibe aviso',async({page,ui,hasTouch},info)=>{
  test.skip(!hasTouch,'A orientação é específica de mobile');
  await ui.enter();await page.setViewportSize({width:390,height:844});
  await expect(page.locator('.rotateNotice')).toBeVisible();await ui.capture(info,'orientacao');
  await page.setViewportSize({width:844,height:390});await expect(page.locator('.rotateNotice')).toBeHidden();
});

test('regressão visual @visual: abertura, lobby, montarias e maestria',async({page,ui},info)=>{
  const compare=async(name,mask=[])=>{
    await page.evaluate(()=>document.fonts.ready);
    await ui.capture(info,name+'-completo');
    await expect(page).toHaveScreenshot(name+'.png',{animations:'disabled',caret:'hide',mask:mask.map(s=>page.locator(s))});
  };
  await page.goto('/');await expect(page.locator('#abTap')).toBeEnabled({timeout:22000});
  await compare('abertura');
  await ui.action('#abTap');await expect(page.locator('#splash')).toBeHidden();
  await page.evaluate(()=>{PROG.name='Teste local';PROG.pilot='m';lbRender();});
  // Canvas e sprite modular têm quadros assíncronos; ocultar só a região dinâmica na comparação.
  await compare('lobby',['#lbHeroWrap']);
  await ui.open();await ui.select('Venex');await compare('montarias',['.mpStage']);
  await ui.action('#mpTabMaster');await expect(page.locator('#mpTabMaster')).toHaveAttribute('aria-selected','true');
  await compare('maestria',['.mpStage']);
});
