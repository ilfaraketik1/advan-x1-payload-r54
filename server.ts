import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import JSZip from 'jszip';
import type {
  ArchiveFileDiff,
  ArchiveFileEntry,
  DiffLine,
  DiffStatus,
  DirGroup,
  DownloadableFile,
  FileContextMatch,
  LibCategory,
  ManifestEntryDiff,
  PolicyMetadata,
  RepoFileCategory,
  RepoFileEntry,
  SelinuxContextRule,
  VerifyItemResult,
  VerifyResponse,
} from './src/types';

const ROOT_DIR = process.cwd();
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_DOWNLOADS: Record<string, { diskPath: string; description: string; kind: DownloadableFile['kind']; mime: string }> = {
  'advan-x1-payload-r54p1.zip': {
    diskPath: 'out/advan-x1-payload-r54p1.zip',
    description: 'Paket delta-only Magisk/KernelSU r54p1 (hanya 4 lib baru + 2 lib diubah + 1 vendor_file_contexts + system.prop YUV).',
    kind: 'docs',
    mime: 'application/zip',
  },
  'advan-x1-payload-r54p1.zip.sha256': {
    diskPath: 'out/advan-x1-payload-r54p1.zip.sha256',
    description: 'Checksum SHA-256 untuk advan-x1-payload-r54p1.zip (delta-only).',
    kind: 'manifest',
    mime: 'text/plain; charset=utf-8',
  },
  'advan-x1-manifest-r54p1-delta.txt': {
    diskPath: 'advan-x1-manifest-r54p1-delta.txt',
    description: 'Manifest delta r54p1 (6 library baru & dimodifikasi dari r38p1).',
    kind: 'manifest',
    mime: 'text/plain; charset=utf-8',
  },
  'advan-x1-payload-r38p1.zip': {
    diskPath: 'out/advan-x1-payload-r38p1.zip',
    description: 'Arsip baseline lengkap r38p1 (67 library + SELinux).',
    kind: 'docs',
    mime: 'application/zip',
  },
  'advan-x1-payload-r38p1.zip.sha256': {
    diskPath: 'out/advan-x1-payload-r38p1.zip.sha256',
    description: 'Checksum SHA-256 untuk advan-x1-payload-r38p1.zip.',
    kind: 'manifest',
    mime: 'text/plain; charset=utf-8',
  },
  'advan-x1-manifest-r54p1.txt': {
    diskPath: 'advan-x1-manifest-r54p1.txt',
    description: 'Manifest checksum SHA-256 lengkap r54p1 (71 file library dari eglr54.tar.xz).',
    kind: 'manifest',
    mime: 'text/plain; charset=utf-8',
  },
  'advan-x1-manifest-r38p1.txt': {
    diskPath: 'advan-x1-manifest-r38p1.txt',
    description: 'Manifest checksum SHA-256 baseline r38p1 (67 file library dari eglr38.tar.xz).',
    kind: 'manifest',
    mime: 'text/plain; charset=utf-8',
  },
  'egl-yuv-buckets.prop': {
    diskPath: 'payload/egl-yuv-buckets.prop',
    description: '12 YUV bucket (24 properti EGL) tambahan dari buildr54.prop.',
    kind: 'docs',
    mime: 'text/plain; charset=utf-8',
  },
  'advan-x1-selinuxr54.zip': {
    diskPath: 'advan-x1-selinuxr54.zip',
    description: 'Arsip kebijakan SELinux dan konteks vendor terbaru untuk r54p1 (identik dengan etcr54-1.zip).',
    kind: 'selinux',
    mime: 'application/zip',
  },
  'advan-x1-selinuxr38.zip': {
    diskPath: 'advan-x1-selinuxr38.zip',
    description: 'Arsip kebijakan SELinux dan konteks vendor untuk r38p1 (identik dengan etcr38-1.zip).',
    kind: 'selinux',
    mime: 'application/zip',
  },
  'README.md': {
    diskPath: 'README.md',
    description: 'Metadata sumber payload, versi kernel, spesifikasi GPU, dan tata letak direktori.',
    kind: 'docs',
    mime: 'text/markdown; charset=utf-8',
  },
};

