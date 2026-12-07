import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Dices,
  Layers,
  Moon,
  RotateCw,
  Shield,
  Skull,
  Sparkles,
} from 'lucide-react';
import type { Faction, Role, RoomState } from '../../types/game';
import { ALL_ROLES, ROLE_INFO } from '../../config/constants';
import { useGameApp } from '../../stores/gameAppContext';
import { useUiPreferences } from '../../stores/uiPreferences';
import { uiAudio } from '../../hooks/useUiSound';
import {
  GameBadge,
  GameButton,
  GamePanel,
  OrnateCornerFiligree,
  type CornerFiligreeTone,
  type GameBadgeVariant,
} from '../ui';
import { renderRoleIconByKey } from '../game/RoleCardReveal';

export interface InteractiveRoleCardDeckProps {
  variant: 'hero' | 'waiting';
  room?: RoomState | null;
  playerName?: string;
  characterLabel?: string;
  characterPortraitUrl?: string;
  onOpenStudio?: () => void;
  onOpenCodex?: () => void;
  className?: string;
}

type DeckFilter = 'ROOM' | 'ALL' | 'VILLAGER' | 'WEREWOLF' | 'NEUTRAL';

const ROMAN_NUMERALS: readonly string[] = [
  'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
  'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX',
  'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI',
];

const ROLE_ARCANA_INDEX: Record<Role, string> = ALL_ROLES.reduce(
  (acc, role, idx) => {
    acc[role] = ROMAN_NUMERALS[idx] ?? String(idx + 1);
    return acc;
  },
  {} as Record<Role, string>
);

interface FactionCardStyle {
  filigreeTone: CornerFiligreeTone;
  badgeVariant: GameBadgeVariant;
  accentText: string;
  medallionBg: string;
  frameBg: string;
  labelShort: string;
}

function getFactionStyle(faction: Faction): FactionCardStyle {
  switch (faction) {
    case 'VILLAGER':
      return {
        filigreeTone: 'jade',
        badgeVariant: 'jade',
        accentText: 'text-[#145940] dark:text-[#6EE7B7]',
        medallionBg: 'bg-[#DDF5E9] dark:bg-[#132E24] border-[#1F8260]',
        frameBg: 'bg-[#E9F7F0] dark:bg-[#13251F] border-[#1F8260]/60',
        labelShort: 'Dân Làng',
      };
    case 'WEREWOLF':
      return {
        filigreeTone: 'vermilion',
        badgeVariant: 'vermilion',
        accentText: 'text-[#8F2318] dark:text-[#FCA5A5]',
        medallionBg: 'bg-[#FDE4DE] dark:bg-[#351715] border-[#C93B2B]',
        frameBg: 'bg-[#FCEBE7] dark:bg-[#2A1716] border-[#C93B2B]/65',
        labelShort: 'Ma Sói',
      };
    default:
      return {
        filigreeTone: 'gold',
        badgeVariant: 'gold',
        accentText: 'text-[#8F5E08] dark:text-[#F7DA7E]',
        medallionBg: 'bg-[#FFF5D6] dark:bg-[#282114] border-[#C9921F]',
        frameBg: 'bg-[#FFF7DF] dark:bg-[#282114] border-[#D4A548]/70',
        labelShort: 'Phe Thứ 3',
      };
  }
}

/** Hand-crafted Paper-Craft geometric vector backdrop unique per faction (Zero AI Art) */
const FactionTarotArtwork: React.FC<{ faction: Faction }> = React.memo(
  function FactionTarotArtwork({ faction }) {
    if (faction === 'WEREWOLF') {
      return (
        <svg
          viewBox="0 0 220 120"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
          preserveAspectRatio="xMidYMid slice"
        >
          {/* Blood Moon Eclipse */}
          <circle cx="110" cy="54" r="40" fill="#C93B2B" fillOpacity="0.16" />
          <circle cx="110" cy="54" r="32" stroke="#C93B2B" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="4 4" />
          <circle cx="110" cy="54" r="24" fill="#DF5343" fillOpacity="0.14" stroke="#E5B33A" strokeOpacity="0.4" strokeWidth="1.2" />
          {/* Cel-shaded Pine Silhouette Ridge */}
          <path
            d="M0 120 L24 88 L42 104 L68 78 L92 106 L110 92 L134 106 L160 76 L186 102 L204 86 L220 120 Z"
            fill="#241C14"
            fillOpacity="0.14"
          />
          <polygon points="110,12 114,18 110,24 106,18" fill="#E5B33A" fillOpacity="0.7" />
        </svg>
      );
    }

    if (faction === 'VILLAGER') {
      return (
        <svg
          viewBox="0 0 220 120"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
          preserveAspectRatio="xMidYMid slice"
        >
          {/* Dawn Sunburst Rays */}
          <circle cx="110" cy="58" r="42" fill="#1F8260" fillOpacity="0.1" />
          <circle cx="110" cy="58" r="31" stroke="#1F8260" strokeOpacity="0.38" strokeWidth="1.5" />
          <circle cx="110" cy="58" r="23" stroke="#D4A548" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="3 3" />
          <path
            d="M110 8 V20 M110 96 V108 M58 58 H70 M150 58 H162 M74 22 L82 30 M138 86 L146 94 M146 22 L138 30 M82 86 L74 94"
            stroke="#1F8260"
            strokeOpacity="0.35"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Village Roofline Silhouette */}
          <path
            d="M0 120 L34 96 L64 112 L96 98 L124 98 L156 112 L186 96 L220 120 Z"
            fill="#1F8260"
            fillOpacity="0.12"
          />
        </svg>
      );
    }

    return (
      <svg
        viewBox="0 0 220 120"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        {/* Royal Gold Tarot Compass */}
        <circle cx="110" cy="58" r="42" fill="#E5B33A" fillOpacity="0.14" />
        <circle cx="110" cy="58" r="34" stroke="#C9921F" strokeOpacity="0.45" strokeWidth="1.5" />
        <polygon
          points="110,16 144,58 110,100 76,58"
          stroke="#C9921F"
          strokeOpacity="0.45"
          strokeWidth="1.4"
          fill="#FCE8A6"
          fillOpacity="0.12"
        />
        <polygon
          points="110,24 136,58 110,92 84,58"
          stroke="#241C14"
          strokeOpacity="0.22"
          strokeWidth="1"
        />
        <circle cx="38" cy="30" r="3" fill="#E5B33A" fillOpacity="0.55" />
        <circle cx="182" cy="30" r="3" fill="#E5B33A" fillOpacity="0.55" />
      </svg>
    );
  }
);

