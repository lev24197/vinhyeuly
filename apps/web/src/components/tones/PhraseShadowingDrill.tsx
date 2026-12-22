import React, { useEffect, useMemo, useState } from 'react';
import { Mic, PenTool, Play, Square, Volume2 } from 'lucide-react';
import { scoreTwoSyllablePair, type SyllablePairToneResult } from '@mandarin-studio/shared/audio';
import { applyToneSandhi, SHADOWING_PHRASES } from '@mandarin-studio/shared/pinyin';
import {
  loadSpeakerBaseline,
  playRecordedAudioBuffer,
  startPitchCapture,
  stopPitchCapture,
  stopRecordedAudioPlayback,
} from '../../services/audioCaptureService';
import {
  getSpeechRecognitionSupport,
  recognizeAndEvaluateMandarin,
  stopSpeechRecognition,
  type MandarinSpeechEvaluation,
} from '../../services/speechRecognitionService';
import {
  getCurrentSpeakingText,
  speakMandarin,
  stopSpeaking,
  subscribeSpeechState,
} from '../../services/ttsService';
import { soundManager } from '../../utils/sound';

interface PhraseShadowingDrillProps {
  onRecordToneResult?: (res: {
    tone: 1 | 2 | 3 | 4 | 5;
    pairKey?: string;
    score: number;
    trapId?: string;
  }) => void;
  onJumpToWriting?: (char: string) => void;
}

