// Clean-room recovery of the lost local-effect.mjs interface.
// Not byte-identical to the previously tested local-effect.mjs; see recovery notes.
const GROWTH_LEVEL = "windbell-crossing";
const HEAL_LIMIT = 18;
const whole = n => Number.isSafeInteger(n) && n >= 0;
const no = status => ({ok:false,status});

export function applyLocalAdventureHeal(level, command) {
  if (!level || !command || command.source !== "local-adventure" ||
      level.version !== 1 || level.levelId !== GROWTH_LEVEL || command.levelId !== GROWTH_LEVEL ||
      !whole(level.tick) || !whole(level.attempt) || command.tick !== level.tick || command.attempt !== level.attempt ||
      command.seat !== 0 || !Array.isArray(level.players) || level.players.length !== 1)
    return no("ineligible");
  if (level.status !== "playing") return no("not-running");
  const player = level.players[0];
  if (!player || player.seat !== 0 || player.act === "ko" || !whole(player.hp) ||
      !whole(player.maxHp) || player.hp <= 0 || player.hp > player.maxHp ||
      command.hp !== player.hp || command.maxHp !== player.maxHp)
    return no("ineligible");
  if (player.hp === player.maxHp) return no("already-full");
  const applied = Math.min(HEAL_LIMIT, player.maxHp - player.hp);
  if (command.amount !== applied) return no("invalid-amount");
  const before = player.hp;
  player.hp = before + applied;
  return {ok:true,levelId:level.levelId,tick:level.tick,attempt:level.attempt,seat:player.seat,
    before,after:player.hp,applied,maxHp:player.maxHp};
}
