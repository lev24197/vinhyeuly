import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, Play, RefreshCw, Square, Volume2, Waves } from 'lucide-react';
import {
  getToneTemplate,
  scoreTwoSyllablePair,
  type PitchFrame,
  type SyllablePairToneResult,
} from '@mandarin-studio/shared/audio';
import {
  applyToneSandhi,
  TONE_PAIR_DRILLS_BY_KEY,
} from '@mandarin-studio/shared/pinyin';
import {
  loadSpeakerBaseline,
  playRecordedAudioBuffer,
  startPitchCapture,
  stopPitchCapture,
  stopRecordedAudioPlayback,
} from '../../services/audioCaptureService';
import {
  getCurrentSpeakingText,
  playSyntheticToneSequence,
  speakMandarin,
  stopSpeaking,
  subscribeSpeechState,
} from '../../services/ttsService';
import { soundManager } from '../../utils/sound';
import { PitchCanvas } from './PitchCanvas';

interface TonePairMatrixProps {
  tonePairScores?: Record<string, number>;
  onRecordToneResult?: (res: {
    tone: 1 | 2 | 3 | 4 | 5;
    pairKey?: string;
    score: number;
    trapId?: string;
  }) => void;
}

type PairKey = `${1 | 2 | 3 | 4}-${1 | 2 | 3 | 4}`;

function cellBgForScore(score: number | undefined): string {
  if (score === undefined) return 'var(--theme-surface-subtle)';
  if (score >= 85) return 'var(--theme-success-soft)';
  if (score >= 68) return 'var(--theme-warning-soft)';
  return 'var(--theme-danger-soft)';
}

