import { useEffect, useMemo, useRef, useState } from 'react';
import { filterShortcuts, formatKeysForScreenReader } from '../shortcuts/shortcutRegistry.js';

function groupByCategory(shortcuts) {
  const groups = new Map();
  for (const shortcut of shortcuts) {
    const category = shortcut.category || 'General';
    if (!groups.has(category)) {
      groups.set(category, []);
    }
    groups.get(category).push(shortcut);
  }
  return Array.from(groups.entries());
}

export default function ShortcutHelpOverlay({
  isOpen,
  onClose,
  shortcuts,
  enabled,
  onToggleEnabled,
  permissions = null,
}) {
  const [query, setQuery] = useState('');
  const searchInputRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement;
      setQuery('');
      window.requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    } else if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
  }, [isOpen]);

  const filtered = useMemo(
    () => filterShortcuts(shortcuts, { query, permissions }),
    [shortcuts, query, permissions]
  );

  const grouped = useMemo(() => groupByCategory(filtered), [filtered]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="shortcut-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="shortcut-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcut-help-title"
        aria-describedby="shortcut-help-desc"
      >
        <header className="shortcut-dialog-header">
          <div>
            <h2 id="shortcut-help-title">Keyboard shortcuts</h2>
            <p id="shortcut-help-desc" className="shortcut-dialog-subtitle">
              Navigate DevFlow faster. Shortcuts pause automatically while typing in inputs.
            </p>
          </div>
          <button
            type="button"
            className="shortcut-close-btn"
            onClick={onClose}
            aria-label="Close keyboard shortcuts overlay"
          >
            ✕
          </button>
        </header>

        <div className="shortcut-toolbar">
          <div className="shortcut-search-wrap">
            <label htmlFor="shortcut-search-input" className="sr-only">
              Search keyboard shortcuts
            </label>
            <input
              id="shortcut-search-input"
              ref={searchInputRef}
              type="search"
              className="shortcut-search-input"
              placeholder="Search shortcuts by action or key..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search keyboard shortcuts"
            />
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            className={`shortcut-toggle ${enabled ? 'is-on' : 'is-off'}`}
            onClick={() => onToggleEnabled(!enabled)}
          >
            <span className="shortcut-toggle-dot" aria-hidden="true" />
            <span>{enabled ? 'Shortcuts enabled' : 'Shortcuts disabled'}</span>
          </button>
        </div>

        {!enabled && (
          <p className="shortcut-disabled-banner" role="status">
            Global shortcuts are currently disabled. Press Escape to close this dialog or toggle them back on above.
          </p>
        )}

        <div className="shortcut-list-container">
          {grouped.length === 0 ? (
            <div className="shortcut-empty" role="status">
              <p>No shortcuts match &ldquo;{query}&rdquo;.</p>
              <button
                type="button"
                className="secondary shortcut-clear-btn"
                onClick={() => {
                  setQuery('');
                  searchInputRef.current?.focus();
                }}
              >
                Clear search
              </button>
            </div>
          ) : (
            grouped.map(([category, items]) => (
              <div key={category} className="shortcut-group">
                <h3 className="shortcut-group-title">{category}</h3>
                <ul className="shortcut-list">
                  {items.map((shortcut) => {
                    const keyTokens = String(shortcut.keys).trim().split(/\s+/);
                    const spokenKeys = formatKeysForScreenReader(shortcut.keys);
                    return (
                      <li key={shortcut.id} className="shortcut-item">
                        <div className="shortcut-item-text">
                          <span className="shortcut-item-label">{shortcut.label}</span>
                          {shortcut.description && (
                            <span className="shortcut-item-desc">{shortcut.description}</span>
                          )}
                        </div>
                        <div className="shortcut-keys">
                          <span className="sr-only">Shortcut: {spokenKeys}</span>
                          <span aria-hidden="true" className="shortcut-kbd-group">
                            {keyTokens.map((token, idx) => (
                              <span key={`${shortcut.id}-${token}-${idx}`} className="shortcut-kbd-wrap">
                                {idx > 0 && <span className="shortcut-then">then</span>}
                                <kbd className="shortcut-kbd">{token}</kbd>
                              </span>
                            ))}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
