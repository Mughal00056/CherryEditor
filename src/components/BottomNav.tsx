import React from 'react';
import { Compass, FolderKanban, Home, User } from 'lucide-react';
import { AppScreen } from '../types/editor';

interface BottomNavProps {
  activeScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeScreen,
  onNavigate,
}) => {
  const items: { id: AppScreen; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Home', icon: <Home className="w-5 h-5" /> },
    { id: 'projects', label: 'Projects', icon: <FolderKanban className="w-5 h-5" /> },
    { id: 'explore', label: 'Explore', icon: <Compass className="w-5 h-5" /> },
    { id: 'me', label: 'Me', icon: <User className="w-5 h-5" /> },
  ];

  return (
    <nav
      aria-label="Primary Navigation"
      className="shrink-0 bg-[#0D0D14]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-4 h-16 px-2"
    >
      {items.map((item) => {
        const active = activeScreen === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer ${
              active
                ? 'text-[#FF2E5B]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {item.icon}
            <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
