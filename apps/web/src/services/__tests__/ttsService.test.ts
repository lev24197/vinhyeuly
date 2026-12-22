import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getCurrentSpeakingText,
  speakMandarin,
  stopSpeaking,
  subscribeSpeechState,
} from '../ttsService';

class MockUtterance {
  text: string;
  lang = '';
  rate = 1;
  pitch = 1;
  volume = 1;
  voice: SpeechSynthesisVoice | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

describe('ttsService reactive speech state (subscribeSpeechState & getCurrentSpeakingText)', () => {
  let spokenUtterances: MockUtterance[] = [];

  beforeEach(() => {
    vi.useFakeTimers();
    spokenUtterances = [];
    const mockVoice = {
      lang: 'zh-CN',
      name: 'Tingting',
      localService: true,
      default: false,
      voiceURI: 'tingting',
    } as SpeechSynthesisVoice;

    const mockSynth = {
      speaking: false,
      pending: false,
      getVoices: () => [mockVoice],
      addEventListener: () => {},
      cancel: () => {
        mockSynth.speaking = false;
      },
      speak: (u: MockUtterance) => {
        mockSynth.speaking = true;
        spokenUtterances.push(u);
      },
    };

    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance);
    vi.stubGlobal('window', {
      speechSynthesis: mockSynth,
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      setInterval: globalThis.setInterval.bind(globalThis),
      clearInterval: globalThis.clearInterval.bind(globalThis),
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true,
    });
    stopSpeaking();
  });

  afterEach(() => {
    stopSpeaking();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('notifies subscribers on speak start, clears cleanly on onend/onerror/stopSpeaking, and never sticks past watchdog', () => {
    const events: Array<string | null> = [];
    const unsub = subscribeSpeechState((text) => events.push(text));

    expect(getCurrentSpeakingText()).toBeNull();
    expect(events).toEqual([null]);

    // 1. Start speaking -> immediately active, clears on onend
    speakMandarin('你好');
    expect(getCurrentSpeakingText()).toBe('你好');
    expect(spokenUtterances.length).toBe(1);
    spokenUtterances[0].onstart?.();
    spokenUtterances[0].onend?.();
    expect(getCurrentSpeakingText()).toBeNull();

    // 2. Rapid interrupt while synth.speaking is still true -> immediate active text & 35ms Safari debounce
    speakMandarin('谢谢');
    expect(getCurrentSpeakingText()).toBe('谢谢');
    vi.advanceTimersByTime(40);
    expect(spokenUtterances.length).toBe(2);
    spokenUtterances[1].onerror?.();
    expect(getCurrentSpeakingText()).toBeNull();

    // 3. Start speaking -> clears cleanly on stopSpeaking()
    speakMandarin('再见');
    vi.advanceTimersByTime(40);
    expect(getCurrentSpeakingText()).toBe('再见');
    stopSpeaking();
    expect(getCurrentSpeakingText()).toBeNull();

    // 4. Never sticks if browser drops onend (auto-clears via watchdog/safety timer)
    speakMandarin('没关系');
    vi.advanceTimersByTime(40);
    expect(getCurrentSpeakingText()).toBe('没关系');
    vi.advanceTimersByTime(10000);
    expect(getCurrentSpeakingText()).toBeNull();

    unsub();
    expect(events).toContain('你好');
    expect(events).toContain('谢谢');
    expect(events[events.length - 1]).toBeNull();
  });
});
