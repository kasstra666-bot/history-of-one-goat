(() => {
"use strict";
const scene=document.getElementById("restaurant-scene");if(!scene)return;
const title=document.getElementById("object-title"),copy=document.getElementById("object-copy"),momentTitle=document.getElementById("restaurant-moment-title"),momentCopy=document.getElementById("restaurant-moment-copy"),momentPanel=document.getElementById("restaurant-moment"),progress=document.getElementById("restaurant-story-progress"),storyButton=document.getElementById("restaurant-story-next"),saveButton=document.getElementById("restaurant-save"),nextButton=document.getElementById("restaurant-next");
let memorySaved=false,storyIndex=-1;
const story=[
{title:"Вы увидели друг друга впервые",copy:"Это была ваша первая личная встреча. Она была в белой водолазке и чёрных брюках, а ты — в чёрной одежде и запомнившейся ушанке.",caption:"ПЕРВЫЙ ВЗГЛЯД",scene:"meeting"},
{title:"Она смутилась",copy:"Ты запомнил, как она покраснела, словно помидор. Этот момент стал одним из первых живых впечатлений вашей встречи.",caption:"СМУЩЕНИЕ",scene:"blush"},
{title:"Вы обнялись",copy:"Вы обнялись и вместе зашли внутрь «Японского домика».",caption:"ПЕРВОЕ ОБЪЯТИЕ",scene:"hug"},
{title:"За одним столиком",copy:"Вы сели друг напротив друга, заказали суши и начали разговаривать и знакомиться.",caption:"ЗНАКОМСТВО",scene:"table"},
{title:"Облака разошлись",copy:"Во время вашей встречи облака разошлись, и солнечный свет осветил её лицо.",caption:"СОЛНЕЧНЫЙ СВЕТ",scene:"sunlight"},
{title:"Какие красивые глаза",copy:"Ты посмотрел на неё и подумал: «Какие же у неё красивые глаза». На этом моменте остановимся — это финальный акцент вашей первой встречи.",caption:"ЕЁ ГЛАЗА",scene:"eyes"}];
const descriptions={
window:["Окно","За окном — художественный зимний пейзаж. Он создаёт настроение, но не утверждает, что именно вы видели в тот день."],
table:["Столик первой встречи","Вы сидели друг напротив друга, заказали суши, разговаривали и знакомились."],
lantern:["Тёплый свет","Это художественная деталь интерьера. Точный интерьер ресторана мы не реконструируем без фотографий."],
entry:["Вход в ресторан","Вы обнялись и зашли внутрь. Здесь начинается та часть воспоминания, где вы уже оказались вместе за одним столиком."],
af:["Ваш секретный язык","«Кис» — ваше ласковое обращение друг к другу. А «аф» — настоящее ваше «аф» друг другу, не аббревиатура, а маленький личный ритуал."]};
function renderSaveState(){saveButton.textContent=memorySaved?"Сохранено ✓":"Сохранить воспоминание";nextButton.hidden=!memorySaved;}
function renderStory(){const s=story[storyIndex];if(!s){momentTitle.textContent="Вы увидели друг друга впервые";momentCopy.textContent="Нажмите «Начать воспоминание», чтобы пройти эту встречу по её важным моментам.";progress.textContent="История ещё не началась";storyButton.textContent="Начать воспоминание";momentPanel.dataset.scene="intro";scene.querySelector(".restaurant-room").dataset.storyStep="intro";return;}momentTitle.textContent=s.title;momentCopy.textContent=s.copy;progress.textContent=`Момент ${storyIndex+1} из ${story.length} · ${s.caption}`;storyButton.textContent=storyIndex===story.length-1?"Пройти встречу ещё раз":"Следующий момент →";momentPanel.dataset.scene=s.scene;scene.querySelector(".restaurant-room").dataset.storyStep=s.scene;}
function open(){document.dispatchEvent(new Event("goat:request-memory-state"));scene.hidden=false;scene.setAttribute("aria-hidden","false");document.querySelector(".game-shell").hidden=true;title.textContent="Осмотритесь вокруг";copy.textContent="Можно изучить предметы или пройти отдельную последовательность первой встречи. Декорации художественные; события основаны на твоём рассказе.";storyIndex=-1;renderStory();document.getElementById("restaurant-exit").focus();}
function close(){scene.hidden=true;scene.setAttribute("aria-hidden","true");document.querySelector(".game-shell").hidden=false;document.getElementById("interact").focus();}
document.addEventListener("goat:memory-state",e=>{memorySaved=Boolean(e.detail&&e.detail.saved);renderSaveState();});
document.addEventListener("goat:open-restaurant",open);document.getElementById("restaurant-exit").addEventListener("click",close);
scene.querySelectorAll("[data-object]").forEach(btn=>btn.addEventListener("click",()=>{const d=descriptions[btn.dataset.object];if(d){title.textContent=d[0];copy.textContent=d[1];}}));
storyButton.addEventListener("click",()=>{storyIndex=storyIndex>=story.length-1?0:storyIndex+1;renderStory();title.textContent=story[storyIndex].title;copy.textContent=story[storyIndex].copy;});
saveButton.addEventListener("click",()=>{document.dispatchEvent(new Event("goat:save-memory"));title.textContent="Воспоминание сохранено";copy.textContent="Первая встреча добавлена в ваш альбом воспоминаний.";memorySaved=true;renderSaveState();});
nextButton.addEventListener("click",()=>{document.dispatchEvent(new Event("goat:next-chapter"));close();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!scene.hidden)close();});renderSaveState();
})();