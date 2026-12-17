
// Only this context-creation path identifies the error as graphics-related.
export class ArenaGraphicsUnavailable extends Error {}

const messages = {
  assets: [
    "角色资源暂未加载成功",
    "可以重试加载。若仍失败，请稍后再试。",
  ],
  graphics: [
    "无法启动 3D 擂台",
    "当前浏览环境未能启动 WebGL 2。游戏需要 WebGL 2 才能运行。",
  ],
  unknown: [
    "游戏暂时无法启动",
    "这次未能进入擂台。",
  ],
};

export function startupFailure(kind) {
  const root = document.getElementById("loading");
  root.hidden = false;
  root.dataset.failure = kind;
  const panel = document.createElement("section");
  panel.className = "startup-failure";
  panel.setAttribute("role", "alertdialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "startupFailureTitle");
  panel.setAttribute("aria-describedby", "startupFailureDetail");
  const title = document.createElement("h1");
  title.id = "startupFailureTitle";
  title.tabIndex = -1;
  title.textContent = messages[kind][0];
  const detail = document.createElement("p");
  detail.id = "startupFailureDetail";
  detail.textContent = messages[kind][1];
  panel.append(title, detail);
  let focus = title;
  if (kind === "assets") {
    const retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = "重试加载";
    retry.addEventListener("click", () => {
      retry.disabled = true;
      location.reload();
    }, { once: true });
    panel.append(retry);
    focus = retry;
  }
  root.replaceChildren(panel);
  focus.focus({ preventScroll: true });
  for (const other of document.body.children) {
    if (other === root || other.matches("script,style,link")) continue;
    other.inert = true;
    other.setAttribute("aria-hidden", "true");
  }
}
