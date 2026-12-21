import { useState } from 'react';
import type { ManifestDiffResponse, SelinuxOverviewResponse } from '../types';
import { ManifestDiffView } from './ManifestDiffView';
import { SelinuxView } from './SelinuxView';
import { ContextsView } from './ContextsView';
import { VerifyView } from './VerifyView';

interface AuditViewProps {
  manifestDiff: ManifestDiffResponse;
  selinux: SelinuxOverviewResponse;
}

type SubTab = 'manifest' | 'selinux' | 'contexts' | 'verify';

export function AuditView({ manifestDiff, selinux }: AuditViewProps) {
  const [subTab, setSubTab] = useState<SubTab>('manifest');
  const [contextJumpQuery, setContextJumpQuery] = useState('');

  const handleJumpToContext = (pattern: string) => {
    setContextJumpQuery(pattern);
    setSubTab('contexts');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'manifest', label: 'Manifest Diff' },
              { id: 'selinux', label: 'Arsip SELinux' },
              { id: 'contexts', label: 'Konteks & Uji Path' },
              { id: 'verify', label: 'Verifikasi SHA-256' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'manifest' && (
        <ManifestDiffView data={manifestDiff} onJumpToContext={handleJumpToContext} />
      )}
      {subTab === 'selinux' && <SelinuxView data={selinux} />}
      {subTab === 'contexts' && (
        <ContextsView
          initialQuery={contextJumpQuery}
          onConsumeInitialQuery={() => setContextJumpQuery('')}
        />
      )}
      {subTab === 'verify' && <VerifyView manifestData={manifestDiff} />}
    </div>
  );
}