const REPO_TEXT_FILES: { path: string; category: RepoFileCategory; description: string }[] = [
  {
    path: '.github/workflows/build.yml',
    category: 'Workflow',
    description: 'Workflow GitHub Actions Android r54p1 library package: ekstrak, verifikasi SHA-256 & ELF arm64, diff SELinux, dan upload artifact.',
  },
  {
    path: '.github/workflows/publish-payload.yml',
    category: 'Workflow',
    description: 'Workflow GitHub Actions untuk mengunduh artifact build.yml dan menerbitkan rilis GitHub otomatis.',
  },
  {
    path: 'scripts/package-payload.sh',
    category: 'Skrip',
    description: 'Skrip bash pengemas payload r54p1/r38p1 (mode Magisk/KernelSU overlay atau repack vendor, mendukung eglr*.tar.xz).',
  },
  {
    path: 'payload/payload-metadata.json',
    category: 'Meta',
    description: 'Metadata JSON terverifikasi untuk perangkat Advan X1, delta manifest (71/67), YUV props, dan kebijakan SELinux.',
  },
  {
    path: 'payload/egl-yuv-buckets.prop',
    category: 'Meta',
    description: 'Tambahan 12 YUV bucket (24 properti ro.vendor.arm.egl.configs.*) dari buildr54.prop.',
  },
  {
    path: 'payload/file_contexts.add',
    category: 'Meta',
    description: 'Tambahan 3 aturan same_process_hal_file untuk library pendamping Mali r54p1.',
  },
  {
    path: 'docs/DEVICE.md',
    category: 'Dokumen',
    description: 'Dokumentasi target perangkat, delta r38p1 → r54p1, dan panduan deployment.',
  },
  {
    path: 'README.md',
    category: 'Dokumen',
    description: 'Ringkasan utama repositori advan-x1-payload-r54.',
  },
  {
    path: 'advan-x1-manifest-r54p1-delta.txt',
    category: 'Manifest',
    description: 'Daftar 6 library delta r54p1 (4 baru + 2 dimodifikasi dibanding r38p1).',
  },
  {
    path: 'advan-x1-manifest-r54p1.txt',
    category: 'Manifest',
    description: 'Daftar lengkap 71 checksum SHA-256 library target r54p1.',
  },
  {
    path: 'advan-x1-manifest-r38p1.txt',
    category: 'Manifest',
    description: 'Daftar lengkap 67 checksum SHA-256 library baseline r38p1.',
  },
];

const BINARY_EXTENSIONS = new Set(['precompiled_sepolicy', 'selinux_denial_metadata']);

interface ParsedZipEntry {
  name: string;
  size: number;
  sha256: string;
  buffer: Buffer;
  isBinary: boolean;
}

interface ParsedZipArchive {
  entries: Map<string, ParsedZipEntry>;
  totalBytes: number;
}

interface RepoCache {
  readmeRaw: string;
  manifestR38: Map<string, string>;
  manifestR54: Map<string, string>;
  zipR38: ParsedZipArchive;
  zipR54: ParsedZipArchive;
  contextRulesR38: SelinuxContextRule[];
  contextRulesR54: SelinuxContextRule[];
  manifestDiff: ManifestEntryDiff[];
  archiveFiles: ArchiveFileEntry[];
  archiveDiffs: ArchiveFileDiff[];
  policy: PolicyMetadata;
  downloads: DownloadableFile[];
}

function sha256Hex(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function parseManifest(text: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = line.match(/^([0-9a-fA-F]{64})\s+\*?(\S+)$/);
    if (match) {
      map.set(match[2], match[1].toLowerCase());
    }
  }
  return map;
}

function classifyDirGroup(filePath: string): DirGroup {
  if (filePath.includes('/vendor/lib64/egl/mt6789/')) return 'egl/mt6789';
  if (filePath.includes('/vendor/lib64/egl/')) return 'egl';
  if (filePath.includes('/vendor/lib64/hw/mt6789/')) return 'hw/mt6789';
  if (filePath.includes('/vendor/lib64/mt6789/')) return 'mt6789';
  return 'lib64';
}

