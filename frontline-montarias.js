/* Frontline modular runtime — candidate. Only visual rendering. No combat physics/network. */
(function(global){
'use strict';
const CONFIG={"heroes":{"Zephy":{"version":"V03","movement":"fly","assets":["corpo","asa_distante","asa_proxima","cauda","pata_distante","pata_proxima","propulsor","cockpit_frente"],"manifest":{"corpo":{"x":99,"y":13,"w":421,"h":342},"asa_distante":{"x":1100,"y":8,"w":350,"h":343},"asa_proxima":{"x":619,"y":9,"w":359,"h":344},"cauda":{"x":105,"y":410,"w":362,"h":267},"pata_distante":{"x":1137,"y":395,"w":272,"h":292},"pata_proxima":{"x":648,"y":399,"w":273,"h":288},"propulsor":{"x":1140,"y":749,"w":229,"h":230},"cockpit_frente":{"x":99,"y":13,"w":421,"h":342}},"rig":{"version":"V03","canvas":{"width":1536,"height":1056},"body":{"x":490,"y":120,"scale":2.08},"pilot":{"x":866,"y":435,"scale":1.29,"mirror":true,"frames":{"piloto_00":{"x":61,"y":21,"w":330,"h":316,"anchorX":32,"anchorY":235},"piloto_01":{"x":447,"y":21,"w":321,"h":315,"anchorX":31,"anchorY":235},"piloto_02":{"x":832,"y":22,"w":320,"h":314,"anchorX":35,"anchorY":234},"piloto_03":{"x":1216,"y":21,"w":315,"h":315,"anchorX":35,"anchorY":235},"piloto_04":{"x":62,"y":356,"w":325,"h":311,"anchorX":32,"anchorY":232},"piloto_05":{"x":446,"y":361,"w":336,"h":306,"anchorX":32,"anchorY":227},"piloto_06":{"x":826,"y":364,"w":339,"h":303,"anchorX":39,"anchorY":224},"piloto_07":{"x":1199,"y":360,"w":336,"h":303,"anchorX":54,"anchorY":227},"piloto_08":{"x":40,"y":693,"w":349,"h":308,"anchorX":54,"anchorY":227},"piloto_09":{"x":449,"y":691,"w":314,"h":306,"anchorX":30,"anchorY":228},"piloto_10":{"x":832,"y":691,"w":320,"h":304,"anchorX":35,"anchorY":228},"piloto_11":{"x":1217,"y":693,"w":315,"h":308,"anchorX":34,"anchorY":226}},"aimFrames":[4,5,6,7],"aimFrameDuration":0.105},"parts":{"asa_distante":{"name":"Asa distante","x":1080,"y":472,"px":281,"py":262,"s":1.6,"order":0},"cauda":{"name":"Cauda","x":625,"y":664,"px":327,"py":42,"s":1.57,"order":1},"pata_distante":{"name":"Pata distante","x":938,"y":735,"px":107,"py":33,"s":0.98,"order":2},"pata_proxima":{"name":"Pata próxima","x":732,"y":730,"px":106,"py":33,"s":1.06,"order":4},"propulsor":{"name":"Propulsor","x":587,"y":736,"px":115,"py":116,"s":0.83,"order":5},"asa_proxima":{"name":"Asa próxima","x":594,"y":546,"px":288,"py":262,"s":1.93,"order":6}},"drawOrder":["asa_distante","cauda","pata_distante","corpo","pata_proxima","propulsor","asa_proxima","piloto","cockpit_frente","efeitos"],"charge":"static","powerRange":[0,100],"muzzle":{"local":[403,194],"origin":"bico","release":0.12}},"normalization":0.7938731670869524,"releaseSeconds":0.12,"femaleStatus":"candidate","ground":{"x":713.5,"y":939}},"Venex":{"version":"V01","movement":"walk","assets":["corpo","cauda_base","cauda_meio","ferrao","pinca_proxima","pinca_distante","pata_distante","pata_proxima","cockpit_frente_recorte"],"manifest":{"corpo":{"x":47,"y":28,"w":533,"h":287},"cauda_base":{"x":683,"y":22,"w":285,"h":292},"cauda_meio":{"x":1103,"y":27,"w":362,"h":301},"ferrao":{"x":102,"y":377,"w":342,"h":263},"pinca_proxima":{"x":564,"y":401,"w":423,"h":239},"pinca_distante":{"x":1094,"y":428,"w":344,"h":198},"pata_distante":{"x":679,"y":721,"w":188,"h":269},"pata_proxima":{"x":172,"y":709,"w":224,"h":280},"cockpit_frente_recorte":{"x":47,"y":28,"w":533,"h":287,"source":"corpo","mask":[[160,78],[165,95],[177,109],[195,120],[226,129],[260,133],[290,132],[320,124],[336,114],[352,100],[375,116],[375,181],[160,181]]}},"rig":{"version":"V01","canvas":{"width":1536,"height":1056},"poseFacing":"right","pilot":{"x":909,"y":579,"s":1.06,"mirror":true},"parts":{"corpo":{"x":400,"y":455,"px":0,"py":0,"s":1.5},"cockpit_frente":{"x":595,"y":530,"px":0,"py":0,"s":0.76},"cauda_base":{"px":238,"py":232,"s":1.14},"cauda_meio":{"px":92,"py":260,"s":1.08},"ferrao":{"px":37,"py":110,"s":0.82,"a":-9},"pinca_proxima":{"x":1000,"y":799,"px":48,"py":65,"s":0.9},"pinca_distante":{"x":1120,"y":710,"px":41,"py":53,"s":0.8},"cockpit_frente_recorte":{"x":400,"y":455,"px":0,"py":0,"s":1.5}},"tail":{"x":526,"y":565,"chain":[{"key":"cauda_base","ex":80,"ey":94,"recoil":-9},{"key":"cauda_meio","ex":323,"ey":83,"recoil":-8},{"key":"ferrao","ex":315,"ey":241,"recoil":-10}]},"legs":{"far":[{"x":619,"y":796,"px":144,"py":56,"s":0.69,"a":5},{"x":759,"y":795,"px":144,"py":56,"s":0.69,"a":-4},{"x":889,"y":786,"px":144,"py":56,"s":0.69,"a":-13}],"near":[{"x":539,"y":824,"px":173,"py":59,"s":0.71,"a":8},{"x":679,"y":810,"px":173,"py":59,"s":0.71,"a":-3},{"x":819,"y":796,"px":173,"py":59,"s":0.71,"a":-16}]},"drawOrder":["patas_distantes_3","cauda_chain_3","pinca_distante","corpo","piloto","cockpit_frente_recorte","patas_proximas_3","pinca_proxima","efeitos"],"charge":"static","powerRange":[0,100],"cockpitMask":[[160,78],[165,95],[177,109],[195,120],[226,129],[260,133],[290,132],[320,124],[336,114],[352,100],[375,116],[375,181],[160,181]]},"normalization":0.932426502852128,"releaseSeconds":0.04,"femaleStatus":"candidate","ground":{"x":799.5,"y":909}},"Ignarok":{"version":"V02","movement":"walk","assets":["corpo","cauda","chama","medalhao","pata_dianteira_proxima","pata_traseira_proxima","pata_dianteira_distante","pata_traseira_distante","cockpit_frente_recorte"],"manifest":{"corpo":{"x":58,"y":5,"w":446,"h":347},"cauda":{"x":624,"y":41,"w":321,"h":299},"chama":{"x":1137,"y":41,"w":270,"h":295},"medalhao":{"x":1072,"y":691,"w":393,"h":298},"pata_dianteira_proxima":{"x":138,"y":382,"w":265,"h":270},"pata_traseira_proxima":{"x":633,"y":371,"w":242,"h":282},"pata_dianteira_distante":{"x":1140,"y":375,"w":257,"h":274},"pata_traseira_distante":{"x":132,"y":687,"w":238,"h":312},"cockpit_frente_recorte":{"x":58,"y":5,"w":446,"h":347,"source":"corpo","mask":[[79,141],[91,153],[103,166],[132,178],[163,183],[197,184],[223,178],[241,168],[245,153],[256,143],[266,155],[270,208],[235,253],[154,235],[79,190]]}},"rig":{"version":"V02","canvas":{"width":1536,"height":1056},"viewScale":0.91,"poseFacing":"right","pilot":{"x":829,"y":452,"s":1.03,"mirror":true,"aimFrames":[4,5,6,7],"aimFrameDuration":0.105},"parts":{"corpo":{"x":480,"y":230,"px":0,"py":0,"s":1.6},"cockpit_frente_recorte":{"x":480,"y":230,"px":0,"py":0,"s":1.6},"cauda":{"x":570,"y":655,"px":284,"py":216,"s":1.15},"chama":{"px":132,"py":273,"s":1.04},"pata_dianteira_proxima":{"x":945,"y":698,"px":117,"py":62,"s":0.92,"phase":0},"pata_traseira_proxima":{"x":625,"y":698,"px":101,"py":72,"s":0.92,"phase":1},"pata_dianteira_distante":{"x":1018,"y":673,"px":111,"py":61,"s":0.85,"phase":1},"pata_traseira_distante":{"x":738,"y":672,"px":105,"py":83,"s":0.82,"phase":0},"medalhao":{"x":714,"y":641,"px":203,"py":150,"s":0.78}},"tailTip":{"x":125,"y":15},"cockpitMask":[[79,141],[91,153],[103,166],[132,178],[163,183],[197,184],[223,178],[241,168],[245,153],[256,143],[266,155],[270,208],[235,253],[154,235],[79,190]],"drawOrder":["cauda","chama","pata_traseira_distante","pata_dianteira_distante","corpo","piloto","cockpit_frente_recorte","pata_traseira_proxima","pata_dianteira_proxima","medalhao","mandibula_recorte_runtime","efeitos"],"charge":"static after pilot aim transition","powerRange":[0,100],"jaw":{"pivot":[324,182],"polygon":[[318,174],[332,171],[346,180],[359,190],[365,183],[370,187],[374,198],[380,193],[386,205],[398,203],[405,197],[411,202],[411,222],[395,239],[372,244],[370,228],[351,216],[332,206],[318,199]],"aimAngle":0.055,"fireAngle":0.12,"prepare":0.4,"release":0.12},"mouth":{"x":398,"y":194}},"normalization":0.906860130161101,"releaseSeconds":0.12,"femaleStatus":"candidate","ground":{"x":722,"y":855}},"Lithorn":{"version":"V02","movement":"walk","assets":["corpo","braco_proximo","antebraco_proximo","mao_proxima","mao_aberta","braco_distante","pata_proxima","pata_distante","pedra","cockpit_frente_recorte"],"manifest":{"corpo":{"x":72,"y":17,"w":483,"h":310},"braco_proximo":{"x":696,"y":12,"w":232,"h":321},"antebraco_proximo":{"x":1109,"y":10,"w":295,"h":322},"mao_proxima":{"x":175,"y":382,"w":244,"h":260},"mao_aberta":{"x":1105,"y":708,"w":306,"h":278},"braco_distante":{"x":611,"y":344,"w":314,"h":320},"pata_proxima":{"x":1136,"y":352,"w":221,"h":298},"pata_distante":{"x":165,"y":689,"w":227,"h":309},"pedra":{"x":586,"y":685,"w":336,"h":314},"cockpit_frente_recorte":{"x":72,"y":17,"w":483,"h":310,"source":"corpo","mask":[[142,105],[155,128],[180,143],[205,150],[235,153],[263,150],[292,143],[309,130],[322,117],[330,164],[320,180],[140,180]]}},"rig":{"viewScale":0.86,"bodyPivot":{"x":770,"y":700},"pilot":{"x":810,"y":420,"s":1.0},"cockpitMask":[[142,105],[155,128],[180,143],[205,150],[235,153],[263,150],[292,143],[309,130],[322,117],[330,164],[320,180],[140,180]],"parts":{"corpo":{"x":350,"y":240,"px":0,"py":0,"s":1.7},"cockpit_frente_recorte":{"x":350,"y":240,"px":0,"py":0,"s":1.7},"braco_proximo":{"px":168,"py":140,"s":1.32},"antebraco_proximo":{"px":75,"py":75,"s":1.15},"mao_proxima":{"px":104,"py":82,"s":1.2},"mao_aberta":{"px":87,"py":80,"s":1.1},"braco_distante":{"x":1030,"y":580,"px":147,"py":38,"s":1.4,"phase":1},"pata_proxima":{"x":486,"y":675,"px":111,"py":50,"s":1.24,"phase":1},"pata_distante":{"x":670,"y":668,"px":111,"py":50,"s":1.12,"phase":0},"pedra":{"px":168,"py":157,"s":0.63}},"arm":{"x":840,"y":605,"elbow":{"x":104,"y":194},"wrist":{"x":184,"y":192},"grip":{"x":208,"y":177},"aim":[-44,-3,-15],"windup":[-100,-15,5],"releasePose":[-82,-7,3],"prepare":0.4,"release":0.26},"crystals":[{"x":468,"y":338},{"x":542,"y":286},{"x":610,"y":322},{"x":1040,"y":425}]},"normalization":0.9883720930232558,"releaseSeconds":0.26,"femaleStatus":"candidate","ground":{"x":799.5,"y":950}},"Cryon":{"version":"V01","movement":"walk","assets":["corpo","tromba_base","tromba_ponta","pata_dianteira_proxima","pata_traseira_proxima","pata_dianteira_distante","pata_traseira_distante","gelo","cockpit_frente_recorte"],"manifest":{"corpo":{"x":34,"y":20,"w":527,"h":311},"tromba_base":{"x":642,"y":44,"w":298,"h":264},"tromba_ponta":{"x":1183,"y":79,"w":221,"h":200},"pata_dianteira_proxima":{"x":157,"y":349,"w":210,"h":298},"pata_traseira_proxima":{"x":660,"y":351,"w":211,"h":296},"pata_dianteira_distante":{"x":1163,"y":353,"w":213,"h":295},"pata_traseira_distante":{"x":149,"y":694,"w":225,"h":306},"gelo":{"x":649,"y":725,"w":237,"h":232},"cockpit_frente_recorte":{"x":34,"y":20,"w":527,"h":311,"source":"corpo","mask":[[140,83],[160,96],[185,108],[225,111],[265,107],[292,97],[311,82],[315,105],[308,125],[142,125]]}},"rig":{"viewScale":0.85,"bodyPivot":{"x":770,"y":700},"pilot":{"x":800,"y":374,"s":1.0},"cockpitMask":[[140,83],[160,96],[185,108],[225,111],[265,107],[292,97],[311,82],[315,105],[308,125],[142,125]],"parts":{"corpo":{"x":340,"y":265,"px":0,"py":0,"s":1.58},"cockpit_frente_recorte":{"x":340,"y":265,"px":0,"py":0,"s":1.58},"tromba_base":{"px":47,"py":172,"s":0.77},"tromba_ponta":{"px":42,"py":145,"s":0.7},"gelo":{"px":115,"py":114,"s":0.4},"cristais":{"px":125,"py":125,"s":0.5},"pata_dianteira_proxima":{"x":870,"y":642,"px":130,"py":63,"s":1.18,"phase":0},"pata_traseira_proxima":{"x":480,"y":642,"px":130,"py":63,"s":1.18,"phase":1},"pata_dianteira_distante":{"x":960,"y":640,"px":125,"py":65,"s":1.04,"phase":1},"pata_traseira_distante":{"x":600,"y":643,"px":125,"py":65,"s":1.04,"phase":0}},"trunk":{"x":1035,"y":530,"joint":{"x":245,"y":55},"muzzle":{"x":183,"y":37},"aim":[-5,-8],"releasePose":[4,6],"prepare":0.4,"release":0.26},"crystals":[{"x":490,"y":385},{"x":550,"y":347},{"x":820,"y":310}]},"normalization":1.0,"releaseSeconds":0.26,"femaleStatus":"candidate","ground":{"x":812,"y":857}}},"pilotM":{"piloto_00":{"x":61,"y":21,"w":330,"h":316,"anchorX":32,"anchorY":235},"piloto_01":{"x":447,"y":21,"w":321,"h":315,"anchorX":31,"anchorY":235},"piloto_02":{"x":832,"y":22,"w":320,"h":314,"anchorX":35,"anchorY":234},"piloto_03":{"x":1216,"y":21,"w":315,"h":315,"anchorX":35,"anchorY":235},"piloto_04":{"x":62,"y":356,"w":325,"h":311,"anchorX":32,"anchorY":232},"piloto_05":{"x":446,"y":361,"w":336,"h":306,"anchorX":32,"anchorY":227},"piloto_06":{"x":826,"y":364,"w":339,"h":303,"anchorX":39,"anchorY":224},"piloto_07":{"x":1199,"y":360,"w":336,"h":303,"anchorX":54,"anchorY":227},"piloto_08":{"x":40,"y":693,"w":349,"h":308,"anchorX":54,"anchorY":227},"piloto_09":{"x":449,"y":691,"w":314,"h":306,"anchorX":30,"anchorY":228},"piloto_10":{"x":832,"y":691,"w":320,"h":304,"anchorX":35,"anchorY":228},"piloto_11":{"x":1217,"y":693,"w":315,"h":308,"anchorX":34,"anchorY":226}},"pilotF":{"piloto_00":{"w":328,"h":270,"anchorX":33,"anchorY":200,"scale":1.12},"piloto_01":{"w":318,"h":270,"anchorX":32,"anchorY":200,"scale":1.12},"piloto_02":{"w":319,"h":270,"anchorX":32,"anchorY":200,"scale":1.12},"piloto_03":{"w":320,"h":270,"anchorX":32,"anchorY":200,"scale":1.12},"piloto_04":{"w":325,"h":276,"anchorX":32,"anchorY":207,"scale":1.12},"piloto_05":{"w":319,"h":276,"anchorX":32,"anchorY":207,"scale":1.12},"piloto_06":{"w":324,"h":275,"anchorX":32,"anchorY":206,"scale":1.12},"piloto_07":{"w":314,"h":271,"anchorX":34,"anchorY":202,"scale":1.12},"piloto_08":{"w":342,"h":261,"anchorX":45,"anchorY":191,"scale":1.12},"piloto_09":{"w":318,"h":258,"anchorX":32,"anchorY":188,"scale":1.12},"piloto_10":{"w":319,"h":258,"anchorX":32,"anchorY":188,"scale":1.12},"piloto_11":{"w":320,"h":261,"anchorX":30,"anchorY":191,"scale":1.12}}};
// V01 treino: aceita texturas originais ou retângulos de um atlas RGBA sem redimensionamento.
// CEN05R: sample measured opaque soles in their actual rendered pose. Optional output only.
const FB_SOLE_POINTS=Object.freeze({"Ignarok":{"pata_dianteira_proxima":[[40.5,222],[58.5,243],[77.5,248],[95.5,249],[113.5,251],[132.5,257],[150.5,266],[168.5,246],[187.5,248],[205.5,255],[223.5,250],[242.5,244],[260.5,237]],"pata_traseira_proxima":[[14.5,240],[33.5,261],[51.5,264],[70.5,264],[88.5,264],[107.5,268],[126.5,277],[144.5,260],[163.5,262],[181.5,270],[200.5,255],[218.5,260],[237.5,253]],"pata_dianteira_distante":[[36.5,196],[54.5,252],[72.5,257],[90.5,257],[108.5,257],[126.5,259],[144.5,266],[162.5,266],[180.5,252],[198.5,257],[216.5,262],[234.5,250],[252.5,244]],"pata_traseira_distante":[[13.5,265],[31.5,289],[50.5,296],[68.5,297],[86.5,296],[105.5,296],[123.5,301],[141.5,308],[160.5,290],[178.5,294],[196.5,298],[215.5,287],[233.5,283]]},"Lithorn":{"mao_proxima":[[6.5,186],[25.5,245],[45.5,248],[64.5,252],[84.5,255],[103.5,255],[123.5,251],[142.5,254],[161.5,253],[181.5,248],[200.5,249],[220.5,244],[239.5,207]],"braco_distante":[[104.5,227],[121.5,242],[138.5,260],[155.5,305],[172.5,311],[189.5,313],[207.5,316],[224.5,315],[241.5,314],[258.5,313],[275.5,310],[292.5,308],[309.5,278]],"pata_proxima":[[4.5,273],[22.5,288],[39.5,290],[57.5,291],[75.5,291],[92.5,294],[110.5,294],[128.5,293],[145.5,290],[163.5,290],[181.5,286],[198.5,285],[216.5,274]],"pata_distante":[[3.5,282],[21.5,299],[38.5,301],[56.5,302],[73.5,302],[91.5,303],[109.5,305],[126.5,305],[144.5,302],[161.5,302],[179.5,299],[196.5,296],[214.5,284]]},"Venex":{"pata_distante":[[5.5,196],[10.5,217],[16.5,233],[21.5,242],[26.5,250],[31.5,256],[37.5,261],[42.5,264],[47.5,264],[52.5,231],[58.5,210],[63.5,199],[68.5,190]],"pata_proxima":[[4.5,210],[10.5,239],[15.5,253],[21.5,265],[26.5,271],[32.5,276],[37.5,275],[43.5,252],[48.5,238],[54.5,225],[59.5,216],[65.5,207],[70.5,199]]},"Cryon":{"pata_dianteira_proxima":[[14.5,268],[30.5,285],[45.5,289],[61.5,291],[76.5,293],[92.5,294],[108.5,293],[123.5,294],[139.5,294],[154.5,293],[170.5,291],[185.5,290],[201.5,279]],"pata_traseira_proxima":[[13.5,220],[28.5,284],[44.5,287],[59.5,289],[74.5,291],[90.5,292],[105.5,291],[120.5,292],[136.5,292],[151.5,291],[166.5,289],[182.5,288],[197.5,276]],"pata_dianteira_distante":[[20.5,260],[36.5,281],[51.5,286],[67.5,288],[83.5,290],[98.5,291],[114.5,291],[130.5,291],[145.5,291],[161.5,290],[177.5,288],[192.5,286],[208.5,274]],"pata_traseira_distante":[[26.5,268],[42.5,291],[58.5,296],[74.5,298],[90.5,301],[106.5,302],[122.5,301],[138.5,302],[154.5,302],[170.5,300],[186.5,298],[202.5,297],[218.5,280]]}});
function fbCollectSoles(out,name,key,ctx,px,py){
 if(!out)return;const list=FB_SOLE_POINTS[name]?.[key];if(!list)return;
 const t=ctx.getTransform();for(const [x,y] of list){const lx=x-px,ly=y-py;out.push([t.a*lx+t.c*ly+t.e,t.b*lx+t.d*ly+t.f])}
}
function texture(ctx,im,x,y,w,h){
 if(im.atlas){const [sx,sy,sw,sh]=im.rect;ctx.drawImage(im.atlas,sx,sy,sw,sh,x,y,w??sw,h??sh)}
 else if(w===undefined)ctx.drawImage(im,x,y);
 else ctx.drawImage(im,x,y,w,h);
}
function factoryZephy(IM,M,RIG,shared){
 let ctx=null,origin=null;const canvas={width:1536,height:1056},ready=true;
 const inert={classList:{remove(){},toggle(){}},textContent:''},$=()=>inert,document={querySelectorAll:()=>[]};
 function capture(p){let t=ctx.getTransform();origin={x:t.a*p.x+t.c*p.y+t.e,y:t.b*p.x+t.d*p.y+t.f}}
 function drawPilotTexture(k){if(S.presentation?.drawPilot?.(ctx,S.gender))return;let gender=S.gender==='F'?'F':'M',a=shared[gender].manifest[k],im=shared[gender].images[k],sc=a.scale||1;ctx.save();ctx.scale(sc,sc);texture(ctx,im,-a.anchorX,-a.anchorY);ctx.restore()}
 const S={mode:'idle', t:0, paused:false, flip:false, power:60, shotPower:0.6, wing:1, speed:1, showPilot:true, showFX:true, anchors:false, ref:false, fireAt:null, damageAt:null, last:0,aimAt:null,queued:false};
const BODY={x:490,y:120,s:2.08};
const PARTS={
 asa_distante:{name:'Asa distante',x:1080,y:472,px:281,py:262,s:1.60,order:0},
 cauda:{name:'Cauda',x:625,y:664,px:327,py:42,s:1.57,order:1},
 pata_distante:{name:'Pata distante',x:938,y:735,px:107,py:33,s:.98,order:2},
 pata_proxima:{name:'Pata próxima',x:732,y:730,px:106,py:33,s:1.06,order:4},
 propulsor:{name:'Propulsor',x:587,y:736,px:115,py:116,s:.83,order:5},
 asa_proxima:{name:'Asa próxima',x:594,y:546,px:288,py:262,s:1.93,order:6}
};
const palette=['#0bf','#ffe08b','#44faff'];
function component(k,a=0,dx=0,dy=0,scale=1){const p=PARTS[k],im=IM[k];ctx.save();ctx.translate(p.x+dx,p.y+dy);ctx.rotate(a);ctx.scale(p.s*scale,p.s*scale);texture(ctx,im,-p.px,-p.py);ctx.restore();}
function marker(x,y,l){ctx.save();ctx.strokeStyle='#78ffba';ctx.fillStyle='#d4ffe9';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(x-15,y);ctx.lineTo(x+15,y);ctx.moveTo(x,y-15);ctx.lineTo(x,y+15);ctx.stroke();ctx.font='20px system-ui';ctx.fillText(l,x+15,y-12);ctx.restore()}
function setMode(m){S.mode=m;S.ref=false;$('reference').classList.remove('active');S.fireAt=null;S.queued=false;S.aimAt=m==='aim'?S.t:null;S.damageAt=m==='damage'?S.t:null;document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===m));}
function pilotFrame(fire){if(S.mode==='damage'){let e=S.damageAt===null?0:S.t-S.damageAt;return e<.16?8:e<.38?9:e<.68?10:11;}if(fire!==null)return 7;if(S.mode==='aim')return 4+Math.max(0,Math.min(3,Math.floor((S.t-S.aimAt)/.105)));let p=S.t%3.3;return p<1.45?0:p<1.65?2:p<2.25?1:3}
function drawPilot(frame){const key='piloto_'+String(frame).padStart(2,'0'),a=M[key],im=IM[key];ctx.save();ctx.translate(866,435);ctx.scale(-1.29,1.29);drawPilotTexture(key);ctx.restore()}
function muzzle(){return {x:BODY.x+403*BODY.s,y:BODY.y+194*BODY.s}}
function orb(x,y,p,t){let r=12+20*p;ctx.save();let g=ctx.createRadialGradient(x-r*.25,y-r*.25,1,x,y,r);g.addColorStop(0,'#fff');g.addColorStop(.38,'#a5ffff');g.addColorStop(.78,'#02d4ff');g.addColorStop(1,'#087bcf');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.restore()}
function pulse(x,y,r,alpha){ctx.save();let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(110,245,255,'+alpha+')');g.addColorStop(.35,'rgba(0,205,255,'+alpha*.35+')');g.addColorStop(1,'rgba(0,180,255,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore()}
function lightning(x,y,a,length,alpha){ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.globalAlpha=alpha;ctx.lineCap='round';ctx.lineJoin='round';let points=[[0,0],[length*.21,-18],[length*.31,13],[length*.53,-12],[length*.72,17],[length,0]];for(let [color,width] of [['#05c7ff',17],['#a1faff',7],['#fff',3]]){ctx.beginPath();points.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}ctx.restore()}
function charge(m,t,p){
 // Raios concentram-se na ponta do bico.
 const beat=.72+.28*Math.sin(t*13),n=Math.ceil(1+5*p),phase=Math.floor(t*17);
 pulse(m.x-14,m.y,30+90*p,(.14+.58*p)*beat);
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 for(let i=0;i<n;i++){let a=i*2.399+phase*.67,rad=22+42*p+(i%2)*10;let sx=m.x-40+Math.cos(a)*15,sy=m.y+Math.sin(a)*rad;let pts=[[sx,sy],[m.x-27+Math.sin(a*3)*13,sy*.35+m.y*.65],[m.x-11, m.y+Math.sin(a+1)*rad*.37],[m.x+4,m.y+Math.sin(a+2)*8]];for(let [color,width] of [['#09baff',5+9*p],['#b0faff',2+3*p],['#fff',1+1.5*p]]){ctx.globalAlpha=(.15+.7*p)*beat;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();pts.forEach(([x,y],j)=>j?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke()}}
 for(let i=0;i<Math.ceil(p*10);i++){let a=phase*.47+i*2.4,r=22+45*p;ctx.fillStyle='#d7ffff';ctx.globalAlpha=.3+.55*p;ctx.beginPath();ctx.arc(m.x+Math.cos(a)*r,m.y+Math.sin(a)*r,1+2*p,0,2*Math.PI);ctx.fill()}ctx.restore();
}
function render(){
 
 let t=S.t;if(S.queued&&t-S.aimAt>=.4){S.queued=false;if(S.power>0){S.shotPower=S.power/100;S.fireAt=t}}let fly=S.mode==='fly',aim=S.mode==='aim',hurt=S.mode==='damage'&&S.damageAt!==null?Math.max(0,1-(t-S.damageAt)/.7):0;
 let fire=S.fireAt===null?null:t-S.fireAt;if(fire!==null&&fire>.95){setMode('idle');fire=null;aim=false}
 let theta=0,locked=aim||fire!==null;
 let power=fire===null?S.power/100:S.shotPower;
 let bob=locked?0:(fly?18:7)*Math.sin(t*(fly?4.5:2.5)),recoil=fire===null?0:(fire<.12?0:(10+20*power)*Math.sin(Math.min(1,(fire-.12)/.07)*Math.PI/2)*Math.exp(-Math.max(0,fire-.19)*9));
 let wag=locked?0:(fly?.27:.045)*S.wing*Math.sin(t*(fly?8:2.8)),tail=locked?0:(fly?.095:.025)*Math.sin(t*(fly?8:2.8)-1.1);
 let leg=locked?0:(fly?.15:.026)*Math.sin(t*(fly?8:2.8)+.6);
 let baseAngle=(fly?-.035:0)+hurt*.025*Math.sin(t*65);
 ctx.save();ctx.translate(768,530);let viewScale=fly?.80-Math.max(0,S.wing-1)*.10:.83;ctx.scale(S.flip?-viewScale:viewScale,viewScale);ctx.translate(-768,-530);
 ctx.save();ctx.translate(hurt*9*Math.sin(t*70)-recoil,bob);ctx.translate(768,540);ctx.rotate(baseAngle);ctx.translate(-768,-540);
 component('asa_distante',wag*.85-.035);
 component('cauda',tail);
 component('pata_distante',-leg-.025);
 texture(ctx,IM.corpo,BODY.x,BODY.y,BODY.s*M.corpo.w,BODY.s*M.corpo.h);
 component('pata_proxima',leg);
 component('propulsor',0);
 component('asa_proxima',wag);
 if(S.showPilot){drawPilot(pilotFrame(fire));ctx.save();ctx.beginPath();ctx.rect(0,0,1536,1056);ctx.moveTo(PARTS.asa_proxima.x+139,PARTS.asa_proxima.y);ctx.arc(PARTS.asa_proxima.x,PARTS.asa_proxima.y,139,0,2*Math.PI);ctx.clip('evenodd');texture(ctx,IM.cockpit_frente,BODY.x,BODY.y,BODY.s*M.corpo.w,BODY.s*M.corpo.h);ctx.restore()}
 const m=muzzle();capture(m);
 if(S.showFX){let q=.13+.08*Math.sin(t*5);pulse(594,546,110,q);pulse(587,736,84,q);
  if(aim&&fire===null&&power>0){charge(m,t,power);let a=.45+.15*Math.sin(t*9);lightning(313,430,.22,130,a*power);lightning(491,535,-.22,105,a*power);pulse(594,546,100,a*power)}
  if(fly){let f=.35+.18*Math.sin(t*10);lightning(442,786,Math.PI-.35,110,f);lightning(475,818,Math.PI-.30,82,f*.8)}
  if(fire!==null&&fire>=.12&&fire<.30){let f=1-(fire-.12)/.18;pulse(m.x,m.y,75+40*power,f*power);lightning(m.x,m.y,0,60+55*power,f*power)}

 }
 if(S.anchors){Object.entries(PARTS).forEach(([k,p])=>marker(p.x,p.y,p.name));marker(866,435,'Piloto / joystick');marker(m.x,m.y,'Bico / origem');}
 ctx.restore();
 if(S.demoProjectile&&fire!==null&&fire>=.12){let d=fire-.12,x=m.x+(320+460*power)*d,y=m.y-100*d+180*d*d;if(S.showFX){pulse(x,y,40+30*power,.7);lightning(x-30,y,0,35+40*power,.7)}orb(x,y,power,t)}
 ctx.restore();$('modeLabel').textContent=(fire!==null?'Disparo · '+Math.round(S.shotPower*100)+'%':({idle:'Repouso',aim:(t-S.aimAt<.4?'Preparação · ':'Mira estática · ')+S.power+'%',fly:'Voo',damage:'Dano'})[S.mode]);
}

 return function draw(target,options={}){
 ctx=target;origin=null;
 let mode=options.mode||'idle';if(mode==='move')mode='fly';
 if(!['idle','aim','fly','walk','damage'].includes(mode))throw Error('Modo inválido: '+mode);
 if(mode==='walk'&&'fly'==='fly')mode='fly';if(mode==='fly'&&'fly'==='walk')mode='walk';
 let t=Number(options.time)||0,progress=Math.max(0,Number(options.elapsed)||0);
 Object.assign(S,{mode,t,aimAt:t-progress,fireAt:options.fireElapsed==null?null:t-Math.max(0,Number(options.fireElapsed)),damageAt:t-progress,power:Math.max(0,Math.min(100,options.power??60)),shotPower:Math.max(0,Math.min(100,options.shotPower??options.power??60))/100,wing:options.amplitude??1,flip:Boolean(options.flip),gender:options.gender==='F'?'F':'M',showPilot:options.showPilot!==false,showFX:options.showFX!==false,anchors:!!options.anchors,ref:false,queued:false,demoProjectile:!!options.demoProjectile});
 S.presentation=options.presentation||null;
 if(!shared[S.gender])throw Error('Piloto '+S.gender+' não carregado');
 ctx.save();ctx.translate(options.x??0,options.y??0);let scale=options.scale??1;ctx.scale(scale,scale);
 try{render()}finally{S.presentation=null;ctx.restore()}return origin;
 }
}

function factoryVenex(IM,M,RIG,shared){
 let ctx=null,origin=null,contacts=null;const canvas={width:1536,height:1056},ready=true;
 const inert={classList:{remove(){},toggle(){}},textContent:''},$=()=>inert,document={querySelectorAll:()=>[]};
 function capture(p){let t=ctx.getTransform();origin={x:t.a*p.x+t.c*p.y+t.e,y:t.b*p.x+t.d*p.y+t.f}}
 function drawPilotTexture(k){if(S.presentation?.drawPilot?.(ctx,S.gender))return;let gender=S.gender==='F'?'F':'M',a=shared[gender].manifest[k],im=shared[gender].images[k],sc=a.scale||1;ctx.save();ctx.scale(sc,sc);texture(ctx,im,-a.anchorX,-a.anchorY);ctx.restore()}
 const S={mode:'idle',t:0,last:0,power:60,shotPower:.6,fireAt:null,damageAt:null,paused:false,flip:false,wing:1,speed:1,showPilot:true,showFX:true,anchors:false,ref:false};
const rad=Math.PI/180;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function point(x,y,a,dx,dy){return {x:x+Math.cos(a)*dx-Math.sin(a)*dy,y:y+Math.sin(a)*dx+Math.cos(a)*dy}}
function piece(k,p,x=p.x,y=p.y,angle=0,mirror=false){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle+(p.a||0)*rad);ctx.scale(p.s*(mirror?-1:1),p.s);texture(ctx,IM[k],-p.px,-p.py);fbCollectSoles(contacts,'Venex',k,ctx,p.px,p.py);ctx.restore();
}
function marker(x,y,label){
 ctx.save();ctx.strokeStyle='#a2fb67';ctx.fillStyle='#ceffaf';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(x-12,y);ctx.lineTo(x+12,y);ctx.moveTo(x,y-12);ctx.lineTo(x,y+12);ctx.stroke();ctx.font='18px system-ui';ctx.fillText(label,x+12,y-10);ctx.restore()
}
function setMode(m){S.mode=m;S.ref=false;S.fireAt=null;S.damageAt=m==='damage'?S.t:null;$('reference').classList.remove('active');document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===m))}
function pilotFrame(fire){
 if(S.mode==='damage'){let e=S.t-S.damageAt;return e<.16?8:e<.38?9:e<.68?10:11}
 if(fire!==null)return 7;if(S.mode==='aim')return 4+Math.max(0,Math.min(3,Math.floor((S.t-S.aimAt)/.105)));
 let p=S.t%3.4;return p<1.1?0:p<1.25?2:p<2.1?1:3;
}
function drawPilot(frame,recoil){
 const k='piloto_'+String(frame).padStart(2,'0'),p=RIG.pilot,a=M[k];ctx.save();ctx.translate(p.x,p.y);ctx.rotate(-recoil*.01);ctx.scale(-p.s,p.s);drawPilotTexture(k);ctx.restore()
}
function pulse(x,y,r,a){
 if(a<=0)return;ctx.save();let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(213,255,96,'+a+')');g.addColorStop(.33,'rgba(136,238,28,'+a*.8+')');g.addColorStop(1,'rgba(81,200,0,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore()
}
function venom(p,t,power){
 if(power===0)return;
 const b=.78+.22*Math.sin(t*9);pulse(p.x,p.y,18+53*power,(.16+.70*power)*b);
 ctx.save();ctx.lineWidth=2+power*2;ctx.strokeStyle='#baff55';ctx.globalAlpha=(.3+.5*power)*b;ctx.beginPath();ctx.arc(p.x,p.y,13+26*power,t*2,t*2+Math.PI*1.45);ctx.stroke();
 for(let i=0;i<Math.ceil(3+10*power);i++){let a=i*2.399+t*1.8,r=(12+32*power)*(1+.15*Math.sin(t*6+i));ctx.fillStyle=i%2?'#dfffac':'#8cf839';ctx.beginPath();ctx.arc(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r,1+3*power,0,Math.PI*2);ctx.fill()}
 ctx.restore()
}
function tail(t,mode,recoil){
 let x=RIG.tail.x,y=RIG.tail.y,a=0,marks=[],segments=[];let last;
 for(let i=0;i<RIG.tail.chain.length;i++){
  let seg=RIG.tail.chain[i],p=RIG.parts[seg.key];
  let motion=mode==='idle'?Math.sin(t*2.1-i*.65)*1.5*S.wing:mode==='walk'?Math.sin(t*5-i*.7)*2.2*S.wing:0;
  a+=(motion+recoil*seg.recoil+(S.presentation?.motion?.venexTail||0))*rad;
  segments.push({key:seg.key,p,x,y,a});
  marks.push({x,y,label:'Cauda '+(i+1)});
  let next=point(x,y,a+(p.a||0)*rad,(seg.ex-p.px)*p.s,(seg.ey-p.py)*p.s);
  x=next.x;y=next.y;last=next;
 }
 for(let seg of segments.reverse())piece(seg.key,seg.p,seg.x,seg.y,seg.a);
 return {tip:last,marks,a};
}
function legs(side,t,mode){
 let list=RIG.legs[side],key=side==='far'?'pata_distante':'pata_proxima',marks=[];
 for(let i=0;i<3;i++){
  const p=list[i],phase=t*8+(i%2)*Math.PI+(side==='far'?Math.PI:0),walking=mode==='walk';
  // Alternância em trípodes. As peças são rígidas e giram no pivô fixo da raiz; sem IK de contato.
  const swing=walking?Math.sin(phase):0;
  let x=p.x,y=p.y,angle=(p.a||0)*rad+swing*0.20*S.wing;
  piece(key,{...p,a:0},x,y,angle);
  marks.push({x,y,label:(side==='far'?'D':'P')+(i+1)});
 }
 return marks;
}
function render(){
 
 let t=S.t,fire=S.fireAt===null?null:t-S.fireAt;if(fire!==null&&fire>=1){S.fireAt=null;fire=null}
 let mode=fire!==null?'aim':S.mode,locked=mode==='aim',power=fire===null?S.power/100:S.shotPower;
 let recoil=fire===null?0:power*Math.sin(Math.min(fire/.16,1)*Math.PI/2)*Math.exp(-Math.max(0,fire-.13)*8);
 let bob=locked?0:(mode==='walk'?2.5:1.7)*Math.sin(t*(mode==='walk'?16:2.5));
 ctx.save();ctx.translate(768,528);ctx.scale(S.flip?-.86:.86,.86);ctx.translate(-768,-528);ctx.translate(0,bob);
 let marks=legs('far',t,mode);
 const tl=tail(t,mode,recoil);capture(tl.tip);
 piece('pinca_distante',RIG.parts.pinca_distante,undefined,undefined,(mode==='walk'?.04*Math.sin(t*8+Math.PI):0)+(S.presentation?.motion?.venexClaw||0));
 piece('corpo',RIG.parts.corpo);
 if(S.showPilot)drawPilot(pilotFrame(fire),recoil);
 if(S.showPilot)piece('cockpit_frente_recorte',RIG.parts.cockpit_frente_recorte);
 marks.push(...legs('near',t,mode));
 piece('pinca_proxima',RIG.parts.pinca_proxima,undefined,undefined,(mode==='walk'?.06*Math.sin(t*8):0)+(S.presentation?.motion?.venexClaw||0));
 if(S.showFX){
  const p=tl.tip;
  if(mode==='aim'&&fire===null)venom(p,t,power);
  if(fire!==null){
   let flash=Math.max(0,1-fire/.24);pulse(p.x,p.y,36+72*power,flash*power*.9);
   if(S.demoProjectile&&fire>.04&&fire<.8){
    const d=(fire-.04)*700, bx=p.x+d,by=p.y+Math.sin(fire*4)*85+fire*75;
    ctx.save();ctx.globalAlpha=Math.max(0,1-fire/.85);pulse(bx,by,25+22*power,.8);ctx.fillStyle='#e1ff80';ctx.beginPath();ctx.ellipse(bx,by,11+14*power,7+7*power,.15,0,Math.PI*2);ctx.fill();ctx.restore()
   }
  }
 }
 if(S.anchors){for(const p of [...marks,...tl.marks])marker(p.x,p.y,p.label);marker(tl.tip.x,tl.tip.y,'Ferrão');marker(RIG.pilot.x,RIG.pilot.y,'Joystick');for(let k of ['pinca_distante','pinca_proxima']){let p=RIG.parts[k];marker(p.x,p.y,k)}}
 ctx.restore();
 $('modeLabel').textContent=fire!==null?'Disparo · '+Math.round(S.shotPower*100)+'%':({idle:'Repouso',aim:'Mira estática · '+S.power+'%',walk:'Caminhada · 6 patas',damage:'Dano'})[S.mode];
}

 return function draw(target,options={}){
 ctx=target;origin=null;contacts=Array.isArray(options.contacts)?options.contacts:null;
 let mode=options.mode||'idle';if(mode==='move')mode='walk';
 if(!['idle','aim','fly','walk','damage'].includes(mode))throw Error('Modo inválido: '+mode);
 if(mode==='walk'&&'walk'==='fly')mode='fly';if(mode==='fly'&&'walk'==='walk')mode='walk';
 let t=Number(options.time)||0,progress=Math.max(0,Number(options.elapsed)||0);
 Object.assign(S,{mode,t,aimAt:t-progress,fireAt:options.fireElapsed==null?null:t-Math.max(0,Number(options.fireElapsed)),damageAt:t-progress,power:Math.max(0,Math.min(100,options.power??60)),shotPower:Math.max(0,Math.min(100,options.shotPower??options.power??60))/100,wing:options.amplitude??1,flip:Boolean(options.flip),gender:options.gender==='F'?'F':'M',showPilot:options.showPilot!==false,showFX:options.showFX!==false,anchors:!!options.anchors,ref:false,queued:false,demoProjectile:!!options.demoProjectile});
 S.presentation=options.presentation||null;
 if(!shared[S.gender])throw Error('Piloto '+S.gender+' não carregado');
 ctx.save();ctx.translate(options.x??0,options.y??0);let scale=options.scale??1;ctx.scale(scale,scale);
 try{render()}finally{S.presentation=null;contacts=null;ctx.restore()}return origin;
 }
}

