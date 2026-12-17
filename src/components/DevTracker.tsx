import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Terminal, X } from 'lucide-react';
import { AppSettings, DayLog, RingScore } from '../types';

interface DevTrackerProps {
  dev: DayLog['dev'];
  score: RingScore;
  settings: AppSettings;
  onUpdateDev: (updater: (prev: DayLog['dev']) => DayLog['dev']) => void;
}

export const DevTracker: React.FC<DevTrackerProps> = ({
  dev,
  settings,
  onUpdateDev,
}) => {
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const intervalRef = useRef<number | null>(null);
  const [topicInput, setTopicInput] = useState<string>('');

  useEffect(() => {
    if (!isRunning) {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    intervalRef.current = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isRunning]);

  const formattedClock = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(
    elapsedSeconds % 60
  ).padStart(2, '0')}`;

  const handleBankTimer = () => {
    const mins = Math.max(1, Math.round(elapsedSeconds / 60));
    onUpdateDev((prev) => ({
      ...prev,
      minutes: prev.minutes + mins,
    }));
    setIsRunning(false);
    setElapsedSeconds(0);
  };

  const handleQuickAdd = (delta: number) => {
    onUpdateDev((prev) => ({
      ...prev,
      minutes: Math.max(0, prev.minutes + delta),
    }));
  };

  const handleAddTopic = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = topicInput.trim();
    if (!raw) return;

    // Optional "#tag" suffix support (e.g. "FastAPI Auth #backend")
    const tagMatch = raw.match(/\s+#([a-zA-Z0-9_-]+)$/);
    const title = tagMatch ? raw.slice(0, tagMatch.index).trim() : raw;
    const tag = tagMatch ? tagMatch[1] : undefined;

    if (!title) return;
    onUpdateDev((prev) => ({
      ...prev,
      topics: [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          tag,
          createdAt: new Date().toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
        ...prev.topics,
      ],
    }));
    setTopicInput('');
  };

  const handleRemoveTopic = (id: string) => {
    onUpdateDev((prev) => ({
      ...prev,
      topics: prev.topics.filter((t) => t.id !== id),
    }));
  };

  const targetHours =
    settings.devTargetMinutes % 60 === 0
      ? `${settings.devTargetMinutes / 60}h`
      : `${settings.devTargetMinutes}m`;

  return (
    <article className="h-full stitch-card p-6 flex flex-col justify-between gap-4">
      <div className="flex flex-col gap-4">
        {/* Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[16px] bg-[#1F1F23] flex items-center justify-center text-[#F4F4F5] shrink-0">
              <Terminal className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div className="flex flex-col">
              <h2 className="text-[17px] leading-[22px] tracking-[-0.34px] font-medium text-[#F2F2F4]">
                Dev
              </h2>
              <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">
                Upskilling · {targetHours}
              </span>
            </div>
          </div>
          <span className="text-[14px] leading-[18px] font-medium tabular-nums text-[#F4F4F5]">
            {dev.minutes} / {settings.devTargetMinutes} min
          </span>
        </header>

        {/* Quick-add pills & Start Timer */}
        <div className="flex flex-wrap items-center gap-2">
          {[15, 30, 60].map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => handleQuickAdd(mins)}
              className="inline-flex items-center justify-center rounded-full bg-[#1C1C21] text-[#F2F2F4] border border-[#222228] px-3 py-2 text-[12px] leading-[16px] tabular-nums transition-colors duration-150 hover:bg-[#26262C] cursor-pointer"
            >
              +{mins}m
            </button>
          ))}

          <div className="ml-auto flex items-center gap-1.5">
            {elapsedSeconds > 0 && (
              <button
                type="button"
                onClick={handleBankTimer}
                className="inline-flex items-center justify-center rounded-full bg-[#F2F2F4] text-[#0B0B0D] px-3 py-2 text-[12px] leading-[16px] font-medium tabular-nums transition-colors duration-150 hover:bg-[#B0B0B8] cursor-pointer"
                title="Add timer session to today's dev minutes"
              >
                +{Math.max(1, Math.round(elapsedSeconds / 60))}m
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsRunning((r) => !r)}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1C1C21] text-[#F2F2F4] border border-[#222228] px-4 py-2 text-[13px] leading-[18px] font-medium transition-colors duration-150 hover:bg-[#26262C] cursor-pointer tabular-nums"
            >
              {isRunning ? (
                <Pause className="w-3.5 h-3.5 text-[#F4F4F5]" strokeWidth={1.5} />
              ) : (
                <Play className="w-3.5 h-3.5 text-[#F4F4F5]" strokeWidth={1.5} />
              )}
              <span>
                {isRunning
                  ? formattedClock
                  : elapsedSeconds > 0
                  ? `Resume ${formattedClock}`
                  : 'Start Timer'}
              </span>
            </button>
          </div>
        </div>

        {/* Topics Learned */}
        <div className="flex flex-col gap-3">
          <span className="text-[12px] leading-[16px] font-medium text-[#8A8A93]">
            Topics Learned
          </span>
          {dev.topics.length === 0 ? (
            <p className="text-[13px] text-[#8A8A93]">
              No topics logged yet today.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-2 max-h-56 overflow-y-auto pr-0.5">
              {dev.topics.map((topic) => (
                <span
                  key={topic.id}
                  className="group inline-flex items-center gap-1.5 rounded-full bg-[#1C1C21] border border-[#222228] px-3 py-1 text-[12px] leading-[16px] font-medium text-[#F2F2F4]"
                >
                  <span>{topic.title}</span>
                  {topic.tag && (
                    <span className="text-[11px] text-[#8A8A93]">#{topic.tag}</span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemoveTopic(topic.id)}
                    aria-label={`Remove ${topic.title}`}
                    className="text-[#8A8A93] hover:text-[#F2F2F4] transition-colors cursor-pointer"
                  >
                    <X className="w-3 h-3" strokeWidth={1.7} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Minimalist borderless + Add topic input */}
      <form onSubmit={handleAddTopic} className="pt-2 border-t border-[#222228]">
        <label className="w-full block">
          <span className="sr-only">Add topic</span>
          <input
            type="text"
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            placeholder="+ Add topic (optional #tag)"
            className="w-full rounded bg-transparent border-0 px-1 py-2 text-[14px] leading-[20px] text-[#F2F2F4] placeholder:text-[#8A8A93] focus:ring-0 focus:outline-none"
          />
        </label>
      </form>
    </article>
  );
};