export const PhraseShadowingDrill: React.FC<PhraseShadowingDrillProps> = ({
  onRecordToneResult,
  onJumpToWriting,
}) => {
  const [stageFilter, setStageFilter] = useState<'all' | 1 | 2 | 3>('all');
  const [selectedId, setSelectedId] = useState<string>(SHADOWING_PHRASES[0].id);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedBuffer, setRecordedBuffer] = useState<AudioBuffer | null>(null);
  const [pitchResult, setPitchResult] = useState<SyllablePairToneResult | null>(null);
  const [sttListening, setSttListening] = useState(false);
  const [sttResult, setSttResult] = useState<MandarinSpeechEvaluation | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [speakingText, setSpeakingText] = useState<string | null>(() => getCurrentSpeakingText());
  const [activeAudioBtn, setActiveAudioBtn] = useState<'normal' | 'slow' | null>(null);

  const sttSupport = getSpeechRecognitionSupport();

  useEffect(() => {
    const unsub = subscribeSpeechState((text) => {
      setSpeakingText(text);
      if (!text) setActiveAudioBtn(null);
    });
    return () => {
      unsub();
      stopSpeaking();
      stopSpeechRecognition();
      stopRecordedAudioPlayback();
      void stopPitchCapture();
    };
  }, []);

  const visibleList = useMemo(() => {
    if (stageFilter === 'all') return SHADOWING_PHRASES;
    return SHADOWING_PHRASES.filter((p) => p.stage === stageFilter);
  }, [stageFilter]);

  const current =
    SHADOWING_PHRASES.find((p) => p.id === selectedId) ?? visibleList[0] ?? SHADOWING_PHRASES[0];
  const sandhiSyllables = useMemo(() => applyToneSandhi(current.syllables), [current]);

  const isPlayingNormal = speakingText === current.hanzi && activeAudioBtn === 'normal';
  const isPlayingSlow = speakingText === current.hanzi && activeAudioBtn === 'slow';

  const handleListen = (slow = false) => {
    setActiveAudioBtn(slow ? 'slow' : 'normal');
    speakMandarin(current.hanzi, {
      slow,
      fallbackTones: sandhiSyllables.map((s) => ({ tone: s.surfaceTone, halfThird: s.halfThird })),
    });
  };

  const handleToggleRecord = async () => {
    setErrorMsg(null);
    stopSpeaking();
    stopSpeechRecognition();
    setSttListening(false);

    if (isRecording) {
      const session = await stopPitchCapture();
      setIsRecording(false);
      setRecordedBuffer(session.audioBuffer);

      // Score first two syllables as rhythm anchor (works cleanly for 2–6 syllable shadowing)
      const baseline = loadSpeakerBaseline();
      const firstTwo = [
        current.syllables[0],
        current.syllables[Math.min(1, current.syllables.length - 1)],
      ] as const;
      const scored = scoreTwoSyllablePair(
        session.frames,
        firstTwo,
        baseline.calibrated ? baseline : undefined
      );
      setPitchResult(scored);
      if (scored.overallScore > 0) {
        onRecordToneResult?.({
          tone: current.syllables[0].tone,
          score: scored.overallScore,
        });
        if (scored.overallScore >= 75) soundManager.playCorrect();
      }
      return;
    }

    setRecordedBuffer(null);
    setPitchResult(null);
    const started = await startPitchCapture({
      maxDurationMs: 6500,
      onAutoStop: (session) => {
        setIsRecording(false);
        setRecordedBuffer(session.audioBuffer);
        const baseline = loadSpeakerBaseline();
        const firstTwo = [
          current.syllables[0],
          current.syllables[Math.min(1, current.syllables.length - 1)],
        ] as const;
        const scored = scoreTwoSyllablePair(
          session.frames,
          firstTwo,
          baseline.calibrated ? baseline : undefined
        );
        setPitchResult(scored);
      },
      onError: (msg) => {
        setErrorMsg(msg);
        setIsRecording(false);
      },
    });
    if (started) setIsRecording(true);
  };

  const handleRunStt = async () => {
    setErrorMsg(null);
    stopSpeaking();
    stopRecordedAudioPlayback();
    if (sttListening) {
      stopSpeechRecognition();
      setSttListening(false);
      return;
    }

    setSttListening(true);
    setSttResult(null);
    const res = await recognizeAndEvaluateMandarin(current.hanzi, current.markedSurface, {
      pitchScore: pitchResult?.overallScore ?? null,
    });
    setSttListening(false);
    setSttResult(res);

    if (res.ok) {
      onRecordToneResult?.({
        tone: current.syllables[0].tone,
        score: res.blendedScore,
      });
      if (res.blendedScore >= 80) soundManager.playCorrect();
      else soundManager.playWrong();
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Phrase List */}
      <div className="studio-card rounded-2xl p-3.5 lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
            20 Câu Tập Đọc Theo Nhịp
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 1, 2, 3] as const).map((st) => {
              const active = stageFilter === st;
              return (
                <button
                  key={String(st)}
                  type="button"
                  onClick={() => setStageFilter(st)}
                  className="studio-press min-h-[42px] rounded-xl border px-3.5 py-1.5 text-sm font-semibold cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
                    borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                    color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                  }}
                >
                  {st === 'all' ? 'Tất cả' : `Bậc ${st}`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-2.5 max-h-72 space-y-1.5 overflow-y-auto pr-1 lg:max-h-[420px]">
          {visibleList.map((item, idx) => {
            const active = item.id === current.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedId(item.id);
                  setPitchResult(null);
                  setSttResult(null);
                  setRecordedBuffer(null);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors"
                style={{
                  backgroundColor: active ? 'var(--theme-accent-soft)' : 'var(--theme-surface-subtle)',
                  borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[11px] font-bold" style={{ color: 'var(--theme-muted-ink)' }}>
                      #{idx + 1}
                    </span>
                    <span className="font-hanzi truncate text-base font-medium" style={{ color: 'var(--theme-ink)' }}>
                      {item.hanzi}
                    </span>
                  </div>
                  <div className="truncate text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                    {item.markedSurface}
                  </div>
                </div>
                {item.sandhiBadges[0] && (
                  <span
                    className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      color: 'var(--theme-accent)',
                    }}
                  >
                    {item.sandhiBadges[0]}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Shadowing Studio */}
      <div className="studio-card rounded-2xl p-4 sm:p-5 lg:col-span-7">
        <div className="flex flex-wrap items-center gap-1.5">
          {current.sandhiBadges.map((badge) => (
            <span
              key={badge}
              className="rounded-lg px-2 py-0.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--theme-accent-soft)',
                color: 'var(--theme-accent)',
              }}
            >
              {badge}
            </span>
          ))}
        </div>

        {/* Syllable-by-syllable visual display */}
        <div
          className="mt-3 rounded-2xl border p-4 text-center"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <div className="flex flex-wrap items-end justify-center gap-3">
            {sandhiSyllables.map((s, idx) => (
              <div key={idx} className="flex flex-col items-center">
                <span className={`text-sm font-bold tone-color-${s.surfaceTone}`}>
                  {s.markedSurface}
                </span>
                <span className="font-hanzi text-3xl sm:text-4xl" style={{ color: 'var(--theme-ink)' }}>
                  {s.hanzi ?? current.hanzi[idx]}
                </span>
                {s.surfaceTone !== s.baseTone && (
                  <span className="text-[10px] line-through" style={{ color: 'var(--theme-muted-ink)' }}>
                    {s.markedBase}
                  </span>
                )}
              </div>
            ))}
          </div>

          <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
            Nhịp điệu: {current.rhythmTipVi}
          </p>
        </div>

        {/* Listen & Record Controls */}
        <div className="mt-3.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleListen(false)}
            aria-pressed={isPlayingNormal}
            className="studio-press min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: isPlayingNormal
                ? 'var(--theme-accent-soft)'
                : 'var(--theme-surface-subtle)',
              borderColor: isPlayingNormal ? 'var(--theme-accent)' : 'var(--theme-border)',
              color: isPlayingNormal ? 'var(--theme-accent)' : 'var(--theme-ink)',
            }}
          >
            <Volume2 size={14} className={isPlayingNormal ? 'animate-pulse shrink-0' : 'shrink-0'} />
            <span className="inline-grid place-items-center whitespace-nowrap">
              <span className={`col-start-1 row-start-1 ${isPlayingNormal ? 'invisible' : ''}`}>
                Nghe mẫu
              </span>
              <span className={`col-start-1 row-start-1 ${isPlayingNormal ? '' : 'invisible'}`}>
                Đang đọc…
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleListen(true)}
            aria-pressed={isPlayingSlow}
            className="studio-press min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: isPlayingSlow
                ? 'var(--theme-accent-soft)'
                : 'var(--theme-surface-subtle)',
              borderColor: isPlayingSlow ? 'var(--theme-accent)' : 'var(--theme-border)',
              color: isPlayingSlow ? 'var(--theme-accent)' : 'var(--theme-ink)',
            }}
          >
            <Volume2 size={14} className={isPlayingSlow ? 'animate-pulse shrink-0' : 'shrink-0'} />
            <span className="inline-grid place-items-center whitespace-nowrap">
              <span className={`col-start-1 row-start-1 ${isPlayingSlow ? 'invisible' : ''}`}>
                Nghe chậm
              </span>
              <span className={`col-start-1 row-start-1 ${isPlayingSlow ? '' : 'invisible'}`}>
                Đang đọc…
              </span>
            </span>
          </button>

          <button
            type="button"
            disabled={sttListening}
            onClick={() => void handleToggleRecord()}
            className="studio-press min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-50 cursor-pointer"
            style={{
              backgroundColor: isRecording ? 'var(--theme-seal-bg)' : 'var(--theme-accent)',
              color: isRecording ? 'var(--theme-seal-ink)' : 'var(--theme-accent-ink)',
            }}
          >
            {isRecording ? <Square size={14} /> : <Mic size={14} />}
            {isRecording ? 'Dừng ghi âm' : 'Ghi âm & Chấm thanh điệu %'}
          </button>

          {sttSupport.supported && (
            <button
              type="button"
              disabled={isRecording}
              onClick={() => void handleRunStt()}
              className="studio-press min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              style={{
                backgroundColor: sttListening ? 'var(--theme-seal-bg)' : 'var(--theme-surface-subtle)',
                borderColor: sttListening ? 'var(--theme-seal-bg)' : 'var(--theme-border)',
                color: sttListening ? 'var(--theme-seal-ink)' : 'var(--theme-ink)',
              }}
            >
              {sttListening ? <Square size={14} /> : <Mic size={14} />}
              {sttListening ? 'Đang chấm câu...' : 'Chấm phát âm cả câu'}
            </button>
          )}

          {recordedBuffer && (
            <button
              type="button"
              onClick={() => playRecordedAudioBuffer(recordedBuffer)}
              className="studio-press min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-ink)',
              }}
            >
              <Play size={14} />
              Nghe lại giọng bạn
            </button>
          )}
        </div>

        {errorMsg && (
          <div
            role="status"
            className="mt-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold leading-relaxed"
            style={{
              backgroundColor: 'var(--theme-warning-soft)',
              borderColor: 'var(--theme-warning)',
              color: 'var(--theme-warning)',
            }}
          >
            {errorMsg}
          </div>
        )}

        {/* Score Readout */}
        {(pitchResult || sttResult) && (
          <div
            className="animate-pop-in mt-3.5 space-y-2 rounded-xl border p-3.5 text-xs"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
            }}
          >
            {pitchResult && (
              <div className="flex items-center justify-between font-bold">
                <span style={{ color: 'var(--theme-ink)' }}>Độ khớp nhịp cao độ đầu câu:</span>
                <span
                  className="tabular-nums"
                  style={{
                    color:
                      pitchResult.overallScore >= 75
                        ? 'var(--theme-success)'
                        : 'var(--theme-accent)',
                  }}
                >
                  {pitchResult.overallScore}% (Hạng {pitchResult.grade})
                </span>
              </div>
            )}
            {sttResult && (
              <div className="space-y-1">
                {sttResult.ok ? (
                  <>
                    <div className="flex items-center justify-between font-bold">
                      <span style={{ color: 'var(--theme-ink)' }}>
                        Nhận diện câu:{' '}
                        <span className="font-hanzi text-sm">{sttResult.rawTranscript}</span>
                      </span>
                      <span
                        className="tabular-nums"
                        style={{
                          color:
                            sttResult.blendedScore >= 80
                              ? 'var(--theme-success)'
                              : 'var(--theme-accent)',
                        }}
                      >
                        {sttResult.blendedScore}%
                      </span>
                    </div>
                    <p style={{ color: 'var(--theme-muted-ink)' }}>{sttResult.messageVi}</p>
                  </>
                ) : (
                  <p style={{ color: 'var(--theme-muted-ink)' }}>{sttResult.messageVi}</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Quick Jump to Writing for any character in the phrase */}
        {onJumpToWriting && (
          <div className="mt-4 border-t pt-3" style={{ borderColor: 'var(--theme-border)' }}>
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
              <PenTool size={12} />
              Chạm chữ Hán để mở ngay bên Tập viết chữ %:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Array.from(new Set(current.hanzi.split(''))).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => onJumpToWriting(ch)}
                  className="studio-press font-hanzi min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border px-2.5 py-1 text-base transition-colors cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: 'var(--theme-border)',
                    color: 'var(--theme-ink)',
                  }}
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
