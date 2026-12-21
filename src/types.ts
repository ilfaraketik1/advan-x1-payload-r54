export type DiffStatus = 'unchanged' | 'modified' | 'added' | 'removed';

export type DirGroup =
  | 'egl/mt6789'
  | 'egl'
  | 'hw/mt6789'
  | 'mt6789'
  | 'lib64';

export type LibCategory =
  | 'Mali Driver'
  | 'Gralloc & Mapper'
  | 'HAL & NDK'
  | 'MediaTek Platform'
  | 'Support Library';

export interface FileContextMatch {
  lineNumber: number;
  pattern: string;
  context: string;
  securityType: string;
  isNewInR54: boolean;
}

export interface ManifestEntryDiff {
  path: string;
  fileName: string;
  dirGroup: DirGroup;
  category: LibCategory;
  status: DiffStatus;
  hashR38: string | null;
  hashR54: string | null;
  matchedContextR54: FileContextMatch | null;
  matchedContextR38: FileContextMatch | null;
}

export interface ManifestSummary {
  totalUnique: number;
  countR38: number;
  countR54: number;
  unchanged: number;
  modified: number;
  added: number;
  removed: number;
}

export interface ArchiveFileEntry {
  name: string;
  sizeR38: number | null;
  sizeR54: number | null;
  sha256R38: string | null;
  sha256R54: string | null;
  status: DiffStatus;
  isBinary: boolean;
  addedLines: number;
  removedLines: number;
}

export interface DiffLine {
  type: 'context' | 'add' | 'remove' | 'header';
  content: string;
  oldLine: number | null;
  newLine: number | null;
}

export interface ArchiveFileDiff {
  name: string;
  addedLines: number;
  removedLines: number;
  lines: DiffLine[];
}

export interface PolicyMetadata {
  platSepolicyVers: string;
  genfsLabelsVersion: string;
  platMappingSha256: string;
  productMappingSha256: string;
  systemExtMappingSha256: string;
}

export interface DownloadableFile {
  name: string;
  sizeBytes: number;
  description: string;
  kind: 'manifest' | 'selinux' | 'docs';
}

export interface OverviewResponse {
  title: string;
  subtitle: string;
  firmware: string;
  kernel: string;
  kbase: string;
  gpu: string;
  readmeRaw: string;
  manifestSummary: ManifestSummary;
  keyChanges: ManifestEntryDiff[];
  selinuxSummary: {
    fileCount: number;
    diffFileCount: number;
    totalBytesR38: number;
    totalBytesR54: number;
    addedContextRules: number;
    policy: PolicyMetadata;
  };
  downloads: DownloadableFile[];
}

export interface ManifestDiffResponse {
  summary: ManifestSummary;
  entries: ManifestEntryDiff[];
}

export interface SelinuxOverviewResponse {
  policy: PolicyMetadata;
  files: ArchiveFileEntry[];
  diffs: ArchiveFileDiff[];
}

export interface SelinuxContextRule {
  lineNumber: number;
  pattern: string;
  context: string;
  securityType: string;
  fileTypeFlag: string | null;
  isNewInR54: boolean;
  comment: string | null;
}

export interface SelinuxContextsResponse {
  archive: 'r38' | 'r54';
  totalRules: number;
  filteredCount: number;
  securityTypes: { name: string; count: number }[];
  rules: SelinuxContextRule[];
}

export interface SelinuxFileViewResponse {
  archive: 'r38' | 'r54';
  name: string;
  sizeBytes: number;
  totalLines: number;
  matchedLines: number;
  truncated: boolean;
  isBinary: boolean;
  lines: { num: number; text: string }[];
}

export type VerifyResultStatus =
  | 'match_r54'
  | 'match_r38_only'
  | 'mismatch'
  | 'unknown_path'
  | 'invalid_line';

export interface VerifyItemResult {
  lineNumber: number;
  rawLine: string;
  path: string | null;
  hash: string | null;
  status: VerifyResultStatus;
  expectedR54: string | null;
  expectedR38: string | null;
}

export interface VerifyResponse {
  totalLines: number;
  matchedR54: number;
  matchedR38Only: number;
  mismatched: number;
  unknownPath: number;
  invalidLine: number;
  missingFromR54: string[];
  results: VerifyItemResult[];
}

export type RepoFileCategory = 'Workflow' | 'Skrip' | 'Dokumen' | 'Meta' | 'Manifest';

export interface RepoFileEntry {
  path: string;
  category: RepoFileCategory;
  description: string;
  sizeBytes: number;
  content: string;
}

