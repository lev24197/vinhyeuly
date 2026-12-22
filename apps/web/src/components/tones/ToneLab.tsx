import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Mic,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Volume2,
  Waves,
} from 'lucide-react';
import {
  estimateBaselineFromFrames,
  getToneTemplate,
  scoreSingleTone,
  type PitchFrame,
  type SpeakerBaseline,
  type ToneEvaluationResult,
} from '@mandarin-studio/shared/audio';
import {
  applyToneMark,
  SYLLABLE_SAMPLE_HANZI,
  type MandarinTone,
} from '@mandarin-studio/shared/pinyin';
import {
  loadSpeakerBaseline,
  playRecordedAudioBuffer,
  resetSpeakerBaseline,
  saveSpeakerBaseline,
  startPitchCapture,
  stopPitchCapture,
  stopRecordedAudioPlayback,
} from '../../services/audioCaptureService';
import {
  getCurrentSpeakingText,
  playSyntheticToneGlide,
  speakMandarin,
  stopSpeaking,
  subscribeSpeechState,
} from '../../services/ttsService';
import { soundManager } from '../../utils/sound';
import { PitchCanvas } from './PitchCanvas';

interface ToneLabProps {
  initialSyllable?: string;
  initialTone?: MandarinTone;
  onRecordToneResult?: (res: {
    tone: 1 | 2 | 3 | 4 | 5;
    pairKey?: string;
    score: number;
    trapId?: string;
  }) => void;
}

const PRACTICE_SYLLABLES = ['ma', 'ba', 'da', 'shi', 'zhi', 'ju', 'lü', 'hao', 'tian'] as const;

const TONE_META: Record<
  MandarinTone,
  { name: string; contourLabel: string; shortLabel: string; hintVi: string }
> = {
  1: { name: 'Thanh 1', contourLabel: 'Nghe ngang cao', shortLabel: 'Ngang cao', hintVi: 'Giữ giọng cao đều, phẳng như hát một nốt kéo dài.' },
  2: { name: 'Thanh 2', contourLabel: 'Đi lên', shortLabel: 'Đi lên', hintVi: 'Bắt đầu tầm giữa rồi kéo vút lên cao như hỏi "hả?".' },
  3: { name: 'Thanh 3', contourLabel: 'Xuống rồi lên', shortLabel: 'Xuống-lên', hintVi: 'Hạ thật trầm xuống đáy rồi mới nhấc nhẹ lên.' },
  4: { name: 'Thanh 4', contourLabel: 'Dứt mạnh xuống', shortLabel: 'Rơi mạnh', hintVi: 'Bắt đầu thật cao rồi hạ dứt khoát rơi xuống đáy.' },
  5: { name: 'Thanh nhẹ', contourLabel: 'Ngắn nhẹ', shortLabel: 'Nhẹ', hintVi: 'Đọc thật ngắn, thả lỏng, không nhấn giọng.' },
};

