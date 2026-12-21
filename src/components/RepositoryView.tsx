import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { RepoFileCategory, RepoFileEntry } from '../types';
import { formatBytes } from '../utils/format';
import { CodeBlock } from './CodeBlock';

interface RepositoryViewProps {
  files: RepoFileEntry[];
  activePath: string;
  onSelectPath: (path: string) => void;
}

const CATEGORIES: ('Semua' | RepoFileCategory)[] = [
  'Semua',
  'Workflow',
  'Skrip',
  'Dokumen',
  'Meta',
  'Manifest',
];

export function RepositoryView({ files, activePath, onSelectPath }: RepositoryViewProps) {
  const [category, setCategory] = useState<'Semua' | RepoFileCategory>('Semua');
  const [query, setQuery] = useState('');

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter((file) => {
      const catMatch = category === 'Semua' || file.category === category;
      const queryMatch =
        !q ||
        file.path.toLowerCase().includes(q) ||
        file.description.toLowerCase().includes(q) ||
        file.content.toLowerCase().includes(q);
      return catMatch && queryMatch;
    });
  }, [files, category, query]);

  const activeFile =
    filteredFiles.find((f) => f.path === activePath) ?? filteredFiles[0] ?? files[0];

  const lineCount = activeFile ? activeFile.content.split('\n').length : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            File repositori
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Telusuri workflow GitHub Actions, skrip pengemasan, metadata SELinux, dokumentasi, dan manifest checksum asli untuk Advan X1.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari file atau teks…"
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit overflow-x-auto max-w-full">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filteredFiles.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
          Tidak ada file repositori yang cocok dengan pencarian Anda.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 overflow-hidden">
            {filteredFiles.map((file) => {
              const selected = activeFile?.path === file.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => onSelectPath(file.path)}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                    selected ? 'bg-slate-900 text-white' : 'hover:bg-slate-50 text-slate-900'
                  }`}
                >
                  <div className="font-mono text-xs break-all font-medium">{file.path}</div>
                  <div
                    className={`mt-1 text-[11px] flex items-center gap-2 ${
                      selected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    <span>{file.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatBytes(file.sizeBytes)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 space-y-3 min-w-0">
            {activeFile && (
              <>
                <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>{activeFile.description}</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-mono tabular-nums text-slate-500">{lineCount} baris</span>
                </div>
                <CodeBlock
                  title={activeFile.path}
                  code={activeFile.content}
                  downloadFilename={activeFile.path.split('/').pop() ?? 'file.txt'}
                  showLineNumbers
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