function classifyCategory(filePath: string): LibCategory {
  const name = path.posix.basename(filePath);
  if (
    name.includes('mali') ||
    name.includes('GLES') ||
    name.includes('vulkan') ||
    name.includes('r54shim') ||
    name.startsWith('libgpu') ||
    name === 'libged.so'
  ) {
    return 'Mali Driver';
  }
  if (name.includes('gralloc') || name.includes('mapper') || name.includes('allocator')) {
    return 'Gralloc & Mapper';
  }
  if (name.startsWith('android.hardware.') || name.startsWith('android.hidl.')) {
    return 'HAL & NDK';
  }
  if (name.startsWith('vendor.mediatek.') || filePath.includes('/mt6789/')) {
    return 'MediaTek Platform';
  }
  return 'Support Library';
}

function isLikelyBinary(name: string, buf: Buffer): boolean {
  if (BINARY_EXTENSIONS.has(name)) return true;
  const sampleLen = Math.min(buf.length, 1024);
  for (let i = 0; i < sampleLen; i++) {
    if (buf[i] === 0) return true;
  }
  return false;
}

async function readZipArchive(fileName: string, stripPrefix: string): Promise<ParsedZipArchive> {
  const raw = await fs.readFile(path.join(ROOT_DIR, fileName));
  const zip = await JSZip.loadAsync(raw);
  const entries = new Map<string, ParsedZipEntry>();
  let totalBytes = 0;

  const keys = Object.keys(zip.files).sort();
  for (const key of keys) {
    const fileObj = zip.files[key];
    if (fileObj.dir) continue;
    const relName = key.startsWith(stripPrefix) ? key.slice(stripPrefix.length) : key;
    const buf = await fileObj.async('nodebuffer');
    totalBytes += buf.length;
    entries.set(relName, {
      name: relName,
      size: buf.length,
      sha256: sha256Hex(buf),
      buffer: buf,
      isBinary: isLikelyBinary(relName, buf),
    });
  }

  return { entries, totalBytes };
}

function extractSecurityType(context: string): string {
  const parts = context.split(':');
  return parts.length >= 3 ? parts[2] : context;
}

function parseFileContexts(text: string, r38LineSet?: Set<string>): SelinuxContextRule[] {
  const rules: SelinuxContextRule[] = [];
  const rawLines = text.split(/\r?\n/);
  let pendingComments: string[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const trimmed = rawLines[i].trim();
    if (!trimmed) {
      pendingComments = [];
      continue;
    }
    if (trimmed.startsWith('#')) {
      pendingComments.push(trimmed.replace(/^#\s?/, ''));
      continue;
    }

    // Format: <regex> [--|-d|-l|-c|-b|-s|-p]? <u:object_r:type:s0>
    const parts = trimmed.split(/\s+/);
    if (parts.length < 2) {
      pendingComments = [];
      continue;
    }
    const pattern = parts[0];
    let fileTypeFlag: string | null = null;
    let context = parts[1];
    if (parts.length >= 3 && (parts[1] === '--' || /^-[dlcbsp]$/.test(parts[1]))) {
      fileTypeFlag = parts[1];
      context = parts[2];
    }

    const normalizedKey = `${pattern} ${fileTypeFlag ?? ''} ${context}`.trim();
    const isNewInR54 = r38LineSet ? !r38LineSet.has(normalizedKey) : false;

    rules.push({
      lineNumber: i + 1,
      pattern,
      context,
      securityType: extractSecurityType(context),
      fileTypeFlag,
      isNewInR54,
      comment: pendingComments.length > 0 ? pendingComments.join(' ') : null,
    });
    pendingComments = [];
  }

  return rules;
}

function buildContextKeySet(rules: SelinuxContextRule[]): Set<string> {
  const set = new Set<string>();
  for (const r of rules) {
    set.add(`${r.pattern} ${r.fileTypeFlag ?? ''} ${r.context}`.trim());
  }
  return set;
}

function computeLineDiff(textA: string, textB: string, name: string): ArchiveFileDiff {
  const a = textA.split(/\r?\n/);
  const b = textB.split(/\r?\n/);

  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    start++;
  }

  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA--;
    endB--;
  }

  const contextBefore = Math.max(0, start - 3);
  const contextAfterA = Math.min(a.length - 1, endA + 3);
  const contextAfterB = Math.min(b.length - 1, endB + 3);

  const lines: DiffLine[] = [];
  const oldStart = contextBefore + 1;
  const oldCount = contextAfterA - contextBefore + 1;
  const newStart = contextBefore + 1;
  const newCount = contextAfterB - contextBefore + 1;

  lines.push({
    type: 'header',
    content: `@@ -${oldStart},${Math.max(0, oldCount)} +${newStart},${Math.max(0, newCount)} @@`,
    oldLine: null,
    newLine: null,
  });

  for (let i = contextBefore; i < start; i++) {
    lines.push({ type: 'context', content: a[i], oldLine: i + 1, newLine: i + 1 });
  }

  let removedLines = 0;
  for (let i = start; i <= endA; i++) {
    lines.push({ type: 'remove', content: a[i], oldLine: i + 1, newLine: null });
    removedLines++;
  }

  let addedLines = 0;
  for (let i = start; i <= endB; i++) {
    lines.push({ type: 'add', content: b[i], oldLine: null, newLine: i + 1 });
    addedLines++;
  }

  for (let offset = 1; offset <= 3; offset++) {
    const idxA = endA + offset;
    const idxB = endB + offset;
    if (idxA < a.length && idxB < b.length) {
      lines.push({ type: 'context', content: a[idxA], oldLine: idxA + 1, newLine: idxB + 1 });
    }
  }

  return { name, addedLines, removedLines, lines };
}

