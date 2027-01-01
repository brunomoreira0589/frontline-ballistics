/* Frontline: Ballistics — COM04D-VE01. Visual-only renderer. No game state, network, timers or physics. */
(function(root){
  'use strict';
  const TAU=Math.PI*2,cap=240, particles=Array.from({length:cap},()=>({end:0})),
    events=Array.from({length:24},()=>({end:0})),registry=Object.create(null);
  let trailClock=new WeakMap(),flightPaths=new WeakMap();
  let cursor=0,eventCursor=0,sprites=null,quality=1,seed=0x3cd480a7;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=u=>1-Math.pow(1-clamp(u,0,1),3);
  function random(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296}
  function scope(g,draw){g.save();try{return draw()}finally{g.restore()}}
  // GFX01: illustrated atlas; preloaded once. The COM04B procedural layer is a safe fallback.
  const assetDir='imagens/vfx/cryon/',assetQuery='?v=COM04B-GFX01';
  const cells=Object.freeze({
    normal:[2,0,238,232],special:[3,0,238,220],
    splash0:[0,1,238,171],splash1:[1,1,238,177],splash2:[2,1,238,187],splash3:[3,1,238,152],
    charge:[0,2,238,224],wave:[1,2,238,133],slow:[2,2,238,82],drop:[3,2,168,238]
  });
  function loadArt(file,w,h,dir=assetDir,query=assetQuery){
    const a={url:dir+file+query,img:null,ready:false};
    if(typeof root.Image!=='function')return a;
    try{const img=a.img=new root.Image();img.onload=()=>{a.ready=img.naturalWidth===w&&img.naturalHeight===h};img.onerror=()=>{a.ready=false};img.src=a.url;
      if(img.complete&&img.naturalWidth===w&&img.naturalHeight===h)a.ready=true
    }catch(_){a.ready=false}
    return a;
  }
  const illustration=loadArt('atlas.webp',1024,768),icons={normal:loadArt('ic_normal.png',192,192),special:loadArt('ic_special.png',192,192)};
  // COM04C — independent fire atlas, no change to Cryon assets or renderer.
  const fireDir='imagens/vfx/ignarok/',fireQuery='?v=COM04C',
    fireArt=loadArt('atlas.webp',1024,768,fireDir,fireQuery),
    fireIcons={normal:loadArt('ic_normal.png',192,192,fireDir,fireQuery),special:loadArt('ic_special.png',192,192,fireDir,fireQuery)},
    fireCells=Object.freeze({normal:[2,0,238,188],special:[3,0,238,226],splash0:[0,1,238,153],splash1:[1,1,238,166],splash2:[2,1,238,176],splash3:[3,1,238,144],charge:[0,2,238,231],muzzle:[1,2,238,123],smoke:[2,2,238,117],ember:[3,2,196,238]});
  function firePaint(g,key,x,y,width,anchorY=.5){
    const c=fireCells[key];if(!fireArt.ready||!c||width<=0)return false;
    const [col,row,sw,sh]=c,h=width*sh/sw,sx=col*256+Math.floor((256-sw)/2),sy=row*256+Math.floor((256-sh)/2);
    g.drawImage(fireArt.img,sx,sy,sw,sh,x-width/2,y-h*anchorY,width,h);return true;
  }
  function paint(g,key,x,y,width,anchorY=.5){
    const c=cells[key];if(!illustration.ready||!c||width<=0)return false;
    const [col,row,sw,sh]=c,h=width*sh/sw,sx=col*256+Math.floor((256-sw)/2),sy=row*256+Math.floor((256-sh)/2);
    g.drawImage(illustration.img,sx,sy,sw,sh,x-width/2,y-h*anchorY,width,h);return true;
  }
  function artImpact(g,e,u){
    // Common contact baseline; four hand-painted phases, softly cross-faded.
    const q=Math.min(3,u*4.35),i=Math.floor(q),f=i===3?0:clamp((q-i-.76)/.24,0,1),sc=e.scale,base=[30,55,70,76],
      alpha=u<.70?1:Math.max(0,(1-u)/.30);
    const target=e.type==='target',y=target?e.y:e.y+5*sc,anchor=target?.5:1;
    g.globalAlpha=alpha*(1-f);paint(g,'splash'+i,e.x,y,base[i]*sc,anchor);
    if(i<3&&f>0){g.globalAlpha=alpha*f;paint(g,'splash'+(i+1),e.x,y,base[i+1]*sc,anchor)}
  }
  const palette={foam:'#dfffff',body:'#1ac9e2',dark:'#07518c',deep:'#092e63',cyan:'#71edfb'};
  function surface(w,h){
    const c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');
    c.width=w;c.height=h;return c;
  }
  function texture(size,paint){const c=surface(size,size),g=c.getContext('2d');paint(g,size/2);return c}
  function init(){
    if(sprites)return sprites;
    const orb=texture(96,(g,r)=>{
      const gr=g.createRadialGradient(r*.76,r*.62,2,r,r,38);
      gr.addColorStop(0,'#edffff');gr.addColorStop(.22,'#72f4fc');gr.addColorStop(.43,'#1bbedb');gr.addColorStop(.74,'#1675b4');gr.addColorStop(.92,'#07467f');gr.addColorStop(1,'#12375c');
      g.fillStyle=gr;g.beginPath();g.arc(r,r,38,0,TAU);g.fill();g.strokeStyle='#9dfbff';g.lineWidth=2;g.stroke();
      g.strokeStyle='rgba(210,255,255,.82)';g.lineWidth=5;g.lineCap='round';g.beginPath();g.arc(r,r,30,3.5,4.8);g.stroke();
      g.strokeStyle='#31d3f1';g.lineWidth=4;g.beginPath();g.ellipse(r,r,29,15,-.5,.15,2.7);g.stroke();
      g.strokeStyle='#0a588b';g.lineWidth=3;g.beginPath();g.ellipse(r+3,r+6,27,13,-.5,-.2,2.4);g.stroke();
      g.fillStyle='#f5ffff';g.beginPath();g.ellipse(r-14,r-17,6,3,-.7,0,TAU);g.fill();g.beginPath();g.arc(r-20,r-9,2.3,0,TAU);g.fill();
      g.strokeStyle='rgba(232,255,255,.8)';g.lineWidth=1.5;g.beginPath();g.ellipse(r+12,r+8,7,9,.5,0,TAU);g.stroke();
    });
    const mist=texture(64,(g,r)=>{const grad=g.createRadialGradient(r,r,0,r,r,r);
      grad.addColorStop(0,'rgba(170,248,255,.8)');grad.addColorStop(.35,'rgba(52,197,237,.45)');grad.addColorStop(1,'rgba(13,117,203,0)');
      g.fillStyle=grad;g.fillRect(0,0,64,64)});
    const drop=texture(32,(g,r)=>{const grad=g.createLinearGradient(4,5,28,26);grad.addColorStop(0,'#f3ffff');grad.addColorStop(.3,'#7af3ff');grad.addColorStop(.72,'#15aed8');grad.addColorStop(1,'#0e548e');
      g.translate(r,r);g.fillStyle=grad;g.beginPath();g.moveTo(0,-14);g.bezierCurveTo(-5,-5,-10,2,-8,7);g.bezierCurveTo(-6,15,7,15,9,6);g.bezierCurveTo(10,0,4,-8,0,-14);g.fill();g.strokeStyle='#bbfaff';g.lineWidth=1;g.stroke();g.fillStyle='#fff';g.beginPath();g.ellipse(-3,0,2,4,.3,0,TAU);g.fill()});
    sprites={orb,mist,drop};return sprites;
  }
  function dot(now,x,y,vx,vy,size,dur,kind,gravity){
    const p=particles[cursor++%cap];p.start=now;p.end=now+dur;p.x=x;p.y=y;p.vx=vx;p.vy=vy;p.size=size;p.kind=kind;p.gravity=gravity;p.rot=random()*TAU;
  }
  function burst(now,x,y,count,speed,size,duration,dir=0,mode='splash'){
    count=Math.max(2,Math.round(count*quality));
    for(let i=0;i<count;i++){
      const a=mode==='spray'?(-Math.PI/2+(random()-.5)*1.65):(mode==='jet'?(dir>0?0:Math.PI)+(random()-.5)*1.0:random()*TAU);
      const v=speed*(.45+random()*.8);
      dot(now,x+(random()-.5)*5,y+(random()-.5)*5,Math.cos(a)*v,Math.sin(a)*v,size*(.6+random()*.7),duration*(.65+random()*.35),i%4===0?'mist':'drop',mode==='jet'?45:95);
    }
  }
  // Presentation only: keep every accent anchored to the original world-space event.
  const elementalLight={Cryon:'#69e6ff',Ignarok:'#ff993d',Zephy:'#b4caff',Lithorn:'#e5bb78',Venex:'#9aee64'};
  const lightSprites=Object.create(null);
  function lightSprite(name){
    if(!lightSprites[name])lightSprites[name]=texture(96,(g,r)=>{
      const gradient=g.createRadialGradient(r,r,0,r,r,r);
      gradient.addColorStop(0,'#fff');gradient.addColorStop(.23,elementalLight[name]);
      gradient.addColorStop(1,'transparent');g.fillStyle=gradient;g.fillRect(0,0,96,96);
    });return lightSprites[name];
  }
  function pulse(now,type,x,y,dur,scale=1,dir=1,distance=0,profile='Cryon'){
    const accent=(type==='target'||type==='splash')&&scale>=.78;
    const e=events[eventCursor++%events.length];Object.assign(e,{start:now,end:now+dur,type,x,y,scale:scale*(accent?1.30:type==='launch'?1.16:1),dir,distance,profile,accent,seed:random()*TAU});
  }
  function renderAccent(g,e,now){
    if(!e.accent||!elementalLight[e.profile])return;
    const age=now-e.start,u=clamp(age/220,0,1);if(u>=1)return;
    scope(g,()=>{const r=(10+ease(u)*22)*Math.min(1.65,e.scale);
      g.globalAlpha=.48*(1-u)*(1-u);g.drawImage(lightSprite(e.profile),e.x-r,e.y-r,r*2,r*2);
      const q=(8+ease(u)*24)*Math.min(1.65,e.scale);
      if(e.profile==='Cryon'||e.profile==='Lithorn')ring(g,e.x,e.y,q,e.type==='splash'?q*.40:q*.78,1.6*(1-u)+.5,.32*(1-u),elementalLight[e.profile]);
    });
  }
  function flightRibbon(g,p,now){
    const name=p.actualHero||p.hero,color=elementalLight[name];
    const x=Number.isFinite(p.rx)?p.rx:p.x,y=Number.isFinite(p.ry)?p.ry:p.y;
    if(!color||![now,x,y].every(Number.isFinite))return;
    let pts=flightPaths.get(p);if(!pts){pts=[];flightPaths.set(p,pts)}
    const last=pts[pts.length-1];
    if(last&&(now<last.t||Math.hypot(x-last.x,y-last.y)>120))pts.length=0;
    while(pts.length&&now-pts[0].t>190)pts.shift();
    const tail=pts[pts.length-1];if(!tail||now-tail.t>=20||Math.hypot(x-tail.x,y-tail.y)>13)pts.push({x,y,t:now});
    if(pts.length>10)pts.shift();
    if(pts.length<2)return;
    scope(g,()=>{g.lineCap='round';g.strokeStyle=color;
      for(let i=1;i<=pts.length;i++){const a=pts[i-1],b=i<pts.length?pts[i]:{x,y,t:now};const f=clamp(1-(now-a.t)/190,0,1);
        if(f<=0)continue;g.globalAlpha=f*.48;g.lineWidth=(p.attack==='special'?7:4.5)*f+1;
        g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
      }
    });
  }
  function ring(g,x,y,rx,ry,width,alpha,color=palette.foam){
    if(rx<=0||ry<=0||alpha<=0)return;g.globalAlpha=clamp(alpha,0,1);g.strokeStyle=color;g.lineWidth=width;
    g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.stroke();
  }
  function waterOrb(g,p,now){
    const s=init(),special=p.attack==='special',r=special?15:10.5,x=Number.isFinite(p.rx)?p.rx:p.x,y=Number.isFinite(p.ry)?p.ry:p.y;
    if(!Number.isFinite(x)||!Number.isFinite(y))return;
    scope(g,()=>{g.translate(x,y);g.rotate(Math.atan2(p.vy||0,p.vx||0));
      g.globalAlpha=.35;g.drawImage(s.mist,-r*3,-r*2,r*4,r*4);
      if(illustration.ready){
        g.globalAlpha=1;g.rotate(Math.sin(now*.006)*.14);
        paint(g,special?'special':'normal',0,0,special?39:27);return;
      }
      // Flowing curved tail, distinct from a stone or lightning plasma.
      const w=now*.019;g.globalAlpha=.88;g.lineCap='round';
      for(let i=0;i<(special?3:2);i++){const yy=(i-(special?1:.5))*r*.55,ex=-r*(2.6+i*.38);
        g.strokeStyle=i%2?'#9ef8ff':'#049cce';g.lineWidth=(special?3:2)+i*.4;
        g.beginPath();g.moveTo(ex,yy+Math.sin(w+i)*r*.35);g.quadraticCurveTo(-r*1.65,yy-r*.45,-r*.50,yy*.22);g.stroke();}
      g.globalAlpha=1;g.save();try{g.rotate(now*.003);g.drawImage(s.orb,-r*1.26,-r*1.26,r*2.52,r*2.52)}finally{g.restore()}
      if(special){g.strokeStyle='#d7ffff';g.lineWidth=1.7;g.globalAlpha=.85;g.beginPath();g.ellipse(0,0,r*1.05,r*.67,.65+w*.16,0,Math.PI*1.65);g.stroke();
        g.strokeStyle='#23dff7';g.beginPath();g.ellipse(0,0,r*1.23,r*.82,-.55-w*.1,Math.PI*.3,Math.PI*1.6);g.stroke();}
    });
  }
  const water={
    launch(p,now){const sp=p.attack==='special',dir=Math.atan2(p.vy||0,p.vx||0);pulse(now,'launch',p.x,p.y,sp?360:240,sp?1.35:.8,dir);
      burst(now,p.x,p.y,sp?20:11,sp?135:88,sp?8:5,360,Math.cos(dir)>=0?1:-1,'jet')},
    trail(p,now){const last=trailClock.get(p);if(last!==undefined&&now-last<Math.round(1000/(30*quality)))return;trailClock.set(p,now);
      const x=Number.isFinite(p.rx)?p.rx:p.x,y=Number.isFinite(p.ry)?p.ry:p.y,sp=p.attack==='special',m=Math.hypot(p.vx||0,p.vy||0)||1,ux=(p.vx||0)/m,uy=(p.vy||0)/m;
      const n=sp?4:2;for(let i=0;i<n;i++){const j=(random()-.5)*(sp?12:7),d=(sp?13:9)+random()*9;
        dot(now,x-ux*d-uy*j,y-uy*d+ux*j,-ux*(15+random()*24)+(random()-.5)*28,-uy*18+(random()-.5)*28,(sp?5.5:3.6)*(1+random()*.75),sp?420:300,i===0?'mist':'drop',55)}
    },
    projectile:waterOrb,
    impact(p,im,type,now){if(type==='outside'||!im)return;const sp=p.attack==='special',dir=Math.sign(p.vx)||p.dir||1;
      if(type==='character'){
        const center=im.visualCenter,cx=Number.isFinite(center?.x)?center.x:im.x,cy=Number.isFinite(center?.y)?center.y:im.y;
        // The main character impact is a single centered animation, +12% in linear visual scale.
        pulse(now,'target',cx,cy,sp?720:460,(sp?1.8:1)*1.12,dir);
        burst(now,cx,cy,sp?36:20,(sp?152:105)*1.08,(sp?8.5:6.2)*1.08,sp?790:510,dir,'splash');return
      }
      pulse(now,'splash',im.x,im.y,sp?720:460,sp?1.8:1,dir);
      burst(now,im.x,im.y,sp?36:20,sp?152:105,sp?8.5:6.2,sp?790:510,dir,'spray')},
    hit(x,y,now){pulse(now,'contact',x,y,300,.65);burst(now,x,y,7,70,4.6,340)},
    push(from,to,y,now){if(!Number.isFinite(from)||!Number.isFinite(to)||from===to)return;
      const dir=Math.sign(to-from);pulse(now,'wave',from,y,520,1,dir,Math.abs(to-from));burst(now,from,y-7,16,110,6,500,dir,'jet')},
    charge(g,x,y,dir,power,special,now){
      const u=clamp(power/100,0,1),r=(3+u*(special?12:8));if(u<=0)return;
      scope(g,()=>{g.translate(x,y);g.rotate(dir);g.globalAlpha=.5+.45*u;const s=init();g.drawImage(s.mist,-r*2.4,-r*2.4,r*4.8,r*4.8);
        if(illustration.ready){g.rotate(now*.005);paint(g,'charge',0,0,r*2.45);return}
        g.drawImage(s.orb,-r,-r,2*r,2*r);
        g.strokeStyle=palette.foam;g.lineWidth=1.3;g.beginPath();g.ellipse(0,0,r*1.5,r*.8,now*.006,0,TAU*.8);g.stroke();});
    },
    slow(g,x,y,now){
      scope(g,()=>{const k=.7+.3*Math.sin(now*.009);
        if(illustration.ready){g.globalAlpha=.65+.2*k;paint(g,'slow',x,y+3,46+3*k,.72);return}
        ring(g,x,y-2,21,5,2,.55+.22*k,'#2cbfe3');ring(g,x,y-7,16,4,1.2,.54,'#cfffff');
        for(let i=0;i<3;i++){const a=now*.004+i*TAU/3;g.globalAlpha=.62;g.drawImage(init().drop,x+Math.cos(a)*19-3,y-8-Math.sin(a)*5-4,6,8)}})
    },
    renderEvent(g,e,now){
      const u=clamp((now-e.start)/(e.end-e.start),0,1),v=ease(u),alpha=1-u,sc=e.scale;
      scope(g,()=>{
        if(illustration.ready){
          if(e.type==='launch'){
            g.translate(e.x,e.y);g.rotate(e.dir+u*.8);g.globalAlpha=alpha*.9;
            paint(g,'charge',0,0,(13+v*21)*sc);return;
          }
          if(e.type==='wave'){
            g.translate(e.x+e.dir*e.distance*v,e.y+5);g.scale(e.dir,1);g.globalAlpha=alpha*.95;
            paint(g,'wave',0,0,35+e.distance*v+18*v,.88);return;
          }
          if(e.type==='splash'||e.type==='target'){artImpact(g,e,u);return}
          if(e.type==='contact'){g.globalAlpha=alpha*.85;paint(g,'splash0',e.x,e.y+6,(18+v*22)*sc,.7);return}
        }
        if(e.type==='launch'){g.translate(e.x,e.y);g.rotate(e.dir);ring(g,-2,0,(5+v*13)*sc,(7+v*17)*sc,2.3,alpha,'#a9faff');g.globalAlpha=.7*alpha;g.drawImage(init().mist,-17*sc,-17*sc,34*sc,34*sc);return}
        if(e.type==='wave'){
          const W=21+e.distance*v+26*v,H=14+16*Math.sin(u*Math.PI);g.translate(e.x+e.dir*e.distance*v,e.y);g.scale(e.dir,1);
          g.globalAlpha=alpha*.9;const grad=g.createLinearGradient(0,-H,0,8);grad.addColorStop(0,'#bbfcff');grad.addColorStop(.23,'#47d9ee');grad.addColorStop(.65,'#149bce');grad.addColorStop(1,'#075588');g.fillStyle=grad;g.strokeStyle='#d8ffff';g.lineWidth=2.7;g.lineJoin='round';g.beginPath();g.moveTo(-W*.62,6);g.bezierCurveTo(-W*.4,-H*.15,-W*.05,-H*.9,W*.15,-H);
          g.quadraticCurveTo(W*.64,-H*1.13,W*.7,-H*.30);g.quadraticCurveTo(W*.4,-H*.60,W*.21,-H*.18);g.quadraticCurveTo(W*.6,-2,W*.65,7);g.closePath();g.fill();g.stroke();
          g.strokeStyle='#79f1ff';g.lineWidth=1.7;g.beginPath();g.moveTo(-W*.45,8);g.quadraticCurveTo(W*.12,-5,W*.68,7);g.stroke();return;
        }
        const R=(e.type==='contact'?13:29)*sc,rad=(5+v*R),ry=rad*((e.type==='contact'||e.type==='target')?.72:.42);
        ring(g,e.x,e.y,rad,ry,2.5*alpha+.6,.85*alpha,'#a3fbff');ring(g,e.x,e.y,rad*.7,ry*.7,1.5,.65*alpha,'#167fbb');
        if((e.type==='splash'||e.type==='target')&&u<.58){
          const s=Math.sin(Math.PI*u/.58),H=(7+22*s)*sc,wide=(7+v*17)*sc;
          g.translate(e.x,e.y+(e.type==='target'?H*.43:0));g.globalAlpha=(1-u/.58)*.95;const foam=g.createLinearGradient(0,-H,0,wide*.22);foam.addColorStop(0,'#b9ffff');foam.addColorStop(.22,'#50dfef');foam.addColorStop(.6,'#159ed0');foam.addColorStop(1,'#075c91');g.fillStyle=foam;g.strokeStyle='#deffff';g.lineWidth=1.9;g.lineJoin='round';
          // Curved crown of water; no tall square plume or fire.
          g.beginPath();g.moveTo(-wide,3);g.quadraticCurveTo(-wide*1.15,-H*.42,-wide*.85,-H*.95);g.quadraticCurveTo(-wide*.47,-H*.42,-wide*.27,-H*.55);
          g.quadraticCurveTo(0,-H*1.35,wide*.22,-H*.48);g.quadraticCurveTo(wide*.49,-H*.68,wide*.79,-H*.91);g.quadraticCurveTo(wide*1.14,-H*.37,wide,3);g.quadraticCurveTo(0,wide*.22,-wide,3);g.fill();g.stroke();
          g.strokeStyle='#b9fcff';g.lineCap='round';g.lineWidth=1.2;g.beginPath();g.moveTo(-wide*.71,-H*.42);g.quadraticCurveTo(-wide*.55,-H*.16,-wide*.32,0);g.moveTo(-wide*.08,-H*.72);g.quadraticCurveTo(wide*.08,-H*.43,wide*.08,-H*.2);g.moveTo(wide*.63,-H*.51);g.quadraticCurveTo(wide*.55,-H*.19,wide*.38,0);g.stroke();
        }
      });
    }
  };
  // New Ignarok profile. If the atlas is unavailable, all entry points fall through
  // to the existing Ignarok rendering (including the original explosion).
  function fireBurst(now,x,y,count,speed,size,life,mode,dir=1){
    count=Math.max(2,Math.round(count*quality));
    for(let i=0;i<count;i++){
      const ang=mode==='jet'?dir+(random()-.5)*1.1:mode==='ground'?-Math.PI/2+(random()-.5)*2.2:random()*TAU,v=speed*(.45+random()*.75),smoke=i%4===0;
      dot(now,x+(random()-.5)*5,y+(random()-.5)*5,Math.cos(ang)*v*(smoke?.32:1),Math.sin(ang)*v*(smoke?.32:1)-(smoke?21:0),size*(.6+random()*.75)*(smoke?2.6:1),life*(.65+random()*.35)*(smoke?1.35:1),smoke?'fireSmoke':'fireEmber',smoke?-5:110);
    }
  }
  function fireImpactArt(g,e,u){
    const q=Math.min(3,u*4.35),i=Math.floor(q),f=i===3?0:clamp((q-i-.76)/.24,0,1),sc=e.scale,base=[32,60,76,81],
      alpha=u<.70?1:Math.max(0,(1-u)/.30),target=e.type==='target',y=target?e.y:e.y+4*sc,anchor=target?.5:1;
    g.globalAlpha=alpha*(1-f);firePaint(g,'splash'+i,e.x,y,base[i]*sc,anchor);
    if(i<3&&f>0){g.globalAlpha=alpha*f;firePaint(g,'splash'+(i+1),e.x,y,base[i+1]*sc,anchor)}
  }
  const fire={
    ready:()=>fireArt.ready,
    launch(p,now){const sp=p.attack==='special',ang=Math.atan2(p.vy||0,p.vx||0);
      pulse(now,'launch',p.x,p.y,sp?320:220,sp?1.45:1,ang,0,'Ignarok');
      fireBurst(now,p.x,p.y,sp?16:9,sp?135:95,sp?5.5:4,440,'jet',ang);
    },
    trail(p,now){const last=trailClock.get(p);if(last!==undefined&&now-last<Math.round(1000/(30*quality)))return;trailClock.set(p,now);
      const x=Number.isFinite(p.rx)?p.rx:p.x,y=Number.isFinite(p.ry)?p.ry:p.y,sp=p.attack==='special',m=Math.hypot(p.vx||0,p.vy||0)||1,ux=(p.vx||0)/m,uy=(p.vy||0)/m;
      for(let i=0;i<(sp?4:2);i++){const j=(random()-.5)*(sp?13:8),d=(sp?15:10)+random()*9,smoke=i===0;
        dot(now,x-ux*d-uy*j,y-uy*d+ux*j,-ux*(12+random()*20)+(random()-.5)*18,-uy*14+(random()-.5)*18-(smoke?12:0),(smoke?(sp?14:10):(sp?5:3.8))*(.8+random()*.6),smoke?(sp?670:480):(sp?440:320),smoke?'fireSmoke':'fireEmber',smoke?-8:60)}
    },
    projectile(g,p,now){const sp=p.attack==='special',x=Number.isFinite(p.rx)?p.rx:p.x,y=Number.isFinite(p.ry)?p.ry:p.y;if(!Number.isFinite(x)||!Number.isFinite(y))return;
      scope(g,()=>{g.translate(x,y);g.rotate(Math.atan2(p.vy||0,p.vx||0)+(sp?Math.sin(now*.006)*.16:0));firePaint(g,sp?'special':'normal',0,0,sp?43:30)})
    },
    impact(p,im,type,now){if(type==='outside'||!im)return;const sp=p.attack==='special',direct=type==='character',center=direct?im.visualCenter:null,
      x=Number.isFinite(center?.x)?center.x:im.x,y=Number.isFinite(center?.y)?center.y:im.y;
      pulse(now,direct?'target':'splash',x,y,sp?850:530,(sp?1.8:1)*(direct?1.12:1),Math.sign(p.vx)||p.dir||1,0,'Ignarok');
      fireBurst(now,x,y,sp?40:22,sp?165:115,sp?7:4.5,sp?850:570,direct?'target':'ground');
    },
    hit(x,y,now){pulse(now,'contact',x,y,300,.65,1,0,'Ignarok');fireBurst(now,x,y,7,78,3.9,380,'target')},
    charge(g,x,y,dir,power,special,now){const u=clamp(power/100,0,1);if(u<=0)return;
      scope(g,()=>{g.translate(x,y);g.rotate(now*.004+dir);g.globalAlpha=.55+.45*u;firePaint(g,'charge',0,0,7+u*(special?29:21))})
    },
    renderEvent(g,e,now){const u=clamp((now-e.start)/(e.end-e.start),0,1),v=ease(u),alpha=1-u;
      scope(g,()=>{if(e.type==='launch'){g.translate(e.x,e.y);g.rotate(e.dir);g.globalAlpha=alpha;firePaint(g,'muzzle',8+v*5,0,(16+v*20)*e.scale);return}
        if(e.type==='contact'){g.globalAlpha=.9*alpha;firePaint(g,'splash0',e.x,e.y,(20+v*22)*e.scale);return}
        if(e.type==='splash'||e.type==='target')fireImpactArt(g,e,u)
      })
    }
  };
  // COM04D-ZE01: independent Zephy artwork. Rendering follows existing ray events.
  const lightningDir='imagens/vfx/zephy/',lightningQuery='?v=COM04D-ZE01',
    lightningArt=loadArt('atlas.webp',1024,768,lightningDir,lightningQuery),
    lightningIcons={normal:loadArt('ic_normal.png',192,192,lightningDir,lightningQuery),special:loadArt('ic_special.png',192,192,lightningDir,lightningQuery)},
    lightningCells=Object.freeze({"normal":[2,0,238,126],"special":[3,0,238,191],"splash0":[0,1,238,165],"splash1":[1,1,238,170],"splash2":[2,1,238,186],"splash3":[3,1,238,119],"charge":[0,2,237,238],"cloud":[1,2,238,114],"bolt":[2,2,114,238],"spark":[3,2,238,229]});
  function lightningRegion(key){
    const c=lightningCells[key];if(!lightningArt.ready||!c)return null;
    const [col,row,sw,sh]=c;return [col*256+Math.floor((256-sw)/2),row*256+Math.floor((256-sh)/2),sw,sh];
  }
  function lightningPaint(g,key,x,y,width,anchorY=.5){
    const c=lightningRegion(key);if(!c||width<=0)return false;
    const h=width*c[3]/c[2];g.drawImage(lightningArt.img,...c,x-width/2,y-h*anchorY,width,h);return true;
  }
  function electricBurst(now,x,y,count,speed,size,life,mode,dir=0){
    count=Math.max(2,Math.round(count*quality));
    for(let i=0;i<count;i++){
      const a=mode==='jet'?dir+(random()-.5)*1.4:mode==='ground'?-Math.PI/2+(random()-.5)*2.4:random()*TAU,v=speed*(.45+random()*.75);
      dot(now,x+(random()-.5)*5,y+(random()-.5)*5,Math.cos(a)*v,Math.sin(a)*v,size*(.65+random()*.65),life*(.65+random()*.35),'lightningSpark',45);
    }
  }
  function electricContact(now,x,y,direct,scale=1){
    pulse(now,direct?'target':'splash',x,y,direct?420:360,scale*(direct?1.12:1),1,0,'Zephy');
    electricBurst(now,x,y,direct?14:10,85,5,370,direct?'target':'ground');
  }
  const lightning={
    ready:()=>lightningArt.ready,
    launch(p,now){const sp=p.attack==='special',a=Math.atan2(p.vy||0,p.vx||0);
      pulse(now,'launch',p.x,p.y,sp?270:200,sp?1.38:1,a,0,'Zephy');
      electricBurst(now,p.x,p.y,sp?12:8,100,4,280,'jet',a);
    },
    trail(p,now){const last=trailClock.get(p);if(last!==undefined&&now-last<Math.round(1000/(30*quality)))return;trailClock.set(p,now);
      const x=Number.isFinite(p.rx)?p.rx:p.x,y=Number.isFinite(p.ry)?p.ry:p.y,sp=p.attack==='special',m=Math.hypot(p.vx||0,p.vy||0)||1,ux=(p.vx||0)/m,uy=(p.vy||0)/m;
      for(let i=0;i<(sp?3:2);i++){const j=(random()-.5)*(sp?12:7),d=(sp?14:10)+random()*10;
        dot(now,x-ux*d-uy*j,y-uy*d+ux*j,-ux*(16+random()*25)+(random()-.5)*23,-uy*16+(random()-.5)*22,(sp?6:4)*(1+random()*.5),sp?330:230,'lightningSpark',24)}
    },
    projectile(g,p,now){const sp=p.attack==='special',x=Number.isFinite(p.rx)?p.rx:p.x,y=Number.isFinite(p.ry)?p.ry:p.y;if(!Number.isFinite(x)||!Number.isFinite(y))return;
      scope(g,()=>{g.translate(x,y);g.rotate(Math.atan2(p.vy||0,p.vx||0)+(sp?now*.002:0));lightningPaint(g,sp?'special':'normal',0,0,sp?38:31)})
    },
    impact(p,im,type,now){
      // The special projectile is only a locator; actual rays supply contact VFX.
      if(!im||type==='outside'||p.attack==='special')return;
      const direct=type==='character',c=direct?im.visualCenter:null;
      electricContact(now,Number.isFinite(c?.x)?c.x:im.x,Number.isFinite(c?.y)?c.y:im.y,direct);
    },
    hit(x,y,now){electricContact(now,x,y,true,.68)},
    rayImpact(x,y,now,single){electricContact(now,x,y,false,single?.78:1)},
    rayTarget(x,y,now){electricContact(now,x,y,true,1)},
    charge(g,x,y,dir,power,sp,now){const u=clamp(power/100,0,1);if(u<=0)return;
      scope(g,()=>{g.translate(x,y);g.rotate(now*.006+dir);g.globalAlpha=.6+.4*u;lightningPaint(g,'charge',0,0,8+u*(sp?29:21))})
    },
    stormMarker(g,x,y,u){scope(g,()=>{g.globalAlpha=.85*(1-u);lightningPaint(g,'charge',x,y,18+30*ease(u))})},
    stormCloud(g,x,y,width,alpha,lit){scope(g,()=>{g.globalAlpha=alpha;lightningPaint(g,'cloud',x,y,width);
      if(lit>0){g.globalAlpha=alpha*lit*.40;g.globalCompositeOperation='lighter';lightningPaint(g,'cloud',x,y,width)}
    })},
    stormBolt(g,x,top,bottom,u,variant){if(bottom<=top)return;
      const c=lightningRegion('bolt');if(!c)return;
      scope(g,()=>{g.translate(x,top);g.scale(variant%2?-1:1,1);
        const a=u<.42?1:Math.max(0,(1-u)/.58),width=32+7*Math.sin(Math.PI*u);
        g.globalAlpha=a;g.drawImage(lightningArt.img,...c,-width/2,0,width,bottom-top);
      })
    },
    renderEvent(g,e,now){const u=clamp((now-e.start)/(e.end-e.start),0,1),v=ease(u),alpha=1-u;
      scope(g,()=>{
        if(e.type==='launch'){g.translate(e.x,e.y);g.rotate(e.dir+u);g.globalAlpha=alpha;lightningPaint(g,'charge',0,0,(17+v*21)*e.scale);return}
        if(e.type==='splash'||e.type==='target'){
          const q=Math.min(3,u*4.35),i=Math.floor(q),f=i===3?0:clamp((q-i-.76)/.24,0,1),base=[32,52,68,72],target=e.type==='target',y=target?e.y:e.y+3*e.scale,anchor=target?.5:1,a=u<.68?1:(1-u)/.32;
          g.globalAlpha=a*(1-f);lightningPaint(g,'splash'+i,e.x,y,base[i]*e.scale,anchor);
          if(i<3&&f>0){g.globalAlpha=a*f;lightningPaint(g,'splash'+(i+1),e.x,y,base[i+1]*e.scale,anchor)}
        }
      })
    }
  };
  // COM04D-LI01: illustrated Lithorn kit; no terrain, collision or damage mutations.
  const earthDir='imagens/vfx/lithorn/',earthQuery='?v=COM04D-LI01',
    earthArt=loadArt('atlas.webp',1024,768,earthDir,earthQuery),
    earthIcons={normal:loadArt('ic_normal.png',192,192,earthDir,earthQuery),special:loadArt('ic_special.png',192,192,earthDir,earthQuery)},
    earthCells=Object.freeze({"normal":[2,0,238,121],"special":[3,0,238,202],"splash0":[0,1,238,136],"splash1":[1,1,238,144],"splash2":[2,1,238,163],"splash3":[3,1,238,99],"charge":[0,2,238,238],"quake":[1,2,238,96],"dust":[2,2,238,166],"rock":[3,2,218,238]});
  function earthPaint(g,key,x,y,width,anchorY=.5){
    const c=earthCells[key];if(!earthArt.ready||!c||width<=0)return false;
    const [col,row,sw,sh]=c,h=width*sh/sw,sx=col*256+Math.floor((256-sw)/2),sy=row*256+Math.floor((256-sh)/2);
    g.drawImage(earthArt.img,sx,sy,sw,sh,x-width/2,y-h*anchorY,width,h);return true;
  }
  function rockBurst(now,x,y,count,speed,size,life,mode,dir=0){
    count=Math.max(2,Math.round(count*quality));
    for(let i=0;i<count;i++){
      const a=mode==='jet'?dir+(random()-.5)*1.65:mode==='ground'?-Math.PI/2+(random()-.5)*2.5:random()*TAU,
        v=speed*(.45+random()*.8),dust=i%4===0;
      dot(now,x+(random()-.5)*6,y+(random()-.5)*5,Math.cos(a)*v*(dust?.38:1),Math.sin(a)*v*(dust?.30:1)-(dust?16:0),
        size*(.65+random()*.7)*(dust?3.0:1),life*(.65+random()*.35)*(dust?1.30:1),dust?'earthDust':'earthRock',dust?-4:125);
    }
  }
  function rockContact(now,x,y,direct,sp,scale=1){
    const sc=(sp?1.68:1)*scale*(direct?1.12:1);
    pulse(now,direct?'target':'splash',x,y,sp?850:510,sc,1,0,'Lithorn');
    // Ground contacts have a separate low, translucent shockwave; never draw fictitious terrain.
    if(sp&&!direct)pulse(now,'quake',x,y,980,1,1,0,'Lithorn');
    rockBurst(now,x,y,sp?32:17,sp?150:100,sp?7:4.8,sp?800:530,direct?'target':'ground');
  }
  const earth={
    ready:()=>earthArt.ready,
    launch(p,now){const sp=p.attack==='special',a=Math.atan2(p.vy||0,p.vx||0);
      pulse(now,'launch',p.x,p.y,sp?320:230,sp?1.40:1,a,0,'Lithorn');
      rockBurst(now,p.x,p.y,sp?13:8,90,4.2,340,'jet',a);
    },
    trail(p,now){const last=trailClock.get(p);if(last!==undefined&&now-last<Math.round(1000/(30*quality)))return;trailClock.set(p,now);
      const x=Number.isFinite(p.rx)?p.rx:p.x,y=Number.isFinite(p.ry)?p.ry:p.y,sp=p.attack==='special',m=Math.hypot(p.vx||0,p.vy||0)||1,ux=(p.vx||0)/m,uy=(p.vy||0)/m;
      for(let i=0;i<(sp?3:2);i++){const j=(random()-.5)*(sp?12:8),d=(sp?16:11)+random()*9,dust=i===0;
        dot(now,x-ux*d-uy*j,y-uy*d+ux*j,-ux*(13+random()*20)+(random()-.5)*20,-uy*12+(random()-.5)*20,
          (dust?(sp?13:9):(sp?5.8:4))*(.8+random()*.6),dust?(sp?650:440):(sp?460:320),dust?'earthDust':'earthRock',dust?-5:80)}
    },
    projectile(g,p,now){const sp=p.attack==='special',x=Number.isFinite(p.rx)?p.rx:p.x,y=Number.isFinite(p.ry)?p.ry:p.y;if(!Number.isFinite(x)||!Number.isFinite(y))return;
      scope(g,()=>{g.translate(x,y);g.rotate(Math.atan2(p.vy||0,p.vx||0)+(sp?Math.sin(now*.007)*.32:Math.sin(now*.009)*.16));earthPaint(g,sp?'special':'normal',0,0,sp?43:30)})
    },
    impact(p,im,type,now){if(!im||type==='outside')return;
      const direct=type==='character',c=direct?im.visualCenter:null;
      rockContact(now,Number.isFinite(c?.x)?c.x:im.x,Number.isFinite(c?.y)?c.y:im.y,direct,p.attack==='special');
    },
    hit(x,y,now){pulse(now,'target',x,y,340,.70,1,0,'Lithorn');rockBurst(now,x,y,8,70,4,370,'target')},
    charge(g,x,y,dir,power,sp,now){const u=clamp(power/100,0,1);if(u<=0)return;
      scope(g,()=>{g.translate(x,y);g.rotate(now*.003+dir);g.globalAlpha=.50+.50*u;earthPaint(g,'charge',0,0,8+u*(sp?32:22))})
    },
    renderEvent(g,e,now){const u=clamp((now-e.start)/(e.end-e.start),0,1),v=ease(u),alpha=1-u;
      scope(g,()=>{
        if(e.type==='launch'){g.translate(e.x,e.y);g.rotate(e.dir+u*.3);g.globalAlpha=alpha;earthPaint(g,'charge',0,0,(16+v*23)*e.scale);return}
        if(e.type==='quake'){g.globalAlpha=.75*Math.sin(Math.PI*Math.min(1,u*2.8))*(1-u)*.6+.40*(1-u);earthPaint(g,'quake',e.x,e.y+2,34+116*v,.5);return}
        if(e.type==='splash'||e.type==='target'){
          const q=Math.min(3,u*4.35),i=Math.floor(q),f=i===3?0:clamp((q-i-.76)/.24,0,1),base=[32,55,73,76],target=e.type==='target',
            y=target?e.y:e.y+3*e.scale,anchor=target?.5:1,a=u<.70?1:(1-u)/.30;
          g.globalAlpha=a*(1-f);earthPaint(g,'splash'+i,e.x,y,base[i]*e.scale,anchor);
          if(i<3&&f>0){g.globalAlpha=a*f;earthPaint(g,'splash'+(i+1),e.x,y,base[i+1]*e.scale,anchor)}
        }
      })
    }
  };
  // COM04D-VE01: original Venex artwork; poison rules and terrain are owned by game state.
  const venomDir='imagens/vfx/venex/',venomQuery='?v=COM04D-VE01',
    venomArt=loadArt('atlas.webp',1024,768,venomDir,venomQuery),
    venomIcons={normal:loadArt('ic_normal.png',192,192,venomDir,venomQuery),special:loadArt('ic_special.png',192,192,venomDir,venomQuery)},
    venomCells=Object.freeze({"normal":[2,0,238,103],"special":[3,0,238,199],"splash0":[0,1,238,150],"splash1":[1,1,238,147],"splash2":[2,1,238,173],"splash3":[3,1,238,117],"charge":[0,2,238,230],"wisp":[1,2,238,154],"drop":[2,2,150,238],"spark":[3,2,238,234]});
  function venomPaint(g,key,x,y,width,anchorY=.5){
    const c=venomCells[key];if(!venomArt.ready||!c||width<=0)return false;
    const [col,row,sw,sh]=c,h=width*sh/sw,sx=col*256+Math.floor((256-sw)/2),sy=row*256+Math.floor((256-sh)/2);
    g.drawImage(venomArt.img,sx,sy,sw,sh,x-width/2,y-h*anchorY,width,h);return true;
  }
  function venomBurst(now,x,y,count,speed,size,life,mode,dir=0){
    count=Math.max(2,Math.round(count*quality));
    for(let i=0;i<count;i++){
      const a=mode==='jet'?dir+(random()-.5)*1.5:mode==='ground'?-Math.PI/2+(random()-.5)*2.30:random()*TAU,v=speed*(.48+random()*.77),
        wisp=i%6===0,kind=wisp?'venomWisp':i%3===0?'venomSpark':'venomDrop';
      dot(now,x+(random()-.5)*5,y+(random()-.5)*5,Math.cos(a)*v*(wisp?.32:1),Math.sin(a)*v*(wisp?.28:1)-(wisp?13:0),
        size*(.65+random()*.65)*(wisp?2.15:1),life*(.65+random()*.35),kind,wisp?-3:88);
    }
  }
  function venomContact(now,x,y,direct,sp,scale=1){
    const sc=(sp?1.60:1)*scale*(direct?1.12:1);
    pulse(now,direct?'target':'splash',x,y,sp?690:460,sc,1,0,'Venex');
    venomBurst(now,x,y,sp?27:16,sp?132:100,sp?6.3:4.5,sp?620:440,direct?'target':'ground');
  }
  const venom={
    ready:()=>venomArt.ready,
    launch(p,now){const sp=p.attack==='special',a=Math.atan2(p.vy||0,p.vx||0);
      pulse(now,'launch',p.x,p.y,sp?285:225,sp?1.4:1,a,0,'Venex');
      venomBurst(now,p.x,p.y,sp?13:8,92,4.2,320,'jet',a);
    },
    trail(p,now){const last=trailClock.get(p);if(last!==undefined&&now-last<Math.round(1000/(30*quality)))return;trailClock.set(p,now);
      const x=Number.isFinite(p.rx)?p.rx:p.x,y=Number.isFinite(p.ry)?p.ry:p.y,sp=p.attack==='special',m=Math.hypot(p.vx||0,p.vy||0)||1,ux=(p.vx||0)/m,uy=(p.vy||0)/m;
      for(let i=0;i<(sp?3:2);i++){const j=(random()-.5)*(sp?10:7),d=(sp?15:10)+random()*9,wisp=i===0;
        dot(now,x-ux*d-uy*j,y-uy*d+ux*j,-ux*(13+random()*20)+(random()-.5)*20,-uy*14+(random()-.5)*20,
          (wisp?(sp?12:9):(sp?5.5:3.8))*(.8+random()*.6),wisp?(sp?390:300):(sp?400:280),
          wisp?'venomWisp':'venomDrop',wisp?-3:45)}
    },
    projectile(g,p,now){const sp=p.attack==='special',x=Number.isFinite(p.rx)?p.rx:p.x,y=Number.isFinite(p.ry)?p.ry:p.y;if(!Number.isFinite(x)||!Number.isFinite(y))return;
      scope(g,()=>{g.translate(x,y);g.rotate(Math.atan2(p.vy||0,p.vx||0)+(sp?Math.sin(now*.006)*.14:0));venomPaint(g,sp?'special':'normal',0,0,sp?42:30)})
    },
    impact(p,im,type,now){if(!im||type==='outside')return;
      const direct=type==='character',c=direct?im.visualCenter:null;
      venomContact(now,Number.isFinite(c?.x)?c.x:im.x,Number.isFinite(c?.y)?c.y:im.y,direct,p.attack==='special');
    },
    hit(x,y,now){pulse(now,'target',x,y,320,.68,1,0,'Venex');venomBurst(now,x,y,7,70,4,320,'target')},
    charge(g,x,y,dir,power,sp,now){const u=clamp(power/100,0,1);if(u<=0)return;
      scope(g,()=>{g.translate(x,y);g.rotate(now*.005+dir);g.globalAlpha=.52+.48*u;venomPaint(g,'charge',0,0,8+u*(sp?31:22))})
    },
    // Actual poison status is derived from poisonLeft by the caller. Only three small drops;
    // no new persistent cloud, timer, status counter, damage or gameplay effect.
    poisonStatus(g,x,y,w,h,now){
      if(![x,y,w,h,now].every(Number.isFinite)||w<=0||h<=0)return;
      scope(g,()=>{g.globalCompositeOperation='source-over';
        for(let i=0;i<3;i++){const u=(now*.0007+i/3)%1;g.globalAlpha=Math.sin(u*Math.PI)*.84;
          venomPaint(g,'drop',x+(i-1)*w*.26+Math.sin(now*.002+i)*3,y+h*(.47-u),Math.max(4.5,Math.min(9,w*.12)))}
      })
    },
    renderEvent(g,e,now){const u=clamp((now-e.start)/(e.end-e.start),0,1),v=ease(u),alpha=1-u;
      scope(g,()=>{
        if(e.type==='launch'){g.translate(e.x,e.y);g.rotate(e.dir+u*.5);g.globalAlpha=alpha;venomPaint(g,'charge',0,0,(17+v*20)*e.scale);return}
        if(e.type==='splash'||e.type==='target'){
          const q=Math.min(3,u*4.35),i=Math.floor(q),f=i===3?0:clamp((q-i-.76)/.24,0,1),base=[30,52,70,74],
            target=e.type==='target',y=target?e.y:e.y+3*e.scale,anchor=target?.5:1,a=u<.68?1:(1-u)/.32;
          g.globalAlpha=a*(1-f);venomPaint(g,'splash'+i,e.x,y,base[i]*e.scale,anchor);
          if(i<3&&f>0){g.globalAlpha=a*f;venomPaint(g,'splash'+(i+1),e.x,y,base[i+1]*e.scale,anchor)}
        }
      })
    }
  };
  function register(name,profile){if(!name||registry[name])throw Error('VFX profile already registered');registry[name]=Object.freeze(profile)}
  function activeProfile(name){const h=registry[name];return h&&(!h.ready||h.ready())?h:null}
  function profile(p){return p?activeProfile(p.actualHero||p.hero):null}
  function dispatch(method,p,...args){const h=profile(p),fn=h&&h[method];if(!fn)return false;fn(p,...args);return true}
  function draw(g,now){
    if(!g||!Number.isFinite(now))return;
    scope(g,()=>{for(const e of events)if(now>=e.start&&now<e.end){renderAccent(g,e,now);registry[e.profile]?.renderEvent?.(g,e,now)}
      const s=init();for(const p of particles)if(now>=p.start&&now<p.end){
        const u=(now-p.start)/(p.end-p.start),sec=(now-p.start)/1000,x=p.x+p.vx*sec,y=p.y+p.vy*sec+.5*p.gravity*sec*sec;
        if(p.kind==='venomWisp'||p.kind==='venomDrop'||p.kind==='venomSpark'){
          const wisp=p.kind==='venomWisp',spark=p.kind==='venomSpark';scope(g,()=>{g.globalAlpha=(1-u)*(wisp?.45:.90);g.translate(x,y);if(!wisp)g.rotate(spark?p.rot+sec*4:Math.atan2(p.vy+p.gravity*sec,p.vx)+Math.PI/2);venomPaint(g,wisp?'wisp':spark?'spark':'drop',0,0,p.size*(wisp?1+u*.9:1-u*.36))});continue;
        }
        if(p.kind==='earthDust'||p.kind==='earthRock'){
          const dust=p.kind==='earthDust';scope(g,()=>{g.globalAlpha=(1-u)*(dust?.58:.95);g.translate(x,y);if(!dust)g.rotate(p.rot+sec*4.4);earthPaint(g,dust?'dust':'rock',0,0,p.size*(dust?1+u*1.4:1-u*.26))});continue;
        }
        if(p.kind==='lightningSpark'){scope(g,()=>{g.globalAlpha=(1-u)*.92;g.translate(x,y);g.rotate(p.rot+sec*4);lightningPaint(g,'spark',0,0,p.size*(1-u*.4))});continue;}
        if(p.kind==='fireSmoke'||p.kind==='fireEmber'){
          const smoke=p.kind==='fireSmoke',size=p.size*(smoke?1+u*1.45:1-u*.5);
          scope(g,()=>{g.globalAlpha=(1-u)*(smoke?.52:.94);g.translate(x,y);if(!smoke)g.rotate(p.rot+sec*5);firePaint(g,smoke?'smoke':'ember',0,0,size)});continue;
        }
        const size=p.size*(p.kind==='mist'?1+u*1.7:1-u*.38);g.globalAlpha=(1-u)*(p.kind==='mist'?.48:.92);
        if(p.kind==='mist'){g.drawImage(s.mist,x-size,y-size,size*2,size*2);continue}
        scope(g,()=>{g.translate(x,y);g.rotate(Math.atan2(p.vy+p.gravity*sec,p.vx)+Math.PI/2);if(!paint(g,'drop',0,0,size*.72))g.drawImage(s.drop,-size*.5,-size*.5,size,size)});
      }});
  }
  register('Cryon',water);register('Ignarok',fire);register('Zephy',lightning);register('Lithorn',earth);register('Venex',venom);
  const api={version:'COM04D-VE01',register,has:name=>!!activeProfile(name),
    icon(name,kind){const a=name==='Cryon'?icons[kind]:name==='Ignarok'&&fireArt.ready?fireIcons[kind]:name==='Zephy'&&lightningArt.ready?lightningIcons[kind]:name==='Lithorn'&&earthArt.ready?earthIcons[kind]:name==='Venex'&&venomArt.ready?venomIcons[kind]:null;return a?.ready?a.url:null},
    artReady:(name='Cryon')=>name==='Cryon'?illustration.ready:name==='Ignarok'?fireArt.ready:name==='Zephy'?lightningArt.ready:name==='Lithorn'?earthArt.ready:name==='Venex'?venomArt.ready:false,
    setQuality(v){quality=clamp(Number(v)||1,.45,1)},
    launch:(p,now)=>dispatch('launch',p,now),trail:(p,now)=>dispatch('trail',p,now),projectile(g,p,now){const h=profile(p);if(!h?.projectile)return false;flightRibbon(g,p,now);h.projectile(g,p,now);return true},
    impact:(p,im,type,now)=>dispatch('impact',p,im,type,now),
    hit(name,x,y,now){const h=activeProfile(name);if(!h?.hit)return false;h.hit(x,y,now);return true},
    push(name,from,to,y,now){const h=activeProfile(name);if(!h?.push)return false;h.push(from,to,y,now);return true},
    charge(name,g,x,y,dir,power,sp,now){const h=activeProfile(name);if(!h?.charge)return false;if(power>0&&elementalLight[name])scope(g,()=>{const u=clamp(power/100,0,1),r=8+u*(sp?20:14);g.globalAlpha=.16+.23*u;g.drawImage(lightSprite(name),x-r,y-r,r*2,r*2)});h.charge(g,x,y,dir,power,sp,now);return true},
    slow(name,g,x,y,now){const h=activeProfile(name);if(!h?.slow)return false;h.slow(g,x,y,now);return true},
    rayImpact(name,...args){const h=activeProfile(name);if(!h?.rayImpact)return false;h.rayImpact(...args);return true},
    rayTarget(name,...args){const h=activeProfile(name);if(!h?.rayTarget)return false;h.rayTarget(...args);return true},
    stormMarker(name,...args){const h=activeProfile(name);if(!h?.stormMarker)return false;h.stormMarker(...args);return true},
    stormCloud(name,...args){const h=activeProfile(name);if(!h?.stormCloud)return false;h.stormCloud(...args);return true},
    stormBolt(name,...args){const h=activeProfile(name);if(!h?.stormBolt)return false;h.stormBolt(...args);return true},
    poisonStatus(name,...args){const h=activeProfile(name);if(!h?.poisonStatus)return false;h.poisonStatus(...args);return true},
    draw,reset(){for(const p of particles)p.end=0;for(const e of events)e.end=0;cursor=eventCursor=0;trailClock=new WeakMap();flightPaths=new WeakMap();seed=0x3cd480a7},
    stats(now){return {particles:particles.filter(p=>p.end>now).length,events:events.filter(p=>p.end>now).length,cap,eventCap:events.length}}
  };
  root.FrontlineVFX=Object.freeze(api);
})(globalThis);
