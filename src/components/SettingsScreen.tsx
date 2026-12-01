import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Cpu,
  HardDrive,
  Info,
  Keyboard,
  Sliders,
  Trash2,
} from 'lucide-react';
import { AppScreen, AppSettings, ExportFps, ExportResolution } from '../types/editor';
import { clearEditorCache, estimateStorageUsageMB } from '../utils/storage';

interface SettingsScreenProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onNavigate: (screen: AppScreen) => void;
  onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onUpdateSettings,
  onNavigate,
  onBack,
}) => {
  const [storageUsage, setStorageUsage] = useState('...');
  const [clearedMsg, setClearedMsg] = useState(false);

  useEffect(() => {
    estimateStorageUsageMB().then(setStorageUsage);
  }, []);

  const handleClearCache = async () => {
    await clearEditorCache();
    const updated = await estimateStorageUsageMB();
    setStorageUsage(updated);
    setClearedMsg(true);
    setTimeout(() => setClearedMsg(false), 2500);
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#08080D]">
      <header className="px-3 pt-3 pb-2 flex items-center gap-2 border-b border-white/8 shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-white/10 text-white cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-lg font-semibold text-white">Settings</h1>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {/* General Settings */}
        <div className="rounded-2xl bg-[#13131C] border border-white/8 divide-y divide-white/8">
          <div className="p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/8 flex items-center justify-center text-slate-200">
                <Sliders className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Default Resolution</p>
                <p className="text-xs text-slate-400">New project export target</p>
              </div>
            </div>
            <select
              value={settings.defaultResolution}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultResolution: e.target.value as ExportResolution,
                })
              }
              className="bg-[#1C1C28] border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none cursor-pointer"
            >
              <option value="720P">720P</option>
              <option value="1080P">1080P</option>
              <option value="2K">2K</option>
              <option value="4K">4K</option>
            </select>
          </div>

          <div className="p-3.5 flex items-center justify-between">
            <div className="pl-12">
              <p className="text-sm font-medium text-white">Default Frame Rate</p>
              <p className="text-xs text-slate-400">Timeline playback & export</p>
            </div>
            <select
              value={settings.defaultFps}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultFps: Number(e.target.value) as ExportFps,
                })
              }
              className="bg-[#1C1C28] border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none cursor-pointer"
            >
              <option value={24}>24 fps</option>
              <option value={30}>30 fps</option>
              <option value={60}>60 fps</option>
            </select>
          </div>

          <div className="p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/8 flex items-center justify-center text-slate-200">
                <Cpu className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">WebGL Acceleration</p>
                <p className="text-xs text-slate-400">GPU shader pipeline</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  hardwareAcceleration: !settings.hardwareAcceleration,
                })
              }
              className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
                settings.hardwareAcceleration ? 'bg-[#FF1744]' : 'bg-white/20'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  settings.hardwareAcceleration ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/8 flex items-center justify-center text-slate-200">
                <HardDrive className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Storage Used</p>
                <p className="text-xs text-slate-400 tabular-nums">{storageUsage} cached locally</p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('shortcuts')}
            className="w-full p-3.5 flex items-center justify-between hover:bg-white/5 text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/8 flex items-center justify-center text-slate-200">
                <Keyboard className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Shortcuts</p>
                <p className="text-xs text-slate-400">Keyboard editing controls</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>

          <div className="p-3.5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/8 flex items-center justify-center text-slate-200">
              <Info className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-medium text-white">About Cherry Editor</p>
              <p className="text-xs text-slate-400">WebGL Shader + FFmpeg.wasm Studio</p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClearCache}
          className="w-full p-3.5 rounded-2xl bg-[#13131C] border border-rose-500/25 hover:bg-rose-500/10 flex items-center gap-3 text-rose-400 cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          <span className="text-sm font-medium">
            {clearedMsg ? 'Cache Cleared!' : 'Clear Cache'}
          </span>
        </button>
      </div>
    </div>
  );
};
