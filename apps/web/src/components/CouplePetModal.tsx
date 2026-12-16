import { useEffect, useRef, useState } from 'react';
import { Check, Edit3, Heart, Sparkles, X } from 'lucide-react';
import {
  PET_SPECIES_LIST,
  PET_STAGE_META,
  adoptCouplePet,
  feedCouplePet,
  getPetSpeciesMeta,
  getPetStageInfo,
  petCouplePet,
  playWithCouplePet,
  renameCouplePet,
  useCouplePet,
  type PetSpecies,
  type PetStage,
} from '../utils/couplePetStore';
import { soundManager, triggerHaptic } from '../utils/sound';

export interface CouplePetModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark?: boolean;
}

interface FloatingHeart {
  id: number;
  x: number;
  y: number;
  symbol: string;
}

const SPECIES_PALETTE: Record<
  PetSpecies,
  {
    body: string;
    bodyDark: string;
    innerEar: string;
    cheek: string;
    scarf: string;
    eggSpot: string;
  }
> = {
  mochi_cat: {
    body: '#FFF5F7',
    bodyDark: '#FECDD3',
    innerEar: '#FDA4AF',
    cheek: '#FB7185',
    scarf: '#F43F5E',
    eggSpot: '#FDA4AF',
  },
  butter_dog: {
    body: '#FEF3C7',
    bodyDark: '#FCD34D',
    innerEar: '#D97706',
    cheek: '#FB923C',
    scarf: '#EA580C',
    eggSpot: '#FBBF24',
  },
  cloud_bunny: {
    body: '#F0F9FF',
    bodyDark: '#BAE6FD',
    innerEar: '#F9A8D4',
    cheek: '#F472B6',
    scarf: '#6366F1',
    eggSpot: '#7DD3FC',
  },
  peach_fox: {
    body: '#FFEDD5',
    bodyDark: '#FDBA74',
    innerEar: '#FFF7ED',
    cheek: '#FB7185',
    scarf: '#EC4899',
    eggSpot: '#FB923C',
  },
  matcha_panda: {
    body: '#F8FAFC',
    bodyDark: '#334155',
    innerEar: '#1E293B',
    cheek: '#FB7185',
    scarf: '#10B981',
    eggSpot: '#34D399',
  },
  cream_penguin: {
    body: '#E0F2FE',
    bodyDark: '#0284C7',
    innerEar: '#0F172A',
    cheek: '#FDA4AF',
    scarf: '#F43F5E',
    eggSpot: '#38BDF8',
  },
};

