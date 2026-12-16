import { pets, stages } from "./game.js";

// Use event serials, since the same snapshot can be painted many times.
export function scorebook() {
  let serial = 0, tick = -1;
  const stats = Array.from({ length: 4 }, () => ({ hits: 0, damage: 0, blocks: 0, best: 0 }));
  return {
    stats,
    update(g) {
      if (!g || tick === g.tick) return;
      tick = g.tick;
      for (let e of g.fx) {
        if (e.key <= serial) continue;
        serial = e.key;
        if (e.kind === "block") stats[e.t].blocks++;
        if (e.kind === "counter") stats[e.i].blocks++;
        if (["hit","break","counter"].includes(e.kind)) {
          const row = stats[e.i];
          row.damage += e.kind === "counter" ? 9 : e.n;
          row.hits++;
        }
      }
      g.p.forEach((p, i) => stats[i].best = Math.max(stats[i].best, p.combo));
    }
  };
}

export function entrance(el, g, me, peers, faces, sound) {
  const start = g.wait, exit = Math.min(90, Math.floor(start * .45));
  let shown = false, revealed = false;
  el.replaceChildren();
  // The waiting period comes from the server. Reconnecting cannot stall the match.
  if (g.phase !== "ready" || g.round !== 1 || start < 60) return null;
  const add = (tag, text, parent = el) => {
    const e = document.createElement(tag);
    e.textContent = text;
    parent.append(e);
    return e;
  };
  add("strong", "匹配成功");
  const line = add("div","");
  for (let team = 0; team < 2; team++) {
    if (team) add("em",g.mode==="brawl" ? "乱斗" : "VS",line);
    const side = add("section","",line);
    for (let i = 0; i < g.p.length; i++) {
      const p = g.p[i], who = peers?.[i];
      if ((g.mode==="brawl" ? i>>1 : p.team) !== team) continue;
      const card = add("div","",side);
      card.style.setProperty("--pet", pets[p.id][3]);
      const portrait = add("img","",card);
      portrait.src = faces[p.id];
      portrait.alt = pets[p.id][1];
      const words = add("div","",card);
      add("b",pets[p.id][0] + (i === me ? " · 你" : ""),words);
      add("span",who?.bot ? "电脑" : who?.name || "玩家",words);
      if (Number.isFinite(who?.rating)) add("small",["青铜","白银","黄金","铂金","钻石","王者"][Math.min(5,Math.max(0,Math.floor((who.rating-1000)/200)))]+" "+who.rating+" 分",words);
    }
  }
  add("footer",stages[g.map] + "　·　" + (g.boss?"双人首领":g.mode==="brawl"?"四人乱斗":g.p.length === 4 ? "2v2" : "1v1"));
  el.classList.remove("wipe");
  el.hidden = false;
  sound("found");
  return game => {
    if (!game || game.phase !== "ready" || game.round !== 1 || game.wait <= exit) {
      el.hidden = true;
      return false;
    }
    if (!shown && start - game.wait >= 14) {
      shown = true;
      el.classList.add("versus");
    }
    if (!revealed && game.wait <= exit + 20) {
      revealed = true;
      el.classList.add("wipe");
      sound("reveal");
    }
    return true;
  };
}

export function resultCard(stats, score, portrait, label, action, win) {
  return '<section class="podium ' + (win ? "won" : "") + '"><img src="' + portrait +
    '" alt=""><div><small>' + label + '</small><strong>' + score + '</strong></div></section>' +
    '<div class="numbers">' + [["命中",stats.hits],["最高连击",stats.best],["成功防反",stats.blocks]].map(
      ([k,v])=>'<div><b>'+v+'</b><small>'+k+'</small></div>').join("") +
    '</div><div class="row"><button id="back">回到大厅</button><button class="primary" id="again">' +
    action + '</button></div>';
}