function factoryIgnarok(IM,M,RIG,shared){
 let ctx=null,origin=null,contacts=null;const canvas={width:1536,height:1056},ready=true;
 const inert={classList:{remove(){},toggle(){}},textContent:''},$=()=>inert,document={querySelectorAll:()=>[]};
 function capture(p){let t=ctx.getTransform();origin={x:t.a*p.x+t.c*p.y+t.e,y:t.b*p.x+t.d*p.y+t.f}}
 function drawPilotTexture(k){if(S.presentation?.drawPilot?.(ctx,S.gender))return;let gender=S.gender==='F'?'F':'M',a=shared[gender].manifest[k],im=shared[gender].images[k],sc=a.scale||1;ctx.save();ctx.scale(sc,sc);texture(ctx,im,-a.anchorX,-a.anchorY);ctx.restore()}
 const S={mode:'idle',t:0,last:0,power:60,shotPower:.6,fireAt:null,aimAt:null,damageAt:null,paused:false,flip:false,wing:1,speed:1,showPilot:true,showFX:true,anchors:false,ref:false,queued:false};
const rad=Math.PI/180;
function point(x,y,a,dx,dy){return{x:x+Math.cos(a)*dx-Math.sin(a)*dy,y:y+Math.sin(a)*dx+Math.cos(a)*dy}}
function piece(k,p,x=p.x,y=p.y,angle=0,sx=1,sy=sx){ctx.save();ctx.translate(x,y);ctx.rotate(angle+(p.a||0)*rad);ctx.scale(p.s*sx,p.s*sy);texture(ctx,IM[k],-p.px,-p.py);fbCollectSoles(contacts,'Ignarok',k,ctx,p.px,p.py);ctx.restore()}
function marker(x,y,label){ctx.save();ctx.strokeStyle='#ffe76e';ctx.fillStyle='#fff0b2';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(x-12,y);ctx.lineTo(x+12,y);ctx.moveTo(x,y-12);ctx.lineTo(x,y+12);ctx.stroke();ctx.font='18px system-ui';ctx.fillText(label,x+12,y-10);ctx.restore()}
function setMode(m){
 S.mode=m;S.ref=false;S.fireAt=null;S.queued=false;S.damageAt=m==='damage'?S.t:null;S.aimAt=m==='aim'?S.t:null;
 $('reference').classList.remove('active');document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===m))
}
function pilotFrame(fire){
 if(S.mode==='damage'){let e=S.t-S.damageAt;return e<.16?8:e<.38?9:e<.68?10:11}
 if(fire!==null)return RIG.pilot.aimFrames.at(-1);
 if(S.mode==='aim'){const a=RIG.pilot.aimFrames;return a[Math.max(0,Math.min(a.length-1,Math.floor((S.t-S.aimAt)/RIG.pilot.aimFrameDuration)))];}
 let p=S.t%3.4;return p<1.1?0:p<1.25?2:p<2.1?1:3;
}
function drawPilot(frame,recoil){
 let k='piloto_'+String(frame).padStart(2,'0'),p=RIG.pilot,a=M[k];ctx.save();ctx.translate(p.x-recoil*7,p.y);ctx.rotate(-recoil*.055);ctx.scale(-p.s*S.pilotCompensation,p.s*S.pilotCompensation);drawPilotTexture(k);ctx.restore()
}
function pulse(x,y,r,a){if(a<=0)return;ctx.save();let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,238,130,'+a+')');g.addColorStop(.32,'rgba(255,139,15,'+a*.8+')');g.addColorStop(1,'rgba(255,57,0,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore()}
function charge(p,t,power){if(power===0)return;const b=.78+.22*Math.sin(t*9);pulse(p.x,p.y,18+58*power,(.18+.68*power)*b);ctx.save();ctx.lineWidth=1.5+power*2.5;ctx.strokeStyle='#ffd46f';ctx.globalAlpha=(.25+.50*power)*b;ctx.beginPath();ctx.ellipse(p.x,p.y,13+23*power,17+29*power,0,t*3,t*3+Math.PI*1.5);ctx.stroke();for(let i=0;i<Math.ceil(3+12*power);i++){let a=i*2.399+t*2.8,r=(12+32*power)*(1+.18*Math.sin(t*7+i));ctx.fillStyle=i%2?'#fff1a0':'#ff8c38';ctx.beginPath();ctx.arc(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r,1.3+3*power,0,Math.PI*2);ctx.fill()}ctx.restore()}
function tail(t,mode){
 let p=RIG.parts.cauda,f=RIG.parts.chama;
 let a=mode==='idle'?Math.sin(t*2.2)*.027*S.wing:mode==='walk'?Math.sin(t*6)*.055*S.wing:0;
 a+=S.presentation?.motion?.ignarokTail||0;piece('cauda',p,p.x,p.y,a);
 const fire=point(p.x,p.y,a+(p.a||0)*rad,(RIG.tailTip.x-p.px)*p.s,(RIG.tailTip.y-p.py)*p.s);
 const s=(mode==='aim'?1:1+.035*Math.sin(t*11)*S.wing)*(S.presentation?.motion?.ignarokFlame||1);
 if(!S.collisionOnly)piece('chama',f,fire.x,fire.y,a*.6,s,(mode==='aim'?1:1+.06*Math.sin(t*15+.9)*S.wing)*(S.presentation?.motion?.ignarokFlame||1));
 return [p,fire];
}
function leg(k,t,mode){
 let p=RIG.parts[k],swing=mode==='walk'?Math.sin(t*8+p.phase*Math.PI):0;
 piece(k,p,p.x,p.y,swing*.15*S.wing);
 return p
}
function jawAngle(t,mode,fire){
 const J=RIG.jaw;
 const sm=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 if(fire!==null){if(fire<J.release)return J.aimAngle+(J.fireAngle-J.aimAngle)*sm(fire/J.release);return J.fireAngle*(1-sm((fire-J.release)/.36))}
 if(mode==='aim')return J.aimAngle*sm((t-S.aimAt)/J.prepare);
 return mode==='idle'?Math.max(0,Math.sin(t*2.1))*.018+(S.presentation?.motion?.ignarokJaw||0):0;
}
function pathJaw(){let J=RIG.jaw;ctx.moveTo(...J.polygon[0]);J.polygon.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath()}
function drawBody(angle){
 const p=RIG.parts.corpo,J=RIG.jaw;
 if(Math.abs(angle)<.001){piece('corpo',p);return}
 ctx.save();ctx.translate(p.x,p.y);ctx.scale(p.s,p.s);
 // Interior fica atrás da arte original, preenchendo apenas a pequena abertura.
 const [jx,jy]=J.pivot;let a=point(jx,jy,angle,78,23),b=point(jx,jy,angle,48,11);
 ctx.fillStyle='#451316';ctx.beginPath();ctx.moveTo(324,179);ctx.quadraticCurveTo(359,169,407,184);ctx.lineTo(402,204);ctx.lineTo(a.x,a.y);ctx.quadraticCurveTo(b.x,b.y,324,194);ctx.closePath();ctx.fill();
 ctx.save();ctx.beginPath();ctx.rect(0,0,M.corpo.w,M.corpo.h);pathJaw();ctx.clip('evenodd');texture(ctx,IM.corpo,0,0);ctx.restore();
 ctx.save();ctx.translate(jx,jy);ctx.rotate(angle);ctx.translate(-jx,-jy);ctx.beginPath();pathJaw();ctx.clip();texture(ctx,IM.corpo,0,0);ctx.restore();ctx.restore();
}
function mouth(){let p=RIG.parts.corpo;return{x:p.x+RIG.mouth.x*p.s,y:p.y+RIG.mouth.y*p.s}}
function fireOrb(x,y,p){let r=13+18*p;ctx.save();let g=ctx.createRadialGradient(x-r*.25,y-r*.25,1,x,y,r);g.addColorStop(0,'#fff9ca');g.addColorStop(.45,'#ffdc49');g.addColorStop(.8,'#ff6a0b');g.addColorStop(1,'#d52b06');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.restore()}
function render(){
 
 let t=S.t;if(S.queued&&t-S.aimAt>=RIG.jaw.prepare){S.queued=false;if(S.power>0){S.shotPower=S.power/100;S.fireAt=t}}let fire=S.fireAt===null?null:t-S.fireAt;if(fire!==null&&fire>=.95){setMode('idle');fire=null}
 let mode=fire!==null?'aim':S.mode,locked=mode==='aim',power=fire===null?S.power/100:S.shotPower;
 let recoil=fire===null||fire<RIG.jaw.release?0:power*Math.sin(Math.min((fire-RIG.jaw.release)/.07,1)*Math.PI/2)*Math.exp(-Math.max(0,fire-RIG.jaw.release-.07)*9);
 let bob=locked?0:(mode==='walk'?2:1.4)*Math.sin(t*(mode==='walk'?16:2.5));
 ctx.save();ctx.translate(768,528);let v=RIG.viewScale;ctx.scale(S.flip?-v:v,v);ctx.translate(-768,-528);ctx.save();ctx.translate(-recoil*18,bob);
 const tr=tail(t,mode);
 let marks=[...tr,leg('pata_traseira_distante',t,mode),leg('pata_dianteira_distante',t,mode)];
 drawBody(jawAngle(t,mode,fire));
 if(S.showPilot){drawPilot(pilotFrame(fire),recoil);piece('cockpit_frente_recorte',RIG.parts.cockpit_frente_recorte)}
 marks.push(leg('pata_traseira_proxima',t,mode),leg('pata_dianteira_proxima',t,mode));
 piece('medalhao',RIG.parts.medalhao);
 const mu=mouth();capture(mu);
 if(S.showFX){
  if(mode==='aim'&&fire===null)charge(mu,t,power);
  if(fire!==null&&fire>=RIG.jaw.release){const f=Math.max(0,1-(fire-RIG.jaw.release)/.18);pulse(mu.x,mu.y,40+72*power,f*power*.95)}

 }
 if(S.anchors){let names=['Cauda','Chama','Traseira D','Dianteira D','Traseira P','Dianteira P'];marks.forEach((p,i)=>marker(p.x,p.y,names[i]));marker(RIG.pilot.x,RIG.pilot.y,'Joystick');marker(RIG.parts.corpo.x+RIG.jaw.pivot[0]*RIG.parts.corpo.s,RIG.parts.corpo.y+RIG.jaw.pivot[1]*RIG.parts.corpo.s,'Mandíbula');marker(mu.x,mu.y,'Boca / origem')}
 ctx.restore();if(S.demoProjectile&&fire!==null&&fire>=RIG.jaw.release){let d=fire-RIG.jaw.release,x=mu.x+(360+480*power)*d,y=mu.y-150*d+220*d*d;if(S.showFX){pulse(x,y,35+40*power,.8);for(let i=1;i<4;i++)if(d>i*.02)pulse(x-i*15,y+i*2,22,.35/i)}fireOrb(x,y,power)}ctx.restore();$('modeLabel').textContent=fire!==null?'Disparo · '+Math.round(S.shotPower*100)+'%':({idle:'Repouso',aim:'Mira · '+S.power+'% · frame '+(pilotFrame(null)+1),walk:'Caminhada · 4 patas',damage:'Dano'})[S.mode];
}

 return function draw(target,options={}){
 ctx=target;origin=null;contacts=Array.isArray(options.contacts)?options.contacts:null;
 let mode=options.mode||'idle';if(mode==='move')mode='walk';
 if(!['idle','aim','fly','walk','damage'].includes(mode))throw Error('Modo inválido: '+mode);
 if(mode==='walk'&&'walk'==='fly')mode='fly';if(mode==='fly'&&'walk'==='walk')mode='walk';
 let t=Number(options.time)||0,progress=Math.max(0,Number(options.elapsed)||0);
 Object.assign(S,{mode,t,aimAt:t-progress,fireAt:options.fireElapsed==null?null:t-Math.max(0,Number(options.fireElapsed)),damageAt:t-progress,power:Math.max(0,Math.min(100,options.power??60)),shotPower:Math.max(0,Math.min(100,options.shotPower??options.power??60))/100,wing:options.amplitude??1,flip:Boolean(options.flip),gender:options.gender==='F'?'F':'M',showPilot:options.showPilot!==false,showFX:options.showFX!==false,anchors:!!options.anchors,ref:false,queued:false,collisionOnly:!!options.collisionOnly,pilotCompensation:options.pilotCompensation??1,demoProjectile:!!options.demoProjectile});
 S.presentation=options.presentation||null;
 if(!shared[S.gender])throw Error('Piloto '+S.gender+' não carregado');
 ctx.save();ctx.translate(options.x??0,options.y??0);let scale=options.scale??1;ctx.scale(scale,scale);
 try{render()}finally{S.presentation=null;contacts=null;ctx.restore()}return origin;
 }
}

