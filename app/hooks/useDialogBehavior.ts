'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { lockScroll } from '../utils/scrollLock.utils';

type DialogBehaviorOptions = {
  /** Called when Escape is pressed, unless `canEscape` says something else owns it. */
  onEscape: () => void;
  /** Return false to leave Escape to a nested dialog or the panel stacked above this one. */
  canEscape?: () => boolean;
  /** Give focus back to the element that opened the dialog. Drawers that navigate away turn this off. */
  restoreFocus?: boolean;
};

/**
 * Shared behaviour for modals, side panels and drawers: focus moves in when the dialog opens,
 * Escape closes it, the page behind stops scrolling, and focus returns to the opener on close.
 * Handlers live in refs so a new `onClose` does not restart the mount effect and steal focus.
 */
export function useDialogBehavior<T extends HTMLElement>(
  panelRef: RefObject<T | null>,
  { onEscape, canEscape, restoreFocus = true }: DialogBehaviorOptions
) {
  const escapeRef = useRef(onEscape);
  const canEscapeRef = useRef(canEscape);

  useEffect(() => {
    escapeRef.current = onEscape;
    canEscapeRef.current = canEscape;
  }, [onEscape, canEscape]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (canEscapeRef.current && !canEscapeRef.current()) return;
      escapeRef.current();
    };
    document.addEventListener('keydown', onKey);

    const unlockScroll = lockScroll();

    return () => {
      document.removeEventListener('keydown', onKey);
      unlockScroll();
      if (restoreFocus) opener?.focus();
    };
    // Mount-only: this effect owns focus and scroll for as long as the dialog is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
