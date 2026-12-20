// Local adventure presentation data only. These come with the pet; they are
// neither rewards nor persisted inventory, and add no combat modifiers.
const item = (id, label) => Object.freeze({id, label});
const profile = (roleId, weapon, armor) => Object.freeze({roleId, weapon, armor});
const profiles = new Map([
  [0, profile(0, item("lulu-bell-gauntlets", "叮当拳套"), item("lulu-bell-bracers", "回铃护臂"))],
  [3, profile(3, item("feifei-swallow-blades", "燕尾双刃"), item("feifei-feather-vest", "绯羽轻甲"))],
  [4, profile(4, item("niangao-chestnut-mallet", "栗木重槌"), item("niangao-layered-armor", "叠木重甲"))]
]);

/**
 * A trusted single-player adventure host supplies its selected numeric role and
 * own mode, transport, ranked flag and seat. Never infer an eligible mode from
 * a URL/hash, save record, or absent field. A missing profile is not role 0.
 * No storage handle is accepted; earned trinkets remain under their old owners.
 */
export function getAdventureStartingGear(roleId, source) {
  if (!Number.isSafeInteger(roleId) || !source || source.mode !== "story" ||
      source.transport !== "local" || source.ranked !== false || source.seat !== 0) return null;
  return profiles.get(roleId) ?? null;
}
