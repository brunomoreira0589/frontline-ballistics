const {test,expect}=require('./fixtures.cjs');

test('maestria: respostas simuladas fora de ordem e após fechar',async({page,ui},info)=>{
  await ui.enter();
  await page.evaluate(()=>{
    PROG.heroes.Lithorn={mp:40,g:0,w:0,b:0};
    window.__rorMock={old:{server:ACC.server,user:ACC.user,sb:ACC.sb},pending:[]};
    ACC.server=true;ACC.user={id:'fixture-account'};
    ACC.sb={from(table){
      if(table!=='fb_heroes')throw Error('Tabela não prevista no fixture');
      let hero,user;
      return {select(col){if(col!=='mp')throw Error('Coluna não prevista');return this;},
        eq(k,v){if(k==='hero')hero=v;else if(k==='user_id')user=v;return this;},
        maybeSingle(){if(user!=='fixture-account')throw Error('Consulta fora do perfil fictício');return new Promise(resolve=>window.__rorMock.pending.push({hero,resolve}));}};
    }};
  });
  const resolve=async(hero,mp,error=false)=>{
    await expect.poll(()=>page.evaluate(h=>window.__rorMock.pending.filter(p=>p.hero===h).length,hero)).toBeGreaterThan(0);
    await page.evaluate(({hero,mp,error})=>{const list=window.__rorMock.pending;const i=list.findIndex(p=>p.hero===hero);list.splice(i,1)[0].resolve(error?{error:{message:'fixture'} }:{data:{mp},error:null});},{hero,mp,error});
  };
  try{
    await ui.open('maestria');
    await ui.select('Venex');await ui.select('Lithorn');
    await resolve('Lithorn',300);await expect(page.locator('#mpSource')).toHaveText('XP confirmado pelo Supabase · 300 XP total');
    await resolve('Venex',700);await expect(page.locator('#mpTitle')).toHaveText('Lithorn');
    await expect(page.locator('#mpSource')).toHaveText('XP confirmado pelo Supabase · 300 XP total');
    expect(await ui.equipped()).toBe('Ignarok');
    await ui.select('Cryon');await ui.close();await resolve('Cryon',8150);
    await ui.open('maestria');await ui.select('Lithorn');
    await resolve('Lithorn',0,true);await expect(page.locator('#mpSource')).toHaveText('XP do perfil carregado (não confirmado) · 40 XP total');
    await ui.select('Cryon');await expect(page.locator('#mpSource')).toContainText('Consultando');
    await resolve('Cryon',0,true);await expect(page.locator('#mpSource')).toContainText('não confirmado');
    await ui.capture(info,'maestria-fixture');await ui.close();
  }finally{
    await page.evaluate(()=>{Object.assign(ACC,window.__rorMock.old);delete window.__rorMock;});
  }
});
