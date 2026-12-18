import { ArenaGraphicsUnavailable, startupFailure } from "./startup-error.js";
import a from "./art/roster-a.webp";
import b from "./art/roster-b.webp";
import {loadCoats} from "./atelier.js";
loadCoats([a,b].map(path=>path.startsWith("./assets/") ? path+location.search : path)).then(
 () => import("./app.js").catch(error => startupFailure(error instanceof ArenaGraphicsUnavailable ? "graphics" : "unknown")),
 () => startupFailure("assets"),
);
