import React, { useEffect, useState } from 'react';
import { Mic, Play, Square, Volume2 } from 'lucide-react';
import { scoreSingleTone } from '@mandarin-studio/shared/audio';
import { MINIMAL_PAIR_PACKS } from '@mandarin-studio/shared/pinyin';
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
import { MouthDiagramSvg } from '../pinyin/MouthDiagramSvg';

interface ConsonantTrapsDrillProps {
  onRecordToneResult?: (res: {
    tone: 1 | 2 | 3 | 4 | 5;
    pairKey?: string;
    score: number;
    trapId?: string;
  }) => void;
}

export const ConsonantTrapsDrill: React.FC<ConsonantTrapsDrillProps> = ({
  onRecordToneResult,
}) => {
  const [packIdx, setPackIdx] = useState(0);
  const [itemIdx, setItemIdx] = useState(0);
  const [targetSide, setTargetSide] = useState<'a' | 'b'>('a');
  const [sttListening, setSttListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [sttResult, setSttResult] = useState<MandarinSpeechEvaluation | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordedBuffer, setRecordedBuffer] = useState<AudioBuffer | null>(null);
  const [pitchScore, setPitchScore] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [speakingText, setSpeakingText] = useState<string | null>(() => getCurrentSpeakingText());
  const [activeAudioKey, setActiveAudioKey] = useState<string | null>(null);

  const sttSupport = getSpeechRecognitionSupport();

  useEffect(() => {
    const unsub = subscribeSpeechState((text) => {
      setSpeakingText(text);
      if (!text) setActiveAudioKey(null);
    });
    return () => {
      unsub();
      stopSpeaking();
      stopSpeechRecognition();
      stopRecordedAudioPlayback();
      void stopPitchCapture();
    };
  }, []);

  const pack = MINIMAL_PAIR_PACKS[packIdx];
  const pair = pack.items[itemIdx % pack.items.length];
  const targetItem = targetSide === 'a' ? pair.a : pair.b;

  const handleSpeakTarget = (side: 'a' | 'b', slow = false) => {
    const item = side === 'a' ? pair.a : pair.b;
    setActiveAudioKey(`${side}-${slow ? 'slow' : 'normal'}`);
    speakMandarin(item.hanzi, { slow, fallbackTones: [{ tone: item.tone }] });
  };

  const handleRunSttCheck = async () => {
    setStatusMsg(null);
    setSttResult(null);
    setInterimText('');
    stopSpeaking();
    stopRecordedAudioPlayback();

    if (sttListening) {
      stopSpeechRecognition();
      setSttListening(false);
      return;
    }

    setSttListening(true);
    const evalRes = await recognizeAndEvaluateMandarin(targetItem.hanzi, targetItem.marked, {
      onInterim: (t) => setInterimText(t),
      pitchScore,
    });
    setSttListening(false);
    setSttResult(evalRes);

    if (evalRes.ok && evalRes.matchResult) {
      onRecordToneResult?.({
        tone: targetItem.tone,
        score: evalRes.blendedScore,
        trapId: pack.id,
      });
      if (evalRes.blendedScore >= 80) soundManager.playCorrect();
      else soundManager.playWrong();
    }
  };

  const handleToggleUniversalRecord = async () => {
    setStatusMsg(null);
    stopSpeaking();
    stopSpeechRecognition();
    setSttListening(false);

    if (isRecording) {
      const session = await stopPitchCapture();
      setIsRecording(false);
      setRecordedBuffer(session.audioBuffer);
      const baseline = loadSpeakerBaseline();
      const scored = scoreSingleTone(session.frames, targetItem.tone, {
        baseline: baseline.calibrated ? baseline : undefined,
      });
      if (scored.enoughSpeech) {
        setPitchScore(scored.score);
        onRecordToneResult?.({
          tone: targetItem.tone,
          score: scored.score,
          trapId: pack.id,
        });
        setStatusMsg(`Thanh điệu: ${scored.score}% — ${scored.confusionDiagnosticVi ?? scored.coachingTipVi}`);
      } else {
        setStatusMsg(scored.coachingTipVi);
      }
      return;
    }

    setRecordedBuffer(null);
    setPitchScore(null);
    const started = await startPitchCapture({
      maxDurationMs: 4000,
      onAutoStop: (session) => {
        setIsRecording(false);
        setRecordedBuffer(session.audioBuffer);
        const baseline = loadSpeakerBaseline();
        const scored = scoreSingleTone(session.frames, targetItem.tone, {
          baseline: baseline.calibrated ? baseline : undefined,
        });
        if (scored.enoughSpeech) {
          setPitchScore(scored.score);
          onRecordToneResult?.({
            tone: targetItem.tone,
            score: scored.score,
            trapId: pack.id,
          });
          setStatusMsg(`Thanh điệu: ${scored.score}% — ${scored.confusionDiagnosticVi ?? scored.coachingTipVi}`);
        }
      },
      onError: (msg) => {
        setStatusMsg(msg);
        setIsRecording(false);
      },
    });
    if (started) setIsRecording(true);
  };

  return (
    <div className="space-y-4">
      {/* 10 Pack Selector Pills */}
      <div className="studio-card rounded-2xl p-3.5">
        <div className="text-xs font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
          10 Cặp âm "bẫy" người Việt hay phát âm nhầm nhất:
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {MINIMAL_PAIR_PACKS.map((p, idx) => {
            const active = idx === packIdx;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPackIdx(idx);
                  setItemIdx(0);
                  setTargetSide('a');
                  setSttResult(null);
                  setRecordedBuffer(null);
                  setPitchScore(null);
                  setStatusMsg(null);
                }}
                className="studio-press min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
                  borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                }}
              >
                {p.pairLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Pack Contrast + Practice Card */}
      <div className="studio-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
              {pack.pairLabel} — {pack.vietTrapTitle}
            </h3>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
              {pack.mouthContrastVi}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setItemIdx((n) => (n + 1) % pack.items.length);
              setSttResult(null);
              setPitchScore(null);
              setRecordedBuffer(null);
            }}
            className="min-h-[42px] rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-ink)',
            }}
          >
            Cặp ví dụ {(itemIdx % pack.items.length) + 1}/{pack.items.length} →
          </button>
        </div>

        {/* Side-by-side A vs B Mouth & Audio Cards */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(['a', 'b'] as const).map((side) => {
            const item = side === 'a' ? pair.a : pair.b;
            const pose = side === 'a' ? pack.mouthPoseA : pack.mouthPoseB;
            const isTarget = targetSide === side;
            const isAspirated = side === 'b' && pack.category === 'aspiration';

            return (
              <div
                key={side}
                className="rounded-2xl border p-3.5 transition-colors"
                style={{
                  backgroundColor: isTarget ? 'var(--theme-accent-soft)' : 'var(--theme-surface-subtle)',
                  borderColor: isTarget ? 'var(--theme-accent)' : 'var(--theme-border)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTargetSide(side);
                      setSttResult(null);
                      setPitchScore(null);
                    }}
                    className="text-left"
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="font-hanzi text-3xl" style={{ color: 'var(--theme-ink)' }}>
                        {item.hanzi}
                      </span>
                      <span className={`text-xl font-bold tone-color-${item.tone}`}>
                        {item.marked}
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold" style={{ color: isTarget ? 'var(--theme-accent)' : 'var(--theme-muted-ink)' }}>
                      {isTarget ? 'Đang chọn để nói kiểm tra' : 'Chạm để chọn làm mục tiêu'}
                    </div>
                  </button>

                  <div className="flex flex-wrap gap-1.5">
                    {(() => {
                      const isNormalSpeaking =
                        speakingText === item.hanzi && activeAudioKey === `${side}-normal`;
                      const isSlowSpeaking =
                        speakingText === item.hanzi && activeAudioKey === `${side}-slow`;
                      return (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSpeakTarget(side, false)}
                            aria-pressed={isNormalSpeaking}
                            aria-label={`Nghe ${item.marked}`}
                            className="studio-press min-w-[44px] min-h-[42px] inline-flex items-center justify-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
                            style={{
                              backgroundColor: isNormalSpeaking
                                ? 'var(--theme-accent-soft)'
                                : 'var(--theme-surface)',
                              borderColor: isNormalSpeaking
                                ? 'var(--theme-accent)'
                                : 'var(--theme-border)',
                              color: isNormalSpeaking ? 'var(--theme-accent)' : 'var(--theme-ink)',
                            }}
                          >
                            <Volume2
                              size={14}
                              className={isNormalSpeaking ? 'animate-pulse shrink-0' : 'shrink-0'}
                            />
                            <span className="inline-grid place-items-center whitespace-nowrap">
                              <span
                                className={`col-start-1 row-start-1 ${isNormalSpeaking ? 'invisible' : ''}`}
                              >
                                Nghe
                              </span>
                              <span
                                className={`col-start-1 row-start-1 ${isNormalSpeaking ? '' : 'invisible'}`}
                              >
                                Đang đọc…
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSpeakTarget(side, true)}
                            aria-pressed={isSlowSpeaking}
                            aria-label={`Nghe chậm ${item.marked}`}
                            className="studio-press min-h-[42px] inline-flex items-center justify-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer"
                            style={{
                              backgroundColor: isSlowSpeaking
                                ? 'var(--theme-accent-soft)'
                                : 'var(--theme-surface)',
                              borderColor: isSlowSpeaking
                                ? 'var(--theme-accent)'
                                : 'var(--theme-border)',
                              color: isSlowSpeaking ? 'var(--theme-accent)' : 'var(--theme-ink)',
                            }}
                          >
                            <Volume2
                              size={13}
                              className={isSlowSpeaking ? 'animate-pulse shrink-0' : 'shrink-0'}
                            />
                            <span className="inline-grid place-items-center whitespace-nowrap">
                              <span
                                className={`col-start-1 row-start-1 ${isSlowSpeaking ? 'invisible' : ''}`}
                              >
                                Nghe chậm
                              </span>
                              <span
                                className={`col-start-1 row-start-1 ${isSlowSpeaking ? '' : 'invisible'}`}
                              >
                                Đang đọc…
                              </span>
                            </span>
                          </button>
                        </>
                      );
                    })()}
                  </div>
                </div>

                <div className="mt-2.5">
                  <MouthDiagramSvg
                    pose={pose}
                    aspirated={isAspirated}
                    compact
                    label={`Âm ${side.toUpperCase()}: ${item.marked}`}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div
          className="mt-3 rounded-xl border px-3 py-2 text-xs"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
            color: 'var(--theme-ink)',
          }}
        >
          <strong>Điểm phân biệt: </strong>
          {pair.tipVi}
        </div>

        {/* Speaking Action Buttons (Strictly mutually exclusive!) */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          {sttSupport.supported && (
            <button
              type="button"
              disabled={isRecording}
              onClick={() => void handleRunSttCheck()}
              className="studio-press min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-50 cursor-pointer"
              style={{
                backgroundColor: sttListening ? 'var(--theme-seal-bg)' : 'var(--theme-accent)',
                color: sttListening ? 'var(--theme-seal-ink)' : 'var(--theme-accent-ink)',
              }}
            >
              {sttListening ? <Square size={14} /> : <Mic size={14} />}
              {sttListening
                ? 'Đang nghe phụ âm...'
                : `Đọc "${targetItem.marked}" — Kiểm tra lỗi phụ âm`}
            </button>
          )}

          <button
            type="button"
            disabled={sttListening}
            onClick={() => void handleToggleUniversalRecord()}
            className="studio-press min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            style={{
              backgroundColor: isRecording ? 'var(--theme-seal-bg)' : 'var(--theme-surface-subtle)',
              borderColor: isRecording ? 'var(--theme-seal-bg)' : 'var(--theme-border)',
              color: isRecording ? 'var(--theme-seal-ink)' : 'var(--theme-ink)',
            }}
          >
            {isRecording ? <Square size={14} /> : <Mic size={14} />}
            {isRecording ? 'Dừng ghi âm' : 'Ghi âm & Chấm thanh %'}
          </button>

          {recordedBuffer && (
            <button
              type="button"
              onClick={() => playRecordedAudioBuffer(recordedBuffer)}
              className="studio-press min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold cursor-pointer"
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

        {!sttSupport.supported && (
          <p className="mt-2 text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
            {sttSupport.reasonVi}
          </p>
        )}

        {interimText && sttListening && (
          <div className="mt-2 text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
            Đang nghe: <span className="font-hanzi font-semibold">{interimText}</span>
          </div>
        )}

        {statusMsg && (
          <div
            className="mt-2.5 rounded-xl border px-3 py-2 text-xs font-medium"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-ink)',
            }}
          >
            {statusMsg}
          </div>
        )}

        {sttResult && (
          <div
            className="animate-pop-in mt-3 rounded-xl border p-3 text-xs"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor:
                sttResult.ok && sttResult.blendedScore >= 80
                  ? 'var(--theme-success)'
                  : 'var(--theme-accent)',
            }}
          >
            {sttResult.ok && sttResult.matchResult ? (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                  <span style={{ color: 'var(--theme-ink)' }}>
                    Máy nghe thấy:{' '}
                    <span className="font-hanzi text-base">{sttResult.rawTranscript}</span>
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
                    Độ khớp: {sttResult.blendedScore}%
                  </span>
                </div>
                <p style={{ color: 'var(--theme-muted-ink)' }}>{sttResult.messageVi}</p>
                {sttResult.matchResult.traps.map((t) => (
                  <div
                    key={t.trapId}
                    className="rounded-lg border px-2.5 py-1.5 font-medium"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-accent)',
                      color: 'var(--theme-accent)',
                    }}
                  >
                    Phát hiện bẫy {t.pairLabel}: {t.tipVi}
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--theme-ink)' }}>{sttResult.messageVi}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
