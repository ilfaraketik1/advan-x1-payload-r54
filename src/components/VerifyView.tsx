import { useState } from 'react';
import type { ManifestDiffResponse, VerifyResponse, VerifyResultStatus } from '../types';
import { shortHash } from '../utils/format';

interface VerifyViewProps {
  manifestData: ManifestDiffResponse;
}

function verifyStatusLabel(status: VerifyResultStatus): string {
  switch (status) {
    case 'match_r54':
      return 'Match (r54p1)';
    case 'match_r38_only':
      return 'Match (r38p1 only)';
    case 'mismatch':
      return 'Mismatch';
    case 'unknown_path':
      return 'Unknown path';
    case 'invalid_line':
      return 'Invalid format';
  }
}

function verifyStatusClass(status: VerifyResultStatus): string {
  switch (status) {
    case 'match_r54':
      return 'text-emerald-700 font-medium';
    case 'match_r38_only':
      return 'text-amber-700 font-medium';
    case 'mismatch':
      return 'text-rose-700 font-medium';
    case 'unknown_path':
      return 'text-slate-600 font-medium';
    case 'invalid_line':
      return 'text-slate-500';
  }
}

export function VerifyView({ manifestData }: VerifyViewProps) {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function loadOfficialR54() {
    const lines = manifestData.entries
      .filter((e) => e.hashR54)
      .map((e) => `${e.hashR54}  ${e.path}`);
    setInput(lines.join('\n'));
    setResult(null);
    setError(null);
  }

  function loadOfficialR38() {
    const lines = manifestData.entries
      .filter((e) => e.hashR38)
      .map((e) => `${e.hashR38}  ${e.path}`);
    setInput(lines.join('\n'));
    setResult(null);
    setError(null);
  }

  function loadMixedSample() {
    const lines = manifestData.entries
      .slice(0, 6)
      .map((e) => {
        if (e.fileName === 'libGLES_mali.so') {
          return `${'0'.repeat(64)}  ${e.path}`;
        }
        return `${e.hashR54 ?? e.hashR38}  ${e.path}`;
      });
    setInput(lines.join('\n'));
    setResult(null);
    setError(null);
  }

  async function handleVerify() {
    if (!input.trim()) {
      setError('Paste sha256sum output or load one of the manifest samples first.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: input }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Verification failed.');
        return;
      }
      setResult(json as VerifyResponse);
    } catch {
      setError('Network error while verifying checksums.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Verify Checksums
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Paste <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">sha256sum</code> output from a device dump or firmware image to verify every library against r54p1 and r38p1 manifests.
        </p>
      </div>

      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-medium text-slate-700">Input sha256sum lines</div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={loadOfficialR54}
              className="px-2.5 py-1 text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded transition-colors cursor-pointer"
            >
              Load r54p1 manifest
            </button>
            <button
              type="button"
              onClick={loadOfficialR38}
              className="px-2.5 py-1 text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded transition-colors cursor-pointer"
            >
              Load r38p1 manifest
            </button>
            <button
              type="button"
              onClick={loadMixedSample}
              className="px-2.5 py-1 text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded transition-colors cursor-pointer"
            >
              Load mismatch sample
            </button>
          </div>
        </div>

        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={9}
          spellCheck={false}
          placeholder="83697701ce0c94ef902edf0dd413e220c584b73e6376c4de1503d0bcf2177dac  /vendor/lib64/egl/mt6789/libGLES_mali.so"
          className="w-full p-3 font-mono text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-y"
        />

        {error && <div className="text-xs text-rose-700 font-medium">{error}</div>}

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleVerify}
            disabled={loading}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading ? 'Verifying…' : 'Verify checksums'}
          </button>
          {(input || result) && (
            <button
              type="button"
              onClick={() => {
                setInput('');
                setResult(null);
                setError(null);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </section>

      {result && (
        <div className="space-y-5">
          <section className="grid grid-cols-2 lg:grid-cols-5 border border-slate-200 bg-white rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-4">
              <div className="text-xs text-slate-500">Checked</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {result.totalLines}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Match r54p1</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-emerald-700 mt-0.5">
                {result.matchedR54}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Match r38p1 only</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-amber-700 mt-0.5">
                {result.matchedR38Only}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Mismatched</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-rose-700 mt-0.5">
                {result.mismatched}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Missing from r54p1</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {result.missingFromR54.length}
              </div>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="px-4 py-2.5 whitespace-nowrap">Result</th>
                    <th className="px-4 py-2.5">Library path</th>
                    <th className="px-4 py-2.5 whitespace-nowrap">Provided SHA-256</th>
                    <th className="px-4 py-2.5 whitespace-nowrap">Expected r54p1</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {result.results.map((item) => (
                    <tr
                      key={item.lineNumber}
                      className={item.status === 'mismatch' ? 'bg-rose-50/50' : ''}
                    >
                      <td className={`px-4 py-2.5 whitespace-nowrap ${verifyStatusClass(item.status)}`}>
                        {verifyStatusLabel(item.status)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-900 break-all">
                        {item.path ?? item.rawLine}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {shortHash(item.hash, 8, 6)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {shortHash(item.expectedR54, 8, 6)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {result.missingFromR54.length > 0 && result.missingFromR54.length < 41 && (
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Missing from input ({result.missingFromR54.length} r54p1 files)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 font-mono text-xs text-slate-600">
                {result.missingFromR54.map((p) => (
                  <div key={p} className="break-all">
                    {p}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