function factoryLithorn(IM,M,RIG,shared){
 let ctx=null,origin=null,contacts=null;const canvas={width:1536,height:1056},ready=true;
 const inert={classList:{remove(){},toggle(){}},textContent:''},$=()=>inert,document={querySelectorAll:()=>[]};
 function capture(p){let t=ctx.getTransform();origin={x:t.a*p.x+t.c*p.y+t.e,y:t.b*p.x+t.d*p.y+t.f}}
 function drawPilotTexture(k){if(S.presentation?.drawPilot?.(ctx,S.gender))return;let gender=S.gender==='F'?'F':'M',a=shared[gender].manifest[k],im=shared[gender].images[k],sc=a.scale||1;ctx.save();ctx.scale(sc,sc);texture(ctx,im,-a.anchorX,-a.anchorY);ctx.restore()}
 const S={mode:'idle',t:0,last:0,power:60,shotPower:.6,fireAt:null,aimAt:null,damageAt:null,paused:false,flip:false,wing:1,speed:1,showPilot:true,showFX:true,anchors:false,ref:false,queued:false};
const rad=Math.PI/180,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
function point(x,y,a,dx,dy){return{x:x+Math.cos(a)*dx-Math.sin(a)*dy,y:y+Math.sin(a)*dx+Math.cos(a)*dy}}
function piece(k,p,x=p.x,y=p.y,angle=0,sx=1,sy=sx){ctx.save();ctx.translate(x,y);ctx.rotate(angle+(p.a||0)*rad);ctx.scale(p.s*sx,p.s*sy);texture(ctx,IM[k],-p.px,-p.py);fbCollectSoles(contacts,'Lithorn',k,ctx,p.px,p.py);ctx.restore()}
function marker(x,y,label){ctx.save();ctx.strokeStyle='#ffe76e';ctx.fillStyle='#fff0b2';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(x-12,y);ctx.lineTo(x+12,y);ctx.moveTo(x,y-12);ctx.lineTo(x,y+12);ctx.stroke();ctx.font='18px system-ui';ctx.fillText(label,x+12,y-10);ctx.restore()}
function setMode(m){S.mode=m;S.ref=false;S.fireAt=null;S.queued=false;S.damageAt=m==='damage'?S.t:null;S.aimAt=m==='aim'?S.t:null;$('reference').classList.remove('active');document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===m))}
function pilotFrame(fire){if(S.mode==='damage'){let e=S.t-S.damageAt;return e<.16?8:e<.38?9:e<.68?10:11}if(fire!==null)return 7;if(S.mode==='aim')return 4+Math.max(0,Math.min(3,Math.floor((S.t-S.aimAt)/.105)));let p=S.t%3.4;return p<1.1?0:p<1.25?2:p<2.1?1:3}
function drawPilot(frame){let k='piloto_'+String(frame).padStart(2,'0'),p=RIG.pilot,a=M[k];ctx.save();ctx.translate(p.x,p.y);ctx.scale(-p.s,p.s);drawPilotTexture(k);ctx.restore()}
function glow(x,y,r,a){if(a<=0)return;ctx.save();let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,241,170,'+a+')');g.addColorStop(.35,'rgba(255,181,32,'+a*.6+')');g.addColorStop(1,'rgba(255,172,20,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore()}
function setAngles(mode,t,fire){
 const A=RIG.arm,aim=A.aim;
 if(fire!==null){
  if(fire<A.release){
   const f=fire/A.release;
   if(f<.44){let u=smooth(f/.44);return [lerp(aim[0],A.windup[0],u),lerp(aim[1],A.windup[1],u),lerp(aim[2],A.windup[2],u)]}
   let u=smooth((f-.44)/.56);return A.releasePose.map((v,i)=>lerp(A.windup[i],v,u));
  }
  let u=smooth((fire-A.release)/.40);return A.releasePose.map((v,i)=>lerp(v,0,u));
 }
 if(mode==='aim'){let u=smooth((t-S.aimAt)/A.prepare);return aim.map(v=>v*u)}
 if(mode==='walk'){let v=Math.sin(t*6.7)*S.wing;return [v*8,-v*5,v*2]}
 return S.presentation?.motion?.lithornArm||[0,0,0];
}
function armPoints(angles){
 const A=RIG.arm,P=RIG.parts,u=P.braco_proximo,f=P.antebraco_proximo,h=P.mao_proxima;
 let sh={x:A.x,y:A.y},a=angles[0]*rad,b=(angles[0]+angles[1])*rad,c=(angles[0]+angles[1]+angles[2])*rad;
 let el=point(sh.x,sh.y,a+(u.a||0)*rad,(A.elbow.x-u.px)*u.s,(A.elbow.y-u.py)*u.s);
 let wr=point(el.x,el.y,b+(f.a||0)*rad,(A.wrist.x-f.px)*f.s,(A.wrist.y-f.py)*f.s);
 let rock=point(wr.x,wr.y,c+(P.mao_aberta.a||0)*rad,(A.grip.x-P.mao_aberta.px)*P.mao_aberta.s,(A.grip.y-P.mao_aberta.py)*P.mao_aberta.s);
 return {sh,el,wr,rock,a,b,c}
}
function armDraw(ang,holding,open,t,power,charge){
 const q=armPoints(ang),P=RIG.parts;
 piece('braco_proximo',P.braco_proximo,q.sh.x,q.sh.y,q.a);
 piece('antebraco_proximo',P.antebraco_proximo,q.el.x,q.el.y,q.b);
 const k=open?'mao_aberta':'mao_proxima';
 piece(k,P[k],q.wr.x,q.wr.y,q.c);
 if(holding&&!S.collisionOnly){piece('pedra',P.pedra,q.rock.x,q.rock.y,q.c*.23);if(S.showFX&&charge&&power>0)glow(q.rock.x,q.rock.y,23+52*power,(.10+.52*power)*(.78+.22*Math.sin(t*10)))}
 return q
}
function leg(k,t,mode){let p=RIG.parts[k],angle=mode==='walk'?Math.sin(t*6.7+p.phase*Math.PI)*.14*S.wing:0;piece(k,p,p.x,p.y,angle);return p}
function throwBodyAngle(fire){return fire!==null?Math.sin(Math.PI*clamp(fire/.57))*.045*S.shotPower:0}
function render(){
 
 let t=S.t;if(S.queued&&t-S.aimAt>=RIG.arm.prepare){S.queued=false;if(S.power>0){S.shotPower=S.power/100;S.fireAt=t}}let fire=S.fireAt===null?null:t-S.fireAt;if(fire!==null&&fire>=.95){setMode('idle');fire=null}
 let mode=fire!==null?'aim':S.mode,locked=mode==='aim',power=fire===null?S.power/100:S.shotPower;
 let bob=locked?0:(mode==='walk'?2.5:1.5)*Math.sin(t*(mode==='walk'?13.4:2.5));
 let theta=throwBodyAngle(fire),pivot=RIG.bodyPivot;
 ctx.save();ctx.translate(768,528);let v=RIG.viewScale;ctx.scale(S.flip?-v:v,v);ctx.translate(-768,-528);
 ctx.save();ctx.translate(0,bob);ctx.translate(pivot.x,pivot.y);ctx.rotate(theta);ctx.translate(-pivot.x,-pivot.y);
 let marks=[leg('pata_distante',t,mode),leg('braco_distante',t,mode)];
 piece('corpo',RIG.parts.corpo);
 if(S.showPilot){drawPilot(pilotFrame(fire));piece('cockpit_frente_recorte',RIG.parts.cockpit_frente_recorte)}
 marks.push(leg('pata_proxima',t,mode));
 let progress=mode==='aim'?clamp((t-S.aimAt)/RIG.arm.prepare):0;
 let holding=fire!==null?fire<RIG.arm.release:mode==='aim'&&progress>=.45;
 // The stone is created visually by the earth element during preparation.
 let opened=mode==='aim'&&(holding||(fire!==null&&fire<RIG.arm.release+.20));
 let arm=armDraw(setAngles(mode,t,fire),holding,opened,t,power,mode==='aim'&&fire===null);capture(arm.rock);
 if(S.showFX){
  if(mode==='idle')for(let p of RIG.crystals)glow(p.x,p.y,25,.08+.055*Math.sin(t*2.8+p.x));
  if(mode==='aim'&&fire===null&&power>0){for(let i=0;i<RIG.crystals.length;i++){let p=RIG.crystals[i];glow(p.x,p.y,23+25*power,(.09+.34*power)*(.78+.22*Math.sin(t*8-i*1.5)))}}
 }
 if(S.anchors){marker(arm.sh.x,arm.sh.y,'Ombro');marker(arm.el.x,arm.el.y,'Cotovelo');marker(arm.wr.x,arm.wr.y,'Punho');marker(arm.rock.x,arm.rock.y,'Pedra');marks.forEach((p,i)=>marker(p.x,p.y,['Pata D','Braço D','Pata P'][i]));marker(RIG.pilot.x,RIG.pilot.y,'Joystick')}
 ctx.restore();
 if(S.demoProjectile&&fire!==null&&fire>=RIG.arm.release){
  const r=armPoints(RIG.arm.releasePose).rock,angle=throwBodyAngle(RIG.arm.release),start=point(pivot.x,pivot.y,angle,r.x-pivot.x,r.y-pivot.y),dt=fire-RIG.arm.release;
  // Visual-only flight: exact origin from the hand pose at release; ballistics engine is independent.
  let x=start.x+(360+420*power)*dt,y=start.y-(190+100*power)*dt+300*dt*dt;
  if(S.showFX)glow(x,y,40,.18+.18*power);
  piece('pedra',RIG.parts.pedra,x,y,armPoints(RIG.arm.releasePose).c*.23+angle+dt*2.6);
 }
 ctx.restore();
 $('modeLabel').textContent=fire!==null?'Arremesso · '+Math.round(S.shotPower*100)+'%':({idle:'Repouso',aim:progress<1?'Preparando a pedra · '+S.power+'%':'Mira estática · '+S.power+'%',walk:'Caminhada · quatro apoios',damage:'Dano'})[S.mode];
}

 return function draw(target,options={}){
 ctx=target;origin=null;contacts=Array.isArray(options.contacts)?options.contacts:null;
 let mode=options.mode||'idle';if(mode==='move')mode='walk';
 if(!['idle','aim','fly','walk','damage'].includes(mode))throw Error('Modo inválido: '+mode);
 if(mode==='walk'&&'walk'==='fly')mode='fly';if(mode==='fly'&&'walk'==='walk')mode='walk';
 let t=Number(options.time)||0,progress=Math.max(0,Number(options.elapsed)||0);
 Object.assign(S,{mode,t,aimAt:t-progress,fireAt:options.fireElapsed==null?null:t-Math.max(0,Number(options.fireElapsed)),damageAt:t-progress,power:Math.max(0,Math.min(100,options.power??60)),shotPower:Math.max(0,Math.min(100,options.shotPower??options.power??60))/100,wing:options.amplitude??1,flip:Boolean(options.flip),gender:options.gender==='F'?'F':'M',showPilot:options.showPilot!==false,showFX:options.showFX!==false,anchors:!!options.anchors,ref:false,queued:false,collisionOnly:!!options.collisionOnly,demoProjectile:!!options.demoProjectile});
 S.presentation=options.presentation||null;
 if(!shared[S.gender])throw Error('Piloto '+S.gender+' não carregado');
 ctx.save();ctx.translate(options.x??0,options.y??0);let scale=options.scale??1;ctx.scale(scale,scale);
 try{render()}finally{S.presentation=null;contacts=null;ctx.restore()}return origin;
 }
}

