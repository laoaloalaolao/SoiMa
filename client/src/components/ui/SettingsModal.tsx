import React, { useMemo, useState } from 'react';
import {
  Globe,
  Keyboard,
  Mic,
  Monitor,
  Moon,
  Music,
  Play,
  Settings,
  Sliders,
  Sparkles,
  Sun,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  GameBadge,
  GameButton,
  GameModal,
  GamePanel,
  GameSlider,
  GameTabs,
  SettingIconMedallion,
  ToggleSwitch,
  type GameTabItem,
} from './index';
import {
  useUiPreferences,
  type ThemeMode,
  type UiScale,
} from '../../stores/uiPreferences';
import { useGameApp } from '../../stores/gameAppContext';
import { getUiStrings } from '../../config/uiI18n';
import { useUiSound } from '../../hooks/useUiSound';
import type { VoiceAudioSnapshot } from '../../types/game';

export interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  voiceSnapshot?: VoiceAudioSnapshot;
  onChangeVoiceVolume?: (v: number) => void;
  onChangeMicGain?: (v: number) => void;
}

type SettingsTabId = 'audio' | 'display' | 'controls';

export const SettingsModal = React.memo<SettingsModalProps>(function SettingsModal({
  open,
  onClose,
  voiceSnapshot,
  onChangeVoiceVolume,
  onChangeMicGain,
}) {
  const {
    themeMode,
    uiScale,
    reducedEffects,
    language,
    masterVolume,
    bgmVolume,
    sfxVolume,
    setThemeMode,
    setUiScale,
    setReducedEffects,
    setLanguage,
    setMasterVolume,
    setBgmVolume,
    setSfxVolume,
  } = useUiPreferences();
  const { voiceLinesEnabled, onToggleVoiceLines } = useGameApp();
  const { playTestSfx } = useUiSound();
  const t = getUiStrings(language);

  const [tab, setTab] = useState<SettingsTabId>('audio');

  const tabs = useMemo<ReadonlyArray<GameTabItem<SettingsTabId>>>(
    () => [
      { id: 'audio', label: t.tabAudio, icon: <Volume2 className="h-3.5 w-3.5" /> },
      { id: 'display', label: t.tabDisplay, icon: <Monitor className="h-3.5 w-3.5" /> },
      { id: 'controls', label: t.tabControls, icon: <Keyboard className="h-3.5 w-3.5" /> },
    ],
    [t.tabAudio, t.tabControls, t.tabDisplay]
  );

  const hotkeys = useMemo(
    () => [
      { key: 'Esc', label: t.hkPause },
      { key: 'C', label: t.hkChat },
      { key: 'P', label: t.hkPlayers },
      { key: 'R', label: t.hkIntel },
      { key: 'A', label: t.hkAura },
      { key: 'M', label: t.hkMic },
      { key: '[', label: t.hkLeftRail },
      { key: ']', label: t.hkRightRail },
    ],
    [t]
  );

  return (
    <GameModal
      open={open}
      onClose={onClose}
      title={t.settings}
      icon={<Settings className="h-4 w-4" />}
      tone="gold"
      size="lg"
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
          ariaLabel={t.settings}
        />

        {tab === 'audio' && (
          <div className="space-y-2.5 animate-ui-pop-in">
            <GamePanel noPadding className="px-3 py-2">
              <div className="flex items-center gap-3">
                <SettingIconMedallion tone="gold" size="md">
                  <Volume2 className="h-4 w-4" />
                </SettingIconMedallion>
                <div className="flex-1 min-w-0">
                  <GameSlider
                    label={t.masterVol}
                    value={masterVolume}
                    min={0}
                    max={1}
                    step={0.05}
                    valueDisplay={`${Math.round(masterVolume * 100)}%`}
                    onChange={setMasterVolume}
                  />
                </div>
              </div>
            </GamePanel>

            <GamePanel noPadding className="px-3 py-2">
              <div className="flex items-center gap-3">
                <SettingIconMedallion tone="sky" size="md">
                  <Music className="h-4 w-4" />
                </SettingIconMedallion>
                <div className="flex-1 min-w-0">
                  <GameSlider
                    label={t.bgmVol}
                    value={bgmVolume}
                    min={0}
                    max={1}
                    step={0.05}
                    valueDisplay={`${Math.round(bgmVolume * 100)}%`}
                    onChange={setBgmVolume}
                  />
                </div>
              </div>
            </GamePanel>

            <GamePanel noPadding className="px-3 py-2">
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <SettingIconMedallion tone="jade" size="md">
                  <Sliders className="h-4 w-4" />
                </SettingIconMedallion>
                <div className="flex-1 min-w-[140px]">
                  <GameSlider
                    label={t.sfxVol}
                    value={sfxVolume}
                    min={0}
                    max={1}
                    step={0.05}
                    valueDisplay={`${Math.round(sfxVolume * 100)}%`}
                    onChange={setSfxVolume}
                  />
                </div>
                <GameButton
                  variant="lacquer"
                  size="xs"
                  onClick={playTestSfx}
                  className="shrink-0"
                  icon={<Play className="h-3 w-3 fill-current" />}
                >
                  {t.testSfx}
                </GameButton>
              </div>
            </GamePanel>

            <GamePanel noPadding className="px-3 py-2">
              <div
                className="flex items-center justify-between gap-3"
                title="Bật hoặc tắt giọng lồng tiếng Nhật khi kích hoạt chiêu cuối"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <SettingIconMedallion tone="gold" size="md">
                    <Sparkles className="h-4 w-4" />
                  </SettingIconMedallion>
                  <span className="text-sm font-bold truncate">{t.animeVoice}</span>
                </div>
                <ToggleSwitch
                  checked={voiceLinesEnabled}
                  onChange={() => onToggleVoiceLines()}
                  ariaLabel={t.animeVoice}
                />
              </div>
            </GamePanel>

            {voiceSnapshot && onChangeVoiceVolume && (
              <GamePanel noPadding className="px-3 py-2">
                <div className="flex items-center gap-3">
                  <SettingIconMedallion tone="jade" size="md">
                    <Mic className="h-4 w-4" />
                  </SettingIconMedallion>
                  <div className="flex-1 min-w-0">
                    <GameSlider
                      label={t.voiceVol}
                      value={voiceSnapshot.voiceVolume}
                      min={0}
                      max={1}
                      step={0.05}
                      valueDisplay={`${Math.round(voiceSnapshot.voiceVolume * 100)}%`}
                      onChange={onChangeVoiceVolume}
                    />
                  </div>
                </div>
              </GamePanel>
            )}

            {voiceSnapshot && onChangeMicGain && (
              <GamePanel noPadding className="px-3 py-2">
                <div className="flex items-center gap-3">
                  <SettingIconMedallion tone="lacquer" size="md">
                    <Mic className="h-4 w-4" />
                  </SettingIconMedallion>
                  <div className="flex-1 min-w-0">
                    <GameSlider
                      label={t.micGain}
                      value={voiceSnapshot.micGain}
                      min={0}
                      max={2}
                      step={0.05}
                      valueDisplay={`${Math.round(voiceSnapshot.micGain * 100)}%`}
                      onChange={onChangeMicGain}
                    />
                  </div>
                </div>
              </GamePanel>
            )}
          </div>
        )}

        {tab === 'display' && (
          <div className="space-y-2.5 animate-ui-pop-in">
            <GamePanel noPadding className="px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-3">
                  <SettingIconMedallion tone="gold" size="md">
                    {themeMode === 'dark' ? (
                      <Moon className="h-4 w-4" />
                    ) : (
                      <Sun className="h-4 w-4" />
                    )}
                  </SettingIconMedallion>
                  <span className="text-sm font-bold">{t.themeLabel}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'system', label: t.themeSystem },
                      { id: 'light', label: t.themeLight },
                      { id: 'dark', label: t.themeDark },
                    ] as Array<{ id: ThemeMode; label: string }>
                  ).map((opt) => (
                    <GameButton
                      key={opt.id}
                      variant={themeMode === opt.id ? 'gold' : 'lacquer'}
                      size="xs"
                      onClick={() => setThemeMode(opt.id)}
                    >
                      {opt.label}
                    </GameButton>
                  ))}
                </div>
              </div>
            </GamePanel>

            <GamePanel noPadding className="px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-3">
                  <SettingIconMedallion tone="sky" size="md">
                    <Monitor className="h-4 w-4" />
                  </SettingIconMedallion>
                  <span className="text-sm font-bold">{t.uiScaleLabel}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {([0.9, 1, 1.1] as UiScale[]).map((s) => (
                    <GameButton
                      key={s}
                      variant={uiScale === s ? 'gold' : 'lacquer'}
                      size="xs"
                      onClick={() => setUiScale(s)}
                      className="font-mono-code tabular-nums"
                    >
                      {Math.round(s * 100)}%
                    </GameButton>
                  ))}
                </div>
              </div>
            </GamePanel>

            <GamePanel noPadding className="px-3 py-2">
              <div
                className="flex items-center justify-between gap-3"
                title="Tắt vệt sáng nút, hạt bụi vàng, vân giấy và chuyển động thừa"
              >
                <div className="flex items-center gap-3">
                  <SettingIconMedallion tone="jade" size="md">
                    <Zap className="h-4 w-4" />
                  </SettingIconMedallion>
                  <span className="text-sm font-bold">{t.liteMode}</span>
                </div>
                <ToggleSwitch
                  checked={reducedEffects}
                  onChange={setReducedEffects}
                  ariaLabel={t.liteMode}
                />
              </div>
            </GamePanel>

            <GamePanel noPadding className="px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-3">
                  <SettingIconMedallion tone="lacquer" size="md">
                    <Globe className="h-4 w-4" />
                  </SettingIconMedallion>
                  <span className="text-sm font-bold">{t.languageLabel}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <GameButton
                    variant={language === 'vi' ? 'gold' : 'lacquer'}
                    size="xs"
                    onClick={() => setLanguage('vi')}
                  >
                    Tiếng Việt
                  </GameButton>
                  <GameButton
                    variant={language === 'en' ? 'gold' : 'lacquer'}
                    size="xs"
                    onClick={() => setLanguage('en')}
                  >
                    English
                  </GameButton>
                </div>
              </div>
            </GamePanel>
          </div>
        )}

        {tab === 'controls' && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 animate-ui-pop-in">
            {hotkeys.map((hk) => (
              <GamePanel key={hk.key} noPadding className="px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#241C14] dark:text-[#F4EDE0]">
                    {hk.label}
                  </span>
                  <kbd className="inline-flex min-w-[30px] items-center justify-center rounded-[6px] border-2 border-[#241C14] dark:border-[#5A4A35] bg-[#F7F0E0] dark:bg-[#231E18] px-2 py-0.5 font-mono-code text-xs font-extrabold text-[#241C14] dark:text-[#F3CA68] shadow-paper-badge">
                    {hk.key}
                  </kbd>
                </div>
              </GamePanel>
            ))}
            <div className="sm:col-span-2 flex justify-end pt-1">
              <GameBadge variant="neutral" size="xs">
                Click 3D · Chọn mục tiêu · Kéo xoay góc nhìn
              </GameBadge>
            </div>
          </div>
        )}
      </div>
    </GameModal>
  );
});
