/**
 * Centralized keyboard shortcut registry and key-matching utilities.
 *
 * Keeps shortcuts discoverable, prevents conflicts with browser/OS shortcuts
 * and editable form controls, and provides screen-reader-friendly labels.
 */

const RESERVED_MODIFIER_KEYS = new Set([
  't',
  'w',
  'r',
  'n',
  'l',
  'f',
  'p',
  's',
  'c',
  'v',
  'x',
  'z',
  'a',
  'tab',
]);

const KEY_SPOKEN_NAMES = {
  '?': 'Question mark',
  '/': 'Slash',
  escape: 'Escape',
  enter: 'Enter',
  space: 'Space',
  ' ': 'Space',
};

/**
 * Returns true when the event target is an editable field or widget where
 * single-key or chord shortcuts must not disrupt typing.
 */
export function isEditableTarget(target) {
  if (!target || typeof target !== 'object') {
    return false;
  }

  const tagName = typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }

  if (target.isContentEditable === true) {
    return true;
  }

  if (typeof target.getAttribute === 'function') {
    const contentEditable = target.getAttribute('contenteditable');
    if (contentEditable === '' || contentEditable === 'true' || contentEditable === 'plaintext-only') {
      return true;
    }

    const role = target.getAttribute('role');
    if (role === 'textbox' || role === 'searchbox' || role === 'combobox') {
      return true;
    }
  }

  return false;
}

/**
 * Returns true if the keyboard event uses browser/OS modifiers (Ctrl/Cmd/Alt)
 * that should not be intercepted by plain application shortcuts.
 */
export function hasBrowserOrOsConflict(event) {
  if (!event) return false;
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return true;
  }
  const key = typeof event.key === 'string' ? event.key.toLowerCase() : '';
  if ((event.ctrlKey || event.metaKey) && RESERVED_MODIFIER_KEYS.has(key)) {
    return true;
  }
  return false;
}

/**
 * Normalizes a KeyboardEvent key into a consistent registry token.
 */
export function normalizeEventKey(event) {
  if (!event || typeof event.key !== 'string') {
    return '';
  }
  if (event.key === '?') {
    return '?';
  }
  if (event.key === 'Escape' || event.key === 'Esc') {
    return 'Escape';
  }
  return event.key.length === 1 ? event.key.toLowerCase() : event.key;
}

/**
 * Formats a shortcut key sequence (e.g. "g h" or "?") for screen readers.
 */
export function formatKeysForScreenReader(keys) {
  if (!keys) return '';
  const parts = String(keys).trim().split(/\s+/);
  return parts
    .map((part) => {
      const lower = part.toLowerCase();
      return KEY_SPOKEN_NAMES[lower] || (part.length === 1 ? part.toUpperCase() : part);
    })
    .join(' then ');
}

/**
 * Checks whether a user permission set satisfies a shortcut's requiredPermission.
 * Note: Backend authorization remains authoritative; this only gates UI actions.
 */
export function hasShortcutPermission(shortcut, permissions) {
  if (!shortcut?.requiredPermission) {
    return true;
  }
  if (!permissions) {
    return false;
  }
  if (Array.isArray(permissions)) {
    return permissions.includes(shortcut.requiredPermission);
  }
  if (permissions instanceof Set) {
    return permissions.has(shortcut.requiredPermission);
  }
  return Boolean(permissions[shortcut.requiredPermission]);
}

/**
 * Filters shortcuts by search query and optional user permissions.
 */
