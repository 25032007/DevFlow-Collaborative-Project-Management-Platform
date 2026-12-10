import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import {
  createDefaultShortcuts,
  filterShortcuts,
  formatKeysForScreenReader,
  hasBrowserOrOsConflict,
  isEditableTarget,
  resolveShortcutKeyDown,
} from '../src/shortcuts/shortcutRegistry.js';

function makeElement({ tagName = 'DIV', isContentEditable = false, attrs = {} } = {}) {
  return {
    tagName,
    isContentEditable,
    getAttribute: (name) => (Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null),
  };
}

test('isEditableTarget detects form inputs, textareas, selects, and contenteditable elements', () => {
  assert.equal(isEditableTarget(makeElement({ tagName: 'INPUT' })), true);
  assert.equal(isEditableTarget(makeElement({ tagName: 'TEXTAREA' })), true);
  assert.equal(isEditableTarget(makeElement({ tagName: 'SELECT' })), true);
  assert.equal(isEditableTarget(makeElement({ tagName: 'DIV', isContentEditable: true })), true);
  assert.equal(
    isEditableTarget(makeElement({ tagName: 'DIV', attrs: { contenteditable: 'true' } })),
    true
  );
  assert.equal(isEditableTarget(makeElement({ tagName: 'DIV', attrs: { role: 'textbox' } })), true);
  assert.equal(isEditableTarget(makeElement({ tagName: 'DIV', attrs: { role: 'searchbox' } })), true);
  assert.equal(isEditableTarget(makeElement({ tagName: 'BUTTON' })), false);
  assert.equal(isEditableTarget(makeElement({ tagName: 'DIV' })), false);
});

test('hasBrowserOrOsConflict ignores Ctrl, Meta, and Alt key combinations', () => {
  assert.equal(hasBrowserOrOsConflict({ key: 'k', ctrlKey: true }), true);
  assert.equal(hasBrowserOrOsConflict({ key: 't', metaKey: true }), true);
  assert.equal(hasBrowserOrOsConflict({ key: 'h', altKey: true }), true);
  assert.equal(hasBrowserOrOsConflict({ key: '?', shiftKey: true }), false);
});

test('resolveShortcutKeyDown matches single-key and two-key chord shortcuts', () => {
  let helpOpened = false;
  let navigatedHome = false;

  const shortcuts = createDefaultShortcuts({
    onOpenHelp: () => {
      helpOpened = true;
    },
    onCloseOverlay: () => {},
    onNavigateHome: () => {
      navigatedHome = true;
    },
    onOpenIssues: () => {},
    onOpenApiDocs: () => {},
    isHelpOpen: false,
  });

  const buttonTarget = makeElement({ tagName: 'BUTTON' });

  const helpResult = resolveShortcutKeyDown({
    event: { key: '?', shiftKey: true, target: buttonTarget },
    shortcuts,
    enabled: true,
  });
  assert.equal(helpResult.handled, true);
  assert.equal(helpResult.matchedShortcut?.id, 'open-shortcut-help');
  helpResult.matchedShortcut.action();
  assert.equal(helpOpened, true);

  const chordStart = resolveShortcutKeyDown({
    event: { key: 'g', target: buttonTarget },
    shortcuts,
    enabled: true,
  });
  assert.equal(chordStart.handled, true);
  assert.equal(chordStart.nextPrefix, 'g');
  assert.equal(chordStart.matchedShortcut, null);

  const chordEnd = resolveShortcutKeyDown({
    event: { key: 'h', target: buttonTarget },
    shortcuts,
    enabled: true,
    pendingPrefix: chordStart.nextPrefix,
  });
  assert.equal(chordEnd.handled, true);
  assert.equal(chordEnd.matchedShortcut?.id, 'navigate-home');
  chordEnd.matchedShortcut.action();
  assert.equal(navigatedHome, true);
});

