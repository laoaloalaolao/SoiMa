import React, { useEffect, useState } from 'react';
import { Clock, Globe, Lock, Minus, Plus, Save, Shield, Sparkles } from 'lucide-react';
import {
  GameBadge,
  GameButton,
  GameInput,
  GamePanel,
  GameSlider,
  ToggleSwitch,
} from '../ui';
import { useGameApp } from '../../stores/gameAppContext';
import {
  EVENT_FREQUENCY_OPTIONS,
  RULE_OPTIONS,
  TIE_VOTE_BEHAVIOR_OPTIONS,
  TIMER_BOUNDS,
} from '../../config/constants';
import type {
  EventFrequency,
  RoomSettings,
  RoomState,
  RuleModifiers,
  TieVoteBehavior,
} from '../../types/game';

export interface RoomSettingsPanelProps {
  room: RoomState;
  isHost: boolean;
  onUpdateSettings: (partial: Partial<RoomSettings>) => void;
}

const DISCUSSION_PRESETS = [30, 60, 90, 120, 180] as const;
const NIGHT_PRESETS = [10, 20, 25, 45] as const;
const VOTING_PRESETS = [15, 30, 45, 60] as const;

interface TimerSliderControlProps {
  id: string;
  label: string;
  tooltip: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  presets: readonly number[];
  isHost: boolean;
  onCommit: (nextSeconds: number) => void;
}

const TimerSliderControl: React.FC<TimerSliderControlProps> = React.memo(
  function TimerSliderControl({
    id,
    label,
    tooltip,
    value,
    min,
    max,
    step = 5,
    presets,
    isHost,
    onCommit,
  }) {
    const [draftValue, setDraftValue] = useState<number>(value);

    useEffect(() => {
      setDraftValue(value);
    }, [value]);

    const clamp = (n: number) => Math.max(min, Math.min(max, Math.round(n)));

    const handleStep = (delta: number) => {
      if (!isHost) return;
      const next = clamp(draftValue + delta);
      setDraftValue(next);
      if (next !== value) onCommit(next);
    };

    const handlePreset = (sec: number) => {
      if (!isHost) return;
      const next = clamp(sec);
      setDraftValue(next);
      if (next !== value) onCommit(next);
    };

    return (
      <div
        title={tooltip}
        className="min-w-0 rounded-[9px] border-2 border-[#CFC0A6] dark:border-[#3F3528] bg-[#F7F0E0] dark:bg-[#15120E] p-2.5 space-y-2.5"
      >
        <div className="flex items-center gap-2 min-w-0">
          <GameButton
            variant="lacquer"
            size="xs"
            disabled={!isHost || draftValue <= min}
            onClick={() => handleStep(-step)}
            aria-label={`Giảm ${label}`}
            className="h-10 w-10 px-0 shrink-0"
          >
            <Minus className="h-4 w-4" />
          </GameButton>

          <div className="flex-1 min-w-0">
            <GameSlider
              id={id}
              label={label}
              value={draftValue}
              min={min}
              max={max}
              step={step}
              disabled={!isHost}
              valueDisplay={`${draftValue}s`}
              onChange={setDraftValue}
              onCommit={(v) => {
                const clamped = clamp(v);
                if (clamped !== value) onCommit(clamped);
              }}
            />
          </div>

          <GameButton
            variant="lacquer"
            size="xs"
            disabled={!isHost || draftValue >= max}
            onClick={() => handleStep(step)}
            aria-label={`Tăng ${label}`}
            className="h-10 w-10 px-0 shrink-0"
          >
            <Plus className="h-4 w-4" />
          </GameButton>
        </div>

        <div className="flex flex-wrap gap-1.5 min-w-0">
          {presets.map((sec) => (
            <GameButton
              key={sec}
              variant={value === sec ? 'gold' : 'lacquer'}
              size="xs"
              disabled={!isHost}
              onClick={() => handlePreset(sec)}
              className="flex-1 min-w-[48px] min-h-[38px] sm:min-h-[32px] px-1.5 font-mono-code tabular-nums"
            >
              {sec}s
            </GameButton>
          ))}
        </div>
      </div>
    );
  }
);

