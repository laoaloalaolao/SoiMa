import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Clock,
  Globe,
  Lock,
  Minus,
  Plus,
  Save,
  Shield,
  Sparkles,
} from 'lucide-react';
import {
  MysticBadge,
  MysticButton,
  MysticCard,
  MysticFoilCard,
  useMysticApp,
} from '../ui/MysticPrimitives';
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
  description: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  presets: readonly number[];
  accentClass: string;
  isHost: boolean;
  onCommit: (nextSeconds: number) => void;
}

const TimerSliderControl: React.FC<TimerSliderControlProps> = React.memo(
  function TimerSliderControl({
    id,
    label,
    description,
    value,
    min,
    max,
    step = 5,
    presets,
    accentClass,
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
      if (next !== value) {
        onCommit(next);
      }
    };

    const handlePreset = (sec: number) => {
      if (!isHost) return;
      const next = clamp(sec);
      setDraftValue(next);
      if (next !== value) {
        onCommit(next);
      }
    };

    const commitDraft = () => {
      if (!isHost) return;
      const next = clamp(draftValue);
      if (next !== value) {
        onCommit(next);
      }
    };

    return (
      <div className="rounded-xl border border-violet-500/20 bg-[#060711]/70 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <label htmlFor={id} className="text-sm font-semibold text-[#f1f5f9]">
              {label}
            </label>
            <p className="text-[11px] text-[#94a3b8]">{description}</p>
          </div>
          <span
            className={`font-mono-code text-base font-bold tabular-nums ${accentClass}`}
          >
            {draftValue}s
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={!isHost || draftValue <= min}
            onClick={() => handleStep(-step)}
            aria-label={`Giảm ${label} ${step} giây`}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-violet-500/25 bg-[#13162b] text-[#f1f5f9] transition hover:border-violet-400/50 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>

          <input
            id={id}
            type="range"
            min={min}
            max={max}
            step={step}
            disabled={!isHost}
            value={draftValue}
            onChange={(e) => setDraftValue(Number(e.target.value))}
            onMouseUp={commitDraft}
            onTouchEnd={commitDraft}
            onKeyUp={commitDraft}
            onBlur={commitDraft}
            className="h-2 flex-1 cursor-pointer appearance-none rounded-full bg-violet-950/80 accent-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
          />

          <button
            type="button"
            disabled={!isHost || draftValue >= max}
            onClick={() => handleStep(step)}
            aria-label={`Tăng ${label} ${step} giây`}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-violet-500/25 bg-[#13162b] text-[#f1f5f9] transition hover:border-violet-400/50 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {presets.map((sec) => {
            const active = value === sec;
            return (
              <button
                key={sec}
                type="button"
                disabled={!isHost}
                onClick={() => handlePreset(sec)}
                className={`min-h-[36px] flex-1 min-w-[52px] rounded-lg border px-2 py-1 font-mono-code text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  active
                    ? 'border-amber-400/75 bg-amber-500/20 text-amber-200'
                    : 'border-violet-500/20 bg-[#0c0e1d] text-[#cbd5e1] hover:border-violet-400/45 hover:text-white'
                } ${!isHost ? 'cursor-not-allowed opacity-65' : ''}`}
              >
                {sec}s
              </button>
            );
          })}
        </div>
      </div>
    );
  }
);

