export const RESOURCES_MODULE_VERSION = 1 as const;

export * from './types.js';
export {
  CHEAT_SHEETS,
  getCheatSheetById,
  cheatSheetToMarkdown,
} from './cheatSheets.js';
export {
  STUDY_GUIDES,
  WORKSHEET_PRESETS,
  getStudyGuideById,
  getWorksheetPresetById,
} from './guides.js';