export const RoomSettingsPanel: React.FC<RoomSettingsPanelProps> = React.memo(
  function RoomSettingsPanel({ room, isHost, onUpdateSettings }) {
    const { onUpdateVisibility, isActionPending } = useGameApp();

    const [draftRoomName, setDraftRoomName] = useState(room.roomName);
    const [draftPublic, setDraftPublic] = useState(room.isPublic);

    useEffect(() => {
      setDraftRoomName(room.roomName);
      setDraftPublic(room.isPublic);
    }, [room.roomName, room.isPublic]);

    const settings = room.settings;
    const isUpdatingVisibility = isActionPending('updateVisibility');
    const visibilityDirty =
      draftPublic !== room.isPublic || draftRoomName.trim() !== room.roomName;

    const handleSaveRoomMeta = (e: React.FormEvent) => {
      e.preventDefault();
      if (!isHost || isUpdatingVisibility) return;
      onUpdateVisibility(draftPublic, draftRoomName.trim() || room.roomName);
    };

    const handleToggleRule = (key: keyof RuleModifiers) => {
      if (!isHost) return;
      onUpdateSettings({
        rules: {
          ...settings.rules,
          [key]: !settings.rules?.[key],
        },
      });
    };

    const handleTieVoteChange = (tieVoteBehavior: TieVoteBehavior) => {
      if (!isHost) return;
      onUpdateSettings({ tieVoteBehavior });
    };

    const handleEventFrequencyChange = (eventFrequency: EventFrequency) => {
      if (!isHost) return;
      onUpdateSettings({ eventFrequency });
    };

    const eventsEnabled = Boolean(settings.rules?.eventsEnabled ?? true);
    const currentEventFreq = settings.eventFrequency ?? 'NORMAL';
    const currentTieBehavior = settings.tieVoteBehavior ?? 'NO_LYNCH';
    const ruleToggles = RULE_OPTIONS.filter((rule) => rule.key !== 'eventsEnabled');

    return (
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 min-w-0 overflow-x-hidden">
        {/* Left: Room Info & Phase Timers */}
        <div className="space-y-3.5 lg:col-span-6 min-w-0">
          <GamePanel
            variant="elevated"
            header={
              <div className="flex items-center gap-2 min-w-0">
                {room.isPublic ? <Globe className="h-4 w-4 shrink-0" /> : <Lock className="h-4 w-4 shrink-0" />}
                <span className="truncate">Hiển thị phòng</span>
              </div>
            }
            headerRight={
              !isHost && (
                <GameBadge variant="neutral" size="xs" icon={<Lock className="h-3 w-3" />}>
                  Chỉ xem
                </GameBadge>
              )
            }
          >
            <form onSubmit={handleSaveRoomMeta} className="space-y-3 min-w-0">
              <GameInput
                label="Tên phòng"
                maxLength={40}
                disabled={!isHost}
                value={draftRoomName}
                onChange={(e) => setDraftRoomName(e.target.value)}
                placeholder="Tên phòng..."
                rightSlot={
                  <span className="font-mono-code text-[11px] tabular-nums text-[#786753] dark:text-[#988B77]">
                    {draftRoomName.length}/40
                  </span>
                }
              />

              <div className="grid grid-cols-2 gap-2">
                <GameButton
                  variant={draftPublic ? 'jade' : 'lacquer'}
                  size="sm"
                  disabled={!isHost}
                  onClick={() => setDraftPublic(true)}
                  icon={<Globe className="h-3.5 w-3.5" />}
                  className="min-h-[42px] min-w-0 px-2"
                >
                  Công khai
                </GameButton>
                <GameButton
                  variant={!draftPublic ? 'gold' : 'lacquer'}
                  size="sm"
                  disabled={!isHost}
                  onClick={() => setDraftPublic(false)}
                  icon={<Lock className="h-3.5 w-3.5" />}
                  className="min-h-[42px] min-w-0 px-2"
                >
                  Riêng tư
                </GameButton>
              </div>

              {isHost && (
                <GameButton
                  type="submit"
                  variant="gold"
                  size="sm"
                  fullWidth
                  loading={isUpdatingVisibility}
                  disabled={isUpdatingVisibility || !visibilityDirty}
                  icon={<Save className="h-3.5 w-3.5" />}
                  className="min-h-[42px]"
                >
                  Lưu thay đổi
                </GameButton>
              )}
            </form>
          </GamePanel>

          <GamePanel
            variant="elevated"
            header={
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#8F5E08] dark:text-[#F3CA68]" />
                <span>Thời gian pha</span>
              </div>
            }
          >
            <div className="space-y-2.5">
              <TimerSliderControl
                id="timer-discussion"
                label="Thảo luận ngày"
                tooltip="30s – 300s"
                value={settings.discussionTimeSec}
                min={TIMER_BOUNDS.discussionTimeSec.min}
                max={TIMER_BOUNDS.discussionTimeSec.max}
                presets={DISCUSSION_PRESETS}
                isHost={isHost}
                onCommit={(discussionTimeSec) => onUpdateSettings({ discussionTimeSec })}
              />
              <TimerSliderControl
                id="timer-night"
                label="Hành động đêm"
                tooltip="10s – 90s"
                value={settings.nightActionTimeSec}
                min={TIMER_BOUNDS.nightActionTimeSec.min}
                max={TIMER_BOUNDS.nightActionTimeSec.max}
                presets={NIGHT_PRESETS}
                isHost={isHost}
                onCommit={(nightActionTimeSec) => onUpdateSettings({ nightActionTimeSec })}
              />
              <TimerSliderControl
                id="timer-voting"
                label="Bỏ phiếu"
                tooltip="15s – 120s"
                value={settings.votingTimeSec}
                min={TIMER_BOUNDS.votingTimeSec.min}
                max={TIMER_BOUNDS.votingTimeSec.max}
                presets={VOTING_PRESETS}
                isHost={isHost}
                onCommit={(votingTimeSec) => onUpdateSettings({ votingTimeSec })}
              />
            </div>
          </GamePanel>
        </div>

        {/* Right: Rules, Tie Vote & Events */}
        <div className="lg:col-span-6 min-w-0">
          <GamePanel
            variant="elevated"
            header={
              <div className="flex items-center gap-2 min-w-0">
                <Shield className="h-4 w-4 shrink-0 text-[#1F8260] dark:text-[#4ED1A0]" />
                <span className="truncate">Luật chơi</span>
              </div>
            }
            headerRight={
              !isHost && (
                <GameBadge variant="neutral" size="xs" icon={<Lock className="h-3 w-3" />}>
                  Chỉ xem
                </GameBadge>
              )
            }
          >
            <div className="space-y-2.5 min-w-0">
              <div
                title="Hiển thị vai trò thật của người chết vào sáng hôm sau"
                className="flex min-h-[44px] items-center justify-between gap-3 rounded-[9px] border-2 border-[#CFC0A6] dark:border-[#3F3528] bg-[#F7F0E0] dark:bg-[#15120E] px-3 py-2.5 min-w-0"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold sm:text-sm">
                    Lộ vai khi chết
                  </div>
                  <div className="text-[11px] font-medium text-[#584836] dark:text-[#C6B9A4] leading-snug">
                    Mặc định tắt: Không lộ vai khi chết — chỉ người đã chết mới thấy vai trò của người sống và người đã chết
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.revealRoleOnDeath}
                  disabled={!isHost}
                  ariaLabel="Lộ vai khi chết"
                  onChange={(revealRoleOnDeath) => onUpdateSettings({ revealRoleOnDeath })}
                />
              </div>

              <div
                title="Tự động điều chỉnh nhẹ sức mạnh phe đang có chuỗi thắng liên tiếp ở ván sau"
                className="flex min-h-[44px] items-center justify-between gap-3 rounded-[9px] border-2 border-[#CFC0A6] dark:border-[#3F3528] bg-[#F7F0E0] dark:bg-[#15120E] px-3 py-2.5 min-w-0"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold sm:text-sm">
                    Tự cân bằng chuỗi thắng
                  </div>
                  <div className="text-[11px] font-medium text-[#584836] dark:text-[#C6B9A4] leading-snug">
                    Mặc định bật: Nếu một phe thắng 2+ ván liên tiếp, ván sau tự điều chỉnh nhẹ trọng số/vai để giữ cân bằng
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.autoStreakBalance ?? true}
                  disabled={!isHost}
                  ariaLabel="Tự cân bằng chuỗi thắng"
                  onChange={(autoStreakBalance) => onUpdateSettings({ autoStreakBalance })}
                />
              </div>

              <div className="min-w-0 rounded-[9px] border-2 border-[#CFC0A6] dark:border-[#3F3528] bg-[#F7F0E0] dark:bg-[#15120E] p-2.5 space-y-2">
                <span className="block font-display text-xs font-extrabold uppercase tracking-wider text-[#584836] dark:text-[#C6B9A4]">
                  Hòa phiếu
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                  {TIE_VOTE_BEHAVIOR_OPTIONS.map((opt) => (
                    <GameButton
                      key={opt.value}
                      variant={currentTieBehavior === opt.value ? 'gold' : 'lacquer'}
                      size="xs"
                      fullWidth
                      disabled={!isHost}
                      title={opt.description}
                      onClick={() => handleTieVoteChange(opt.value)}
                      className="min-h-[42px] min-w-0 px-2.5"
                    >
                      {opt.label}
                    </GameButton>
                  ))}
                </div>
              </div>

              <div className="min-w-0 rounded-[9px] border-2 border-[#CFC0A6] dark:border-[#3F3528] bg-[#F7F0E0] dark:bg-[#15120E] p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold sm:text-sm min-w-0">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#8F5E08] dark:text-[#F3CA68]" />
                    <span className="truncate">Sự kiện ngẫu nhiên</span>
                  </span>
                  <ToggleSwitch
                    checked={eventsEnabled}
                    disabled={!isHost}
                    ariaLabel="Sự kiện ngẫu nhiên"
                    onChange={() => handleToggleRule('eventsEnabled')}
                  />
                </div>
                <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-1.5 min-w-0">
                  {EVENT_FREQUENCY_OPTIONS.map((opt) => (
                    <GameButton
                      key={opt.value}
                      variant={currentEventFreq === opt.value ? 'gold' : 'lacquer'}
                      size="xs"
                      fullWidth
                      disabled={!isHost || !eventsEnabled}
                      title={opt.description}
                      onClick={() => handleEventFrequencyChange(opt.value)}
                      className="min-h-[40px] sm:min-h-[34px] min-w-0 px-2"
                    >
                      {opt.label}
                    </GameButton>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 min-w-0">
                <span className="block font-display text-xs font-extrabold uppercase tracking-wider text-[#584836] dark:text-[#C6B9A4]">
                  Quy tắc ({ruleToggles.length})
                </span>
                <div className="space-y-2 lg:max-h-[320px] lg:overflow-y-auto overscroll-contain custom-scrollbar pr-0.5">
                  {ruleToggles.map((rule) => {
                    const enabled = Boolean(settings.rules?.[rule.key]);
                    return (
                      <div
                        key={rule.key}
                        title={rule.description}
                        className={`flex min-h-[44px] min-w-0 items-center justify-between gap-3 rounded-[8px] border-2 px-3 py-2.5 ${
                          enabled
                            ? 'border-[#D4A548] bg-[#FFF5D6] dark:bg-[#282114]'
                            : 'border-[#CFC0A6] dark:border-[#3F3528] bg-[#FFFCF5] dark:bg-[#1A1612]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-extrabold leading-snug break-words">
                            {rule.title}
                          </div>
                          {rule.description && (
                            <div className="mt-0.5 text-[11px] font-medium text-[#584836] dark:text-[#C6B9A4] leading-snug">
                              {rule.description}
                            </div>
                          )}
                        </div>
                        <ToggleSwitch
                          checked={enabled}
                          disabled={!isHost}
                          ariaLabel={rule.title}
                          onChange={() => handleToggleRule(rule.key)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </GamePanel>
        </div>
      </div>
    );
  }
);

export default RoomSettingsPanel;