export const RoomSettingsPanel: React.FC<RoomSettingsPanelProps> = React.memo(
  function RoomSettingsPanel({ room, isHost, onUpdateSettings }) {
    const { onUpdateVisibility, isActionPending } = useMysticApp();
    const reducedMotion = useReducedMotion();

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
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Room Name/Visibility + Phase Timers */}
        <div className="space-y-5 lg:col-span-6">
          <MysticCard
            as="section"
            variant="elevated"
            glow="amethyst"
            padding="lg"
            aria-labelledby="room-visibility-heading"
          >
            <form onSubmit={handleSaveRoomMeta} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-500/20 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-400/35 bg-violet-500/15 text-violet-300">
                    {room.isPublic ? (
                      <Globe className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Lock className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <h2
                      id="room-visibility-heading"
                      className="font-mystic text-base font-bold text-[#f1f5f9]"
                    >
                      Thông Tin &amp; Hiển Thị Phòng
                    </h2>
                    <p className="text-xs text-[#94a3b8]">
                      Đặt tên phòng và chọn Công Khai / Riêng Tư
                    </p>
                  </div>
                </div>
                {!isHost && (
                  <MysticBadge variant="slate" size="xs" icon={<Lock className="h-3 w-3" />}>
                    Chỉ chủ phòng sửa
                  </MysticBadge>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="settings-room-name"
                    className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]"
                  >
                    Tên phòng
                  </label>
                  <span className="font-mono-code text-[11px] text-[#94a3b8]">
                    {draftRoomName.length}/40
                  </span>
                </div>
                <input
                  id="settings-room-name"
                  type="text"
                  maxLength={40}
                  disabled={!isHost}
                  value={draftRoomName}
                  onChange={(e) => setDraftRoomName(e.target.value)}
                  placeholder="Nhập tên phòng..."
                  className="min-h-[44px] w-full rounded-xl border border-violet-500/30 bg-[#060711]/85 px-3.5 py-2 text-sm text-[#f1f5f9] placeholder:text-[#94a3b8]/65 outline-none transition focus:border-amber-400/75 disabled:cursor-not-allowed disabled:opacity-65"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                  Chế độ hiển thị
                </span>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-violet-500/25 bg-[#060711]/85 p-1">
                  <button
                    type="button"
                    disabled={!isHost}
                    aria-pressed={draftPublic}
                    onClick={() => setDraftPublic(true)}
                    className={`min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      draftPublic
                        ? 'border border-emerald-400/55 bg-emerald-500/20 text-emerald-100'
                        : 'border border-transparent text-[#cbd5e1] hover:bg-violet-500/15'
                    } ${!isHost ? 'cursor-not-allowed opacity-65' : ''}`}
                  >
                    <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Công Khai</span>
                  </button>

                  <button
                    type="button"
                    disabled={!isHost}
                    aria-pressed={!draftPublic}
                    onClick={() => setDraftPublic(false)}
                    className={`min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      !draftPublic
                        ? 'border border-amber-400/55 bg-amber-500/20 text-amber-100'
                        : 'border border-transparent text-[#cbd5e1] hover:bg-violet-500/15'
                    } ${!isHost ? 'cursor-not-allowed opacity-65' : ''}`}
                  >
                    <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Riêng Tư</span>
                  </button>
                </div>
              </div>

              {isHost && (
                <MysticButton
                  type="submit"
                  variant="primary"
                  size="md"
                  fullWidth
                  loading={isUpdatingVisibility}
                  disabled={isUpdatingVisibility || !visibilityDirty}
                  icon={<Save className="h-4 w-4" />}
                >
                  Lưu tên &amp; chế độ phòng
                </MysticButton>
              )}
            </form>
          </MysticCard>

          <MysticFoilCard
            as="section"
            variant="elevated"
            glow="gold"
            foilTone="gold"
            padding="lg"
            maxTiltDeg={2.4}
            aria-labelledby="phase-timers-heading"
            className="space-y-3.5"
          >
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-violet-500/20 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="phase-timers-heading"
                    className="font-mystic text-base font-bold text-[#f1f5f9]"
                  >
                    Thời Gian Các Pha
                  </h2>
                  <p className="text-xs text-[#94a3b8]">
                    Điều chỉnh tốc độ diễn biến ngày và đêm
                  </p>
                </div>
              </div>
              {!isHost && (
                <MysticBadge variant="slate" size="xs" icon={<Lock className="h-3 w-3" />}>
                  Chỉ xem
                </MysticBadge>
              )}
            </div>

            <div className="relative z-10 space-y-3.5">
              <TimerSliderControl
                id="timer-discussion"
                label="Thảo luận ban ngày"
                description="Thời gian tranh luận tìm Ma Sói mỗi sáng (30s – 300s)"
                value={settings.discussionTimeSec}
                min={TIMER_BOUNDS.discussionTimeSec.min}
                max={TIMER_BOUNDS.discussionTimeSec.max}
                presets={DISCUSSION_PRESETS}
                accentClass="text-amber-300"
                isHost={isHost}
                onCommit={(discussionTimeSec) => onUpdateSettings({ discussionTimeSec })}
              />

              <TimerSliderControl
                id="timer-night"
                label="Hành động ban đêm"
                description="Thời gian mỗi pha đêm cho vai trò đặc biệt (10s – 90s)"
                value={settings.nightActionTimeSec}
                min={TIMER_BOUNDS.nightActionTimeSec.min}
                max={TIMER_BOUNDS.nightActionTimeSec.max}
                presets={NIGHT_PRESETS}
                accentClass="text-violet-300"
                isHost={isHost}
                onCommit={(nightActionTimeSec) => onUpdateSettings({ nightActionTimeSec })}
              />

              <TimerSliderControl
                id="timer-voting"
                label="Bỏ phiếu treo cổ"
                description="Thời gian chốt phiếu treo cổ cuối ngày (15s – 120s)"
                value={settings.votingTimeSec}
                min={TIMER_BOUNDS.votingTimeSec.min}
                max={TIMER_BOUNDS.votingTimeSec.max}
                presets={VOTING_PRESETS}
                accentClass="text-rose-300"
                isHost={isHost}
                onCommit={(votingTimeSec) => onUpdateSettings({ votingTimeSec })}
              />
            </div>
          </MysticFoilCard>
        </div>

        {/* Right Column: Rules, Tie Vote, Events Frequency */}
        <div className="space-y-5 lg:col-span-6">
          <MysticCard
            as="section"
            variant="default"
            glow="amethyst"
            padding="lg"
            aria-labelledby="game-rules-heading"
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-500/20 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
                  <Shield className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="game-rules-heading"
                    className="font-mystic text-base font-bold text-[#f1f5f9]"
                  >
                    Luật Chơi &amp; Biến Thể
                  </h2>
                  <p className="text-xs text-[#94a3b8]">
                    Tùy chỉnh quy tắc phán quyết và kỹ năng vai trò
                  </p>
                </div>
              </div>
              {!isHost && (
                <MysticBadge variant="slate" size="xs" icon={<Lock className="h-3 w-3" />}>
                  Chỉ xem
                </MysticBadge>
              )}
            </div>

            {/* Reveal Role On Death */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-violet-500/25 bg-[#060711]/70 px-3.5 py-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#f1f5f9]">
                  Tiết lộ vai trò khi bị loại
                </div>
                <p className="mt-0.5 text-xs text-[#94a3b8]">
                  {settings.revealRoleOnDeath
                    ? 'Hiển thị vai trò thật của người chết vào sáng hôm sau'
                    : 'Ẩn bí mật vai trò cho đến khi trận đấu kết thúc'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.revealRoleOnDeath}
                aria-label="Tiết lộ vai trò khi bị loại"
                disabled={!isHost}
                onClick={() =>
                  isHost &&
                  onUpdateSettings({ revealRoleOnDeath: !settings.revealRoleOnDeath })
                }
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  settings.revealRoleOnDeath
                    ? 'border-amber-400/70 bg-amber-500'
                    : 'border-violet-500/30 bg-[#13162b]'
                } ${!isHost ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
              >
                <motion.span
                  animate={{ x: settings.revealRoleOnDeath ? 24 : 4 }}
                  transition={
                    reducedMotion
                      ? { duration: 0.01 }
                      : { type: 'spring', stiffness: 520, damping: 32 }
                  }
                  className="inline-block h-5 w-5 rounded-full bg-white shadow"
                />
              </button>
            </div>

            {/* Tie Vote Behavior */}
            <div className="rounded-xl border border-violet-500/20 bg-[#060711]/70 p-3.5 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                Xử lý khi hòa phiếu
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {TIE_VOTE_BEHAVIOR_OPTIONS.map((opt) => {
                  const active = currentTieBehavior === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={!isHost}
                      onClick={() => handleTieVoteChange(opt.value)}
                      className={`min-h-[44px] flex flex-col items-start rounded-xl border p-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'border-amber-400/65 bg-amber-500/20 text-amber-100'
                          : 'border-violet-500/20 bg-[#0c0e1d] text-[#cbd5e1] hover:border-violet-400/45'
                      } ${!isHost ? 'cursor-not-allowed opacity-65' : ''}`}
                    >
                      <span className="text-xs font-semibold">{opt.label}</span>
                      <span className="mt-0.5 text-[11px] leading-snug text-[#94a3b8]">
                        {opt.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Random Day/Night Events Toggle & Frequency */}
            <div className="rounded-xl border border-violet-500/25 bg-violet-950/20 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#f1f5f9]">
                    <Sparkles className="h-4 w-4 text-violet-300 shrink-0" aria-hidden="true" />
                    <span>Sự kiện Ngày / Đêm ngẫu nhiên</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#94a3b8]">
                    9 sự kiện biến động (Trăng Máu, Đêm Sương Mù, Ngày Phán Quyết...)
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={eventsEnabled}
                  aria-label="Sự kiện Ngày / Đêm ngẫu nhiên"
                  disabled={!isHost}
                  onClick={() => handleToggleRule('eventsEnabled')}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    eventsEnabled
                      ? 'border-violet-400/70 bg-violet-500'
                      : 'border-violet-500/30 bg-[#13162b]'
                  } ${!isHost ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                >
                  <motion.span
                    animate={{ x: eventsEnabled ? 24 : 4 }}
                    transition={
                      reducedMotion
                        ? { duration: 0.01 }
                        : { type: 'spring', stiffness: 520, damping: 32 }
                    }
                    className="inline-block h-5 w-5 rounded-full bg-white shadow"
                  />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {EVENT_FREQUENCY_OPTIONS.map((opt) => {
                  const active = currentEventFreq === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={!isHost || !eventsEnabled}
                      onClick={() => handleEventFrequencyChange(opt.value)}
                      title={opt.description}
                      className={`min-h-[40px] rounded-xl border px-2 py-1.5 text-center text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'border-violet-400/65 bg-violet-500/25 text-violet-100'
                          : 'border-violet-500/20 bg-[#060711]/70 text-[#cbd5e1] hover:border-violet-400/45'
                      } ${!isHost || !eventsEnabled ? 'cursor-not-allowed opacity-55' : ''}`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Individual Role & Gameplay Rule Modifiers */}
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                Quy tắc chi tiết ({ruleToggles.length})
              </div>
              <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                {ruleToggles.map((rule) => {
                  const enabled = Boolean(settings.rules?.[rule.key]);
                  return (
                    <div
                      key={rule.key}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                        enabled
                          ? 'border-amber-400/45 bg-amber-500/10'
                          : 'border-violet-500/20 bg-[#060711]/65'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#f1f5f9] sm:text-sm">
                          {rule.title}
                        </div>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[#94a3b8]">
                          {rule.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        aria-label={rule.title}
                        disabled={!isHost}
                        onClick={() => handleToggleRule(rule.key)}
                        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          enabled
                            ? 'border-amber-400/70 bg-amber-500'
                            : 'border-violet-500/30 bg-[#13162b]'
                        } ${!isHost ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                      >
                        <motion.span
                          animate={{ x: enabled ? 24 : 4 }}
                          transition={
                            reducedMotion
                              ? { duration: 0.01 }
                              : { type: 'spring', stiffness: 520, damping: 32 }
                          }
                          className="inline-block h-5 w-5 rounded-full bg-white shadow"
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </MysticCard>
        </div>
      </div>
    );
  }
);

export default RoomSettingsPanel;
