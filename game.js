(() => {
  "use strict";
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = 960, H = 600;
  const motionPreference=window.matchMedia("(prefers-reduced-motion: reduce)");
  let reduceMotion=motionPreference.matches;
  motionPreference.addEventListener?.("change",event=>{reduceMotion=event.matches;});
  const locations = [
    {id:"japan",name:"Японский домик",short:"Первая личная встреча",x:210,y:210,detail:"Омск, улица Химиков, 7. Здесь я впервые встретилась с ним лично. Для меня это начало нашей общей истории."},
    {id:"klyuchi",name:"Посёлок Ключи",short:"Вторая встреча",x:745,y:120,lat:55.157800,lon:73.214029,detail:"Я сказала ему, что скучаю, и он приехал ко мне в посёлок Ключи. Точка на карте условная."},
    {id:"arena",name:"G-Drive Арена",short:"«Щелкунчик» на льду",x:710,y:390,lat:55.009091,lon:73.297610,detail:"Мои родители подарили мне два билета на ледовый спектакль «Щелкунчик». Я решила пойти с ним."},
    {id:"dk",name:"ДК в посёлке Ключи",short:"Новогодняя ёлка",x:825,y:190,lat:55.155817,lon:73.215656,detail:"Я думала, что он не приедет на новогоднюю ёлку в ДК в Ключах, но он появился с букетом голубых роз из атласной ленты."},
    {id:"rink",name:"Ледовый дворец имени Ирины Родниной",short:"Каток после Нового года",x:490,y:440,lat:55.045953,lon:73.320452,detail:"Я очень просила его сводить меня на каток. Мы пошли в Ледовый дворец имени Ирины Родниной."},
    {id:"lenin",name:"Улица Ленина",short:"Ваше лето · концерты · зеркала",x:390,y:160,lat:54.987150,lon:73.373270,detail:"Это целое лето наших прогулок по улице Ленина: концерты, фестивали, зеркала, фотографии, танцы, песни, шутки и смех."},
    {id:"iris",name:"Youreyes · фотографии радужек",short:"Два кулона и две фотографии",x:145,y:445,detail:"Я очень хотела фотографии радужек. Он устроил мне сюрприз в Youreyes: мы сфотографировали глаза и получили два кулона и две фотографии."},
    {id:"studio",name:"Фотостудия",short:"Кольцо · свет · камера · TikTok",x:285,y:520,detail:"В этот день он подарил мне кольцо, которое я хотела получить именно от него. Потом мы вместе устроили фотосессию."},
    {id:"home",name:"Наше уютное гнёздышко",short:"Обычная жизнь, в которой было хорошо",x:855,y:500,detail:"Наша однокомнатная квартира — место общей жизни, смеха, примирений, акварели, готовки и праздников."}
  ];
  // Album order follows the order in which these memories were told, not an assumed chronology.
  const storyOrder = ["japan","klyuchi","arena","dk","rink","lenin","iris","studio","home"];
  const chapterNumber = new Map(storyOrder.map((id,index)=>[id,index+1]));
  function nextChapterFor(id){const index=storyOrder.indexOf(id);return index>=0&&index<storyOrder.length-1?locations.find(place=>place.id===storyOrder[index+1]):null;}
  const STORAGE_KEY = "goat-memories";
  const STORY_PROGRESS_KEY = "goat-story-progress";
  const DISCOVERIES_KEY = "goat-discovered-details";
  const validStoryIds = new Set(locations.map(place=>place.id));
  const storyProgressIds = new Set(["klyuchi","arena","dk","rink","lenin","iris","studio","home"]);
  function readStoryProgress(){try{const value=JSON.parse(localStorage.getItem(STORY_PROGRESS_KEY)||"{}");const result={};if(value&&typeof value==="object"&&!Array.isArray(value))Object.entries(value).forEach(([id,index])=>{if(storyProgressIds.has(id)&&Number.isInteger(index)&&index>=0)result[id]=index;});return result;}catch{return {};}}
  const savedStoryProgress=readStoryProgress();
  function persistStoryProgress(){try{localStorage.setItem(STORY_PROGRESS_KEY,JSON.stringify(savedStoryProgress));}catch{}}
  function readDiscoveries(){try{const value=JSON.parse(localStorage.getItem(DISCOVERIES_KEY)||"{}");const result={};if(value&&typeof value==="object"&&!Array.isArray(value))Object.entries(value).forEach(([id,keys])=>{if(storyProgressIds.has(id)&&Array.isArray(keys))result[id]=new Set(keys.filter(key=>typeof key==="string"&&key.length<=100));});return result;}catch{return {};}}
  const savedDiscoveries=readDiscoveries();
  function persistDiscoveries(){try{localStorage.setItem(DISCOVERIES_KEY,JSON.stringify(Object.fromEntries(Object.entries(savedDiscoveries).map(([id,keys])=>[id,[...keys]]))));}catch{}}
  function mergeDiscoveries(incoming){let changed=false;if(!incoming||typeof incoming!=="object"||Array.isArray(incoming))return false;Object.entries(incoming).forEach(([id,keys])=>{if(!storyProgressIds.has(id)||!Array.isArray(keys))return;if(!savedDiscoveries[id])savedDiscoveries[id]=new Set();keys.forEach(key=>{if(typeof key==="string"&&key.length<=100&&!savedDiscoveries[id].has(key)){savedDiscoveries[id].add(key);changed=true;}});});return changed;}
  function mergeStoryProgress(incoming){let changed=false;if(incoming&&typeof incoming==="object"&&!Array.isArray(incoming))Object.entries(incoming).forEach(([id,index])=>{if(!storyProgressIds.has(id)||!Number.isInteger(index)||index<0)return;const bounded=Math.min(index,storyCollections[id].length-1),current=savedStoryProgress[id]??-1;if(bounded>current){savedStoryProgress[id]=bounded;changed=true;}else if(current>bounded)changed=true;});Object.entries(savedStoryProgress).forEach(([id,index])=>{if(!incoming||incoming[id]===undefined||incoming[id]<index)changed=true;});return changed;}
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
  // Progress is additive: a stale tab must never erase chapters saved in another tab.
  window.addEventListener("storage", event => {
    if(event.key!==STORAGE_KEY&&event.key!==STORY_PROGRESS_KEY&&event.key!==DISCOVERIES_KEY&&event.key!==null)return;
    if(event.key===DISCOVERIES_KEY){try{const incoming=JSON.parse(event.newValue||"{}");if(mergeDiscoveries(incoming)){persistDiscoveries();renderAlbum();}}catch{}return;}
    if(event.key===STORY_PROGRESS_KEY){try{const incoming=JSON.parse(event.newValue||"{}");if(mergeStoryProgress(incoming)){persistStoryProgress();if(activeStoryId&&storyCollections[activeStoryId]){storyIndices[activeStoryId]=Math.max(storyIndices[activeStoryId],savedStoryProgress[activeStoryId]??0);renderStoryMoment();}renderProgress();renderAlbum();}}catch{}return;}
    let incoming = [];
    try {
      const value = event.key === null ? null : JSON.parse(event.newValue || "[]");
      if (Array.isArray(value)) incoming = value.filter(id => typeof id === "string" && validStoryIds.has(id));
    } catch { return; }
    const before = saved.size;
    incoming.forEach(id => saved.add(id));
    if (saved.size === before) return;
    // Publish the union so every open tab converges on the same progress.
    persistSaved();
    renderPlaces();
    renderProgress();
    renderAlbum();
  });
  function setTransferStatus(message,isError=false) {
    const status=document.getElementById("save-transfer-status");
    if(status){status.textContent=message;status.dataset.state=isError?"error":"success";}
  }
  function exportProgress() {
    const payload={format:"history-of-one-goat-save",version:3,saved:[...saved],storyProgress:{...savedStoryProgress},discoveries:Object.fromEntries(Object.entries(savedDiscoveries).map(([id,keys])=>[id,[...keys]])),exportedAt:new Date().toISOString()};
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
      if(!payload||payload.format!=="history-of-one-goat-save"||![1,2,3].includes(payload.version)||!Array.isArray(payload.saved))throw new Error("Неподдерживаемый формат");
      const imported=[...new Set(payload.saved.filter(id=>typeof id==="string"&&validStoryIds.has(id)))];
      const before=saved.size;
      imported.forEach(id=>saved.add(id));
      const added=saved.size-before;
      let advancedMoments=0;
      if(payload.version===2&&payload.storyProgress&&typeof payload.storyProgress==="object"&&!Array.isArray(payload.storyProgress)){
        Object.entries(payload.storyProgress).forEach(([id,index])=>{
          if(!storyProgressIds.has(id)||!Number.isInteger(index)||index<0)return;
          const bounded=Math.min(index,storyCollections[id].length-1),current=savedStoryProgress[id]??-1;
          if(bounded>current){advancedMoments+=bounded-Math.max(0,current);savedStoryProgress[id]=bounded;}
        });
      }
      if(payload.version===3)mergeDiscoveries(payload.discoveries);
      Object.keys(storyIndices).forEach(id=>{storyIndices[id]=Math.max(storyIndices[id],savedStoryProgress[id]??0);});
      persistSaved();persistStoryProgress();if(payload.version===3)persistDiscoveries();renderPlaces();renderProgress();renderAlbum();
      const detailsCount=Object.values(savedDiscoveries).reduce((sum,keys)=>sum+keys.size,0);
      setTransferStatus("Добавлено новых воспоминаний: "+added+" · восстановлено шагов истории: "+advancedMoments+" · исследовано деталей: "+detailsCount+". Текущий прогресс сохранён.");
    }catch{
      setTransferStatus("Не удалось прочитать копию. Текущий прогресс не изменён.",true);
    }
  }
  const player = {x:150,y:330,r:13,speed:220,face:1,faceY:0,moving:false,walkPhase:0,moveX:0,moveY:0};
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
    // A hand-illustrated winter town: layered paper, painted snow, warm windows and
    // recognizable silhouettes make this a story map rather than a flat board.
    const bg=ctx.createLinearGradient(0,0,0,H);
    bg.addColorStop(0,"#728c98");bg.addColorStop(.38,"#b4c6c8");bg.addColorStop(1,"#dce2d9");
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    // Distant roofs and soft atmospheric ridges.
    for(let i=0;i<7;i++){
      const x=i*165-45,y=35+(i%3)*18;
      ctx.fillStyle=i%2?"#9cabb0":"#879ca3";
      ctx.beginPath();ctx.moveTo(x,y+58);ctx.lineTo(x+52,y+5);ctx.lineTo(x+110,y+58);ctx.lineTo(x+158,y+18);ctx.lineTo(x+205,y+68);ctx.lineTo(x+205,y+125);ctx.lineTo(x,y+125);ctx.closePath();ctx.fill();
      ctx.fillStyle="#edf0e9";ctx.globalAlpha=.7;ctx.beginPath();ctx.moveTo(x+39,y+20);ctx.lineTo(x+52,y+5);ctx.lineTo(x+67,y+20);ctx.lineTo(x+57,y+16);ctx.lineTo(x+51,y+23);ctx.closePath();ctx.fill();ctx.globalAlpha=1;
    }
    // Snow drifts and fine paper-grain flecks.
    for(let i=0;i<115;i++){
      const x=(i*137+19)%W,y=(i*83+31)%H;
      ctx.fillStyle=i%3?"#f7f7ed":"#91a8a9";ctx.globalAlpha=.08+(i%5)*.025;
      ctx.beginPath();ctx.ellipse(x,y,8+(i%6)*5,2+(i%3)*2,(i%7)*.2,0,Math.PI*2);ctx.fill();
    }ctx.globalAlpha=1;
    // Snow-covered neighborhood courtyards with irregular paths.
    const courtyards=[[35,140,170,115],[330,55,215,105],[615,45,280,105],[45,345,205,115],[310,315,210,110],[620,300,270,115],[65,500,165,65],[710,500,220,65]];
    courtyards.forEach(([x,y,w,h],i)=>{
      ctx.fillStyle=i%2?"#b7c9c0":"#c6d2ca";roundedRect(ctx,x,y,w,h,18);ctx.fill();
      ctx.strokeStyle="#e9eee5";ctx.lineWidth=2;ctx.setLineDash([3,7]);ctx.stroke();ctx.setLineDash([]);
      for(let k=0;k<7;k++){const tx=x+15+(k*37)%(w-25),ty=y+13+(k*29)%(h-25);ctx.fillStyle="#f4f4e9";ctx.beginPath();ctx.ellipse(tx,ty,11,5,-.3,0,Math.PI*2);ctx.fill();}
    });
    // Main streets, sidewalks, plowed edges and fine dashed center markings.
    ctx.lineCap="round";
    roads.forEach((r,i)=>{
      ctx.strokeStyle="#edf0e8";ctx.lineWidth=56;ctx.beginPath();ctx.moveTo(r[0],r[1]);ctx.lineTo(r[2],r[3]);ctx.stroke();
      ctx.strokeStyle="#c5ceca";ctx.lineWidth=45;ctx.beginPath();ctx.moveTo(r[0],r[1]);ctx.lineTo(r[2],r[3]);ctx.stroke();
      ctx.strokeStyle=i%2?"#8b9da1":"#87979b";ctx.lineWidth=34;ctx.beginPath();ctx.moveTo(r[0],r[1]);ctx.lineTo(r[2],r[3]);ctx.stroke();
      ctx.strokeStyle="#dce1d8";ctx.lineWidth=1.5;ctx.setLineDash([3,13]);ctx.beginPath();ctx.moveTo(r[0],r[1]);ctx.lineTo(r[2],r[3]);ctx.stroke();ctx.setLineDash([]);
    });
    // Crosswalks at the central junction.
    ctx.save();ctx.translate(300,275);for(let i=0;i<8;i++){ctx.fillStyle="#e7e9df";ctx.globalAlpha=.78;ctx.fillRect(-34+i*10,-24,5,15);ctx.fillRect(-34+i*10,9,5,15);}ctx.restore();ctx.globalAlpha=1;
    // Detailed low-rise houses: wall planes, deep roof shadows, snowy eaves,
    // warm windows, chimneys and small entrance lights.
    buildings.forEach((b,i)=>{
      ctx.save();
      ctx.fillStyle="#52676c55";roundedRect(ctx,b.x-2,b.y+12,b.w+9,b.h+7,7);ctx.fill();
      const wall=["#8c9d9b","#b6b6a9","#84999a","#c1b9a9"][b.t];
      ctx.fillStyle=wall;roundedRect(ctx,b.x,b.y+7,b.w,b.h,5);ctx.fill();
      ctx.fillStyle=["#657e82","#8a9996","#6e8588","#9c9183"][b.t];ctx.beginPath();ctx.moveTo(b.x-7,b.y+11);ctx.lineTo(b.x+b.w*.48,b.y-9);ctx.lineTo(b.x+b.w+7,b.y+11);ctx.closePath();ctx.fill();
      ctx.fillStyle="#edf0e7";ctx.beginPath();ctx.moveTo(b.x-9,b.y+8);ctx.lineTo(b.x+b.w*.48,b.y-13);ctx.lineTo(b.x+b.w+9,b.y+8);ctx.lineTo(b.x+b.w+4,b.y+11);ctx.lineTo(b.x+b.w*.48,b.y-7);ctx.lineTo(b.x-4,b.y+11);ctx.closePath();ctx.fill();
      ctx.fillStyle="#fff0c8";ctx.shadowColor="#ffd78e";ctx.shadowBlur=9;
      for(let wx=b.x+9;wx<b.x+b.w-5;wx+=17){ctx.fillRect(wx,b.y+19,7,9);ctx.fillRect(wx,b.y+b.h-13,6,7);}
      ctx.shadowBlur=0;
      ctx.fillStyle="#514b43";ctx.fillRect(b.x+b.w*.67,b.y-12,5,13);
      ctx.fillStyle="#dce2d9";ctx.fillRect(b.x+b.w*.67-2,b.y-14,9,3);
      ctx.fillStyle="#725b4b";ctx.fillRect(b.x+b.w*.42,b.y+b.h-12,9,19);
      ctx.strokeStyle="#d9e1d9";ctx.lineWidth=1;ctx.strokeRect(b.x+5,b.y+14,b.w-10,b.h-19);
      ctx.restore();
    });
    // Courtyard fences, benches and evergreen clusters.
    for(let i=0;i<12;i++){
      const x=28+(i*79)%900,y=120+(i*61)%420;
      if(roads.some(r=>segmentNear(x,y,r,30)))continue;
      ctx.strokeStyle="#e8e9df";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-12,y+7);ctx.lineTo(x+13,y+7);ctx.stroke();
      ctx.strokeStyle="#8b9891";ctx.lineWidth=1;for(let n=0;n<5;n++){ctx.beginPath();ctx.moveTo(x-10+n*5,y+1);ctx.lineTo(x-10+n*5,y+12);ctx.stroke();}
      if(i%2===0)drawTree(x+20,y+4,.55);
    }
    // A pocket park, winding paths, a fountain and the decorated tree.
    ctx.fillStyle="#829f91";roundedRect(ctx,350,320,170,104,20);ctx.fill();
    ctx.strokeStyle="#e6eee4";ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(365,385);ctx.quadraticCurveTo(430,330,505,395);ctx.stroke();
    ctx.fillStyle="#b5c7c0";ctx.beginPath();ctx.ellipse(434,370,21,12,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#dce9e6";ctx.beginPath();ctx.ellipse(434,366,12,6,0,0,Math.PI*2);ctx.fill();
    for(let i=0;i<12;i++){const x=365+(i*43)%145,y=330+(i*31)%83;drawTree(x,y,.36+(i%3)*.08);}
    drawTree(438,359,1.28);
    // Warm street lamps and their amber pools.
    for(const [x,y] of [[110,270],[300,145],[590,245],[805,275],[450,490],[90,455],[875,85]]){
      ctx.fillStyle="#f5d69a18";ctx.beginPath();ctx.arc(x,y,24,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle="#46585b";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y+10);ctx.lineTo(x,y-18);ctx.stroke();
      ctx.fillStyle="#34494c";ctx.fillRect(x-6,y-20,12,5);
      ctx.fillStyle="#ffe0a0";ctx.shadowColor="#ffcf83";ctx.shadowBlur=13;ctx.beginPath();ctx.arc(x,y-17,3.5,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    }
    // Landmark illustrations around the remembered places. The map is an
    // intentionally stylized memory atlas, not a geographically exact street plan.
    function landmark(x,y,type){
      ctx.save();ctx.translate(x,y);
      if(type==="japan"){
        ctx.fillStyle="#634d43";ctx.fillRect(-24,-16,48,29);ctx.fillStyle="#a75e4e";ctx.beginPath();ctx.moveTo(-31,-14);ctx.lineTo(0,-36);ctx.lineTo(31,-14);ctx.closePath();ctx.fill();
        ctx.fillStyle="#eee2c8";ctx.fillRect(-18,-12,36,24);ctx.fillStyle="#8c5145";ctx.fillRect(-5,-10,10,22);
        ctx.fillStyle="#e6bd7a";ctx.fillRect(-21,-8,6,9);ctx.fillRect(15,-8,6,9);
        ctx.fillStyle="#fff1d3";ctx.font="bold 8px Georgia";ctx.textAlign="center";ctx.fillText("和",0,-20);
      }else if(type==="village"){
        for(let n=0;n<3;n++){const xx=-24+n*23;ctx.fillStyle="#826c59";ctx.fillRect(xx,-5,19,18);ctx.fillStyle="#e8e7dc";ctx.beginPath();ctx.moveTo(xx-4,-5);ctx.lineTo(xx+9,-17);ctx.lineTo(xx+23,-5);ctx.closePath();ctx.fill();ctx.fillStyle="#e6bd7a";ctx.fillRect(xx+5,1,5,7);}
        ctx.strokeStyle="#f0eee3";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-32,15);ctx.lineTo(34,15);ctx.stroke();
      }else if(type==="arena"||type==="rink"){
        ctx.fillStyle="#526d77";ctx.beginPath();ctx.roundRect(-33,-18,66,34,14);ctx.fill();
        ctx.fillStyle="#e5ece8";ctx.beginPath();ctx.ellipse(0,-17,34,12,0,Math.PI,Math.PI*2);ctx.fill();
        ctx.strokeStyle="#f0d9aa";ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,0,26,8,0,0,Math.PI*2);ctx.stroke();
        ctx.fillStyle="#b9d7d7";ctx.fillRect(-25,-3,50,15);
        ctx.fillStyle="#fff";ctx.font="bold 8px system-ui";ctx.textAlign="center";ctx.fillText(type==="arena"?"ARENA":"ICE",0,9);
      }else if(type==="dk"){
        ctx.fillStyle="#8a6d5d";ctx.fillRect(-25,-17,50,31);ctx.fillStyle="#e6e0d1";ctx.beginPath();ctx.moveTo(-31,-16);ctx.lineTo(0,-32);ctx.lineTo(31,-16);ctx.closePath();ctx.fill();
        ctx.fillStyle="#d9bd84";ctx.fillRect(-5,-11,10,25);ctx.fillRect(-18,-7,7,8);ctx.fillRect(11,-7,7,8);
      }else if(type==="lenin"){
        ctx.strokeStyle="#f5e7c7";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-35,8);ctx.lineTo(35,8);ctx.stroke();
        for(let n=0;n<5;n++){ctx.fillStyle=["#d9a96e","#c77e79","#e7e5d7"][n%3];ctx.beginPath();ctx.arc(-28+n*14,Math.sin(n)*6,3,0,Math.PI*2);ctx.fill();}
      }else if(type==="iris"||type==="studio"){
        ctx.fillStyle="#6e8585";ctx.fillRect(-22,-18,44,34);ctx.fillStyle="#e8d7b8";ctx.fillRect(-15,-12,30,22);
        ctx.strokeStyle="#d9bd84";ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,-1,9,0,Math.PI*2);ctx.stroke();
        ctx.fillStyle="#7e9ca0";ctx.beginPath();ctx.arc(0,-1,4,0,Math.PI*2);ctx.fill();
      }else if(type==="home"){
        ctx.fillStyle="#8c7568";ctx.fillRect(-25,-16,50,31);ctx.fillStyle="#e7e4d8";ctx.beginPath();ctx.moveTo(-30,-15);ctx.lineTo(0,-33);ctx.lineTo(30,-15);ctx.closePath();ctx.fill();
        ctx.fillStyle="#e6bd7a";ctx.fillRect(-15,-8,8,9);ctx.fillRect(7,-8,8,9);ctx.fillStyle="#60483c";ctx.fillRect(-4,0,9,15);
      }
      ctx.restore();
    }
    landmark(210,210,"japan");landmark(745,120,"village");landmark(710,390,"arena");
    landmark(825,190,"dk");landmark(490,440,"rink");landmark(390,160,"lenin");
    landmark(145,445,"iris");landmark(285,520,"studio");landmark(855,500,"home");
    // Hand-lettered neighborhood labels, tiny compass and decorative cartography.
    ctx.save();ctx.textAlign="left";ctx.fillStyle="#344f56";ctx.font="bold 11px Georgia";ctx.globalAlpha=.8;
    ctx.fillText("ТИХИЕ УЛОЧКИ",42,32);ctx.font="9px system-ui";ctx.fillStyle="#536b70";ctx.fillText("СНЕЖНЫЙ ГОРОД НАШИХ ВСТРЕЧ",42,46);
    ctx.textAlign="right";ctx.font="bold 10px Georgia";ctx.fillStyle="#47636a";ctx.fillText("СЕВЕР ↑",918,38);
    ctx.globalAlpha=.45;ctx.strokeStyle="#47636a";ctx.lineWidth=1;ctx.beginPath();ctx.arc(900,72,13,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(900,56);ctx.lineTo(900,88);ctx.moveTo(884,72);ctx.lineTo(916,72);ctx.stroke();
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
    ctx.fillStyle="#52696d";ctx.font="italic 15px Georgia";ctx.fillText("МОЯ ПРОГУЛКА · ОМСК",45,570);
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
    {title:"Он приехал без приглашения",caption:"Я сказала, что скучаю",text:"Я сказала ему, что скучаю. Он решил сделать мне сюрприз и приехал в посёлок Ключи без приглашения.",moment:"surprise"},
    {title:"Я всё-таки вышла",caption:"Сначала мне не хотелось выходить",text:"Сначала я не хотела выходить. Но потом всё-таки вышла, и мы смогли увидеться.",moment:"meeting"},
    {title:"Я показала ему посёлок",caption:"Мы гуляли и говорили обо всём и ни о чём",text:"Я показала ему Ключи. Мы гуляли и болтали обо всём и ни о чём — просто проводили время вместе.",moment:"village"},
    {title:"Разговор у рельсов",caption:"Вечер · экзамены · поддержка",text:"К вечеру стемнело, и мы пошли к железнодорожным рельсам. Я рассказывала, как переживала из-за экзаменов, а он поддержал меня.",moment:"rails"}
  ];
  const arenaMoments=[
    {title:"Два билета на «Щелкунчика»",caption:"Мои родители подарили мне два билета",text:"Мои родители подарили мне два билета на «Щелкунчика». Тогда мы только общались и виделись пару раз. Я решила пойти именно с ним. Позже он вспоминал, что ему было очень приятно.",moment:"arena-tickets"},
    {title:"Мы заговорились",caption:"Почти забыли о представлении",text:"Мы приехали, сели на свои места и так увлеклись разговором, что почти забыли о представлении. Мы просто разговаривали друг с другом.",moment:"arena-talk"},
    {title:"Он смотрел на меня",caption:"Я смотрела на лёд, а он — на меня",text:"Пока я смотрела на лёд, он смотрел только на меня. Это его взгляд и его воспоминание — я не буду придумывать, о чём он думал в тот момент.",moment:"arena-look"},
    {title:"Первый поцелуй в щёчку",caption:"Я впервые поцеловала его",text:"Именно там я впервые поцеловала его — в щёчку. Это был наш первый поцелуй, и он остался особенным воспоминанием.",moment:"arena-kiss"}
  ];
  const dkMoments=[
    {title:"Сюрприз и голубые розы",caption:"Я думала, что он не приедет",text:"Я думала, что его не будет на новогодней ёлке в ДК. Но он приехал сюрпризом и привёз букет голубых роз из атласной ленты.",moment:"dk-roses"},
    {title:"Самое главное объятие",caption:"Я прибежала к нему, едва он вошёл",text:"Он только вошёл в Дом культуры и ещё не успел переодеться, как я прибежала к нему и обняла. Для него этот момент — самый главный в наших отношениях.",moment:"dk-hug"},
    {title:"Танцы и праздник",caption:"Мы танцевали и немного выпивали",text:"После объятия мы танцевали, немного выпивали и проводили время вместе.",moment:"dk-dance"},
    {title:"Наш первый поцелуй в губы",caption:"Я поцеловала его во время танца",text:"Во время танца я поцеловала его в губы. Это был наш первый поцелуй именно в губы.",moment:"dk-first-kiss"}
  ];
  const rinkMoments=[
    {title:"Я очень хотела на каток",caption:"Мы приехали в Ледовый дворец",text:"Я очень просила его сводить меня на каток. Мы приехали в Ледовый дворец имени Ирины Родниной, купили билеты и пошли кататься.",moment:"rink-arrival"},
    {title:"Он не умел кататься",caption:"Я уверенно скользила по льду",text:"Он не умел кататься, а у меня получалось хорошо. Он не мог оторвать от меня глаз и из-за этого пару раз упал.",moment:"rink-skating"},
    {title:"Маленький подарок",caption:"Я приготовила ему самодельный подарок",text:"После катания я подарила ему маленький самодельный подарок в коробочке из-под «Скандика». Что было внутри, я оставлю за кадром: мы этого не показываем и не придумываем.",moment:"rink-gift"}
  ];
  const leninMoments=[
    {title:"Целое лето на Ленина",caption:"Наши частые летние прогулки",text:"Это был не один день, а целое лето. Мы очень часто гуляли вместе по улице Ленина.",moment:"lenin-summer"},
    {title:"Концерты и фестивали",caption:"Мы ходили туда вместе",text:"Мы ходили на концерты, фестивали и другие события. Так складывалось наше лето.",moment:"lenin-festivals"},
    {title:"Ни одного зеркала",caption:"Я обожаю фотографии у зеркал",text:"Я очень люблю фотографироваться напротив зеркал, и мы не пропускали ни одного во время прогулок.",moment:"lenin-mirrors"},
    {title:"Танцы, песни и смех",caption:"Наши общие летние моменты",text:"Мы танцевали, смеялись, шутили, пели и просто хорошо проводили время вместе.",moment:"lenin-joy"}
  ];
  const irisMoments=[
    {title:"Сюрприз в Youreyes",caption:"Я очень хотела фотографии радужек",text:"Я очень хотела фотографии своих радужек. Он устроил мне сюрприз и привёл меня в Youreyes, хотя я не люблю сюрпризы.",moment:"iris-surprise"},
    {title:"Две фотографии и два кулона",caption:"Мы сфотографировали наши радужки",text:"Мы сфотографировали глаза. Для нас сделали два кулона и дали две фотографии.",moment:"iris-session"},
    {title:"Я была очень рада",caption:"Два кулона и две фотографии на память",text:"Я была очень рада этому сюрпризу. У нас остались два кулона и две фотографии.",moment:"iris-gift"}
  ];
  const studioMoments=[
    {title:"Кольцо, которого я ждала",caption:"Подарок до начала съёмки",text:"В этот день, ещё до фотосъёмки, он подарил мне кольцо, которое я очень хотела получить именно от него.",moment:"studio-ring"},
    {title:"Сами себе фотографы",caption:"Свет, камера и поиск ракурса",text:"Мы пришли в фотостудию, потому что у нас было мало совместных фотографий. Сами выставляли свет, настраивали камеру и подбирали ракурсы.",moment:"studio-setup"},
    {title:"Смех между кадрами",caption:"Шутки, TikTok и весёлый день",text:"Мы шутили, смеялись, снимали TikTok и хорошо проводили время вместе.",moment:"studio-fun"}
  ];
  const homeMoments=[
    {title:"Наше уютное гнёздышко",caption:"Одна комната — целый общий мир",text:"У нас была однокомнатная квартира. Ремонт был неидеальным, но квартира была хорошей для нас. Это было наше место.",moment:"home-nest"},
    {title:"Акварельные шалости",caption:"Мы красили друг друга и дурачились",text:"Мы красили друг друга акварелью, дурачились, смеялись и радовались.",moment:"home-watercolor"},
    {title:"Обычная жизнь вдвоём",caption:"Готовка, уборка, ссоры и примирения",text:"Мы готовили, убирались, иногда ругались, потом мирились, смеялись и поддерживали друг друга. В нашей жизни было всякое.",moment:"home-everyday"},
    {title:"Праздники и тихое счастье",caption:"Мне было хорошо в нашем доме",text:"Мы отмечали праздники, радовались, иногда грустили и просто были рядом. Квартира стала нашим уютным гнёздышком не из-за ремонта, а потому что мы были там вместе.",moment:"home-holidays"}
  ];
  const storyCollections={klyuchi:klyuchiMoments,arena:arenaMoments,dk:dkMoments,rink:rinkMoments,lenin:leninMoments,iris:irisMoments,studio:studioMoments,home:homeMoments};
  const storyIndices={klyuchi:0,arena:0,dk:0,rink:0,lenin:0,iris:0,studio:0,home:0};
  Object.keys(storyIndices).forEach(id=>{storyIndices[id]=Math.min(savedStoryProgress[id]??0,storyCollections[id].length-1);});
  let activeStoryId=null;
  const sceneInteractions={
    klyuchi:[
      {label:"Вспомнить сюрприз",moment:"surprise",caption:"Я сказала ему, что скучаю",text:"Я сказала ему, что скучаю. Он приехал без приглашения, чтобы сделать мне сюрприз."},
      {label:"Пройтись по посёлку",moment:"village",caption:"Я показала ему Ключи",text:"Сначала я не хотела выходить, но потом вышла и показала ему посёлок. Мы гуляли и болтали обо всём и ни о чём."},
      {label:"Выйти к рельсам",moment:"rails",caption:"Вечерняя прогулка и важный разговор",text:"К вечеру стемнело, и мы пошли к рельсам. Я рассказывала, как переживала из-за экзаменов, а он поддержал меня."}
    ],
    arena:[
      {label:"Вспомнить билеты",moment:"arena-tickets",caption:"Мои родители подарили мне два билета",text:"Мои родители подарили мне два билета на «Щелкунчика», и я решила пойти именно с ним. Позже он вспоминал, что ему было очень приятно."},
      {label:"Заговориться перед льдом",moment:"arena-talk",caption:"Мы так увлеклись разговором",text:"Мы приехали, сели и начали болтать. Так увлеклись разговором, что почти забыли о представлении."},
      {label:"Посмотреть на него",moment:"arena-look",caption:"Я смотрела на лёд, а он — на меня",text:"Когда я смотрела на лёд, он смотрел на меня. Я не стану додумывать, что именно он думал."},
      {label:"Вспомнить поцелуй в щёчку",moment:"arena-kiss",caption:"Я впервые поцеловала его",text:"Я впервые поцеловала его — в щёчку. Это был наш первый такой поцелуй."}
    ],
    dk:[
      {label:"Посмотреть на голубые розы",moment:"dk-roses",caption:"Он приехал с сюрпризом",text:"Я думала, что он не приедет, но он появился на ёлке в ДК с букетом голубых роз из атласной ленты."},
      {label:"Вспомнить объятие",moment:"dk-hug",caption:"Я прибежала и обняла его",text:"Он только вошёл в Дом культуры и не успел переодеться, как я прибежала и обняла его. Для него это самый главный момент в наших отношениях."},
      {label:"Вернуться к танцу",moment:"dk-dance",caption:"Мы танцевали и радовались вечеру",text:"После объятия мы танцевали и немного выпивали, проводя время вместе."},
      {label:"Вспомнить первый поцелуй в губы",moment:"dk-first-kiss",caption:"Я поцеловала его во время танца",text:"Во время танца я поцеловала его в губы. Это был наш первый поцелуй именно в губы."}
    ],
    rink:[
      {label:"Приехать на каток",moment:"rink-arrival",caption:"Моя давняя просьба сбылась",text:"Я очень просила его сводить меня на каток. Мы приехали в Ледовый дворец имени Ирины Родниной, купили билеты и пошли кататься."},
      {label:"Выйти на лёд",moment:"rink-skating",caption:"Я уверенно каталась, а он смотрел на меня",text:"Он не умел кататься, а я каталась хорошо. Он не мог оторвать от меня глаз и из-за этого пару раз упал."},
      {label:"Вспомнить коробочку",moment:"rink-gift",caption:"Я подарила ему самодельный подарок",text:"После катания я подарила ему маленький самодельный подарок в коробочке из-под «Скандика». Что было внутри, я не раскрываю."}
    ],
    lenin:[
      {label:"Вернуться в то лето",moment:"lenin-summer",caption:"Наши частые прогулки по Ленина",text:"Это было целое лето, а не один день. Мы часто гуляли вместе по улице Ленина."},
      {label:"Вспомнить концерты",moment:"lenin-festivals",caption:"Концерты, фестивали и события",text:"Мы ходили на концерты, фестивали и другие события, собирая общие летние впечатления."},
      {label:"Найти очередное зеркало",moment:"lenin-mirrors",caption:"Я не пропускала зеркала",text:"Я очень люблю фотографироваться напротив зеркал, и мы не пропускали ни одного во время прогулок."},
      {label:"Танцевать и петь",moment:"lenin-joy",caption:"Смех, песни и наши шутки",text:"Мы танцевали, смеялись, шутили, пели и просто проводили время."}
    ],
    iris:[
      {label:"Рассмотреть фотографии",moment:"iris-session",caption:"Две фотографии наших радужек",text:"Мы сфотографировали глаза и получили две фотографии. Этот сюрприз меня очень порадовал."},
      {label:"Посмотреть на кулоны",moment:"iris-gift",caption:"Два кулона для нас двоих",text:"Для нас изготовили два кулона. Их внешний вид я не придумываю — важен сам памятный подарок."}
    ],
    studio:[
      {id:"ring",label:"Вспомнить кольцо",moment:"studio-ring",caption:"Он подарил мне кольцо до съёмки",text:"В этот день он подарил мне кольцо, которое я хотела получить именно от него. Подарок был до фотосъёмки."},
      {id:"light",label:"Выставить свет",moment:"studio-setup",caption:"Мы сами настраивали свет",text:"Мы вместе выставляли свет, чтобы подготовить фотостудию к съёмке."},
      {id:"camera",label:"Настроить камеру",moment:"studio-setup",caption:"Мы искали подходящий ракурс",text:"Мы сами ставили камеру и подбирали ракурс — всё делали вместе."},
      {id:"video",label:"Снять TikTok",moment:"studio-fun",caption:"Съёмка превращается в веселье",text:"Между фотографиями мы снимали TikTok, шутили и смеялись."}
    ],
    home:[
      {label:"Акварельные шалости",moment:"home-watercolor",caption:"Цветные следы наших проделок",text:"Мы красили друг друга акварелью и вместе дурачились."},
      {label:"Приготовить что-нибудь",moment:"home-cooking",caption:"Готовим вместе",text:"Мы вместе готовили. Я не называю конкретные блюда — важно, что даже обычные дела становились нашим общим временем."},
      {label:"Навести порядок",moment:"home-cleaning",caption:"Убираемся вдвоём",text:"Мы вместе убирались — ещё одна часть нашей повседневной жизни в однокомнатной квартире."},
      {label:"Вспомнить праздники",moment:"home-holidays",caption:"Праздники в нашем гнёздышке",text:"Мы отмечали праздники дома. Квартира была нашим уютным местом, потому что мы были там вместе."}
    ]
  };
  function recordDiscovery(id,key,button){
    if(!savedDiscoveries[id])savedDiscoveries[id]=new Set();
    const isNew=!savedDiscoveries[id].has(key);
    savedDiscoveries[id].add(key);
    if(isNew){persistDiscoveries();renderAlbum();}
    if(button){button.classList.add("discovered");button.setAttribute("aria-pressed","true");}
  }
  function renderSceneInteractions(id){
    const root=document.getElementById("scene-interactions");
    root.replaceChildren();
    const actions=sceneInteractions[id]||[];
    root.hidden=actions.length===0;
    actions.forEach((action,index)=>{
      const discoveryKey=id+":"+(action.id||index);
      const button=document.createElement("button");
      button.type="button";button.className="scene-interaction";if(action.id)button.dataset.action=action.id;button.dataset.discoveryKey=discoveryKey;button.textContent=action.label;
      const discovered=Boolean(savedDiscoveries[id]?.has(discoveryKey));button.classList.toggle("discovered",discovered);button.setAttribute("aria-pressed",String(discovered));
      button.addEventListener("click",()=>{
        const art=document.getElementById("dialog-art");
        art.dataset.moment=action.moment;
        document.getElementById("dialog-art-caption").textContent=action.caption;
        document.getElementById("dialog-text").textContent=action.text;
        root.querySelectorAll("button").forEach(item=>item.classList.toggle("selected",item===button));
        recordDiscovery(id,discoveryKey,button);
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
  let sceneAnimationFrame=null,sceneAnimationLast=0;
  function stopSceneAnimation(){if(sceneAnimationFrame!==null)cancelAnimationFrame(sceneAnimationFrame);sceneAnimationFrame=null;sceneAnimationLast=0;}
  function scheduleSceneAnimation(){
    if(sceneAnimationFrame!==null||reduceMotion)return;
    sceneAnimationFrame=requestAnimationFrame(now=>{
      sceneAnimationFrame=null;
      const dialog=document.getElementById("dialog");
      if(!dialog?.classList.contains("open"))return;
      if(now-sceneAnimationLast<40){scheduleSceneAnimation();return;}
      sceneAnimationLast=now;
      renderSceneArtwork();
    });
  }
  // Bespoke painterly scene renderer. Each memory is a complete space, not a gradient slideshow.
  function renderSceneArtwork(){
    const host=document.getElementById("dialog-art");
    if(!host)return;
    let canvas=host.querySelector(".scene-renderer");
    if(!canvas){canvas=document.createElement("canvas");canvas.className="scene-renderer";canvas.width=1200;canvas.height=600;canvas.setAttribute("aria-hidden","true");host.insertBefore(canvas,host.firstChild);}
    const g=canvas.getContext("2d"),w=canvas.width,h=canvas.height,id=host.dataset.scene||"klyuchi",moment=host.dataset.moment||"";
    const grad=(x,y,x2,y2,stops)=>{const z=g.createLinearGradient(x,y,x2,y2);stops.forEach(([p,c])=>z.addColorStop(p,c));return z};
    const radial=(x,y,r,c)=>{const z=g.createRadialGradient(x,y,0,x,y,r);z.addColorStop(0,c);z.addColorStop(1,"transparent");return z};
    const poly=(pts,fill,stroke)=>{g.beginPath();g.moveTo(...pts[0]);pts.slice(1).forEach(p=>g.lineTo(...p));g.closePath();g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=3;g.stroke()}};
    const rr=(x,y,ww,hh,r,fill,stroke)=>{g.beginPath();g.roundRect(x,y,ww,hh,r);g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=3;g.stroke()}};
    const ellipse=(x,y,rx,ry,fill,stroke)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=3;g.stroke()}};
    const line=(pts,color,width=4)=>{g.beginPath();g.moveTo(...pts[0]);pts.slice(1).forEach(p=>g.lineTo(...p));g.strokeStyle=color;g.lineWidth=width;g.lineCap="round";g.lineJoin="round";g.stroke()};
    const glow=(x,y,r,color)=>{g.save();g.fillStyle=radial(x,y,r,color);g.fillRect(x-r,y-r,r*2,r*2);g.restore()};
    const grain=()=>{g.save();g.globalAlpha=.09;for(let i=0;i<900;i++){const x=(i*193)%w,y=(i*317)%h;g.fillStyle=i%2?"#fff":"#17232a";g.fillRect(x,y,1+(i%3),1+(i%2))}g.restore()};
    const backdrop=(top,mid,ground)=>{g.fillStyle=grad(0,0,0,h,[[0,top],[.56,mid],[.57,ground],[1,ground]]);g.fillRect(0,0,w,h);g.fillStyle=radial(610,100,520,"#fff2d533");g.fillRect(0,0,w,h);};
    const floor=(color="#54463e")=>{poly([[0,360],[1200,360],[1200,600],[0,600]],grad(0,360,0,600,[[0,color],[1,"#151b20"]]));for(let i=0;i<9;i++){const y=385+i*27;line([[0,y],[1200,y]],"#ffffff12",2)}for(let i=0;i<11;i++){const x=i*120;line([[600,360],[x,600]],"#ffffff0d",2)}};
    const window=(x,y,ww,hh,night=false)=>{g.save();g.shadowColor="#0009";g.shadowBlur=24;rr(x-13,y-13,ww+26,hh+26,8,"#4a352b");g.restore();rr(x,y,ww,hh,2,night?grad(x,y,x,y+hh,[[0,"#172c45"],[1,"#9a9f9b"]]):grad(x,y,x,y+hh,[[0,"#8ba9b6"],[1,"#e4e2cf"]]));line([[x+ww/2,y],[x+ww/2,y+hh]],"#624b3b",9);line([[x,y+hh*.55],[x+ww,y+hh*.55]],"#624b3b",8);if(night){glow(x+ww*.7,y+hh*.75,100,"#f5d08b55");ellipse(x+ww*.72,y+hh*.77,8,8,"#f6d9a0")}};
    const lamp=(x,y)=>{line([[x,y],[x,y+80]],"#26343a",8);ellipse(x,y,17,10,"#493c32");glow(x,y+12,125,"#f5ca7a66");ellipse(x,y+10,12,18,"#ffe2a3")};
    const person=(x,y,scale,kind,pose="stand")=>{
      g.save();g.translate(x,y);g.scale(scale,scale);
      const her=kind==="her";
      // Ground contact and soft cast shadow.
      g.save();g.filter="blur(9px)";ellipse(0,4,68,17,"#07111688");g.restore();
      const moving=["walk","skate","dance"].includes(pose),phase=elapsed*4.2+(her?0:Math.PI),sway=moving?Math.sin(phase)*7:0,breath=Math.sin(elapsed*1.8+(her?0:.8))*2.2,lean=pose==="kiss"?(her?7:-7):0;
      // Legs, trousers and shoes.
      line([[-19,-105],[-25+sway,-28],[-34+sway,-5]],her?"#171a20":"#11171b",25);
      line([[19,-105],[25-sway,-28],[34-sway,-5]],her?"#24252b":"#202328",25);
      ellipse(-36+sway,-5,20,8,"#171b20");ellipse(36-sway,-5,20,8,"#171b20");
      // Torso with shaded side planes and seams.
      const coat=her?"#e8e6dc":"#171d22",side=her?"#aaa9a3":"#090e12",light=her?"#fffdf4":"#41474a";
      poly([[-43,-255],[38,-255],[52,-120],[30,-100],[-34,-100],[-53,-124]],grad(-55,-240,55,-120,[[0,side],[.46,light],[1,coat]]));
      poly([[-43,-255],[-20,-246],[-18,-112],[-36,-108],[-53,-124]],side);
      line([[-3,-246],[-3,-112]],her?"#c7c4bb":"#3b4144",3);
      // Neck and head.
      rr(-13+lean,-278+breath,27,31,8,"#b98568");
      ellipse(lean,-302+breath,36,43,grad(-35,-330,36,-275,[[0,"#875c4b"],[.45,"#d7aa89"],[1,"#9c6c56"]]));
      // Hair silhouette, kept illustrative rather than claiming a precise likeness.
      if(her){g.fillStyle="#392d2d";g.beginPath();g.moveTo(-37,-311);g.quadraticCurveTo(-43,-354,0,-356);g.quadraticCurveTo(43,-354,38,-307);g.lineTo(30,-272);g.quadraticCurveTo(15,-289,9,-310);g.quadraticCurveTo(-7,-290,-29,-281);g.closePath();g.fill();line([[-30,-305],[-34,-272]],"#614443",5);line([[28,-306],[33,-274]],"#614443",5);}
      else{g.fillStyle="#292725";g.beginPath();g.arc(0,-317,37,Math.PI,Math.PI*2);g.lineTo(37,-294);g.quadraticCurveTo(18,-286,0,-298);g.quadraticCurveTo(-20,-284,-37,-298);g.closePath();g.fill();rr(-43,-329,86,17,7,"#252a2d");rr(-35,-316,70,15,5,"#33393b");}
      // Face planes, eyes and restrained expression.
      ellipse(-12,-303,3,4,"#342a28");ellipse(12,-303,3,4,"#342a28");line([[-7,-284],[0,-281],[7,-284]],"#865a4c",2);
      // Story-specific silhouettes: embrace, first kiss, dancing and skating.
      if(pose==="hug"||pose==="kiss"){
        const reach=pose==="hug"?94:83,inward=her?1:-1;
        line([[-39,-236],[-57,-177],[-46,-143]],coat,19);
        line([[39,-236],[inward*reach*.78,-205],[inward*reach,-164]],coat,19);
        ellipse(-46,-141,10,12,"#c99675");ellipse(inward*reach,-162,10,12,"#c99675");
      }else if(pose==="dance"){
        line([[-39,-236],[-66,-198+Math.sin(phase)*12],[-78,-156]],coat,19);
        line([[39,-236],[58,-190-Math.sin(phase)*10],[76,-171]],coat,19);
        ellipse(-78,-154,10,12,"#c99675");ellipse(76,-169,10,12,"#c99675");
      }else if(pose==="skate"){
        line([[-39,-236],[-82,-195],[-100,-181]],coat,19);line([[39,-236],[82,-195],[100,-181]],coat,19);
        ellipse(-100,-181,10,12,"#c99675");ellipse(100,-181,10,12,"#c99675");
      }else if(pose==="paint"){
        const lift=Math.sin(elapsed*2.1+(her?0:1.1))*5;
        line([[-39,-236],[-64,-190-lift],[-78,-155-lift]],coat,19);
        line([[39,-236],[65,-190+lift],[78,-155+lift]],coat,19);
        ellipse(-78,-153-lift,10,12,"#c99675");ellipse(78,-153+lift,10,12,"#c99675");
      }else if(pose==="ring"){
        line([[-39,-236],[-57,-177],[-46,-143]],coat,19);
        line([[39,-236],[55,-196],[26,-180]],coat,19);
        ellipse(-46,-141,10,12,"#c99675");ellipse(26,-180,10,12,"#c99675");
      }else{
        line([[-39,-236],[-57+sway,-177],[-46+sway,-143]],coat,19);line([[39,-236],[57-sway,-177],[46-sway,-143]],coat,19);
        ellipse(-46+sway,-141,10,12,"#c99675");ellipse(46-sway,-141,10,12,"#c99675");
      }
      if(her){rr(-42,-251,84,15,7,"#f4f1e7");}
      else{rr(-39,-252,78,12,5,"#242a2e");}
      // Fine garment construction.
      line([[-31,-215],[-19,-211]],her?"#c3c0b7":"#4c5153",2);line([[18,-215],[31,-211]],her?"#c3c0b7":"#4c5153",2);
      for(let i=0;i<3;i++)ellipse(0,-222+i*27,2.2,2.2,her?"#aaa69c":"#727678");
      g.restore();
    };
    const snow=(amount=80)=>{g.save();for(let i=0;i<amount;i++){const x=(i*157+Math.sin(elapsed*.7+i)*5)%w,y=((i*83+elapsed*(10+i%5)*.55)%h);g.globalAlpha=.15+(i%5)*.06;ellipse(x,y,1+(i%3),1+(i%3),"#fff")}g.restore()};
    const building=(x,y,ww,hh,wall,roof)=>{g.save();g.shadowColor="#0008";g.shadowBlur=25;rr(x,y,ww,hh,5,wall);g.restore();poly([[x-18,y+12],[x+ww*.48,y-55],[x+ww+18,y+12]],roof);line([[x-8,y+15],[x+ww*.48,y-48],[x+ww+8,y+15]],"#fff9e8",8);for(let j=0;j<Math.floor(ww/55);j++){rr(x+18+j*55,y+40,25,34,3,"#f5d69b");line([[x+30+j*55,y+42],[x+30+j*55,y+72]],"#604b3d",3)}};
    g.clearRect(0,0,w,h);
    // Scene-specific architecture and light.
    if(id==="klyuchi"){
      backdrop("#526b7b","#b9c8c5","#aab8ad");snow(65);
      for(let i=0;i<6;i++)building(i*230-35,190+(i%2)*20,190,190,["#a99f8d","#7e9290","#b6b2a2"][i%3],["#56666b","#65777a","#485c65"][i%3]);
      floor("#aab8ad");
      // Evening railway tracks and converging sleepers.
      if(moment==="rails"){g.fillStyle=grad(0,300,0,600,[[0,"#283744"],[1,"#111c24"]]);g.fillRect(0,270,w,330);line([[170,310],[430,600]],"#aab0a8",12);line([[1030,310],[770,600]],"#aab0a8",12);for(let i=0;i<14;i++){const t=i/14,x=600+(t-.5)*420,y=320+t*270;line([[x-38+t*12,y],[x+38-t*12,y]],"#665b4e",7)}}
      else{for(let i=0;i<8;i++){const x=80+i*150;ellipse(x,500,60,10,"#fff8",null)}}
      person(500,565,.66,"her","walk");person(660,565,.66,"him","walk");
    }else if(id==="arena"){
      backdrop("#10253b","#54758a","#dce9e7");floor("#b9d2d2");
      // Arena seating, roof trusses and bright ice rink.
      poly([[0,0],[1200,0],[1080,205],[120,205]],"#142a3c");for(let i=0;i<9;i++){line([[i*150,0],[600,190]],"#78909a55",7)}
      for(let row=0;row<5;row++){const yy=150+row*30;line([[30,yy],[1170,yy]],row%2?"#bb7e64":"#647f91",14)}
      rr(100,300,1000,240,75,grad(0,300,0,540,[[0,"#f8ffff"],[.55,"#d9eeee"],[1,"#a8c9d0"]]),"#e8f4ed");for(let i=0;i<12;i++)line([[150+i*80,330],[110+i*85,520]],"#ffffff66",2);
      glow(600,250,400,"#fff9e6aa");
      person(moment==="arena-kiss"?520:470,545,.62,"her",moment==="arena-kiss"?"kiss":"stand");person(moment==="arena-kiss"?590:650,545,.62,"him",moment==="arena-kiss"?"kiss":"stand");
      if(moment==="arena-kiss"){glow(555,365,110,"#f7d5ad66")}
    }else if(id==="dk"){
      backdrop("#101c31","#344b5a","#544b43");floor("#493b35");
      // Community hall stage, timber beams and festive lights.
      poly([[0,0],[1200,0],[1100,130],[100,130]],"#111e2a");for(let i=0;i<8;i++){line([[i*170,0],[i*170+60,180]],"#8b755c",12)}
      rr(110,90,980,300,8,"#4b5350");rr(150,125,900,225,4,grad(0,125,0,350,[[0,"#233b4a"],[1,"#162b35"]]));
      for(let i=0;i<13;i++){const x=150+i*75;glow(x,130,42,"#f6d08b55");ellipse(x,130,6,7,"#ffe1a0")}
      // Tree with layered branches and ornaments.
      poly([[840,320],[950,320],[895,105]],"#24483e");poly([[850,250],[940,250],[895,65]],"#2b5948");line([[895,105],[895,340]],"#72533a",10);
      for(let i=0;i<16;i++){const x=855+(i*37)%80,y=140+(i*47)%180;ellipse(x,y,5,5,i%2?"#d9a7a0":"#e8c98a")}
      const closePose=moment==="dk-hug"||moment==="dk-first-kiss",herPose=moment==="dk-hug"?"hug":moment==="dk-first-kiss"?"kiss":moment==="dk-dance"?"dance":"stand",himPose=herPose;
      person(closePose?535:510,560,.68,"her",herPose);person(closePose?650:675,560,.68,"him",himPose);
      if(moment==="dk-roses"||moment===""){g.save();g.translate(610,430);for(let i=0;i<7;i++){const a=i*Math.PI*2/7;line([[0,0],[Math.cos(a)*36,Math.sin(a)*-42-45]],"#66876b",5);ellipse(Math.cos(a)*36,Math.sin(a)*-42-45,12,16,"#7ea8c8")}g.restore()}
      if(moment==="dk-first-kiss"||moment==="dk-hug")glow(585,335,110,"#f4c5a866");
    }else if(id==="rink"){
      backdrop("#63869b","#d2e5e6","#d9eeee");floor("#c4dfe0");
      // Rink boards, glass and distant seats.
      poly([[0,0],[1200,0],[1200,250],[0,250]],"#6d8b9a");for(let i=0;i<8;i++){rr(i*160+20,80,135,115,3,i%2?"#a9b9b8":"#778e9a")}
      rr(30,280,1140,260,55,"#eef9f5","#ffffff");line([[35,450],[1165,450]],"#d56e70",8);line([[35,470],[1165,470]],"#527e9a",4);
      for(let i=0;i<30;i++){const x=(i*197)%w,y=300+(i*71)%220;line([[x,y],[x+24,y-10]],"#ffffff88",3)}
      person(450,545,.64,"her",moment==="rink-skating"?"skate":"walk");person(moment==="rink-skating"?700:650,550,.64,"him",moment==="rink-skating"?"skate":"stand");
      if(moment==="rink-gift"){rr(555,390,92,65,7,"#b58a69","#e8d6bd");line([[555,410],[647,410]],"#e7d3b7",4)}
    }else if(id==="lenin"){
      backdrop("#75a4b2","#d8d1b4","#a9b99f");floor("#887d68");
      // Summer avenue, facades, storefronts and mirror glass.
      for(let i=0;i<6;i++){building(i*210-30,95,175,300,["#c8b99d","#b8c4b7","#d6c7aa"][i%3],"#887e70");}
      for(let i=0;i<8;i++){const x=80+i*150;line([[x,0],[x+20,220]],"#52684f",8);ellipse(x,90,55,42,"#557b5b");ellipse(x+30,125,48,35,"#668a61")}
      // Mirror installation and festival light strings.
      if(moment==="lenin-mirrors"){rr(470,155,185,280,7,"#8ba4a5","#e8e4d5");rr(485,170,155,250,3,grad(485,170,640,420,[[0,"#e6e4d4"],[.5,"#9bb7b5"],[1,"#e0d5bd"]]));line([[550,170],[550,420]],"#fff9e9aa",5)}
      for(let i=0;i<9;i++){const x=60+i*140;line([[x,0],[x+70,65]],"#3e4c42",2);glow(x+70,65,45,"#ffdf8a55");ellipse(x+70,65,5,5,"#ffe3a0")}
      person(470,565,.65,"her","walk");person(665,565,.65,"him","walk");
    }else if(id==="iris"){
      backdrop("#0b1722","#1d3542","#101c26");floor("#182832");
      // Optical studio: dark walls, softboxes, iris projection rings.
      for(let i=0;i<5;i++){rr(70+i*230,85,175,280,12,"#263c49","#506a72");rr(85+i*230,100,145,250,5,"#0e1d29")}
      glow(600,275,350,"#80a9b355");
      for(let k=0;k<2;k++){const x=470+k*260;ellipse(x,270,105,75,k?"#a7b08a":"#789f9b","#d8c7a8");ellipse(x,270,55,55,k?"#475b55":"#304e5a","#d9c49a");ellipse(x,270,23,23,"#101a24");glow(x-18,250,22,"#ffffffaa")}
      if(moment==="iris-gift"){for(let i=0;i<2;i++){const x=540+i*110;ellipse(x,450,28,28,"#c9a875");ellipse(x,450,20,20,"#213b49");}}
      person(390,565,.58,"her");person(800,565,.58,"him");
    }else if(id==="studio"){
      backdrop("#253c4b","#8da2a2","#b9bdb2");floor("#62574d");
      // Cyclorama, wooden floor, stands, softboxes and camera rig.
      poly([[0,0],[1200,0],[1080,380],[120,380]],"#344b59");
      for(let i=0;i<6;i++)line([[i*240,0],[600,380]],"#ffffff12",3);
      for(const x of [210,990]){line([[x,180],[x,490]],"#303b40",9);line([[x-42,180],[x+42,180]],"#303b40",9);rr(x-48,95,96,85,8,"#f1ead9","#a6a69a");glow(x,140,180,"#fff0c588")}
      line([[600,210],[600,490]],"#1c262b",13);rr(565,185,70,55,8,"#202c33","#65727a");ellipse(600,212,17,17,"#111b23","#a8b2ae");
      if(moment==="studio-ring"){glow(475,380,55,"#f5d9a0aa");ellipse(475,380,12,12,"#d7bd83")}
      person(460,565,.65,"her",moment==="studio-ring"?"ring":"stand");person(720,565,.65,"him","stand");
    }else{
      backdrop("#6f786f","#b5a48d","#8c7864");floor("#665448");
      // Modest one-room home, lived-in rather than luxurious.
      rr(50,60,1100,330,8,"#b9a88e");line([[50,390],[1150,390]],"#725c4a",10);
      window(110,105,250,205,false);rr(780,100,250,145,4,"#6b5140");rr(800,120,210,105,2,"#d0b98e");
      // Sofa, low table, kitchen counter and shelves.
      rr(150,350,360,125,22,"#7b6556");rr(170,330,320,70,16,"#a28a72");rr(555,390,230,45,9,"#806447");line([[585,435],[585,540]],"#40342b",12);line([[755,435],[755,540]],"#40342b",12);
      rr(830,280,250,75,5,"#8a765f");for(let i=0;i<4;i++)rr(850+i*55,220,38,55,3,"#665443");
      if(moment==="home-watercolor"){ellipse(570,385,10,7,"#b77f8c");ellipse(610,378,8,6,"#7e9eae");ellipse(640,390,9,6,"#c8a66c")}
      if(moment==="home-everyday"){rr(855,320,110,24,5,"#c1b4a0");ellipse(910,312,24,7,"#ded4c0")}
      const homePose=moment==="home-watercolor"?"paint":"stand";
      person(485,560,.62,"her",homePose);person(700,560,.62,"him",homePose);
    }
    // Shared 2.5D finishing pass: atmospheric perspective, reflected light and foreground depth.
    // These layers are deliberately procedural and do not invent story props or photo details.
    g.save();
    // Distance haze separates architecture from the playable foreground.
    g.fillStyle=grad(0,150,0,430,[[0,"#dce8e51c"],[.58,"#dce8e508"],[1,"#101b241c"]]);
    g.fillRect(0,110,w,360);
    // Broad, soft environmental light with a restrained directionality.
    const ambient=g.createLinearGradient(120,70,920,560);
    ambient.addColorStop(0,"#fff0d00b");ambient.addColorStop(.48,"#fff8e508");ambient.addColorStop(1,"#0b18240b");
    g.fillStyle=ambient;g.fillRect(0,0,w,h);
    // Ground contact pools and long soft reflections anchor the figures to each location.
    g.globalCompositeOperation="screen";
    for(const [x,y,rx,ry,c] of [[500,558,145,24,"#f4dfc52a"],[690,558,145,24,"#d7e8e51d"],[600,520,330,42,"#d8e7e50b"]]){
      g.fillStyle=radial(x,y,Math.max(rx,ry)*1.8,c);g.fillRect(x-rx*2,y-ry*3,rx*4,ry*6);
    }
    g.globalCompositeOperation="source-over";
    // Subtle foreground framing creates a near/mid/far separation without hiding interaction art.
    const edgeShade=g.createLinearGradient(0,0,0,h);
    edgeShade.addColorStop(0,"#07131b00");edgeShade.addColorStop(.72,"#07131b00");edgeShade.addColorStop(1,"#07131b20");
    g.fillStyle=edgeShade;g.fillRect(0,0,w,h);
    // Fine atmospheric motes; fixed positions keep screenshots and reduced-motion mode deterministic.
    g.globalAlpha=.16;
    for(let i=0;i<34;i++){
      const x=(i*283+47)%w,y=115+(i*167)%420,r=.7+(i%3)*.45;
      g.fillStyle=i%3===0?"#fff0cf":"#d9e8e8";g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    }
    g.restore();
    // Cinematic depth: foreground blur silhouettes, soft vignette and fine film grain.
    g.save();g.fillStyle=radial(600,270,650,"#ffffff18");g.fillRect(0,0,w,h);const v=g.createRadialGradient(600,300,180,600,300,760);v.addColorStop(0,"#00000000");v.addColorStop(1,"#08131b99");g.fillStyle=v;g.fillRect(0,0,w,h);g.restore();
    grain();
    scheduleSceneAnimation();
  }
  function renderStoryMoment(){
    const moments=storyCollections[activeStoryId];
    const index=storyIndices[activeStoryId];
    const moment=moments[index];
    document.getElementById("dialog-title").textContent=moment.title;
    document.getElementById("dialog-text").textContent=moment.text;
    document.getElementById("dialog-art-caption").textContent=moment.caption;
    document.getElementById("dialog-art").dataset.moment=moment.moment;
    renderSceneArtwork();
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
    if(moments&&storyIndices[activeStoryId]<moments.length-1){storyIndices[activeStoryId]++;savedStoryProgress[activeStoryId]=storyIndices[activeStoryId];persistStoryProgress();renderStoryMoment();renderProgress();}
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
    renderSceneArtwork();
    document.getElementById("dialog-art-caption").textContent=sceneCaptions[p.id]||"Фрагмент вашей истории";
    const step=document.getElementById("dialog-step"),next=document.getElementById("dialog-next");
    renderSceneInteractions(p.id);
    renderSceneHotspots(p.id);
    if(storyCollections[p.id]){activeStoryId=p.id;storyIndices[p.id]=Math.min(savedStoryProgress[p.id]??0,storyCollections[p.id].length-1);renderStoryMoment();step.hidden=false;next.hidden=false;}
    else{activeStoryId=null;document.getElementById("dialog-title").textContent=p.name;document.getElementById("dialog-text").textContent=p.detail;step.hidden=true;next.hidden=true;document.getElementById("dialog-next-chapter").hidden=true;}
    document.getElementById("dialog-kicker").textContent=saved.has(p.id)?"ВОСПОМИНАНИЕ В АЛЬБОМЕ":"НОВАЯ ГЛАВА";
    document.getElementById("dialog-done").onclick=null;
    dialogReturnFocus=document.activeElement;const dialog=document.getElementById("dialog");const focusClose=()=>{if(dialog.classList.contains("open")&&getComputedStyle(dialog).visibility==="visible")document.getElementById("dialog-close").focus({preventScroll:true})};dialog.addEventListener("transitionend",focusClose,{once:true});dialog.classList.add("open");dialog.setAttribute("aria-hidden","false");requestAnimationFrame(focusClose);setTimeout(focusClose,0);
    const storyMoments=storyCollections[p.id]||null;
    const storyIndex=storyMoments?storyIndices[p.id]:0;
    document.getElementById("dialog-done").textContent=storyMoments&&storyIndex<storyMoments.length-1?"Закрыть главу":(saved.has(p.id)?"Закрыть":"Сохранить в альбом");
    document.getElementById("dialog-done").onclick=()=>{const currentIndex=storyMoments?storyIndices[p.id]:0;if(storyMoments&&currentIndex<storyMoments.length-1){closeDialog();return;}if(!saved.has(p.id)){saved.add(p.id);persistSaved();renderPlaces();renderProgress();renderAlbum();}closeDialog()};
  }
  document.addEventListener("goat:save-memory",()=>{saved.add("japan");persistSaved();renderPlaces();renderProgress();renderAlbum()});
  document.addEventListener("goat:request-memory-state",()=>document.dispatchEvent(new CustomEvent("goat:memory-state",{detail:{saved:saved.has("japan")}})));
  document.addEventListener("goat:next-chapter",()=>{const next=nextChapterFor("japan");if(next)chooseDestination(next)});
  function closeDialog(){stopSceneAnimation();document.getElementById("scene-interactions").replaceChildren();document.getElementById("scene-interactions").hidden=true;document.querySelector("#dialog-art .scene-hotspots")?.remove();const dialog=document.getElementById("dialog");if(!dialog.classList.contains("open"))return;dialog.classList.remove("open");dialog.setAttribute("aria-hidden","true");if(dialogReturnFocus?.isConnected)dialogReturnFocus.focus();dialogReturnFocus=null}
  function renderProgress(){const count=locations.filter(p=>saved.has(p.id)).length;document.getElementById("progress-label").textContent=count+" из "+locations.length;document.getElementById("progress-fill").style.width=(count/locations.length*100)+"%";const next=storyOrder.find(id=>!saved.has(id));const button=document.getElementById("continue-story"),guidance=document.getElementById("journey-guidance");if(button&&guidance){if(next){const place=locations.find(item=>item.id===next),momentIndex=savedStoryProgress[next]??0,moments=storyCollections[next],resumeLabel=moments&&momentIndex>0?" · момент "+(momentIndex+1)+" из "+moments.length:"";button.textContent="Продолжить: "+place.name+resumeLabel+" →";guidance.textContent=momentIndex>0?"Я сохранила место, на котором остановилась в этой главе.":count?"Следующее несохранённое воспоминание ждёт впереди.":"Начните с первой главы — я проведу вас по нашей истории.";button.setAttribute("aria-label","Продолжить историю: "+place.name+resumeLabel)}else{button.textContent="Прочитать последнее письмо →";guidance.textContent="Все девять воспоминаний собраны. Осталась последняя страница.";button.setAttribute("aria-label","Открыть последнее письмо")}}}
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
      const moments=storyCollections[id];
      if(moments){
        const savedIndex=savedStoryProgress[id];
        const completed=saved.has(id);
        const progressLabel=document.createElement("small");
        progressLabel.className="album-reading-label";
        progressLabel.textContent=completed?"ГЛАВА СОХРАНЕНА":savedIndex===undefined?"ЧТЕНИЕ НЕ НАЧАТО":"ПРОЧИТАНО: МОМЕНТ "+(savedIndex+1)+" ИЗ "+moments.length;
        const actions=sceneInteractions[id]||[];
        if(actions.length){
          const found=actions.filter((action,actionIndex)=>savedDiscoveries[id]?.has(id+":"+(action.id||actionIndex))).length;
          const discoveryLabel=document.createElement("small");discoveryLabel.className="album-discovery-label";discoveryLabel.textContent="ИССЛЕДОВАНО ДЕТАЛЕЙ: "+found+" ИЗ "+actions.length;
          const discoveryTrack=document.createElement("span");discoveryTrack.className="album-discovery-track";discoveryTrack.setAttribute("role","progressbar");discoveryTrack.setAttribute("aria-label","Исследованные детали главы «"+place.name+"»");discoveryTrack.setAttribute("aria-valuemin","0");discoveryTrack.setAttribute("aria-valuemax",String(actions.length));discoveryTrack.setAttribute("aria-valuenow",String(found));
          const discoveryFill=document.createElement("i");discoveryFill.style.width=(found/actions.length*100)+"%";discoveryTrack.appendChild(discoveryFill);card.append(discoveryLabel,discoveryTrack);
        }
        const track=document.createElement("span");
        track.className="album-reading-track";
        track.setAttribute("role","progressbar");
        track.setAttribute("aria-label","Прогресс чтения главы «"+place.name+"»");
        track.setAttribute("aria-valuemin","0");
        track.setAttribute("aria-valuemax",String(moments.length));
        track.setAttribute("aria-valuenow",String(completed?moments.length:savedIndex===undefined?0:savedIndex+1));
        const fill=document.createElement("i");
        fill.style.width=((completed?moments.length:savedIndex===undefined?0:savedIndex+1)/moments.length*100)+"%";
        track.appendChild(fill);
        card.append(progressLabel,track);
      }else if(id==="japan"){
        const progressLabel=document.createElement("small");
        progressLabel.className="album-reading-label";
        progressLabel.textContent="6 МОМЕНТОВ ПЕРВОЙ ВСТРЕЧИ";
        card.appendChild(progressLabel);
      }
      card.setAttribute("aria-label",place.name+". "+meta.textContent+". "+detail.textContent);
      card.addEventListener("click",()=>{closeAlbum();openMemory(place)});
      root.appendChild(card);
    });
    if(storyOrder.every(id=>saved.has(id))){
      const finale=document.createElement("button");
      finale.type="button";finale.className="album-card album-finale";finale.dataset.chapterStatus="saved";
      const heading=document.createElement("strong");heading.textContent="Последнее письмо";
      const meta=document.createElement("small");meta.textContent="ПОСЛЕСЛОВИЕ · ВСЕ 9 ГЛАВ СОХРАНЕНЫ";
      const detail=document.createElement("span");detail.textContent="Когда все воспоминания собраны, я могу рассказать, что для меня значит эта история.";
      finale.append(heading,meta,detail);
      finale.addEventListener("click",()=>{closeAlbum();openEpilogue();});
      root.appendChild(finale);
    }
  }
  function openEpilogue(){
    const dialog=document.getElementById("dialog");
    dialogReturnFocus=document.activeElement;
    document.getElementById("scene-interactions").replaceChildren();
    document.getElementById("scene-interactions").hidden=true;
    document.querySelector("#dialog-art .scene-hotspots")?.remove();
    const art=document.getElementById("dialog-art");art.dataset.scene="home";art.dataset.moment="home-holidays";
    document.getElementById("dialog-art-caption").textContent="ПОСЛЕСЛОВИЕ · МОЯ ИСТОРИЯ";
    document.getElementById("dialog-kicker").textContent="ПОСЛЕДНЯЯ СТРАНИЦА";
    document.getElementById("dialog-title").textContent="Я собрала нашу историю";
    document.getElementById("dialog-text").textContent="Я вспоминаю нашу первую встречу в «Японском домике», прогулку в Ключах, «Щелкунчика» и тот вечер у новогодней ёлки. Помню каток, лето на Ленина, фотографии радужек, кольцо и нашу фотосессию. А ещё — нашу однокомнатную квартиру, где мы готовили, смеялись, мирились, красили друг друга акварелью и просто были рядом. Эти моменты разные: шумные и тихие, смешные и трогательные. Но каждый из них — часть нашей общей истории. Я не хочу ничего приукрашивать или додумывать за него. Я просто сохраняю то, что было важно для нас.";
    document.getElementById("dialog-step").hidden=true;
    document.getElementById("dialog-next").hidden=true;
    document.getElementById("dialog-next-chapter").hidden=true;
    document.getElementById("dialog-done").textContent="Закрыть письмо";
    document.getElementById("dialog-done").onclick=closeDialog;
    const focusClose=()=>{if(dialog.classList.contains("open")&&getComputedStyle(dialog).visibility==="visible")document.getElementById("dialog-close").focus({preventScroll:true})};
    dialog.addEventListener("transitionend",focusClose,{once:true});
    dialog.classList.add("open");dialog.setAttribute("aria-hidden","false");
    requestAnimationFrame(focusClose);setTimeout(focusClose,0);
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
    if(e.shiftKey&&(active===first||!scope.contains(active))){e.preventDefault();e.stopPropagation();last.focus({preventScroll:true});}
    else if(!e.shiftKey&&(active===last||!scope.contains(active))){e.preventDefault();e.stopPropagation();first.focus({preventScroll:true});}
  },{capture:true});
  window.addEventListener("keydown",e=>{
    const k=movementKey(e);
    const movementKeys=["w","a","s","d","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"];
    const restaurant=document.getElementById("restaurant-scene");
    const modalOpen=(restaurant&&!restaurant.hidden)||document.getElementById("dialog").classList.contains("open")||document.getElementById("places-panel").classList.contains("open")||document.getElementById("album-panel").classList.contains("open");
    if(movementKeys.includes(k))e.preventDefault();
    if(modalOpen){
      keys.clear();
      if(k==="Escape"&&!e.repeat){closeDialog();closePlaces();closeAlbum();}
      return;
    }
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
  document.getElementById("continue-story").onclick=()=>{const next=storyOrder.find(id=>!saved.has(id));if(!next){openEpilogue();return;}chooseDestination(locations.find(place=>place.id===next));};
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
      storyProgress:()=>({...savedStoryProgress}),
      recordStoryProgress:(id,index)=>{if(!storyProgressIds.has(id)||!Number.isInteger(index)||index<0)return;savedStoryProgress[id]=Math.min(index,storyCollections[id].length-1);persistStoryProgress();renderProgress();},
      nearby:()=>nearby?.id||null,
      locations:()=>locations.map(({id,x,y})=>({id,x,y}))
    };
  }
  renderPlaces();renderProgress();renderAlbum();requestAnimationFrame(frame);
})();