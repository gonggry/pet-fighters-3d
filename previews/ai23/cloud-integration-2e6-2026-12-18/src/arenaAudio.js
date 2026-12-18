// Read the same simulation snapshot as the HUD. No timers or changes to replay state.
const sliding = p => Math.abs(p.x) < 3.8 && !p.y && Math.abs(p.slide) > .017;
const bounced = p => p.bounced;
const floating = p => p.y > 0 && Math.abs(p.x) < 4.8;
const rising = p => p.y > 0 && Math.abs(p.x) < 1.8;
const contacts = { __proto__: null, ice: sliding, bounce: bounced, lowgrav: floating, updraft: rising };

function windowCue({ hazard, tick, clock }) {
  switch (hazard) {
    case "lava": {
      const phase = tick % 300;
      if (phase >= 145 && phase < 210) return "warning";
      if (phase >= 210 && phase < 270) return "eruption";
      break;
    }
    case "boost": if (tick % 240 < 150) return "boost"; break;
    case "buff": if (tick % 360 < 90) return "buff"; break;
    case "finale": if (clock < 900) return "spotlight"; break;
    case "wind": {
      // Begin the swell as the gust builds, not at the quiet direction change.
      const phase = tick % 240;
      if (phase >= 20 && phase < 100) return "east";
      if (phase >= 140 && phase < 220) return "west";
    }
  }
  return null;
}

export function arenaCues() {
  let arena, round, last, previous, mask, nextContact;
  return (g) => {
    if (!g?.hazard || g.phase !== "fight" || g.drill) {
      arena = null;
      return null;
    }
    if (arena !== g.hazard || round !== g.round) {
      arena = g.hazard;
      round = g.round;
      last = -1;
      previous = null;
      mask = nextContact = 0;
    }
    // Paused frames, hit stops displaying the same tick, stale network snapshots.
    if (g.tick <= last) return null;
    last = g.tick;
    const active = contacts[arena];
    if (active) {
      let now = 0;
      for (let i = 0; i < g.p.length; i++) {
        if (g.p[i].hp > 0 && active(g.p[i])) now |= 1 << i;
      }
      const entered = now & ~mask;
      mask = now;
      // Coalesce simultaneous landings, but a second player can still trigger a cue.
      if (!entered || last < nextContact) return null;
      nextContact = last + (arena === "bounce" ? 7 : 18);
      return arena;
    }
    const current = windowCue(g);
    if (current === previous) return null;
    previous = current;
    return current;
  };
}

// The effects fader owns all tactical cues, including the warning before lava damage.
export function playHazard(cue, tone, noise) {
  switch (cue) {
    case "warning":
      tone(436, 493, .19, .094, "triangle");
      tone(585, 660, .24, .097, "triangle", .16);
      noise(140, 570, .53, .12, 0, .16);
      break;
    case "eruption":
      tone(145, 42, .48, .19);
      noise(330, 1780, .5, .25, 0, .046);
      noise(1740, 330, .56, .115, .15, .06);
      break;
    case "boost":
      tone(172, 685, .22, .089, "triangle");
      noise(510, 2680, .27, .13, 0, .068);
      break;
    case "buff":
      for (const [i, n] of [659, 988, 1318].entries())
        tone(n, n, .43, .064, "sine", i * .085);
      break;
    case "spotlight":
      tone(147, 147, .59, .119, "triangle");
      tone(440, 440, .53, .087, "sine", .04);
      tone(588, 588, .47, .072, "sine", .14);
      break;
    case "east": case "west":
      noise(270, 1460, .96, .112, 0, .32, cue === "east" ? .55 : -.55);
      break;
    case "ice":
      noise(3810, 1370, .27, .102, 0, .022);
      tone(1870, 1380, .14, .024, "sine", .045);
      break;
    case "bounce":
      tone(193, 765, .19, .135, "triangle");
      tone(620, 399, .18, .068, "sine", .09);
      break;
    case "lowgrav":
      tone(262, 470, .23, .079);
      tone(376, 586, .18, .05, "sine", .084);
      break;
    case "updraft":
      noise(380, 2260, .55, .136, 0, .095);
      tone(522, 784, .35, .041, "sine", .07);
  }
}