function matchFileContext(targetPath: string, rules: SelinuxContextRule[]): FileContextMatch | null {
  if (targetPath.length > 256) return null;
  let best: SelinuxContextRule | null = null;
  let bestScore = -1;

  // Android file_contexts matches the most specific full-path regex; approximate by longest literal segment
  for (const rule of rules) {
    if (rule.fileTypeFlag && rule.fileTypeFlag !== '--') continue;
    try {
      const re = new RegExp(`^(?:${rule.pattern})$`);
      if (re.test(targetPath)) {
        const hasWildcard = /[.*+?[\]{}|]/.test(rule.pattern);
        const literalLen = rule.pattern.replace(/\\./g, 'X').replace(/\([^)]*\)\?/g, '').replace(/[^a-zA-Z0-9/_-]/g, '').length;
        const score = (hasWildcard ? 0 : 1000) + literalLen * 2 + rule.lineNumber / 100000;
        if (score > bestScore) {
          bestScore = score;
          best = rule;
        }
      }
    } catch {
      // Skip patterns incompatible with JS RegExp
    }
  }

  if (!best) return null;
  return {
    lineNumber: best.lineNumber,
    pattern: best.pattern,
    context: best.context,
    securityType: best.securityType,
    isNewInR54: best.isNewInR54,
  };
}

let cachePromise: Promise<RepoCache> | null = null;

async function getRepoCache(): Promise<RepoCache> {
  if (!cachePromise) {
    cachePromise = loadRepoCache().catch((err) => {
      cachePromise = null;
      throw err;
    });
  }
  return cachePromise;
}

async function readOptionalUtf8(fileName: string): Promise<string> {
  try {
    return await fs.readFile(path.join(ROOT_DIR, fileName), 'utf-8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      console.warn(`Optional file not found: ${fileName}`);
      return '';
    }
    throw err;
  }
}