function PetAvatarSvg({
  species,
  stage,
  size = 136,
  bouncing = false,
}: {
  species: PetSpecies;
  stage: PetStage;
  size?: number;
  bouncing?: boolean;
}) {
  const pal = SPECIES_PALETTE[species];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 140 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none transition-transform duration-200 ${
        bouncing ? 'scale-110 -translate-y-1.5' : 'scale-100'
      }`}
      aria-hidden="true"
    >
      {/* Warm soft shadow beneath pet */}
      <ellipse cx="70" cy="126" rx="38" ry="8" fill="#0F172A" fillOpacity="0.14" />

      {/* Stage 3 Guardian Halo & Sparkles */}
      {stage === 3 && (
        <g>
          <circle
            cx="70"
            cy="74"
            r="56"
            stroke="#FBBF24"
            strokeWidth="2.5"
            strokeDasharray="6 6"
            opacity="0.7"
          />
          <path d="M18 40 L21 47 L28 50 L21 53 L18 60 L15 53 L8 50 L15 47 Z" fill="#FBBF24" />
          <path d="M122 36 L124 41 L129 43 L124 45 L122 50 L120 45 L115 43 L120 41 Z" fill="#F472B6" />
          <path d="M118 96 L120 100 L124 102 L120 104 L118 108 L116 104 L112 102 L116 100 Z" fill="#FBBF24" />
        </g>
      )}

      {stage === 0 ? (
        /* Stage 0: Cozy Heart Egg */
        <g>
          <path
            d="M70 26 C46 26 32 62 32 88 C32 110 49 122 70 122 C91 122 108 110 108 88 C108 62 94 26 70 26 Z"
            fill={pal.body}
            stroke={pal.bodyDark}
            strokeWidth="3.5"
          />
          {/* Egg spots */}
          <circle cx="48" cy="64" r="6" fill={pal.eggSpot} opacity="0.45" />
          <circle cx="93" cy="70" r="5" fill={pal.eggSpot} opacity="0.45" />
          <circle cx="88" cy="102" r="7" fill={pal.eggSpot} opacity="0.35" />
          {/* Cute sleeping kawaii face on eggshell */}
          <path d="M54 78 Q59 73 64 78" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          <path d="M76 78 Q81 73 86 78" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="50" cy="85" rx="5.5" ry="3.2" fill={pal.cheek} opacity="0.55" />
          <ellipse cx="90" cy="85" rx="5.5" ry="3.2" fill={pal.cheek} opacity="0.55" />
          {/* Center glowing heart emblem */}
          <path
            d="M70 106 C70 106 58 98 58 91 C58 87.5 61 85 64.2 85 C66.8 85 68.8 86.5 70 88.4 C71.2 86.5 73.2 85 75.8 85 C79 85 82 87.5 82 91 C82 98 70 106 70 106 Z"
            fill={pal.scarf}
          />
        </g>
      ) : (
        /* Stages 1, 2, 3: Full Cute Chibi Pet */
        <g>
          {/* Species Ears */}
          {species === 'mochi_cat' && (
            <g>
              <path
                d="M36 60 L32 28 L60 44 Z"
                fill={pal.body}
                stroke={pal.bodyDark}
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path d="M40 53 L38 36 L54 45 Z" fill={pal.innerEar} />
              <path
                d="M104 60 L108 28 L80 44 Z"
                fill={pal.body}
                stroke={pal.bodyDark}
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path d="M100 53 L102 36 L86 45 Z" fill={pal.innerEar} />
            </g>
          )}

          {species === 'butter_dog' && (
            <g>
              <ellipse
                cx="30"
                cy="74"
                rx="14"
                ry="24"
                transform="rotate(14 30 74)"
                fill={pal.innerEar}
                stroke="#B45309"
                strokeWidth="2.5"
              />
              <ellipse
                cx="110"
                cy="74"
                rx="14"
                ry="24"
                transform="rotate(-14 110 74)"
                fill={pal.innerEar}
                stroke="#B45309"
                strokeWidth="2.5"
              />
            </g>
          )}

          {species === 'cloud_bunny' && (
            <g>
              <ellipse
                cx="50"
                cy="34"
                rx="11"
                ry="26"
                transform="rotate(-10 50 34)"
                fill={pal.body}
                stroke={pal.bodyDark}
                strokeWidth="3"
              />
              <ellipse
                cx="50"
                cy="35"
                rx="5.5"
                ry="16"
                transform="rotate(-10 50 35)"
                fill={pal.innerEar}
              />
              <ellipse
                cx="90"
                cy="34"
                rx="11"
                ry="26"
                transform="rotate(10 90 34)"
                fill={pal.body}
                stroke={pal.bodyDark}
                strokeWidth="3"
              />
              <ellipse
                cx="90"
                cy="35"
                rx="5.5"
                ry="16"
                transform="rotate(10 90 35)"
                fill={pal.innerEar}
              />
            </g>
          )}

          {species === 'peach_fox' && (
            <g>
              <path
                d="M34 62 L24 24 L62 44 Z"
                fill="#FB923C"
                stroke="#EA580C"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path d="M38 54 L32 34 L53 45 Z" fill="#FFF7ED" />
              <path
                d="M106 62 L116 24 L78 44 Z"
                fill="#FB923C"
                stroke="#EA580C"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path d="M102 54 L108 34 L87 45 Z" fill="#FFF7ED" />
            </g>
          )}

          {species === 'matcha_panda' && (
            <g>
              <circle cx="40" cy="44" r="14" fill="#1E293B" stroke="#0F172A" strokeWidth="2.5" />
              <circle cx="100" cy="44" r="14" fill="#1E293B" stroke="#0F172A" strokeWidth="2.5" />
              <circle cx="40" cy="44" r="6" fill="#475569" />
              <circle cx="100" cy="44" r="6" fill="#475569" />
            </g>
          )}

          {species === 'cream_penguin' && (
            <g>
              {/* Cute Flapping Side Flippers */}
              <ellipse
                cx="31"
                cy="102"
                rx="11"
                ry="19"
                transform="rotate(26 31 102)"
                fill="#334155"
                stroke="#1E293B"
                strokeWidth="2.5"
              />
              <ellipse
                cx="109"
                cy="102"
                rx="11"
                ry="19"
                transform="rotate(-26 109 102)"
                fill="#334155"
                stroke="#1E293B"
                strokeWidth="2.5"
              />
            </g>
          )}

          {/* Chibi Body (grows fuller on Stage 2+) */}
          <ellipse
            cx="70"
            cy={stage >= 2 ? 105 : 108}
            rx={stage >= 2 ? 32 : 25}
            ry={stage >= 2 ? 22 : 16}
            fill={species === 'cream_penguin' ? '#334155' : pal.body}
            stroke={species === 'cream_penguin' ? '#1E293B' : pal.bodyDark}
            strokeWidth="3"
          />
          {species === 'cream_penguin' && (
            <ellipse
              cx="70"
              cy={stage >= 2 ? 106 : 109}
              rx={stage >= 2 ? 21 : 16}
              ry={stage >= 2 ? 16 : 12}
              fill="#FFFFFF"
            />
          )}

          {/* Main Head */}
          <ellipse
            cx="70"
            cy="74"
            rx="40"
            ry="34"
            fill={
              species === 'peach_fox'
                ? '#FDBA74'
                : species === 'cream_penguin'
                  ? '#334155'
                  : pal.body
            }
            stroke={
              species === 'peach_fox'
                ? '#EA580C'
                : species === 'cream_penguin'
                  ? '#1E293B'
                  : pal.bodyDark
            }
            strokeWidth="3"
          />

          {/* Fox white fluffy cheeks */}
          {species === 'peach_fox' && (
            <path
              d="M32 78 Q50 72 70 86 Q90 72 108 78 Q104 106 70 107 Q36 106 32 78 Z"
              fill="#FFF7ED"
            />
          )}

          {/* Panda iconic dark eye patches */}
          {species === 'matcha_panda' && (
            <g>
              <ellipse cx="53" cy="74" rx="11" ry="9" transform="rotate(-14 53 74)" fill="#1E293B" />
              <ellipse cx="87" cy="74" rx="11" ry="9" transform="rotate(14 87 74)" fill="#1E293B" />
            </g>
          )}

          {/* Penguin snowy heart face mask */}
          {species === 'cream_penguin' && (
            <path
              d="M38 78 C38 56 58 52 70 64 C82 52 102 56 102 78 C102 99 87 106 70 106 C53 106 38 99 38 78 Z"
              fill="#FFFFFF"
            />
          )}

          {/* Stage 2+ Cute Neck Scarf */}
          {stage >= 2 && (
            <g>
              <path
                d="M42 101 Q70 113 98 101 L94 112 Q70 123 46 112 Z"
                fill={pal.scarf}
              />
              {/* Heart charm on scarf */}
              <path
                d="M70 121 C70 121 63 116 63 112 C63 110 64.8 108.5 66.8 108.5 C68.2 108.5 69.3 109.4 70 110.5 C70.7 109.4 71.8 108.5 73.2 108.5 C75.2 108.5 77 110 77 112 C77 116 70 121 70 121 Z"
                fill="#FDE047"
                stroke="#FFF"
                strokeWidth="1.2"
              />
            </g>
          )}

          {/* Little Chibi Paws */}
          <ellipse cx="48" cy="118" rx="8" ry="6" fill={pal.body} stroke={pal.bodyDark} strokeWidth="2.5" />
          <ellipse cx="92" cy="118" rx="8" ry="6" fill={pal.body} stroke={pal.bodyDark} strokeWidth="2.5" />

          {/* Shiny Kawaii Eyes */}
          <circle cx="54" cy="73" r="5.8" fill="#1E293B" />
          <circle cx="86" cy="73" r="5.8" fill="#1E293B" />
          <circle cx="52" cy="71" r="2.1" fill="#FFFFFF" />
          <circle cx="84" cy="71" r="2.1" fill="#FFFFFF" />
          {stage >= 2 && (
            <>
              <circle cx="56" cy="75.5" r="1.1" fill="#FFFFFF" />
              <circle cx="88" cy="75.5" r="1.1" fill="#FFFFFF" />
            </>
          )}

          {/* Rosy Cheeks */}
          <ellipse cx="42" cy="82" rx="6.5" ry="3.8" fill={pal.cheek} opacity="0.55" />
          <ellipse cx="98" cy="82" rx="6.5" ry="3.8" fill={pal.cheek} opacity="0.55" />

          {/* Cute Nose / Penguin Beak & Smile */}
          {species === 'cream_penguin' ? (
            <polygon points="63,79 77,79 70,88" fill="#F59E0B" stroke="#D97706" strokeWidth="1.5" strokeLinejoin="round" />
          ) : (
            <>
              <ellipse cx="70" cy="80" rx="3.4" ry="2.4" fill="#334155" />
              <path
                d="M62 85 Q66 90 70 85 Q74 90 78 85"
                stroke="#334155"
                strokeWidth="2.6"
                strokeLinecap="round"
                fill="none"
              />
            </>
          )}

          {/* Stage 3 Golden Crown */}
          {stage === 3 && (
            <g transform="translate(0, -3)">
              <path
                d="M50 42 L54 22 L64 32 L70 18 L76 32 L86 22 L90 42 Z"
                fill="#FBBF24"
                stroke="#D97706"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <circle cx="70" cy="34" r="3" fill="#F43F5E" />
              <circle cx="58" cy="36" r="2" fill="#38BDF8" />
              <circle cx="82" cy="36" r="2" fill="#38BDF8" />
            </g>
          )}
        </g>
      )}
    </svg>
  );
}

export function CouplePetModal({ isOpen, onClose, isDark = false }: CouplePetModalProps) {
  const pet = useCouplePet();
  const [selectedSpecies, setSelectedSpecies] = useState<PetSpecies>('mochi_cat');
  const [adoptName, setAdoptName] = useState<string>('Mochi');
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'warn' } | null>(null);
  const [bouncing, setBouncing] = useState(false);
  const [hearts, setHearts] = useState<FloatingHeart[]>([]);
  const heartIdRef = useRef(0);
  const bounceTimerRef = useRef<number | null>(null);
  const heartTimersRef = useRef<number[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isRenaming) {
          setIsRenaming(false);
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isRenaming, onClose]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    return () => {
      if (bounceTimerRef.current) window.clearTimeout(bounceTimerRef.current);
      for (const tid of heartTimersRef.current) {
        window.clearTimeout(tid);
      }
      heartTimersRef.current = [];
    };
  }, []);

  if (!isOpen) return null;

  const speciesMeta = getPetSpeciesMeta(pet.species);
  const stageInfo = getPetStageInfo(pet);

  const triggerBounceAndHearts = (symbols: string[] = ['💕', '✨']) => {
    setBouncing(true);
    if (bounceTimerRef.current) window.clearTimeout(bounceTimerRef.current);
    bounceTimerRef.current = window.setTimeout(() => setBouncing(false), 260);

    const spawned: FloatingHeart[] = symbols.map((symbol, idx) => {
      heartIdRef.current += 1;
      return {
        id: heartIdRef.current,
        x: 32 + idx * 24 + ((heartIdRef.current * 13) % 16),
        y: 22 + ((heartIdRef.current * 11) % 24),
        symbol,
      };
    });
    setHearts((prev) => [...prev.slice(-6), ...spawned]);
    const tid = window.setTimeout(() => {
      const ids = new Set(spawned.map((h) => h.id));
      setHearts((prev) => prev.filter((h) => !ids.has(h.id)));
      heartTimersRef.current = heartTimersRef.current.filter((item) => item !== tid);
    }, 900);
    heartTimersRef.current.push(tid);
  };

  const handleSelectSpecies = (sp: PetSpecies) => {
    setSelectedSpecies(sp);
    const meta = getPetSpeciesMeta(sp);
    setAdoptName(meta.defaultName);
    soundManager.playReaction();
  };

  const handleAdopt = () => {
    const adopted = adoptCouplePet(selectedSpecies, adoptName);
    soundManager.playWin();
    triggerHaptic('success');
    triggerBounceAndHearts(['🎉', '💕', '✨']);
    setToast({
      text: `🎉 Chào đón bé ${adopted.name}! Tặng hai bạn ${adopted.treats} Bánh Quy Tim 🍪`,
      tone: 'success',
    });
  };

  const handleFeed = () => {
    const res = feedCouplePet();
    if (!res.fed) {
      soundManager.playAlert();
      setToast({ text: res.error ?? 'Chưa thể cho ăn lúc này.', tone: 'warn' });
      return;
    }
    if (res.leveledUp) {
      soundManager.playWin();
      triggerHaptic('success');
      triggerBounceAndHearts(['👑', '🎉', '💕']);
      setToast({
        text: `🌟 Lên cấp Lv.${res.state.level}! Bé ${res.state.name} lớn thêm rồi nè!`,
        tone: 'success',
      });
    } else {
      soundManager.playCorrect();
      triggerHaptic('light');
      triggerBounceAndHearts(['🍪', '💕']);
      setToast({
        text: `🍪 Ngon quá! +28 No, +12 Vui, +25 XP`,
        tone: 'success',
      });
    }
  };

  const handlePet = () => {
    const res = petCouplePet();
    if (res.leveledUp) {
      soundManager.playWin();
      triggerHaptic('success');
      triggerBounceAndHearts(['🌟', '💖', '✨']);
      setToast({
        text: `🎉 Vuốt ve quá mát tay — Bé lên Lv.${res.state.level}!`,
        tone: 'success',
      });
    } else {
      soundManager.playReaction();
      triggerHaptic('light');
      triggerBounceAndHearts(['💕', '💖']);
    }
  };

  const handlePlay = () => {
    const res = playWithCouplePet();
    if (!res.played) {
      soundManager.playAlert();
      setToast({ text: res.error ?? 'Bé hơi đói bụng rồi!', tone: 'warn' });
      return;
    }
    if (res.leveledUp) {
      soundManager.playWin();
      triggerHaptic('success');
      triggerBounceAndHearts(['🎾', '🌟', '🎉']);
      setToast({
        text: `🎾 Chơi siêu vui — Bé tiến lên Lv.${res.state.level}!`,
        tone: 'success',
      });
    } else {
      soundManager.playCorrect();
      triggerHaptic('medium');
      triggerBounceAndHearts(['🎾', '✨']);
      setToast({
        text: `🎾 Bé chạy nhảy tung tăng! +18 Vui, +15 XP`,
        tone: 'success',
      });
    }
  };

  const handleStartRename = () => {
    setRenameDraft(pet.name);
    setIsRenaming(true);
  };

  const handleCommitRename = () => {
    const trimmed = renameDraft.trim();
    if (trimmed) {
      renameCouplePet(trimmed);
      soundManager.playReaction();
      setToast({ text: `✨ Đã đổi tên bé thành "${trimmed}"!`, tone: 'success' });
    }
    setIsRenaming(false);
  };

  const modalShellClass = isDark
    ? 'bg-slate-900 border-pink-300/35 text-slate-50'
    : 'bg-[#FFFDFB] border-rose-200 text-[#2D1B2E]';
  const cardClass = isDark
    ? 'bg-slate-800/95 border-white/15 text-slate-100'
    : 'bg-rose-50/75 border-rose-200/90 text-[#2D1B2E]';
  const mutedTextClass = isDark ? 'text-slate-300' : 'text-slate-600';

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/75 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Thú Cưng Của Hai Đứa"
      data-couple-pet-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-2xl max-h-[92dvh] rounded-3xl border-2 shadow-2xl flex flex-col overflow-hidden ${modalShellClass}`}
      >
        {/* Header */}
        <div
          className={`shrink-0 px-4 py-2.5 sm:py-3 border-b flex items-center justify-between gap-2 ${
            isDark
              ? 'border-white/12 bg-gradient-to-r from-pink-500/20 via-rose-500/15 to-amber-500/20'
              : 'border-rose-200/80 bg-gradient-to-r from-rose-50 via-pink-50 to-amber-50'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 text-white flex items-center justify-center shadow-sm shrink-0 text-base">
              🐾
            </span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base truncate leading-tight">
                🐾 Thú Cưng Của Hai Đứa
              </h2>
              <p className={`text-[11px] font-semibold truncate ${mutedTextClass}`}>
                {pet.adopted
                  ? `Nuôi lớn bé ${pet.name} qua từng ván game ngọt ngào cùng nhau!`
                  : 'Chọn 1 bé linh vật thật đáng yêu để đồng hành cùng hai bạn!'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-xl border cursor-pointer shrink-0 ${
              isDark
                ? 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
                : 'bg-white hover:bg-rose-50 border-rose-200 text-slate-600'
            }`}
            aria-label="Đóng thú cưng của hai đứa"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body (landscape-safe scroll) */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 space-y-3 [@media(max-height:500px)]:space-y-2">
          {toast && (
            <div
              role="status"
              className={`anim-tile-pop px-3 py-1.5 rounded-xl text-white text-xs font-black text-center shadow-sm ${
                toast.tone === 'success'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                  : 'bg-gradient-to-r from-amber-500 to-rose-500'
              }`}
            >
              {toast.text}
            </div>
          )}

          {!pet.adopted ? (
            /* ================= ADOPTION FLOW ================= */
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PET_SPECIES_LIST.map((sp) => {
                  const selected = selectedSpecies === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      data-pet-species={sp.id}
                      aria-pressed={selected}
                      aria-label={`Chọn linh vật ${sp.name}: ${sp.tagline}`}
                      onClick={() => handleSelectSpecies(sp.id)}
                      className={`min-w-0 rounded-2xl border-2 p-2.5 flex flex-col items-center text-center transition-transform cursor-pointer ${
                        selected
                          ? isDark
                            ? 'bg-rose-500/20 border-rose-400 scale-[1.02] shadow-md'
                            : 'bg-rose-50 border-rose-400 scale-[1.02] shadow-md'
                          : isDark
                          ? 'bg-slate-800/80 border-white/12 hover:border-white/30'
                          : 'bg-white border-rose-100 hover:border-rose-300'
                      }`}
                    >
                      <PetAvatarSvg species={sp.id} stage={1} size={74} />
                      <div className="mt-1 font-black text-xs sm:text-sm max-w-full truncate">
                        {sp.emoji} {sp.name}
                      </div>
                      <p className={`mt-0.5 text-[10px] leading-snug line-clamp-2 ${mutedTextClass}`}>
                        {sp.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className={`rounded-2xl border p-3 flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5 ${cardClass}`}>
                <div className="flex-1 min-w-0">
                  <label
                    htmlFor="couple-pet-name-input"
                    className={`block text-[11px] font-extrabold uppercase tracking-wide mb-1 ${mutedTextClass}`}
                  >
                    Đặt tên thân mật cho bé (tối đa 20 ký tự)
                  </label>
                  <input
                    id="couple-pet-name-input"
                    type="text"
                    maxLength={20}
                    value={adoptName}
                    onChange={(e) => setAdoptName(e.target.value)}
                    placeholder="VD: Mochi, Bơ Nhỏ..."
                    className={`w-full rounded-xl border px-3 py-2 text-sm font-bold outline-none ${
                      isDark
                        ? 'bg-slate-900 border-white/20 text-white focus:border-rose-400'
                        : 'bg-white border-rose-200 text-slate-900 focus:border-rose-400'
                    }`}
                  />
                </div>

                <button
                  type="button"
                  onClick={handleAdopt}
                  aria-label={`Nhận nuôi bé ${adoptName.trim() || getPetSpeciesMeta(selectedSpecies).defaultName} và nhận 3 bánh quy tim`}
                  className="arcade-btn-3d px-4 py-2.5 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white font-black text-xs sm:text-sm shadow-md cursor-pointer shrink-0"
                >
                  🐾 Nhận Nuôi Bé Ngay! (+3 🍪)
                </button>
              </div>
            </div>
          ) : (
            /* ================= INTERACTIVE PET HOME ================= */
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
              {/* Left Column: Interactive Pet Habitat */}
              <div
                className={`md:col-span-5 rounded-2xl border p-3 flex flex-col items-center justify-between gap-2 relative overflow-hidden ${
                  isDark
                    ? 'bg-gradient-to-b from-rose-950/60 via-slate-800/95 to-slate-900 border-rose-400/30'
                    : 'bg-gradient-to-b from-rose-50 via-white to-amber-50 border-rose-200'
                }`}
              >
                {/* Stage & Level header */}
                <div className="w-full flex items-center justify-between gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-black border ${
                      isDark
                        ? 'bg-amber-500/20 border-amber-400/35 text-amber-200'
                        : 'bg-amber-100 border-amber-300 text-amber-900'
                    }`}
                  >
                    {stageInfo.emoji} {stageInfo.title}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white text-[11px] font-black shadow-xs">
                    Lv.{pet.level}
                  </span>
                </div>

                {/* Clickable Pet Stage with floating CSS hearts */}
                <button
                  type="button"
                  onClick={handlePet}
                  className="relative group flex flex-col items-center justify-center py-1 cursor-pointer focus:outline-none"
                  aria-label={`Vuốt ve ${pet.name}`}
                  title="Nhấn để vuốt ve bé!"
                >
                  {hearts.map((h) => (
                    <span
                      key={h.id}
                      style={{ left: `${h.x}%`, top: `${h.y}%` }}
                      className="pointer-events-none absolute z-10 text-lg animate-bounce select-none"
                    >
                      {h.symbol}
                    </span>
                  ))}
                  <PetAvatarSvg
                    species={pet.species}
                    stage={stageInfo.stage}
                    size={128}
                    bouncing={bouncing}
                  />
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isDark
                        ? 'bg-white/10 text-rose-200'
                        : 'bg-rose-100/90 text-rose-700'
                    }`}
                  >
                    👆 Chạm vào bé để vuốt ve
                  </span>
                </button>

                {/* Pet Name + Inline Rename */}
                <div className="w-full flex flex-col items-center gap-1">
                  {isRenaming ? (
                    <div className="w-full flex items-center gap-1">
                      <input
                        type="text"
                        maxLength={20}
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleCommitRename();
                          if (e.key === 'Escape') setIsRenaming(false);
                        }}
                        autoFocus
                        className={`flex-1 min-w-0 rounded-lg border px-2 py-1 text-xs font-bold outline-none ${
                          isDark
                            ? 'bg-slate-900 border-white/25 text-white'
                            : 'bg-white border-rose-300 text-slate-900'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={handleCommitRename}
                        className="p-1.5 rounded-lg bg-emerald-500 text-white cursor-pointer"
                        aria-label="Lưu tên mới"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <span className="font-black text-base">
                        {speciesMeta.emoji} {pet.name}
                      </span>
                      <button
                        type="button"
                        onClick={handleStartRename}
                        className={`p-1 rounded-lg border cursor-pointer ${
                          isDark
                            ? 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/20'
                            : 'bg-white border-rose-200 text-rose-600 hover:bg-rose-50'
                        }`}
                        aria-label="Đổi tên thú cưng"
                        title="Đổi tên bé"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  <p className={`text-[11px] font-bold text-center leading-snug ${mutedTextClass}`}>
                    “{stageInfo.moodText}”
                  </p>
                </div>

                {/* 4-Stage Evolution Milestones Strip */}
                <div className="w-full grid grid-cols-4 gap-1 pt-1 border-t border-rose-200/40">
                  {([0, 1, 2, 3] as PetStage[]).map((st) => {
                    const meta = PET_STAGE_META[st];
                    const unlocked = stageInfo.stage >= st;
                    return (
                      <div
                        key={st}
                        className={`rounded-lg py-1 px-1 text-center border text-[10px] font-extrabold ${
                          unlocked
                            ? isDark
                              ? 'bg-rose-500/20 border-rose-400/40 text-rose-100'
                              : 'bg-white border-rose-300 text-rose-700'
                            : isDark
                            ? 'bg-slate-900/60 border-white/10 text-slate-500'
                            : 'bg-slate-100/70 border-slate-200 text-slate-400'
                        }`}
                      >
                        <div>{meta.emoji}</div>
                        <div>Lv.{meta.minLevel}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Stats, Treats & Care Actions */}
              <div className="md:col-span-7 flex flex-col justify-between gap-2.5">
                {/* Treats Wallet Banner */}
                <div
                  className={`rounded-2xl border p-2.5 flex items-center justify-between gap-2 ${
                    isDark
                      ? 'bg-amber-500/15 border-amber-400/35 text-amber-100'
                      : 'bg-amber-50 border-amber-200 text-amber-950'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-black text-xs sm:text-sm flex items-center gap-1.5">
                      <span>🍪 Kho Bánh Quy Tim</span>
                    </div>
                    <p className={`text-[11px] font-semibold ${isDark ? 'text-amber-200/85' : 'text-amber-800'}`}>
                      Thắng game nhận +3 🍪, hoàn thành ván nhận +2 🍪!
                    </p>
                  </div>
                  <div className="px-3 py-1 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-black text-sm sm:text-base shadow-xs shrink-0 tabular-nums">
                    🍪 {pet.treats}
                  </div>
                </div>

                {/* Progress & Care Bars */}
                <div className={`rounded-2xl border p-3 space-y-2.5 ${cardClass}`}>
                  {/* XP Bar */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-extrabold mb-1">
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        Kinh Nghiệm Tiến Hoá
                      </span>
                      <span className="tabular-nums">
                        {stageInfo.expInLevel}/{stageInfo.expNeeded} XP
                      </span>
                    </div>
                    <div
                      className={`h-2.5 rounded-full overflow-hidden ${
                        isDark ? 'bg-slate-900' : 'bg-rose-100'
                      }`}
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 via-pink-500 to-rose-500 transition-all duration-300"
                        style={{ width: `${stageInfo.progressPercent}%` }}
                      />
                    </div>
                    <p className={`mt-0.5 text-[10px] font-semibold ${mutedTextClass}`}>
                      {stageInfo.nextStageLevel
                        ? `Tiến hoá giai đoạn kế tiếp khi đạt Lv.${stageInfo.nextStageLevel}!`
                        : '👑 Đã mở khoá hình thái Linh Vật Tình Yêu tối thượng!'}
                    </p>
                  </div>

                  {/* Hunger Bar */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-extrabold mb-1">
                      <span>🍪 Độ No Bụng</span>
                      <span className="tabular-nums">{pet.hunger}/100</span>
                    </div>
                    <div
                      className={`h-2.5 rounded-full overflow-hidden ${
                        isDark ? 'bg-slate-900' : 'bg-amber-100'
                      }`}
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-300"
                        style={{ width: `${pet.hunger}%` }}
                      />
                    </div>
                  </div>

                  {/* Happiness Bar */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-extrabold mb-1">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500/30" />
                        Độ Hạnh Phúc
                      </span>
                      <span className="tabular-nums">{pet.happiness}/100</span>
                    </div>
                    <div
                      className={`h-2.5 rounded-full overflow-hidden ${
                        isDark ? 'bg-slate-900' : 'bg-pink-100'
                      }`}
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-pink-400 to-rose-500 transition-all duration-300"
                        style={{ width: `${pet.happiness}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* 3 Tactile Care Action Buttons */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={handleFeed}
                    disabled={pet.treats <= 0}
                    aria-label={`Cho bé ${pet.name} ăn bánh quy tim (hiện có ${pet.treats} bánh quy)`}
                    className={`arcade-btn-3d min-w-0 rounded-2xl px-2 py-2.5 flex flex-col items-center justify-center gap-0.5 text-center font-black transition-opacity ${
                      pet.treats > 0
                        ? 'bg-gradient-to-b from-amber-400 to-orange-500 text-white shadow-md cursor-pointer'
                        : isDark
                        ? 'bg-slate-800 text-slate-400 border border-white/10 cursor-not-allowed opacity-70'
                        : 'bg-slate-200 text-slate-600 cursor-not-allowed opacity-75'
                    }`}
                  >
                    <span aria-hidden="true" className="text-lg leading-none">🍪</span>
                    <span className="text-xs leading-tight">Cho Ăn</span>
                    <span className="text-[10px] font-bold opacity-90">-1 🍪 · +25 XP</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePet}
                    aria-label={`Vuốt ve bé ${pet.name} tăng độ vui và kinh nghiệm`}
                    className="arcade-btn-3d min-w-0 rounded-2xl px-2 py-2.5 flex flex-col items-center justify-center gap-0.5 text-center font-black bg-gradient-to-b from-pink-400 to-rose-500 text-white shadow-md cursor-pointer"
                  >
                    <span aria-hidden="true" className="text-lg leading-none">💕</span>
                    <span className="text-xs leading-tight">Vuốt Ve</span>
                    <span className="text-[10px] font-bold opacity-90">+8 Vui · +5 XP</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePlay}
                    aria-label={`Chơi đùa cùng bé ${pet.name}`}
                    className="arcade-btn-3d min-w-0 rounded-2xl px-2 py-2.5 flex flex-col items-center justify-center gap-0.5 text-center font-black bg-gradient-to-b from-sky-400 to-indigo-500 text-white shadow-md cursor-pointer"
                  >
                    <span aria-hidden="true" className="text-lg leading-none">🎾</span>
                    <span className="text-xs leading-tight">Chơi Đùa</span>
                    <span className="text-[10px] font-bold opacity-90">+18 Vui · +15 XP</span>
                  </button>
                </div>

                {/* Cozy Footer Summary */}
                <div
                  className={`rounded-xl border px-3 py-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold ${
                    isDark
                      ? 'bg-slate-800/70 border-white/10 text-slate-300'
                      : 'bg-rose-50/70 border-rose-200/70 text-rose-900'
                  }`}
                >
                  <span>💕 Đã vuốt ve: {pet.totalPets} lần</span>
                  <span className="truncate">Giống loài: {speciesMeta.name}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
