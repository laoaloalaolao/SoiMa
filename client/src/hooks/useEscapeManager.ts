import { useEffect, useId, useRef } from 'react';

export const ESC_PRIORITY = {
  MODAL: 100,
  POPOVER: 70,
  DRAWER: 50,
  CAMERA: 30,
  PAUSE: 10,
} as const;

interface EscapeEntry {
  id: string;
  priority: number;
  seq: number;
  handler: () => void;
}

const entries = new Map<string, EscapeEntry>();
let seqCounter = 0;
let listenerAttached = false;
let isDraggingSlider = false;

function isTypingInFormField(target: EventTarget | null): boolean {
  const el = (target instanceof HTMLElement ? target : document.activeElement) as HTMLElement | null;
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const input = el as HTMLInputElement;
    if (input.type === 'range') {
      return isDraggingSlider;
    }
    return input.type !== 'button' && input.type !== 'submit' && input.type !== 'checkbox';
  }
  return false;
}

function onGlobalPointerDown(event: PointerEvent): void {
  const target = event.target as HTMLElement | null;
  if (target && target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'range') {
    isDraggingSlider = true;
  }
}

function onGlobalPointerUp(): void {
  isDraggingSlider = false;
}

function onGlobalKeyDown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  if (isDraggingSlider || isTypingInFormField(event.target)) return;
  if (entries.size === 0) return;

  let top: EscapeEntry | null = null;
  for (const entry of entries.values()) {
    if (
      !top ||
      entry.priority > top.priority ||
      (entry.priority === top.priority && entry.seq > top.seq)
    ) {
      top = entry;
    }
  }

  if (top) {
    event.preventDefault();
    event.stopImmediatePropagation();
    top.handler();
  }
}

function ensureGlobalListeners(): void {
  if (listenerAttached || typeof window === 'undefined') return;
  listenerAttached = true;
  window.addEventListener('keydown', onGlobalKeyDown);
  window.addEventListener('pointerdown', onGlobalPointerDown, { passive: true });
  window.addEventListener('pointerup', onGlobalPointerUp, { passive: true });
  window.addEventListener('pointercancel', onGlobalPointerUp, { passive: true });
}

export function useEscapeHandler(
  active: boolean,
  priority: number,
  onEscape: () => void
): void {
  const id = useId();
  const handlerRef = useRef(onEscape);
  handlerRef.current = onEscape;

  useEffect(() => {
    if (!active) {
      entries.delete(id);
      return;
    }
    ensureGlobalListeners();
    seqCounter += 1;
    entries.set(id, {
      id,
      priority,
      seq: seqCounter,
      handler: () => handlerRef.current(),
    });
    return () => {
      entries.delete(id);
    };
  }, [active, priority, id]);
}
