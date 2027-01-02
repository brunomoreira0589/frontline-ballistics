/* Rise of Riders — interface de resultado; somente apresentação. */
(function(global){
'use strict';
let active=null;
const W=1829,H=860,base='imagens/ui/resultado/',cache=new Map();
function img(path){if(!cache.has(path)){cache.set(path,new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>{cache.delete(path);reject(new Error('Recurso de resultado: '+path))};im.src=path}))}return cache.get(path)}
function signed(n){return (n>=0?'+':'')+n.toLocaleString('pt-BR')}
function hide(){if(!active)return;const r=active;active=null;cancelAnimationFrame(r.raf);r.resize?.disconnect();r.root.remove();r.host.classList.remove('resultModular')}
function show(host,data,actions){
 hide();
 if(!host||!data||!actions)return;
 const root=document.createElement('div');root.className='resultRoot';root.hidden=true;
 const stage=document.createElement('div');stage.className='resultStage';
 const cvs=document.createElement('canvas');cvs.setAttribute('aria-hidden','true');stage.append(cvs);
 const summary=document.createElement('p');summary.className='resultSr';summary.setAttribute('role','status');
 const title=data.win?'Vitória':'Derrota';summary.textContent=[title,data.reason,data.kind==='confirmed'?'Recompensas recebidas: '+signed(data.amounts.coins)+' ouro, '+signed(data.amounts.xp)+' XP, '+signed(data.amounts.mp)+' MP':data.kind==='none'?'Sem recompensas':'Crédito não confirmado',data.elo,data.note].filter(Boolean).join('. ');stage.append(summary);
 function button(label,css,run){const b=document.createElement('button');b.type='button';b.className='resultAction '+css;b.setAttribute('aria-label',label);b.textContent=label;b.onclick=run;stage.append(b)}
 if(data.local){button('Jogar novamente','retry',actions.retry);button('Sair','exitLocal',actions.exit)}else button('Voltar ao lobby','exit',actions.exit);
 root.append(stage);host.append(root);
 const r={root,host,raf:0,resize:null};active=r;
 const c=cvs.getContext('2d'),mt=document.createElement('canvas');mt.width=1536;mt.height=1056;const m=mt.getContext('2d');
 const state={win:data.win,gender:data.pilot==='f'?'F':'M',mount:data.mount,motion:!global.matchMedia?.('(prefers-reduced-motion: reduce)').matches};
 const paths={kit:base+'kit.png',poses:base+'pilotos.png',fundo:base+'fundo.png',elo:base+'trofeu.png',ouro:'imagens/ui/moeda_a.png',elemento:'imagens/elementos/'+data.mount.toLowerCase()+'.png'};
 const A={};let runtime,started;
 function drawPilot(ctx,gender){const [sx,sy,sw,sh,ax,ay,z]=pose[gender][state.win?'win':'lose'];ctx.save();ctx.scale(-1,1);ctx.drawImage(A.poses,sx,sy,sw,sh,-ax*z,-ay*z,sw*z,sh*z);ctx.restore();return true}
 function fit(str,x,y,width,sz,col){c.font='700 '+sz+'px sans-serif';const size=Math.max(13,Math.min(sz,sz*width/Math.max(1,c.measureText(String(str)).width)));text(String(str),x,y,size,col,700)}
 function lines(str,x,y,width,sz,max){let words=String(str).split(/\s+/),out=[],line='';c.font='700 '+sz+'px sans-serif';for(const word of words){const next=line?line+' '+word:word;if(line&&c.measureText(next).width>width){out.push(line);line=word}else line=next}if(line)out.push(line);if(out.length<=max){out.forEach((l,i)=>fit(l,x,y+(i-(out.length-1)/2)*24,width,sz,'#f0f3fe'));return} // The complete receipt remains available as accessible text and a tap target.
 const short=out.slice(0,max);short[max-1]+='…';short.forEach((l,i)=>fit(l,x,y+(i-(short.length-1)/2)*24,width,sz,'#f0f3fe'))}
 const details=document.createElement('button');details.type='button';details.className='resultDetails';details.textContent='Detalhes do resultado';details.title='Detalhes do recibo';details.setAttribute('aria-expanded','false');const note=document.createElement('div');note.className='resultNote';note.hidden=true;note.textContent=[data.elo,data.note].filter(Boolean).join(' · ');details.onclick=()=>{note.hidden=!note.hidden;details.setAttribute('aria-expanded',String(!note.hidden))};if(data.note){stage.append(details,note)}
 const shapes={winTitle:[0,0,917,210],loseTitle:[917,0,857,214],winFrame:[27,210,858,235],loseFrame:[897,216,866,227],winButton:[78,446,780,147],loseButton:[928,446,792,150],platform:[83,596,817,291],xp:[1020,606,264,266],mp:[1337,600,306,274]};
 const pose={M:{win:[0,0,630,623,482,517,.66],lose:[0,623,630,624,477,505,.65]},F:{win:[630,0,631,623,450,520,.66],lose:[630,623,631,624,473,504,.65]}};
 function sprite(k,x,y,w,h){c.drawImage(A.kit,...shapes[k],x,y,w,h)}
 function image(k,x,y,w,h){c.drawImage(A[k],x,y,w,h)}
 function round(x,y,w,h,r,fill,stroke,sw=2){c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=sw;c.stroke()}}
 function text(txt,x,y,sz,fill='#fff',weight=700,align='center',font='sans-serif'){c.fillStyle=fill;c.font=weight+' '+sz+'px '+font;c.textAlign=align;c.textBaseline='middle';c.fillText(txt,x,y)}
 function glow(x,y,r,col){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
 function frame(k,x,y,w,h){const [sx,sy,sw,sh]=shapes[k],v=44,d=33;for(let j=0;j<3;j++)for(let i=0;i<3;i++){const xx=[0,v,sw-v],yy=[0,v,sh-v],ww=[v,sw-2*v,v],hh=[v,sh-2*v,v],dx=[0,d,w-d],dy=[0,d,h-d],dw=[d,w-2*d,d],dh=[d,h-2*d,d];if(i===1&&j===1)continue;c.drawImage(A.kit,sx+xx[i],sy+yy[j],ww[i],hh[j],x+dx[i],y+dy[j],dw[i],dh[j])}}
 function bar(x,y,w,h,p,color){round(x,y,w,h,15,'#12203a','#3b587e',3);let g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,'#effdff');g.addColorStop(.3,color);g.addColorStop(1,'#172347');if(p>0)round(x+4,y+4,(w-8)*p,h-8,Math.min(12,(w-8)*p/2),g,color,2)}
 function reward(x,kind,label,val,col){let y=309,w=239,h=165;const gr=c.createLinearGradient(x,y,x,y+h);gr.addColorStop(0,'#10182c');gr.addColorStop(.74,'#0b1325');gr.addColorStop(1,col+'38');round(x,y,w,h,24,gr,col,2.5);glow(x+w/2,y+48,65,col+'29');if(kind==='ouro')image('ouro',x+81,y+10,76,76);else sprite(kind,x+77,y+3,84,83);text(val,x+w/2,y+111,Math.min(46,Math.floor(205/(String(val).length*.6))),col,900);text(label,x+w/2,y+146,24,'#fff',700)}
 const placement={
 Zephy:{scale:704/1320,x:57-135*704/1320,y:121-25*704/1320},
 Venex:{scale:.53,x:410-799.5*.53,y:668-909*.53},
 Ignarok:{scale:.57,x:410-722*.57,y:657-855*.57},
 Lithorn:{scale:.51,x:410-799.5*.51,y:657-950*.51},
 Cryon:{scale:.56,x:410-812*.56,y:657-857*.56}
 };
 function setMotion(t,win){let small=Math.sin(t*2.3);
 return {venexTail:(win?-2:3)+small*.7,venexClaw:(win?-.09:.07)+small*.035,ignarokTail:(win?.09:-.07)+small*.018,ignarokFlame:win?1.04:.83,ignarokJaw:win?.065:0,lithornArm:win?[-13+small*3,-20,8]:[2,5,0],cryonTrunk:win?[-12+small*3,-9]:[10+small,7]};
 }
 function paint(ms){let t=state.motion?Math.max(0,ms-started)/1000:0,win=state.win,accent=win?'#f3c455':'#a9c9ef';const count=i=>state.motion?1-Math.pow(1-Math.min(1,Math.max(0,(ms-started-i*125)/650)),3):1;const motion=setMotion(t,win);
  c.setTransform(cvs.width/W,0,0,cvs.height/H,0,0);c.clearRect(0,0,W,H);let scale=Math.max(W/A.fundo.width,H/A.fundo.height);c.drawImage(A.fundo,(W-A.fundo.width*scale)/2,(H-A.fundo.height*scale)/2,A.fundo.width*scale,A.fundo.height*scale);c.fillStyle='rgba(3,9,29,.79)';c.fillRect(0,0,W,H);let bg=c.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#07112688');bg.addColorStop(.6,'#07112610');bg.addColorStop(1,'#060c1ce0');c.fillStyle=bg;c.fillRect(0,0,W,H);glow(425,420,480,win?'#d6a0414e':'#3c8fea25');glow(1240,430,580,'#0a4c9829');
  if(win){for(let i=0;i<22;i++){let x=70+(i*137.13)%650,y=230+(i*91.89-t*(15+i%7)+40000)%430,r=2.3+(i%3);c.fillStyle='rgba(255,209,100,'+(.25+.25*Math.sin(t*1.7+i))+')';c.beginPath();c.ellipse(x,y,r*1.5,r,.6,0,Math.PI*2);c.fill()}}
  sprite(win?'winTitle':'loseTitle',397,0,1035,204);c.save();c.shadowColor=win?'#c07a06':'#07121f';c.shadowBlur=10;c.shadowOffsetY=4;let tg=c.createLinearGradient(0,45,0,147);tg.addColorStop(0,win?'#fff5aa':'#fff');tg.addColorStop(.6,win?'#ffb629':'#d6e6f8');tg.addColorStop(1,win?'#ae5c0a':'#8090ac');text(win?'VITÓRIA':'DERROTA',915,97,90,tg,900,'center','Georgia');c.restore();fit(data.reason,915,203,1100,34,win?'#fff2ab':'#f1f4ff');
  sprite('platform',66,614,690,246);c.save();c.translate(410,state.mount==='Venex'?667:660);c.scale(1,.13);glow(0,0,state.mount==='Zephy'?175:224,state.mount==='Zephy'?'#06102266':'#061022aa');c.restore();image('elemento',350,723,120,120);
  m.clearRect(0,0,mt.width,mt.height);let n=state.mount,p=placement[n];runtime.draw(n,m,{mode:n==='Zephy'&&win?'fly':'idle',time:t,gender:state.gender,amplitude:win?1:.48,power:0,showFX:true,demoProjectile:false,presentation:{motion,drawPilot}});
 if(n==='Zephy'){c.drawImage(mt,135,25,1320,980,57,121+(win?0:13),704,704*980/1320)}
 else {c.save();c.scale(p.scale,p.scale);c.drawImage(mt,p.x/p.scale,(p.y+(n==='Lithorn'?(win?16:-6):0))/p.scale);c.restore()}
  c.save();c.shadowColor='#001124';c.shadowBlur=20;round(777,252,900,530,30,'#071426ed');c.restore();frame(win?'winFrame':'loseFrame',774,245,905,539);round(945,226,565,55,11,'#101e36',accent,2);text(data.kind==='confirmed'?'RECOMPENSAS RECEBIDAS':data.kind==='none'?'SEM RECOMPENSAS':data.kind==='pending'?'AGUARDANDO RECIBO':'CRÉDITO NÃO CONFIRMADO',1228,254,28,'#f4f7ff',900);
  const amount=(k,i)=>data.kind==='confirmed'?signed(Math.round(data.amounts[k]*count(i))):data.kind==='none'?'+0':'—';
  reward(858,'ouro','Ouro',amount('coins',0),'#ffca5f');reward(1123,'xp','XP',amount('xp',1),'#45cfff');reward(1388,'mp','MP',amount('mp',2),'#cf99ff');
  round(813,492,820,151,23,'#0a152b',win?'#a88940':'#425d82',2);
  const rows=[['xp','Experiência (XP)',data.progress?.xp,'#23c9f8',500],['mp','Maestria '+data.mount+' (MP)',data.progress?.mp,'#a86ff5',572]];
  for(const [key,label,pr,col,y] of rows){sprite(key,853,y,66,60);text(label,941,y+15,23,'#eaf3ff',700,'left');if(pr){bar(941,y+36,646,25,pr.p,col);text(pr.label,1264,y+48,19,'#fff',800)}else{text(data.kind==='none'?'Sem progresso nesta partida':'Progresso não informado',941,y+46,22,'#b7c8e2',700,'left')}}
  image('elo',857,653,43,43);fit(data.elo||(data.kind==='none'?'ELO inalterado':'ELO não informado'),1070,672,340,24,'#f0f3fe');
  lines(data.note||'',1440,665,345,21,2);if(data.note)text('Ver detalhes',1440,701,18,'#bcd6fa',700);
  if(data.local){sprite(win?'winButton':'loseButton',826,715,390,105);text('JOGAR NOVAMENTE',1021,769,22,win?'#241605':'#fff',900);sprite(win?'winButton':'loseButton',1230,715,390,105);text('SAIR',1425,769,24,win?'#241605':'#fff',900)}
  else{sprite(win?'winButton':'loseButton',920,714,600,120);text('VOLTAR AO LOBBY',1220,775,31,win?'#241605':'#fff',900);}

 }

 function resize(){if(active!==r)return;const w=Math.min(root.clientWidth,root.clientHeight*W/H);if(w<=0)return;stage.style.width=w+'px';stage.style.height=w*H/W+'px';const px=Math.min(W,Math.round(w*Math.min(global.devicePixelRatio||1,2)));if(cvs.width!==px||cvs.height!==Math.round(px*H/W)){cvs.width=Math.max(1,px);cvs.height=Math.max(1,Math.round(px*H/W))}paint(performance.now())}
 function fail(e){if(active!==r)return;console.warn('Resultado modular indisponível; interface original preservada.',e);hide()}
 Promise.all([actions.runtime(),...Object.entries(paths).map(async ([k,p])=>{A[k]=await img(p)})]).then(([rt])=>{
  if(active!==r)return;if(!rt)throw new Error('Montaria indisponível');runtime=rt;started=performance.now();
  root.hidden=false;resize();host.classList.add('resultModular');actions.onReady?.();
  if(typeof ResizeObserver==='function'){r.resize=new ResizeObserver(()=>{try{resize()}catch(e){fail(e)}});r.resize.observe(root)}
  let last=0;function frame(now){if(active!==r)return;if(root.isConnected===false||!host.classList.contains('resultModular')){hide();return}if(!document.hidden&&state.motion&&(!root.getClientRects||root.getClientRects().length)&&now-last>=1000/24){try{paint(now);last=now}catch(e){fail(e);return}}r.raf=requestAnimationFrame(frame)}
  if(state.motion)r.raf=requestAnimationFrame(frame)
 }).catch(fail)
}
global.RiderResult={show,hide};
})(window);
