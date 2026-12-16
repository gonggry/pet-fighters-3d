import a from "./art/roster-a.webp";
import b from "./art/roster-b.webp";
import {loadCoats} from "./atelier.js";
loadCoats([a,b].map(path=>path.startsWith("./assets/") ? path+location.search : path)).then(()=>import("./app.js")).catch(e=>{
 document.getElementById("loading").textContent="资源加载失败，请刷新重试";
 console.error(e);
});
