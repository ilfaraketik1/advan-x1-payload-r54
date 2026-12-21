import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import type { FileContextMatch, SelinuxContextsResponse } from '../types';

interface ContextsViewProps {
  initialQuery: string;
  onConsumeInitialQuery: () => void;
}

const PRESET_PATHS = [
  '/vendor/lib64/libr54shim.so',
  '/vendor/lib64/libmtk_mali_user.so',
  '/vendor/lib64/vendor.mediatek.hardware.graphics-V1-ndk.so',
  '/vendor/lib64/egl/mt6789/libGLES_mali.so',
  '/vendor/lib64/hw/mt6789/vulkan.mali.so',
  '/vendor/lib64/android.hardware.graphics.common-V6-ndk.so',
];

export function ContextsView({ initialQuery, onConsumeInitialQuery }: ContextsViewProps) {
  const [archive, setArchive] = useState<'r54' | 'r38'>('r54');
  const [scope, setScope] = useState<'all' | 'new_r54' | 'mali_graphics'>('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [query, setQuery] = useState(initialQuery);
  const [data, setData] = useState<SelinuxContextsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [testPath, setTestPath] = useState('/vendor/lib64/libr54shim.so');
  const [matchResult, setMatchResult] = useState<{
    path: string;
    r54: FileContextMatch | null;
    r38: FileContextMatch | null;
  } | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      setScope('all');
      setTypeFilter('all');
      onConsumeInitialQuery();
    }
  }, [initialQuery, onConsumeInitialQuery]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          archive,
          scope,
          type: typeFilter,
          q: query,
        });
        const res = await fetch(`/api/selinux/contexts?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Failed to load file_contexts rules.');
        setData((await res.json()) as SelinuxContextsResponse);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError((err as Error).message || 'Could not load file_contexts.');
        }
      } finally {
        setLoading(false);
      }
    }, 150);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [archive, scope, typeFilter, query]);

  async function evaluatePath(target: string) {
    const clean = target.trim();
    if (!clean) return;
    setMatchLoading(true);
    try {
      const res = await fetch(`/api/selinux/match?path=${encodeURIComponent(clean)}`);
      if (!res.ok) return;
      setMatchResult(await res.json());
    } finally {
      setMatchLoading(false);
    }
  }

  useEffect(() => {
    evaluatePath(testPath);
    // Run initial evaluation once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          File Contexts Explorer
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Search <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">vendor_file_contexts</code> rules and test which SELinux label matches a device path across r38 and r54.
        </p>
      </div>

      {/* Interactive path tester */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Path label tester</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Compare how r38 and r54 regex rules classify any vendor library path.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            evaluatePath(testPath);
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={testPath}
            onChange={(e) => setTestPath(e.target.value)}
            placeholder="/vendor/lib64/libr54shim.so"
            className="flex-1 px-3 py-2 font-mono text-xs text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={matchLoading}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {matchLoading ? 'Checking…' : 'Test path'}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-500 mr-1">Examples:</span>
          {PRESET_PATHS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setTestPath(p);
                evaluatePath(p);
              }}
              className="px-2.5 py-1 font-mono text-[11px] text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded transition-colors cursor-pointer"
            >
              {p.split('/').pop()}
            </button>
          ))}
        </div>

        {matchResult && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div className="space-y-1 text-xs">
              <div className="font-medium text-slate-500">r38 match</div>
              {matchResult.r38 ? (
                <>
                  <div className="font-mono text-slate-900 break-all">
                    {matchResult.r38.context}
                  </div>
                  <div className="font-mono text-slate-500 break-all">
                    Line {matchResult.r38.lineNumber} · {matchResult.r38.pattern}
                  </div>
                </>
              ) : (
                <div className="text-amber-700 font-medium">No matching rule in r38</div>
              )}
            </div>
            <div className="space-y-1 text-xs">
              <div className="font-medium text-slate-500">r54 match</div>
              {matchResult.r54 ? (
                <>
                  <div className="font-mono text-slate-900 break-all">
                    {matchResult.r54.context}
                    {matchResult.r54.isNewInR54 && (
                      <span className="ml-2 font-sans text-emerald-700 font-medium">
                        New in r54
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-slate-500 break-all">
                    Line {matchResult.r54.lineNumber} · {matchResult.r54.pattern}
                  </div>
                </>
              ) : (
                <div className="text-amber-700 font-medium">No matching rule in r54</div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Filter bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(['r54', 'r38'] as const).map((rev) => (
              <button
                key={rev}
                onClick={() => {
                  setArchive(rev);
                  if (rev === 'r38' && scope === 'new_r54') setScope('all');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  archive === rev
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {rev}
              </button>
            ))}
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              onClick={() => setScope('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                scope === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All rules
            </button>
            {archive === 'r54' && (
              <button
                onClick={() => setScope('new_r54')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  scope === 'new_r54'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                r54 additions
              </button>
            )}
            <button
              onClick={() => setScope('mali_graphics')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                scope === 'mali_graphics'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mali & graphics
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by SELinux type"
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          >
            <option value="all">All security types</option>
            {data?.securityTypes.map((t) => (
              <option key={t.name} value={t.name}>
                {t.name} ({t.count})
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search regex or context…"
              className="w-full sm:w-64 pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        </div>
      </div>

      {/* Rules Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-4 py-2.5 w-16 text-right">Line</th>
                <th className="px-4 py-2.5">Path regex pattern</th>
                <th className="px-4 py-2.5">SELinux context</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Revision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                    Loading context rules…
                  </td>
                </tr>
              )}
              {!loading && error && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-rose-700">
                    {error}
                  </td>
                </tr>
              )}
              {!loading && !error && data && data.rules.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                    No context rules match your filters.
                  </td>
                </tr>
              )}
              {!loading &&
                !error &&
                data &&
                data.rules.map((rule) => (
                  <tr
                    key={`${archive}-${rule.lineNumber}`}
                    className={rule.isNewInR54 ? 'bg-emerald-50/50' : 'hover:bg-slate-50'}
                  >
                    <td className="px-4 py-2 text-right font-mono text-slate-400 tabular-nums">
                      {rule.lineNumber}
                    </td>
                    <td className="px-4 py-2 font-mono text-slate-900 break-all">
                      {rule.pattern}
                      {rule.fileTypeFlag && (
                        <span className="ml-2 text-slate-400">{rule.fileTypeFlag}</span>
                      )}
                    </td>
                    <td className="px-4 py-2 font-mono text-slate-700 break-all">
                      {rule.context}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      {rule.isNewInR54 ? (
                        <span className="text-emerald-700 font-medium">Added in r54</span>
                      ) : (
                        <span className="text-slate-500">Baseline</span>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {data && (
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 text-xs text-slate-500 tabular-nums">
            Showing {data.rules.length} of {data.filteredCount} matching rules ({data.totalRules} total in {archive}).
          </div>
        )}
      </div>
    </div>
  );
}
