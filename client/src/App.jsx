import { useCallback, useMemo, useState } from 'react';
import { Link, Route, Routes, useNavigate } from 'react-router-dom';
import ShortcutHelpOverlay from './components/ShortcutHelpOverlay.jsx';
import { createDefaultShortcuts } from './shortcuts/shortcutRegistry.js';
import { useKeyboardShortcuts } from './shortcuts/useKeyboardShortcuts.js';

const ISSUES_URL = 'https://github.com/rajan9test/DevFlow-Collaborative-Project-Management-Platform/issues';

function Home({ onOpenShortcuts, shortcutsEnabled }) {
  return <main className="shell">
    <nav className="nav">
      <Link className="brand" to="/">◈ DevFlow</Link>
      <div className="nav-actions">
        <span className="nav-note">Team workspace</span>
        <button
          type="button"
          className="shortcut-trigger"
          onClick={onOpenShortcuts}
          aria-keyshortcuts="?"
          aria-haspopup="dialog"
          title="Keyboard shortcuts (?)"
        >
          <span>Shortcuts</span>
          <kbd aria-hidden="true">?</kbd>
          {!shortcutsEnabled && <span className="shortcut-off-dot" aria-label="disabled" />}
        </button>
      </div>
    </nav>
    <section className="hero">
      <p className="eyebrow">COLLABORATE · PLAN · DELIVER</p>
      <h1>Make teamwork<br /><span>flow naturally.</span></h1>
      <p className="intro">A shared workspace for projects, tasks and teams. Built collaboratively by our student engineering team.</p>
      <div className="actions"><a className="primary" href={ISSUES_URL}>Explore student issues</a><a className="secondary" href="/api-docs">API documentation</a></div>
    </section>
    <section className="cards"><article><b>01 / PLAN</b><h2>Organize projects</h2><p>Bring work, people and priorities into one place.</p></article><article><b>02 / TRACK</b><h2>Move work forward</h2><p>Break projects into actionable tasks and milestones.</p></article><article><b>03 / LEARN</b><h2>Build together</h2><p>Practice real GitHub collaboration through student-owned issues.</p></article></section>
    <footer>DevFlow · Collaborative Project Management Platform · Press <kbd className="footer-kbd">?</kbd> for keyboard shortcuts</footer>
  </main>;
}

export default function App() {
  const navigate = useNavigate();
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const openHelp = useCallback(() => setIsHelpOpen(true), []);
  const closeHelp = useCallback(() => setIsHelpOpen(false), []);
  const navigateHome = useCallback(() => navigate('/'), [navigate]);
  const openIssues = useCallback(() => {
    window.open(ISSUES_URL, '_blank', 'noopener,noreferrer');
  }, []);
  const openApiDocs = useCallback(() => {
    window.location.assign('/api-docs');
  }, []);

  const shortcuts = useMemo(
    () =>
      createDefaultShortcuts({
        onOpenHelp: openHelp,
        onCloseOverlay: closeHelp,
        onNavigateHome: navigateHome,
        onOpenIssues: openIssues,
        onOpenApiDocs: openApiDocs,
        isHelpOpen,
      }),
    [openHelp, closeHelp, navigateHome, openIssues, openApiDocs, isHelpOpen]
  );

  const { enabled, setEnabled, announcement } = useKeyboardShortcuts({ shortcuts });

  return (
    <>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
      <Routes>
        <Route path="/" element={<Home onOpenShortcuts={openHelp} shortcutsEnabled={enabled} />} />
        <Route path="*" element={<Home onOpenShortcuts={openHelp} shortcutsEnabled={enabled} />} />
      </Routes>
      <ShortcutHelpOverlay
        isOpen={isHelpOpen}
        onClose={closeHelp}
        shortcuts={shortcuts}
        enabled={enabled}
        onToggleEnabled={setEnabled}
      />
    </>
  );
}