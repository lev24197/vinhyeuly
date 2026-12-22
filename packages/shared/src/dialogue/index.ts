export const DIALOGUE_MODULE_VERSION = 1 as const;

export * from './types.js';
export { DIALOGUE_SCRIPTS } from './dialogues.js';
export {
  PINYIN_TYPING_RULES,
  TONE_NUMBER_DRILLS,
  IME_SIMULATE_ITEMS,
  UMLAUT_CHALLENGE_ITEMS,
} from './typingData.js';
export {
  normalizeTypingInput,
  evaluateToneNumberTyping,
  evaluateImeQuery,
  evaluateImeSelection,
  evaluateUmlautTyping,
  getDialogueById,
  extractDialogueGrammarIds,
} from './evaluators.js';
