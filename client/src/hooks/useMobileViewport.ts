import { useCallback, useEffect, useRef, useState } from 'react';

export type FullscreenToggleResult =
  | 'entered'
  | 'exited'
  | 'ios_pwa_hint'
  | 'unsupported';

export interface MobileViewportState {
  isMobileTouch: boolean;
  isLandscape: boolean;
  isMobileLandscape: boolean;
  isFullscreen: boolean;
  canFullscreen: boolean;
  isIosSafari: boolean;
  isStandalone: boolean;
  keyboardInsetPx: number;
  toggleFullscreen: () => Promise<FullscreenToggleResult>;
}

interface VendorDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface VendorElement extends HTMLElement {
  webkitRequestFullscreen?: (options?: FullscreenOptions) => Promise<void> | void;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

interface ViewportSnapshot {
  layoutHeight: number;
  isMobileTouch: boolean;
  isLandscape: boolean;
  isMobileLandscape: boolean;
  isFullscreen: boolean;
  canFullscreen: boolean;
  isIosSafari: boolean;
  isStandalone: boolean;
  keyboardInsetPx: number;
}

const KEYBOARD_MIN_HEIGHT_PX = 80;
const AUTO_FULLSCREEN_CLICK_GUARD_MS = 450;

function getFullscreenElement(doc: Document): Element | null {
  const vendorDoc = doc as VendorDocument;
  return doc.fullscreenElement ?? vendorDoc.webkitFullscreenElement ?? null;
}

function checkCanFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as VendorDocument;
  const root = document.documentElement as VendorElement | null;
  if (!root) return false;

  const hasRequest =
    typeof root.requestFullscreen === 'function' ||
    typeof root.webkitRequestFullscreen === 'function';
  if (!hasRequest) return false;

  if (typeof doc.fullscreenEnabled === 'boolean') {
    return doc.fullscreenEnabled;
  }
  if (typeof doc.webkitFullscreenEnabled === 'boolean') {
    return doc.webkitFullscreenEnabled;
  }
  return true;
}

function detectIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPod|iPad/i.test(ua)) return true;
  // iPadOS 13+ desktop-class UA
  return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1;
}