function factoryCryon(IM,M,RIG,shared){
 let ctx=null,origin=null,contacts=null;const canvas={width:1536,height:1056},ready=true;
 const inert={classList:{remove(){},toggle(){}},textContent:''},$=()=>inert,document={querySelectorAll:()=>[]};
 function capture(p){let t=ctx.getTransform();origin={x:t.a*p.x+t.c*p.y+t.e,y:t.b*p.x+t.d*p.y+t.f}}
 function drawPilotTexture(k){if(S.presentation?.drawPilot?.(ctx,S.gender))return;let gender=S.gender==='F'?'F':'M',a=shared[gender].manifest[k],im=shared[gender].images[k],sc=a.scale||1;ctx.save();ctx.scale(sc,sc);texture(ctx,im,-a.anchorX,-a.anchorY);ctx.restore()}
 const S={mode:'idle',t:0,last:0,power:60,shotPower:.6,fireAt:null,aimAt:null,damageAt:null,paused:false,flip:false,wing:1,speed:1,showPilot:true,showFX:true,anchors:false,ref:false,queued:false};
const rad=Math.PI/180,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
function point(x,y,a,dx,dy){return{x:x+Math.cos(a)*dx-Math.sin(a)*dy,y:y+Math.sin(a)*dx+Math.cos(a)*dy}}
function piece(k,p,x=p.x,y=p.y,angle=0,sx=1,sy=sx){ctx.save();ctx.translate(x,y);ctx.rotate(angle+(p.a||0)*rad);ctx.scale(p.s*sx,p.s*sy);texture(ctx,IM[k],-p.px,-p.py);fbCollectSoles(contacts,'Cryon',k,ctx,p.px,p.py);ctx.restore()}
function marker(x,y,label){ctx.save();ctx.strokeStyle='#ffe76e';ctx.fillStyle='#fff0b2';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(x-12,y);ctx.lineTo(x+12,y);ctx.moveTo(x,y-12);ctx.lineTo(x,y+12);ctx.stroke();ctx.font='18px system-ui';ctx.fillText(label,x+12,y-10);ctx.restore()}
function setMode(m){S.mode=m;S.ref=false;S.fireAt=null;S.queued=false;S.damageAt=m==='damage'?S.t:null;S.aimAt=m==='aim'?S.t:null;$('reference').classList.remove('active');document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===m))}
function pilotFrame(fire){if(S.mode==='damage'){let e=S.t-S.damageAt;return e<.16?8:e<.38?9:e<.68?10:11}if(fire!==null)return 7;if(S.mode==='aim')return 4+Math.max(0,Math.min(3,Math.floor((S.t-S.aimAt)/.105)));let p=S.t%3.4;return p<1.1?0:p<1.25?2:p<2.1?1:3}
function drawPilot(frame){let k='piloto_'+String(frame).padStart(2,'0'),p=RIG.pilot,a=M[k];ctx.save();ctx.translate(p.x,p.y);ctx.scale(-p.s,p.s);drawPilotTexture(k);ctx.restore()}
function glow(x,y,r,a){if(a<=0)return;ctx.save();let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(224,253,255,'+a+')');g.addColorStop(.35,'rgba(55,215,255,'+a*.6+')');g.addColorStop(1,'rgba(29,155,255,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore()}
function setAngles(mode,t,fire){
 const A=RIG.trunk, aim=A.aim;
 if(fire!==null){
  if(fire<A.release){let u=smooth(fire/A.release);return aim.map((v,i)=>lerp(v,A.releasePose[i],u))}
  let u=smooth((fire-A.release)/.38);return A.releasePose.map(v=>lerp(v,0,u));
 }
 if(mode==='aim'){let u=smooth((t-S.aimAt)/A.prepare);return aim.map(v=>v*u)}
 let w=Math.sin(t*(mode==='walk'?6.5:2.4))*S.wing;
 return S.presentation?.motion?.cryonTrunk||(mode==='damage'?[0,0]:[w*(mode==='walk'?4:2),-w*(mode==='walk'?6:4)]);
}
function trunkPoints(angles){
 const A=RIG.trunk,P=RIG.parts,u=P.tromba_base,f=P.tromba_ponta,a=angles[0]*rad,b=(angles[0]+angles[1])*rad;
 let root={x:A.x,y:A.y},joint=point(root.x,root.y,a+(u.a||0)*rad,(A.joint.x-u.px)*u.s,(A.joint.y-u.py)*u.s);
 let muzzle=point(joint.x,joint.y,b+(f.a||0)*rad,(A.muzzle.x-f.px)*f.s,(A.muzzle.y-f.py)*f.s);
 return {root,joint,muzzle,a,b};
}
function trunkDraw(ang){const q=trunkPoints(ang),P=RIG.parts;piece('tromba_base',P.tromba_base,q.root.x,q.root.y,q.a);piece('tromba_ponta',P.tromba_ponta,q.joint.x,q.joint.y,q.b);return q;}
function leg(k,t,mode){let p=RIG.parts[k],phase=t*6.7+p.phase*Math.PI,w=mode==='walk'?S.wing:0,a=Math.sin(phase)*.10*w,lift=Math.max(0,Math.cos(phase))*14*w;piece(k,p,p.x,p.y-lift,a);return {x:p.x,y:p.y-lift}}
function throwBodyAngle(fire){return fire!==null?-Math.sin(Math.PI*clamp(fire/.53))*.025*S.shotPower:0}
function charge(p,t,power){
 if(power<=0)return;
 const r=18+55*power,b=.8+.2*Math.sin(t*9);
 glow(p.x,p.y,r,(.25+.6*power)*b);
 ctx.save();ctx.strokeStyle='#c8fcff';ctx.lineWidth=1+2*power;ctx.globalAlpha=(.35+.5*power)*b;
 for(let i=0;i<Math.ceil(3+power*9);i++){let a=i*2.399+t*1.5,d=r*(.45+.18*Math.sin(t*4+i)),x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d;
 ctx.beginPath();ctx.moveTo(x-3,y);ctx.lineTo(x+3,y);ctx.moveTo(x,y-3);ctx.lineTo(x,y+3);ctx.stroke();}
 ctx.restore()
}
function render(){
 
 let t=S.t;if(S.queued&&t-S.aimAt>=RIG.trunk.prepare){S.queued=false;if(S.power>0){S.shotPower=S.power/100;S.fireAt=t}}
 let fire=S.fireAt===null?null:t-S.fireAt;if(fire!==null&&fire>=.95){setMode('idle');fire=null}
 let mode=fire!==null?'aim':S.mode,locked=mode==='aim',power=fire===null?S.power/100:S.shotPower;
 let bob=locked?0:(mode==='walk'?2:1.3)*Math.sin(t*(mode==='walk'?13.4:2.5));let damage=mode==='damage'?Math.max(0,1-(t-S.damageAt)/.5):0;let theta=throwBodyAngle(fire)+damage*Math.sin((t-S.damageAt)*24)*.025,pivot=RIG.bodyPivot;
 ctx.save();ctx.translate(768,528);let v=RIG.viewScale;ctx.scale(S.flip?-v:v,v);ctx.translate(-768,-528);
 ctx.save();ctx.translate(0,bob);ctx.translate(pivot.x,pivot.y);ctx.rotate(theta);ctx.translate(-pivot.x,-pivot.y);
 let marks=[leg('pata_traseira_distante',t,mode),leg('pata_dianteira_distante',t,mode)];
 piece('corpo',RIG.parts.corpo);
 if(S.showPilot){drawPilot(pilotFrame(fire));piece('cockpit_frente_recorte',RIG.parts.cockpit_frente_recorte)}
 marks.push(leg('pata_traseira_proxima',t,mode),leg('pata_dianteira_proxima',t,mode));
 let q=trunkDraw(setAngles(mode,t,fire));capture(q.muzzle);
 if(S.showFX){
 if(mode==='aim'&&fire===null){charge(q.muzzle,t,power);for(let p of RIG.crystals)glow(p.x,p.y,25+25*power,(.10+.30*power)*(.8+.2*Math.sin(t*8+p.x)))}
 if(mode==='idle')for(let p of RIG.crystals)glow(p.x,p.y,25,.07+.045*Math.sin(t*2.8+p.x));
 if(fire!==null&&fire>=RIG.trunk.release&&fire<RIG.trunk.release+.15)glow(q.muzzle.x,q.muzzle.y,60*power,(1-(fire-RIG.trunk.release)/.15)*power);
 }
 if(S.anchors){marker(q.root.x,q.root.y,'Base');marker(q.joint.x,q.joint.y,'Articulação');marker(q.muzzle.x,q.muzzle.y,'Saída');marks.forEach((p,i)=>marker(p.x,p.y,['Traseira D','Dianteira D','Traseira P','Dianteira P'][i]));marker(RIG.pilot.x,RIG.pilot.y,'Joystick')}
 ctx.restore();
 if(S.demoProjectile&&fire!==null&&fire>=RIG.trunk.release){
 const r=trunkPoints(RIG.trunk.releasePose).muzzle,angle=throwBodyAngle(RIG.trunk.release),start=point(pivot.x,pivot.y,angle,r.x-pivot.x,r.y-pivot.y),dt=fire-RIG.trunk.release;
 let x=start.x+(330+520*power)*dt,y=start.y-(140+180*power)*dt+250*dt*dt;
 if(S.showFX){for(let i=1;i<=4;i++)if(dt>.018*i)glow(x-i*(10+8*power),y+i*2,15+12*power,.32/i);glow(x,y,45,.32)}
 piece('gelo',RIG.parts.gelo,x,y,dt*3,.55+.45*power);
 }
 ctx.restore();
 let progress=mode==='aim'?clamp((t-S.aimAt)/RIG.trunk.prepare):0;
 $('modeLabel').textContent=fire!==null?'Disparo glacial · '+Math.round(S.shotPower*100)+'%':({idle:'Repouso',aim:progress<1?'Preparando a tromba · '+S.power+'%':'Mira estática · '+S.power+'%',walk:'Caminhada · quatro apoios',damage:'Dano'})[S.mode];
}

 return function draw(target,options={}){
 ctx=target;origin=null;contacts=Array.isArray(options.contacts)?options.contacts:null;
 let mode=options.mode||'idle';if(mode==='move')mode='walk';
 if(!['idle','aim','fly','walk','damage'].includes(mode))throw Error('Modo inválido: '+mode);
 if(mode==='walk'&&'walk'==='fly')mode='fly';if(mode==='fly'&&'walk'==='walk')mode='walk';
 let t=Number(options.time)||0,progress=Math.max(0,Number(options.elapsed)||0);
 Object.assign(S,{mode,t,aimAt:t-progress,fireAt:options.fireElapsed==null?null:t-Math.max(0,Number(options.fireElapsed)),damageAt:t-progress,power:Math.max(0,Math.min(100,options.power??60)),shotPower:Math.max(0,Math.min(100,options.shotPower??options.power??60))/100,wing:options.amplitude??1,flip:Boolean(options.flip),gender:options.gender==='F'?'F':'M',showPilot:options.showPilot!==false,showFX:options.showFX!==false,anchors:!!options.anchors,ref:false,queued:false,demoProjectile:!!options.demoProjectile});
 S.presentation=options.presentation||null;
 if(!shared[S.gender])throw Error('Piloto '+S.gender+' não carregado');
 ctx.save();ctx.translate(options.x??0,options.y??0);let scale=options.scale??1;ctx.scale(scale,scale);
 try{render()}finally{S.presentation=null;contacts=null;ctx.restore()}return origin;
 }
}

