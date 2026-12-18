import { training, K } from "./game.js";

// 每一步独立布置站位，复用练习模式的真实命中、格挡和技能冷却。
export const lessons = [
  {
    key: "right",
    text: "按住右方向 D，靠近陪练",
    gap: 5,
    success: "距离刚好！",
  },
  {
    key: "hit",
    text: "按住普攻 J，打出两连击",
    gap: 1.65,
    success: "连击命中！",
  },
  { key: "guard", text: "按住防御 L，挡住飞弹", gap: 5, success: "成功格挡！" },
  {
    key: "one",
    text: "点远程 U，用飞弹击中陪练",
    gap: 5,
    success: "远程命中！",
  },
  {
    key: "super",
    text: "紫条已满，点必杀 O 命中",
    gap: 2,
    success: "必杀命中！",
  },
];

export function lessonGame(ids, map, index) {
  const g = training(ids, map);
  const { gap, key } = lessons[index];
  g.p[0].x = -gap / 2;
  g.p[1].x = gap / 2;
  g.drill.returnFire = key === "guard";
  return g;
}

export function passed(g, index) {
  const [me, target] = g.p;
  const event = g.fx.at(-1);
  const hit = event?.tick === g.tick && event.kind === "hit" && event.i === 0;
  switch (lessons[index].key) {
    case "right":
      return !!(me.prev & K.right) && Math.abs(target.x - me.x) <= 1.85;
    case "hit":
      return hit && me.act === "hit" && me.combo >= 2;
    case "guard":
      return event?.tick === g.tick && event.kind === "block" && event.i === 1;
    case "one":
      return hit && g.drill.shotHit === g.tick;
    case "super":
      return hit && me.act === "super" && g.drill.shotHit !== g.tick;
  }
}
