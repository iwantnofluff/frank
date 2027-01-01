import darkMode from "./scripts/css/dark-mode.mjs";
import displaySize from "./scripts/css/display-size.mjs";
import { LARGER_SIZES } from "./lib/display-sizes.mjs";

// Two steps of Frank's own: globals.css gets its dark colours
// (scripts/css/dark-mode.mjs), and every size in it follows the person's
// display size (scripts/css/display-size.mjs).
const config = { plugins: [darkMode(), displaySize(LARGER_SIZES)] };

export default config;
