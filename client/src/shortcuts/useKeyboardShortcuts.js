import { useCallback, useEffect, useRef, useState } from 'react';
import { resolveShortcutKeyDown } from './shortcutRegistry.js';

const STORAGE_KEY = 'devflow.shortcuts.enabled';
const CHORD_TIMEOUT_MS = 1000;

function readStoredPreference() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'false') return false;
    if (raw === 'true') return true;
  } catch {
    // Ignore storage errors in restricted environments
  }
  return true;
}

function writeStoredPreference(enabled) {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

/**
 * Registers global keyboard shortcuts with focus-context awareness,
 * two-key chord support, and an enable/disable preference.
 */
export function useKeyboardShortcuts({ shortcuts, permissions = null }) {
  const [enabled, setEnabledState] = useState(() => readStoredPreference());
  const [pendingPrefix, setPendingPrefix] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const timerRef = useRef(null);

  const clearChordTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const setEnabled = useCallback((nextValue) => {
    setEnabledState((prev) => {
      const resolved = typeof nextValue === 'function' ? nextValue(prev) : Boolean(nextValue);
      writeStoredPreference(resolved);
      setAnnouncement(resolved ? 'Keyboard shortcuts enabled.' : 'Keyboard shortcuts disabled.');
      return resolved;
    });
    setPendingPrefix('');
    clearChordTimer();
  }, [clearChordTimer]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const result = resolveShortcutKeyDown({
        event,
        shortcuts,
        enabled,
        pendingPrefix,
        permissions,
      });

      if (!result.handled) {
        if (pendingPrefix) {
          setPendingPrefix('');
          clearChordTimer();
        }
        return;
      }

      event.preventDefault();

      if (result.nextPrefix) {
        clearChordTimer();
        setPendingPrefix(result.nextPrefix);
        setAnnouncement(`Waiting for next key after ${result.nextPrefix}.`);
        timerRef.current = window.setTimeout(() => {
          setPendingPrefix('');
          timerRef.current = null;
        }, CHORD_TIMEOUT_MS);
        return;
      }

      clearChordTimer();
      setPendingPrefix('');

      if (result.matchedShortcut && typeof result.matchedShortcut.action === 'function') {
        result.matchedShortcut.action(event);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [shortcuts, enabled, pendingPrefix, permissions, clearChordTimer]);

  useEffect(() => () => clearChordTimer(), [clearChordTimer]);

  return {
    enabled,
    setEnabled,
    pendingPrefix,
    announcement,
  };
}
