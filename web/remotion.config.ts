// Remotion CLI config for `npm run video`. Remotion's webpack handles the
// plain CSS imports (Astryx reset, components and theme) and font files out
// of the box, so nothing else is needed here.
import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
