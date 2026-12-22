import { ArrowRight, Download } from 'lucide-react';
import type { OverviewResponse } from '../types';
import { formatBytes, shortHash, statusLabel, statusTextClass } from '../utils/format';

interface OverviewViewProps {
  data: OverviewResponse;
  onNavigate: (tab: 'overview' | 'configurator' | 'audit' | 'repository') => void;
  onOpenRepoFile: (path: string) => void;
}

export function OverviewView({ data, onNavigate, onOpenRepoFile }: OverviewViewProps) {
  const { manifestSummary, selinuxSummary } = data;
  const changedCount = manifestSummary.added + manifestSummary.modified + manifestSummary.removed;

  return (
    <div className="space-y-8">
      {/* Hero section */}
      <section className="space-y-3 max-w-3xl">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
          Payload Mali-G57 r54p1 untuk Advan X1
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          Otomasi pengemasan, audit checksum SHA-256, dan konteks SELinux untuk stack grafis
          MediaTek <code className="font-mono text-[13px] bg-slate-100 px-1.5 py-0.5 rounded">mt6789</code>{' '}
          Mali-G57 (revisi <code className="font-mono text-[13px] bg-slate-100 px-1.5 py-0.5 rounded">r54p1</code>{' '}
          terhadap baseline <code className="font-mono text-[13px] bg-slate-100 px-1.5 py-0.5 rounded">r38p1</code>).
        </p>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 pt-0.5">
          <span>Firmware: {data.firmware}</span>
          <span aria-hidden="true">·</span>
          <span>Kernel {data.kernel}</span>
          <span aria-hidden="true">·</span>
          <span>kbase {data.kbase}</span>
          <span aria-hidden="true">·</span>
          <span>{data.gpu}</span>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('configurator')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Buka Konfigurasi Paket
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('audit')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Audit Manifest & SELinux
          </button>
        </div>
      </section>

      {/* 4-column tabular KPI strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500">Library r54p1</div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {manifestSummary.countR54}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            Naik dari {manifestSummary.countR38} file pada r38p1
          </div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500">Delta Manifest</div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {changedCount}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {manifestSummary.added} baru · {manifestSummary.modified} ubah ·{' '}
            {manifestSummary.removed} hapus
          </div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500">Versi SELinux Policy</div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {selinuxSummary.policy.platSepolicyVers}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            genfs labels {selinuxSummary.policy.genfsLabelsVersion}
          </div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500">Aturan Konteks Baru</div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            +{selinuxSummary.addedContextRules}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {selinuxSummary.diffFileCount} dari {selinuxSummary.fileCount} file arsip berubah
          </div>
        </div>
      </section>

      {/* Main split: Key library changes + Automation quick links */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <section className="xl:col-span-2 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Perubahan library r38p1 → r54p1
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {manifestSummary.unchanged} dari {manifestSummary.totalUnique} path unik memiliki SHA-256 yang identik.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lihat semua
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-2.5">Status</th>
                  <th className="px-5 py-2.5">Path library</th>
                  <th className="px-5 py-2.5">Tipe SELinux</th>
                  <th className="px-5 py-2.5">SHA-256 r54p1</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {data.keyChanges.map((item) => (
                  <tr key={item.path} className="hover:bg-slate-50/80 transition-colors">
                    <td className={`px-5 py-2.5 whitespace-nowrap ${statusTextClass(item.status)}`}>
                      {statusLabel(item.status)}
                    </td>
                    <td className="px-5 py-2.5 font-mono text-slate-900">{item.path}</td>
                    <td className="px-5 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                      {item.matchedContextR54 ? item.matchedContextR54.securityType : '—'}
                    </td>
                    <td className="px-5 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {shortHash(item.hashR54 ?? item.hashR38, 8, 6)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Struktur otomasi payload</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              File workflow dan skrip yang siap dipakai untuk rilis otomatis.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {[
              {
                path: '.github/workflows/build.yml',
                desc: 'Workflow paket library r54p1: verifikasi SHA-256, ELF arm64, diff SELinux, & upload artifact.',
              },
              {
                path: '.github/workflows/publish-payload.yml',
                desc: 'Workflow rilis GitHub: ambil artifact dari build.yml & unggah rilis otomatis.',
              },
              {
                path: 'scripts/package-payload.sh',
                desc: 'Skrip bash pengemas overlay Magisk/KernelSU atau repack vendor.',
              },
              {
                path: 'payload/file_contexts.add',
                desc: 'Tambahan 3 aturan same_process_hal_file khusus r54p1.',
              },
              {
                path: 'payload/egl-yuv-buckets.prop',
                desc: '12 YUV bucket (24 properti EGL) dari buildr54.prop.',
              },
              {
                path: 'payload/payload-metadata.json',
                desc: 'Metadata terverifikasi untuk perangkat Advan X1 & SELinux.',
              },
              {
                path: 'docs/DEVICE.md',
                desc: 'Catatan perangkat, delta library, dan panduan deployment.',
              },
            ].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => onOpenRepoFile(item.path)}
                className="w-full text-left px-5 py-3 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <div className="font-mono text-xs font-medium text-slate-900 break-all">
                  {item.path}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">{item.desc}</div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Original artifacts table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Artefak & paket payload</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Unduh paket overlay r54p1/r38p1 hasil build ulang, manifest SHA-256, properti YUV, dan arsip SELinux.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-5 py-2.5">Nama file</th>
                <th className="px-5 py-2.5">Deskripsi</th>
                <th className="px-5 py-2.5 text-right">Ukuran</th>
                <th className="px-5 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {data.downloads.map((file) => (
                <tr key={file.name} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-5 py-3 font-mono text-slate-900 whitespace-nowrap">
                    {file.name}
                  </td>
                  <td className="px-5 py-3 text-slate-600">{file.description}</td>
                  <td className="px-5 py-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                    {formatBytes(file.sizeBytes)}
                  </td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <a
                      href={`/api/download/${encodeURIComponent(file.name)}`}
                      className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-slate-900"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Unduh
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
