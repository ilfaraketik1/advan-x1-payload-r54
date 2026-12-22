import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { OverviewResponse } from '../types';
import {
  DEFAULT_PAYLOAD_CONFIG,
  generateFileContextsAdd,
  generateMetadataJson,
  generateModuleProp,
  generatePackageCommand,
  generatePostFsDataSh,
  generateWorkflowDispatch,
  validatePayloadConfig,
  type PayloadConfig,
} from '../lib/generators';
import { CodeBlock } from './CodeBlock';

interface ConfiguratorViewProps {
  config: PayloadConfig;
  overview: OverviewResponse;
  onChange: (next: PayloadConfig) => void;
}

type OutputTab = 'command' | 'metadata' | 'module' | 'postfs' | 'contexts' | 'workflow';

export function ConfiguratorView({ config, overview, onChange }: ConfiguratorViewProps) {
  const [outputTab, setOutputTab] = useState<OutputTab>('command');

  const issues = useMemo(() => validatePayloadConfig(config), [config]);
  const errorCount = issues.filter((i) => i.level === 'error').length;
  const warningCount = issues.filter((i) => i.level === 'warning').length;

  const commandText = useMemo(() => generatePackageCommand(config), [config]);
  const metadataText = useMemo(() => generateMetadataJson(config, overview), [config, overview]);
  const modulePropText = useMemo(() => generateModuleProp(config), [config]);
  const postFsDataText = useMemo(() => generatePostFsDataSh(config), [config]);
  const fileContextsText = useMemo(() => generateFileContextsAdd(config), [config]);
  const workflowText = useMemo(() => generateWorkflowDispatch(config), [config]);

  const update = <K extends keyof PayloadConfig>(key: K, value: PayloadConfig[K]) => {
    const next = { ...config, [key]: value };
    if (key === 'targetRevision') {
      const rev = value as 'r54p1' | 'r38p1';
      next.artifactName = `advan-x1-payload-${rev}.zip`;
      next.releaseTag = `${rev}-latest`;
      next.releaseTitle = `Advan X1 Mali-G57 Payload ${rev}`;
    }
    onChange(next);
  };

  const renderOutput = () => {
    if (outputTab === 'command') {
      return (
        <CodeBlock
          title="Perintah pengemasan lokal (bash)"
          downloadFilename={`package-advan-x1-${config.targetRevision}.sh`}
          code={`#!/usr/bin/env bash\nset -euo pipefail\n\n${commandText}\n`}
        />
      );
    }
    if (outputTab === 'metadata') {
      return (
        <CodeBlock
          title="payload/payload-metadata.json"
          downloadFilename="payload-metadata.json"
          code={metadataText}
          showLineNumbers
        />
      );
    }
    if (outputTab === 'module') {
      return (
        <CodeBlock
          title="module.prop (Magisk / KernelSU)"
          downloadFilename="module.prop"
          code={modulePropText}
          showLineNumbers
        />
      );
    }
    if (outputTab === 'postfs') {
      return (
        <CodeBlock
          title="post-fs-data.sh (SELinux same_process_hal_file)"
          downloadFilename="post-fs-data.sh"
          code={postFsDataText}
          showLineNumbers
        />
      );
    }
    if (outputTab === 'contexts') {
      return (
        <CodeBlock
          title="payload/file_contexts.add"
          downloadFilename="file_contexts.add"
          code={fileContextsText}
          showLineNumbers
        />
      );
    }
    return (
      <CodeBlock
        title="Trigger GitHub Actions (gh cli)"
        downloadFilename="publish-release.sh"
        code={`#!/usr/bin/env bash\nset -euo pipefail\n\n${workflowText}\n`}
      />
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Konfigurasi paket payload
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Atur revisi driver, mode deployment, dan metadata rilis untuk menghasilkan skrip pengemasan siap pakai.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onChange(DEFAULT_PAYLOAD_CONFIG)}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset default
        </button>
      </div>

      {/* Validation summary */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-900">Validasi konfigurasi:</span>
          <span className={errorCount > 0 ? 'text-rose-700 font-medium' : 'text-emerald-700 font-medium'}>
            {errorCount > 0 ? `${errorCount} kesalahan` : 'Tidak ada kesalahan'}
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className={warningCount > 0 ? 'text-amber-700 font-medium' : 'text-slate-500'}>
            {warningCount} peringatan
          </span>
        </div>
        {issues.length > 0 && (
          <ul className="space-y-1 text-xs">
            {issues.map((issue, idx) => (
              <li
                key={idx}
                className={issue.level === 'error' ? 'text-rose-700' : 'text-amber-700'}
              >
                {issue.level === 'error' ? 'Error: ' : 'Peringatan: '}
                {issue.message}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form column */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-900">Revisi target</label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              {(['r54p1', 'r38p1'] as const).map((rev) => (
                <button
                  key={rev}
                  type="button"
                  onClick={() => update('targetRevision', rev)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    config.targetRevision === rev
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {rev}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-900">Mode deployment</label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => update('deployMode', 'magisk')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  config.deployMode === 'magisk'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Magisk / KernelSU
              </button>
              <button
                type="button"
                onClick={() => update('deployMode', 'vendor')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  config.deployMode === 'vendor'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Repack /vendor
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="artifactName" className="block text-xs font-semibold text-slate-900">
              Nama arsip output
            </label>
            <input
              id="artifactName"
              type="text"
              value={config.artifactName}
              onChange={(e) => update('artifactName', e.target.value)}
              className="w-full px-3 py-2 font-mono text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="vendorSourceDir" className="block text-xs font-semibold text-slate-900">
              Direktori sumber vendor
            </label>
            <input
              id="vendorSourceDir"
              type="text"
              value={config.vendorSourceDir}
              onChange={(e) => update('vendorSourceDir', e.target.value)}
              className="w-full px-3 py-2 font-mono text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="releaseTag" className="block text-xs font-semibold text-slate-900">
                Tag rilis GitHub
              </label>
              <input
                id="releaseTag"
                type="text"
                value={config.releaseTag}
                onChange={(e) => update('releaseTag', e.target.value)}
                className="w-full px-3 py-2 font-mono text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="selinuxContext" className="block text-xs font-semibold text-slate-900">
                Konteks SELinux
              </label>
              <input
                id="selinuxContext"
                type="text"
                value={config.selinuxContext}
                onChange={(e) => update('selinuxContext', e.target.value)}
                className="w-full px-3 py-2 font-mono text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
              <input
                type="checkbox"
                checked={config.includeSelinux}
                onChange={(e) => update('includeSelinux', e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <span>Sertakan arsip SELinux zip ({config.targetRevision === 'r54p1' ? 'advan-x1-selinuxr54.zip' : 'advan-x1-selinuxr38.zip'})</span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
              <input
                type="checkbox"
                checked={config.includeFileContextsAdd}
                onChange={(e) => update('includeFileContextsAdd', e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <span>Sertakan file_contexts.add untuk library pendamping</span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
              <input
                type="checkbox"
                checked={config.prerelease}
                onChange={(e) => update('prerelease', e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <span>Tandai rilis GitHub sebagai pre-release</span>
            </label>
          </div>
        </section>

        {/* Output column */}
        <section className="lg:col-span-7 space-y-3 min-w-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            {(
              [
                { id: 'command', label: 'Perintah' },
                { id: 'metadata', label: 'Metadata JSON' },
                { id: 'module', label: 'module.prop' },
                { id: 'postfs', label: 'post-fs-data.sh' },
                { id: 'contexts', label: 'file_contexts.add' },
                { id: 'workflow', label: 'Workflow CLI' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOutputTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  outputTab === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {renderOutput()}
        </section>
      </div>
    </div>
  );
}