function detectIosSafari(): boolean {
  if (!detectIosDevice() || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /AppleWebKit/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as NavigatorWithStandalone;
  if (nav.standalone === true) return true;
  if (typeof window.matchMedia === 'function') {
    if (window.matchMedia('(display-mode: fullscreen)').matches) return true;
    if (window.matchMedia('(display-mode: standalone)').matches) return true;
  }
  return false;
}

async function requestAppFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const root = document.documentElement as VendorElement | null;
  if (!root) return false;

  try {
    if (typeof root.requestFullscreen === 'function') {
      try {
        await root.requestFullscreen({ navigationUI: 'hide' });
      } catch {
        await root.requestFullscreen();
      }
      return true;
    }
    if (typeof root.webkitRequestFullscreen === 'function') {
      await root.webkitRequestFullscreen();
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

async function exitAppFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const doc = document as VendorDocument;
  try {
    if (typeof doc.exitFullscreen === 'function' && doc.fullscreenElement) {
      await doc.exitFullscreen();
      return true;
    }
    if (typeof doc.webkitExitFullscreen === 'function' && doc.webkitFullscreenElement) {
      await doc.webkitExitFullscreen();
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function readViewportSnapshot(): ViewportSnapshot {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      layoutHeight: 768,
      isMobileTouch: false,
      isLandscape: true,
      isMobileLandscape: false,
      isFullscreen: false,
      canFullscreen: false,
      isIosSafari: false,
      isStandalone: false,
      keyboardInsetPx: 0,
    };
  }

  const width = Math.max(1, Math.round(window.innerWidth));
  const height = Math.max(1, Math.round(window.innerHeight));
  const vv = window.visualViewport;

  let keyboardInsetPx = 0;
  if (vv) {
    const rawInset = Math.round(height - (vv.height + vv.offsetTop));
    keyboardInsetPx = rawInset > KEYBOARD_MIN_HEIGHT_PX ? rawInset : 0;
  }

  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const touchCapable =
    (typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0) ||
    'ontouchstart' in window;
  const narrowMobileWindow = width <= 640 || (width <= 960 && height <= 520);

  const isMobileTouch =
    coarsePointer || (touchCapable && width <= 960) || narrowMobileWindow;

  const screenPortrait =
    typeof window.screen?.orientation?.type === 'string' &&
    window.screen.orientation.type.startsWith('portrait');
  // Guard against older Android WebViews where portrait software keyboard shrinks innerHeight < innerWidth
  const isLandscape = width > height && !(width < 520 && screenPortrait);
  const isMobileLandscape = isMobileTouch && isLandscape && height <= 520;

  return {
    layoutHeight: height,
    isMobileTouch,
    isLandscape,
    isMobileLandscape,
    isFullscreen: Boolean(getFullscreenElement(document)),
    canFullscreen: checkCanFullscreen(),
    isIosSafari: detectIosSafari(),
    isStandalone: detectStandalone(),
    keyboardInsetPx,
  };
}

function applyRootViewportAttributes(snapshot: ViewportSnapshot): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--app-height', `${snapshot.layoutHeight}px`);
  root.style.setProperty('--keyboard-inset', `${snapshot.keyboardInsetPx}px`);

  if (snapshot.isMobileTouch) {
    root.setAttribute('data-mobile-touch', 'true');
  } else {
    root.removeAttribute('data-mobile-touch');
  }

  if (snapshot.isMobileLandscape) {
    root.setAttribute('data-mobile-landscape', 'true');
  } else {
    root.removeAttribute('data-mobile-landscape');
  }
}

export function useMobileViewport(): MobileViewportState {
  const [snapshot, setSnapshot] = useState<ViewportSnapshot>(() => {
    const initial = readViewportSnapshot();
    applyRootViewportAttributes(initial);
    return initial;
  });

  const manualExitInLandscapeRef = useRef<boolean>(false);
  const wasFullscreenRef = useRef<boolean>(snapshot.isFullscreen);
  const isLandscapeRef = useRef<boolean>(snapshot.isLandscape);
  const prevKeyboardInsetRef = useRef<number>(snapshot.keyboardInsetPx);
  const lastAutoEnteredAtRef = useRef<number>(0);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    let settleTimer: number | null = null;
    let rafId: number | null = null;

    const syncViewport = () => {
      const next = readViewportSnapshot();
      applyRootViewportAttributes(next);

      // Reset manual fullscreen exit flag once user rotates back to portrait
      if (!next.isLandscape) {
        manualExitInLandscapeRef.current = false;
      } else if (wasFullscreenRef.current && !next.isFullscreen) {
        // User exited fullscreen (via UI button or system Back/swipe) while in landscape
        manualExitInLandscapeRef.current = true;
      }

      // Snap back iOS Safari residual scroll offset when virtual keyboard closes
      if (prevKeyboardInsetRef.current > 0 && next.keyboardInsetPx === 0 && window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }

      wasFullscreenRef.current = next.isFullscreen;
      isLandscapeRef.current = next.isLandscape;
      prevKeyboardInsetRef.current = next.keyboardInsetPx;

      setSnapshot((prev) => {
        if (
          prev.layoutHeight === next.layoutHeight &&
          prev.isMobileTouch === next.isMobileTouch &&
          prev.isLandscape === next.isLandscape &&
          prev.isMobileLandscape === next.isMobileLandscape &&
          prev.isFullscreen === next.isFullscreen &&
          prev.canFullscreen === next.canFullscreen &&
          prev.isIosSafari === next.isIosSafari &&
          prev.isStandalone === next.isStandalone &&
          prev.keyboardInsetPx === next.keyboardInsetPx
        ) {
          return prev;
        }
        return next;
      });
    };

    const scheduleSettledSync = () => {
      syncViewport();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncViewport();
      });
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        settleTimer = null;
        syncViewport();
      }, 140);
    };

    syncViewport();

    const vv = window.visualViewport;
    const coarseMql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;
    const standaloneMql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;

    window.addEventListener('resize', syncViewport, { passive: true });
    window.addEventListener('orientationchange', scheduleSettledSync, { passive: true });
    document.addEventListener('fullscreenchange', scheduleSettledSync);
    document.addEventListener('webkitfullscreenchange', scheduleSettledSync);
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', syncViewport);
    coarseMql?.addEventListener?.('change', syncViewport);
    standaloneMql?.addEventListener?.('change', syncViewport);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', scheduleSettledSync);
      document.removeEventListener('fullscreenchange', scheduleSettledSync);
      document.removeEventListener('webkitfullscreenchange', scheduleSettledSync);
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
      coarseMql?.removeEventListener?.('change', syncViewport);
      standaloneMql?.removeEventListener?.('change', syncViewport);
    };
  }, []);

  // Auto-Fullscreen on Landscape (Android / Fullscreen-capable mobile browsers):
  // Arm a clean one-shot pointerdown/touchend gesture listener unless user manually exited in this landscape session.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (
      !snapshot.isMobileLandscape ||
      !snapshot.canFullscreen ||
      snapshot.isFullscreen ||
      manualExitInLandscapeRef.current
    ) {
      return;
    }

    let consumed = false;

    const disarm = () => {
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('touchend', handleTouchEnd, true);
    };

    const handlePointerDown = () => {
      if (consumed || manualExitInLandscapeRef.current || getFullscreenElement(document)) {
        disarm();
        return;
      }
      void requestAppFullscreen().then((entered) => {
        if (entered) {
          consumed = true;
          lastAutoEnteredAtRef.current = Date.now();
          disarm();
        }
      });
    };

    const handleTouchEnd = () => {
      if (consumed || manualExitInLandscapeRef.current || getFullscreenElement(document)) {
        disarm();
        return;
      }
      consumed = true;
      disarm();
      void requestAppFullscreen().then((entered) => {
        if (entered) {
          lastAutoEnteredAtRef.current = Date.now();
        }
      });
    };

    window.addEventListener('pointerdown', handlePointerDown, { capture: true, passive: true });
    window.addEventListener('touchend', handleTouchEnd, { capture: true, passive: true });

    return () => {
      disarm();
    };
  }, [snapshot.isMobileLandscape, snapshot.canFullscreen, snapshot.isFullscreen]);

  const toggleFullscreen = useCallback(async (): Promise<FullscreenToggleResult> => {
    if (typeof document === 'undefined') return 'unsupported';

    const activeFullscreen = Boolean(getFullscreenElement(document));
    if (activeFullscreen) {
      // Prevent immediate exit if auto-fullscreen just activated on pointerdown of this same tap
      if (Date.now() - lastAutoEnteredAtRef.current < AUTO_FULLSCREEN_CLICK_GUARD_MS) {
        return 'entered';
      }
      if (isLandscapeRef.current) {
        manualExitInLandscapeRef.current = true;
      }
      const exited = await exitAppFullscreen();
      return exited ? 'exited' : 'unsupported';
    }

    if (checkCanFullscreen()) {
      const entered = await requestAppFullscreen();
      if (entered) {
        manualExitInLandscapeRef.current = false;
        return 'entered';
      }
      if (detectIosDevice() && !detectStandalone()) {
        return 'ios_pwa_hint';
      }
      return 'unsupported';
    }

    if (detectIosDevice() && !detectStandalone()) {
      return 'ios_pwa_hint';
    }

    return 'unsupported';
  }, []);

  return {
    isMobileTouch: snapshot.isMobileTouch,
    isLandscape: snapshot.isLandscape,
    isMobileLandscape: snapshot.isMobileLandscape,
    isFullscreen: snapshot.isFullscreen,
    canFullscreen: snapshot.canFullscreen,
    isIosSafari: snapshot.isIosSafari,
    isStandalone: snapshot.isStandalone,
    keyboardInsetPx: snapshot.keyboardInsetPx,
    toggleFullscreen,
  };
}
