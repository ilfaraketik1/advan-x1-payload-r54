import type { OverviewResponse } from '../types';

export interface PayloadConfig {
  targetRevision: 'r54p1' | 'r38p1';
  deployMode: 'magisk' | 'vendor';
  artifactName: string;
  vendorSourceDir: string;
  releaseTag: string;
  releaseTitle: string;
  includeSelinux: boolean;
  includeFileContextsAdd: boolean;
  prerelease: boolean;
  selinuxContext: string;
}

export const DEFAULT_PAYLOAD_CONFIG: PayloadConfig = {
  targetRevision: 'r54p1',
  deployMode: 'magisk',
  artifactName: 'advan-x1-payload-r54p1.zip',
  vendorSourceDir: './vendor-src',
  releaseTag: 'r54p1-latest',
  releaseTitle: 'Advan X1 Mali-G57 Payload r54p1',
  includeSelinux: true,
  includeFileContextsAdd: true,
  prerelease: false,
  selinuxContext: 'u:object_r:same_process_hal_file:s0',
};

export interface ConfigIssue {
  level: 'error' | 'warning';
  message: string;
}

export function validatePayloadConfig(config: PayloadConfig): ConfigIssue[] {
  const issues: ConfigIssue[] = [];
  if (!config.artifactName.trim().endsWith('.zip')) {
    issues.push({ level: 'error', message: 'Nama arsip output harus berakhiran .zip.' });
  }
  if (!config.releaseTag.trim()) {
    issues.push({ level: 'error', message: 'Tag rilis GitHub tidak boleh kosong.' });
  }
  if (!config.vendorSourceDir.trim()) {
    issues.push({ level: 'error', message: 'Direktori sumber vendor harus diisi.' });
  }
  if (config.targetRevision === 'r54p1' && !config.includeFileContextsAdd) {
    issues.push({
      level: 'warning',
      message:
        'Revisi r54p1 memiliki 3 library baru (libmtk_mali_user.so, libr54shim.so, vendor.mediatek.hardware.graphics-V1-ndk.so) yang membutuhkan aturan file_contexts.add.',
    });
  }
  if (config.deployMode === 'vendor') {
    issues.push({
      level: 'warning',
      message:
        'Mode repack /vendor hanya cocok untuk image read-write atau rebuild erofs. Untuk perangkat dengan /vendor read-only penuh, gunakan mode Magisk / KernelSU.',
    });
  }
  if (config.selinuxContext.trim() !== 'u:object_r:same_process_hal_file:s0') {
    issues.push({
      level: 'warning',
      message:
        'Konteks SELinux berbeda dari default u:object_r:same_process_hal_file:s0. Library GPU harus dapat di-dlopen oleh aplikasi dan surfaceflinger.',
    });
  }
  return issues;
}

export function generatePackageCommand(config: PayloadConfig): string {
  const lines = [
    `export TARGET_REV="${config.targetRevision}"`,
    `export DEPLOY_MODE="${config.deployMode}"`,
    `export VENDOR_ROOT="${config.vendorSourceDir}"`,
    `export INCLUDE_SELINUX="${config.includeSelinux ? 'true' : 'false'}"`,
    `export ARTIFACT_NAME="${config.artifactName}"`,
    '',
    `# Pastikan manifest cocok sebelum mengemas`,
    `sha256sum -c advan-x1-manifest-${config.targetRevision}.txt`,
    '',
    `# Kemas payload`,
    'chmod +x scripts/package-payload.sh',
    './scripts/package-payload.sh',
    '',
    `# Hasil: out/${config.artifactName} dan out/${config.artifactName}.sha256`,
  ];
  return lines.join('\n');
}

export function generateModuleProp(config: PayloadConfig): string {
  const versionCode = config.targetRevision === 'r54p1' ? '5401' : '3801';
  return [
    `id=advan_x1_mali_${config.targetRevision}`,
    `name=Advan X1 Mali-G57 ${config.targetRevision}`,
    `version=${config.targetRevision}`,
    `versionCode=${versionCode}`,
    'author=ilfaraketik1',
    `description=Payload userspace Mali-G57 ${config.targetRevision} untuk MediaTek MT6789 (${config.deployMode === 'magisk' ? 'systemless overlay' : 'vendor layout'}).`,
  ].join('\n');
}

export function generateFileContextsAdd(config: PayloadConfig): string {
  const ctx = config.selinuxContext.trim() || 'u:object_r:same_process_hal_file:s0';
  if (config.targetRevision === 'r38p1') {
    return '# Revisi baseline r38p1 tidak menambahkan aturan companion baru di luar vendor_file_contexts stok.';
  }
  return [
    '# Mali r54p1 companions new to this vendor -- same_process_hal_file, because the GPU user-mode',
    '# stack is dlopen\'d INTO app and surfaceflinger processes. (graphics.common-V6-ndk is already',
    '# covered by the common-V[0-9]+-ndk entry above.)',
    `/vendor/lib(64)?/libmtk_mali_user\\.so                          ${ctx}`,
    `/vendor/lib(64)?/libr54shim\\.so                                ${ctx}`,
    `/vendor/lib(64)?/vendor\\.mediatek\\.hardware\\.graphics-V1-ndk\\.so ${ctx}`,
  ].join('\n');
}

export function generateMetadataJson(config: PayloadConfig, overview: OverviewResponse): string {
  const m = overview.manifestSummary;
  const s = overview.selinuxSummary;
  const obj = {
    device: 'Advan X1',
    soc: 'MediaTek MT6789',
    gpu: overview.gpu,
    kernel: overview.kernel,
    kbase_ddk: overview.kbase,
    target_revision: config.targetRevision,
    baseline_revision: 'r38p1',
    deploy_mode: config.deployMode,
    artifact_name: config.artifactName,
    release_tag: config.releaseTag,
    abi: ['arm64-v8a'],
    library_count: config.targetRevision === 'r54p1' ? m.countR54 : m.countR38,
    manifest_delta: {
      added: m.added,
      modified: m.modified,
      removed: m.removed,
      unchanged: m.unchanged,
    },
    selinux: {
      included: config.includeSelinux,
      file_contexts_add_included: config.includeFileContextsAdd,
      plat_sepolicy_vers: s.policy.platSepolicyVers,
      genfs_labels_version: s.policy.genfsLabelsVersion,
      context_label: config.selinuxContext,
    },
  };
  return JSON.stringify(obj, null, 2);
}

export function generateWorkflowDispatch(config: PayloadConfig): string {
  return [
    '# 1. Jalankan workflow paket library (verifikasi SHA-256, ELF arm64, diff SELinux & upload artifact)',
    'gh workflow run build.yml \\',
    `  -f revision="${config.targetRevision}" \\`,
    `  -f deploy_mode="${config.deployMode}" \\`,
    `  -f include_selinux="${config.includeSelinux ? 'true' : 'false'}" \\`,
    '  -f verify_elf="true" \\',
    '  -f run_selinux_diff="true"',
    '',
    '# 2. Setelah build.yml sukses, terbitkan rilis GitHub dari artifact tersebut',
    'gh workflow run publish-payload.yml \\',
    `  -f tag="${config.releaseTag}" \\`,
    `  -f title="${config.releaseTitle}" \\`,
    `  -f revision="${config.targetRevision}" \\`,
    `  -f prerelease="${config.prerelease ? 'true' : 'false'}"`,
  ].join('\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
