import { defaults, assignKey } from "./keymap.js";

// 和屏幕按键共用保存 / 取消，切换面板不会写入或丢掉任一份草稿。
export function keyEditor(controls, svg) {
  const panel = document.getElementById("keyEditor");
  const mode = document.getElementById("editKeys");
  const bar = document.getElementById("editBar");
  const labels = Object.fromEntries(controls.map(([name, , label]) => [name, label]));
  const initial = "选择动作，再按字母或数字键。重复的键会自动交换。";
  let pending = null, draft;
  panel.innerHTML = '<article><h2>键盘改键</h2><div class="bindingGrid">' +
    controls.map(([name, , label]) =>
      '<button type="button" data-bind="' + name + '">' + svg(name) +
      '<span>' + label + '</span><kbd></kbd></button>'
    ).join("") + '</div><p role="status" aria-live="polite"></p>' +
    '<small>← → 移动　↑ 或空格跳跃　Esc 返回布局</small></article>';
  const buttons = panel.querySelectorAll("[data-bind]");
  function render(message = initial) {
    for (const button of buttons) {
      const name = button.dataset.bind, armed = pending === name;
      button.setAttribute("aria-pressed", armed);
      button.setAttribute("aria-label", labels[name] + "，当前 " + draft[name] + "，按下修改");
      button.querySelector("kbd").textContent = armed ? "…" : draft[name];
    }
    panel.querySelector("p").textContent = message;
  }
  function cancel() {
    if (!pending) return false;
    pending = null;
    render();
    return true;
  }
  for (const button of buttons) {
    button.onclick = () => {
      if (pending === button.dataset.bind) return cancel();
      pending = button.dataset.bind;
      render("「" + labels[pending] + "」请按 A–Z 或 0–9，Esc 取消本次改键。");
    };
    button.onblur = cancel;
  }
  function show(enabled) {
    cancel();
    panel.hidden = !enabled;
    document.getElementById("controls").inert = enabled;
    mode.textContent = enabled ? "屏幕布局" : "键盘改键";
    mode.setAttribute("aria-expanded", enabled);
    if (enabled) {
      panel.querySelector("article").append(bar);
      render();
      buttons[0].focus({ preventScroll:true });
    } else if (panel.contains(bar)) {
      panel.after(bar);
      mode.focus({ preventScroll:true });
    }
  }
  return {
    start(keys) { draft = { ...keys }; show(false); },
    get keys() { return draft; },
    cancel, show,
    restore() {
      pending = null;
      draft = { ...defaults };
      render("已恢复默认键位，点击保存生效。");
    },
    handle(event) {
      if (panel.hidden) return false;
      if (event.code === "Escape") {
        if (!event.repeat && !cancel()) {
          show(false);
        }
        return true;
      }
      if (!pending || event.code === "Tab" || event.ctrlKey || event.metaKey || event.altKey)
        return false;
      if (event.repeat || event.isComposing) return true;
      const result = assignKey(draft, pending, event.code);
      if (!result) {
        render("仅支持字母 A–Z 和主键区数字 0–9。Esc 取消本次改键。");
        return true;
      }
      const { next, other } = result;
      const text = labels[pending] + " → " + next[pending] +
        (other ? "，" + labels[other] + " → " + next[other] : "");
      draft = next;
      pending = null;
      render(text + "。点击保存生效。");
      return true;
    },
  };
}
