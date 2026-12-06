import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { soundService } from '../services/soundService';
import { emoteMusicService } from '../services/emoteMusicService';
import { setUiSfxVolume } from '../hooks/useUiSound';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';
export type UiScale = 0.9 | 1 | 1.1;
export type UiLanguage = 'vi' | 'en';

export interface UiPreferencesState {
  themeMode: ThemeMode;
  uiScale: UiScale;
  reducedEffects: boolean;
  language: UiLanguage;
  masterVolume: number;
  bgmVolume: number;
  sfxVolume: number;
}

export interface UiPreferencesContextValue extends UiPreferencesState {
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
  toggleLightDark: () => void;
  setUiScale: (scale: UiScale) => void;
  setReducedEffects: (enabled: boolean) => void;
  toggleReducedEffects: () => void;
  setLanguage: (lang: UiLanguage) => void;
  toggleLanguage: () => void;
  setMasterVolume: (v: number) => void;
  setBgmVolume: (v: number) => void;
  setSfxVolume: (v: number) => void;
}

export const UI_PREFS_STORAGE_KEY = 'masoi3d_ui_prefs_v1';

const DEFAULT_PREFS: UiPreferencesState = {
  themeMode: 'system',
  uiScale: 1,
  reducedEffects: false,
  language: 'vi',
  masterVolume: 1,
  bgmVolume: 0.7,
  sfxVolume: 0.7,
};

function clamp01(v: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(1, Math.round(v * 100) / 100));
}

