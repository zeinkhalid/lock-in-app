import React, { useRef, useState } from 'react';
import {
  Database,
  Download,
  Gavel,
  KeyRound,
  RotateCcw,
  Settings,
  Sliders,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AiIntensity, AppDatabase, AppSettings } from '../types';
import { DEFAULT_SETTINGS } from '../utils/storage';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  db: AppDatabase;
  diskSynced: boolean;
  onSaveSettings: (next: AppSettings) => void;
  onImportDatabase: (incoming: Partial<AppDatabase>) => void;
  onResetAllLogs: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  db,
  diskSynced,
  onSaveSettings,
  onImportDatabase,
  onResetAllLogs,
}) => {
  const [draft, setDraft] = useState<AppSettings>(db.settings);
  const [confirmClear, setConfirmClear] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setDraft(db.settings);
      setConfirmClear(false);
      setImportStatus(null);
    }
  }, [isOpen, db.settings]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...draft,
      devTargetMinutes: Math.max(15, Number(draft.devTargetMinutes) || 120),
      proteinTargetGrams: Math.max(50, Number(draft.proteinTargetGrams) || 140),
      gymTargetMinutes: Math.max(15, Number(draft.gymTargetMinutes) || 60),
      stepsTarget: Math.max(1000, Number(draft.stepsTarget) || 10000),
    });
    onClose();
  };

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      ...db,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lock-in-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<AppDatabase>;
        if (parsed && typeof parsed === 'object') {
          onImportDatabase(parsed);
          setImportStatus('Backup imported.');
        }
      } catch {
        setImportStatus('Invalid JSON file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#0B0B0D]/80 backdrop-blur-md">
      <div className="w-full max-w-lg stitch-card shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#222228] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Settings className="w-4 h-4 text-[#8A8A93]" strokeWidth={1.5} />
            <h2 className="text-[15px] font-medium text-[#F2F2F4]">Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#8A8A93] hover:text-[#F2F2F4] hover:bg-[#1C1C21] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* AI Coach Intensity Dial */}
          <div className="space-y-2">
            <div className="text-[12px] font-medium text-[#8A8A93] flex items-center gap-1.5">
              <Gavel className="w-3.5 h-3.5" strokeWidth={1.5} />
              AI Coach Intensity Dial
            </div>
            <div className="grid grid-cols-3 p-1 rounded-full bg-[#1C1C21] border border-[#222228] gap-1">
              {(
                [
                  { id: 'direct', label: 'Direct' },
                  { id: 'savage', label: 'Savage' },
                  { id: 'toxic-prank', label: 'Toxic Prank' },
                ] as { id: AiIntensity; label: string }[]
              ).map((opt) => {
                const active = draft.aiIntensity === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDraft({ ...draft, aiIntensity: opt.id })}
                    className={`py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#26262C] text-[#F2F2F4]'
                        : 'text-[#B0B0B8] hover:text-[#F2F2F4]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[12px] text-[#8A8A93]">
              {draft.aiIntensity === 'direct'
                ? 'Direct: crisp, clinical executive accountability.'
                : draft.aiIntensity === 'toxic-prank'
                ? 'Toxic Prank: unhinged roast referencing exact missed reps and calories.'
                : 'Savage: sharp, high-pressure accountability on open rings.'}
            </p>
          </div>

          {/* API Keys ($0 free tiers) */}
          <div className="space-y-3">
            <div className="text-[12px] font-medium text-[#8A8A93] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" strokeWidth={1.5} />
              Free API Keys (Optional)
            </div>

            <div className="space-y-1">
              <label className="block text-[12px] text-[#B0B0B8]">
                Gemini API Key (AI Judge & Weekly Review)
              </label>
              <input
                type="password"
                value={draft.geminiApiKey}
                onChange={(e) => setDraft({ ...draft, geminiApiKey: e.target.value })}
                placeholder="AIza... (blank = offline roast engine)"
                className="w-full px-3 py-2 rounded-[12px] bg-[#1C1C21] border border-[#222228] text-[13px] text-[#F2F2F4] placeholder:text-[#8A8A93] focus:outline-none focus:ring-1 focus:ring-[#F4F4F5]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[12px] text-[#B0B0B8]">
                USDA FoodData Central Key (blank = free DEMO_KEY)
              </label>
              <input
                type="password"
                value={draft.usdaApiKey}
                onChange={(e) => setDraft({ ...draft, usdaApiKey: e.target.value })}
                placeholder="Optional free key from fdc.nal.usda.gov"
                className="w-full px-3 py-2 rounded-[12px] bg-[#1C1C21] border border-[#222228] text-[13px] text-[#F2F2F4] placeholder:text-[#8A8A93] focus:outline-none focus:ring-1 focus:ring-[#F4F4F5]"
              />
            </div>
          </div>

          {/* Daily Targets */}
          <div className="space-y-2.5">
            <div className="text-[12px] font-medium text-[#8A8A93] flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5" strokeWidth={1.5} />
              Daily Targets
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[12px] text-[#8A8A93] mb-1">Dev (mins)</label>
                <input
                  type="number"
                  value={draft.devTargetMinutes}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      devTargetMinutes: parseInt(e.target.value, 10) || 0,
                    })
                  }
                  className="w-full px-3 py-2 rounded-[12px] bg-[#1C1C21] border border-[#222228] text-[14px] font-medium text-[#F2F2F4] tabular-nums focus:outline-none focus:ring-1 focus:ring-[#F4F4F5]"
                />
              </div>

              <div>
                <label className="block text-[12px] text-[#8A8A93] mb-1">Protein (g)</label>
                <input
                  type="number"
                  value={draft.proteinTargetGrams}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      proteinTargetGrams: parseInt(e.target.value, 10) || 0,
                    })
                  }
                  className="w-full px-3 py-2 rounded-[12px] bg-[#1C1C21] border border-[#222228] text-[14px] font-medium text-[#F2F2F4] tabular-nums focus:outline-none focus:ring-1 focus:ring-[#F4F4F5]"
                />
              </div>

              <div>
                <label className="block text-[12px] text-[#8A8A93] mb-1">Gym (mins)</label>
                <input
                  type="number"
                  value={draft.gymTargetMinutes}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      gymTargetMinutes: parseInt(e.target.value, 10) || 0,
                    })
                  }
                  className="w-full px-3 py-2 rounded-[12px] bg-[#1C1C21] border border-[#222228] text-[14px] font-medium text-[#F2F2F4] tabular-nums focus:outline-none focus:ring-1 focus:ring-[#F4F4F5]"
                />
              </div>

              <div>
                <label className="block text-[12px] text-[#8A8A93] mb-1">Steps</label>
                <input
                  type="number"
                  step={500}
                  value={draft.stepsTarget}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      stepsTarget: parseInt(e.target.value, 10) || 0,
                    })
                  }
                  className="w-full px-3 py-2 rounded-[12px] bg-[#1C1C21] border border-[#222228] text-[14px] font-medium text-[#F2F2F4] tabular-nums focus:outline-none focus:ring-1 focus:ring-[#F4F4F5]"
                />
              </div>
            </div>
          </div>

          {/* Local JSON Persistence */}
          <div className="pt-3 border-t border-[#222228] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-[#8A8A93] flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" strokeWidth={1.5} />
                Local Persistence ($0/mo)
              </span>
              <span className="text-[11px] text-[#8A8A93]">
                {diskSynced ? 'data/lock-in-db.json synced' : 'localStorage active'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1C1C21] border border-[#222228] hover:bg-[#26262C] text-[12px] font-medium text-[#F2F2F4] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.5} /> Export JSON
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1C1C21] border border-[#222228] hover:bg-[#26262C] text-[12px] font-medium text-[#F2F2F4] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" strokeWidth={1.5} /> Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />

              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...DEFAULT_SETTINGS,
                    geminiApiKey: draft.geminiApiKey,
                    usdaApiKey: draft.usdaApiKey,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1C1C21] border border-[#222228] text-[12px] font-medium text-[#B0B0B8] hover:text-[#F2F2F4] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} /> Defaults
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1C1C21] border border-[#222228] hover:bg-[#26262C] text-[12px] font-medium text-[#B0B0B8] cursor-pointer ml-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} /> Clear Logs
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onResetAllLogs();
                    setConfirmClear(false);
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#F2F2F4] text-[#0B0B0D] text-[12px] font-semibold cursor-pointer ml-auto"
                >
                  Confirm Wipe
                </button>
              )}
            </div>
            {importStatus && <p className="text-[12px] text-[#B0B0B8]">{importStatus}</p>}
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-[#222228] flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-[#1C1C21] border border-[#222228] hover:bg-[#26262C] text-[13px] font-medium text-[#F2F2F4] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[#F2F2F4] hover:bg-[#B0B0B8] text-[#0B0B0D] text-[13px] font-medium cursor-pointer"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
