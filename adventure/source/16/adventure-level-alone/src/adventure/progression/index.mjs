// Adventure-only progression. No entry-point, engine, network or storage side effects on import.
export const SAVE_VERSION = 1;
export const SAVE_PREFIX = 'pet-fighters.adventure.progression:';
export const FIRST_REWARD_STAGE = 'windbell-crossing'; // Canonical Level-1 ID agreed with the adventure level producer.
export const CHARM = Object.freeze({
  id: 'sprout-charm', label: '青芽护符', skill: 'recuperate', skillLabel: '回春', heal: 18,
});

const versionKey = ['cleared', 'equipped', 'revision', 'version'];
const localId = value => typeof value === 'string' && /^[a-z0-9][a-z0-9._-]{0,63}$/.test(value);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const whole = value => Number.isSafeInteger(value) && value >= 0;
export const freshProgression = () => ({version: SAVE_VERSION, revision: 0, cleared: [], equipped: null});

function snapshot(raw) {
  if (!record(raw) || raw.version !== SAVE_VERSION || !whole(raw.revision) ||
      Object.keys(raw).sort().join(',') !== versionKey.join(',') || !Array.isArray(raw.cleared) ||
      raw.cleared.length > 1 || (raw.cleared.length && raw.cleared[0] !== FIRST_REWARD_STAGE) ||
      (raw.equipped !== null && raw.equipped !== CHARM.id) ||
      (!raw.cleared.length && (raw.equipped !== null || raw.revision !== 0)) ||
      (raw.cleared.length && raw.revision < (raw.equipped ? 2 : 1))) return null;
  return {version: SAVE_VERSION, revision: raw.revision, cleared: [...raw.cleared], equipped: raw.equipped};
}

export function parseProgression(serialized) {
  if (serialized === null) return {status: 'missing', profile: freshProgression()};
  if (typeof serialized !== 'string' || serialized.length > 2048) return {status: 'corrupt'};
  let raw;
  try { raw = JSON.parse(serialized); } catch { return {status: 'corrupt'}; }
  if (record(raw) && whole(raw.version) && raw.version !== SAVE_VERSION) return {status: 'unsupported-version'};
  const profile = snapshot(raw);
  return profile ? {status: 'ok', profile} : {status: 'corrupt'};
}

function scope(source) {
  if (!record(source) || source.mode !== 'story' || source.transport !== 'local' || source.ranked !== false ||
      source.seat !== 0 || !localId(source.attemptId) || !whole(source.attempt) || !localId(source.stageId)) return null;
  return {mode: 'story', transport: 'local', ranked: false, seat: 0,
    attemptId: source.attemptId, attempt: source.attempt, stageId: source.stageId};
}

function advance(profile, patch) {
  if (profile.revision === Number.MAX_SAFE_INTEGER) return null;
  return {...profile, revision: profile.revision + 1, ...patch};
}

export function settleAdventure(profile, source, envelope) {
  const p = snapshot(profile), local = scope(source), result = envelope?.event;
  if (!p) return {status: 'invalid-profile'};
  if (!local || !record(envelope) || local.attemptId !== envelope.attemptId || !record(result) ||
      local.stageId !== result.levelId || local.attempt !== result.attempt ||
      !whole(result.tick) || !whole(result.seq)) return {status: 'ineligible', profile: p};
  // The level reducer emits cleared only on actually reaching the exit, never for boss-down alone.
  if (result.kind !== 'cleared') return {status: 'not-cleared', profile: p};
  if (local.stageId !== FIRST_REWARD_STAGE) return {status: 'no-reward', profile: p};
  if (p.cleared.includes(local.stageId)) return {status: 'already-claimed', profile: p};
  const next = advance(p, {cleared: [local.stageId]});
  return next ? {status: 'unlocked', profile: next, unlocked: CHARM.id} : {status: 'revision-limit', profile: p};
}

export function equipAdventure(profile, itemId = null) {
  const p = snapshot(profile);
  if (!p) return {status: 'invalid-profile'};
  if (itemId !== null && itemId !== CHARM.id) return {status: 'unknown-item', profile: p};
  if (itemId && !p.cleared.includes(FIRST_REWARD_STAGE)) return {status: 'locked', profile: p};
  if (itemId === p.equipped) return {status: 'no-change', profile: p};
  const next = advance(p, {equipped: itemId});
  return next ? {status: 'equipped', profile: next} : {status: 'revision-limit', profile: p};
}

export function beginAdventureAttempt(profile, source) {
  const local = scope(source), p = snapshot(profile);
  if (!local || !p) return null;
  // Never create this attempt in classic AI, training, PvP, friend-room or ranked.
  return Object.freeze({...local, activeItem: p.equipped, spent: false});
}

export function useAdventureSkill(attempt, frame) {
  const active = scope(attempt), live = scope(frame);
  const none = status => ({status, attempt, effect: null});
  if (!active || !live || active.attemptId !== live.attemptId || active.attempt !== live.attempt || active.stageId !== live.stageId ||
      frame.phase !== 'fight' || frame.action !== CHARM.skill) return none('ineligible');
  if (attempt.activeItem !== CHARM.id) return none('not-equipped');
  if (attempt.spent !== false) return none('spent');
  const {hp,maxHp} = frame;
  if (!Number.isFinite(hp) || !Number.isFinite(maxHp) || maxHp <= 0 || hp <= 0 || hp > maxHp) return none('invalid-hp');
  if (hp === maxHp) return none('already-full');
  const afterHp = Math.min(maxHp, hp + CHARM.heal);
  return {
    status: 'used',
    attempt: Object.freeze({...active, activeItem: CHARM.id, spent: true}),
    effect: Object.freeze({type: 'adventure-heal', attemptId: active.attemptId, seat: active.seat,
      beforeHp: hp, maxHp, afterHp, amount: afterHp - hp}),
  };
}

function legalTransition(before, after) {
  if (!before.cleared.length && after.cleared.length === 1) return after.equipped === null;
  return before.cleared.length === after.cleared.length && before.equipped !== after.equipped;
}

// Explicit storage/opaque local slot injection: no browser globals, old keys, clear(), database, or sync.
export function openProgressionStore(storage, slotId) {
  if (!localId(slotId)) throw new TypeError('A locally scoped adventure slot is required');
  const key = SAVE_PREFIX + slotId;
  const read = () => {
    try { return parseProgression(storage.getItem(key)); } catch { return {status: 'unavailable'}; }
  };
  const commit = (profile, priorRevision) => {
    const next = snapshot(profile);
    if (!next || !whole(priorRevision) || next.revision !== priorRevision + 1) return {status: 'invalid-transition'};
    const current = read();
    if (current.status !== 'ok' && current.status !== 'missing') return current;
    if (current.profile.revision !== priorRevision) return {status: 'stale'};
    if (!legalTransition(current.profile, next)) return {status: 'invalid-transition'};
    try { storage.setItem(key, JSON.stringify(next)); } catch { return {status: 'unavailable'}; }
    return {status: 'saved', profile: next};
  };
  return Object.freeze({key, read, commit});
}
