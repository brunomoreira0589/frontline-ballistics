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
    const iceShard=texture(40,(g,r)=>{g.translate(r,r);g.lineJoin='round';
      g.fillStyle='#398bc4';g.strokeStyle='#b5efff';g.lineWidth=1.2;g.beginPath();g.moveTo(-3,-18);g.lineTo(10,-4);g.lineTo(4,15);g.lineTo(-9,8);g.lineTo(-10,-8);g.closePath();g.fill();g.stroke();
      g.fillStyle='#e4fbff';g.beginPath();g.moveTo(-3,-18);g.lineTo(1,1);g.lineTo(-9,8);g.lineTo(-10,-8);g.closePath();g.fill();
      g.fillStyle='#83cfea';g.beginPath();g.moveTo(1,1);g.lineTo(10,-4);g.lineTo(4,15);g.lineTo(-9,8);g.closePath();g.fill();
    });
    sprites={orb,mist,drop,iceShard};return sprites;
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
  function pulse(now,type,x,y,dur,scale=1,dir=1,distance=0,profile='Cryon',special=false){
    const accent=(type==='target'||type==='splash')&&scale>=.78;
    const e=events[eventCursor++%events.length];Object.assign(e,{start:now,end:now+dur,type,x,y,scale:scale*(accent?1.30:type==='launch'?1.16:1),dir,distance,profile,accent,special,seed:random()*TAU});return e;
  }
  // Special impact silhouettes, using the approved elemental atlas and the existing event clock.
  // These layers do not create terrain, statuses, additional hits or persistent effects.
  function specialShape(g,e,now){
    if(!e.special||!e.accent)return;
    const u=clamp((now-e.start)/(e.end-e.start),0,1),v=ease(u),target=e.type==='target',
      y=e.y+(target?5:0),a=Math.sin(Math.PI*u),x=e.x;
    scope(g,()=>{
      if(e.profile==='Cryon'){
        // Broad, low waves sweep away from the same contact point.
        for(const side of [-1,1]){
          g.save();g.translate(x+side*(13+39*v),y-(target?3:0));g.scale(side,1);
          g.globalAlpha=.84*a;paint(g,'wave',0,0,36+23*v,target?.5:.85);g.restore();
        }
      }else if(e.profile==='Venex'){
        // A brief toxic bloom rises into separated wisps; no lasting poison indicator.
        for(let i=0;i<3;i++){
          const t=clamp((u-i*.06)/.94,0,1);if(t<=0||t>=1)continue;
          g.globalAlpha=.84*Math.sin(Math.PI*t);
          venomPaint(g,'wisp',x+(i-1)*(27+31*ease(t)),y-(target?14:8)-43*ease(t),35+26*t);
        }
      }else if(e.profile==='Lithorn'){
        // Dust rolls in two directions; ground-only quake remains a separate event.
        for(const side of [-1,1]){
          g.globalAlpha=.68*a;earthPaint(g,'dust',x+side*(18+45*v),y-(target?5:1),36+32*v,target?.5:.8);
          if(u<.68){
            g.save();g.translate(x+side*(12+36*v),y-22*Math.sin(Math.min(1,u/.68)*Math.PI));g.rotate(side*u*2);
            g.globalAlpha=.84*Math.sin(Math.PI*u/.68);earthPaint(g,'rock',0,0,17+8*(1-u));g.restore();
          }
        }
      }else if(e.profile==='Zephy'){
        // Short contact forks, not additional rays; the actual strike is rendered separately.
        g.lineCap='round';g.lineJoin='round';const r=18+25*v;
        for(const side of [-1,1]){
          const dx=side*r,dy=target?-r*.42:-r*.65;
          g.beginPath();g.moveTo(x,y);g.lineTo(x+dx*.36,y+dy*.64);g.lineTo(x+dx*.32,y+dy*.28);g.lineTo(x+dx,y+dy);
          g.globalAlpha=.68*a;g.strokeStyle='#48b5ff';g.lineWidth=5;g.stroke();
          g.globalAlpha=.92*a;g.strokeStyle='#f3fbff';g.lineWidth=1.6;g.stroke();
        }
      }
    });
  }
  function renderAccent(g,e,now){
    if(!e.accent||e.profile==='Ignarok'||!elementalLight[e.profile])return;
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
    if(name==='Ignarok'){
      // Taper the entire recorded path, instead of drawing disconnected repeated streaks.
      const sp=p.attack==='special',tail=pts[0],head=pts[pts.length-1],L=Math.hypot(head.x-tail.x,head.y-tail.y);
      if(L<2)return;
      scope(g,()=>{
        const n=pts.length,left=[],right=[],w=sp?9:5;
        for(let i=0;i<n;i++){
          const pt=pts[i],a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)],dx=b.x-a.x,dy=b.y-a.y,m=Math.hypot(dx,dy)||1;
          const f=clamp(1-(now-pt.t)/190,0,1),z=w*f*(.83+.17*Math.sin(now*.022+i*1.7));
          left.push([pt.x-dy/m*z,pt.y+dx/m*z]);right.push([pt.x+dy/m*z,pt.y-dx/m*z]);
        }
        const gr=g.createLinearGradient(tail.x,tail.y,head.x,head.y);
        gr.addColorStop(0,'rgba(164,47,15,0)');gr.addColorStop(.34,'rgba(255,79,12,.30)');gr.addColorStop(.75,'rgba(255,132,28,.78)');gr.addColorStop(1,'rgba(255,224,130,.88)');
        g.fillStyle=gr;g.beginPath();g.moveTo(...left[0]);for(const a of left.slice(1))g.lineTo(...a);for(const a of right.reverse())g.lineTo(...a);g.closePath();g.fill();
        g.strokeStyle='rgba(255,218,117,.75)';g.lineWidth=sp?2.4:1.4;g.lineCap='round';g.beginPath();const from=Math.max(0,n-4);g.moveTo(pts[from].x,pts[from].y);
        for(let i=from+1;i<n;i++)g.lineTo(pts[i].x,pts[i].y);g.stroke();
      });
      return;
    }
    scope(g,()=>{g.lineCap='round';g.strokeStyle=color;
      for(let i=1;i<=pts.length;i++){const a=pts[i-1],b=i<pts.length?pts[i]:{x,y,t:now};const f=clamp(1-(now-a.t)/190,0,1);
        if(f<=0)continue;const sp=p.attack==='special',dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1;
        g.globalAlpha=f*.48;g.lineWidth=(sp?7:4.5)*f+1;
        if(sp&&name==='Lithorn'){g.globalAlpha=f*.24;g.lineWidth=5*f;}
        if(sp&&name==='Venex'&&i%2===0)continue;
        g.beginPath();g.moveTo(a.x,a.y);
        if(sp&&name==='Zephy')g.lineTo((a.x+b.x)/2-dy/L*4*(i%2?1:-1),(a.y+b.y)/2+dx/L*4*(i%2?1:-1));
        g.lineTo(b.x,b.y);g.stroke();
        if(sp&&(name==='Cryon'||name==='Ignarok')){
          g.globalAlpha=f*.66;g.strokeStyle=name==='Cryon'?'#d6faff':'#ffe3a0';g.lineWidth=1.5*f+0.5;
          g.beginPath();g.moveTo(a.x-dy/L*3*f,a.y+dx/L*3*f);g.lineTo(b.x-dy/L*3*f,b.y+dx/L*3*f);g.stroke();g.strokeStyle=color;
        }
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
  function iceBurst(now,x,y,direct){
    const n=Math.max(4,Math.round(12*quality));
    for(let i=0;i<n;i++){
      const a=direct?random()*TAU:-Math.PI/2+(random()-.5)*2.5,v=65+random()*74;
      dot(now,x,y,Math.cos(a)*v,Math.sin(a)*v,14+random()*10,540+random()*180,'iceShard',150);
    }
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
        pulse(now,'target',cx,cy,sp?720:460,(sp?1.8:1)*1.12,dir,0,'Cryon',sp);
        burst(now,cx,cy,sp?36:20,(sp?152:105)*1.08,(sp?8.5:6.2)*1.08,sp?790:510,dir,'splash');if(sp)iceBurst(now,cx,cy,true);return
      }
      pulse(now,'splash',im.x,im.y,sp?720:460,sp?1.8:1,dir,0,'Cryon',sp);
      burst(now,im.x,im.y,sp?36:20,sp?152:105,sp?8.5:6.2,sp?790:510,dir,'spray');if(sp)iceBurst(now,im.x,im.y,false)},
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
  // Ignarok — a continuous fire choreography on the existing world clock.
  // All sizes, trails and lights are cosmetic. No additional impacts or gameplay timers.
  const fireGlow=Object.create(null);
  function fireLight(g,x,y,r,alpha,hot=false){
    if(alpha<=0||r<=0)return;
    const k=hot?'core':'halo';
    if(!fireGlow[k])fireGlow[k]=texture(128,(c,m)=>{
      const gr=c.createRadialGradient(m,m,0,m,m,m);
      gr.addColorStop(0,hot?'rgba(255,255,225,1)':'rgba(255,204,102,.85)');
      gr.addColorStop(.19,hot?'rgba(255,227,125,.98)':'rgba(255,151,39,.58)');
      gr.addColorStop(.46,'rgba(255,89,12,.25)');gr.addColorStop(1,'rgba(255,40,0,0)');
      c.fillStyle=gr;c.fillRect(0,0,128,128);
    });
    scope(g,()=>{g.globalAlpha=clamp(alpha,0,1);g.globalCompositeOperation=hot?'lighter':'source-over';g.drawImage(fireGlow[k],x-r,y-r,2*r,2*r)});
  }
  function flame(g,x,y,len,w,ang,phase,alpha){
    if(len<=0||w<=0||alpha<=0)return;
    scope(g,()=>{g.translate(x,y);g.rotate(ang);
      // A continuous tapered tongue with a warmer inner edge; bends rather than rotates a whole sprite.
      const bend=Math.sin(phase)*w*.85,sway=Math.cos(phase*.8)*w*.5;
      const gr=g.createLinearGradient(0,0,len,0);
      gr.addColorStop(0,'rgba(255,249,187,.94)');gr.addColorStop(.28,'#ffc34e');
      gr.addColorStop(.61,'rgba(255,104,22,.86)');gr.addColorStop(1,'rgba(203,43,11,0)');
      g.globalAlpha=alpha;g.fillStyle=gr;g.beginPath();g.moveTo(0,-w*.35);
      g.bezierCurveTo(len*.24,-w,len*.51,bend-w*.72,len,bend+sway);
      g.bezierCurveTo(len*.58,bend+w*.38,len*.24,w*.85,0,w*.35);g.closePath();g.fill();
      g.globalAlpha=alpha*.74;g.fillStyle='#fff4ab';g.beginPath();g.moveTo(0,-w*.13);
      g.quadraticCurveTo(len*.30,-w*.33,len*.53,bend*.57);g.quadraticCurveTo(len*.27,w*.30,0,w*.13);g.closePath();g.fill();
    });
  }
  function fireBurst(now,x,y,count,speed,size,life,mode,dir=1){
    count=Math.max(2,Math.round(count*quality));
    for(let i=0;i<count;i++){
      const a=mode==='jet'?dir+(random()-.5)*.86:mode==='ground'?-Math.PI/2+(random()-.5)*2.6:random()*TAU,
        v=speed*(.35+random()*.85),smoke=i%5===0;
      dot(now,x+(random()-.5)*5,y+(random()-.5)*5,Math.cos(a)*v*(smoke?.22:1),Math.sin(a)*v*(smoke?.24:1)-(smoke?26:0),
        size*(.5+random()*.8)*(smoke?3.7:1),life*(.65+random()*.35)*(smoke?1.22:1),smoke?'fireSmoke':'fireEmber',smoke?-5:85);
    }
  }
  function fireImpactArt(g,e,now){
    const age=now-e.start,sp=e.special,life=e.end-e.start,u=clamp(age/life,0,1),target=e.type==='target',x=e.x,y=e.y+(target?0:3),s=sp?1.45:1,
      fade=clamp((1-u)/.30,0,1),rise=ease(clamp(age/(sp?290:190),0,1)),hot=clamp(1-age/170,0,1);
    // Shadowy billows rise and cool behind the bright center; textured atlas, not opaque circles.
    for(let i=0;i<(sp?4:2);i++){
      const q=clamp((age-70-i*30)/(life-70-i*30),0,1);if(q<=0||q>=1)continue;
      g.globalAlpha=Math.sin(q*Math.PI)*.58;firePaint(g,'smoke',x+(i-(sp?1.5:.5))*19*s*ease(q),y-(target?4:13)-q*46*s,(25+q*48)*s,.65);
    }
    fireLight(g,x,y-10*s,(28+40*rise)*s,.56*fade);
    if(age<330){
      const q=clamp(age/330,0,1),r=(7+66*ease(q))*s;
      scope(g,()=>{g.translate(x,y);g.scale(1,target?.75:.35);
        g.globalAlpha=.36*(1-q);g.strokeStyle='#ff9630';g.lineWidth=3*(1-q)+.6;g.beginPath();g.arc(0,0,r,0,TAU);g.stroke();
        g.globalAlpha=.55*(1-q)*(1-q);g.strokeStyle='#fff2aa';g.lineWidth=1.5;g.beginPath();g.arc(0,0,r*.94,0,TAU);g.stroke();
      });
    }
    // Illustrated corona cross-fades throughout each neighboring frame, with continuous expansion.
    const peak=sp?300:200,tail=sp?740:510,q=age<peak?2*clamp(age/peak,0,1):2+clamp((age-peak)/(tail-peak),0,1),i=Math.floor(q),f=q-i,w=(29+65*rise)*s;
    const alpha=fade*(1-.24*u),anchor=target?.58:.91,cy=y-4*s*u;
    g.globalAlpha=alpha*(1-f);firePaint(g,'splash'+i,x,cy,w,anchor);
    if(i<3){g.globalAlpha=alpha*f;firePaint(g,'splash'+(i+1),x,cy,w,anchor)}
    // The special has a rolling crown of rising tongues, not separate miniature explosions.
    const n=sp?7:4;
    for(let j=0;j<n;j++){
      const delay=j%3*26,t=clamp((age-delay)/(sp?610:390),0,1);if(t<=0||t>=1)continue;
      const a=-Math.PI/2+(j-(n-1)/2)*(sp?.33:.42)+.13*Math.sin(age*.018+j),
        length=(11+(sp?36:25)*ease(t))*Math.sin(Math.PI*t)**.45,
        spread=Math.sin(a+Math.PI/2)*18*s*rise;
      scope(g,()=>{g.translate(x+spread,y-(target?3:5)*s);g.rotate(a);g.globalAlpha=.76*Math.sin(Math.PI*t);firePaint(g,'muzzle',length*.43*s,0,length*s*1.22,.5)});
    }
    if(hot>0){fireLight(g,x,y-4,(18+12*rise)*s,hot*.95,true);}
  }
  const fire={
    ready:()=>fireArt.ready,
    launch(p,now){const sp=p.attack==='special',ang=Math.atan2(p.vy||0,p.vx||0);
      pulse(now,'launch',p.x,p.y,sp?390:270,1,ang,0,'Ignarok',sp);
      fireBurst(now,p.x,p.y,sp?22:13,sp?146:108,sp?5.5:4,520,'jet',ang);
    },
    trail(p,now){const last=trailClock.get(p);if(last!==undefined&&now-last<Math.round(1000/(30*quality)))return;trailClock.set(p,now);
      const x=Number.isFinite(p.rx)?p.rx:p.x,y=Number.isFinite(p.ry)?p.ry:p.y,sp=p.attack==='special',m=Math.hypot(p.vx||0,p.vy||0)||1,ux=(p.vx||0)/m,uy=(p.vy||0)/m;
      for(let i=0;i<(sp?3:2);i++){const j=(random()-.5)*(sp?14:8),d=(sp?17:10)+random()*12,smoke=i===0;
        dot(now,x-ux*d-uy*j,y-uy*d+ux*j,-ux*(12+random()*25)+(random()-.5)*17,-uy*13+(random()-.5)*18-(smoke?9:0),(smoke?(sp?17:11):(sp?5:3.4))*(.8+random()*.6),smoke?(sp?780:520):(sp?520:360),smoke?'fireSmoke':'fireEmber',smoke?-12:45)}
    },
    projectile(g,p,now){const sp=p.attack==='special',x=Number.isFinite(p.rx)?p.rx:p.x,y=Number.isFinite(p.ry)?p.ry:p.y;if(!Number.isFinite(x)||!Number.isFinite(y))return;
      const a=Math.atan2(p.vy||0,p.vx||0),r=sp?19:12,t=now*.016;
      fireLight(g,x,y,sp?37:24,.6);
      scope(g,()=>{g.translate(x,y);g.rotate(a);
        for(let i=0;i<(sp?4:2);i++){
          const y=(i-(sp?1.5:.5))*r*.39;
          flame(g,-r*.33,y,r*(2.5+.45*Math.sin(t+i)),r*(sp?.46:.42),Math.PI+.16*Math.sin(t+i),t+i*1.8,.91);
        }
        g.globalAlpha=1;firePaint(g,sp?'special':'normal',0,0,(sp?43:30)*(1+.07*Math.sin(t)));
      });
      fireLight(g,x+Math.cos(a)*r*.31,y+Math.sin(a)*r*.31,r*.78,.74,true);
    },
    impact(p,im,type,now){if(type==='outside'||!im)return;const sp=p.attack==='special',direct=type==='character',center=direct?im.visualCenter:null,
      x=Number.isFinite(center?.x)?center.x:im.x,y=Number.isFinite(center?.y)?center.y:im.y;
      pulse(now,direct?'target':'splash',x,y,sp?1050:740,1,Math.sign(p.vx)||p.dir||1,0,'Ignarok',sp);
      fireBurst(now,x,y,sp?44:25,sp?168:120,sp?7:5,sp?1020:720,direct?'target':'ground');
    },
    hit(x,y,now){pulse(now,'contact',x,y,300,.65,1,0,'Ignarok');fireBurst(now,x,y,7,78,3.9,380,'target')},
    charge(g,x,y,dir,power,special,now){const u=clamp(power/100,0,1);if(u<=0)return;
      const r=(5+u*(special?15:10)),t=now*.007;
      fireLight(g,x,y,r*2.5,.4+.35*u);
      scope(g,()=>{g.translate(x,y);g.rotate(dir);
        for(let i=0;i<(special?3:2);i++){
          const a=t+i*TAU/(special?3:2);scope(g,()=>{g.rotate(a);g.globalAlpha=.65*u;firePaint(g,'muzzle',-r*.75,0,r*1.65)});
        }
        g.rotate(-t*.6);g.globalAlpha=.88;firePaint(g,'charge',0,0,r*2.0);
      });
      scope(g,()=>{g.translate(x,y);for(let i=0;i<(special?8:5);i++){
        const q=(now*.0016+i*.173)%1,a=i*2.399+now*.0025,rr=r*(2.0-1.75*q);
        g.globalAlpha=Math.sin(q*Math.PI)*u;g.fillStyle=i%2?'#ffaf49':'#fff0ab';g.beginPath();g.arc(Math.cos(a)*rr,Math.sin(a)*rr,.8+u*1.05,0,TAU);g.fill();
      }});
      fireLight(g,x,y,r*.8,.7*u,true);
    },
    renderEvent(g,e,now){const u=clamp((now-e.start)/(e.end-e.start),0,1),v=ease(u),alpha=1-u;
      scope(g,()=>{if(e.type==='launch'){
        const sp=e.special;fireLight(g,e.x,e.y,(12+18*v)*(sp?1.45:1),alpha*.9,true);
        g.translate(e.x,e.y);g.rotate(e.dir);g.globalAlpha=alpha;firePaint(g,'muzzle',10+v*10,0,(25+v*26)*(sp?1.35:1));
        for(let i=0;i<(sp?5:3);i++)flame(g,1,0,(18+v*32)*(sp?1.25:1),5+3*v,(i-(sp?2:1))*.24,now*.02+i,alpha*.83);return;
      }
      if(e.type==='contact'){g.globalAlpha=.9*alpha;firePaint(g,'splash0',e.x,e.y,20+v*22);return}
      if(e.type==='splash'||e.type==='target')fireImpactArt(g,e,now);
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
  function electricContact(now,x,y,direct,scale=1,special=false){
    pulse(now,direct?'target':'splash',x,y,special?390:direct?420:360,scale*(direct?1.12:1),1,0,'Zephy',special);
    electricBurst(now,x,y,special?18:direct?14:10,special?115:85,5,special?440:370,direct?'target':'ground');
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
    rayImpact(x,y,now,single){electricContact(now,x,y,false,single?.78:1,!single)},
    rayTarget(x,y,now){electricContact(now,x,y,true,1,true)},
    charge(g,x,y,dir,power,sp,now){const u=clamp(power/100,0,1);if(u<=0)return;
      scope(g,()=>{g.translate(x,y);g.rotate(now*.006+dir);g.globalAlpha=.6+.4*u;lightningPaint(g,'charge',0,0,8+u*(sp?29:21))})
    },
    stormMarker(g,x,y,u){scope(g,()=>{g.globalAlpha=.85*(1-u);lightningPaint(g,'charge',x,y,18+30*ease(u))})},
    stormCloud(g,x,y,width,alpha,lit){scope(g,()=>{g.globalAlpha=alpha;lightningPaint(g,'cloud',x,y,width);
      if(lit>0){g.globalAlpha=alpha*lit*.40;g.globalCompositeOperation='lighter';lightningPaint(g,'cloud',x,y,width)}
    })},
    stormBolt(g,x,top,bottom,u,variant,branches,special=false){if(bottom<=top)return;
      const c=lightningRegion('bolt');if(!c)return;
      scope(g,()=>{g.translate(x,top);g.scale(variant%2?-1:1,1);
        const a=u<.42?1:Math.max(0,(1-u)/.58),width=32+7*Math.sin(Math.PI*u);
        g.globalAlpha=a;g.drawImage(lightningArt.img,...c,-width/2,0,width,bottom-top);
      });
      if(special&&Array.isArray(branches))scope(g,()=>{
        const alpha=clamp(1-u,0,1);g.lineCap='round';g.lineJoin='round';
        for(const branch of branches.slice(0,2)){
          if(!Array.isArray(branch)||branch.length<2)continue;
          const anchor=branch[0],shift=clamp(anchor[0]-x,-6,6)+x-anchor[0];
          g.beginPath();g.moveTo(anchor[0]+shift,anchor[1]);for(const pt of branch.slice(1,4))g.lineTo(pt[0]+shift,pt[1]);
          g.globalAlpha=alpha*.68;g.strokeStyle='#4dafff';g.lineWidth=5;g.stroke();
          g.globalAlpha=alpha*.95;g.strokeStyle='#eaf9ff';g.lineWidth=1.8;g.stroke();
        }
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
    pulse(now,direct?'target':'splash',x,y,sp?850:510,sc,1,0,'Lithorn',sp);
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
    pulse(now,direct?'target':'splash',x,y,sp?690:460,sc,1,0,'Venex',sp);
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
  function draw(g,now,floor){
    if(!g||!Number.isFinite(now))return;
    scope(g,()=>{for(const e of events)if(now>=e.start&&now<e.end){if(e.type==='elemental'){renderApproved(g,e,now,false,floor);continue}renderAccent(g,e,now);registry[e.profile]?.renderEvent?.(g,e,now);specialShape(g,e,now)}
      const s=init();for(const p of particles)if(now>=p.start&&now<p.end){
        const u=(now-p.start)/(p.end-p.start),sec=(now-p.start)/1000,x=p.x+p.vx*sec,y=p.y+p.vy*sec+.5*p.gravity*sec*sec;
        if(p.kind==='iceShard'){scope(g,()=>{g.globalAlpha=(1-u)*.95;g.translate(x,y);g.rotate(p.rot+sec*3);const n=p.size*(1-u*.24);g.drawImage(s.iceShard,-n/2,-n/2,n,n)});continue;}
        if(p.kind==='venomWisp'||p.kind==='venomDrop'||p.kind==='venomSpark'){
          const wisp=p.kind==='venomWisp',spark=p.kind==='venomSpark';scope(g,()=>{g.globalAlpha=(1-u)*(wisp?.45:.90);g.translate(x,y);if(!wisp)g.rotate(spark?p.rot+sec*4:Math.atan2(p.vy+p.gravity*sec,p.vx)+Math.PI/2);venomPaint(g,wisp?'wisp':spark?'spark':'drop',0,0,p.size*(wisp?1+u*.9:1-u*.36))});continue;
        }
        if(p.kind==='earthDust'||p.kind==='earthRock'){
          const dust=p.kind==='earthDust';scope(g,()=>{g.globalAlpha=(1-u)*(dust?.58:.95);g.translate(x,y);if(!dust)g.rotate(p.rot+sec*4.4);earthPaint(g,dust?'dust':'rock',0,0,p.size*(dust?1+u*1.4:1-u*.26))});continue;
        }
        if(p.kind==='lightningSpark'){scope(g,()=>{g.globalAlpha=(1-u)*.92;g.translate(x,y);g.rotate(p.rot+sec*4);lightningPaint(g,'spark',0,0,p.size*(1-u*.4))});continue;}
        if(p.kind==='fireSmoke'||p.kind==='fireEmber'){
          const smoke=p.kind==='fireSmoke',size=p.size*(smoke?1+u*1.65:1-u*.40);
          scope(g,()=>{g.translate(x+Math.sin(sec*5+p.rot)*(smoke?5:1.6),y);
            if(smoke){g.rotate(Math.sin(p.rot+sec)*.22);g.globalAlpha=Math.sin(Math.PI*u)*.53;firePaint(g,'smoke',0,0,size);return}
            const angle=Math.atan2(p.vy+p.gravity*sec,p.vx),a=(1-u)*(.75+.25*Math.sin(sec*25+p.rot));
            g.rotate(angle);g.globalAlpha=a*.85;g.lineCap='round';g.strokeStyle='#f87921';g.lineWidth=Math.max(.7,size*.46);
            g.beginPath();g.moveTo(-size*2.2,0);g.lineTo(size*.12,0);g.stroke();
            g.globalAlpha=a;g.strokeStyle='#fff1a1';g.lineWidth=Math.max(.65,size*.20);g.beginPath();g.moveTo(-size*.8,0);g.lineTo(size*.16,0);g.stroke();
            fireLight(g,0,0,size*1.4,a*.48,true);
          });continue;
        }
        const size=p.size*(p.kind==='mist'?1+u*1.7:1-u*.38);g.globalAlpha=(1-u)*(p.kind==='mist'?.48:.92);
        if(p.kind==='mist'){g.drawImage(s.mist,x-size,y-size,size*2,size*2);continue}
        scope(g,()=>{g.translate(x,y);g.rotate(Math.atan2(p.vy+p.gravity*sec,p.vx)+Math.PI/2);if(!paint(g,'drop',0,0,size*.72))g.drawImage(s.drop,-size*.5,-size*.5,size,size)});
      }});
  }

  // Elemental artwork approved in the visual laboratory. Shared event pool and
  // render hooks; no timers, projectile state writes, collision or network.
  const approvedSprites=(()=>{const TAU=Math.PI*2, clamp=u=>Math.max(0,Math.min(1,u)), ease=u=>1-(1-clamp(u))**3;
const mix=(a,b,u)=>a+(b-a)*u, rgba=(c,a)=>'rgba('+c.join(',')+','+clamp(a)+')';
const C={cryon:[87,221,255],venex:[151,224,62],lithorn:[233,168,99]};
const profiles={cryon:{normal:.83,special:1.20},venex:{normal:.88,special:1.18},lithorn:{normal:.82,special:1.03}};
const life=(d,s)=>profiles[d.id][s?'special':'normal'];
function cellAtlas(image,createCanvas){
 const c=createCanvas(image.width,image.height),g=c.getContext('2d');g.drawImage(image,0,0);const data=g.getImageData(0,0,image.width,image.height).data;
 const cells=[];
 for(let i=0;i<16;i++){
  const x0=Math.round((i%4)*image.width/4),x1=Math.round((i%4+1)*image.width/4),y0=Math.round(Math.floor(i/4)*image.height/4),y1=Math.round((Math.floor(i/4)+1)*image.height/4);
  let l=x1,r=x0,t=y1,b=y0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){if(data[(y*image.width+x)*4+3]>104){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}}
  if(l>r||t>b)throw Error('Cell empty '+i);
  const pad=Math.round(Math.min(x1-x0,y1-y0)*.045);l=Math.max(x0,l-pad);r=Math.min(x1-1,r+pad);t=Math.max(y0,t-pad);b=Math.min(y1-1,b+pad);
  cells.push({x:l,y:t,w:r-l+1,h:b-t+1});
 }
 return {image,cells}
}
function draw(g,a,i,x,y,width,opt={}){
 const c=a.cells[i];const {height=width*c.h/c.w,angle=0,alpha=1,flip=false,anchorY=.5,anchorX=.5}=opt;
 if(width<=0||height<=0||alpha<=0)return;g.save();g.translate(x,y);g.rotate(angle);if(flip)g.scale(-1,1);g.globalAlpha=clamp(alpha);
 g.drawImage(a.image,c.x,c.y,c.w,c.h,-width*anchorX,-height*anchorY,width,height);g.restore()
}
function glow(g,x,y,r,col,a){
 if(a<=0)return;g.save();const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,rgba([255,255,244],a));q.addColorStop(.28,rgba(col,a*.75));q.addColorStop(1,rgba(col,0));g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r);g.restore()
}
function shade(g,x,y,r,a=.22){g.save();const q=g.createRadialGradient(x,y,1,x,y,r);q.addColorStop(0,rgba([12,22,33],a));q.addColorStop(1,'rgba(12,22,33,0)');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);g.restore()}
function projectile(g,a,d,s,p,t,tail){
 const x=p.x,y=p.y,dir=Math.atan2(p.vy,p.vx),special=!!s;
 if(d.id==='cryon'){
  // A round liquid globe travels while water orbits the core, not a flame comet.
  const z=special?51:27.3;shade(g,x,y,z*.65,.25);
  for(let j=0;j<tail.length-2;j+=2){const q=tail[j],f=clamp(1-(t-q.age)/.25);const spin=t*13+j*2.2;
   draw(g,a,13,q.x+Math.sin(spin)*4,q.y+Math.cos(spin)*7,(5+f*5)*(special?1:.7),{angle:spin,alpha:.57*f})}
  draw(g,a,special?1:0,x,y,z,{angle:t*(special?3.2:5.1),alpha:.99});
  if(special){for(let j=0;j<2;j++){const k=t*8+j*Math.PI;draw(g,a,2,x+Math.cos(k)*5,y+Math.sin(k)*4,55,{height:26,angle:k,alpha:.70})}}
  else draw(g,a,2,x,y,30.8,{height:15.4,angle:t*6.8,alpha:.65});
  glow(g,x,y,special?10:7,C.cryon,.45);
 }else if(d.id==='venex'){
  // The organic membrane throbs and stretches, leaving only a few viscous drops.
  const w=(special?51:40)*(1+.12*Math.sin(t*14)),h=(special?35:29)*(1-.11*Math.sin(t*14));
  for(let j=0;j<tail.length-2;j+=3){const q=tail[j],f=clamp(1-(t-q.age)/.30);draw(g,a,14,q.x-3,q.y+8*(1-f),5+f*6,{angle:.2,alpha:.72*f})}
  shade(g,x,y,w*.65,.15);draw(g,a,special?5:4,x,y,w,{height:h,angle:dir+.16*Math.sin(t*11),alpha:1});
  if(special){draw(g,a,6,x-15*Math.cos(dir),y-15*Math.sin(dir),38,{height:13,angle:dir+.26*Math.sin(t*8),alpha:.57})}
  const pulse=.08+.10*(.5+.5*Math.sin(t*14));glow(g,x,y,13,C.venex,pulse);
 }else{
  // The real stone sprite tumbles around its center; gravity and trajectory are unchanged.
  const w=special?64:40;
  for(let j=0;j<tail.length-1;j++){
   const q=tail[j],age=t-q.age,f=clamp(1-age/.30);if(f<=0)continue;
   const drift=8*(1-f)+Math.sin(j*2.1)*3,px=q.x,py=q.y+drift;
   // Textured mineral dust widens, drifts down and fades; no new collision.
   const rad=(special?12:9)+(1-f)*13;
   const puff=g.createRadialGradient(px,py,0,px,py,rad);
   puff.addColorStop(0,rgba([168,119,76],f*.27));
   puff.addColorStop(.36,rgba([204,163,111],f*.24));puff.addColorStop(1,rgba([237,200,148],0));
   g.fillStyle=puff;g.fillRect(px-rad,py-rad,rad*2,rad*2);
   if(j%2===0)draw(g,a,15,px,py,(special?35:27)+(1-f)*(special?32:21),{height:(special?20:15)+(1-f)*12,angle:dir*.50,alpha:f*.64,flip:j%4===0});
   if(j%4===0)draw(g,a,11,px,py+2,5+f*(special?8:5),{angle:t*9+j,alpha:.65*f})
  }
  shade(g,x,y,w*.59,.16);draw(g,a,special?9:8,x,y,w,{angle:t*(special?5.3:9.1)+.4,alpha:1});
 }
}
function launch(g,a,d,s,x,y,t){
 const k=clamp(t/.14);if(k===1)return;
 if(d.id==='cryon')draw(g,a,2,x,y,29+18*k,{height:23,angle:-.7+k*2,alpha:(1-k)*.82});
 else if(d.id==='venex')draw(g,a,6,x,y,31+12*k,{height:9,angle:-.5,alpha:(1-k)*.80});
 else draw(g,a,11,x,y,20+10*k,{angle:k*3,alpha:(1-k)*.72});
}
return {cellAtlas,projectile,launch,draw};})();
  const approvedContact=(()=>{const TAU=Math.PI*2, clamp=x=>Math.max(0,Math.min(1,x)), lerp=(a,b,t)=>a+(b-a)*t, ease=t=>1-(1-clamp(t))**3;
const noise=n=>{const x=Math.sin(n*127.1+91.7)*43758.5453;return x-Math.floor(x)};
const rgba=(c,a)=>'rgba('+c.join(',')+','+clamp(a)+')';
const WATER=[82,211,255],VENOM=[151,236,57],EARTH=[244,177,86];
function glow(ctx,x,y,r,c,a){if(a<=0)return;ctx.save();const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,rgba(c,a));g.addColorStop(.35,rgba(c,a*.57));g.addColorStop(1,rgba(c,0));ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore()}
function oval(ctx,x,y,rx,ry,col,a,w=1){if(a<=0)return;ctx.save();ctx.strokeStyle=rgba(col,a);ctx.lineWidth=w;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.stroke();ctx.restore()}
function stream(ctx,pts,w,a,col,highlight){
 if(a<.01)return;ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
 const path=()=>{ctx.beginPath();ctx.moveTo(...pts[0]);for(let i=1;i<pts.length-1;i++){let q=pts[i],n=pts[i+1];ctx.quadraticCurveTo(...q,(q[0]+n[0])*.5,(q[1]+n[1])*.5)}ctx.lineTo(...pts[pts.length-1])}
 ctx.strokeStyle=rgba([10,69,114],a*.67);ctx.lineWidth=w+3;path();ctx.stroke();
 ctx.strokeStyle=rgba(col,a*.83);ctx.lineWidth=w;path();ctx.stroke();
 ctx.strokeStyle=rgba(highlight,a*.77);ctx.lineWidth=w*.21;path();ctx.stroke();ctx.restore()
}
function water(back,front,E,art,s,x,y,hx,hy,t,tx,ty){
 const u=clamp(t/.95),fade=1-clamp((t-.55)/.70),power=s?1:.58;
 if(t>.0&&t<.27){const z=ease(t/.28);glow(back,hx,hy,49*power*z,WATER,(1-z)*.66);glow(front,hx,hy,22*power,WATER,(1-z)*.72)}
 // Flow curls around the body in depth order; crest races toward the actual displaced position.
 if(t<.81){
  for(let j=0;j<(s?3:1);j++){
   const p=t*9+j*TAU/3,rad=(34+20*ease(t/.18))*power;
   const pts=[];for(let k=0;k<26;k++){const q=p+k*.12;const r=rad*(1+.09*Math.sin(q*5-t*12));pts.push([tx+Math.cos(q)*r,ty-28+Math.sin(q)*r*.43-5*Math.sin(q*2)])}
   // Split at crossings to preserve foreground/background relationship.
   for(let k=0;k<pts.length-4;k+=4){const q=p+(k+2)*.12,layer=Math.sin(q)<0?back:front;
    stream(layer,pts.slice(k,k+5),(s?7:5)*(1-.035*k),fade*.66*(1-clamp((t-.43)/.38)),WATER,[233,253,255])}
  }
 }
 // A fast, high pressure crescent physically sweeps away from the contact.
 const q=clamp((t-.04)/.58),af=1-q;if(t>.035&&q<1){
  const v=tx+12+q*(s?45:22),h=(s?69:38)*(1-.28*q),ww=s?132:74;
  E.draw(back,art,3,v,ty-16-q*7,ww+q*33,{height:h,alpha:.92*af,anchorY:.68});
  const pts=Array.from({length:19},(_,i)=>{const a=-1.35+i*.15;return [v+Math.cos(a)*ww*.39,ty-15+Math.sin(a)*h*.63]})
  stream(front,pts,11*power,af*.86,WATER,[250,255,255]);
 }
 for(let i=0;i<(s?22:11);i++){
  const delay=.025+(i%5)*.025,z=t-delay;if(z<0||z>.76)continue;
  const k=1-z/.76,dx=(noise(i+3)-.37)*(s?175:112),dy=-38-noise(i+30)*86,px=hx+dx*z,py=hy+dy*z+155*z*z;
  if(py>ty+1)continue;
  E.draw(i%3===0?back:front,art,s&&i%4===0?12:13,px,py,(s?9:6)+noise(i+99)*8,{angle:i+z*5,alpha:k*.92});
 }
}
function poison(back,front,E,art,s,x,y,hx,hy,t){
 if(s)return venomSpecial(back,front,E,art,x,y,hx,hy,t);
 const fade=1-clamp((t-.62)/.78),power=s?1:.64;
 if(t<.39){
  const q=ease(t/.39),vis=(1-clamp((t-.13)/.26));glow(back,hx,hy,62*power,VENOM,vis*.54);
  E.draw(back,art,5,hx,hy,48+q*48*power,{height:33+q*25,angle:t*5,alpha:vis*.84});
  // Radial viscous tendrils have a dark outline and bright wet glints; not smoke.
  for(let j=0;j<(s?11:7);j++){
   const a=j*TAU/(s?11:7),r=(26+noise(j+75)*57)*power*q;
   const end=[hx+Math.cos(a)*r,hy+Math.sin(a)*r*.68];
   const pts=[[hx,hy],[hx+Math.cos(a+.26)*r*.5,hy+Math.sin(a+.26)*r*.38],end];
   stream(j%3===0?back:front,pts,8.5*(1-q*.55)*power,vis*.97,[113,222,27],[241,255,137]);
   E.draw(front,art,14,...end,8*power+noise(j)*4,{angle:a+Math.PI/2,alpha:vis});
  }
 }
 // Heavy adhesive liquid slowly stretches downward along the silhouette.
 if(t<1.58){
  const q=ease(t/.25),slide=clamp((t-.16)/1.1);
  for(let j=0;j<(s?6:3);j++){
   const xx=x+(j-2.5)*11+Math.sin(j*4)*7,yy=y-48+(j%3)*7+15*slide;
   E.draw(j%3===0?back:front,art,7,lerp(hx,xx,q),lerp(hy,yy,q),24+noise(j+73)*20,{height:17+18*slide,angle:Math.sin(j)*.5,alpha:fade*.93*power});
  }
 }
 // Flecks or drops remain discrete, never become a lingering area effect.
 for(let i=0;i<(s?11:6);i++){const z=t-.13-i%4*.04;if(z<0||z>.72)continue;const px=hx+(noise(i+9)-.47)*152*z,py=hy-36*z+122*z*z;if(py<y+4)E.draw(front,art,14,px,py,6+noise(i+37)*7,{height:9+z*8,angle:noise(i+4)-.5,alpha:1-z/.72})}
}
// A translucent venom membrane bursts, then collapses into viscous strands.
// Dark plum contours distinguish the liquid from the green swamp and mount.
function venomDrop(ctx,x,y,rx,ry,angle,a,seed){
 if(a<.01||rx<.3||ry<.3)return;ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=clamp(a);
 const q=ctx.createLinearGradient(-rx,-ry,rx,ry);q.addColorStop(0,'#e8ffb7');q.addColorStop(.24,'#b8f251');q.addColorStop(.57,'#65c52c');q.addColorStop(.88,'#41533b');q.addColorStop(1,'#634061');
 ctx.beginPath();ctx.moveTo(0,-ry);
 ctx.bezierCurveTo(rx*.77,-ry*.86,rx*1.05,-ry*.19,rx*.92,ry*.45);
 ctx.bezierCurveTo(rx*.71,ry*1.12,-rx*.67,ry*1.16,-rx*.88,ry*.45);
 ctx.bezierCurveTo(-rx*1.12,-ry*.28,-rx*.73,-ry*.96,0,-ry);ctx.closePath();
 ctx.fillStyle=q;ctx.fill();ctx.lineWidth=Math.max(.5,rx*.09);ctx.strokeStyle='#49334c';ctx.stroke();
 ctx.beginPath();ctx.ellipse(-rx*.29,-ry*.29,rx*.22,ry*.13,-.2,0,TAU);ctx.fillStyle='#eaffb0';ctx.fill();ctx.restore();
}
function venomSpecial(back,front,E,art,x,y,hx,hy,t){
 const rupture=clamp(t/.34),spread=ease(t/.36);
 if(t<.40){
  const a=1-clamp((t-.09)/.31);
  glow(back,hx,hy,49+28*spread,[100,171,16],a*.47);
  // The textured green/plum membrane collapses into large irregular lobes.
  // Real atlas textures are retained instead of a flat radial sticker.
  const z=1-clamp((t-.08)/.31);
  E.draw(back,art,5,hx,hy,44+50*spread,{height:30+30*spread,angle:-.3+t*2.5,alpha:z*.93});
  for(let j=0;j<5;j++){
   const th=-1.72+j*.81,rad=(20+noise(j+71)*29)*spread;
   const xx=hx+Math.cos(th)*rad,yy=hy+Math.sin(th)*rad*.8;
   E.draw(j%3===0?back:front,art,6,xx,yy,48+38*spread,
     {height:16+11*(1-rupture),angle:th+.33*Math.sin(t*12+j),alpha:z*.92,flip:j%2===0});
   const endX=hx+Math.cos(th)*(rad+19*spread),endY=hy+Math.sin(th)*(rad+16*spread)*.8;
   E.draw(front,art,14,endX,endY,9+noise(j+14)*6,{angle:th+Math.PI/2,alpha:z});
  }
  E.draw(front,art,7,x-7,y-42,41+35*spread,{height:25+11*spread,angle:.17,alpha:z*.79});
 }
 // Heavy drops travel on asymmetric short ballistic arcs and disappear on contact.
 for(let j=0;j<19;j++){
  const age=t-.04-j%5*.018;if(age<0||age>.78)continue;
  const vx=(noise(j+31)-.47)*215,vy=-38-noise(j+55)*96;
  const xx=hx+vx*age,yy=hy+vy*age+168*age*age;
  if(yy>y-1)continue;
  const a=1-clamp((age-.47)/.31),r=2.1+noise(j+63)*3.6;
  if(j%3===0)venomDrop(j%4===0?back:front,xx,yy,r,r*(1.0+age*.6),Math.atan2(vx,vy+336*age),a,j);else E.draw(j%4===0?back:front,art,14,xx,yy,r*2.1,{height:r*(2.0+age*.8),angle:Math.atan2(vx,vy+336*age),alpha:a});
 }
 // Real coating remains attached to the target, not to the terrain.
 const attach=ease(t/.24),a=(.64+.14*Math.sin(t*7))*(1-clamp((t-1.12)/.54));
 for(let j=0;j<5;j++){
  const xx=x-28+j*13,yy=y-49+(j%3)*7+8*clamp(t/.9);
  E.draw(front,art,7,lerp(hx,xx,attach),lerp(hy,yy,attach),16+noise(j+36)*9,{height:13+7*clamp(t/.8),angle:noise(j+44)-.5,alpha:a});
  const d=clamp((t-.20-j*.09)/.62);if(d>0&&d<1)venomDrop(front,xx,yy+d*19,3.0,5+d*4,.08,a*(1-d*.3),j);
 }
}
function earth(back,front,E,art,s,x,y,hx,hy,t,floor){
 const power=s?1:.61, q=ease(t/.42),fade=1-clamp((t-.43)/.68);
 if(t<.28){const z=1-t/.28;glow(back,hx,hy,71*power,EARTH,z*.82);glow(front,hx,hy,30*power,[255,219,136],z*.83);E.draw(back,art,9,hx,hy,55+20*power,{angle:4*t,alpha:z*.9});}
 // Dense contact fracture: chunky, irregular mineral shards, not an energy burst.
 for(let i=0;i<(s?21:11);i++){
  const z=t-.012-i%3*.012;if(z<0||z>1.05)continue;
  const dx=(noise(i+11)-.5)*245*power,vy=-(58+noise(i+29)*128)*power,px=hx+dx*z;
  // The special throws mineral chips up briefly; gravity pulls them back
  // to the actual local surface. A tiny damped rebound adds weight.
  const gravity=s?760:480,sy=hy,groundY=(floor?floor(Math.round(px)):y)-4;
  let py=sy+vy*z+.5*gravity*z*z;
  if(py>=groundY&&groundY<470){
   const land=(-vy+Math.sqrt(Math.max(0,vy*vy+2*gravity*(groundY-sy))))/gravity;
   const bounce=Math.max(0,z-land),bounceV=s?42:28;
   py=groundY-Math.max(0,bounceV*bounce-.5*gravity*bounce*bounce);
  }
  const k=clamp(1-z/1.05);
  E.draw(i%3===0?back:front,art,i%3===0?11:10,px,py,(s?15:10)+noise(i+18)*15,{angle:i*.91+z*(i%2?9:-8),alpha:k*fade});
 }
 if(s&&t<.88){
  const q=ease(t/.24),fade2=1-clamp((t-.27)/.61);
  // The contact compresses dust into a low, dense, gravity-settling plume.
  for(let j=0;j<6;j++){
   const side=j%2?-1:1,v=side*(24+noise(j+88)*58);
   const xx=x+v*q,gy=(floor?floor(Math.round(xx)):y);
   if(gy>=470)continue;
   const yy=gy-10-18*Math.sin(Math.PI*clamp(t/.71))*(.6+noise(j+23)*.4);
   E.draw(j%3===0?front:back,art,15,xx,yy,58+q*32,{height:28+q*12,anchorY:.62,alpha:fade2*.53,flip:side<0});
  }
  if(t<.20)glow(front,hx,hy,27,[255,207,130],.42*(1-t/.2));
 }
 // Low ochre pressure front expands along the surface with a translucent irregular dust edge.
 if(t<.98&&t>.025){
  const r=(30+q*91)*power;
  for(let j=0;j<8;j++){
   const side=j<4?-1:1,xx=x+side*r*(.40+(j%4)*.23),yy=y-9-noise(j+62)*15;
   const rr=(26+q*14)*power;glow(back,xx,yy,rr,[80,51,36],fade*.31);
   E.draw(j%2===0?back:front,art,15,xx,yy,52+q*43,{height:22+24*power,anchorY:.72,alpha:fade*(.44+noise(j+12)*.30),flip:side<0});
  }
  // Ground light is an instantaneous precipitation of dust, not a new crater.
  oval(back,x,y-5,r,Math.max(3,r*.14),[255,199,102],fade*.37,2);
 }
}
function charge(ctx,E,art,d,s,x,y,t){
 const a=clamp(t/.7),p=s?1:.65;if(!a)return;
 if(d.id==='cryon'){
  for(let j=0;j<3;j++){const q=t*9+j*TAU/3;E.draw(ctx,art,2,x+Math.cos(q)*8,y+Math.sin(q)*6,28*p+a*12,{height:16,angle:q,alpha:a*.68})}
 }else if(d.id==='venex'){
  E.draw(ctx,art,4,x,y,15+p*9+a*7,{height:14+a*5,angle:t*4,alpha:a*.8});
  glow(ctx,x,y,15,VENOM,a*.28);
 }else{
  for(let j=0;j<5;j++){const q=t*8+j*TAU/5;E.draw(ctx,art,11,x+Math.cos(q)*(12+a*7),y+Math.sin(q)*10,7+p*4,{angle:q,alpha:a*.76})}
 }
}
return {water,poison,earth,charge,glow};})();
  const approvedLightning=(()=>{const clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;function rnd(seed){let n=Math.sin(seed*127.1+78.233)*43758.5453123;return n-Math.floor(n)}
function pathBolt(x0,y0,x1,y1,n,spread,seed){
 const pts=[[x0,y0]];
 for(let j=1;j<n;j++){let q=j/n;pts.push([mix(x0,x1,q)+(rnd(seed+j*13)-.5)*spread*Math.sin(Math.PI*q),mix(y0,y1,q)+(rnd(seed+j*17)-.5)*12]);}
 pts.push([x1,y1]);
 // Smaller, irregular kinks keep the core from reading as a uniform zigzag.
 const detailed=[pts[0]];
 for(let k=1;k<pts.length;k++){
   const a=pts[k-1],b=pts[k],q=.26+rnd(seed+k*93)*.47;
   detailed.push([mix(a[0],b[0],q)+(rnd(seed+k*67)-.5)*Math.min(12,spread*.35),mix(a[1],b[1],q)],b)
 }return detailed
}
function strokeArc(ctx,pts,width,alpha,branch=false) {
 if(alpha<.005)return;ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.globalCompositeOperation='lighter';
 const layers=[[width*5,'#2477ff',.11],[width*2.7,'#399ffd',.23],[width*1.25,'#83eaff',.66],[width*.44,'#f3ffff',.98]];
 for(const [w,color,o] of layers){
  ctx.globalAlpha=clamp(alpha*o);ctx.strokeStyle=color;
  for(let j=1;j<pts.length;j++){ctx.lineWidth=Math.max(.45,w*(branch?(1-(j-1)/(pts.length-1)*.82):(.80+.20*Math.sin(j/pts.length*Math.PI))));
   ctx.beginPath();ctx.moveTo(...pts[j-1]);ctx.lineTo(...pts[j]);ctx.stroke()}
 }
 ctx.restore()
}
return {rnd,pathBolt,strokeArc};})();
  const artPath='imagens/vfx/elementais/', artRev='?v=elementais-1';
  const newAtlas=loadArt('atlas.webp',1254,1254,artPath,artRev),
    newFireN=loadArt('normal.webp',1254,1254,artPath,artRev),
    newFireS=loadArt('special.webp',1254,1254,artPath,artRev),
    newZephy=loadArt('zephy.webp',1254,1254,artPath,artRev);
  let preparedAtlas=null,flameTiles=null,fireFrontTiles=null,approvedTracks=new WeakMap(),duskAmount=0,duskLast=0;
  const approvedIds={Cryon:'cryon',Lithorn:'lithorn',Venex:'venex'};
  function atlasFor(){if(!newAtlas.ready)return null;if(!preparedAtlas)preparedAtlas=approvedSprites.cellAtlas(newAtlas.img,surface);return preparedAtlas}
  function approvedReady(name){return approvedIds[name]?newAtlas.ready:name==='Ignarok'?newFireN.ready&&newFireS.ready:name==='Zephy'?newZephy.ready:false}
  function approvedFrame(g,art,index,x,y,w,h,ax=.5,ay=.5,alpha=1){
    if(alpha<=0)return;const col=index%4,row=index>>2,sx=Math.round(col*1254/4),sy=Math.round(row*1254/4),sw=Math.round((col+1)*1254/4)-sx,sh=Math.round((row+1)*1254/4)-sy;
    scope(g,()=>{g.globalAlpha=alpha;g.drawImage(art.img,sx,sy,sw,sh,x-w*ax,y-h*ay,w,h)});
  }
  function track(p,now){
    let a=approvedTracks.get(p);if(!a){a={start:now,split:null,pts:[]};approvedTracks.set(p,a)}
    const x=Number.isFinite(p.rx)?p.rx:p.x,y=Number.isFinite(p.ry)?p.ry:p.y,ang=Math.atan2(p.vy||0,p.vx||0);
    const last=a.pts[a.pts.length-1];
    if(last&&(now<last.t||Math.hypot(x-last.x,y-last.y)>120)){a.pts.length=0;a.split=null;a.start=now}
    if(!last||now-last.t>=20)a.pts.push({x,y,t:now,age:now/1000,ang});
    while(a.pts.length&&(now-a.pts[0].t>340||a.pts.length>18))a.pts.shift();
    if(!a.split&&now-a.start>=120&&p.vy>=0)a.split=now;
    return {a,x,y,ang};
  }
  function flameAtlas(){
    if(flameTiles)return flameTiles;flameTiles=[];
    for(let i=0;i<4;i++){const col=i,sx=Math.round(col*1254/4),sy=Math.round(1254/4),sw=Math.round((col+1)*1254/4)-sx,sh=Math.round(1254/2)-sy,cw=Math.round(sw*.64),c=surface(cw,sh),g=c.getContext('2d');
      g.drawImage(newFireS.img,sx,sy,cw,sh,0,0,cw,sh);g.globalCompositeOperation='destination-in';const m=g.createLinearGradient(0,0,cw,0);m.addColorStop(0,'transparent');m.addColorStop(.18,'white');m.addColorStop(.72,'white');m.addColorStop(1,'transparent');g.fillStyle=m;g.fillRect(0,0,cw,sh);flameTiles.push(c)}
    return flameTiles
  }
  function fireForeground(g,sp,index,x,y,size,anchor,alpha){
    if(alpha<=0)return;if(!fireFrontTiles)fireFrontTiles=new Map();
    const key=sp+'-'+index;let tile=fireFrontTiles.get(key);
    if(!tile){const art=sp?newFireS:newFireN,col=index%4,row=index>>2,sx=Math.round(col*1254/4),sy=Math.round(row*1254/4),sw=Math.round((col+1)*1254/4)-sx,sh=Math.round((row+1)*1254/4)-sy;tile=surface(sw,sh);const c=tile.getContext('2d');c.drawImage(art.img,sx,sy,sw,sh,0,0,sw,sh);c.globalCompositeOperation='destination-in';const m=c.createLinearGradient(0,0,0,sh);m.addColorStop(0,'transparent');m.addColorStop(.4,'rgba(255,255,255,.03)');m.addColorStop(.62,'rgba(255,255,255,.20)');m.addColorStop(.83,'rgba(255,255,255,.66)');m.addColorStop(1,'rgba(255,255,255,.82)');c.fillStyle=m;c.fillRect(0,0,sw,sh);fireFrontTiles.set(key,tile)}
    scope(g,()=>{g.globalAlpha=alpha;g.drawImage(tile,x-size*.5,y-size*anchor,size,size)})
  }
  function fireTail(g,pts,now){
    const tiles=flameAtlas();for(let j=0;j<pts.length;j++){const a=pts[j],q=clamp((now-a.t)/270,0,1);if(q>=1)continue;const r=1-q,len=60+q*25,hei=72*(.78+.24*Math.sin(q*Math.PI)),x=a.x-Math.cos(a.ang)*18,y=a.y-Math.sin(a.ang)*18;
      scope(g,()=>{g.translate(x,y);g.rotate(a.ang);g.globalAlpha=r*.71;g.drawImage(tiles[(Math.floor(a.t*.018)+j)%4],-len*.85,-hei*.49,len,hei)});
      if(j%2===0&&q>.14){scope(g,()=>{g.globalAlpha=r*.85;g.strokeStyle=j%3===0?'#fff3ae':'#ff8a25';g.lineWidth=1.4;g.beginPath();g.moveTo(x-Math.cos(a.ang)*7,y-Math.sin(a.ang)*7);g.lineTo(x,y);g.stroke()})}
    }
  }
  function cascade(g,a,x,y,dir,now,art){
    const t=(now-a.split)/1000,rupture=clamp(t/.19,0,1),E=approvedSprites;
    if(rupture<1)E.draw(g,art,5,x,y,52*(1-.26*rupture),{height:35*(1+.2*rupture),angle:dir,alpha:1-rupture});
    for(let j=5;j>=0;j--){
      const lag=j*47,age=now-a.split-lag*.45;if(age<0)continue;
      const pts=a.pts,at=now-lag;let p=pts[0]||{x,y};for(let k=pts.length-1;k>=0;k--)if(pts[k].t<=at){p=pts[k];break}
      if(j===0)p={x,y};const a0=clamp(age/85,0,1),side=(j%2?1:-1)*Math.min(22,j*4.5)*Math.sin(Math.min(1,age/550)*Math.PI);
      const bx=p.x-Math.sin(dir)*side,by=p.y+Math.cos(dir)*side,r=[33,27,28,22,22,18][j];
      approvedContact.glow(g,bx,by,r,[148,228,44],a0*.33);E.draw(g,art,j%3===1?5:4,bx,by,r,{height:r*.79,angle:dir+Math.sin(now*.008+j)*.42,alpha:a0})
    }
  }
  function approvedProjectile(g,p,now){
    const name=p.actualHero||p.hero;if(!approvedReady(name))return false;
    const sp=p.attack==='special',{a,x,y,ang}=track(p,now),t=(now-a.start)/1000;
    if(![x,y].every(Number.isFinite))return false;
    if(approvedIds[name]){
      const art=atlasFor(),d={id:approvedIds[name]};
      if(name==='Venex'&&sp&&a.split!==null)cascade(g,a,x,y,ang,now,art);
      else approvedSprites.projectile(g,art,d,+sp,{x,y,vx:p.vx||0,vy:p.vy||0},now/1000,a.pts);
      return true
    }
    if(name==='Ignarok'){
      if(sp)fireTail(g,a.pts,now);
      const k=t*12%4,i=Math.floor(k),f=k-i,w=sp?93:78,art=sp?newFireS:newFireN;
      fireLight(g,x,y,sp?28:20,.56);scope(g,()=>{g.translate(x,y);g.rotate(ang);approvedFrame(g,art,4+i,0,0,w,w,sp?.76:.80,.48,1-f*.5);approvedFrame(g,art,4+(i+1)%4,0,0,w,w,sp?.76:.80,.48,f)});
      return true
    }
    if(name==='Zephy'){
      const w=sp?76:94,i=Math.floor(t*14)%4;
      scope(g,()=>{g.translate(x,y);g.rotate(ang);approvedFrame(g,newZephy,(sp?8:0)+i,0,0,w,w,sp?.5:.77,.53)});
      if(sp){for(let j=0;j<3;j++){const q=t*24+j*2.1;approvedLightning.strokeArc(g,approvedLightning.pathBolt(x,y,x+Math.cos(q)*21,y+Math.sin(q)*15,5,14,j*66+Math.floor(t*30)),1.5,.72,true)}}
      return true
    }
    return false
  }
  const noop=()=>{},nullGradient={addColorStop:noop},nullCtx={save:noop,restore:noop,translate:noop,rotate:noop,scale:noop,beginPath:noop,moveTo:noop,lineTo:noop,quadraticCurveTo:noop,bezierCurveTo:noop,ellipse:noop,stroke:noop,fill:noop,closePath:noop,fillRect:noop,drawImage:noop,createLinearGradient:()=>nullGradient,createRadialGradient:()=>nullGradient};
  function approvedImpact(p,im,type,now){
    const name=p.actualHero||p.hero;if(!approvedReady(name)||name==='Zephy')return false;
    if(!im||type==='outside')return true;
    const sp=p.attack==='special',c=type==='character'?im.visualCenter:null,x=Number.isFinite(c?.x)?c.x:im.x,hy=Number.isFinite(c?.y)?c.y:im.y,gy=Number.isFinite(c?.ground)?c.ground:(c?hy+43:im.y);
    const e=pulse(now,'elemental',x,gy,sp?(name==='Venex'?1600:1200):1080,1,Math.sign(p.vx)||p.dir||1,0,name,sp);
    Object.assign(e,{profile:name,special:sp,hx:im.x,hy,groundY:gy,direct:!!c,floorCache:new Map(),tail:name==='Venex'&&sp?(approvedTracks.get(p)?.pts||[]).slice(-16):null});
    return true
  }
  function renderApproved(g,e,now,back,floor){
    const t=(now-e.start)/1000,sp=+e.special,E=approvedSprites,A=approvedContact,art=atlasFor(),x=e.x,y=e.groundY,hx=e.hx,hy=e.hy,p=e.profile,b=back?g:nullCtx,f=back?nullCtx:g;
    if(p==='Ignarok'){
      const life=sp?1.10:.88;if(t>=life)return;const q=Math.min(7.999,t/life*8),i=Math.floor(q),frac=q-i,size=(sp?190:153)*(.82+.18*ease(clamp(t/.20,0,1))),a=Math.min(1,(life-t)/.16),xx=mixVisual(hx,x,ease(clamp(t/.2,0,1))),yy=mixVisual(hy,y+3,ease(clamp(t/.2,0,1)));
      if(back){approvedFrame(g,sp?newFireS:newFireN,8+i,xx,yy,size,size,.5,i<4?.79:.83,a*(1-frac*.75));if(i<7)approvedFrame(g,sp?newFireS:newFireN,9+i,xx,yy,size,size,.5,i+1<4?.79:.83,a*frac)}
      else {fireForeground(g,sp,8+i,xx,yy,size,i<4?.79:.83,a*(1-frac*.75));if(i<7)fireForeground(g,sp,9+i,xx,yy,size,i+1<4?.79:.83,a*frac);fireLight(g,hx,hy,sp?33:26,a*Math.max(0,1-t/.19),true);if(t<.44){for(let j=0;j<10;j++){const an=-Math.PI+j*Math.PI/10,px=hx+Math.cos(an)*91*t,py=hy+Math.sin(an)*91*t+80*t*t;scope(g,()=>{g.globalAlpha=(1-t/.44)*.8;g.fillStyle='#ffc368';g.fillRect(px,py,2,1.6)})}}}
      return
    }
    if(!art)return;
    if(p==='Cryon'){
      // Mirror directional water wrap without changing the actual push event.
      if(e.dir<0){scope(g,()=>{g.translate(x*2,0);g.scale(-1,1);A.water(b,f,E,art,sp,x,y,x*2-hx,hy,t,x,y)})}
      else A.water(b,f,E,art,sp,x,y,hx,hy,t,x,y)
    }else if(p==='Lithorn'){
      const localFloor=px=>{if(!floor)return y;const k=Math.round(px/4)*4;if(!e.floorCache.has(k)){const z=floor(k);e.floorCache.set(k,Number.isFinite(z)?z:470)}return e.floorCache.get(k)};
      A.earth(b,f,E,art,sp,x,y,hx,hy,t,localFloor)
    }else if(p==='Venex'){
      A.poison(b,f,E,art,sp,x,y,hx,hy,t);
      if(!back&&sp){
        // Only decorative remnants arrive after the single collision.
        for(let j=0;j<6;j++){const end=j*.062,u=(t-end)/.32;if(u<0||u>=1)continue;const a=1-u,px=hx+(j%2?-1:1)*j*3*ease(u);E.draw(g,art,7,px,hy+u*9,20+15*ease(u),{height:13+8*u,alpha:a})}
        const pts=e.tail||[];for(let j=1;j<6;j++){const end=j*.062;if(t>=end)continue;const p=pts[Math.max(0,pts.length-1-j*2)];if(!p)continue;const q=clamp(t/end,0,1);E.draw(g,art,4,mixVisual(p.x,hx,q),mixVisual(p.y,hy,q),[33,27,28,22,22,18][j],{alpha:1})}
      }
    }
  }
  const mixVisual=(a,b,t)=>a+(b-a)*t;
  function back(g,now,bounds,dusk=0,floor){
    const dt=duskLast?Math.min(60,Math.max(0,now-duskLast)):16;duskLast=now;duskAmount+=(clamp(dusk,0,1)-duskAmount)*(1-Math.exp(-dt/125));
    if(duskAmount>.005&&bounds){scope(g,()=>{g.fillStyle='rgba(23,18,48,'+Math.min(.24,duskAmount*.24)+')';g.fillRect(bounds.x,bounds.y,bounds.w,bounds.h)})}
    for(const e of events)if(e.type==='elemental'&&now>=e.start&&now<e.end)scope(g,()=>renderApproved(g,e,now,true,floor))
  }
  function approvedBolt(g,x,top,bottom,u,variant){
    const alpha=clamp(1-u,0,1),power=[.78,.9,1,1.23][Math.abs(variant)%4],seed=variant*513+Math.floor(u*5)*31,L=approvedLightning;
    const main=L.pathBolt(x+[-59,72,-36,28][Math.abs(variant)%4],top,x,bottom,13,72,seed);
    Aglow(g,x,bottom-5,53*power,alpha*.50);
    for(const j of [2,4,7,9]){const [bx,by]=main[j*2],side=(j+variant)%2?1:-1;L.strokeArc(g,L.pathBolt(bx,by,bx+side*(23+L.rnd(seed+j)*57),Math.min(bottom-9,by+32+L.rnd(seed-j)*54),5,32,seed+j*81),1.75*power,alpha*.72,true)}
    L.strokeArc(g,main,4.5*power,alpha);if(variant===3)L.strokeArc(g,L.pathBolt(x-98,top+19,x,bottom,11,52,seed+98),2.6,alpha*.75)
  }
  function Aglow(g,x,y,r,a){approvedContact.glow(g,x,y,r,[54,175,255],a)}
  register('Cryon',water);register('Ignarok',fire);register('Zephy',lightning);register('Lithorn',earth);register('Venex',venom);
  const api={version:'EXC08.4-ELEMENTAIS',approvedReady,register,has:name=>!!activeProfile(name),
    icon(name,kind){const a=name==='Cryon'?icons[kind]:name==='Ignarok'&&fireArt.ready?fireIcons[kind]:name==='Zephy'&&lightningArt.ready?lightningIcons[kind]:name==='Lithorn'&&earthArt.ready?earthIcons[kind]:name==='Venex'&&venomArt.ready?venomIcons[kind]:null;return a?.ready?a.url:null},
    artReady:(name='Cryon')=>name==='Cryon'?illustration.ready:name==='Ignarok'?fireArt.ready:name==='Zephy'?lightningArt.ready:name==='Lithorn'?earthArt.ready:name==='Venex'?venomArt.ready:false,
    setQuality(v){quality=clamp(Number(v)||1,.45,1)},
    launch:(p,now)=>dispatch('launch',p,now),trail:(p,now)=>{if(p&&approvedReady(p.actualHero||p.hero)){track(p,now);return true}return dispatch('trail',p,now)},projectile(g,p,now){if(p&&approvedProjectile(g,p,now))return true;const h=profile(p);if(!h?.projectile)return false;flightRibbon(g,p,now);h.projectile(g,p,now);return true},
    impact:(p,im,type,now)=>p&&approvedImpact(p,im,type,now)||dispatch('impact',p,im,type,now),
    hit(name,x,y,now){const h=activeProfile(name);if(!h?.hit)return false;h.hit(x,y,now);return true},
    push(name,from,to,y,now){const h=activeProfile(name);if(!h?.push)return false;h.push(from,to,y,now);return true},
    charge(name,g,x,y,dir,power,sp,now){const h=activeProfile(name);if(!h?.charge)return false;if(power>0&&elementalLight[name])scope(g,()=>{const u=clamp(power/100,0,1),r=8+u*(sp?20:14);g.globalAlpha=.16+.23*u;g.drawImage(lightSprite(name),x-r,y-r,r*2,r*2)});h.charge(g,x,y,dir,power,sp,now);if(approvedIds[name]&&newAtlas.ready)approvedContact.charge(g,approvedSprites,atlasFor(),{id:approvedIds[name]},+sp,x,y,clamp(power/100,0,1)*.7);return true},
    slow(name,g,x,y,now){const h=activeProfile(name);if(!h?.slow)return false;h.slow(g,x,y,now);return true},
    rayImpact(name,...args){const h=activeProfile(name);if(!h?.rayImpact)return false;h.rayImpact(...args);return true},
    rayTarget(name,...args){const h=activeProfile(name);if(!h?.rayTarget)return false;h.rayTarget(...args);return true},
    stormMarker(name,...args){const h=activeProfile(name);if(!h?.stormMarker)return false;h.stormMarker(...args);return true},
    stormCloud(name,...args){const h=activeProfile(name);if(!h?.stormCloud)return false;h.stormCloud(...args);return true},
    stormBolt(name,...args){if(name==='Zephy'&&approvedReady(name)&&args[7]&&args[3]>args[2]){scope(args[0],()=>approvedBolt(args[0],args[1],args[2],args[3],args[4],args[5]));return true}const h=activeProfile(name);if(!h?.stormBolt)return false;h.stormBolt(...args);return true},
    poisonStatus(name,...args){const h=activeProfile(name);if(!h?.poisonStatus)return false;h.poisonStatus(...args);return true},
    back,draw,reset(){approvedTracks=new WeakMap();duskAmount=0;duskLast=0;for(const p of particles)p.end=0;for(const e of events)e.end=0;cursor=eventCursor=0;trailClock=new WeakMap();flightPaths=new WeakMap();seed=0x3cd480a7},
    stats(now){return {particles:particles.filter(p=>p.end>now).length,events:events.filter(p=>p.end>now).length,cap,eventCap:events.length}}
  };
  root.FrontlineVFX=Object.freeze(api);
})(globalThis);
