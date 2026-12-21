import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import type {
  ManifestDiffResponse,
  OverviewResponse,
  RepoFileEntry,
  SelinuxOverviewResponse,
} from './types';
import { OverviewView } from './components/OverviewView';
import { ConfiguratorView } from './components/ConfiguratorView';
import { AuditView } from './components/AuditView';
import { RepositoryView } from './components/RepositoryView';
import {
  DEFAULT_PAYLOAD_CONFIG,
  downloadTextFile,
  generatePackageCommand,
  type PayloadConfig,
} from './lib/generators';

type ActiveTab = 'overview' | 'configurator' | 'audit' | 'repository';

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'overview', label: 'Ringkasan' },
  { id: 'configurator', label: 'Konfigurasi' },
  { id: 'audit', label: 'Audit & Paket' },
  { id: 'repository', label: 'Repositori' },
];

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [config, setConfig] = useState<PayloadConfig>(DEFAULT_PAYLOAD_CONFIG);
  const [activeRepoPath, setActiveRepoPath] = useState('.github/workflows/publish-payload.yml');

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [manifestDiff, setManifestDiff] = useState<ManifestDiffResponse | null>(null);
  const [selinux, setSelinux] = useState<SelinuxOverviewResponse | null>(null);
  const [repoFiles, setRepoFiles] = useState<RepoFileEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadAll() {
      setLoading(true);
      setError(null);
      try {
        const [ovRes, mdRes, seRes, rfRes] = await Promise.all([
          fetch('/api/overview'),
          fetch('/api/manifest-diff'),
          fetch('/api/selinux'),
          fetch('/api/repo-files'),
        ]);
        if (!ovRes.ok || !mdRes.ok || !seRes.ok || !rfRes.ok) {
          throw new Error('Gagal memuat data payload dari server.');
        }
        const [ovJson, mdJson, seJson, rfJson] = await Promise.all([
          ovRes.json() as Promise<OverviewResponse>,
          mdRes.json() as Promise<ManifestDiffResponse>,
          seRes.json() as Promise<SelinuxOverviewResponse>,
          rfRes.json() as Promise<{ files: RepoFileEntry[] }>,
        ]);
        if (!active) return;
        setOverview(ovJson);
        setManifestDiff(mdJson);
        setSelinux(seJson);
        setRepoFiles(rfJson.files);
      } catch (err) {
        if (!active) return;
        setError((err as Error).message || 'Tidak dapat memuat data repositori.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAll();
    return () => {
      active = false;
    };
  }, []);

  const handleOpenRepoFile = (path: string) => {
    setActiveRepoPath(path);
    setActiveTab('repository');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExportScript = () => {
    const content = `#!/usr/bin/env bash\nset -euo pipefail\n\n${generatePackageCommand(config)}\n`;
    downloadTextFile(`package-advan-x1-${config.targetRevision}.sh`, content);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('overview');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Advan X1 Payload
          </a>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
                  activeTab === item.id
                    ? 'text-slate-900 border-slate-900'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={handleExportScript}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Skrip</span>
          </button>
        </div>

        <nav
          aria-label="Mobile"
          className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-4 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 pb-1 border-b-2 cursor-pointer ${
                activeTab === item.id
                  ? 'text-slate-900 border-slate-900'
                  : 'text-slate-600 border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {loading && (
          <div className="space-y-4">
            <div className="h-9 w-80 bg-slate-200/70 rounded animate-pulse" />
            <div className="h-24 w-full bg-slate-200/50 rounded-lg animate-pulse" />
            <div className="h-72 w-full bg-slate-200/50 rounded-lg animate-pulse" />
          </div>
        )}

        {!loading && error && (
          <div className="bg-white border border-rose-200 rounded-lg p-6 text-sm text-rose-700">
            {error}
          </div>
        )}

        {!loading && !error && overview && manifestDiff && selinux && (
          <>
            {activeTab === 'overview' && (
              <OverviewView
                data={overview}
                onNavigate={setActiveTab}
                onOpenRepoFile={handleOpenRepoFile}
              />
            )}
            {activeTab === 'configurator' && (
              <ConfiguratorView
                config={config}
                overview={overview}
                onChange={setConfig}
              />
            )}
            {activeTab === 'audit' && (
              <AuditView manifestDiff={manifestDiff} selinux={selinux} />
            )}
            {activeTab === 'repository' && (
              <RepositoryView
                files={repoFiles}
                activePath={activeRepoPath}
                onSelectPath={setActiveRepoPath}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            Advan X1 payload r54p1 · Disediakan apa adanya untuk pengembangan device/ROM.
          </p>
          <p>
            Target: Advan X1 · MediaTek MT6789 · Arm Mali-G57 MC2
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
