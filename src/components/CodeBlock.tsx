import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { downloadTextFile } from '../lib/generators';

interface CodeBlockProps {
  title: string;
  code: string;
  downloadFilename?: string;
  showLineNumbers?: boolean;
}

export function CodeBlock({
  title,
  code,
  downloadFilename,
  showLineNumbers = false,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API may be unavailable in restricted frames
    }
  };

  const lines = code.split('\n');

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
        <span className="font-mono text-xs text-slate-700 truncate">{title}</span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Disalin</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Salin</span>
              </>
            )}
          </button>
          {downloadFilename && (
            <button
              type="button"
              onClick={() => downloadTextFile(downloadFilename, code)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh</span>
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto max-h-[540px] bg-slate-950 text-slate-100">
        {showLineNumbers ? (
          <table className="w-full border-collapse font-mono text-xs leading-relaxed">
            <tbody>
              {lines.map((line, idx) => (
                <tr key={idx}>
                  <td className="w-12 px-3 py-0.5 text-right text-slate-500 select-none tabular-nums border-r border-slate-800 align-top">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-0.5 whitespace-pre">{line || ' '}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <pre className="p-4 font-mono text-xs leading-relaxed whitespace-pre">{code}</pre>
        )}
      </div>
    </div>
  );
}