async function loadRepoCache(): Promise<RepoCache> {
  const [readmeRaw, rawR38, rawR54, zipR38, zipR54] = await Promise.all([
    fs.readFile(path.join(ROOT_DIR, 'README.md'), 'utf-8'),
    readOptionalUtf8('advan-x1-manifest-r38p1.txt'),
    readOptionalUtf8('advan-x1-manifest-r54p1.txt'),
    readZipArchive('advan-x1-selinuxr38.zip', 'advan-x1-selinuxr38/'),
    readZipArchive('advan-x1-selinuxr54.zip', 'advan-x1-selinuxr54/'),
  ]);

  const manifestR38 = parseManifest(rawR38);
  const manifestR54 = parseManifest(rawR54);

  const vfcR38 = zipR38.entries.get('vendor_file_contexts')?.buffer.toString('utf-8') ?? '';
  const vfcR54 = zipR54.entries.get('vendor_file_contexts')?.buffer.toString('utf-8') ?? '';

  const contextRulesR38 = parseFileContexts(vfcR38);
  const r38KeySet = buildContextKeySet(contextRulesR38);
  const contextRulesR54 = parseFileContexts(vfcR54, r38KeySet);

  const allPaths = Array.from(new Set([...manifestR38.keys(), ...manifestR54.keys()]));
  const statusOrder: Record<DiffStatus, number> = {
    added: 0,
    modified: 1,
    removed: 2,
    unchanged: 3,
  };

  const manifestDiff: ManifestEntryDiff[] = allPaths
    .map((filePath) => {
      const hashR38 = manifestR38.get(filePath) ?? null;
      const hashR54 = manifestR54.get(filePath) ?? null;
      let status: DiffStatus;
      if (hashR38 && hashR54) {
        status = hashR38 === hashR54 ? 'unchanged' : 'modified';
      } else if (hashR54) {
        status = 'added';
      } else {
        status = 'removed';
      }

      return {
        path: filePath,
        fileName: path.posix.basename(filePath),
        dirGroup: classifyDirGroup(filePath),
        category: classifyCategory(filePath),
        status,
        hashR38,
        hashR54,
        matchedContextR54: matchFileContext(filePath, contextRulesR54),
        matchedContextR38: matchFileContext(filePath, contextRulesR38),
      };
    })
    .sort((a, b) => {
      const s = statusOrder[a.status] - statusOrder[b.status];
      if (s !== 0) return s;
      return a.path.localeCompare(b.path);
    });

  const allArchiveNames = Array.from(new Set([...zipR38.entries.keys(), ...zipR54.entries.keys()])).sort();
  const archiveFiles: ArchiveFileEntry[] = [];
  const archiveDiffs: ArchiveFileDiff[] = [];

  for (const name of allArchiveNames) {
    const a = zipR38.entries.get(name) ?? null;
    const b = zipR54.entries.get(name) ?? null;
    let status: DiffStatus;
    let addedLines = 0;
    let removedLines = 0;
    const isBinary = Boolean(a?.isBinary || b?.isBinary);

    if (a && b) {
      status = a.sha256 === b.sha256 ? 'unchanged' : 'modified';
      if (status === 'modified' && !isBinary) {
        const diff = computeLineDiff(a.buffer.toString('utf-8'), b.buffer.toString('utf-8'), name);
        addedLines = diff.addedLines;
        removedLines = diff.removedLines;
        archiveDiffs.push(diff);
      }
    } else if (b) {
      status = 'added';
    } else {
      status = 'removed';
    }

    archiveFiles.push({
      name,
      sizeR38: a?.size ?? null,
      sizeR54: b?.size ?? null,
      sha256R38: a?.sha256 ?? null,
      sha256R54: b?.sha256 ?? null,
      status,
      isBinary,
      addedLines,
      removedLines,
    });
  }

  const readZipText = (name: string) => zipR54.entries.get(name)?.buffer.toString('utf-8').trim() ?? '';
  const policy: PolicyMetadata = {
    platSepolicyVers: readZipText('plat_sepolicy_vers.txt'),
    genfsLabelsVersion: readZipText('genfs_labels_version.txt'),
    platMappingSha256: readZipText('precompiled_sepolicy.plat_sepolicy_and_mapping.sha256'),
    productMappingSha256: readZipText('precompiled_sepolicy.product_sepolicy_and_mapping.sha256'),
    systemExtMappingSha256: readZipText('precompiled_sepolicy.system_ext_sepolicy_and_mapping.sha256'),
  };

  const downloadCandidates = await Promise.all(
    Object.entries(ALLOWED_DOWNLOADS).map(async ([name, meta]) => {
      try {
        const stat = await fs.stat(path.join(ROOT_DIR, meta.diskPath));
        return {
          name,
          sizeBytes: stat.size,
          description: meta.description,
          kind: meta.kind,
        } satisfies DownloadableFile;
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
          return null;
        }
        throw err;
      }
    }),
  );
  const downloads: DownloadableFile[] = downloadCandidates.filter(
    (item): item is DownloadableFile => item !== null,
  );

  return {
    readmeRaw,
    manifestR38,
    manifestR54,
    zipR38,
    zipR54,
    contextRulesR38,
    contextRulesR54,
    manifestDiff,
    archiveFiles,
    archiveDiffs,
    policy,
    downloads,
  };
}

