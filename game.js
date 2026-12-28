(() => {
  "use strict";
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = 960, H = 600;
  const locations = [
    {id:"japan",name:"Японский домик",short:"Первая личная встреча",x:210,y:210,known:true,detail:"Омск, улица Химиков, 7. Здесь состоялась ваша первая личная встреча. Это место отмечено как начало вашей общей истории."},
    {id:"klyuchi",name:"Посёлок Ключи",short:"Вторая встреча",x:745,y:120,known:true,detail:"Вторая встреча произошла у неё в посёлке Ключи. Точная точка на карте ещё уточняется — сейчас это условная игровая отметка."},
    {id:"arena",name:"G-Drive Арена",short:"«Щелкунчик» на льду",x:710,y:390,known:true,detail:"Вы вместе ходили на ледовый спектакль «Щелкунчик» в G-Drive Арене."},
    {id:"dk",name:"ДК в посёлке Ключи",short:"Новогодняя ёлка",x:825,y:190,known:true,detail:"Воспоминание о новогодней ёлке в Доме культуры посёлка Ключи."},
    {id:"rink",name:"Ледовый дворец имени Ирины Родниной",short:"Каток после Нового года",x:490,y:440,known:true,detail:"После Нового года вы вместе ходили на каток в Ледовый дворец имени Ирины Родниной."},
    {id:"lenin",name:"Улица Ленина",short:"Прогулка и зеркала",x:390,y:160,known:true,detail:"Та самая прогулка по улице Ленина, во время которой вы не пропустили ни одного зеркала."}
  ];
  const saved = new Set(JSON.parse(localStorage.getItem("goat-memories") || "[]"));
  const player = {x:150,y:330,r:13,speed:190,face:1};
  const keys = new Set();
  let nearby = null, last = performance.now(), elapsed = 0;
  const roads = [[70,275,900,275],[300,70,300,535],[590,60,590,540],[100,100,850,100],[120,490,870,490],[160,170,820,420],[170,420,800,150]];
  const buildings = [];
  for(let y=0;y<5;y++) for(let x=0;x<8;x++){
    const bx=35+x*112+(y%2)*9, by=35+y*105;
    if(!roads.some(r=>segmentNear(bx+32,by+27,r,58))) buildings.push({x:bx,y:by,w:52+(x%3)*8,h:38+(y%2)*9,t:(x+y)%4});
  }
  function segmentNear(x,y,r,p){const [x1,y1,x2,y2]=r;const dx=x2-x1,dy=y2-y1;const t=Math.max(0,Math.min(1,((x-x1)*dx+(y-y1)*dy)/(dx*dx+dy*dy)));return Math.hypot(x-(x1+t*dx),y-(y1+t*dy))<p}
  function roundedRect(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r)}
  function draw(){
    ctx.clearRect(0,0,W,H);
    ctx.fillStyle="#293b39";ctx.fillRect(0,0,W,H);
    ctx.fillStyle="#30453e";for(let i=0;i<30;i++){const x=(i*173)%W,y=(i*97)%H;ctx.beginPath();ctx.arc(x,y,18+(i%4)*5,0,Math.PI*2);ctx.fill()}
    ctx.strokeStyle="#6a7166";ctx.lineWidth=35;ctx.lineCap="round";roads.forEach(r=>{ctx.beginPath();ctx.moveTo(r[0],r[1]);ctx.lineTo(r[2],r[3]);ctx.stroke()});
    ctx.strokeStyle="#b8ad8e";ctx.lineWidth=2;ctx.setLineDash([12,14]);roads.forEach(r=>{ctx.beginPath();ctx.moveTo(r[0],r[1]);ctx.lineTo(r[2],r[3]);ctx.stroke()});ctx.setLineDash([]);
    buildings.forEach((b,i)=>{ctx.fillStyle=["#59635b","#6c6658","#4d5e5d","#746a59"][b.t];roundedRect(ctx,b.x,b.y,b.w,b.h,5);ctx.fill();ctx.fillStyle="#b8a77d";for(let wx=b.x+9;wx<b.x+b.w-4;wx+=17){ctx.fillRect(wx,b.y+9,5,6);ctx.fillRect(wx,b.y+b.h-15,5,6)}});
    // park / small square
    ctx.fillStyle="#48634b";roundedRect(ctx,360,320,155,95,18);ctx.fill();ctx.fillStyle="#78906b";for(let i=0;i<9;i++){ctx.beginPath();ctx.arc(378+(i%3)*55,338+Math.floor(i/3)*29,7,0,Math.PI*2);ctx.fill()}
    // water and labels
    ctx.fillStyle="#82918a";ctx.font="italic 15px Georgia";ctx.fillText("ОМСК",45,570);
    locations.forEach((p,i)=>{const active=nearby===p;ctx.save();ctx.translate(p.x,p.y);ctx.fillStyle="#111a20aa";ctx.beginPath();ctx.ellipse(0,12,20,7,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=saved.has(p.id)?"#d7c59c":"#d9a95f";ctx.beginPath();ctx.arc(0,0,active?13:10,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#fff2d5";ctx.lineWidth=2;ctx.stroke();ctx.fillStyle="#1d2526";ctx.font="bold 11px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(saved.has(p.id)?"✓":String(i+1),0,0);ctx.restore();if(active){ctx.font="13px system-ui";ctx.textAlign="center";ctx.fillStyle="#fff2d5";ctx.fillText(p.name,p.x,p.y-24)}});
    // heroine placeholder, intentionally original and not a photo likeness
    ctx.save();ctx.translate(player.x,player.y);ctx.fillStyle="#11182088";ctx.beginPath();ctx.ellipse(0,15,13,5,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#e6c7a0";ctx.beginPath();ctx.arc(0,-3,8,0,Math.PI*2);ctx.fill();ctx.fillStyle="#7c5361";ctx.beginPath();ctx.arc(0,-7,9,Math.PI,Math.PI*2);ctx.fill();ctx.fillStyle="#d9b17a";ctx.beginPath();ctx.roundRect(-9,4,18,17,7);ctx.fill();ctx.fillStyle="#f2dfc2";ctx.beginPath();ctx.arc(0,-3,2,0,Math.PI*2);ctx.fill();ctx.restore();
    // subtle grain
    ctx.fillStyle="#e9dfc0";for(let i=0;i<85;i++){const x=(i*137+Math.floor(elapsed*3))%W,y=(i*71)%H;ctx.globalAlpha=.045;ctx.fillRect(x,y,1,1)}ctx.globalAlpha=1;
  }
  function update(dt){
    let dx=(keys.has("ArrowRight")||keys.has("d")?1:0)-(keys.has("ArrowLeft")||keys.has("a")?1:0);
    let dy=(keys.has("ArrowDown")||keys.has("s")?1:0)-(keys.has("ArrowUp")||keys.has("w")?1:0);
    const len=Math.hypot(dx,dy)||1;player.x=Math.max(20,Math.min(W-20,player.x+dx/len*player.speed*dt));player.y=Math.max(20,Math.min(H-20,player.y+dy/len*player.speed*dt));if(dx)player.face=Math.sign(dx);
    nearby=locations.map(p=>({p,d:Math.hypot(player.x-p.x,player.y-p.y)})).filter(o=>o.d<52).sort((a,b)=>a.d-b.d)[0]?.p||null;
    document.getElementById("interact").disabled=!nearby;
    document.getElementById("interact").style.opacity=nearby?1:.65;
    document.getElementById("current-location").textContent=nearby?nearby.name:"Омск · свободная прогулка";
    document.getElementById("hint").textContent=nearby?"E — открыть воспоминание":"WASD / стрелки — идти · E — осмотреться";
  }
  function frame(now){const dt=Math.min((now-last)/1000,.04);last=now;elapsed+=dt;update(dt);draw();requestAnimationFrame(frame)}
  function openMemory(p){if(!p)return;document.getElementById("dialog-kicker").textContent=saved.has(p.id)?"ВОСПОМИНАНИЕ В АЛЬБОМЕ":"НОВАЯ ГЛАВА";document.getElementById("dialog-title").textContent=p.name;document.getElementById("dialog-text").textContent=p.detail;document.getElementById("dialog").classList.add("open");document.getElementById("dialog").setAttribute("aria-hidden","false");document.getElementById("dialog-done").textContent=saved.has(p.id)?"Закрыть":"Сохранить в альбом";document.getElementById("dialog-done").onclick=()=>{saved.add(p.id);localStorage.setItem("goat-memories",JSON.stringify([...saved]));closeDialog();renderPlaces();renderProgress()}}
  function closeDialog(){document.getElementById("dialog").classList.remove("open");document.getElementById("dialog").setAttribute("aria-hidden","true")}
  function renderProgress(){document.getElementById("progress-label").textContent=saved.size+" из "+locations.length;document.getElementById("progress-fill").style.width=(saved.size/locations.length*100)+"%"}
  function renderPlaces(){const root=document.getElementById("places-list");root.innerHTML="";locations.forEach((p,i)=>{const b=document.createElement("button");b.className="place-row";b.innerHTML='<span class="place-number">'+(saved.has(p.id)?"✓":String(i+1))+'</span><span><strong>'+p.name+'</strong><small>'+p.short+'</small></span>';b.onclick=()=>{player.x=p.x-38;player.y=p.y+36;document.getElementById("places-panel").classList.remove("open");document.getElementById("places-panel").setAttribute("aria-hidden","true");nearby=p;openMemory(p)};root.appendChild(b)})}
  function interact(){if(nearby)openMemory(nearby)}
  document.addEventListener("keydown",e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(k))e.preventDefault();keys.add(k);if(k==="e"||k==="Enter")interact();if(k==="Escape"){closeDialog();document.getElementById("places-panel").classList.remove("open")}});
  document.addEventListener("keyup",e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));
  document.getElementById("interact").onclick=interact;document.getElementById("dialog-close").onclick=closeDialog;document.getElementById("map-toggle").onclick=()=>{const p=document.getElementById("places-panel");p.classList.add("open");p.setAttribute("aria-hidden","false")};document.getElementById("close-panel").onclick=()=>{const p=document.getElementById("places-panel");p.classList.remove("open");p.setAttribute("aria-hidden","true")};
  document.getElementById("dialog").addEventListener("click",e=>{if(e.target.id==="dialog")closeDialog()});
  document.querySelectorAll("[data-dir]").forEach(b=>{const map={up:"ArrowUp",down:"ArrowDown",left:"ArrowLeft",right:"ArrowRight"};const k=map[b.dataset.dir];b.addEventListener("pointerdown",e=>{e.preventDefault();keys.add(k);b.setPointerCapture(e.pointerId)});["pointerup","pointercancel","lostpointercapture"].forEach(ev=>b.addEventListener(ev,()=>keys.delete(k)))});
  document.getElementById("sound-toggle").onclick=()=>{document.getElementById("sound-toggle").textContent="♪";document.getElementById("sound-toggle").title="Звуковое сопровождение пока не подключено"};
  renderPlaces();renderProgress();requestAnimationFrame(frame);
})();