const factories={Zephy:factoryZephy,Venex:factoryVenex,Ignarok:factoryIgnarok,Lithorn:factoryLithorn,Cryon:factoryCryon};
function createFromImages(loaded){
 const shared={M:{manifest:CONFIG.pilotM,images:loaded.piloto_m},F:{manifest:CONFIG.pilotF,images:loaded.piloto_f}};
 const draw={};
 for(const [name,h] of Object.entries(CONFIG.heroes)){
  const im={...loaded[name.toLowerCase()],...loaded.piloto_m},m={...h.manifest,...CONFIG.pilotM};
  draw[name]=factories[name](im,m,h.rig,shared);
 }
 return {draw(name,ctx,opt={}){if(!draw[name])throw Error('Montaria desconhecida: '+name);return draw[name](ctx,opt)},drawAtGround(name,ctx,opt={}){const h=CONFIG.heroes[name];if(!h?.ground)throw Error('Âncora de chão ausente: '+name);const s=(opt.scale??1)*h.normalization;return draw[name](ctx,{...opt,x:(opt.x??0)-(opt.flip?1536-h.ground.x:h.ground.x)*s,y:(opt.y??0)-h.ground.y*s,scale:s})},config:CONFIG};
}
async function load(base='imagens/modular/',loader){
 const imageLoader=loader||((url)=>new Promise((resolve,reject)=>{const im=new Image;im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Falha ao carregar '+url));im.src=url}));
 base=base.replace(/\/?$/,'/');const loaded={};let jobs=[];
 for(const [name,keys] of [['piloto_m',Object.keys(CONFIG.pilotM)],['piloto_f',Object.keys(CONFIG.pilotF)],...Object.entries(CONFIG.heroes).map(([k,v])=>[k.toLowerCase(),v.assets])]){
  loaded[name]={};for(const k of keys)jobs.push(imageLoader(base+name+'/'+k+'.png').then(im=>{loaded[name][k]=im}));
 }
 await Promise.all(jobs);return createFromImages(loaded);
}

// Atlases de entrega: 24 quadros compartilhados dos pilotos + 8 peças do Zephy.
// Os retângulos foram empacotados pixel a pixel a partir do pacote aprovado (V01).
const ZEPHY_ATLASES={"pilotos":{"file":"pilotos_v01_atlas.png","width":2048,"height":1191,"rects":{"piloto_m/piloto_00":[2,2,330,316],"piloto_m/piloto_01":[336,2,321,315],"piloto_m/piloto_02":[661,2,320,314],"piloto_m/piloto_03":[985,2,315,315],"piloto_m/piloto_04":[1304,2,325,311],"piloto_m/piloto_05":[1633,2,336,306],"piloto_m/piloto_06":[2,322,339,303],"piloto_m/piloto_07":[345,322,336,303],"piloto_m/piloto_08":[685,322,349,308],"piloto_m/piloto_09":[1038,322,314,306],"piloto_m/piloto_10":[1356,322,320,304],"piloto_m/piloto_11":[1680,322,315,308],"piloto_f/piloto_00":[2,634,328,270],"piloto_f/piloto_01":[334,634,318,270],"piloto_f/piloto_02":[656,634,319,270],"piloto_f/piloto_03":[979,634,320,270],"piloto_f/piloto_04":[1303,634,325,276],"piloto_f/piloto_05":[1632,634,319,276],"piloto_f/piloto_06":[2,914,324,275],"piloto_f/piloto_07":[330,914,314,271],"piloto_f/piloto_08":[648,914,342,261],"piloto_f/piloto_09":[994,914,318,258],"piloto_f/piloto_10":[1316,914,319,258],"piloto_f/piloto_11":[1639,914,320,261]}},"zephy":{"file":"zephy_v01_atlas.png","width":1536,"height":694,"rects":{"zephy/corpo":[2,2,421,342],"zephy/asa_distante":[427,2,350,343],"zephy/asa_proxima":[781,2,359,344],"zephy/cauda":[1144,2,362,267],"zephy/pata_distante":[2,350,272,292],"zephy/pata_proxima":[278,350,273,288],"zephy/propulsor":[555,350,229,230],"zephy/cockpit_frente":[788,350,421,342]}}};
function createZephyFromAtlases(pilots,zephy){
 const atlasImgs={pilotos:pilots,zephy},loaded={zephy:{},piloto_m:{},piloto_f:{}};
 for(const [key,desc] of Object.entries(ZEPHY_ATLASES)){
  const im=atlasImgs[key];
  if(!im||(im.naturalWidth||im.width)!==desc.width||(im.naturalHeight||im.height)!==desc.height)throw Error('Atlas inválido: '+desc.file);
  for(const [path,rect] of Object.entries(desc.rects)){const [group,part]=path.split('/');loaded[group][part]={atlas:im,rect};}
 }
 const shared={M:{manifest:CONFIG.pilotM,images:loaded.piloto_m},F:{manifest:CONFIG.pilotF,images:loaded.piloto_f}};
 const draw=factoryZephy(loaded.zephy,CONFIG.heroes.Zephy.manifest,CONFIG.heroes.Zephy.rig,shared);
 return {draw(name,ctx,options={}){if(name!=='Zephy')throw Error('Atlas não habilitado para '+name);return draw(ctx,options)}};
}
// UI01: compartilhamento da imagem decodificada entre prévias e combate.
const FB_ATLAS_IMAGES=new Map();
function fbLoadAtlasImage(src){
 if(FB_ATLAS_IMAGES.has(src))return FB_ATLAS_IMAGES.get(src);
 const pending=new Promise((resolve,reject)=>{const im=new Image();im.decoding='async';im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Falha ao carregar '+src));im.src=src;});
 FB_ATLAS_IMAGES.set(src,pending);
 pending.catch(()=>{if(FB_ATLAS_IMAGES.get(src)===pending)FB_ATLAS_IMAGES.delete(src)});
 return pending;
}
async function loadZephyAtlases(base='imagens/modular/',loader){
 const loadImage=loader||fbLoadAtlasImage;
 base=base.replace(/\/?$/,'/');
 const [pilots,zephy]=await Promise.all(Object.values(ZEPHY_ATLASES).map(a=>loadImage(base+a.file)));
 return createZephyFromAtlases(pilots,zephy);
}
// VN01: atlas Venex sem reamostragem; pilotos compartilhados com Zephy.
const VENEX_ATLAS={"file":"venex_v01_atlas.png","width":1536,"height":869,"rects":{"venex/corpo":[2,2,533,287],"venex/cauda_base":[539,2,285,292],"venex/cauda_meio":[828,2,362,301],"venex/ferrao":[2,307,342,263],"venex/pinca_proxima":[348,307,423,239],"venex/pinca_distante":[775,307,344,198],"venex/pata_distante":[1123,307,188,269],"venex/pata_proxima":[2,580,224,280],"venex/cockpit_frente_recorte":[230,580,533,287]}};
function createVenexFromAtlases(pilots,venex){
 const loaded={venex:{},piloto_m:{},piloto_f:{}};
 for(const [im,desc] of [[pilots,ZEPHY_ATLASES.pilotos],[venex,VENEX_ATLAS]]){
  if(!im||(im.naturalWidth||im.width)!==desc.width||(im.naturalHeight||im.height)!==desc.height)throw Error('Atlas inválido: '+desc.file);
  for(const [path,rect] of Object.entries(desc.rects)){const [group,part]=path.split('/');loaded[group][part]={atlas:im,rect};}
 }
 const shared={M:{manifest:CONFIG.pilotM,images:loaded.piloto_m},F:{manifest:CONFIG.pilotF,images:loaded.piloto_f}};
 const draw=factoryVenex(loaded.venex,CONFIG.heroes.Venex.manifest,CONFIG.heroes.Venex.rig,shared);
 return {draw(name,ctx,options={}){if(name!=='Venex')throw Error('Atlas não habilitado para '+name);return draw(ctx,options)}};
}
async function loadVenexAtlases(base='imagens/modular/',loader){
 const loadImage=loader||fbLoadAtlasImage;
 base=base.replace(/\/?$/,'/');
 const [pilots,venex]=await Promise.all([ZEPHY_ATLASES.pilotos,VENEX_ATLAS].map(a=>loadImage(base+a.file)));
 return createVenexFromAtlases(pilots,venex);
}
// IG01: atlas Ignarok sem reamostragem; pilotos compartilhados com Zephy.
const IGNAROK_ATLAS={"file":"ignarok_v01_atlas.png","width":1536,"height":702,"rects":{"ignarok/corpo":[2,2,446,347],"ignarok/cauda":[452,2,321,299],"ignarok/chama":[777,2,270,295],"ignarok/medalhao":[1051,2,393,298],"ignarok/pata_dianteira_proxima":[2,353,265,270],"ignarok/pata_traseira_proxima":[271,353,242,282],"ignarok/pata_dianteira_distante":[517,353,257,274],"ignarok/pata_traseira_distante":[778,353,238,312],"ignarok/cockpit_frente_recorte":[1020,353,446,347]}};
function createIgnarokFromAtlases(pilots,ignarok){
 const loaded={ignarok:{},piloto_m:{},piloto_f:{}};
 for(const [im,desc] of [[pilots,ZEPHY_ATLASES.pilotos],[ignarok,IGNAROK_ATLAS]]){
  if(!im||(im.naturalWidth||im.width)!==desc.width||(im.naturalHeight||im.height)!==desc.height)throw Error('Atlas inválido: '+desc.file);
  for(const [path,rect] of Object.entries(desc.rects)){const [group,part]=path.split('/');loaded[group][part]={atlas:im,rect};}
 }
 const shared={M:{manifest:CONFIG.pilotM,images:loaded.piloto_m},F:{manifest:CONFIG.pilotF,images:loaded.piloto_f}};
 const draw=factoryIgnarok(loaded.ignarok,CONFIG.heroes.Ignarok.manifest,CONFIG.heroes.Ignarok.rig,shared);
 return {draw(name,ctx,options={}){if(name!=='Ignarok')throw Error('Atlas não habilitado para '+name);return draw(ctx,options)}};
}
async function loadIgnarokAtlases(base='imagens/modular/',loader){
 const loadImage=loader||fbLoadAtlasImage;
 base=base.replace(/\/?$/,'/');
 const [pilots,ignarok]=await Promise.all([ZEPHY_ATLASES.pilotos,IGNAROK_ATLAS].map(a=>loadImage(base+a.file)));
 return createIgnarokFromAtlases(pilots,ignarok);
}
// LT01: atlas Lithorn sem reamostragem; pilotos compartilhados com Zephy.
const LITHORN_ATLAS={"file":"lithorn_v01_atlas.png","width":1536,"height":964,"rects":{"lithorn/corpo":[2,2,483,310],"lithorn/braco_proximo":[489,2,232,321],"lithorn/antebraco_proximo":[725,2,295,322],"lithorn/mao_proxima":[1024,2,244,260],"lithorn/mao_aberta":[2,328,306,278],"lithorn/braco_distante":[312,328,314,320],"lithorn/pata_proxima":[630,328,221,298],"lithorn/pata_distante":[855,328,227,309],"lithorn/pedra":[1086,328,336,314],"lithorn/cockpit_frente_recorte":[2,652,483,310]}};
function createLithornFromAtlases(pilots,lithorn){
 const loaded={lithorn:{},piloto_m:{},piloto_f:{}};
 for(const [im,desc] of [[pilots,ZEPHY_ATLASES.pilotos],[lithorn,LITHORN_ATLAS]]){
  if(!im||(im.naturalWidth||im.width)!==desc.width||(im.naturalHeight||im.height)!==desc.height)throw Error('Atlas inválido: '+desc.file);
  for(const [path,rect] of Object.entries(desc.rects)){const [group,part]=path.split('/');loaded[group][part]={atlas:im,rect};}
 }
 const shared={M:{manifest:CONFIG.pilotM,images:loaded.piloto_m},F:{manifest:CONFIG.pilotF,images:loaded.piloto_f}};
 const draw=factoryLithorn(loaded.lithorn,CONFIG.heroes.Lithorn.manifest,CONFIG.heroes.Lithorn.rig,shared);
 return {draw(name,ctx,options={}){if(name!=='Lithorn')throw Error('Atlas não habilitado para '+name);return draw(ctx,options)}};
}
async function loadLithornAtlases(base='imagens/modular/',loader){
 const loadImage=loader||fbLoadAtlasImage;
 base=base.replace(/\/?$/,'/');
 const [pilots,lithorn]=await Promise.all([ZEPHY_ATLASES.pilotos,LITHORN_ATLAS].map(a=>loadImage(base+a.file)));
 return createLithornFromAtlases(pilots,lithorn);
}
// CY01: atlas Cryon sem reamostragem; pilotos compartilhados com Zephy.
const CRYON_ATLAS={"file":"cryon_v01_atlas.png","width":1536,"height":630,"rects":{"cryon/corpo":[2,2,527,311],"cryon/tromba_base":[533,2,298,264],"cryon/tromba_ponta":[835,2,221,200],"cryon/pata_dianteira_proxima":[1060,2,210,298],"cryon/pata_traseira_proxima":[1274,2,211,296],"cryon/pata_dianteira_distante":[2,317,213,295],"cryon/pata_traseira_distante":[219,317,225,306],"cryon/gelo":[448,317,237,232],"cryon/cockpit_frente_recorte":[689,317,527,311]}};
function createCryonFromAtlases(pilots,cryon){
 const loaded={cryon:{},piloto_m:{},piloto_f:{}};
 for(const [im,desc] of [[pilots,ZEPHY_ATLASES.pilotos],[cryon,CRYON_ATLAS]]){
  if(!im||(im.naturalWidth||im.width)!==desc.width||(im.naturalHeight||im.height)!==desc.height)throw Error('Atlas inválido: '+desc.file);
  for(const [path,rect] of Object.entries(desc.rects)){const [group,part]=path.split('/');loaded[group][part]={atlas:im,rect};}
 }
 const shared={M:{manifest:CONFIG.pilotM,images:loaded.piloto_m},F:{manifest:CONFIG.pilotF,images:loaded.piloto_f}};
 const draw=factoryCryon(loaded.cryon,CONFIG.heroes.Cryon.manifest,CONFIG.heroes.Cryon.rig,shared);
 return {draw(name,ctx,options={}){if(name!=='Cryon')throw Error('Atlas não habilitado para '+name);return draw(ctx,options)}};
}
async function loadCryonAtlases(base='imagens/modular/',loader){
 const loadImage=loader||fbLoadAtlasImage;
 base=base.replace(/\/?$/,'/');
 const [pilots,cryon]=await Promise.all([ZEPHY_ATLASES.pilotos,CRYON_ATLAS].map(a=>loadImage(base+a.file)));
 return createCryonFromAtlases(pilots,cryon);
}
const api={load,createFromImages,config:CONFIG,loadZephyAtlases,createZephyFromAtlases,loadVenexAtlases,createVenexFromAtlases,loadIgnarokAtlases,createIgnarokFromAtlases,loadLithornAtlases,createLithornFromAtlases,loadCryonAtlases,createCryonFromAtlases};if(typeof module==='object'&&module.exports)module.exports=api;else global.FrontlineMontarias=api;
})(typeof globalThis!=='undefined'?globalThis:this);