export const InteractiveRoleCardDeck: React.FC<InteractiveRoleCardDeckProps> = React.memo(
  function InteractiveRoleCardDeck({
    variant,
    room = null,
    playerName,
    characterLabel,
    characterPortraitUrl,
    onOpenStudio,
    onOpenCodex,
    className = '',
  }) {
    const { reducedEffects } = useUiPreferences();
    const {
      isMobileTouch,
      isMobileLandscape,
    } = useGameApp() as ReturnType<typeof useGameApp> & {
      isMobileTouch?: boolean;
      isMobileLandscape?: boolean;
    };
    const isHero = variant === 'hero';

    const activeRoomRoles = useMemo<Role[]>(() => {
      if (!room || room.settings.setupMode === 'AUTO') return [];
      return ALL_ROLES.filter((role) => (room.settings.roleCounts[role] ?? 0) > 0);
    }, [room]);

    const hasRoomDeck = !isHero && activeRoomRoles.length > 0;
    const [filter, setFilter] = useState<DeckFilter>(() => (hasRoomDeck ? 'ROOM' : 'ALL'));
    const [activeIndex, setActiveIndex] = useState<number>(0);
    const [flippedRole, setFlippedRole] = useState<Role | null>(null);
    const [collapsed, setCollapsed] = useState<boolean>(() =>
      !isHero && Boolean(isMobileLandscape)
    );
    const userToggledCollapseRef = useRef<boolean>(false);
    const [statusAnnouncement, setStatusAnnouncement] = useState<string>('');
    const [isDraggingMouse, setIsDraggingMouse] = useState<boolean>(false);

    useEffect(() => {
      if (isHero || userToggledCollapseRef.current) return;
      setCollapsed(Boolean(isMobileLandscape));
    }, [isHero, isMobileLandscape]);

    // Sync ROOM filter availability if room switches between AUTO and MANUAL/HYBRID
    useEffect(() => {
      if (filter === 'ROOM' && !hasRoomDeck) {
        setFilter('ALL');
      }
    }, [filter, hasRoomDeck]);

    const cards = useMemo<Role[]>(() => {
      if (filter === 'ROOM' && hasRoomDeck) return activeRoomRoles;
      if (filter === 'VILLAGER') {
        return ALL_ROLES.filter((r) => ROLE_INFO[r].faction === 'VILLAGER');
      }
      if (filter === 'WEREWOLF') {
        return ALL_ROLES.filter((r) => ROLE_INFO[r].faction === 'WEREWOLF');
      }
      if (filter === 'NEUTRAL') {
        return ALL_ROLES.filter((r) => ROLE_INFO[r].faction === 'NEUTRAL');
      }
      return ALL_ROLES;
    }, [filter, hasRoomDeck, activeRoomRoles]);

    const trackRef = useRef<HTMLDivElement | null>(null);
    const slideRefs = useRef<Array<HTMLDivElement | null>>([]);
    const pendingTargetRef = useRef<number | null>(null);
    const settledIndexRef = useRef<number>(0);
    const userInteractedRef = useRef<boolean>(false);
    const scrollRafRef = useRef<number | null>(null);
    const scrollEndTimerRef = useRef<number | null>(null);

    // Mouse drag refs
    const dragResetTimerRef = useRef<number | null>(null);
    const dragStateRef = useRef<{
      active: boolean;
      startX: number;
      startScrollLeft: number;
      moved: boolean;
    }>({ active: false, startX: 0, startScrollLeft: 0, moved: false });

    useEffect(() => {
      return () => {
        if (dragResetTimerRef.current !== null) {
          window.clearTimeout(dragResetTimerRef.current);
        }
      };
    }, []);

    const computeNearestIndex = useCallback((): number => {
      const track = trackRef.current;
      if (!track || cards.length === 0) return 0;
      const trackCenter = track.scrollLeft + track.clientWidth / 2;
      let nearest = 0;
      let minDist = Number.POSITIVE_INFINITY;
      for (let i = 0; i < cards.length; i += 1) {
        const el = slideRefs.current[i];
        if (!el) continue;
        const slideCenter = el.offsetLeft + el.offsetWidth / 2;
        const dist = Math.abs(slideCenter - trackCenter);
        if (dist < minDist) {
          minDist = dist;
          nearest = i;
        }
      }
      return nearest;
    }, [cards.length]);

    const scrollToIndex = useCallback(
      (targetIndex: number, instant = false) => {
        const track = trackRef.current;
        if (!track || cards.length === 0) return;
        const clamped = ((targetIndex % cards.length) + cards.length) % cards.length;
        const el = slideRefs.current[clamped];
        if (!el) return;

        userInteractedRef.current = true;
        pendingTargetRef.current = clamped;
        setActiveIndex(clamped);
        setFlippedRole(null);

        const targetScrollLeft = el.offsetLeft + el.offsetWidth / 2 - track.clientWidth / 2;
        const behavior: ScrollBehavior =
          instant || reducedEffects ? 'auto' : 'smooth';
        track.scrollTo({ left: Math.max(0, targetScrollLeft), behavior });

        if (behavior === 'auto') {
          pendingTargetRef.current = null;
          settledIndexRef.current = clamped;
          const role = cards[clamped];
          if (role) {
            setStatusAnnouncement(
              `Lá bài ${clamped + 1} / ${cards.length}: ${ROLE_INFO[role].name}`
            );
          }
        }
      },
      [cards, reducedEffects]
    );

    // Reset scroll cleanly when filter changes
    useEffect(() => {
      pendingTargetRef.current = null;
      settledIndexRef.current = 0;
      setActiveIndex(0);
      setFlippedRole(null);
      const track = trackRef.current;
      if (track) {
        track.scrollTo({ left: 0, behavior: 'auto' });
      }
    }, [filter, cards.length]);

    // Handle scroll settle (native scrollend when supported, debounced fallback otherwise)
    const handleScrollSettle = useCallback(() => {
      const nearest = computeNearestIndex();
      pendingTargetRef.current = null;
      if (nearest !== activeIndex) {
        setActiveIndex(nearest);
        setFlippedRole(null);
      }
      if (userInteractedRef.current && nearest !== settledIndexRef.current) {
        settledIndexRef.current = nearest;
        const role = cards[nearest];
        if (role) {
          setStatusAnnouncement(
            `Lá bài ${nearest + 1} / ${cards.length}: ${ROLE_INFO[role].name}`
          );
        }
        uiAudio.playHoverTick();
      } else {
        settledIndexRef.current = nearest;
      }
    }, [computeNearestIndex, activeIndex, cards]);

    useEffect(() => {
      const track = trackRef.current;
      if (!track || collapsed) return;

      const supportsScrollEnd = 'onscrollend' in window;

      const onScroll = () => {
        userInteractedRef.current = true;
        if (pendingTargetRef.current === null) {
          if (scrollRafRef.current === null) {
            scrollRafRef.current = window.requestAnimationFrame(() => {
              scrollRafRef.current = null;
              const nearest = computeNearestIndex();
              setActiveIndex((prev) => {
                if (prev !== nearest) {
                  setFlippedRole(null);
                  return nearest;
                }
                return prev;
              });
            });
          }
        }

        if (!supportsScrollEnd) {
          if (scrollEndTimerRef.current !== null) {
            window.clearTimeout(scrollEndTimerRef.current);
          }
          scrollEndTimerRef.current = window.setTimeout(() => {
            scrollEndTimerRef.current = null;
            handleScrollSettle();
          }, 130);
        }
      };

      const onScrollEnd = () => {
        handleScrollSettle();
      };

      track.addEventListener('scroll', onScroll, { passive: true });
      if (supportsScrollEnd) {
        track.addEventListener('scrollend', onScrollEnd);
      }

      return () => {
        track.removeEventListener('scroll', onScroll);
        if (supportsScrollEnd) {
          track.removeEventListener('scrollend', onScrollEnd);
        }
        if (scrollRafRef.current !== null) {
          window.cancelAnimationFrame(scrollRafRef.current);
          scrollRafRef.current = null;
        }
        if (scrollEndTimerRef.current !== null) {
          window.clearTimeout(scrollEndTimerRef.current);
          scrollEndTimerRef.current = null;
        }
      };
    }, [collapsed, computeNearestIndex, handleScrollSettle]);

    const handleStep = useCallback(
      (delta: -1 | 1) => {
        if (cards.length <= 1) return;
        const base = pendingTargetRef.current ?? activeIndex;
        let next = base + delta;
        if (cards.length >= 3) {
          next = ((next % cards.length) + cards.length) % cards.length;
        } else {
          next = Math.max(0, Math.min(cards.length - 1, next));
        }
        uiAudio.playClick();
        scrollToIndex(next);
      },
      [activeIndex, cards.length, scrollToIndex]
    );

    const handleShuffle = useCallback(() => {
      if (cards.length <= 1) return;
      let next = Math.floor(Math.random() * cards.length);
      if (next === activeIndex) {
        next = (next + 1) % cards.length;
      }
      uiAudio.playClick();
      scrollToIndex(next);
    }, [activeIndex, cards.length, scrollToIndex]);

    const handleCardClick = useCallback(
      (index: number, role: Role) => {
        if (dragStateRef.current.moved) {
          dragStateRef.current.moved = false;
          return;
        }
        if (index !== activeIndex) {
          uiAudio.playClick();
          scrollToIndex(index);
          return;
        }
        uiAudio.playClick();
        setFlippedRole((prev) => (prev === role ? null : role));
      },
      [activeIndex, scrollToIndex]
    );

    // Desktop mouse drag-to-swipe (touch/trackpad uses native scroll-snap)
    const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      const track = trackRef.current;
      if (!track) return;
      dragStateRef.current = {
        active: true,
        startX: e.clientX,
        startScrollLeft: track.scrollLeft,
        moved: false,
      };
    }, []);

    const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragStateRef.current.active) return;
      const track = trackRef.current;
      if (!track) return;
      const dx = e.clientX - dragStateRef.current.startX;
      if (!dragStateRef.current.moved && Math.abs(dx) > 8) {
        dragStateRef.current.moved = true;
        setIsDraggingMouse(true);
      }
      if (dragStateRef.current.moved) {
        track.scrollLeft = dragStateRef.current.startScrollLeft - dx;
      }
    }, []);

    const endMouseDrag = useCallback(() => {
      if (!dragStateRef.current.active) return;
      const wasDragged = dragStateRef.current.moved;
      dragStateRef.current.active = false;
      setIsDraggingMouse(false);
      if (wasDragged) {
        const nearest = computeNearestIndex();
        scrollToIndex(nearest);
        if (dragResetTimerRef.current !== null) {
          window.clearTimeout(dragResetTimerRef.current);
        }
        dragResetTimerRef.current = window.setTimeout(() => {
          dragResetTimerRef.current = null;
          dragStateRef.current.moved = false;
        }, 60);
      }
    }, [computeNearestIndex, scrollToIndex]);

    const handleTrackKeyDown = useCallback(
      (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handleStep(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleStep(1);
        }
      },
      [handleStep]
    );

    // Sliding window of markers so markers always stay single-row with comfortable hit targets on 360px
    const markerIndices = useMemo<number[]>(() => {
      const total = cards.length;
      const maxVisible = isMobileTouch ? 7 : 9;
      if (total <= maxVisible) {
        return Array.from({ length: total }, (_, i) => i);
      }
      const half = Math.floor(maxVisible / 2);
      let start = Math.max(0, activeIndex - half);
      const end = Math.min(total - 1, start + (maxVisible - 1));
      start = Math.max(0, end - (maxVisible - 1));
      const out: number[] = [];
      for (let i = start; i <= end; i += 1) out.push(i);
      return out;
    }, [cards.length, activeIndex, isMobileTouch]);

    const filterChips = useMemo<Array<{ id: DeckFilter; label: string }>>(() => {
      const list: Array<{ id: DeckFilter; label: string }> = [];
      if (hasRoomDeck) {
        list.push({ id: 'ROOM', label: `Bộ bài phòng (${activeRoomRoles.length})` });
      }
      list.push(
        { id: 'ALL', label: `Tất cả (${ALL_ROLES.length})` },
        { id: 'VILLAGER', label: 'Dân Làng' },
        { id: 'WEREWOLF', label: 'Ma Sói' },
        { id: 'NEUTRAL', label: 'Phe Thứ 3' }
      );
      return list;
    }, [hasRoomDeck, activeRoomRoles.length]);

    const trackSizingClass = isHero
      ? isMobileLandscape
        ? 'gap-2.5 py-1.5 px-[calc(50%-100px)]'
        : 'gap-3 sm:gap-4 py-2.5 sm:py-3 px-[calc(50%-112px)] min-[390px]:px-[calc(50%-119px)] sm:px-[calc(50%-132px)]'
      : isMobileLandscape
        ? 'gap-2.5 py-1.5 px-[calc(50%-92px)]'
        : 'gap-2.5 sm:gap-3.5 py-2 sm:py-2.5 px-[calc(50%-98px)] sm:px-[calc(50%-107px)]';

    const cardSizingClass = isHero
      ? isMobileLandscape
        ? 'w-[200px] h-[232px]'
        : 'w-[224px] min-[390px]:w-[238px] sm:w-[264px] h-[304px] min-[390px]:h-[328px] sm:h-[358px]'
      : isMobileLandscape
        ? 'w-[184px] h-[212px]'
        : 'w-[196px] sm:w-[214px] h-[244px] sm:h-[264px]';

    const carouselTrackBlock = (
      <div className="relative w-full min-w-0">
        {/* Previous & Next Controls (before track in DOM order per modern-web-guidance) */}
        {cards.length > 1 && (
          <div className="pointer-events-none absolute inset-y-0 inset-x-1 sm:inset-x-2.5 z-20 flex items-center justify-between">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label="Lá bài trước"
              title="Lá bài trước (←)"
              className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#241C14] bg-[#FFFCF5] dark:bg-[#231E18] dark:border-[#D4A548] text-[#241C14] dark:text-[#F4EDE0] shadow-paper-sm paper-press touch-manipulation"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label="Lá bài tiếp theo"
              title="Lá bài tiếp theo (→)"
              className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#241C14] bg-[#FFFCF5] dark:bg-[#231E18] dark:border-[#D4A548] text-[#241C14] dark:text-[#F4EDE0] shadow-paper-sm paper-press touch-manipulation"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Native Scroll-Snap Horizontal Track */}
        <div
          ref={trackRef}
          tabIndex={0}
          role="group"
          aria-label="Danh sách lá bài vai trò"
          onKeyDown={handleTrackKeyDown}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endMouseDrag}
          onPointerLeave={endMouseDrag}
          onPointerCancel={endMouseDrag}
          className={[
            'flex items-center overflow-x-auto carousel-track-clean select-none',
            isDraggingMouse ? 'cursor-grabbing' : 'cursor-grab snap-x snap-mandatory',
            !reducedEffects && !isDraggingMouse ? 'carousel-track-smooth' : '',
            trackSizingClass,
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {cards.map((role, index) => {
            const info = ROLE_INFO[role];
            const style = getFactionStyle(info.faction);
            const isActive = index === activeIndex;
            const isFlipped = isActive && flippedRole === role;
            const roomCount = room ? room.settings.roleCounts[role] ?? 0 : 0;
            const rolePin = room ? room.settings.rolePins[role] : undefined;
            const arcana = ROLE_ARCANA_INDEX[role];
            const weightText =
              info.weight > 0 ? `+${info.weight}` : String(info.weight);

            return (
              <div
                key={role}
                ref={(el) => {
                  slideRefs.current[index] = el;
                }}
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} / ${cards.length}: ${info.name}`}
                className={[
                  'snap-center shrink-0 perspective-1000 transition-[transform,opacity] duration-200',
                  cardSizingClass,
                  isActive
                    ? 'scale-100 opacity-100 z-10'
                    : 'scale-[0.88] opacity-75 hover:opacity-95 z-0',
                ].join(' ')}
              >
                <div
                  role="button"
                  tabIndex={isActive ? 0 : -1}
                  aria-pressed={isActive ? isFlipped : undefined}
                  aria-label={
                    isActive
                      ? `${info.name} — ${isFlipped ? 'Lật về mặt trước' : 'Chạm để lật xem chi tiết'}`
                      : `Chọn lá bài ${info.name}`
                  }
                  onClick={() => handleCardClick(index, role)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleCardClick(index, role);
                    }
                  }}
                  className="relative h-full w-full cursor-pointer transform-style-3d rounded-[14px]"
                  style={{
                    transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                    transition: reducedEffects
                      ? 'none'
                      : 'transform 520ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                  }}
                >
                  {/* CARD FRONT */}
                  <div
                    className={`anime-paper-surface absolute inset-0 flex flex-col overflow-hidden rounded-[14px] border-[2.5px] border-[var(--border-ink)] bg-[var(--paper-cream)] ${
                      isActive ? 'shadow-paper-lg' : 'shadow-paper-sm'
                    } ${isHero ? 'p-3' : 'p-2.5'}`}
                    style={{
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-[4px] rounded-[10px] border border-[#D4C3A3]/80 dark:border-[#4A3F2E]/70"
                    />
                    <OrnateCornerFiligree tone={style.filigreeTone} />

                    {/* Top Arcana & Faction Row */}
                    <div className="relative z-10 flex items-center justify-between gap-1.5 shrink-0">
                      <span
                        data-keep-ink="true"
                        className="inline-flex h-5 min-w-[26px] items-center justify-center rounded-[5px] border-[1.5px] border-[#241C14] bg-[#FCE8A6] px-1.5 font-mono-code text-[10px] font-extrabold leading-none shadow-paper-badge"
                      >
                        {arcana}
                      </span>

                      <div className="flex items-center gap-1 min-w-0">
                        {!isHero && roomCount > 0 && room?.settings.setupMode !== 'AUTO' && (
                          <GameBadge variant="gold" size="xs" className="font-mono-code">
                            ×{roomCount}
                          </GameBadge>
                        )}
                        {!isHero && rolePin === 'PIN' && (
                          <GameBadge variant="jade" size="xs">
                            Ưu tiên
                          </GameBadge>
                        )}
                        {!isHero && rolePin === 'BAN' && (
                          <GameBadge variant="vermilion" size="xs">
                            Khóa
                          </GameBadge>
                        )}
                        <GameBadge variant={style.badgeVariant} size="xs">
                          {style.labelShort}
                        </GameBadge>
                      </div>
                    </div>

                    {/* Hand-Crafted Vector Emblem Frame */}
                    <div
                      className={`relative z-10 my-2 flex flex-1 min-h-0 flex-col items-center justify-center overflow-hidden rounded-[10px] border-2 ${style.frameBg}`}
                    >
                      <FactionTarotArtwork faction={info.faction} />

                      <div
                        className={`relative z-10 flex items-center justify-center rounded-2xl border-2 shadow-paper-sm ${style.medallionBg} ${style.accentText} ${
                          isHero && !isMobileLandscape
                            ? 'h-14 w-14 min-[390px]:h-16 min-[390px]:w-16 sm:h-[72px] sm:w-[72px]'
                            : 'h-11 w-11 sm:h-12 sm:w-12'
                        }`}
                      >
                        {renderRoleIconByKey(
                          info.iconKey,
                          isHero && !isMobileLandscape
                            ? 'h-7 w-7 min-[390px]:h-8 min-[390px]:w-8 sm:h-9 sm:w-9'
                            : 'h-5 w-5 sm:h-6 sm:w-6'
                        )}
                      </div>
                    </div>

                    {/* Role Title & Short Preview */}
                    <div className="relative z-10 shrink-0 text-center space-y-1">
                      <div className="flex items-center justify-center gap-1.5 min-w-0">
                        <h3
                          className={`font-display font-extrabold tracking-wide text-[var(--ink-primary)] truncate ${
                            isHero && !isMobileLandscape
                              ? 'text-base min-[390px]:text-lg sm:text-xl leading-tight'
                              : 'text-sm sm:text-base leading-tight'
                          }`}
                        >
                          {info.name}
                        </h3>
                        <span
                          className={`shrink-0 rounded-[5px] border border-[var(--border-ink)] px-1 py-0.5 font-mono-code text-[10px] font-extrabold tabular-nums leading-none ${
                            info.weight > 0
                              ? 'bg-[var(--jade-paper)] text-[var(--jade-ink)]'
                              : info.weight < 0
                                ? 'bg-[var(--vermilion-paper)] text-[var(--vermilion-ink)]'
                                : 'bg-[var(--paper-gold-tint)] text-[var(--gold-text)]'
                          }`}
                        >
                          {weightText}
                        </span>
                      </div>

                      <p
                        className={`font-semibold text-[var(--ink-secondary)] leading-snug ${
                          isHero ? 'text-xs line-clamp-2 min-h-[32px]' : 'text-[11px] line-clamp-2 min-h-[28px]'
                        }`}
                      >
                        {info.description}
                      </p>

                      <div className="flex items-center justify-center gap-1 pt-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--gold-text)]">
                        <RotateCw className="h-3 w-3" aria-hidden="true" />
                        <span>{isActive ? 'Chạm để lật' : 'Chạm để chọn'}</span>
                      </div>
                    </div>
                  </div>

                  {/* CARD BACK (Role Dossier Details) */}
                  <div
                    className={`anime-paper-surface absolute inset-0 flex flex-col overflow-hidden rounded-[14px] border-[2.5px] border-[var(--border-ink)] bg-[var(--paper-gold-tint)] shadow-paper-lg ${
                      isHero ? 'p-3.5' : 'p-2.5'
                    }`}
                    style={{
                      transform: 'rotateY(180deg)',
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-[4px] rounded-[10px] border border-[#D4C3A3]/80 dark:border-[#4A3F2E]/70"
                    />
                    <OrnateCornerFiligree tone={style.filigreeTone} />

                    <div className="relative z-10 flex items-center justify-between gap-2 border-b-2 border-[var(--ink-hairline)] pb-1.5 shrink-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={`shrink-0 ${style.accentText}`}>
                          {renderRoleIconByKey(info.iconKey, 'h-4 w-4')}
                        </span>
                        <h3 className="font-display text-sm sm:text-base font-extrabold text-[var(--ink-primary)] truncate">
                          {info.name}
                        </h3>
                      </div>
                      <GameBadge variant={style.badgeVariant} size="xs">
                        {arcana}
                      </GameBadge>
                    </div>

                    <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar py-2 space-y-2 text-left">
                      <p className="text-xs font-semibold leading-relaxed text-[var(--ink-primary)]">
                        {info.description}
                      </p>

                      {info.nightInstruction && (
                        <div className="rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-cream)] p-2 space-y-0.5">
                          <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--gold-text)]">
                            <Moon className="h-3 w-3" aria-hidden="true" />
                            <span>Ban đêm</span>
                          </div>
                          <p className="text-[11px] font-bold leading-snug text-[var(--ink-secondary)]">
                            {info.nightInstruction}
                          </p>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <GameBadge variant="paper" size="xs">
                          Điểm: <span className="font-mono-code tabular-nums">{weightText}</span>
                        </GameBadge>
                        <GameBadge variant="paper" size="xs">
                          Tối đa: <span className="font-mono-code tabular-nums">{info.maxCount}</span>
                        </GameBadge>
                        {info.minRecommendedPlayers && (
                          <GameBadge variant="sky" size="xs">
                            ≥{info.minRecommendedPlayers} người
                          </GameBadge>
                        )}
                      </div>
                    </div>

                    <div className="relative z-10 shrink-0 pt-1 text-center text-[10px] font-extrabold uppercase tracking-wider text-[var(--gold-text)]">
                      Chạm để úp lại
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Accessible Polite Status Region (updated only after user scroll settles) */}
        <p className="sr-only" role="status" aria-live="polite">
          {statusAnnouncement}
        </p>

        {/* Marker Controls + Counter Row */}
        {cards.length > 1 && (
          <div className="mt-1 flex items-center justify-center gap-1.5 sm:gap-2 px-2 min-w-0">
            <nav
              aria-label="Chọn lá bài"
              className="flex items-center justify-center gap-0.5 min-w-0"
            >
              {markerIndices.map((idx) => {
                const isCurrent = idx === activeIndex;
                const roleName = ROLE_INFO[cards[idx]].name;
                return (
                  <button
                    key={cards[idx]}
                    type="button"
                    aria-label={`Lá bài ${idx + 1}: ${roleName}`}
                    aria-current={isCurrent ? 'true' : undefined}
                    onClick={() => {
                      uiAudio.playClick();
                      scrollToIndex(idx);
                    }}
                    className="inline-flex min-h-[32px] min-w-[28px] items-center justify-center rounded-md touch-manipulation transition-transform hover:scale-110"
                  >
                    <span
                      aria-hidden="true"
                      className={
                        isCurrent
                          ? 'block h-2.5 w-6 rounded-full border-2 border-[#241C14] bg-[#E5B33A] shadow-[1px_1px_0_#241C14]'
                          : 'block h-2 w-2 rotate-45 border border-[#241C14] bg-[#CBBBA0] dark:bg-[#5A4A35]'
                      }
                    />
                  </button>
                );
              })}
            </nav>

            <span className="shrink-0 rounded-[5px] border border-[#D4A548]/60 bg-[#1C1712]/80 px-1.5 py-0.5 font-mono-code text-[10px] font-extrabold tabular-nums text-[#FCE8A6]">
              {String(activeIndex + 1).padStart(2, '0')}/{String(cards.length).padStart(2, '0')}
            </span>
          </div>
        )}
      </div>
    );

    // ========================================================================
    // VARIANT B: WAITING ROOM (Sảnh Đợi) INTERACTIVE CARD DECK STRIP
    // ========================================================================
    if (!isHero) {
      return (
        <section
          role="region"
          aria-roledescription="carousel"
          aria-label="Bộ bài vai trò trong sảnh đợi"
          className={`min-w-0 ${className}`}
        >
          <GamePanel
            variant="dzo"
            ornateCorners
            noPadding
            className="overflow-hidden min-w-0"
          >
            {/* Header Strip */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#D4A548]/40 bg-[#2F271E] dark:bg-[#1E1914] px-2.5 sm:px-3 py-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border-2 border-[#241C14] bg-[#FCE8A6] text-[#241C14] shadow-paper-badge">
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="font-display text-xs sm:text-sm font-extrabold text-[#FFF9EB] truncate">
                  Lướt Bộ Bài Vai Trò
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {!collapsed && (
                  <GameButton
                    variant="lacquer"
                    size="xs"
                    onClick={handleShuffle}
                    title="Rút ngẫu nhiên 1 lá"
                    icon={<Dices className="h-3.5 w-3.5" />}
                    className="min-h-[38px] sm:min-h-[32px] px-2.5"
                  >
                    Ngẫu nhiên
                  </GameButton>
                )}

                <GameButton
                  variant="lacquer"
                  size="icon"
                  onClick={() => {
                    userToggledCollapseRef.current = true;
                    setCollapsed((prev) => !prev);
                  }}
                  aria-expanded={!collapsed}
                  aria-label={collapsed ? 'Mở bộ bài' : 'Thu gọn bộ bài'}
                  title={collapsed ? 'Mở bộ bài' : 'Thu gọn bộ bài'}
                  className="h-10 w-10 sm:h-8 sm:w-8 px-0 shrink-0"
                >
                  {collapsed ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronUp className="h-4 w-4" />
                  )}
                </GameButton>
              </div>

              {!collapsed && (
                <div className="w-full min-w-0 flex items-center gap-1.5 overflow-x-auto flex-nowrap sm:flex-wrap carousel-track-clean pt-0.5">
                  {filterChips.map((chip) => {
                    const active = filter === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        aria-pressed={active}
                        data-keep-ink={active ? 'true' : undefined}
                        onClick={() => {
                          uiAudio.playClick();
                          setFilter(chip.id);
                        }}
                        className={`min-h-[38px] sm:min-h-[30px] shrink-0 rounded-[7px] border-[1.5px] px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap touch-manipulation transition-colors ${
                          active
                            ? 'border-[#241C14] bg-[#E5B33A] text-[#241C14] shadow-paper-badge'
                            : 'border-[#5A4A35] bg-[#1C1712]/70 text-[#F4EDE0] hover:border-[#D4A548]'
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {!collapsed && (
              <div className="relative z-10 pb-2.5 pt-1 min-w-0">
                {carouselTrackBlock}
              </div>
            )}
          </GamePanel>
        </section>
      );
    }

    // ========================================================================
    // VARIANT A: MAIN MENU (Sảnh Chính) HERO INTERACTIVE CARD COVER
    // ========================================================================
    return (
      <section
        role="region"
        aria-roledescription="carousel"
        aria-label="Bộ bài tương tác Ma Sói 3D"
        data-testid="lobby-anime-hero-banner"
        className={`relative w-full max-w-[680px] min-w-0 rounded-[14px] border-[3px] border-[#D4A548] bg-[#251F18] dark:bg-[#14110E] shadow-[8px_8px_0_#070605] overflow-hidden flex flex-col ${className}`}
      >
        <OrnateCornerFiligree tone="gold" />

        {/* Subtle Geometric Tarot Mat SVG Backdrop (Zero AI Art) */}
        <svg
          viewBox="0 0 680 460"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-30"
          preserveAspectRatio="xMidYMid slice"
        >
          <circle cx="340" cy="230" r="190" stroke="#D4A548" strokeWidth="1.2" strokeDasharray="6 6" />
          <circle cx="340" cy="230" r="136" stroke="#E5B33A" strokeOpacity="0.45" strokeWidth="1" />
          <line x1="40" y1="230" x2="640" y2="230" stroke="#D4A548" strokeOpacity="0.2" strokeWidth="1" />
          <line x1="340" y1="28" x2="340" y2="432" stroke="#D4A548" strokeOpacity="0.2" strokeWidth="1" />
        </svg>

        {/* Top Bar: Faction Filter Chips + Random Card Deal */}
        <div
          className={`relative z-20 flex items-center justify-between gap-2 border-b-2 border-[#D4A548]/35 bg-[#1C1712]/80 min-w-0 ${
            isMobileLandscape ? 'px-2.5 py-1.5' : 'px-2.5 sm:px-3.5 py-2'
          }`}
        >
          <div className="flex flex-1 min-w-0 items-center gap-1.5 overflow-x-auto flex-nowrap sm:flex-wrap carousel-track-clean">
            {filterChips.map((chip) => {
              const active = filter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={active}
                  data-keep-ink={active ? 'true' : undefined}
                  onClick={() => {
                    uiAudio.playClick();
                    setFilter(chip.id);
                  }}
                  className={`${
                    isMobileLandscape ? 'min-h-[32px]' : 'min-h-[38px] sm:min-h-[32px]'
                  } shrink-0 inline-flex items-center gap-1 rounded-[7px] border-[1.5px] px-2.5 py-0.5 text-[11px] font-extrabold whitespace-nowrap touch-manipulation transition-colors ${
                    active
                      ? 'border-[#241C14] bg-[#E5B33A] text-[#241C14] shadow-paper-badge'
                      : 'border-[#5A4A35] bg-[#251F18] text-[#F4EDE0] hover:border-[#D4A548]'
                  }`}
                >
                  {chip.id === 'VILLAGER' && <Shield className="h-3 w-3 shrink-0" aria-hidden="true" />}
                  {chip.id === 'WEREWOLF' && <Skull className="h-3 w-3 shrink-0" aria-hidden="true" />}
                  {chip.id === 'NEUTRAL' && <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />}
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>

          <GameButton
            variant="lacquer"
            size="xs"
            onClick={handleShuffle}
            title="Rút ngẫu nhiên 1 lá bài"
            icon={<Dices className="h-3.5 w-3.5" />}
            className={`${
              isMobileLandscape ? 'min-h-[32px] px-2' : 'min-h-[38px] sm:min-h-[32px] px-2.5'
            } shrink-0`}
          >
            Rút lá
          </GameButton>
        </div>

        {/* Center Swipeable Interactive Tarot Card Stage */}
        <div className={`relative z-10 min-w-0 ${isMobileLandscape ? 'py-1' : 'py-1.5 sm:py-3'}`}>
          {carouselTrackBlock}
        </div>

        {/* Bottom Character Profile & Quick Codex Strip */}
        <div
          className={`relative z-20 flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#D4A548]/35 bg-[#1C1712]/85 min-w-0 ${
            isMobileLandscape ? 'px-2.5 py-1.5' : 'px-2.5 sm:px-3.5 py-2'
          }`}
        >
          {onOpenStudio && characterPortraitUrl ? (
            <button
              type="button"
              onClick={onOpenStudio}
              className="inline-flex min-h-[42px] min-w-0 max-w-full items-center gap-2 rounded-[9px] border-2 border-[#241C14] bg-[#FFFCF5] dark:bg-[#1A1612] p-1 pr-2.5 text-left shadow-paper-xs paper-press-mini touch-manipulation"
            >
              <span className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 overflow-hidden rounded-[6px] border-2 border-[#241C14] bg-[#1C1712]">
                <img
                  src={characterPortraitUrl}
                  alt={characterLabel ?? 'Nhân vật'}
                  className="h-full w-full object-cover object-[50%_20%]"
                />
              </span>
              <div className="min-w-0">
                <div className="font-display text-xs font-extrabold text-[#241C14] dark:text-[#F4EDE0] truncate max-w-[115px] sm:max-w-[140px]">
                  {playerName}
                </div>
                <div className="text-[11px] font-bold text-[#8F5E08] dark:text-[#F3CA68] truncate max-w-[115px] sm:max-w-[140px]">
                  {characterLabel}
                </div>
              </div>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2 shrink-0">
            {!isMobileLandscape && (
              <span className="hidden md:inline text-[11px] font-bold text-[#C6B9A4]">
                Kéo lướt · Chạm thẻ để lật
              </span>
            )}
            {onOpenCodex && (
              <GameButton
                variant="gold"
                size="xs"
                onClick={onOpenCodex}
                icon={<BookOpen className="h-3.5 w-3.5" />}
                className={isMobileLandscape ? 'min-h-[34px] px-2.5' : 'min-h-[40px] sm:min-h-[34px] px-3'}
              >
                Thư viện
              </GameButton>
            )}
          </div>
        </div>
      </section>
    );
  }
);

InteractiveRoleCardDeck.displayName = 'InteractiveRoleCardDeck';
export default InteractiveRoleCardDeck;
