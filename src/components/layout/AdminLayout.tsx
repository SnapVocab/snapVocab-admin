import React, { useState, useEffect } from 'react';
import { Menu } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { CommandPaletteModal } from './CommandPaletteModal';
import { Wordmark } from '../brand/BrandIcons';
import { cn } from '../../lib/utils';

interface AdminLayoutProps {
  children: React.ReactNode;
  activePath: string;
  /** Shell navigation (sidebar, palette); the caller asks about unsaved work first. */
  onNavigate: (path: string) => void;
}

/**
 * Sidebar + page. No top bar from lg up: the page title already names the screen and the sidebar shows where it lives,
 * so a breadcrumb bar would only repeat them; quick search sits at the top of the sidebar (Ctrl/Cmd+K).
 * Below lg the sidebar would leave a phone ~150 px, so it becomes a drawer behind a slim bar with the menu button.
 */
export const AdminLayout: React.FC<AdminLayoutProps> = ({ children, activePath, onNavigate }) => {
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  // Global shortcut: Cmd+K / Ctrl+K; Escape closes the drawer.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
      if (e.key === 'Escape') setNavOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const go = (path: string) => {
    setNavOpen(false);
    onNavigate(path);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background font-sans text-text">
      <Sidebar id="admin-nav" activePath={activePath} onNavigate={go}
        onOpenCommandPalette={() => { setNavOpen(false); setIsCommandPaletteOpen(true); }}
        className={cn('fixed inset-y-0 left-0 z-40 transition-transform duration-200 ease-out motion-reduce:transition-none lg:static lg:z-auto lg:translate-x-0',
          navOpen ? 'translate-x-0 shadow-modal' : '-translate-x-full')} />
      {navOpen && <button type="button" aria-label="Đóng menu" onClick={() => setNavOpen(false)} className="fixed inset-0 z-30 bg-black/40 lg:hidden" />}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border bg-surface px-2 lg:hidden">
          <button type="button" aria-label="Mở menu" aria-expanded={navOpen} aria-controls="admin-nav" onClick={() => setNavOpen(true)}
            className="grid h-10 w-10 place-items-center rounded-md text-text hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info">
            <Menu size={20} />
          </button>
          <Wordmark />
        </header>
        <main className="relative min-h-0 min-w-0 flex-1 overflow-hidden">{children}</main>
      </div>
      <CommandPaletteModal isOpen={isCommandPaletteOpen} onClose={() => setIsCommandPaletteOpen(false)} onNavigate={onNavigate} />
    </div>
  );
};