test('resolveShortcutKeyDown does not disrupt editable inputs except Escape when overlay is open', () => {
  let closed = false;
  const shortcuts = createDefaultShortcuts({
    onOpenHelp: () => {},
    onCloseOverlay: () => {
      closed = true;
    },
    onNavigateHome: () => {},
    onOpenIssues: () => {},
    onOpenApiDocs: () => {},
    isHelpOpen: true,
  });

  const inputTarget = makeElement({ tagName: 'INPUT' });

  const questionInInput = resolveShortcutKeyDown({
    event: { key: '?', target: inputTarget },
    shortcuts,
    enabled: true,
  });
  assert.equal(questionInInput.handled, false);
  assert.equal(questionInInput.matchedShortcut, null);

  const gInInput = resolveShortcutKeyDown({
    event: { key: 'g', target: inputTarget },
    shortcuts,
    enabled: true,
  });
  assert.equal(gInInput.handled, false);

  const escapeInInput = resolveShortcutKeyDown({
    event: { key: 'Escape', target: inputTarget },
    shortcuts,
    enabled: false,
  });
  assert.equal(escapeInInput.handled, true);
  assert.equal(escapeInInput.matchedShortcut?.id, 'close-overlay');
  escapeInInput.matchedShortcut.action();
  assert.equal(closed, true);
});

test('resolveShortcutKeyDown and filterShortcuts enforce permissions and enabled state', () => {
  const shortcuts = [
    {
      id: 'public-action',
      keys: '?',
      label: 'Help',
      category: 'General',
      action: () => {},
    },
    {
      id: 'admin-action',
      keys: 'g s',
      label: 'Organization settings',
      category: 'Navigation',
      requiredPermission: 'org:manage',
      action: () => {},
    },
  ];

  assert.equal(filterShortcuts(shortcuts, { permissions: [] }).length, 1);
  assert.equal(filterShortcuts(shortcuts, { permissions: ['org:manage'] }).length, 2);
  assert.equal(
    filterShortcuts(shortcuts, { query: 'settings', permissions: ['org:manage'] }).length,
    1
  );

  const disabledResult = resolveShortcutKeyDown({
    event: { key: '?', target: makeElement({ tagName: 'BODY' }) },
    shortcuts,
    enabled: false,
  });
  assert.equal(disabledResult.handled, false);
});

test('formatKeysForScreenReader produces readable descriptions', () => {
  assert.equal(formatKeysForScreenReader('?'), 'Question mark');
  assert.equal(formatKeysForScreenReader('g h'), 'G then H');
  assert.equal(formatKeysForScreenReader('Escape'), 'Escape');
});

test('ShortcutHelpOverlay renders accessible dialog, screen-reader labels, and disabled state', async () => {
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const { default: ShortcutHelpOverlay } = await vite.ssrLoadModule(
      '/src/components/ShortcutHelpOverlay.jsx'
    );
    const shortcuts = createDefaultShortcuts({
      onOpenHelp: () => {},
      onCloseOverlay: () => {},
      onNavigateHome: () => {},
      onOpenIssues: () => {},
      onOpenApiDocs: () => {},
      isHelpOpen: true,
    });

    const openHtml = renderToStaticMarkup(
      React.createElement(ShortcutHelpOverlay, {
        isOpen: true,
        onClose: () => {},
        shortcuts,
        enabled: true,
        onToggleEnabled: () => {},
      })
    );

    assert.match(openHtml, /role="dialog"/);
    assert.match(openHtml, /aria-modal="true"/);
    assert.match(openHtml, /role="switch"/);
    assert.match(openHtml, /aria-checked="true"/);
    assert.match(openHtml, /Shortcut: Question mark/);
    assert.match(openHtml, /Shortcut: G then H/);

    const disabledHtml = renderToStaticMarkup(
      React.createElement(ShortcutHelpOverlay, {
        isOpen: true,
        onClose: () => {},
        shortcuts,
        enabled: false,
        onToggleEnabled: () => {},
      })
    );

    assert.match(disabledHtml, /aria-checked="false"/);
    assert.match(disabledHtml, /Global shortcuts are currently disabled/);

    const closedHtml = renderToStaticMarkup(
      React.createElement(ShortcutHelpOverlay, {
        isOpen: false,
        onClose: () => {},
        shortcuts,
        enabled: true,
        onToggleEnabled: () => {},
      })
    );
    assert.equal(closedHtml, '');
  } finally {
    await vite.close();
  }
});
