import {CHARM, beginAdventureAttempt, settleAdventure, useAdventureSkill} from './index.mjs';

const whitelists = {
  step: ['attempt','attemptId','expectedTick','kind','mask','origin','stageId'],
  'use-skill': ['action','attempt','attemptId','expectedTick','kind','origin','stageId'],
};
const whole = (n) => Number.isSafeInteger(n) && n >= 0;
const maskRange = (mask) => whole(mask) && mask <= 511;
const syncReply = (result) => result && typeof result === 'object' && typeof result.then !== 'function';
const sameActorBoundary = (state, active) => state?.version === 1 && state.levelId === active.stageId &&
  state.attempt === active.attempt && whole(state.tick) && state.players?.length === 1 && state.players[0]?.seat === 0;

// An opt-in, local-only entry adapter. No browser/storage/network imports. Pair with the Level-1
// reducer and local-effect authority; the latter is the only function that writes the live HP.
// The original game, matchmaking and SYNC handlers never instantiate this adapter.
export function createLocalProgressionRun({profile, source, level, stepLevel, applyLocalAdventureHeal} = {}) {
  let active = beginAdventureAttempt(profile, source);
  if (!active || !sameActorBoundary(level, active) || level.status !== 'playing' || level.tick !== 0 ||
      typeof stepLevel !== 'function' || typeof applyLocalAdventureHeal !== 'function') return null;
  let progression = structuredClone(profile), busy = false, fault = false;
  const context = () => ({attemptId: active.attemptId, attempt: active.attempt,
    stageId: active.stageId, expectedTick: level.tick});
  const reply = (status) => ({status, events: [], reward: null, activation: null});

  function handleStep(mask) {
    if (level.status !== 'playing' && level.status !== 'defeat') return reply('not-running');
    const events = stepLevel(level, mask);
    if (!Array.isArray(events)) { fault = true; return reply('authority-inconsistent'); }
    if (level.attempt !== active.attempt) {
      const retry = events.find((event) => event?.kind === 'retry' && event.levelId === active.stageId &&
        event.tick === level.tick && event.attempt === active.attempt + 1 && level.attempt === event.attempt);
      const next = retry && beginAdventureAttempt(progression, {...active, attempt: level.attempt});
      if (!next || !sameActorBoundary(level, next) || level.status !== 'playing') {
        fault = true; return reply('authority-inconsistent');
      }
      active = next;
    }
    let reward = null;
    if (level.status === 'cleared') {
      for (const event of events) {
        if (event?.kind !== 'cleared' || event.levelId !== active.stageId || event.tick !== level.tick ||
            event.attempt !== active.attempt) continue;
        // Use only a batch produced synchronously by our bound local stepLevel call,
        // never data passed in a caller's message, snapshot, or Sync packet.
        const result = settleAdventure(progression, active, {attemptId: active.attemptId, event});
        if (result.status === 'unlocked') {
          reward = {item: result.unlocked, priorRevision: progression.revision,
            profile: structuredClone(result.profile), event: {...event}};
          progression = result.profile;
        }
      }
    }
    return {status: 'stepped', events, reward, activation: null};
  }

  function handleSkill(action) {
    if (level.status !== 'playing') return reply('not-running');
    const player = level.players[0];
    const planned = useAdventureSkill(active, {...active, phase: 'fight', action,
      hp: player.hp, maxHp: player.maxHp});
    if (planned.status !== 'used') return reply(planned.status);
    const {attempt, effect} = planned;
    const command = {source:'local-adventure', levelId: active.stageId, tick: level.tick, attempt: active.attempt,
      seat: 0, hp: effect.beforeHp, maxHp: effect.maxHp, amount: effect.amount};
    let result;
    try { result = applyLocalAdventureHeal(level, command); } catch { result = null; }
    if (!syncReply(result) || result.ok !== true) {
      // The expected failure path leaves both live HP and charge alone. If an invalid
      // authority implementation already changed state, stop rather than allow a replay.
      if (level.players[0] !== player || player.hp !== effect.beforeHp) fault = true;
      return reply(fault ? 'authority-inconsistent' : 'authority-rejected');
    }
    if (!sameActorBoundary(level, active) || level.tick !== command.tick || level.players[0] !== player ||
        player.hp !== effect.afterHp || player.maxHp !== effect.maxHp || result.levelId !== command.levelId ||
        result.tick !== command.tick || result.attempt !== command.attempt || result.seat !== command.seat ||
        result.before !== effect.beforeHp || result.after !== effect.afterHp || result.applied !== effect.amount ||
        result.maxHp !== effect.maxHp) {
      fault = true; return reply('authority-inconsistent');
    }
    active = attempt;
    return {status:'applied', events:[], reward:null, activation:{...result}};
  }

  function dispatch(input) {
    if (busy) return reply('busy');
    if (fault) return reply('authority-inconsistent');
    const shape = input && Object.hasOwn(whitelists, input.kind) ? whitelists[input.kind] : null;
    if (!shape || input.origin !== 'local-input' || Object.keys(input).sort().join(',') !== shape.join(',') ||
        !sameActorBoundary(level, active) || input.attemptId !== active.attemptId || input.attempt !== active.attempt ||
        input.stageId !== active.stageId || input.expectedTick !== level.tick) return reply('ineligible');
    if (input.kind === 'step' && !maskRange(input.mask)) return reply('ineligible');
    if (input.kind === 'use-skill' && input.action !== CHARM.skill) return reply('ineligible');
    busy = true;
    try { return input.kind === 'step' ? handleStep(input.mask) : handleSkill(input.action); }
    finally { busy = false; }
  }

  return Object.freeze({context, dispatch, readProgression: () => structuredClone(progression)});
}
