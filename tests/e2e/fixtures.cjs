const {test: base, expect} = require('playwright/test');
const ORIGIN='http://127.0.0.1:4173';
const test=base.extend({
  isolated: [async ({context,page},use,testInfo)=>{
    const errors=[], bad=[], blocked=[];
    await page.emulateMedia({reducedMotion:'reduce'});
    await context.route('**/*',r=>{
      const url=new URL(r.request().url());
      if(url.origin===ORIGIN && ['GET','HEAD'].includes(r.request().method())) return r.continue();
      blocked.push({method:r.request().method(),origin:url.origin});return r.abort();
    });
    await context.routeWebSocket('**/*',ws=>{blocked.push({method:'WS',origin:new URL(ws.url()).origin});ws.close();});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.url().startsWith(ORIGIN+'/')&&r.status()>=400)bad.push(r.status()+' '+r.url());});
    page.on('requestfailed',r=>{if(r.url().startsWith(ORIGIN+'/') && r.failure()?.errorText!=='net::ERR_ABORTED')bad.push(r.url()+' '+r.failure()?.errorText);});
    await context.addInitScript(()=>{
      if(!localStorage.getItem('fb_progresso'))localStorage.setItem('fb_progresso',JSON.stringify({xp:0,name:'Teste local',pilot:'m',mount:'Ignarok',coins:0,gems:0,heroes:{},read:[]}));
    });
    await use();
    await testInfo.attach('diagnostico-rede',{body:JSON.stringify({errors,bad,blocked},null,2),contentType:'application/json'});
    expect(errors,'Erros JavaScript não tratados').toEqual([]);
    expect(bad,'Recursos locais com falha').toEqual([]);
  },{auto:true}],
  ui: async ({page,hasTouch},use)=>{
    const action=async(s)=>{const l=page.locator(s);if(hasTouch)await l.tap();else await l.click();};
    const enter=async(skip=true)=>{
      await page.goto(skip?'/?pular=1':'/',{waitUntil:'domcontentloaded'});
      if(!skip){await expect(page.locator('#abTap')).toBeEnabled({timeout:22000});await action('#abTap');}
      await expect(page.locator('#splash')).toBeHidden();
      await expect(page.locator('#lbDetBtn')).toBeVisible();
      // Perfil fictício somente no contexto de teste; reaproveita o renderer oficial.
      await page.evaluate(()=>{PROG.name='Teste local';PROG.pilot='m';lbRender();});
      await expect(page.locator('#lbName')).toHaveText('Teste local');
    };
    const open=async(tab='montarias')=>{await action(tab==='montarias'?'#lbDetBtn':'#fbMasterInfo');await expect(page.locator('#lbMount')).toBeVisible();await expect(page.locator(tab==='montarias'?'#mpTabMount':'#mpTabMaster')).toHaveAttribute('aria-selected','true');};
    const select=async(hero)=>{await action('.mpCard[data-hero="'+hero+'"]');await expect(page.locator('#mpTitle')).toHaveText(hero);};
    const close=async()=>{await action('.mpClose');await expect(page.locator('#lbMount')).toBeHidden();};
    const equipped=()=>page.evaluate(()=>PROG.mount);
    const capture=async(testInfo,name)=>{const path=testInfo.outputPath(name+'.png');await page.screenshot({path,animations:'disabled'});await testInfo.attach(name,{path,contentType:'image/png'});};
    await use({action,enter,open,select,close,equipped,capture});
  }
});
module.exports={test,expect};