export const ToneLab: React.FC<ToneLabProps> = ({
  initialSyllable,
  initialTone,
  onRecordToneResult,
}) => {
  const [syllable, setSyllable] = useState<string>(initialSyllable || 'ma');
  const [tone, setTone] = useState<MandarinTone>(initialTone ?? 1);
  const [baseline, setBaseline] = useState<SpeakerBaseline>(() => loadSpeakerBaseline());
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [livePoints, setLivePoints] = useState<{ t: number; chao: number }[]>([]);
  const [liveLevel, setLiveLevel] = useState(0);
  const [result, setResult] = useState<ToneEvaluationResult | null>(null);
  const [recordedBuffer, setRecordedBuffer] = useState<AudioBuffer | null>(null);
  const [isPlayingUser, setIsPlayingUser] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [speakingText, setSpeakingText] = useState<string | null>(() => getCurrentSpeakingText());
  const [activeAudioBtn, setActiveAudioBtn] = useState<'normal' | 'slow' | null>(null);

  const livePointsRef = useRef<{ timeMs: number; chao: number }[]>([]);
  const replayStopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (initialSyllable) {
      setSyllable(initialSyllable);
      setResult(null);
    }
  }, [initialSyllable]);

  useEffect(() => {
    if (initialTone) {
      setTone(initialTone);
      setResult(null);
    }
  }, [initialTone]);

  useEffect(() => {
    const unsub = subscribeSpeechState((text) => {
      setSpeakingText(text);
      if (!text) setActiveAudioBtn(null);
    });
    return () => {
      unsub();
      stopSpeaking();
      stopRecordedAudioPlayback();
      replayStopRef.current?.();
      void stopPitchCapture();
    };
  }, []);

  const marked = useMemo(() => applyToneMark(syllable, tone), [syllable, tone]);
  const sampleHanzi = SYLLABLE_SAMPLE_HANZI[syllable]?.[tone];
  const targetCurve = useMemo(() => getToneTemplate(tone, false, 20), [tone]);
  const expectedSpeechText = sampleHanzi || marked;
  const isPlayingNormal = speakingText === expectedSpeechText && activeAudioBtn === 'normal';
  const isPlayingSlow = speakingText === expectedSpeechText && activeAudioBtn === 'slow';

  const handlePlaySample = (slow = false) => {
    stopRecordedAudioPlayback();
    setIsPlayingUser(false);
    setActiveAudioBtn(slow ? 'slow' : 'normal');
    speakMandarin(expectedSpeechText, {
      slow,
      fallbackTones: [{ tone }],
    });
  };

  const handlePlayHum = () => {
    stopRecordedAudioPlayback();
    setIsPlayingUser(false);
    playSyntheticToneGlide(tone, { fBaseHz: baseline.calibrated ? baseline.fBaseHz : 205 });
  };

  const finishEvaluation = (frames: PitchFrame[], audioBuffer: AudioBuffer | null) => {
    setIsRecording(false);
    setLiveLevel(0);
    setRecordedBuffer(audioBuffer);

    const evalRes = scoreSingleTone(frames, tone, {
      baseline: baseline.calibrated ? baseline : undefined,
    });
    setResult(evalRes);

    if (evalRes.enoughSpeech) {
      onRecordToneResult?.({ tone, score: evalRes.score });
      if (evalRes.score >= 85) {
        soundManager.playSealStamp();
      } else if (evalRes.score >= 80) {
        soundManager.playCorrect();
      } else {
        soundManager.playWrong();
      }
    }
  };

  const handleToggleRecord = async () => {
    setErrorMsg(null);
    stopSpeaking();
    stopRecordedAudioPlayback();
    setIsPlayingUser(false);

    if (isRecording) {
      const session = await stopPitchCapture();
      finishEvaluation(session.frames, session.audioBuffer);
      return;
    }

    livePointsRef.current = [];
    setLivePoints([]);
    setResult(null);
    setRecordedBuffer(null);

    const started = await startPitchCapture({
      baseline: baseline.calibrated ? baseline : undefined,
      maxDurationMs: 4200,
      onLevel: (rms) => setLiveLevel(rms),
      onFrame: (frame, chao) => {
        if (frame.voiced && chao !== null) {
          livePointsRef.current.push({ timeMs: frame.timeMs, chao });
          const arr = livePointsRef.current;
          const t0 = arr[0].timeMs;
          const span = Math.max(300, arr[arr.length - 1].timeMs - t0);
          setLivePoints(
            arr.map((p) => ({
              t: Math.min(1, (p.timeMs - t0) / span),
              chao: p.chao,
            }))
          );
        }
      },
      onAutoStop: (session) => {
        finishEvaluation(session.frames, session.audioBuffer);
      },
      onError: (msg) => {
        setErrorMsg(msg);
        setIsRecording(false);
      },
    });

    if (started) {
      setIsRecording(true);
    }
  };

  const handleToggleCalibrate = async () => {
    setErrorMsg(null);
    stopSpeaking();

    if (isCalibrating) {
      const session = await stopPitchCapture();
      setIsCalibrating(false);
      setLiveLevel(0);
      const updated = estimateBaselineFromFrames(session.frames, baseline, true);
      if (updated.calibrated) {
        saveSpeakerBaseline(updated);
        setBaseline(updated);
        soundManager.playCorrect();
      } else {
        setErrorMsg('Chưa thu đủ giọng — hãy nói rõ "mā má mǎ mà" trong 2 giây để máy nhận diện giọng bạn.');
      }
      return;
    }

    if (isRecording) {
      await stopPitchCapture();
      setIsRecording(false);
    }

    const started = await startPitchCapture({
      maxDurationMs: 3200,
      onLevel: (rms) => setLiveLevel(rms),
      onAutoStop: (session) => {
        setIsCalibrating(false);
        setLiveLevel(0);
        const updated = estimateBaselineFromFrames(session.frames, baseline, true);
        if (updated.calibrated) {
          saveSpeakerBaseline(updated);
          setBaseline(updated);
          soundManager.playCorrect();
        } else {
          setErrorMsg('Chưa thu đủ âm giọng — hãy thử lại gần micro hơn.');
        }
      },
      onError: (msg) => {
        setErrorMsg(msg);
        setIsCalibrating(false);
      },
    });

    if (started) {
      setIsCalibrating(true);
    }
  };

  const handlePlayUserRecording = () => {
    if (!recordedBuffer) return;
    stopSpeaking();
    if (isPlayingUser) {
      stopRecordedAudioPlayback();
      setIsPlayingUser(false);
      return;
    }
    setIsPlayingUser(true);
    replayStopRef.current = playRecordedAudioBuffer(recordedBuffer, () => {
      setIsPlayingUser(false);
    });
  };

  const displayedPoints =
    isRecording ? livePoints : result?.userChaoPoints ?? [];

  return (
    <div className="space-y-4">
      {/* Speaker Baseline Calibration Banner (Male/Female speaker-independent Chao normalization) */}
      <div
        className="studio-card flex flex-col gap-2.5 rounded-2xl p-3.5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-2.5">
          <div
            className="mt-0.5 rounded-lg p-2"
            style={{
              backgroundColor: 'var(--theme-accent-soft)',
              color: 'var(--theme-accent)',
            }}
          >
            <SlidersHorizontal size={16} />
          </div>
          <div>
            <div className="text-xs font-bold sm:text-sm" style={{ color: 'var(--theme-ink)' }}>
              Chỉnh theo giọng nói của bạn (Nam / Nữ)
            </div>
            <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
              {baseline.calibrated
                ? `Đã nhận diện xong dải giọng của bạn (mức nền ${Math.round(baseline.fBaseHz)} Hz)`
                : 'Chưa chỉnh theo giọng bạn — bấm nút "Thử giọng 3 giây" rồi đọc tự nhiên "mā má mǎ mà" trong 2–3 giây để chấm độ cao chính xác nhất.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggleCalibrate()}
            className="studio-press min-h-[42px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer"
            style={{
              backgroundColor: isCalibrating ? 'var(--theme-seal-bg)' : 'var(--theme-accent)',
              color: isCalibrating ? 'var(--theme-seal-ink)' : 'var(--theme-accent-ink)',
            }}
          >
            {isCalibrating ? <Square size={13} /> : <Activity size={14} />}
            {isCalibrating ? 'Đang nghe... (Dừng)' : baseline.calibrated ? 'Thử lại giọng bạn' : 'Thử giọng 3 giây'}
          </button>

          {baseline.calibrated && (
            <button
              type="button"
              onClick={() => setBaseline(resetSpeakerBaseline())}
              aria-label="Đặt lại giọng nền"
              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl border cursor-pointer"
              style={{
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-muted-ink)',
              }}
            >
              <RotateCcw size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Main Single-Tone Scoring Card */}
      <div className="studio-card rounded-2xl p-4 sm:p-5">
        {/* Tone Selector (3-col mobile / 5-col desktop so labels NEVER truncate even in Large Font!) */}
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
          {([1, 2, 3, 4, 5] as const).map((t) => {
            const active = tone === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTone(t);
                  setResult(null);
                  setLivePoints([]);
                }}
                className="studio-press min-h-[50px] rounded-xl border px-2 py-2 text-center cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
                  borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                }}
              >
                <div className="text-xs font-bold sm:text-sm leading-tight">Dấu {t === 5 ? 'nhẹ' : t}</div>
                <div className="text-[11px] leading-tight mt-0.5">
                  {TONE_META[t].shortLabel}
                </div>
              </button>
            );
          })}
        </div>

        {/* Practice Syllable Chips */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium" style={{ color: 'var(--theme-muted-ink)' }}>
            Âm tiết:
          </span>
          {PRACTICE_SYLLABLES.map((syl) => {
            const active = syllable === syl;
            return (
              <button
                key={syl}
                type="button"
                onClick={() => {
                  setSyllable(syl);
                  setResult(null);
                }}
                className="min-h-[44px] min-w-[44px] rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--theme-accent-soft)' : 'var(--theme-surface-subtle)',
                  borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: active ? 'var(--theme-accent)' : 'var(--theme-ink)',
                }}
              >
                {applyToneMark(syl, tone)}
              </button>
            );
          })}
        </div>

        {/* Prompt Header + Audio Sample Buttons */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-baseline gap-2.5">
              <span className={`text-3xl font-bold tone-color-${tone}`}>{marked}</span>
              {sampleHanzi && (
                <span className="font-hanzi text-3xl" style={{ color: 'var(--theme-ink)' }}>
                  {sampleHanzi}
                </span>
              )}
              <span
                className="rounded-md px-2 py-0.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--theme-surface-subtle)',
                  color: 'var(--theme-muted-ink)',
                }}
              >
                {TONE_META[tone].contourLabel}
              </span>
            </div>
            <p className="mt-1 text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
              {TONE_META[tone].hintVi}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handlePlaySample(false)}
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
              onClick={() => handlePlaySample(true)}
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
              onClick={handlePlayHum}
              className="studio-press min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-ink)',
              }}
            >
              <Waves size={14} className="shrink-0" />
              <span>Âm mẫu độ cao</span>
            </button>
          </div>
        </div>

        {/* Live 60fps Canvas Chao Pitch Contour */}
        <div className="mt-3.5">
          <PitchCanvas
            targetCurve={targetCurve}
            userPoints={displayedPoints}
            liveLevel={liveLevel}
            isRecording={isRecording}
            leftLabel={`${TONE_META[tone].name} (${TONE_META[tone].contourLabel})`}
          />
        </div>

        {/* Record + A/B Comparison Controls */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isCalibrating}
            onClick={() => void handleToggleRecord()}
            className="studio-press inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold disabled:opacity-50 sm:flex-none sm:px-6 cursor-pointer"
            style={{
              backgroundColor: isRecording ? 'var(--theme-seal-bg)' : 'var(--theme-accent)',
              color: isRecording ? 'var(--theme-seal-ink)' : 'var(--theme-accent-ink)',
            }}
          >
            {isRecording ? <Square size={16} /> : <Mic size={16} />}
            {isRecording ? 'Dừng & Chấm điểm %' : 'Ghi âm & Chấm thanh điệu %'}
          </button>

          {recordedBuffer && (
            <button
              type="button"
              onClick={handlePlayUserRecording}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
              style={{
                backgroundColor: isPlayingUser ? 'var(--theme-accent-soft)' : 'var(--theme-surface-subtle)',
                borderColor: isPlayingUser ? 'var(--theme-accent)' : 'var(--theme-border)',
                color: 'var(--theme-ink)',
              }}
            >
              <Play size={14} />
              {isPlayingUser ? 'Đang phát giọng bạn...' : 'Nghe lại giọng bạn (A/B)'}
            </button>
          )}
        </div>

        {errorMsg && (
          <div
            role="status"
            className="mt-3 rounded-xl border px-3.5 py-2.5 text-[13px] font-medium leading-relaxed"
            style={{
              borderColor: 'var(--theme-warning)',
              backgroundColor: 'var(--theme-warning-soft)',
              color: 'var(--theme-warning)',
            }}
          >
            {errorMsg}
          </div>
        )}

        {/* Quantitative 0–100% Score Report + Vietnamese Confusion Diagnostics */}
        {result && (
          <div
            className="animate-pop-in mt-4 rounded-2xl border p-4"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: result.score >= 80 ? 'var(--theme-success)' : 'var(--theme-border)',
            }}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border-2 font-bold"
                    style={{
                      backgroundColor:
                        result.score >= 85
                          ? 'var(--theme-success-soft)'
                          : result.score >= 68
                            ? 'var(--theme-warning-soft)'
                            : 'var(--theme-danger-soft)',
                      borderColor:
                        result.score >= 85
                          ? 'var(--theme-success)'
                          : result.score >= 68
                            ? 'var(--theme-warning)'
                            : 'var(--theme-danger)',
                      color:
                        result.score >= 85
                          ? 'var(--theme-success)'
                          : result.score >= 68
                            ? 'var(--theme-warning)'
                            : 'var(--theme-danger)',
                    }}
                  >
                    <span className="tabular-nums text-lg leading-none">{result.score}%</span>
                    <span className="text-[11px]">Hạng {result.grade}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold leading-snug" style={{ color: 'var(--theme-ink)' }}>
                      {result.enoughSpeech
                        ? result.score >= 85
                          ? 'Đường thanh điệu rất chuẩn!'
                          : result.score >= 68
                            ? 'Khá tốt — chỉnh nhẹ độ dốc là đạt xuất sắc'
                            : 'Cần điều chỉnh độ cao giọng'
                        : 'Chưa đủ âm thanh rõ ràng'}
                    </div>
                    {result.medianF0Hz && (
                      <div className="tabular-nums text-xs mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
                        Cao độ trung vị: {result.medianF0Hz} Hz • Thời lượng: {result.voicedDurationMs} ms
                      </div>
                    )}
                  </div>
                </div>

                {result.enoughSpeech && result.score >= 85 && (
                  <div
                    className="studio-seal animate-seal-stamp w-12 h-12 rounded-lg flex items-center justify-center shrink-0 select-none"
                    aria-label={result.score >= 90 ? 'Triện son hạng Ưu' : 'Triện son hạng Lương'}
                    title={
                      result.score >= 90
                        ? 'Xuất sắc (≥90%) — Đóng dấu triện 優'
                        : 'Đạt chuẩn (85–89%) — Đóng dấu triện 良'
                    }
                  >
                    <span className="font-hanzi text-2xl font-bold leading-none">
                      {result.score >= 90 ? '優' : '良'}
                    </span>
                  </div>
                )}
              </div>

              {result.enoughSpeech && (
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg border px-2.5 py-1.5" style={{ backgroundColor: 'var(--theme-surface)', borderColor: 'var(--theme-border)' }}>
                    <div className="tabular-nums font-bold" style={{ color: 'var(--theme-ink)' }}>{result.breakdown.shapeScore}%</div>
                    <div className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>Hình dáng</div>
                  </div>
                  <div className="rounded-lg border px-2.5 py-1.5" style={{ backgroundColor: 'var(--theme-surface)', borderColor: 'var(--theme-border)' }}>
                    <div className="tabular-nums font-bold" style={{ color: 'var(--theme-ink)' }}>{result.breakdown.slopeScore}%</div>
                    <div className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>Độ dốc</div>
                  </div>
                  <div className="rounded-lg border px-2.5 py-1.5" style={{ backgroundColor: 'var(--theme-surface)', borderColor: 'var(--theme-border)' }}>
                    <div className="tabular-nums font-bold" style={{ color: 'var(--theme-ink)' }}>{result.breakdown.registerScore}%</div>
                    <div className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>Cao độ</div>
                  </div>
                </div>
              )}
            </div>

            {result.confusionDiagnosticVi && (
              <div
                className="mt-3 rounded-xl border px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--theme-surface)',
                  borderColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent)',
                }}
              >
                Chẩn đoán nhầm thanh: {result.confusionDiagnosticVi}
              </div>
            )}

            <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--theme-ink)' }}>
              Gợi ý: {result.coachingTipVi}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
