import React, { useMemo, useState } from 'react';
import { BookMarked, Calendar, Code2, Search, Tag, X } from 'lucide-react';
import { DayLog } from '../types';
import { formatShortDate, parseDateKey } from '../utils/dates';

interface LearnedVaultViewProps {
  logs: Record<string, DayLog>;
  onSelectDay: (dateKey: string) => void;
}

interface VaultEntry {
  id: string;
  date: string;
  monthKey: string;
  monthLabel: string;
  title: string;
  tag?: string;
  createdAt: string;
}

export const LearnedVaultView: React.FC<LearnedVaultViewProps> = ({
  logs,
  onSelectDay,
}) => {
  const [query, setQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>('all');

  const { allEntries, allTags, allMonths, monthMinutes } = useMemo(() => {
    const entries: VaultEntry[] = [];
    const tagSet = new Set<string>();
    const monthSet = new Map<string, string>();
    const minutesByMonth: Record<string, number> = {};

    const sortedDates = Object.keys(logs).sort().reverse();
    for (const date of sortedDates) {
      const log = logs[date];
      const monthKey = date.slice(0, 7);
      minutesByMonth[monthKey] = (minutesByMonth[monthKey] ?? 0) + (log.dev.minutes || 0);

      if (log.dev.topics.length === 0) continue;

      const dt = parseDateKey(date);
      const monthLabel = dt.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
      monthSet.set(monthKey, monthLabel);

      for (const topic of log.dev.topics) {
        if (topic.tag) tagSet.add(topic.tag);
        entries.push({
          id: topic.id,
          date,
          monthKey,
          monthLabel,
          title: topic.title,
          tag: topic.tag,
          createdAt: topic.createdAt,
        });
      }
    }

    return {
      allEntries: entries,
      allTags: Array.from(tagSet).sort(),
      allMonths: Array.from(monthSet.entries()),
      monthMinutes: minutesByMonth,
    };
  }, [logs]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = allEntries.filter((entry) => {
      if (selectedMonth !== 'all' && entry.monthKey !== selectedMonth) return false;
      if (selectedTag && entry.tag !== selectedTag) return false;
      if (
        q &&
        !entry.title.toLowerCase().includes(q) &&
        !(entry.tag && entry.tag.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });

    const groups: { monthKey: string; monthLabel: string; items: VaultEntry[] }[] = [];
    for (const item of filtered) {
      let grp = groups.find((g) => g.monthKey === item.monthKey);
      if (!grp) {
        grp = { monthKey: item.monthKey, monthLabel: item.monthLabel, items: [] };
        groups.push(grp);
      }
      grp.items.push(item);
    }
    return groups;
  }, [allEntries, query, selectedTag, selectedMonth]);

  const totalFilteredCount = filteredGroups.reduce((s, g) => s + g.items.length, 0);

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Search + Filters */}
      <div className="stitch-card p-6 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[16px] bg-[#1F1F23] flex items-center justify-center text-[#F4F4F5] shrink-0">
              <BookMarked className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-[17px] leading-[22px] tracking-[-0.34px] font-medium text-[#F2F2F4]">
                Dev Learned Vault
              </h2>
              <p className="text-[12px] leading-[16px] text-[#8A8A93]">
                Searchable monthly archive of every Dev topic logged.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[12px] tabular-nums">
            <span className="rounded-full bg-[#1C1C21] border border-[#222228] px-3 py-1 text-[#B0B0B8]">
              <strong className="text-[#F4F4F5]">{totalFilteredCount}</strong>{' '}
              {totalFilteredCount === 1 ? 'topic' : 'topics'}
            </span>
            <span className="rounded-full bg-[#1C1C21] border border-[#222228] px-3 py-1 text-[#B0B0B8]">
              <strong className="text-[#F2F2F4]">{allMonths.length}</strong>{' '}
              {allMonths.length === 1 ? 'month' : 'months'}
            </span>
          </div>
        </div>

        {/* Search + Month Select */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#8A8A93] absolute left-3.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search topics or tags (e.g., Python Asyncio, FastAPI Routing)..."
              className="w-full pl-10 pr-8 py-2 rounded-[16px] bg-[#1C1C21] border border-[#222228] text-[13px] text-[#F2F2F4] placeholder:text-[#8A8A93] focus:outline-none focus:ring-1 focus:ring-[#F4F4F5]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A8A93] hover:text-[#F2F2F4] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.6} />
              </button>
            )}
          </div>

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-4 py-2 rounded-[16px] bg-[#1C1C21] border border-[#222228] text-[12px] text-[#F2F2F4] focus:outline-none cursor-pointer"
          >
            <option value="all" className="bg-[#141417]">
              All Months
            </option>
            {allMonths.map(([mKey, mLabel]) => (
              <option key={mKey} value={mKey} className="bg-[#141417]">
                {mLabel}
              </option>
            ))}
          </select>
        </div>

        {/* Tag Filter Pills */}
        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[12px] text-[#8A8A93] mr-1">
              <Tag className="w-3 h-3" strokeWidth={1.5} /> Tags
            </span>
            <button
              type="button"
              onClick={() => setSelectedTag(null)}
              className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                selectedTag === null
                  ? 'bg-[#26262C] text-[#F2F2F4]'
                  : 'bg-[#1C1C21] text-[#B0B0B8] hover:text-[#F2F2F4]'
              }`}
            >
              All
            </button>
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer border ${
                  selectedTag === tag
                    ? 'bg-[#26262C] text-[#F2F2F4] border-[#52525B]'
                    : 'bg-[#1C1C21] text-[#B0B0B8] border-[#222228] hover:text-[#F2F2F4]'
                }`}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Monthly Archive Groups */}
      {filteredGroups.length === 0 ? (
        <div className="stitch-card p-10 text-center space-y-2">
          <Code2 className="w-6 h-6 text-[#8A8A93] mx-auto" strokeWidth={1.5} />
          <div className="text-[14px] font-medium text-[#B0B0B8]">
            {allEntries.length === 0
              ? 'Your Learned Vault is empty'
              : 'No topics match your filter'}
          </div>
          <p className="text-[12px] text-[#8A8A93]">
            {allEntries.length === 0
              ? 'Log completed Dev topics in Today view to build your permanent archive.'
              : 'Clear your search term or switch the month/tag filter.'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredGroups.map((group) => {
            const hrs = ((monthMinutes[group.monthKey] ?? 0) / 60).toFixed(1);
            return (
              <div key={group.monthKey} className="stitch-card p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between border-b border-[#222228] pb-3">
                  <div className="flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-[#8A8A93]" strokeWidth={1.5} />
                    <h3 className="text-[15px] font-medium text-[#F2F2F4]">
                      {group.monthLabel}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2.5 text-[12px] tabular-nums">
                    <span className="rounded-full bg-[#1C1C21] border border-[#222228] px-3 py-0.5 text-[#F4F4F5] font-medium">
                      {group.items.length} {group.items.length === 1 ? 'topic' : 'topics'}
                    </span>
                    <span className="text-[#8A8A93]">{hrs} hrs</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {group.items.map((item) => (
                    <button
                      key={`${item.date}-${item.id}`}
                      type="button"
                      onClick={() => onSelectDay(item.date)}
                      className="stitch-inset px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#26262C]/60 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-[#F4F4F5] shrink-0" />
                        <span className="text-[13px] text-[#F2F2F4] font-medium truncate">
                          {item.title}
                        </span>
                        {item.tag && (
                          <span className="text-[11px] text-[#8A8A93] shrink-0">
                            #{item.tag}
                          </span>
                        )}
                      </div>
                      <span className="text-[12px] text-[#8A8A93] shrink-0 tabular-nums">
                        {formatShortDate(item.date)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
