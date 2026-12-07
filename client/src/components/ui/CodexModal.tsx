import React, { useMemo, useState } from 'react';
import { BookOpen, Shield, Sparkles, Zap } from 'lucide-react';
import {
  GameBadge,
  GameButton,
  GameModal,
  GamePanel,
  GameTabs,
  type GameTabItem,
} from './index';
import { ALL_GAME_EVENTS, ALL_ROLES, GAME_EVENTS, ROLE_INFO } from '../../config/constants';
import { renderRoleIconByKey } from '../game/RoleCardReveal';
import { useUiPreferences } from '../../stores/uiPreferences';
import { getUiStrings } from '../../config/uiI18n';
import type { Role } from '../../types/game';

export interface CodexModalProps {
  open: boolean;
  onClose: () => void;
}

type CodexTab = 'roles' | 'events' | 'rules';
type FactionFilter = 'ALL' | 'VILLAGER' | 'WEREWOLF' | 'NEUTRAL';

const CORE_RULES: ReadonlyArray<{ title: string; formula: string }> = [
  { title: 'Chu kỳ Ngày / Đêm', formula: 'Đêm: Vai đặc biệt · Ngày: Thảo luận & Bỏ phiếu' },
  { title: 'Thắng Phe Dân', formula: 'Loại toàn bộ Ma Sói & Phe Thứ 3 nguy hiểm' },
  { title: 'Thắng Phe Sói', formula: 'Số Ma Sói ≥ số người còn sống phe khác' },
  { title: 'Thắng Phe Thứ 3', formula: 'Cặp Đôi · Thằng Ngố · Sát Nhân · Phóng Hỏa · Thổi Sáo' },
  { title: 'Tương tác 3D', formula: 'Chạm avatar 3D · Chọn mục tiêu · Soi cận cảnh' },
];

export const CodexModal = React.memo<CodexModalProps>(function CodexModal({
  open,
  onClose,
}) {
  const { language } = useUiPreferences();
  const t = getUiStrings(language);
  const [tab, setTab] = useState<CodexTab>('roles');
  const [faction, setFaction] = useState<FactionFilter>('ALL');
  const [expandedRole, setExpandedRole] = useState<Role | null>(null);

  const tabs = useMemo<ReadonlyArray<GameTabItem<CodexTab>>>(
    () => [
      { id: 'roles', label: t.roles, icon: <Shield className="h-3.5 w-3.5" />, badge: ALL_ROLES.length },
      { id: 'events', label: t.events, icon: <Zap className="h-3.5 w-3.5" />, badge: ALL_GAME_EVENTS.length },
      { id: 'rules', label: t.rules, icon: <Sparkles className="h-3.5 w-3.5" /> },
    ],
    [t.events, t.roles, t.rules]
  );

  const roles = useMemo(() => {
    if (faction === 'ALL') return ALL_ROLES;
    return ALL_ROLES.filter((r) => ROLE_INFO[r].faction === faction);
  }, [faction]);

  return (
    <GameModal
      open={open}
      onClose={onClose}
      title={t.codex}
      icon={<BookOpen className="h-4 w-4" />}
      tone="gold"
      size="xl"
      footer={
        <GameButton variant="gold" size="sm" onClick={onClose}>
          {t.done}
        </GameButton>
      }
    >
      <div className="space-y-3">
        <GameTabs
          tabs={tabs}
          activeTab={tab}
          onChange={setTab}
          size="sm"
          fullWidth
          ariaLabel={t.codex}
        />

        {tab === 'roles' && (
          <div className="space-y-2.5 animate-ui-pop-in">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'ALL', label: `Tất cả (${ALL_ROLES.length})` },
                  { id: 'VILLAGER', label: 'Dân Làng' },
                  { id: 'WEREWOLF', label: 'Ma Sói' },
                  { id: 'NEUTRAL', label: 'Phe Thứ 3' },
                ] as Array<{ id: FactionFilter; label: string }>
              ).map((opt) => (
                <GameButton
                  key={opt.id}
                  variant={faction === opt.id ? 'gold' : 'lacquer'}
                  size="xs"
                  onClick={() => setFaction(opt.id)}
                >
                  {opt.label}
                </GameButton>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {roles.map((roleId) => {
                const info = ROLE_INFO[roleId];
                const isOpen = expandedRole === roleId;
                const badgeVariant =
                  info.faction === 'WEREWOLF'
                    ? 'vermilion'
                    : info.faction === 'NEUTRAL'
                      ? 'gold'
                      : 'jade';
                return (
                  <GamePanel
                    key={roleId}
                    noPadding
                    className="overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setExpandedRole(isOpen ? null : roleId)}
                      title={info.description}
                      className="flex min-h-[42px] w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-[var(--paper-gold-tint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--gold-main)]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span style={{ color: info.color }} className="shrink-0">
                          {renderRoleIconByKey(info.iconKey, 'h-4 w-4')}
                        </span>
                        <span className="font-display text-sm font-extrabold truncate">
                          {info.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <GameBadge variant={badgeVariant} size="xs">
                          {info.faction === 'WEREWOLF'
                            ? 'Sói'
                            : info.faction === 'NEUTRAL'
                              ? 'Thứ 3'
                              : 'Dân'}
                        </GameBadge>
                        <GameBadge
                          variant={info.weight > 0 ? 'jade' : info.weight < 0 ? 'vermilion' : 'neutral'}
                          size="xs"
                          className="font-mono-code tabular-nums"
                        >
                          {info.weight > 0 ? `+${info.weight}` : info.weight}
                        </GameBadge>
                      </div>
                    </button>
                    {isOpen && (
                      <p className="border-t border-[#CFC0A6] dark:border-[#3F3528] px-3 pb-2.5 pt-1.5 text-xs text-[#584836] dark:text-[#C6B9A4] leading-snug">
                        {info.description}
                      </p>
                    )}
                  </GamePanel>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'events' && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 animate-ui-pop-in">
            {ALL_GAME_EVENTS.map((evId) => {
              const ev = GAME_EVENTS[evId];
              return (
                <GamePanel key={evId} noPadding className="px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-extrabold truncate">
                      {ev.title}
                    </span>
                    <GameBadge
                      variant={ev.phaseType === 'NIGHT' ? 'vermilion' : 'gold'}
                      size="xs"
                    >
                      {ev.phaseType === 'NIGHT' ? 'Ban đêm' : 'Ban ngày'}
                    </GameBadge>
                  </div>
                  <p className="mt-1 text-xs text-[#584836] dark:text-[#C6B9A4] leading-snug">
                    {ev.description}
                  </p>
                </GamePanel>
              );
            })}
          </div>
        )}

        {tab === 'rules' && (
          <div className="space-y-2 animate-ui-pop-in">
            {CORE_RULES.map((rule) => (
              <GamePanel key={rule.title} noPadding className="px-3 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-sm font-extrabold">
                    {rule.title}
                  </span>
                  <span className="text-xs font-semibold text-[#584836] dark:text-[#C6B9A4]">
                    {rule.formula}
                  </span>
                </div>
              </GamePanel>
            ))}
          </div>
        )}
      </div>
    </GameModal>
  );
});
