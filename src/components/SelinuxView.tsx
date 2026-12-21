import { useEffect, useState } from 'react';
import { Download, Search, X } from 'lucide-react';
import type { SelinuxFileViewResponse, SelinuxOverviewResponse } from '../types';
import { formatBytes, shortHash, statusLabel, statusTextClass } from '../utils/format';

interface SelinuxViewProps {
  data: SelinuxOverviewResponse;
}

export function SelinuxView({ data }: SelinuxViewProps) {
  const [viewerTarget, setViewerTarget] = useState<{ archive: 'r38' | 'r54'; name: string } | null>(null);
  const [fileSearch, setFileSearch] = useState('');
  const [fileContent, setFileContent] = useState<SelinuxFileViewResponse | null>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  useEffect(() => {
    if (!viewerTarget) {
      setFileContent(null);
      setFileError(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setFileLoading(true);
      setFileError(null);
      try {
        const params = new URLSearchParams({
          archive: viewerTarget.archive,
          name: viewerTarget.name,
          q: fileSearch,
        });
        const res = await fetch(`/api/selinux/file?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Unable to read file from archive.');
        const json = (await res.json()) as SelinuxFileViewResponse;
        setFileContent(json);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setFileError((err as Error).message || 'Failed to load file.');
        }
      } finally {
        setFileLoading(false);
      }
    }, 150);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [viewerTarget, fileSearch]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            SELinux Policy Comparison
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Byte-level comparison of all {data.files.length} files inside{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
              advan-x1-selinuxr38.zip
            </code>{' '}
            and{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
              advan-x1-selinuxr54.zip
            </code>
            .
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href="/api/download/advan-x1-selinuxr38.zip"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            r38 archive
          </a>
          <a
            href="/api/download/advan-x1-selinuxr54.zip"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            r54 archive
          </a>
        </div>
      </div>

      {/* Unified diff panel */}
      {data.diffs.map((diff) => (
        <section key={diff.name} className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60">
            <div className="font-mono text-xs font-medium text-slate-900">{diff.name}</div>
            <div className="text-xs font-mono tabular-nums text-slate-600">
              <span className="text-emerald-700">+{diff.addedLines}</span>
              <span className="mx-1.5 text-slate-300">·</span>
              <span className="text-rose-700">-{diff.removedLines}</span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono text-xs">
              <tbody>
                {diff.lines.map((line, idx) => {
                  const rowBg =
                    line.type === 'add'
                      ? 'bg-emerald-50/80 text-emerald-950'
                      : line.type === 'remove'
                        ? 'bg-rose-50/80 text-rose-950'
                        : line.type === 'header'
                          ? 'bg-slate-100/90 text-slate-500'
                          : 'bg-white text-slate-700';
                  const marker =
                    line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' ';
                  return (
                    <tr key={idx} className={rowBg}>
                      <td className="w-12 px-2.5 py-1 text-right text-slate-400 select-none tabular-nums border-r border-slate-200/70">
                        {line.oldLine ?? ''}
                      </td>
                      <td className="w-12 px-2.5 py-1 text-right text-slate-400 select-none tabular-nums border-r border-slate-200/70">
                        {line.newLine ?? ''}
                      </td>
                      <td className="w-6 px-2 py-1 text-center select-none font-semibold">
                        {line.type === 'header' ? '' : marker}
                      </td>
                      <td className="pr-5 py-1 whitespace-pre">{line.content}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      {/* Archive file inventory */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Archive contents</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Click any text file to search and inspect its raw contents in either revision.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">File</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">r38 size</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">r54 size</th>
                <th className="px-4 py-2.5 whitespace-nowrap">r54 SHA-256</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {data.files.map((file) => (
                <tr key={file.name} className="hover:bg-slate-50/80 transition-colors">
                  <td className={`px-4 py-2.5 whitespace-nowrap ${statusTextClass(file.status)}`}>
                    {statusLabel(file.status)}
                    {file.addedLines > 0 && (
                      <span className="ml-1.5 font-mono text-emerald-700">+{file.addedLines}</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-900 break-all">
                    {file.name}
                    {file.isBinary && (
                      <span className="ml-2 font-sans text-slate-400">binary</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                    {formatBytes(file.sizeR38)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                    {formatBytes(file.sizeR54)}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                    {shortHash(file.sha256R54 ?? file.sha256R38, 8, 6)}
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    {file.isBinary ? (
                      <span className="text-slate-400">Binary</span>
                    ) : (
                      <button
                        onClick={() => {
                          setFileSearch('');
                          setViewerTarget({ archive: 'r54', name: file.name });
                        }}
                        className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                      >
                        View
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* File Content Viewer Modal/Drawer */}
      {viewerTarget && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/30"
          onClick={() => setViewerTarget(null)}
        >
          <div
            className="w-full max-w-3xl bg-white h-full border-l border-slate-200 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs text-slate-500">
                  Archive file viewer · {viewerTarget.archive}
                </div>
                <h2 className="text-base font-semibold text-slate-900 font-mono truncate mt-0.5">
                  {viewerTarget.name}
                </h2>
              </div>
              <button
                onClick={() => setViewerTarget(null)}
                aria-label="Close file viewer"
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-0.5 bg-slate-200/80 rounded-md w-fit">
                {(['r54', 'r38'] as const).map((rev) => (
                  <button
                    key={rev}
                    onClick={() => setViewerTarget({ ...viewerTarget, archive: rev })}
                    className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                      viewerTarget.archive === rev
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {rev}
                  </button>
                ))}
              </div>
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={fileSearch}
                  onChange={(e) => setFileSearch(e.target.value)}
                  placeholder="Filter lines…"
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-white">
              {fileLoading && (
                <div className="p-6 text-xs text-slate-500">Loading file contents…</div>
              )}
              {fileError && (
                <div className="p-6 text-xs text-rose-700">{fileError}</div>
              )}
              {!fileLoading && !fileError && fileContent && (
                <table className="w-full border-collapse font-mono text-xs">
                  <tbody>
                    {fileContent.lines.length === 0 ? (
                      <tr>
                        <td className="p-6 text-slate-500 font-sans">
                          {fileContent.isBinary
                            ? 'Binary file cannot be rendered as text.'
                            : 'No lines match your filter.'}
                        </td>
                      </tr>
                    ) : (
                      fileContent.lines.map((line) => (
                        <tr key={line.num} className="hover:bg-slate-50">
                          <td className="w-14 px-3 py-0.5 text-right text-slate-400 select-none tabular-nums border-r border-slate-100 align-top">
                            {line.num}
                          </td>
                          <td className="px-4 py-0.5 text-slate-800 whitespace-pre">
                            {line.text || ' '}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>

            {fileContent && !fileContent.isBinary && (
              <div className="px-6 py-2.5 border-t border-slate-200 bg-slate-50/60 text-xs text-slate-500 tabular-nums">
                {fileContent.matchedLines} matching lines out of {fileContent.totalLines} ({formatBytes(fileContent.sizeBytes)})
                {fileContent.truncated && ' — showing first 300 lines; use filter to narrow results.'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
