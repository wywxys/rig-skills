export {
    cleanPlatforms,
    getPlatformAdapter,
    hasBuiltinSkill,
    injectBuiltinSkill,
    syncToPlatforms,
} from "./platform.ts";
export type { PlatformAdapter } from "./platform.ts";
export { detectCurrentPlatform, formatPlatformName } from "./detect.ts";
export type { DetectedPlatform } from "./detect.ts";