function loadPrefs(): UiPreferencesState {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(UI_PREFS_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_PREFS,
        bgmVolume: clamp01(emoteMusicService.getVolume(), DEFAULT_PREFS.bgmVolume),
        sfxVolume: clamp01(soundService.getVolume(), DEFAULT_PREFS.sfxVolume),
      };
    }
    const parsed = JSON.parse(raw) as Partial<UiPreferencesState>;
    const themeMode: ThemeMode =
      parsed.themeMode === 'light' ||
      parsed.themeMode === 'dark' ||
      parsed.themeMode === 'system'
        ? parsed.themeMode
        : 'system';
    const uiScale: UiScale =
      parsed.uiScale === 0.9 || parsed.uiScale === 1 || parsed.uiScale === 1.1
        ? parsed.uiScale
        : 1;
    const language: UiLanguage = parsed.language === 'en' ? 'en' : 'vi';
    return {
      themeMode,
      uiScale,
      reducedEffects: Boolean(parsed.reducedEffects),
      language,
      masterVolume: clamp01(Number(parsed.masterVolume), DEFAULT_PREFS.masterVolume),
      bgmVolume: clamp01(Number(parsed.bgmVolume), DEFAULT_PREFS.bgmVolume),
      sfxVolume: clamp01(Number(parsed.sfxVolume), DEFAULT_PREFS.sfxVolume),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function getSystemDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

const UiPreferencesContext = createContext<UiPreferencesContextValue | null>(null);

export const UiPreferencesProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [prefs, setPrefs] = useState<UiPreferencesState>(loadPrefs);
  const [systemDark, setSystemDark] = useState<boolean>(getSystemDark);

  // Listen to OS prefers-color-scheme changes
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };
    setSystemDark(mq.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  const resolvedTheme: ResolvedTheme =
    prefs.themeMode === 'system' ? (systemDark ? 'dark' : 'light') : prefs.themeMode;

  // Apply DOM attributes & persist preferences
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.setAttribute('data-theme', resolvedTheme);
      root.style.colorScheme = resolvedTheme;
      root.style.setProperty('--ui-scale', String(prefs.uiScale));
      root.setAttribute('lang', prefs.language);

      if (prefs.reducedEffects) {
        root.setAttribute('data-lite-mode', 'true');
        root.classList.add('game-reduced-fx');
      } else {
        root.removeAttribute('data-lite-mode');
        root.classList.remove('game-reduced-fx');
      }

      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute('content', resolvedTheme === 'dark' ? '#0B0908' : '#1C1712');
      }
    }

    try {
      window.localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage errors
    }
  }, [prefs, resolvedTheme]);

  // Sync audio volumes with game audio services (Settings -> Services)
  useEffect(() => {
    const effectiveSfx = clamp01(prefs.masterVolume * prefs.sfxVolume, 0.65);
    const effectiveBgm = clamp01(prefs.masterVolume * prefs.bgmVolume, 0.7);
    setUiSfxVolume(effectiveSfx);
    if (Math.abs(soundService.getVolume() - effectiveSfx) > 0.005) {
      soundService.setVolume(effectiveSfx);
    }
    if (Math.abs(emoteMusicService.getVolume() - effectiveBgm) > 0.005) {
      emoteMusicService.setVolume(effectiveBgm);
    }
  }, [prefs.masterVolume, prefs.sfxVolume, prefs.bgmVolume]);

  // Reverse-sync direct service volume changes (VoiceAudioControls / CharacterStudio -> Settings & UI SFX)
  useEffect(() => {
    const unsubSfx = soundService.onVolumeChange((nextVol) => {
      const clamped = clamp01(nextVol, DEFAULT_PREFS.sfxVolume);
      setUiSfxVolume(clamped);
      setPrefs((prev) => {
        const currentEffective = clamp01(prev.masterVolume * prev.sfxVolume, 0.65);
        if (Math.abs(currentEffective - clamped) <= 0.005) {
          return prev;
        }
        const nextMaster = prev.masterVolume <= 0.01 && clamped > 0.01 ? 1 : prev.masterVolume;
        const nextSfx =
          nextMaster > 0.01 ? clamp01(clamped / nextMaster, prev.sfxVolume) : clamped;
        return { ...prev, masterVolume: nextMaster, sfxVolume: nextSfx };
      });
    });

    const unsubBgm = emoteMusicService.onVolumeChange((nextVol) => {
      const clamped = clamp01(nextVol, DEFAULT_PREFS.bgmVolume);
      setPrefs((prev) => {
        const currentEffective = clamp01(prev.masterVolume * prev.bgmVolume, 0.7);
        if (Math.abs(currentEffective - clamped) <= 0.005) {
          return prev;
        }
        const nextMaster = prev.masterVolume <= 0.01 && clamped > 0.01 ? 1 : prev.masterVolume;
        const nextBgm =
          nextMaster > 0.01 ? clamp01(clamped / nextMaster, prev.bgmVolume) : clamped;
        return { ...prev, masterVolume: nextMaster, bgmVolume: nextBgm };
      });
    });

    return () => {
      unsubSfx();
      unsubBgm();
    };
  }, []);

  const setThemeMode = useCallback((themeMode: ThemeMode) => {
    setPrefs((prev) => ({ ...prev, themeMode }));
  }, []);

  const toggleLightDark = useCallback(() => {
    setPrefs((prev) => {
      const current =
        prev.themeMode === 'system' ? (getSystemDark() ? 'dark' : 'light') : prev.themeMode;
      return { ...prev, themeMode: current === 'dark' ? 'light' : 'dark' };
    });
  }, []);

  const setUiScale = useCallback((uiScale: UiScale) => {
    setPrefs((prev) => ({ ...prev, uiScale }));
  }, []);

  const setReducedEffects = useCallback((reducedEffects: boolean) => {
    setPrefs((prev) => ({ ...prev, reducedEffects }));
  }, []);

  const toggleReducedEffects = useCallback(() => {
    setPrefs((prev) => ({ ...prev, reducedEffects: !prev.reducedEffects }));
  }, []);

  const setLanguage = useCallback((language: UiLanguage) => {
    setPrefs((prev) => ({ ...prev, language }));
  }, []);

  const toggleLanguage = useCallback(() => {
    setPrefs((prev) => ({ ...prev, language: prev.language === 'vi' ? 'en' : 'vi' }));
  }, []);

  const setMasterVolume = useCallback((v: number) => {
    setPrefs((prev) => ({ ...prev, masterVolume: clamp01(v, prev.masterVolume) }));
  }, []);

  const setBgmVolume = useCallback((v: number) => {
    setPrefs((prev) => ({ ...prev, bgmVolume: clamp01(v, prev.bgmVolume) }));
  }, []);

  const setSfxVolume = useCallback((v: number) => {
    setPrefs((prev) => ({ ...prev, sfxVolume: clamp01(v, prev.sfxVolume) }));
  }, []);

  const value = useMemo<UiPreferencesContextValue>(
    () => ({
      ...prefs,
      resolvedTheme,
      setThemeMode,
      toggleLightDark,
      setUiScale,
      setReducedEffects,
      toggleReducedEffects,
      setLanguage,
      toggleLanguage,
      setMasterVolume,
      setBgmVolume,
      setSfxVolume,
    }),
    [
      prefs,
      resolvedTheme,
      setThemeMode,
      toggleLightDark,
      setUiScale,
      setReducedEffects,
      toggleReducedEffects,
      setLanguage,
      toggleLanguage,
      setMasterVolume,
      setBgmVolume,
      setSfxVolume,
    ]
  );

  return (
    <UiPreferencesContext.Provider value={value}>
      {children}
    </UiPreferencesContext.Provider>
  );
};

export function useUiPreferences(): UiPreferencesContextValue {
  const ctx = useContext(UiPreferencesContext);
  if (!ctx) {
    throw new Error('useUiPreferences must be used inside UiPreferencesProvider');
  }
  return ctx;
}