function summarizeManifest(cache: RepoCache) {
  let unchanged = 0;
  let modified = 0;
  let added = 0;
  let removed = 0;
  for (const item of cache.manifestDiff) {
    if (item.status === 'unchanged') unchanged++;
    else if (item.status === 'modified') modified++;
    else if (item.status === 'added') added++;
    else if (item.status === 'removed') removed++;
  }
  return {
    totalUnique: cache.manifestDiff.length,
    countR38: cache.manifestR38.size,
    countR54: cache.manifestR54.size,
    unchanged,
    modified,
    added,
    removed,
  };
}

function parseReadmeField(readme: string, prefix: string, fallback: string): string {
  for (const line of readme.split(/\r?\n/)) {
    const trimmed = line.replace(/^-\s*/, '').trim();
    if (trimmed.toLowerCase().startsWith(prefix.toLowerCase())) {
      return trimmed.slice(prefix.length).trim();
    }
  }
  return fallback;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/overview', async (_req, res) => {
    try {
      const cache = await getRepoCache();
      const summary = summarizeManifest(cache);
      const firmwareLine = parseReadmeField(cache.readmeRaw, 'Firmware:', 'r54p1 (userspace)');
      const [firmwarePart, kernelPart] = firmwareLine.split(',').map((s) => s.trim());
      const kbaseLine = parseReadmeField(cache.readmeRaw, 'kbase:', 'r32p1-01eac0 (UK 11.38)');
      const [kbasePart, gpuPart] = kbaseLine.split(', GPU:').map((s) => s.trim());

      res.json({
        title: 'Advan X1 Payload',
        subtitle: 'MediaTek mt6789 · Mali-G57 graphics stack (r38p1 → r54p1)',
        firmware: firmwarePart || 'r54p1 (userspace)',
        kernel: kernelPart?.replace(/^kernel\s+/i, '') || '5.10.276-g27693986',
        kbase: kbasePart || 'r32p1-01eac0 (UK 11.38)',
        gpu: gpuPart || 'Mali-G57 2 cores r0p1 0x9093',
        readmeRaw: cache.readmeRaw,
        manifestSummary: summary,
        keyChanges: cache.manifestDiff.filter((e) => e.status !== 'unchanged'),
        selinuxSummary: {
          fileCount: cache.archiveFiles.length,
          diffFileCount: cache.archiveFiles.filter((f) => f.status !== 'unchanged').length,
          totalBytesR38: cache.zipR38.totalBytes,
          totalBytesR54: cache.zipR54.totalBytes,
          addedContextRules: cache.contextRulesR54.filter((r) => r.isNewInR54).length,
          policy: cache.policy,
        },
        downloads: cache.downloads,
      });
    } catch (err) {
      console.error('Overview error:', err);
      res.status(500).json({ error: 'Failed to read repository payload data.' });
    }
  });

  app.get('/api/manifest-diff', async (_req, res) => {
    try {
      const cache = await getRepoCache();
      res.json({
        summary: summarizeManifest(cache),
        entries: cache.manifestDiff,
      });
    } catch (err) {
      console.error('Manifest diff error:', err);
      res.status(500).json({ error: 'Failed to load manifest diff.' });
    }
  });

  app.get('/api/selinux', async (_req, res) => {
    try {
      const cache = await getRepoCache();
      res.json({
        policy: cache.policy,
        files: cache.archiveFiles,
        diffs: cache.archiveDiffs,
      });
    } catch (err) {
      console.error('SELinux overview error:', err);
      res.status(500).json({ error: 'Failed to load SELinux archive comparison.' });
    }
  });

  app.get('/api/selinux/contexts', async (req, res) => {
    try {
      const cache = await getRepoCache();
      const archive = req.query.archive === 'r38' ? 'r38' : 'r54';
      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
      const typeFilter = typeof req.query.type === 'string' ? req.query.type.trim() : 'all';
      const scope = typeof req.query.scope === 'string' ? req.query.scope.trim() : 'all';

      const source = archive === 'r38' ? cache.contextRulesR38 : cache.contextRulesR54;

      const typeCounts = new Map<string, number>();
      for (const r of source) {
        typeCounts.set(r.securityType, (typeCounts.get(r.securityType) ?? 0) + 1);
      }
      const securityTypes = Array.from(typeCounts.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 20);

      let filtered = source;
      if (scope === 'new_r54') {
        filtered = filtered.filter((r) => r.isNewInR54);
      } else if (scope === 'mali_graphics') {
        filtered = filtered.filter((r) => {
          const hay = `${r.pattern} ${r.context} ${r.comment ?? ''}`.toLowerCase();
          return (
            hay.includes('mali') ||
            hay.includes('gles') ||
            hay.includes('vulkan') ||
            hay.includes('gralloc') ||
            hay.includes('r54') ||
            hay.includes('ged') ||
            hay.includes('gpu') ||
            hay.includes('dpframework') ||
            hay.includes('pq_prot') ||
            hay.includes('aiselector')
          );
        });
      }

      if (typeFilter && typeFilter !== 'all') {
        filtered = filtered.filter((r) => r.securityType === typeFilter);
      }

      if (q) {
        filtered = filtered.filter((r) =>
          `${r.pattern} ${r.context} ${r.comment ?? ''}`.toLowerCase().includes(q),
        );
      }

      res.json({
        archive,
        totalRules: source.length,
        filteredCount: filtered.length,
        securityTypes,
        rules: filtered.slice(0, 400),
      });
    } catch (err) {
      console.error('SELinux contexts error:', err);
      res.status(500).json({ error: 'Failed to load vendor_file_contexts.' });
    }
  });

  app.get('/api/selinux/match', async (req, res) => {
    try {
      const cache = await getRepoCache();
      const targetPath = typeof req.query.path === 'string' ? req.query.path.trim() : '';
      if (!targetPath || targetPath.length > 256) {
        res.status(400).json({ error: 'Provide a valid path (1–256 characters).' });
        return;
      }
      res.json({
        path: targetPath,
        r54: matchFileContext(targetPath, cache.contextRulesR54),
        r38: matchFileContext(targetPath, cache.contextRulesR38),
      });
    } catch (err) {
      console.error('SELinux match error:', err);
      res.status(500).json({ error: 'Failed to evaluate path against file_contexts.' });
    }
  });

  app.get('/api/selinux/file', async (req, res) => {
    try {
      const cache = await getRepoCache();
      const archive = req.query.archive === 'r38' ? 'r38' : 'r54';
      const name = typeof req.query.name === 'string' ? req.query.name : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
      const zip = archive === 'r38' ? cache.zipR38 : cache.zipR54;
      const entry = zip.entries.get(name);

      if (!entry) {
        res.status(404).json({ error: 'File not found in archive.' });
        return;
      }

      if (entry.isBinary) {
        res.json({
          archive,
          name,
          sizeBytes: entry.size,
          totalLines: 0,
          matchedLines: 0,
          truncated: false,
          isBinary: true,
          lines: [],
        });
        return;
      }

      const rawLines = entry.buffer.toString('utf-8').split(/\r?\n/);
      const matched: { num: number; text: string }[] = [];
      for (let i = 0; i < rawLines.length; i++) {
        if (!q || rawLines[i].toLowerCase().includes(q)) {
          matched.push({ num: i + 1, text: rawLines[i] });
        }
      }

      const limit = 300;
      res.json({
        archive,
        name,
        sizeBytes: entry.size,
        totalLines: rawLines.length,
        matchedLines: matched.length,
        truncated: matched.length > limit,
        isBinary: false,
        lines: matched.slice(0, limit),
      });
    } catch (err) {
      console.error('SELinux file error:', err);
      res.status(500).json({ error: 'Failed to read archive file.' });
    }
  });

  app.post('/api/verify', async (req, res) => {
    try {
      const cache = await getRepoCache();
      const input = typeof req.body?.text === 'string' ? req.body.text : '';
      if (!input.trim()) {
        res.status(400).json({ error: 'Paste at least one sha256sum line to verify.' });
        return;
      }
      if (input.length > 200_000) {
        res.status(400).json({ error: 'Input is too large (max 200 KB).' });
        return;
      }

      const rawLines = input.split(/\r?\n/).filter((l: string) => l.trim().length > 0);
      const results: VerifyItemResult[] = [];
      const seenPaths = new Set<string>();
      let matchedR54 = 0;
      let matchedR38Only = 0;
      let mismatched = 0;
      let unknownPath = 0;
      let invalidLine = 0;

      for (let i = 0; i < rawLines.length; i++) {
        const line = rawLines[i].trim();
        const m = line.match(/^([0-9a-fA-F]{64})\s+\*?(\S+)$/);
        if (!m) {
          invalidLine++;
          results.push({
            lineNumber: i + 1,
            rawLine: line,
            path: null,
            hash: null,
            status: 'invalid_line',
            expectedR54: null,
            expectedR38: null,
          });
          continue;
        }

        const hash = m[1].toLowerCase();
        let filePath = m[2];
        if (!filePath.startsWith('/')) filePath = `/${filePath}`;
        seenPaths.add(filePath);

        const expectedR54 = cache.manifestR54.get(filePath) ?? null;
        const expectedR38 = cache.manifestR38.get(filePath) ?? null;

        if (!expectedR54 && !expectedR38) {
          unknownPath++;
          results.push({
            lineNumber: i + 1,
            rawLine: line,
            path: filePath,
            hash,
            status: 'unknown_path',
            expectedR54: null,
            expectedR38: null,
          });
        } else if (expectedR54 === hash) {
          matchedR54++;
          results.push({
            lineNumber: i + 1,
            rawLine: line,
            path: filePath,
            hash,
            status: 'match_r54',
            expectedR54,
            expectedR38,
          });
        } else if (expectedR38 === hash) {
          matchedR38Only++;
          results.push({
            lineNumber: i + 1,
            rawLine: line,
            path: filePath,
            hash,
            status: 'match_r38_only',
            expectedR54,
            expectedR38,
          });
        } else {
          mismatched++;
          results.push({
            lineNumber: i + 1,
            rawLine: line,
            path: filePath,
            hash,
            status: 'mismatch',
            expectedR54,
            expectedR38,
          });
        }
      }

      const missingFromR54 = Array.from(cache.manifestR54.keys())
        .filter((p) => !seenPaths.has(p))
        .sort();

      const payload: VerifyResponse = {
        totalLines: rawLines.length,
        matchedR54,
        matchedR38Only,
        mismatched,
        unknownPath,
        invalidLine,
        missingFromR54,
        results,
      };
      res.json(payload);
    } catch (err) {
      console.error('Verify error:', err);
      res.status(500).json({ error: 'Failed to verify checksums.' });
    }
  });

  app.get('/api/repo-files', async (_req, res) => {
    try {
      const fileCandidates = await Promise.all(
        REPO_TEXT_FILES.map(async (item) => {
          try {
            const fullPath = path.join(ROOT_DIR, item.path);
            const content = await fs.readFile(fullPath, 'utf-8');
            return {
              path: item.path,
              category: item.category,
              description: item.description,
              sizeBytes: Buffer.byteLength(content, 'utf-8'),
              content,
            } satisfies RepoFileEntry;
          } catch (err) {
            if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
              return null;
            }
            throw err;
          }
        }),
      );
      const files: RepoFileEntry[] = fileCandidates.filter(
        (item): item is RepoFileEntry => item !== null,
      );
      res.json({ files });
    } catch (err) {
      console.error('Repo files error:', err);
      res.status(500).json({ error: 'Gagal memuat file repositori.' });
    }
  });

  app.get('/api/download/:file', async (req, res) => {
    const fileName = req.params.file;
    const meta = ALLOWED_DOWNLOADS[fileName];
    if (!meta) {
      res.status(404).json({ error: 'Requested file is not available for download.' });
      return;
    }
    try {
      const fullPath = path.join(ROOT_DIR, meta.diskPath);
      const data = await fs.readFile(fullPath);
      res.setHeader('Content-Type', meta.mime);
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.send(data);
    } catch {
      res.status(404).json({ error: 'File could not be read.' });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Advan X1 Payload Inspector listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
