import { useMemo, useState } from 'react';
import { Check, Copy, Download, Search, X } from 'lucide-react';
import type { DiffStatus, DirGroup, ManifestDiffResponse, ManifestEntryDiff } from '../types';
import { downloadTextFile, shortHash, statusLabel, statusTextClass } from '../utils/format';

interface ManifestDiffViewProps {
  data: ManifestDiffResponse;
  onJumpToContext: (pattern: string) => void;
}

type StatusFilter = 'all' | DiffStatus;

const STATUS_TABS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'added', label: 'Added' },
  { key: 'modified', label: 'Modified' },
  { key: 'removed', label: 'Removed' },
  { key: 'unchanged', label: 'Unchanged' },
];

const DIR_GROUPS: { key: 'all' | DirGroup; label: string }[] = [
  { key: 'all', label: 'All directories' },
  { key: 'egl/mt6789', label: 'vendor/lib64/egl/mt6789' },
  { key: 'egl', label: 'vendor/lib64/egl' },
  { key: 'hw/mt6789', label: 'vendor/lib64/hw/mt6789' },
  { key: 'mt6789', label: 'vendor/lib64/mt6789' },
  { key: 'lib64', label: 'vendor/lib64' },
];

export function ManifestDiffView({ data, onJumpToContext }: ManifestDiffViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [dirFilter, setDirFilter] = useState<'all' | DirGroup>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ManifestEntryDiff | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const counts = useMemo(() => {
    const s = data.summary;
    return {
      all: s.totalUnique,
      added: s.added,
      modified: s.modified,
      removed: s.removed,
      unchanged: s.unchanged,
    };
  }, [data.summary]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.entries.filter((entry) => {
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
      if (dirFilter !== 'all' && entry.dirGroup !== dirFilter) return false;
      if (q) {
        const hay = `${entry.path} ${entry.category} ${entry.hashR38 ?? ''} ${entry.hashR54 ?? ''} ${entry.matchedContextR54?.securityType ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.entries, statusFilter, dirFilter, search]);

  async function handleCopy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1500);
    } catch {
      // Clipboard API may be blocked in restricted iframes
    }
  }

  function exportCsv() {
    const header = ['status', 'path', 'directory', 'category', 'sha256_r38p1', 'sha256_r54p1', 'selinux_context_r54'];
    const rows = filtered.map((e) => [
      e.status,
      e.path,
      e.dirGroup,
      e.category,
      e.hashR38 ?? '',
      e.hashR54 ?? '',
      e.matchedContextR54?.context ?? '',
    ]);
    const csv = [header, ...rows]
      .map((cols) => cols.map((c) => `"${c.replace(/"/g, '""')}"`).join(','))
      .join('\n');
    downloadTextFile('advan-x1-manifest-diff.csv', csv, 'text/csv;charset=utf-8');
  }

  function exportJson() {
    downloadTextFile(
      'advan-x1-manifest-diff.json',
      JSON.stringify({ summary: data.summary, entries: filtered }, null, 2),
      'application/json;charset=utf-8',
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Manifest Diff
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Side-by-side SHA-256 comparison of {data.summary.countR38} r38p1 libraries and{' '}
            {data.summary.countR54} r54p1 libraries ({data.summary.totalUnique} unique paths).
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label} ({counts[tab.key]})
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <select
            value={dirFilter}
            onChange={(e) => setDirFilter(e.target.value as 'all' | DirGroup)}
            aria-label="Filter by directory"
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          >
            {DIR_GROUPS.map((g) => (
              <option key={g.key} value={g.key}>
                {g.label}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search path, category, or hash…"
              className="w-full sm:w-64 pl-8 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        </div>
      </div>

      {/* Main comparison table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-4 py-2.5 whitespace-nowrap">Status</th>
                <th className="px-4 py-2.5">Library path</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Category</th>
                <th className="px-4 py-2.5 whitespace-nowrap">r38p1 SHA-256</th>
                <th className="px-4 py-2.5 whitespace-nowrap">r54p1 SHA-256</th>
                <th className="px-4 py-2.5 whitespace-nowrap">SELinux type (r54)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    No library entries match the current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => (
                  <tr
                    key={entry.path}
                    onClick={() => setSelected(entry)}
                    className={`cursor-pointer transition-colors ${
                      selected?.path === entry.path
                        ? 'bg-blue-50/70'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className={`px-4 py-2.5 whitespace-nowrap ${statusTextClass(entry.status)}`}>
                      {statusLabel(entry.status)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-900 break-all">
                      {entry.path}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                      {entry.category}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {shortHash(entry.hashR38, 8, 6)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-800 tabular-nums whitespace-nowrap">
                      {shortHash(entry.hashR54, 8, 6)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                      {entry.matchedContextR54 ? entry.matchedContextR54.securityType : 'Unmatched'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 text-xs text-slate-500 tabular-nums">
          Showing {filtered.length} of {data.summary.totalUnique} entries. Click any row to inspect full SHA-256 digests and SELinux context matching.
        </div>
      </div>

      {/* Inspector Drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/30"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-lg bg-white h-full border-l border-slate-200 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200">
              <div className="min-w-0">
                <div className={`text-xs ${statusTextClass(selected.status)}`}>
                  {statusLabel(selected.status)} · {selected.category}
                </div>
                <h2 className="text-lg font-semibold text-slate-900 mt-1 break-all">
                  {selected.fileName}
                </h2>
                <div className="font-mono text-xs text-slate-500 mt-1 break-all">
                  {selected.path}
                </div>
              </div>
              <button
                onClick={() => setSelected(null)}
                aria-label="Close details"
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto flex-1 text-sm">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">r38p1 SHA-256</span>
                  {selected.hashR38 && (
                    <button
                      onClick={() => handleCopy('r38', selected.hashR38!)}
                      className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-blue-700 cursor-pointer"
                    >
                      {copiedKey === 'r38' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copy
                        </>
                      )}
                    </button>
                  )}
                </div>
                <div className="font-mono text-xs bg-slate-50 border border-slate-200 rounded-md p-3 break-all text-slate-800">
                  {selected.hashR38 ?? 'Not present in r38p1 manifest'}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">r54p1 SHA-256</span>
                  {selected.hashR54 && (
                    <button
                      onClick={() => handleCopy('r54', selected.hashR54!)}
                      className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-blue-700 cursor-pointer"
                    >
                      {copiedKey === 'r54' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copy
                        </>
                      )}
                    </button>
                  )}
                </div>
                <div className="font-mono text-xs bg-slate-50 border border-slate-200 rounded-md p-3 break-all text-slate-800">
                  {selected.hashR54 ?? 'Removed in r54p1 manifest'}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200">
                <div className="text-xs font-medium text-slate-500">
                  Matched SELinux rule (r54 vendor_file_contexts)
                </div>
                {selected.matchedContextR54 ? (
                  <div className="space-y-2 bg-slate-50 border border-slate-200 rounded-md p-3.5 text-xs">
                    <div className="flex items-center justify-between text-slate-500">
                      <span>Line {selected.matchedContextR54.lineNumber}</span>
                      {selected.matchedContextR54.isNewInR54 && (
                        <span className="text-emerald-700 font-medium">Added in r54</span>
                      )}
                    </div>
                    <div className="font-mono text-slate-900 break-all">
                      {selected.matchedContextR54.pattern}
                    </div>
                    <div className="font-mono text-blue-800 break-all">
                      {selected.matchedContextR54.context}
                    </div>
                    <button
                      onClick={() => {
                        onJumpToContext(selected.fileName);
                        setSelected(null);
                      }}
                      className="text-xs font-medium text-blue-700 hover:text-blue-800 pt-1 cursor-pointer"
                    >
                      Open in File Contexts Explorer
                    </button>
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-md p-3">
                    No matching rule found in r54 vendor_file_contexts.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