export const TonePairMatrix: React.FC<TonePairMatrixProps> = ({
  tonePairScores = {},
  onRecordToneResult,
}) => {
  const [selectedKey, setSelectedKey] = useState<PairKey>('3-3');
  const [rotationIdx, setRotationIdx] = useState(0);
  const [localScores, setLocalScores] = useState<Record<string, number>>({});
  const [isRecording, setIsRecording] = useState(false);
  const [livePoints, setLivePoints] = useState<{ t: number; chao: number }[]>([]);
  const [liveLevel, setLiveLevel] = useState(0);
  const [pairResult, setPairResult] = useState<SyllablePairToneResult | null>(null);
  const [recordedBuffer, setRecordedBuffer] = useState<AudioBuffer | null>(null);
  const [isPlayingUser, setIsPlayingUser] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [speakingText, setSpeakingText] = useState<string | null>(() => getCurrentSpeakingText());
  const [activeAudioBtn, setActiveAudioBtn] = useState<'normal' | 'slow' | null>(null);

  const livePtsRef = useRef<{ timeMs: number; chao: number }[]>([]);

  useEffect(() => {
    const unsub = subscribeSpeechState((text) => {
      setSpeakingText(text);
      if (!text) setActiveAudioBtn(null);
    });
    return () => {
      unsub();
      stopSpeaking();
      stopRecordedAudioPlayback();
      void stopPitchCapture();
    };
  }, []);

  const drills = TONE_PAIR_DRILLS_BY_KEY[selectedKey];
  const currentDrill = drills[rotationIdx % drills.length];
  const sandhi = useMemo(
    () => applyToneSandhi(currentDrill.syllables),
    [currentDrill]
  );

  const pairCurves = useMemo(() => {
    const c1 = getToneTemplate(sandhi[0].surfaceTone, sandhi[0].halfThird, 20);
    const c2 = getToneTemplate(sandhi[1].surfaceTone, false, 20);
    return [c1, c2] as const;
  }, [sandhi]);

  const mergedScore = (key: PairKey): number | undefined => {
    const ext = tonePairScores[key];
    const loc = localScores[key];
    if (ext === undefined) return loc;
    if (loc === undefined) return ext;
    return Math.max(ext, loc);
  };

  const isPlayingNormal = speakingText === currentDrill.hanzi && activeAudioBtn === 'normal';
  const isPlayingSlow = speakingText === currentDrill.hanzi && activeAudioBtn === 'slow';

  const handleListen = (slow = false) => {
    stopRecordedAudioPlayback();
    setIsPlayingUser(false);
    setActiveAudioBtn(slow ? 'slow' : 'normal');
    speakMandarin(currentDrill.hanzi, {
      slow,
      fallbackTones: sandhi.map((s) => ({ tone: s.surfaceTone, halfThird: s.halfThird })),
    });
  };

  const handleListenPure = () => {
    playSyntheticToneSequence(
      sandhi.map((s) => ({ tone: s.surfaceTone, halfThird: s.halfThird })),
      { slow: true }
    );
  };

  const finalizePairCapture = (frames: PitchFrame[], audioBuffer: AudioBuffer | null) => {
    setIsRecording(false);
    setLiveLevel(0);
    setRecordedBuffer(audioBuffer);

    const baseline = loadSpeakerBaseline();
    const res = scoreTwoSyllablePair(
      frames,
      currentDrill.syllables,
      baseline.calibrated ? baseline : undefined
    );
    setPairResult(res);

    if (res.syllables[0].enoughSpeech || res.syllables[1].enoughSpeech) {
      setLocalScores((prev) => ({
        ...prev,
        [selectedKey]: Math.max(prev[selectedKey] ?? 0, res.overallScore),
      }));
      onRecordToneResult?.({
        tone: currentDrill.tone1,
        pairKey: selectedKey,
        score: res.overallScore,
      });
      if (res.overallScore >= 85) soundManager.playSealStamp();
      else if (res.overallScore >= 80) soundManager.playCorrect();
      else soundManager.playWrong();
    }
  };

  const handleToggleRecord = async () => {
    setErrorMsg(null);
    stopSpeaking();
    stopRecordedAudioPlayback();
    setIsPlayingUser(false);

    if (isRecording) {
      const session = await stopPitchCapture();
      finalizePairCapture(session.frames, session.audioBuffer);
      return;
    }

    livePtsRef.current = [];
    setLivePoints([]);
    setPairResult(null);
    setRecordedBuffer(null);

    const baseline = loadSpeakerBaseline();
    const started = await startPitchCapture({
      baseline: baseline.calibrated ? baseline : undefined,
      maxDurationMs: 5000,
      onLevel: (rms) => setLiveLevel(rms),
      onFrame: (frame, chao) => {
        if (frame.voiced && chao !== null) {
          livePtsRef.current.push({ timeMs: frame.timeMs, chao });
          const arr = livePtsRef.current;
          const t0 = arr[0].timeMs;
          const span = Math.max(450, arr[arr.length - 1].timeMs - t0);
          setLivePoints(
            arr.map((p) => ({
              t: Math.min(1, (p.timeMs - t0) / span),
              chao: p.chao,
            }))
          );
        }
      },
      onAutoStop: (session) => finalizePairCapture(session.frames, session.audioBuffer),
      onError: (msg) => {
        setErrorMsg(msg);
        setIsRecording(false);
      },
    });

    if (started) setIsRecording(true);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* 4x4 Heatmap Grid */}
      <div className="studio-card rounded-2xl p-4 lg:col-span-5">
        <h3 className="text-sm font-bold sm:text-base" style={{ color: 'var(--theme-ink)' }}>
          Bảng 16 cặp dấu giọng (4 × 4)
        </h3>
        <p className="mt-0.5 text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
          Chạm bất kỳ ô nào để luyện đọc nối 2 tiếng (tự động áp dụng đổi dấu khi đọc liền 3+3 & nửa dấu 3).
        </p>

        <div className="mt-3 grid grid-cols-5 gap-1.5 text-center text-xs">
          <div className="py-1 font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
            1 \ 2
          </div>
          {([1, 2, 3, 4] as const).map((col) => (
            <div key={col} className={`py-1 font-bold tone-color-${col}`}>
              T{col}
            </div>
          ))}

          {([1, 2, 3, 4] as const).map((row) => (
            <React.Fragment key={row}>
              <div className={`flex items-center justify-center font-bold tone-color-${row}`}>
                T{row}
              </div>
              {([1, 2, 3, 4] as const).map((col) => {
                const key = `${row}-${col}` as PairKey;
                const best = mergedScore(key);
                const active = selectedKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSelectedKey(key);
                      setRotationIdx(0);
                      setPairResult(null);
                      setLivePoints([]);
                      setRecordedBuffer(null);
                    }}
                    className="studio-press min-h-[48px] flex flex-col items-center justify-center rounded-xl border py-2 cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--theme-accent)' : cellBgForScore(best),
                      borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                      color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                    }}
                  >
                    <span className="tabular-nums text-xs font-bold">{key}</span>
                    <span className="tabular-nums text-[11px] opacity-90">
                      {best !== undefined ? `${best}%` : '—'}
                    </span>
                  </button>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Active Pair Practice Panel */}
      <div className="studio-card rounded-2xl p-4 lg:col-span-7">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-2.5">
              <span className="font-hanzi text-3xl" style={{ color: 'var(--theme-ink)' }}>
                {currentDrill.hanzi}
              </span>
              <span className="text-xl font-bold" style={{ color: 'var(--theme-accent)' }}>
                {currentDrill.markedBase}
              </span>
            </div>
            {currentDrill.sandhiNoteVi && (
              <div
                className="mt-1 inline-block rounded-lg px-2 py-0.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--theme-accent-soft)',
                  color: 'var(--theme-accent)',
                }}
              >
                {currentDrill.sandhiNoteVi}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setRotationIdx((n) => (n + 1) % drills.length);
              setPairResult(null);
              setLivePoints([]);
            }}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-ink)',
            }}
          >
            <RefreshCw size={13} />
            Đổi từ ({(rotationIdx % drills.length) + 1}/{drills.length})
          </button>
        </div>

        {/* Listen Controls (wrapping 44px buttons — zero truncation in Large Font!) */}
        <div className="mt-3 flex flex-wrap gap-2">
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
            onClick={handleListenPure}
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

        {/* Split 2-Syllable Pitch Canvas */}
        <div className="mt-3">
          <PitchCanvas
            pairTargetCurves={pairCurves}
            userPoints={isRecording ? livePoints : pairResult?.fullUserChaoPoints ?? []}
            liveLevel={liveLevel}
            isRecording={isRecording}
            leftLabel={`${sandhi[0].markedSurface}${sandhi[0].halfThird ? ' (nửa dấu 3)' : ''}`}
            rightLabel={sandhi[1].markedSurface}
          />
        </div>

        {/* Record & Replay Controls */}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleToggleRecord()}
            className="studio-press min-h-[44px] inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold sm:flex-none cursor-pointer"
            style={{
              backgroundColor: isRecording ? 'var(--theme-seal-bg)' : 'var(--theme-accent)',
              color: isRecording ? 'var(--theme-seal-ink)' : 'var(--theme-accent-ink)',
            }}
          >
            {isRecording ? <Square size={15} /> : <Mic size={15} />}
            {isRecording ? 'Dừng & Chấm cặp thanh %' : 'Ghi âm 2 âm tiết'}
          </button>

          {recordedBuffer && (
            <button
              type="button"
              onClick={() => {
                if (isPlayingUser) {
                  stopRecordedAudioPlayback();
                  setIsPlayingUser(false);
                } else {
                  setIsPlayingUser(true);
                  playRecordedAudioBuffer(recordedBuffer, () => setIsPlayingUser(false));
                }
              }}
              className="studio-press min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-ink)',
              }}
            >
              <Play size={14} />
              {isPlayingUser ? 'Đang phát...' : 'Nghe giọng bạn'}
            </button>
          )}
        </div>

        {errorMsg && (
          <div
            role="status"
            className="mt-2.5 rounded-xl border px-3 py-2 text-xs font-semibold leading-snug"
            style={{
              backgroundColor: 'var(--theme-warning-soft)',
              borderColor: 'var(--theme-warning)',
              color: 'var(--theme-warning)',
            }}
          >
            {errorMsg}
          </div>
        )}

        {pairResult && (
          <div
            className="animate-pop-in mt-3.5 rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: pairResult.overallScore >= 80 ? 'var(--theme-success)' : 'var(--theme-border)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {pairResult.overallScore >= 85 && (
                  <div
                    className="studio-seal animate-seal-stamp w-10 h-10 rounded-lg flex items-center justify-center font-hanzi text-lg font-bold shrink-0 select-none"
                    aria-label={pairResult.overallScore >= 90 ? 'Triện son hạng Ưu' : 'Triện son hạng Lương'}
                  >
                    {pairResult.overallScore >= 90 ? '優' : '良'}
                  </div>
                )}
                <div>
                  <div className="tabular-nums text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
                    Điểm cặp {selectedKey}:{' '}
                    <span
                      style={{
                        color:
                          pairResult.overallScore >= 80
                            ? 'var(--theme-success)'
                            : 'var(--theme-accent)',
                      }}
                    >
                      {pairResult.overallScore}% (Hạng {pairResult.grade})
                    </span>
                  </div>
                  {pairResult.sandhiLabelVi && (
                    <span className="text-xs font-medium" style={{ color: 'var(--theme-accent)' }}>
                      {pairResult.sandhiLabelVi}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {pairResult.syllables.map((sRes, i) => (
                <div
                  key={i}
                  className="rounded-lg border p-2.5 text-xs"
                  style={{
                    backgroundColor: 'var(--theme-surface)',
                    borderColor: 'var(--theme-border)',
                  }}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span style={{ color: 'var(--theme-ink)' }}>
                      Âm {i + 1}: {sandhi[i].markedSurface}
                    </span>
                    <span
                      className="tabular-nums"
                      style={{
                        color: sRes.score >= 80 ? 'var(--theme-success)' : 'var(--theme-accent)',
                      }}
                    >
                      {sRes.score}%
                    </span>
                  </div>
                  <p className="mt-1 text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
                    {sRes.confusionDiagnosticVi ?? sRes.coachingTipVi}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