export function filterShortcuts(shortcuts, { query = '', permissions = null } = {}) {
  const normalizedQuery = query.trim().toLowerCase();

  return shortcuts.filter((shortcut) => {
    if (!hasShortcutPermission(shortcut, permissions)) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }

    const haystack = [
      shortcut.label,
      shortcut.description,
      shortcut.category,
      shortcut.keys,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}

/**
 * Evaluates a KeyboardEvent against the registered shortcuts.
 * Returns { matchedShortcut, nextPrefix, handled }.
 */
export function resolveShortcutKeyDown({
  event,
  shortcuts,
  enabled = true,
  pendingPrefix = '',
  permissions = null,
}) {
  if (!event || hasBrowserOrOsConflict(event)) {
    return { matchedShortcut: null, nextPrefix: '', handled: false };
  }

  const key = normalizeEventKey(event);
  if (!key || key === 'Shift' || key === 'Control' || key === 'Alt' || key === 'Meta') {
    return { matchedShortcut: null, nextPrefix: pendingPrefix, handled: false };
  }

  const inEditable = isEditableTarget(event.target);

  // 1. Check active chord completions and single-key shortcuts (respecting allowInInput / alwaysEnabled)
  for (const shortcut of shortcuts) {
    if (!hasShortcutPermission(shortcut, permissions)) {
      continue;
    }

    const isAlwaysActive = Boolean(shortcut.alwaysEnabled);
    if (!enabled && !isAlwaysActive) {
      continue;
    }

    if (inEditable && !shortcut.allowInInput) {
      continue;
    }

    if (typeof shortcut.isActive === 'function' && !shortcut.isActive()) {
      continue;
    }

    const parts = String(shortcut.keys).trim().split(/\s+/);
    if (parts.length === 2 && pendingPrefix === parts[0] && key === parts[1]) {
      return { matchedShortcut: shortcut, nextPrefix: '', handled: true };
    }
    if (parts.length === 1 && parts[0] === key && !pendingPrefix) {
      return { matchedShortcut: shortcut, nextPrefix: '', handled: true };
    }
  }

  if (!enabled || inEditable) {
    return { matchedShortcut: null, nextPrefix: '', handled: false };
  }

  // 2. Check if this key starts a two-key chord sequence
  const startsChord = shortcuts.some((shortcut) => {
    if (!hasShortcutPermission(shortcut, permissions)) return false;
    if (typeof shortcut.isActive === 'function' && !shortcut.isActive()) return false;
    const parts = String(shortcut.keys).trim().split(/\s+/);
    return parts.length === 2 && parts[0] === key;
  });

  if (startsChord && !pendingPrefix) {
    return { matchedShortcut: null, nextPrefix: key, handled: true };
  }

  return { matchedShortcut: null, nextPrefix: '', handled: false };
}

/**
 * Creates the default DevFlow shortcut definitions.
 */
export function createDefaultShortcuts({
  onOpenHelp,
  onCloseOverlay,
  onNavigateHome,
  onOpenIssues,
  onOpenApiDocs,
  isHelpOpen = false,
}) {
  return [
    {
      id: 'open-shortcut-help',
      keys: '?',
      label: 'Show keyboard shortcuts',
      description: 'Open this searchable keyboard shortcuts reference overlay.',
      category: 'General',
      action: onOpenHelp,
    },
    {
      id: 'close-overlay',
      keys: 'Escape',
      label: 'Close active overlay',
      description: 'Dismiss the keyboard shortcuts overlay or active dialog.',
      category: 'General',
      allowInInput: true,
      alwaysEnabled: true,
      isActive: () => isHelpOpen,
      action: onCloseOverlay,
    },
    {
      id: 'navigate-home',
      keys: 'g h',
      label: 'Go to Home',
      description: 'Navigate to the DevFlow workspace home page.',
      category: 'Navigation',
      action: onNavigateHome,
    },
    {
      id: 'open-issues',
      keys: 'g i',
      label: 'Explore student issues',
      description: 'Open the DevFlow GitHub issues list in a new tab.',
      category: 'Navigation',
      action: onOpenIssues,
    },
    {
      id: 'open-api-docs',
      keys: 'g d',
      label: 'Open API documentation',
      description: 'Navigate to the DevFlow API documentation endpoint.',
      category: 'Navigation',
      action: onOpenApiDocs,
    },
  ];
}
