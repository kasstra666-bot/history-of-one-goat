(() => {
  "use strict";
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = 960, H = 600;
  const motionPreference=window.matchMedia("(prefers-reduced-motion: reduce)");
  let reduceMotion=motionPreference.matches;
  motionPreference.addEventListener?.("change",event=>{reduceMotion=event.matches;});
  const locations = [
    {id:"japan",name:"Японский домик",short:"Первая личная встреча",x:210,y:210,detail:"Омск, улица Химиков, 7. Здесь состоялась ваша первая личная встреча. Это место отмечено как начало вашей общей истории."},
    {id:"klyuchi",name:"Посёлок Ключи",short:"Вторая встреча",x:745,y:120,lat:55.157800,lon:73.214029,detail:"Вторая встреча произошла у неё в посёлке Ключи. Точная точка на карте ещё уточняется — сейчас это условная игровая отметка."},
    {id:"arena",name:"G-Drive Арена",short:"«Щелкунчик» на льду",x:710,y:390,lat:55.009091,lon:73.297610,detail:"Вы вместе ходили на ледовый спектакль «Щелкунчик» в G-Drive Арене."},
    {id:"dk",name:"ДК в посёлке Ключи",short:"Новогодняя ёлка",x:825,y:190,lat:55.155817,lon:73.215656,detail:"Воспоминание о новогодней ёлке в Доме культуры посёлка Ключи."},
    {id:"rink",name:"Ледовый дворец имени Ирины Родниной",short:"Каток после Нового года",x:490,y:440,lat:55.045953,lon:73.320452,detail:"После Нового года вы вместе ходили на каток в Ледовый дворец имени Ирины Родниной."},
    {id:"lenin",name:"Улица Ленина",short:"Ваше лето · концерты · зеркала",x:390,y:160,lat:54.987150,lon:73.373270,detail:"Не один отдельный эпизод, а целое лето частых прогулок: концерты, фестивали, фотографии у зеркал, танцы, песни, шутки и смех."},
    {id:"iris",name:"Youreyes · фотографии радужек",short:"Два кулона и две фотографии",x:145,y:445,detail:"Сюрприз ради её давнего желания: вы сфотографировали радужки, получили два кулона и две фотографии."},
    {id:"studio",name:"Фотостудия",short:"Кольцо · свет · камера · TikTok",x:285,y:520,detail:"В этот день ты подарил ей желанное кольцо, а затем вы сами устроили весёлую фотосессию."},
    {id:"home",name:"Наше уютное гнёздышко",short:"Обычная жизнь, в которой было хорошо",x:855,y:500,detail:"Ваша однокомнатная квартира — место совместной жизни, смеха, примирений, акварели, готовки и праздников."}
  ];
  // Album order follows the order in which these memories were told, not an assumed chronology.
  const storyOrder = ["japan","klyuchi","arena","dk","rink","lenin","iris","studio","home"];
  const chapterNumber = new Map(storyOrder.map((id,index)=>[id,index+1]));
  function nextChapterFor(id){const index=storyOrder.indexOf(id);return index>=0&&index<storyOrder.length-1?locations.find(place=>place.id===storyOrder[index+1]):null;}
  const STORAGE_KEY = "goat-memories";
  const validStoryIds = new Set(locations.map(place=>place.id));
  function readSaved() {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return new Set(Array.isArray(value) ? value.filter(id => typeof id === "string" && validStoryIds.has(id)) : []);
    } catch {
      return new Set();
    }
  }
  const saved = readSaved();
  function persistSaved() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...saved])); }
    catch { document.getElementById("progress-label").textContent = "Не удалось сохранить"; }
  }
  function setTransferStatus(message,isError=false) {
    const status=document.getElementById("save-transfer-status");
    if(status){status.textContent=message;status.dataset.state=isError?"error":"success";}
  }
  function exportProgress() {
    const payload={format:"history-of-one-goat-save",version:1,saved:[...saved],exportedAt:new Date().toISOString()};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),link=document.createElement("a");
    link.href=url;link.download="istoriya-odnoy-kozy-save.json";
    document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    setTransferStatus("Резервная копия подготовлена.");
  }
  async function importProgress(file) {
    if(!file)return;
    try{
      const payload=JSON.parse(await file.text());
      if(!payload||payload.format!=="history-of-one-goat-save"||payload.version!==1||!Array.isArray(payload.saved))throw new Error("Неподдерживаемый формат");
      const imported=payload.saved.filter(id=>typeof id==="string"&&validStoryIds.has(id));
      imported.forEach(id=>saved.add(id));
      persistSaved();renderPlaces();renderProgress();renderAlbum();
      setTransferStatus("Добавлено воспоминаний из копии: "+imported.length+". Текущий прогресс сохранён.");
    }catch{
      setTransferStatus("Не удалось прочитать копию. Текущий прогресс не изменён.",true);
    }
  }
  const player = {x:150,y:330,r:13,speed:190,face:1,faceY:0,moving:false,walkPhase:0,moveX:0,moveY:0};
  // Her boyfriend is a real companion on the walk: he follows with a gentle delay.
  const boyfriend = {x:116,y:365,face:1,faceY:0,moving:false,walkPhase:0,moveX:0,moveY:0};
  const keys = new Set();
  let nearby = null, destination = null, hoveredLocation = null, routeRemaining = null, arrivalName = null, arrivalUntil = 0, last = performance.now(), elapsed = 0;
  let affectionUntil = 0, affectionLine = "аф ♥";
  const roads = [[70,275,900,275],[300,70,300,535],[590,60,590,540],[100,100,850,100],[120,490,870,490],[160,170,820,420],[170,420,800,150]];
  const buildings = [];
  for(let y=0;y<5;y++) for(let x=0;x<8;x++){
    const bx=35+x*112+(y%2)*9, by=35+y*105;
    if(!roads.some(r=>segmentNear(bx+32,by+27,r,58))) buildings.push({x:bx,y:by,w:52+(x%3)*8,h:38+(y%2)*9,t:(x+y)%4});
  }
  const flakes=Array.from({length:145},(_,i)=>({x:(i*137)%W,y:(i*83)%H,r:1+(i%4)*.55,v:18+(i%7)*9,drift:Math.sin(i*2.1)*13,phase:i*0.7}));
  function segmentNear(x,y,r,p){const [x1,y1,x2,y2]=r;const dx=x2-x1,dy=y2-y1;const t=Math.max(0,Math.min(1,((x-x1)*dx+(y-y1)*dy)/(dx*dx+dy*dy)));return Math.hypot(x-(x1+t*dx),y-(y1+t*dy))<p}
  function roundedRect(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r)}
  function drawTree(x,y,s=1){
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);
    ctx.fillStyle="#5c4637";ctx.fillRect(-3,9,6,13);
    for(let i=0;i<3;i++){ctx.fillStyle=["#24483e","#1e4038","#19382f"][i];ctx.beginPath();ctx.moveTo(0,-24+i*12);ctx.lineTo(-15+i*3,8+i*8);ctx.lineTo(15-i*3,8+i*8);ctx.closePath();ctx.fill();ctx.strokeStyle="#e8eef0";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-11+i*2,5+i*8);ctx.quadraticCurveTo(0,9+i*8,11-i*2,5+i*8);ctx.stroke()}
    ctx.restore();
  }
  function draw(){
    ctx.clearRect(0,0,W,H);
    const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,"#9eafba");bg.addColorStop(.55,"#c5d0d1");bg.addColorStop(1,"#8fa5a8");ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    // snowy ground and quiet winter texture
    ctx.fillStyle="#e3e9e7";for(let i=0;i<42;i++){const x=(i*173)%W,y=(i*97)%H;ctx.globalAlpha=.25;ctx.beginPath();ctx.ellipse(x,y,26+(i%4)*7,9+(i%3)*4,0,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;
    // streets with snow banks
    ctx.lineCap="round";ctx.strokeStyle="#eef1ed";ctx.lineWidth=43;roads.forEach(r=>{ctx.beginPath();ctx.moveTo(r[0],r[1]);ctx.lineTo(r[2],r[3]);ctx.stroke()});
    ctx.strokeStyle="#89999a";ctx.lineWidth=35;roads.forEach(r=>{ctx.beginPath();ctx.moveTo(r[0],r[1]);ctx.lineTo(r[2],r[3]);ctx.stroke()});
    ctx.strokeStyle="#d9cda9";ctx.lineWidth=2;ctx.setLineDash([12,14]);roads.forEach(r=>{ctx.beginPath();ctx.moveTo(r[0],r[1]);ctx.lineTo(r[2],r[3]);ctx.stroke()});ctx.setLineDash([]);
    // cozy buildings with snowy roofs and glowing windows
    buildings.forEach((b,i)=>{
      ctx.fillStyle="#788b8c";roundedRect(ctx,b.x,b.y+5,b.w,b.h,5);ctx.fill();
      ctx.fillStyle=["#b9c6c3","#d0d2c8","#aebfbd","#d6d3c8"][b.t];roundedRect(ctx,b.x-3,b.y-1,b.w+6,b.h*.34,5);ctx.fill();
      ctx.fillStyle="#fff8e2";for(let wx=b.x+9;wx<b.x+b.w-4;wx+=17){ctx.shadowColor="#ffd88b";ctx.shadowBlur=7;ctx.fillRect(wx,b.y+13,5,7);ctx.fillRect(wx,b.y+b.h-15,5,6)}ctx.shadowBlur=0;
      ctx.strokeStyle="#eef4f1";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(b.x-2,b.y+5);ctx.lineTo(b.x+b.w+2,b.y+5);ctx.stroke();
    });
    // park and its decorated New Year tree
    ctx.fillStyle="#9fb4a8";roundedRect(ctx,360,320,155,95,18);ctx.fill();
    for(let i=0;i<9;i++){const x=378+(i%3)*55,y=338+Math.floor(i/3)*29;ctx.fillStyle="#eaf0ed";ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fill();drawTree(x,y-7,.42)}
    drawTree(438,359,1.35);
    // festive lights over the central street
    ctx.strokeStyle="#5d5149";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(55,70);ctx.quadraticCurveTo(470,145,905,65);ctx.stroke();
    const bulbs=["#e7b96d","#d77f78","#d9e6d7","#9ebbc5"];for(let i=0;i<23;i++){const x=65+i*37,y=75+Math.sin(i/22*Math.PI)*55;ctx.fillStyle=bulbs[i%4];ctx.shadowColor=bulbs[i%4];ctx.shadowBlur=10;ctx.beginPath();ctx.arc(x,y,3.2,0,Math.PI*2);ctx.fill()}ctx.shadowBlur=0;
    // subtle map labels make the illustrated city feel like a readable game map
    ctx.save();ctx.textAlign="left";ctx.fillStyle="#40585a";ctx.font="bold 10px system-ui";ctx.globalAlpha=.55;
    ctx.fillText("ГОРОДСКАЯ ПРОГУЛКА",48,48);
    ctx.font="9px system-ui";ctx.fillText("ПАМЯТНЫЕ МЕСТА",48,62);
    ctx.globalAlpha=1;ctx.restore();
    // A dotted guide marks the selected destination.
    if(destination){
      ctx.save();ctx.strokeStyle="#fff3d5";ctx.lineWidth=3;ctx.setLineDash([7,9]);ctx.globalAlpha=.9;
      ctx.beginPath();ctx.moveTo(player.x,player.y);ctx.lineTo(destination.x,destination.y);ctx.stroke();ctx.setLineDash([]);
      const pulse=reduceMotion?1:1+Math.sin(elapsed*4)*.12;ctx.translate(destination.x,destination.y);ctx.scale(pulse,pulse);
      ctx.strokeStyle="#fff7df";ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,19,0,Math.PI*2);ctx.stroke();
      ctx.fillStyle="#d9a96e";ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    // location markers
    locations.forEach((p,i)=>{const active=nearby===p,hovered=hoveredLocation===p,selected=destination===p;ctx.save();ctx.translate(p.x,p.y);ctx.fillStyle="#34464a55";ctx.beginPath();ctx.ellipse(0,12,20,7,0,0,Math.PI*2);ctx.fill();if(hovered||selected){ctx.strokeStyle=selected?"#fff7df":"#fffaf0";ctx.lineWidth=hovered?3:2;ctx.globalAlpha=.9;ctx.beginPath();ctx.arc(0,0,hovered?22:17,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}ctx.fillStyle=saved.has(p.id)?"#d9bd84":"#bd806c";ctx.shadowColor=saved.has(p.id)?"#f2d9a2":"#f2b69a";ctx.shadowBlur=active||hovered?20:7;ctx.beginPath();ctx.arc(0,0,active||hovered?13:10,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle="#fff8e8";ctx.lineWidth=2;ctx.stroke();ctx.fillStyle="#263438";ctx.font="bold 11px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(saved.has(p.id)?"✓":String(i+1),0,0);ctx.restore();if(active||hovered){ctx.font="13px system-ui";ctx.textAlign="center";ctx.fillStyle="#34474b";ctx.fillText(p.name,p.x,p.y-27)}});
    // When the pair pauses close together, they turn toward one another.
    const couplePaused=!player.moving&&!boyfriend.moving&&Math.hypot(player.x-boyfriend.x,player.y-boyfriend.y)<62;
    const boyfriendLookX=couplePaused?Math.sign(player.x-boyfriend.x):boyfriend.face;
    const boyfriendLookY=couplePaused?Math.sign(player.y-boyfriend.y):boyfriend.faceY;
    const playerLookX=couplePaused?Math.sign(boyfriend.x-player.x):player.face;
    const playerLookY=couplePaused?Math.sign(boyfriend.y-player.y):player.faceY;
    // Companion shadow and winter outfit. He follows a little behind, never teleporting.
    ctx.save();
    const companionStride=boyfriend.moving?Math.sin(boyfriend.walkPhase)*2.8:0;
    const companionBob=boyfriend.moving?Math.abs(Math.sin(boyfriend.walkPhase))*1.5:0;
    const companionStepX=Math.abs(boyfriend.moveY)>Math.abs(boyfriend.moveX)?companionStride*.3:companionStride;
    const companionStepY=Math.abs(boyfriend.moveY)>Math.abs(boyfriend.moveX)?companionStride:companionStride*.3;
    ctx.translate(boyfriend.x,boyfriend.y-companionBob);
    ctx.fillStyle="#35474b55";ctx.beginPath();ctx.ellipse(0,15+companionBob,13,5,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#303d48";ctx.lineWidth=4;ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(-4,16);ctx.lineTo(-5-companionStepX,23+companionStepY*.35);ctx.moveTo(4,16);ctx.lineTo(5+companionStepX,23-companionStepY*.35);ctx.stroke();
    ctx.fillStyle="#d9e0df";ctx.beginPath();ctx.ellipse(-5-companionStepX,24+companionStepY*.35,4,2.5,0,0,Math.PI*2);ctx.ellipse(5+companionStepX,24-companionStepY*.35,4,2.5,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#496b78";ctx.beginPath();ctx.roundRect(-10,2,20,19,7);ctx.fill();
    // Tailored coat details: central seam, toggles and stitched pockets.
    ctx.strokeStyle="#9bb0b3";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,5);ctx.lineTo(0,19);ctx.moveTo(-7,13);ctx.lineTo(-3,13);ctx.moveTo(3,13);ctx.lineTo(7,13);ctx.stroke();
    ctx.fillStyle="#e5d3ad";[-1,5,11].forEach(y=>{ctx.beginPath();ctx.arc(0,y,1.15,0,Math.PI*2);ctx.fill()});
    // A warm knitted scarf makes the companion's winter outfit more distinctive.
    ctx.fillStyle="#c77e69";ctx.beginPath();ctx.roundRect(-8,1,16,5,2);ctx.fill();ctx.fillRect(4,3,4,9);
    ctx.strokeStyle="#d5b58b";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-9,7);ctx.lineTo(-11-companionStride*.35,15);ctx.moveTo(9,7);ctx.lineTo(11+companionStride*.35,15);ctx.stroke();
    ctx.fillStyle="#e5c6a5";ctx.beginPath();ctx.arc(0,-6,8,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#59463e";ctx.beginPath();ctx.arc(0,-9,8.5,Math.PI,Math.PI*2);ctx.lineTo(8,-5);ctx.quadraticCurveTo(4,-1,1,-3);ctx.lineTo(-7,-4);ctx.closePath();ctx.fill();
    ctx.fillStyle="#34434b";ctx.beginPath();ctx.roundRect(-9,-15,18,5,2);ctx.fill();
    ctx.fillStyle="#34434b";ctx.beginPath();ctx.arc(0,-16,3,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#d7b89a";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-5,22);ctx.lineTo(-7,24);ctx.moveTo(5,22);ctx.lineTo(7,24);ctx.stroke();
    ctx.fillStyle="#473a35";ctx.beginPath();
    if(Math.abs(boyfriendLookY)>0)ctx.arc(0,boyfriendLookY<0?-7:-3,1.1,0,Math.PI*2);
    else ctx.arc(boyfriendLookX*3,-6,1.1,0,Math.PI*2);
    ctx.fill();
    ctx.restore();
    // A tiny shared-heart detail appears only when the couple pauses together.
    if(couplePaused){
      const hx=(player.x+boyfriend.x)/2,hy=(player.y+boyfriend.y)/2-31;
      const pulse=reduceMotion?1:1+Math.sin(elapsed*3.2)*.09;
      ctx.save();ctx.translate(hx,hy);ctx.scale(pulse,pulse);
      ctx.fillStyle="#c77e79";ctx.globalAlpha=.88;ctx.beginPath();
      ctx.moveTo(0,5);ctx.bezierCurveTo(-15,-3,-10,-13,-3,-9);
      ctx.bezierCurveTo(0,-7,0,-4,0,-4);ctx.bezierCurveTo(5,-13,15,-8,11,-1);
      ctx.bezierCurveTo(9,2,4,5,0,9);ctx.closePath();ctx.fill();
      ctx.restore();
    }
    if(elapsed<affectionUntil){
      const bx=boyfriend.x,by=boyfriend.y-39;
      ctx.save();ctx.font="bold 13px Georgia";ctx.textAlign="center";ctx.textBaseline="middle";
      const bw=Math.max(54,ctx.measureText(affectionLine).width+22);
      ctx.fillStyle="#fff2df";ctx.strokeStyle="#c58b75";ctx.lineWidth=1.5;
      ctx.beginPath();ctx.roundRect(bx-bw/2,by-15,bw,29,12);ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.moveTo(bx-4,by+13);ctx.lineTo(bx+2,by+21);ctx.lineTo(bx+7,by+13);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle="#754d48";ctx.fillText(affectionLine,bx,by);ctx.restore();
    }
    // player marker: a soft ring keeps the heroine easy to find among the snowy streets
    ctx.save();ctx.translate(player.x,player.y);ctx.strokeStyle="#fff4dc";ctx.lineWidth=2;ctx.setLineDash([3,5]);ctx.beginPath();ctx.arc(0,0,reduceMotion?20:20+Math.sin(elapsed*3)*1.5,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.restore();
    // heroine placeholder with a small walk cycle; still an original silhouette, not a photo likeness
    ctx.save();
    const stride=player.moving?Math.sin(player.walkPhase)*3.2:0;
    const bob=player.moving?Math.abs(Math.sin(player.walkPhase))*1.8:0;
    const vertical=Math.abs(playerLookY)>Math.abs(playerLookX);
    const stepX=vertical?stride*.32:stride;
    const stepY=vertical?stride:stride*.32;
    const armX=vertical?stride*.18:stride*.45;
    const armY=vertical?stride*.45:stride*.18;
    ctx.translate(player.x,player.y-bob);
    ctx.fillStyle="#35474b55";ctx.beginPath();ctx.ellipse(0,15+bob,13,5,0,0,Math.PI*2);ctx.fill();
    // Direction-aware feet: the gait follows the direction of travel.
    ctx.strokeStyle="#493d43";ctx.lineWidth=4;ctx.lineCap="round";
    ctx.beginPath();
    ctx.moveTo(-4,17);ctx.lineTo(-5-stepX,23+stepY*.35);
    ctx.moveTo(4,17);ctx.lineTo(5+stepX,23-stepY*.35);ctx.stroke();
    ctx.fillStyle="#f0e6d8";ctx.beginPath();
    ctx.ellipse(-5-stepX,24+stepY*.35,4,2.5,0,0,Math.PI*2);
    ctx.ellipse(5+stepX,24-stepY*.35,4,2.5,0,0,Math.PI*2);ctx.fill();
    // Coat and arms sway with the same direction-aware walk cycle.
    ctx.fillStyle="#a94f4b";ctx.beginPath();ctx.roundRect(-9,3,18,17,7);ctx.fill();
    // Coat stitching, buttons and a soft knitted collar.
    ctx.strokeStyle="#d68d7c";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,6);ctx.lineTo(0,19);ctx.moveTo(-7,14);ctx.lineTo(-3,14);ctx.moveTo(3,14);ctx.lineTo(7,14);ctx.stroke();
    ctx.fillStyle="#f0d6b8";[-1,5,11].forEach(y=>{ctx.beginPath();ctx.arc(0,y,1.15,0,Math.PI*2);ctx.fill()});
    ctx.fillStyle="#e6c7a0";ctx.beginPath();ctx.moveTo(-5,2);ctx.lineTo(0,7);ctx.lineTo(5,2);ctx.lineTo(3,0);ctx.lineTo(-3,0);ctx.closePath();ctx.fill();
    ctx.strokeStyle="#e6c7a0";ctx.lineWidth=3;
    ctx.beginPath();
    ctx.moveTo(-8,7);ctx.lineTo(-11+armX,14+armY);
    ctx.moveTo(8,7);ctx.lineTo(11-armX,14-armY);ctx.stroke();
    ctx.fillStyle="#e6c7a0";ctx.beginPath();ctx.arc(0,-5,8,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#7c5361";ctx.beginPath();
    ctx.arc(-1,-8,9,Math.PI,Math.PI*2);
    ctx.lineTo(8,-2);ctx.quadraticCurveTo(5,4,3,1);
    ctx.lineTo(2,-5);ctx.quadraticCurveTo(-4,-1,-9,-3);
    ctx.closePath();ctx.fill();
    // Fine hair strands and a tiny winter hair clip.
    ctx.strokeStyle="#a9787d";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-6,-8);ctx.quadraticCurveTo(-8,-2,-6,1);ctx.moveTo(3,-10);ctx.quadraticCurveTo(8,-6,7,-1);ctx.stroke();
    ctx.fillStyle="#e6c27e";ctx.beginPath();ctx.arc(6,-8,1.8,0,Math.PI*2);ctx.fill();
    // The small eye shifts toward her companion when they stop together.
    ctx.fillStyle="#f3eee2";ctx.beginPath();
    if(vertical&&playerLookY<0)ctx.arc(0,-7,1.2,0,Math.PI*2);
    else if(vertical&&playerLookY>0)ctx.arc(0,-3,1,0,Math.PI*2);
    else ctx.arc(playerLookX*3,-5,1.2,0,Math.PI*2);
    ctx.fill();
    ctx.restore();
    // softly drifting snow in foreground
    ctx.fillStyle="#fff";flakes.forEach(f=>{const x=reduceMotion?f.x:(f.x+Math.sin(elapsed*.7+f.phase)*f.drift+W)%W,y=reduceMotion?f.y:(f.y+elapsed*f.v)%(H+12);ctx.globalAlpha=.48+(f.r/8);ctx.beginPath();ctx.arc(x,y,f.r,0,Math.PI*2);ctx.fill()});ctx.globalAlpha=1;
    ctx.fillStyle="#52696d";ctx.font="italic 15px Georgia";ctx.fillText("ОМСК · ЗИМА",45,570);
    // gentle frosty vignette
    const vignette=ctx.createRadialGradient(W/2,H/2,180,W/2,H/2,590);vignette.addColorStop(0,"#ffffff00");vignette.addColorStop(1,"#29434a35");ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
  }
  function update(dt){
    let dx=(keys.has("ArrowRight")||keys.has("d")?1:0)-(keys.has("ArrowLeft")||keys.has("a")?1:0);
    let dy=(keys.has("ArrowDown")||keys.has("s")?1:0)-(keys.has("ArrowUp")||keys.has("w")?1:0);
    if(dx||dy){destination=null;routeRemaining=null;}
    else if(destination){
      const remaining=Math.hypot(destination.x-player.x,destination.y-player.y);
      routeRemaining=remaining;
      if(remaining<16){arrivalName=destination.name;arrivalUntil=elapsed+4;destination=null;routeRemaining=null;}
      else{dx=(destination.x-player.x)/remaining;dy=(destination.y-player.y)/remaining;}
    }
    const len=Math.hypot(dx,dy)||1;
    player.moving=Boolean(dx||dy);
    if(player.moving){
      player.x=Math.max(20,Math.min(W-20,player.x+dx/len*player.speed*dt));
      player.y=Math.max(20,Math.min(H-20,player.y+dy/len*player.speed*dt));
      player.walkPhase+=dt*12;
      player.moveX=dx/len;player.moveY=dy/len;
      // Keep a single clear facing direction; stale vertical/horizontal values
      // used to make the heroine look sideways after turning.
      if(Math.abs(dx)>Math.abs(dy)){player.face=Math.sign(dx);player.faceY=0;}
      else if(dy){player.face=0;player.faceY=Math.sign(dy);}
    }else{player.walkPhase=0;player.moveX=0;player.moveY=0;}
    // Keep him behind the heroine's actual travel direction, with a calm idle offset.
    const travelLength=Math.hypot(dx,dy);
    const trailX=travelLength?dx/travelLength:player.face;
    const trailY=travelLength?dy/travelLength:player.faceY;
    const followX=player.x-trailX*34;
    const followY=player.y-trailY*34+8;
    const oldBX=boyfriend.x,oldBY=boyfriend.y;
    boyfriend.x+=(followX-boyfriend.x)*Math.min(1,dt*3.2);
    boyfriend.y+=(followY-boyfriend.y)*Math.min(1,dt*3.2);
    const bdx=boyfriend.x-oldBX,bdy=boyfriend.y-oldBY;
    const boyfriendDistance=Math.hypot(bdx,bdy);
    boyfriend.moving=boyfriendDistance>.35;
    if(boyfriend.moving){
      boyfriend.moveX=bdx/boyfriendDistance;boyfriend.moveY=bdy/boyfriendDistance;
      boyfriend.walkPhase+=dt*10;
      // The companion's gaze follows his dominant direction of travel.
      if(Math.abs(bdx)>Math.abs(bdy)){boyfriend.face=Math.sign(bdx);boyfriend.faceY=0;}
      else if(bdy){boyfriend.face=0;boyfriend.faceY=Math.sign(bdy);}
    }else{boyfriend.walkPhase=0;boyfriend.moveX=0;boyfriend.moveY=0;}
    nearby=locations.map(p=>({p,d:Math.hypot(player.x-p.x,player.y-p.y)})).filter(o=>o.d<52).sort((a,b)=>a.d-b.d)[0]?.p||null;
    const interactButton=document.getElementById("interact");
    interactButton.disabled=!nearby;
    interactButton.style.opacity=nearby?1:.65;
    interactButton.firstChild.textContent=nearby?"Открыть воспоминание ":"Осмотреть место ";
    document.getElementById("current-location").textContent=nearby?nearby.name:(destination?"Маршрут · "+destination.name:"Омск · зимняя прогулка");
    const eta=routeRemaining===null?"":Math.max(1,Math.ceil(routeRemaining/player.speed))+" сек";
    document.getElementById("hint").textContent=nearby?"Вы на месте · E — открыть воспоминание":(hoveredLocation&&!destination?"Нажмите на маркер · маршрут к месту: "+hoveredLocation.name:(destination?"До места: "+eta+" · WASD отменяет маршрут":(arrivalName&&elapsed<arrivalUntil?"Вы пришли: "+arrivalName:"WASD / стрелки — идти · нажмите на маркер места")));
  }
  function frame(now){const dt=Math.min((now-last)/1000,.04);last=now;elapsed+=dt;update(dt);draw();requestAnimationFrame(frame)}
  let dialogReturnFocus=null;
  let panelReturnFocus=null;
  const klyuchiMoments=[
    {title:"Неожиданный приезд",caption:"Ты решил приехать, потому что она сказала, что скучает",text:"Она сказала, что скучает. И ты решил сделать ей сюрприз — приехать в посёлок Ключи без приглашения.",moment:"surprise"},
    {title:"Она всё-таки вышла",caption:"Встреча после ожидания",text:"Сначала она не хотела выходить. Но потом всё-таки вышла — и вы смогли увидеться.",moment:"meeting"},
    {title:"Прогулка по посёлку",caption:"Вы гуляли и говорили обо всём и ни о чём",text:"Она показала тебе посёлок. Вы гуляли и просто болтали обо всём и ни о чём — без особого повода, наслаждаясь тем, что вы рядом.",moment:"village"},
    {title:"Разговор у рельсов",caption:"Вечер · доверие · поддержка",text:"Ближе к вечеру стемнело, и вы пошли гулять к железнодорожным рельсам. Она рассказывала, как сильно переживала из-за экзаменов. Тебе очень хотелось её поддержать — и у тебя получилось. Для вас обоих это стало очень трогательным моментом.",moment:"rails"}
  ];
  const arenaMoments=[
    {title:"Два билета",caption:"Она выбрала пойти именно с тобой",text:"Её родители подарили ей два билета на ледового «Щелкунчика». Вы тогда ещё только общались и виделись пару раз. И тебе было безумно приятно, что она решила сходить именно с тобой.",moment:"arena-tickets"},
    {title:"Не до Щелкунчика",caption:"Вы сели на свои места — и разговорились",text:"Вы приехали, сели на свои места и так увлеклись разговором, что почти забыли про представление. Вам было интереснее просто разговаривать друг с другом.",moment:"arena-talk"},
    {title:"Я смотрел только на неё",caption:"Она смотрит на лёд, а ты — на неё",text:"Пока она смотрела на лёд, ты смотрел только на неё. Само представление отошло на второй план.",moment:"arena-look"},
    {title:"Первый поцелуй",caption:"Тот самый первый поцелуй — в щёчку",text:"Именно там она впервые поцеловала тебя — в щёчку. Маленький жест, который стал вашим первым поцелуем и остался особенным воспоминанием.",moment:"arena-kiss"}
  ];
  const dkMoments=[
    {title:"Сюрприз и голубые розы",caption:"Ты приехал, хотя она думала, что тебя не будет",text:"Она думала, что тебя не будет. Но ты решил сделать ей сюрприз и приехать на новогоднюю ёлку в ДК. С собой ты привёз букет голубых роз из атласной ленты.",moment:"dk-roses"},
    {title:"Самое главное объятие",caption:"Ты ещё даже не успел переодеться",text:"Ты только вошёл в Дом культуры и ещё не успел переодеться, как она прибежала к тебе и обняла. Ты считаешь этот момент самым главным в ваших отношениях.",moment:"dk-hug"},
    {title:"Танцы и праздник",caption:"Вы танцевали и немного выпивали",text:"После этого вы танцевали, немного выпивали и просто классно проводили время вместе.",moment:"dk-dance"},
    {title:"Ваш первый поцелуй в губы",caption:"Она сама поцеловала тебя во время танца",text:"Во время танца она взяла и поцеловала тебя в губы. Это был ваш первый поцелуй в губы. После вы продолжили танцевать и прекрасно провели время.",moment:"dk-first-kiss"}
  ];
  const rinkMoments=[
    {title:"Она очень хотела на каток",caption:"Вы собрались и приехали вместе",text:"Она очень сильно просила тебя сводить её на каток. Вы собрались, приехали в Ледовый дворец имени Ирины Родниной, взяли билеты и пошли кататься.",moment:"rink-arrival"},
    {title:"Я не умел кататься",caption:"А она уверенно скользила по льду",text:"Ты кататься не умел, а у неё получалось очень хорошо. Ты не мог оторвать от неё глаз — и из-за этого пару раз упал.",moment:"rink-skating"},
    {title:"Маленький подарок",caption:"Самодельный подарок в коробочке из-под «Скандика»",text:"После катания она подарила тебе маленький самодельный подарок. Он был в коробочке из-под «Скандика». Что именно было внутри, пока останется частью вашей личной тайны.",moment:"rink-gift"}
  ];
  const leninMoments=[
    {title:"Лето на Ленина",caption:"Не один день, а целое лето вместе",text:"Это был не один отдельный эпизод, а целый летний период. Вы очень часто гуляли вместе по улице Ленина.",moment:"lenin-summer"},
    {title:"Концерты и фестивали",caption:"Лето было наполнено общими событиями",text:"Вы ходили на концерты, фестивали и другие события. Вместе проводили время и собирали летние впечатления.",moment:"lenin-festivals"},
    {title:"Ни одного зеркала",caption:"Её любимые фотографии",text:"Она безумно любит фотографироваться напротив зеркал, и вы не пропустили ни одного зеркала во время своих прогулок.",moment:"lenin-mirrors"},
    {title:"Танцы, песни и смех",caption:"Лето, в котором было легко и весело",text:"Вы танцевали, смеялись, шутили, пели и просто классно проводили время вместе.",moment:"lenin-joy"}
  ];
  const irisMoments=[
    {title:"Сюрприз для неё",caption:"Ты привёл её туда, где исполнялось её желание",text:"Она очень хотела фотографии своих радужек. Ты решил сделать ей сюрприз и привёл её в Youreyes, хотя она обычно не любит сюрпризы.",moment:"iris-surprise"},
    {title:"Две пары глаз",caption:"Вы вместе фотографируете радужки",text:"Вы отфотографировали глаза, а затем для вас изготовили два кулона и выдали две фотографии.",moment:"iris-session"},
    {title:"Она была безумно рада",caption:"Два кулона и две фотографии на память",text:"Она была безумно рада этому сюрпризу. У вас остались два кулона и две фотографии — памятный результат этого дня.",moment:"iris-gift"}
  ];
  const studioMoments=[
    {title:"Кольцо, которого она ждала",caption:"Подарок до начала съёмки",text:"В этот день, ещё до фотосъёмки, ты подарил ей кольцо, которое она очень хотела получить именно от тебя.",moment:"studio-ring"},
    {title:"Сами себе фотографы",caption:"Свет, камера и поиск ракурса",text:"Вы пришли в фотостудию, потому что у вас было мало совместных фотографий. Сами выставляли свет, настраивали камеру и подбирали ракурсы.",moment:"studio-setup"},
    {title:"Смех между кадрами",caption:"Шутки, TikTok и весёлый день",text:"Вы много шутили и смеялись, снимали TikTok и классно проводили время вместе.",moment:"studio-fun"}
  ];
  const homeMoments=[
    {title:"Наше уютное гнёздышко",caption:"Одна комната — целый общий мир",text:"У вас была однокомнатная квартира. Ремонт был не идеальным, но квартира была хорошей — потому что это было ваше место.",moment:"home-nest"},
    {title:"Акварельные шалости",caption:"Красили друг друга и дурачились",text:"Вы вместе занимались всякой ерундой, красили друг друга акварелью, смеялись и радовались.",moment:"home-watercolor"},
    {title:"Обычная жизнь вдвоём",caption:"Готовка, уборка, ссоры и примирения",text:"Вы готовили, убирались, иногда ругались, потом мирились, смеялись и поддерживали друг друга. В вашей общей жизни было всякое.",moment:"home-everyday"},
    {title:"Праздники и тихое счастье",caption:"Вместе было хорошо",text:"Вы отмечали праздники, радовались, иногда грустили и просто жили рядом. Эта квартира стала вашим уютным гнёздышком — не из-за ремонта, а потому что вы были там вместе.",moment:"home-holidays"}
  ];
  const storyCollections={klyuchi:klyuchiMoments,arena:arenaMoments,dk:dkMoments,rink:rinkMoments,lenin:leninMoments,iris:irisMoments,studio:studioMoments,home:homeMoments};
  const storyIndices={klyuchi:0,arena:0,dk:0,rink:0,lenin:0,iris:0,studio:0,home:0};
  let activeStoryId=null;
  const sceneInteractions={
    klyuchi:[
      {label:"Вспомнить сюрприз",moment:"surprise",caption:"Ты приехал, потому что она скучала",text:"Она сказала, что скучает. Ты приехал без приглашения, чтобы сделать ей сюрприз."},
      {label:"Пройтись по посёлку",moment:"village",caption:"Она показывала тебе Ключи",text:"Сначала она не хотела выходить, но потом вышла и показала тебе посёлок. Вы гуляли и болтали обо всём и ни о чём."},
      {label:"Выйти к рельсам",moment:"rails",caption:"Вечерняя прогулка и важный разговор",text:"К вечеру стемнело, и вы пошли к рельсам. Она рассказывала, как переживала из-за экзаменов, а ты поддерживал её."}
    ],
    arena:[
      {label:"Вспомнить билеты",moment:"arena-tickets",caption:"Два билета на «Щелкунчика»",text:"Родители подарили ей два билета на «Щелкунчика», и она решила пойти именно с тобой. Тебе было очень приятно."},
      {label:"Заговориться перед льдом",moment:"arena-talk",caption:"Вы так увлеклись разговором",text:"Вы приехали, сели и начали болтать. Так увлеклись друг другом, что почти забыли о представлении."},
      {label:"Посмотреть на неё",moment:"arena-look",caption:"Она смотрела на лёд, а ты — на неё",text:"Когда она смотрела на ледовое представление, ты не мог оторвать от неё глаз."},
      {label:"Вспомнить поцелуй в щёчку",moment:"arena-kiss",caption:"Её первый поцелуй с тобой",text:"Она впервые поцеловала тебя — в щёчку. Это был ваш первый такой поцелуй, и он остался особенным."}
    ],
    dk:[
      {label:"Посмотреть на голубые розы",moment:"dk-roses",caption:"Букет из атласной ленты",text:"Ты приехал на ёлку в ДК сюрпризом и привёз букет голубых роз из атласной ленты."},
      {label:"Вспомнить объятие",moment:"dk-hug",caption:"Самый главный момент в ваших отношениях",text:"Ты только вошёл в Дом культуры и ещё не успел переодеться, как она прибежала и обняла тебя. Ты считаешь этот момент самым главным в ваших отношениях."},
      {label:"Вернуться к танцу",moment:"dk-dance",caption:"Вы танцевали и радовались вечеру",text:"После объятия вы танцевали и немного выпивали, наслаждаясь временем вместе."},
      {label:"Вспомнить первый поцелуй в губы",moment:"dk-first-kiss",caption:"Поцелуй во время танца",text:"Во время танца она поцеловала тебя в губы. Это был ваш первый поцелуй именно в губы."}
    ],
    rink:[
      {label:"Приехать на каток",moment:"rink-arrival",caption:"Её давняя просьба сбылась",text:"Она очень просила сводить её на каток. Вы приехали в Ледовый дворец имени Ирины Родниной, купили билеты и пошли кататься."},
      {label:"Выйти на лёд",moment:"rink-skating",caption:"Она каталась уверенно, а ты любовался ею",text:"Ты не умел кататься, а она каталась хорошо. Ты не мог оторвать от неё глаз и из-за этого пару раз упал."},
      {label:"Вспомнить коробочку",moment:"rink-gift",caption:"Маленький самодельный подарок",text:"После катания она подарила тебе маленький самодельный подарок в коробочке из-под «Скандика». Что было внутри, мы не придумываем."}
    ],
    lenin:[
      {label:"Вернуться в то лето",moment:"lenin-summer",caption:"Ваши частые прогулки по Ленина",text:"Это был целый летний период, а не один день. Вы часто гуляли вместе по улице Ленина."},
      {label:"Вспомнить концерты",moment:"lenin-festivals",caption:"Концерты, фестивали и события",text:"Вы ходили на концерты, фестивали и другие события, собирая общие летние впечатления."},
      {label:"Найти очередное зеркало",moment:"lenin-mirrors",caption:"Ни одного зеркала не пропускали",text:"Она очень любит фотографироваться напротив зеркал, и вы не пропускали ни одного во время прогулок."},
      {label:"Танцевать и петь",moment:"lenin-joy",caption:"Смех, песни и ваши шутки",text:"Вы вместе танцевали, смеялись, шутили, пели и просто проводили время."}
    ],
    iris:[
      {label:"Рассмотреть фотографии",moment:"iris-session",caption:"Две фотографии радужек",text:"Вы отфотографировали глаза и получили две фотографии. Это память о сюрпризе, который так её порадовал."},
      {label:"Посмотреть на кулоны",moment:"iris-gift",caption:"Два кулона для вас двоих",text:"Для вас изготовили два кулона. Их внешний вид здесь не придумывается — важен сам памятный подарок."}
    ],
    studio:[
      {id:"ring",label:"Вспомнить кольцо",moment:"studio-ring",caption:"Подарок до фотосъёмки",text:"В этот день ты подарил ей кольцо, которое она хотела получить именно от тебя. Подарок был до фотосъёмки."},
      {id:"light",label:"Выставить свет",moment:"studio-setup",caption:"Вы сами настраиваете свет",text:"Вы вместе выставляли свет, чтобы подготовить фотостудию к съёмке."},
      {id:"camera",label:"Настроить камеру",moment:"studio-setup",caption:"Ищете подходящий ракурс",text:"Вы сами ставили камеру и подбирали ракурс — не ждали готовой постановки, а делали всё вместе."},
      {id:"video",label:"Снять TikTok",moment:"studio-fun",caption:"Съёмка превращается в веселье",text:"Между фотографиями вы снимали TikTok, шутили и смеялись."}
    ],
    home:[
      {label:"Акварельные шалости",moment:"home-watercolor",caption:"Цветные следы ваших проделок",text:"Вы красили друг друга акварелью и вместе дурачились."},
      {label:"Приготовить что-нибудь",moment:"home-cooking",caption:"Готовите вместе",text:"Вы вместе готовили. Важна не конкретная еда, а то, что даже обычные дела становились общим временем."},
      {label:"Навести порядок",moment:"home-cleaning",caption:"Убираетесь вдвоём",text:"Вы вместе убирались — ещё одна часть вашей повседневной жизни в однокомнатной квартире."},
      {label:"Вспомнить праздники",moment:"home-holidays",caption:"Праздники в вашем гнёздышке",text:"Вы отмечали праздники дома. Квартира была вашим уютным местом, потому что вы были там вместе."}
    ]
  };
  function renderSceneInteractions(id){
    const root=document.getElementById("scene-interactions");
    root.replaceChildren();
    const actions=sceneInteractions[id]||[];
    root.hidden=actions.length===0;
    actions.forEach(action=>{
      const button=document.createElement("button");
      button.type="button";button.className="scene-interaction";if(action.id)button.dataset.action=action.id;button.textContent=action.label;
      button.addEventListener("click",()=>{
        const art=document.getElementById("dialog-art");
        art.dataset.moment=action.moment;
        document.getElementById("dialog-art-caption").textContent=action.caption;
        document.getElementById("dialog-text").textContent=action.text;
        root.querySelectorAll("button").forEach(item=>item.classList.toggle("selected",item===button));
      });
      root.appendChild(button);
    });
  }
  const sceneHotspotObjects={
    klyuchi:[["✦","Сюрприз","keepsake"],["⌂","Посёлок","village"],["═","Рельсы","rails"]],
    arena:[["▤","Билеты","tickets"],["◌","Разговор","memory"],["✧","Лёд","ice"],["♥","Поцелуй в щёчку","kiss-cheek"]],
    dk:[["❀","Голубые розы","blue-roses"],["♡","Объятие","embrace"],["♫","Танец","dance"],["♥","Первый поцелуй","kiss-lips"]],
    rink:[["✧","Каток","rink"],["〰","Лёд","skates"],["▣","Подарок","gift"]],
    lenin:[["⌁","Летние прогулки","summer"],["♫","Фестивали","festival"],["▯","Зеркало","mirror"],["♪","Песни и танцы","sing"]],
    iris:[["◎","Фотографии","iris-photo"],["◉","Два кулона","pendants"]],
    studio:[["◇","Кольцо","ring","ring"],["◫","Свет","camera","light"],["◫","Камера","camera","camera"],["▶","TikTok","video","video"]],
    home:[["✎","Акварель","watercolor"],["♨","Готовка","cooking"],["⌁","Уборка","cleaning"],["✧","Праздники","holiday"]]
  };
  function renderSceneHotspots(id){
    const art=document.getElementById("dialog-art");
    let root=art.querySelector(".scene-hotspots");
    if(!root){root=document.createElement("div");root.className="scene-hotspots";root.setAttribute("aria-label","Интерактивные предметы и детали воспоминания");art.insertBefore(root,art.querySelector("small"));}
    root.replaceChildren();
    const hotspotObjects=sceneHotspotObjects[id]||[];
    root.dataset.count=String(hotspotObjects.length);
    hotspotObjects.forEach(([symbol,label,kind,actionId],index)=>{
      const button=document.createElement("button");button.type="button";button.className="scene-hotspot";button.dataset.hotspot=String(index);button.dataset.object=kind;if(actionId)button.dataset.action=actionId;
      button.setAttribute("aria-label","Осмотреть: "+label);button.title=label;
      const glyph=document.createElement("span");glyph.className="hotspot-glyph";glyph.setAttribute("aria-hidden","true");glyph.textContent=symbol;
      const caption=document.createElement("span");caption.className="hotspot-caption";caption.textContent=label;
      button.append(glyph,caption);
      button.addEventListener("click",()=>{const action=actionId?document.querySelector('#scene-interactions [data-action="'+actionId+'"]'):document.querySelectorAll("#scene-interactions .scene-interaction")[index];action?.click();});
      root.appendChild(button);
    });
    root.hidden=!root.childElementCount;
  }
  function renderStoryMoment(){
    const moments=storyCollections[activeStoryId];
    const index=storyIndices[activeStoryId];
    const moment=moments[index];
    document.getElementById("dialog-title").textContent=moment.title;
    document.getElementById("dialog-text").textContent=moment.text;
    document.getElementById("dialog-art-caption").textContent=moment.caption;
    document.getElementById("dialog-art").dataset.moment=moment.moment;
    document.getElementById("dialog-step").textContent="Момент "+(index+1)+" из "+moments.length;
    document.getElementById("dialog-next").hidden=index===moments.length-1;
    const nextChapterButton=document.getElementById("dialog-next-chapter");
    const nextChapter=nextChapterFor(activeStoryId);
    nextChapterButton.hidden=index!==moments.length-1||!nextChapter;
    nextChapterButton.textContent=nextChapter?"Сохранить и выбрать следующую главу":"Следующая глава";
    document.getElementById("dialog-done").textContent=index===moments.length-1?(saved.has(activeStoryId)?"Закрыть":"Сохранить в альбом"):"Закрыть главу";
  }
  document.getElementById("dialog-next").addEventListener("click",()=>{
    const moments=storyCollections[activeStoryId];
    if(moments&&storyIndices[activeStoryId]<moments.length-1){storyIndices[activeStoryId]++;renderStoryMoment();}
  });
  document.getElementById("dialog-next-chapter").addEventListener("click",()=>{
    const current=locations.find(place=>place.id===activeStoryId);
    const next=nextChapterFor(activeStoryId);
    if(!current||!next)return;
    if(!saved.has(current.id)){saved.add(current.id);persistSaved();renderPlaces();renderProgress();renderAlbum();}
    closeDialog();chooseDestination(next);
  });
  function openMemory(p){if(!p)return;if(p.id==="japan"){document.dispatchEvent(new Event("goat:open-restaurant"));return;}
    const sceneCaptions={klyuchi:"Вторая встреча · посёлок Ключи",arena:"Ледовый спектакль «Щелкунчик»",dk:"Новогодняя ёлка · ДК в Ключах",rink:"Каток · Ледовый дворец имени Ирины Родниной",lenin:"Прогулка и зеркала · улица Ленина",iris:"Сюрприз · фотографии радужек",studio:"Кольцо и совместная фотосессия",home:"Ваш общий дом · уютное гнёздышко"};
    const art=document.getElementById("dialog-art");
    art.dataset.scene=p.id;
    art.dataset.moment="";
    document.getElementById("dialog-art-caption").textContent=sceneCaptions[p.id]||"Фрагмент вашей истории";
    const step=document.getElementById("dialog-step"),next=document.getElementById("dialog-next");
    renderSceneInteractions(p.id);
    renderSceneHotspots(p.id);
    if(storyCollections[p.id]){activeStoryId=p.id;storyIndices[p.id]=0;renderStoryMoment();step.hidden=false;next.hidden=false;}
    else{activeStoryId=null;document.getElementById("dialog-title").textContent=p.name;document.getElementById("dialog-text").textContent=p.detail;step.hidden=true;next.hidden=true;document.getElementById("dialog-next-chapter").hidden=true;}
    document.getElementById("dialog-kicker").textContent=saved.has(p.id)?"ВОСПОМИНАНИЕ В АЛЬБОМЕ":"НОВАЯ ГЛАВА";
    dialogReturnFocus=document.activeElement;const dialog=document.getElementById("dialog");const focusClose=()=>{if(dialog.classList.contains("open")&&getComputedStyle(dialog).visibility==="visible")document.getElementById("dialog-close").focus({preventScroll:true})};dialog.addEventListener("transitionend",focusClose,{once:true});dialog.classList.add("open");dialog.setAttribute("aria-hidden","false");setTimeout(focusClose,260);
    const storyMoments=storyCollections[p.id]||null;
    const storyIndex=storyMoments?storyIndices[p.id]:0;
    document.getElementById("dialog-done").textContent=storyMoments&&storyIndex<storyMoments.length-1?"Закрыть главу":(saved.has(p.id)?"Закрыть":"Сохранить в альбом");
    document.getElementById("dialog-done").onclick=()=>{const currentIndex=storyMoments?storyIndices[p.id]:0;if(storyMoments&&currentIndex<storyMoments.length-1){closeDialog();return;}if(!saved.has(p.id)){saved.add(p.id);persistSaved();renderPlaces();renderProgress();renderAlbum();}closeDialog()};
  }
  document.addEventListener("goat:save-memory",()=>{saved.add("japan");persistSaved();renderPlaces();renderProgress();renderAlbum()});
  document.addEventListener("goat:request-memory-state",()=>document.dispatchEvent(new CustomEvent("goat:memory-state",{detail:{saved:saved.has("japan")}})));
  document.addEventListener("goat:next-chapter",()=>{const next=nextChapterFor("japan");if(next)chooseDestination(next)});
  function closeDialog(){document.getElementById("scene-interactions").replaceChildren();document.getElementById("scene-interactions").hidden=true;document.querySelector("#dialog-art .scene-hotspots")?.remove();const dialog=document.getElementById("dialog");if(!dialog.classList.contains("open"))return;dialog.classList.remove("open");dialog.setAttribute("aria-hidden","true");if(dialogReturnFocus?.isConnected)dialogReturnFocus.focus();dialogReturnFocus=null}
  function renderProgress(){const count=locations.filter(p=>saved.has(p.id)).length;document.getElementById("progress-label").textContent=count+" из "+locations.length;document.getElementById("progress-fill").style.width=(count/locations.length*100)+"%"}
  function renderAlbum(){
    const root=document.getElementById("album-list"),empty=document.getElementById("album-empty");
    if(!root||!empty)return;
    root.replaceChildren();
    empty.hidden=true;
    storyOrder.forEach((id,index)=>{
      const place=locations.find(item=>item.id===id);
      if(!place)return;
      const card=document.createElement("button");card.className="album-card";card.type="button";
      card.dataset.chapterId=id;
      card.dataset.chapterStatus=saved.has(id)?"saved":"unvisited";
      const name=document.createElement("strong");name.textContent=place.name;
      const meta=document.createElement("small");
      meta.textContent="ГЛАВА "+(index+1)+" ИЗ "+storyOrder.length+" · "+(saved.has(id)?"СОХРАНЕНО В АЛЬБОМ":"ЕЩЁ НЕ СОХРАНЕНО");
      const detail=document.createElement("span");detail.textContent=place.short;
      card.append(name,meta,detail);
      card.addEventListener("click",()=>{closeAlbum();openMemory(place)});
      root.appendChild(card);
    });
  }
  function focusPanel(panel){const target=panel.querySelector("button:not(:disabled)");if(target)target.focus()}
  function closePlaces(){const p=document.getElementById("places-panel");if(!p.classList.contains("open"))return;p.classList.remove("open");p.setAttribute("aria-hidden","true");if(panelReturnFocus?.isConnected)panelReturnFocus.focus();panelReturnFocus=null}
  function closeAlbum(){const p=document.getElementById("album-panel");if(!p.classList.contains("open"))return;p.classList.remove("open");p.setAttribute("aria-hidden","true");if(panelReturnFocus?.isConnected)panelReturnFocus.focus();panelReturnFocus=null}
  function chooseDestination(p){if(!p)return;destination=p;arrivalName=null;routeRemaining=Math.hypot(player.x-p.x,player.y-p.y);closePlaces();}
  function renderPlaces(){const root=document.getElementById("places-list");root.innerHTML="";locations.forEach((p,i)=>{const b=document.createElement("button");b.className="place-row";b.innerHTML='<span class="place-number">'+(saved.has(p.id)?"✓":String(i+1))+'</span><span><strong>'+p.name+'</strong><small>'+p.short+'</small><small class="place-route-label">Проложить прогулку →</small></span>';b.onclick=()=>chooseDestination(p);root.appendChild(b)})}
  function locationAtPointer(event){const rect=canvas.getBoundingClientRect();const x=(event.clientX-rect.left)*W/rect.width;const y=(event.clientY-rect.top)*H/rect.height;return locations.map(p=>({p,d:Math.hypot(x-p.x,y-p.y)})).filter(item=>item.d<28).sort((a,b)=>a.d-b.d)[0]?.p||null;}
  canvas.addEventListener("pointermove",event=>{hoveredLocation=locationAtPointer(event);canvas.style.cursor=hoveredLocation?"pointer":"default";});
  canvas.addEventListener("pointerleave",()=>{hoveredLocation=null;canvas.style.cursor="default";});
  canvas.addEventListener("click",event=>{const marker=locationAtPointer(event);if(marker)chooseDestination(marker);});
  function interact(){if(nearby)openMemory(nearby)}
  function sayAffection(){affectionLine=affectionLine==="аф ♥"?"кис ♥":"аф ♥";affectionUntil=elapsed+2.2;}
  // Keyboard input uses physical key codes so WASD works with any keyboard layout.
  // Clear held keys when the tab loses focus to prevent characters getting stuck.
  function movementKey(e){
    const codeMap={KeyW:"w",KeyA:"a",KeyS:"s",KeyD:"d",KeyE:"e",KeyQ:"q",ArrowUp:"ArrowUp",ArrowDown:"ArrowDown",ArrowLeft:"ArrowLeft",ArrowRight:"ArrowRight"};
    const keyMap={"у":"e","У":"e","й":"q","Й":"q"};
    // Some remote keyboards/browsers omit physical e.code; accept Russian-layout labels and legacy keyCode too.
    return codeMap[e.code] || keyMap[e.key] || ({69:"e",81:"q",87:"w",65:"a",83:"s",68:"d"}[e.keyCode]) || (e.key.length===1?e.key.toLowerCase():e.key);
  }
  // Keep keyboard focus inside the active modal or drawer.
  window.addEventListener("keydown",e=>{
    if(e.key!=="Tab")return;
    const restaurant=document.getElementById("restaurant-scene");
    const dialog=document.getElementById("dialog");
    const album=document.getElementById("album-panel");
    const places=document.getElementById("places-panel");
    const scope=restaurant&&!restaurant.hidden?restaurant:dialog.classList.contains("open")?dialog:album.classList.contains("open")?album:places.classList.contains("open")?places:null;
    if(!scope)return;
    const focusable=[...scope.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(el=>!el.hidden&&getComputedStyle(el).visibility!=="hidden"&&el.getClientRects().length);
    if(!focusable.length){e.preventDefault();return;}
    const first=focusable[0],last=focusable[focusable.length-1],active=document.activeElement;
    if(e.shiftKey&&(active===first||!scope.contains(active))){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&(active===last||!scope.contains(active))){e.preventDefault();first.focus();}
  },{capture:true});
  window.addEventListener("keydown",e=>{
    const k=movementKey(e);
    if(["w","a","s","d","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(k))e.preventDefault();
    keys.add(k);
    if(e.repeat)return;
    if(k==="e"||k==="Enter")interact();
    if(k==="q")sayAffection();
    if(k==="Escape"){
      closeDialog();
      closePlaces();
      closeAlbum();
    }
  },{capture:true});
  window.addEventListener("keyup",e=>keys.delete(movementKey(e)),{capture:true});
  const clearMovement=()=>keys.clear();
  window.addEventListener("blur",clearMovement);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)clearMovement();});
  document.getElementById("interact").onclick=interact;document.getElementById("affection-button").onclick=sayAffection;document.getElementById("dialog-close").onclick=closeDialog;document.getElementById("map-toggle").onclick=()=>{closeAlbum();panelReturnFocus=document.activeElement;const p=document.getElementById("places-panel");p.classList.add("open");p.setAttribute("aria-hidden","false");focusPanel(p)};
  document.getElementById("album-toggle").onclick=()=>{closePlaces();panelReturnFocus=document.activeElement;const a=document.getElementById("album-panel");renderAlbum();a.classList.add("open");a.setAttribute("aria-hidden","false");focusPanel(a)};
  document.getElementById("close-album").onclick=closeAlbum;document.getElementById("close-panel").onclick=closePlaces;
  document.getElementById("export-progress").addEventListener("click",exportProgress);
  document.getElementById("import-progress").addEventListener("click",()=>document.getElementById("import-progress-file").click());
  document.getElementById("import-progress-file").addEventListener("change",event=>{importProgress(event.target.files?.[0]);event.target.value="";});
  document.getElementById("dialog").addEventListener("click",e=>{if(e.target.id==="dialog")closeDialog()});
  document.querySelectorAll("[data-dir]").forEach(b=>{const map={up:"ArrowUp",down:"ArrowDown",left:"ArrowLeft",right:"ArrowRight"};const k=map[b.dataset.dir];b.addEventListener("pointerdown",e=>{e.preventDefault();keys.add(k);b.setPointerCapture(e.pointerId)});["pointerup","pointercancel","lostpointercapture"].forEach(ev=>b.addEventListener(ev,()=>keys.delete(k)))});

  // Optional, quiet winter ambience. Audio starts only after the player opts in.
  let ambientAudio=null,ambientEnabled=false;
  function toggleAmbientAudio(){
    const button=document.getElementById("sound-toggle");
    const AudioContextClass=window.AudioContext||window.webkitAudioContext;
    if(!ambientEnabled){
      if(!AudioContextClass){button.title="Звук не поддерживается этим браузером";return;}
      if(!ambientAudio){
        const audio=new AudioContextClass();
        const master=audio.createGain();master.gain.value=0;master.connect(audio.destination);
        [174.61,220,261.63].forEach((frequency,index)=>{
          const oscillator=audio.createOscillator(),voiceGain=audio.createGain();
          oscillator.type="sine";oscillator.frequency.value=frequency;
          voiceGain.gain.value=[.19,.12,.08][index];
          oscillator.connect(voiceGain);voiceGain.connect(master);oscillator.start();
        });
        ambientAudio={audio,master};
      }
      ambientAudio.audio.resume();
      ambientAudio.master.gain.cancelScheduledValues(ambientAudio.audio.currentTime);
      ambientAudio.master.gain.setValueAtTime(ambientAudio.master.gain.value,ambientAudio.audio.currentTime);
      ambientAudio.master.gain.linearRampToValueAtTime(.035,ambientAudio.audio.currentTime+1.2);
      ambientEnabled=true;
      button.textContent="♫";button.title="Выключить тихую зимнюю музыку";button.setAttribute("aria-pressed","true");
    }else{
      ambientAudio.master.gain.cancelScheduledValues(ambientAudio.audio.currentTime);
      ambientAudio.master.gain.setValueAtTime(ambientAudio.master.gain.value,ambientAudio.audio.currentTime);
      ambientAudio.master.gain.linearRampToValueAtTime(0,ambientAudio.audio.currentTime+.35);
      ambientEnabled=false;
      button.textContent="♪";button.title="Включить тихую зимнюю музыку";button.setAttribute("aria-pressed","false");
    }
  }
  document.getElementById("sound-toggle").onclick=toggleAmbientAudio;
  // A tiny opt-in state bridge lets automated browser tests verify real movement and interactions.
  // It is absent during normal play unless the page is opened with ?test=1.
  if(new URLSearchParams(location.search).has("test")){
    window.__goatTest={
      player:()=>({x:player.x,y:player.y}),
      companion:()=>({x:boyfriend.x,y:boyfriend.y}),
      setPlayer:(x,y)=>{destination=null;player.x=Math.max(20,Math.min(W-20,x));player.y=Math.max(20,Math.min(H-20,y));},
      destination:()=>destination?.id||null,
      hoveredLocation:()=>hoveredLocation?.id||null,
      chooseDestination:id=>chooseDestination(locations.find(p=>p.id===id)),
      routeRemaining:()=>routeRemaining,
      arrival:()=>arrivalName,
      affection:()=>affectionLine,
      movementActive:()=>player.moving,
      audioEnabled:()=>ambientEnabled,
      reducedMotion:()=>reduceMotion,
      saved:()=>[...saved],
      nearby:()=>nearby?.id||null,
      locations:()=>locations.map(({id,x,y})=>({id,x,y}))
    };
  }
  renderPlaces();renderProgress();renderAlbum();requestAnimationFrame(frame);
})();