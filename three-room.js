import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.171.0/build/three.module.js";

(() => {
  const root = document.querySelector(".restaurant-room");
  if (!root || !("WebGLRenderingContext" in window)) return;
  const canvas = document.createElement("canvas");
  canvas.className = "goat-three-scene";
  canvas.setAttribute("aria-label", "Трёхмерная художественная сцена интерьера японского домика");
  canvas.setAttribute("role", "img");
  root.prepend(canvas);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power" });
  } catch (error) {
    canvas.remove();
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#82949a");
  scene.fog = new THREE.Fog("#82949a", 13, 27);
  const camera = new THREE.PerspectiveCamera(39, 1, 0.1, 60);
  const cameraHome = new THREE.Vector3(0, 3.2, 10.6);
  camera.position.copy(cameraHome);
  const lookHome = new THREE.Vector3(0, 1.45, 0);

  const mat = (color, roughness = .78, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const wood = mat("#76543d"), darkWood = mat("#3b302a"), floorMat = mat("#59483b");
  const plaster = mat("#c5b9a2"), trim = mat("#403a34"), paper = mat("#e5d9bd", .9);
  const snow = mat("#e3e9e7", .95), glass = new THREE.MeshPhysicalMaterial({ color: "#a8c2ca", roughness: .18, transmission: .25, transparent: true, opacity: .48 });
  const warm = new THREE.PointLight("#ffc77e", 26, 8, 2);
  warm.position.set(3.2, 3.0, -1.2); scene.add(warm);
  scene.add(new THREE.HemisphereLight("#dce9ef", "#5b4638", 2.0));
  const key = new THREE.DirectionalLight("#fff0d5", 2.8);
  key.position.set(-4, 7, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -8; key.shadow.camera.right = 8; key.shadow.camera.top = 8; key.shadow.camera.bottom = -8;
  scene.add(key);

  function block(name, size, position, material, cast = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.name = name; mesh.position.set(...position); mesh.castShadow = cast; mesh.receiveShadow = true; scene.add(mesh); return mesh;
  }
  function cylinder(name, radiusTop, radiusBottom, height, position, material, segments = 32) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
    mesh.name = name; mesh.position.set(...position); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); return mesh;
  }
  function sphere(name, radius, position, material, scale = [1,1,1]) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 14), material);
    mesh.name = name; mesh.position.set(...position); mesh.scale.set(...scale); mesh.castShadow = true; scene.add(mesh); return mesh;
  }

  // A walk-in room with real depth, wall thickness, floorboards and furniture.
  block("floor", [13,.24,13], [0,-.13,0], floorMat);
  for (let z=-5.5; z<=5.5; z+=.72) block("floorboard", [12.8,.018,.018], [0,.005,z], darkWood, false);
  block("back-wall", [13,5.5,.28], [0,2.62,-6.1], plaster);
  block("left-wall", [.28,5.5,12.2], [-6.35,2.62,0], plaster);
  block("right-wall", [.28,5.5,12.2], [6.35,2.62,0], plaster);
  block("ceiling", [13,.2,12.2], [0,5.35,0], darkWood);
  for (const x of [-5.9,5.9]) block("wall-post", [.22,5.1,.24], [x,2.55,-5.88], trim);
  block("back-baseboard", [12.6,.22,.12], [0,.18,-5.9], wood);

  // Winter window: deep frame, crossbars and a layered snowy exterior.
  block("window-recess", [4.1,2.8,.16], [-2.55,3.05,-5.88], darkWood);
  block("winter-view", [3.72,2.42,.05], [-2.55,3.05,-5.76], mat("#9eb6c1",.35,{emissive:"#304958",emissiveIntensity:.24}), false);
  block("snowfield", [3.7,.48,.06], [-2.55,1.94,-5.7], snow, false);
  for (const x of [-4.55,-.55]) block("window-side", [.16,2.95,.25], [x,3.05,-5.68], wood);
  for (const y of [1.58,4.52]) block("window-rail", [4.16,.16,.25], [-2.55,y,-5.68], wood);
  block("window-mullion-v", [.10,2.75,.22], [-2.55,3.05,-5.57], wood);
  block("window-mullion-h", [3.95,.10,.22], [-2.55,3.05,-5.57], wood);
  for (let i=0;i<24;i++) {
    const x=-4.2+(i%6)*.64, y=2.15+Math.floor(i/6)*.47;
    sphere("snowfall", .035, [x,y,-5.54], snow, [1,1,1]);
  }

  // Low counter and a real table-and-chair arrangement.
  block("service-counter-body", [8.8,1.0,.72], [.1,.7,-4.95], darkWood);
  block("counter-top", [9.0,.14,.9], [.1,1.27,-4.86], wood);
  const table = cylinder("round-table-top", 1.42, 1.42, .16, [0,1.18,.35], wood, 48);
  cylinder("table-pedestal", .22,.34,.95,[0,.62,.35],darkWood);
  cylinder("table-foot", .68,.68,.12,[0,.12,.35],darkWood);
  for (const x of [-2.55,2.55]) {
    const seat = new THREE.Group(); seat.position.set(x,0,1.1); scene.add(seat);
    const seatMat=mat("#76503b");
    const base=new THREE.Mesh(new THREE.BoxGeometry(.9,.18,.82),seatMat);base.position.y=.72;base.castShadow=true;seat.add(base);
    const back=new THREE.Mesh(new THREE.BoxGeometry(.9,1.25,.15),seatMat);back.position.set(0,1.35,-.32);back.castShadow=true;seat.add(back);
    for (const dx of [-.34,.34]) for (const dz of [-.28,.28]) {
      const leg=new THREE.Mesh(new THREE.BoxGeometry(.10,.72,.10),darkWood);leg.position.set(dx,.34,dz);seat.add(leg);
    }
  }

  // Ceramic plates and chopsticks are deliberately generic, not claimed as a photo reconstruction.
  const ceramic = mat("#e8e0d1",.28), sushi = mat("#d5b58b",.7), fish = mat("#d77e62",.48);
  for (const x of [-.52,.52]) {
    cylinder("ceramic-plate",.34,.34,.045,[x,1.29,.28],ceramic,40);
    for(let i=0;i<3;i++) {
      const piece=block("generic-sushi", [.15,.09,.23],[x-.12+i*.12,1.37,.27],sushi);
      piece.rotation.y=(i-1)*.15;
      block("fish-topping", [.13,.025,.18],[x-.12+i*.12,1.425,.27],fish).rotation.y=(i-1)*.15;
    }
  }
  for (let i=0;i<2;i++) {
    const chop=block("chopstick", [.035,.035,.8],[.98+i*.09,1.34,.25],wood);
    chop.rotation.z=-.03;
  }
  cylinder("tea-cup",.14,.11,.22,[0,1.38,-.55],ceramic,28);
  cylinder("tea",.115,.115,.018,[0,1.495,-.55],mat("#9b6c43",.3),28);

  // Paper lantern, framed blank wall panel and a small potted plant.
  block("wall-panel-frame", [1.1,1.45,.12],[4.35,3.2,-5.87],wood);
  block("wall-panel-paper", [.88,1.22,.04],[4.35,3.2,-5.78],paper,false);
  const lantern = new THREE.Group(); lantern.position.set(3.25,3.6,-2.5); scene.add(lantern);
  const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(.34,.42,.9,24),mat("#b75e43",.55,{emissive:"#8e3825",emissiveIntensity:.16}));
  lanternBody.castShadow=true;lantern.add(lanternBody);
  for (const y of [-.49,.49]) { const ring=new THREE.Mesh(new THREE.TorusGeometry(.34,.035,8,28),wood);ring.position.y=y;lantern.add(ring); }
  const glow=new THREE.PointLight("#ffbd70",18,6,2);glow.position.set(3.25,3.55,-2.1);scene.add(glow);
  cylinder("plant-pot",.27,.34,.42,[5,.28,-1.5],mat("#98624a"),24);
  for(let i=0;i<7;i++){const leaf=sphere("plant-leaf",.42,[5+Math.sin(i*2.4)*.22,.78+Math.cos(i*1.7)*.2,-1.5+Math.cos(i*2.4)*.2],mat("#54745c"),[.32,.9,.22]);leaf.rotation.z=(i-3)*.18;}

  const clock = new THREE.Clock();
  let targetX=0, targetY=0, pointerDown=false, lastX=0, lastY=0;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.add("has-3d-room");
  root.querySelectorAll("[data-object]").forEach((button) => {
    button.addEventListener("click", () => {
      const name = button.dataset.object;
      if (name === "window") { targetX=-.7; targetY=.05; }
      if (name === "table") { targetX=0; targetY=.7; }
      if (name === "lantern") { targetX=.55; targetY=-.25; }
      if (name === "entry") { targetX=0; targetY=0; }
    });
  });
  canvas.addEventListener("pointerdown",e=>{pointerDown=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture?.(e.pointerId);});
  canvas.addEventListener("pointerup",()=>{pointerDown=false;});
  canvas.addEventListener("pointermove",e=>{if(!pointerDown)return;targetX=THREE.MathUtils.clamp(targetX+(e.clientX-lastX)*.004,-.9,.9);targetY=THREE.MathUtils.clamp(targetY+(e.clientY-lastY)*.003,-.3,.55);lastX=e.clientX;lastY=e.clientY;});
  function resize(){
    const w=Math.max(1,root.clientWidth),h=Math.max(1,root.clientHeight);
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  const observer=new ResizeObserver(resize);observer.observe(root);resize();
  function animate(){
    const t=clock.getElapsedTime();
    if(!reduced){lantern.rotation.y=Math.sin(t*.35)*.025;warm.intensity=25+Math.sin(t*1.2)*1.2;}
    const desired=new THREE.Vector3(cameraHome.x+targetX,cameraHome.y+targetY,cameraHome.z);
    camera.position.lerp(desired,.035);camera.lookAt(lookHome.x+targetX*.35,lookHome.y+targetY*.2,lookHome.z);
    renderer.render(scene,camera);requestAnimationFrame(animate);
  }
  animate();
  window.addEventListener("pagehide",()=>{observer.disconnect();renderer.dispose();},{once:true});
})();
