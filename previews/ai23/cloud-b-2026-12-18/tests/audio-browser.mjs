// node tests/audio-browser.mjs — render the actual Web Audio graph without touching speakers.
// Simulate the transport and the stored preferences, not the synthesis nodes or compressor.
import { chromium } from "playwright-core";
import { build } from "esbuild";
import assert from "node:assert/strict";

const { outputFiles } = await build({
  entryPoints: ["src/audio.js"], bundle: true, globalName: "gameAudio",
  format: "iife", write: false, target: "es2021",
});
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }),
  headless: true, args: ["--mute-audio", "--disable-background-networking"],
});
try {
  const page = await browser.newPage();
  const report = await page.evaluate(async (source) => {
    const load = new Function("window", "document", "localStorage", "setInterval",
      source + "\nreturn gameAudio;");
    const rate = 32000;
    async function render({ map = 5, hazard, tick = 145, clock = 3400, music = 0, effects = 85,
      muted = false, hidden = false, reduced = false, mono = false, restore = false,
      suspended = false, beat = false, blocked = false, ...fields } = {}) {
      const ctx = new OfflineAudioContext(2, rate * 2.6, rate);
      // OfflineAudioContext is suspended until startRendering; schedule like a live context.
      Object.defineProperty(ctx, "state", { value: suspended ? "suspended" : "running" });
      if (mono) Object.defineProperty(ctx, "createStereoPanner", { value: undefined });
      const win = {
        AudioContext: function () {
          if (blocked) throw new Error("blocked");
          return ctx;
        },
        matchMedia: () => ({ matches: reduced }),
      };
      const doc = { hidden, addEventListener() {} };
      const values = { "paw.music": music, "paw.effects": effects, "paw.sound": muted ? "0" : "1" };
      const storage = { getItem: k => values[k] ?? null, setItem: (k, n) => values[k] = n };
      let nextBeat;
      const bus = load(win, doc, storage, fn => { nextBeat = fn; });
      bus.unlock();
      const scene = { map, hazard, phase: "fight", tick, round: 1, clock,
        p: [{ hp: 100, x: 0, y: 0, ...fields }] };
      bus.musicScene(scene);
      if (beat) nextBeat();
      if (restore) {
        if (muted) bus.toggle();
        if (!effects) bus.volume("effects", 85);
        doc.hidden = false;
        bus.musicScene({ ...scene, tick: tick + 1 });
      }
      const output = await ctx.startRendering();
      const l = output.getChannelData(0), r = output.getChannelData(1);
      let peak = 0, side = 0, tail = 0, early = 0, late = 0;
      for (let i = 0; i < l.length; i++) {
        peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
        side = Math.max(side, Math.abs(l[i] - r[i]));
        if (i > rate * 1.85) tail = Math.max(tail, Math.abs(l[i]));
        if (i < rate * .23) early += l[i] ** 2 - r[i] ** 2;
        if (i > rate * .48) late += l[i] ** 2 - r[i] ** 2;
      }
      return { peak, side, tail, early, late };
    }
    const cases = {
      ice: {hazard:"ice", slide:.1}, boost: {hazard:"boost"}, warning: {hazard:"lava"},
      eruption: {hazard:"lava", tick:210}, east: {hazard:"wind", tick:20},
      west: {hazard:"wind"}, bounce: {hazard:"bounce", bounced:true},
      lowgrav: {hazard:"lowgrav", y:1}, updraft: {hazard:"updraft", y:1},
      buff: {hazard:"buff", tick:360}, spotlight: {hazard:"finale", clock:899},
    };
    const cues = {};
    for (const [name, config] of Object.entries(cases)) {
      if (name === "spotlight") config.tick = 2701;
      cues[name] = await render(config);
    }
    const venues = [];
    for (let map = 0; map < 12; map++)
      venues.push(await render({map, music:64, effects:0, beat:true}));
    const quiet = [];
    for (const options of [{hidden:true, restore:true}, {muted:true, restore:true},
      {effects:0, restore:true}, {suspended:true}, {blocked:true}, {muted:true, music:64, beat:true},
      {music:0, effects:0, beat:true}])
      quiet.push((await render({hazard:"lava", ...options})).peak);
    const reduced = await render({hazard:"wind", reduced:true});
    const mono = await render({hazard:"wind", mono:true});
    const half = await render({hazard:"bounce", bounced:true, effects:42.5});
    return {cues, venues, quiet, reduced, mono, half};
  }, outputFiles[0].text);
  const {cues, venues, quiet, reduced, mono, half} = report;
  for (const [name, result] of Object.entries({...cues, ...venues})) {
    assert.ok(result.peak > .001 && result.peak < 1, name + " silent or clipped");
  }
  for (const [name, result] of Object.entries(cues)) assert.equal(result.tail, 0, name);
  assert.ok(venues[2].tail > 0, "the receding surf was truncated");
  assert.ok(cues.east.early > 0 && cues.east.late < 0);
  assert.ok(cues.west.early < 0 && cues.west.late > 0);
  for (const p of quiet) assert.equal(p, 0);
  for (const fallback of [mono, reduced]) {
    assert.ok(fallback.peak > 0);
    assert.equal(fallback.side, 0);
  }
  assert.ok(Math.abs(half.peak / cues.bounce.peak - .5) < .01);
  console.log("Web Audio OK:", venues.length, "venues,", Object.keys(cues).length,
    "cues,", quiet.length, "muted/blocked cases, stereo, reduced motion, faders, tails");
} finally {
  await browser.close();
}
