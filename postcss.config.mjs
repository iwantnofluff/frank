import displaySize from "./scripts/css/display-size.mjs";
import { LARGER_SIZES } from "./lib/display-sizes.mjs";

// One step of Frank's own: every size in globals.css follows the person's
// display size (scripts/css/display-size.mjs).
const config = { plugins: [displaySize(LARGER_SIZES)] };

export default config;
