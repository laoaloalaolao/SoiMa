import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Globe,
  LogOut,
  Moon,
  Pause,
  Play,
  Settings,
  Sun,
  Users,
  Zap,
} from 'lucide-react';
import { GameBadge, GameButton, GameModal, GamePanel } from './index';
import { useUiPreferences } from '../../stores/uiPreferences';
import { useGameApp } from '../../stores/gameAppContext';
import { getUiStrings } from '../../config/uiI18n';
import { ROLE_INFO } from '../../config/constants';
import type { PrivatePlayerState, RoomState } from '../../types/game';

export interface PauseMenuModalProps {
  open: boolean;
  onClose: () => void;
  room: RoomState | null;
  privateState: PrivatePlayerState | null;
  onOpenSettings: () => void;
  onOpenCodex: () => void;
  onLeaveRoom: () => void;
  leaving?: boolean;
}

export const PauseMenuModal = React.memo<PauseMenuModalProps>(function PauseMenuModal({
  open,
  onClose,
  room,
  privateState,
  onOpenSettings,
  onOpenCodex,
  onLeaveRoom,
  leaving = false,
}) {
  const {
    resolvedTheme,
    reducedEffects,
    language,
    toggleLightDark,
    toggleReducedEffects,
    toggleLanguage,
  } = useUiPreferences();
  const t = getUiStrings(language);
  const { isMobileLandscape = false } = useGameApp() as ReturnType<typeof useGameApp> & {
    isMobileLandscape?: boolean;
  };

  const [confirmingLeave, setConfirmingLeave] = useState(false);
  const wasLeavingRef = useRef(false);

  useEffect(() => {
    if (!open) {
      setConfirmingLeave(false);
      wasLeavingRef.current = false;
    }
  }, [open]);

  useEffect(() => {
    if (leaving) {
      wasLeavingRef.current = true;
    } else if (wasLeavingRef.current) {
      wasLeavingRef.current = false;
      setConfirmingLeave(false);
      onClose();
    }
  }, [leaving, onClose]);

  const aliveCount = room ? room.players.filter((p) => p.isAlive).length : 0;
  const totalCount = room ? room.players.length : 0;
  const isNight = Boolean(room?.phase.startsWith('NIGHT_'));
  const myRole = privateState?.role ? ROLE_INFO[privateState.role] : null;

  return (
    <GameModal
      open={open}
      onClose={onClose}
      title={t.pause}
      icon={<Pause className="h-4 w-4" />}
      tone="gold"
      size={isMobileLandscape ? 'md' : 'sm'}
    >
      <div className="space-y-2.5 sm:space-y-3">
        {/* Match summary stamp card */}
        {room && (
          <GamePanel variant="gilded" noPadding className="px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <GameBadge variant="gold" size="sm" className="font-mono-code">
                  #{room.roomCode}
                </GameBadge>
                <GameBadge variant="neutral" size="sm" className="tabular-nums">
                  {isNight ? 'Đêm' : 'Ngày'} {room.dayNumber}
                </GameBadge>
              </div>
              <GameBadge
                variant="jade"
                size="sm"
                icon={<Users className="h-3 w-3" />}
                className="font-mono-code tabular-nums"
              >
                {aliveCount}/{totalCount}
              </GameBadge>
            </div>
            {myRole && (
              <div className="mt-2 flex items-center justify-between border-t border-[#CFC0A6] dark:border-[#3F3528] pt-1.5 text-xs">
                <span className="font-bold text-[#584836] dark:text-[#C6B9A4]">
                  {myRole.factionLabel}
                </span>
                <span className="font-display font-extrabold text-[#8F5E08] dark:text-[#F3CA68]">
                  {myRole.name}
                </span>
              </div>
            )}
          </GamePanel>
        )}

        {/* 1-tap utility strip */}
        <div className="grid grid-cols-3 gap-1.5 min-w-0">
          <GameButton
            variant="lacquer"
            size="sm"
            onClick={toggleLightDark}
            title={t.themeLabel}
            className="min-w-0"
            icon={
              resolvedTheme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )
            }
          >
            {resolvedTheme === 'dark' ? t.themeLight : t.themeDark}
          </GameButton>

          <GameButton
            variant={reducedEffects ? 'jade' : 'lacquer'}
            size="sm"
            onClick={toggleReducedEffects}
            title={t.liteMode}
            className="min-w-0"
            icon={<Zap className="h-3.5 w-3.5" />}
          >
            Lite
          </GameButton>

          <GameButton
            variant="lacquer"
            size="sm"
            onClick={toggleLanguage}
            title={t.languageLabel}
            className="min-w-0"
            icon={<Globe className="h-3.5 w-3.5" />}
          >
            {language.toUpperCase()}
          </GameButton>
        </div>

        {/* Action column */}
        <div className="space-y-2 pt-0.5">
          <GameButton
            variant="gold"
            size={isMobileLandscape ? 'md' : 'lg'}
            fullWidth
            onClick={onClose}
            icon={<Play className="h-4 w-4 fill-current" />}
          >
            {t.resume}
          </GameButton>

          <div className={isMobileLandscape ? 'grid grid-cols-2 gap-2' : 'space-y-2'}>
            <GameButton
              variant="lacquer"
              size={isMobileLandscape ? 'sm' : 'md'}
              fullWidth
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              icon={<Settings className="h-4 w-4" />}
            >
              {t.settings}
            </GameButton>

            <GameButton
              variant="lacquer"
              size={isMobileLandscape ? 'sm' : 'md'}
              fullWidth
              onClick={() => {
                onClose();
                onOpenCodex();
              }}
              icon={<BookOpen className="h-4 w-4" />}
            >
              {t.codex}
            </GameButton>
          </div>

          {!confirmingLeave ? (
            <GameButton
              variant="vermilion"
              size={isMobileLandscape ? 'sm' : 'md'}
              fullWidth
              onClick={() => setConfirmingLeave(true)}
              icon={<LogOut className="h-4 w-4" />}
            >
              {t.leaveMatch}
            </GameButton>
          ) : (
            <GamePanel
              variant="crimson"
              noPadding
              className="p-2.5 space-y-2 animate-ui-pop-in"
            >
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#8F2318] dark:text-[#FCA5A5]">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {t.leaveMatch} #{room?.roomCode}?
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <GameButton
                  variant="lacquer"
                  size="sm"
                  disabled={leaving}
                  onClick={() => setConfirmingLeave(false)}
                >
                  {t.stay}
                </GameButton>
                <GameButton
                  variant="vermilion"
                  size="sm"
                  loading={leaving}
                  disabled={leaving}
                  onClick={() => {
                    if (leaving) return;
                    onLeaveRoom();
                  }}
                >
                  {t.confirmLeave}
                </GameButton>
              </div>
            </GamePanel>
          )}
        </div>
      </div>
    </GameModal>
  );
});
