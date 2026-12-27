// Also accept the array written by MonoMatrix deploy/release_verify.py.
const catalog = {
  costdoc: ['造价 · Costdoc', 'Costdoc', '汇总项目资料，生成造价编制说明。', 'Turn bills of quantities and project files into editable cost reports.'],
  tickets: ['发票整理 · Tickets', 'Tickets', '识别并整理发票明细。', 'Read invoices in batches and organize expenses by project.'],
  receipt: ['回单切分 · Receipt', 'Receipt', '切分并归档银行回单。', 'Split bank receipts into separate files and name them by transaction.'],
  auditdesk: ['审计工作台 · AuditDesk', 'AuditDesk', '核对审计资料并整理工作底稿。', 'Reconcile audit records and prepare working papers locally.'],
  hirelens: ['简历筛选 · HireLens', 'HireLens', '整理简历并对照岗位要求。', 'Compare skills and experience in résumés with job requirements.'],
};

export const platforms = ['macos-arm64', 'macos-x64', 'windows-x64'];

function safeURL(value) {
  if (typeof value !== 'string' || !/^(https:\/\/|\/(?!\/))/.test(value) || /[\s\\]/.test(value)) return null;
  try {
    const url = new URL(value, 'https://zeromax.cn');
    return url.username || url.password || url.pathname === '/' ? null : value;
  } catch { return null; }
}

function artifact(file) {
  const target = file?.platform ?? file?.target;
  const platform = target === 'macos-x86_64' ? 'macos-x64' : target;
  const size = file?.size_mb ?? file?.size / 1048576;
  if (!platforms.includes(platform) || !safeURL(file.url) ||
      typeof file.filename !== 'string' || !file.filename.trim() ||
      !Number.isFinite(size) || size <= 0 || !/^[a-f0-9]{64}$/i.test(file.sha256)) return null;
  return { ...file, platform, size_mb: size };
}

export function normalize(rows) {
  if (!Array.isArray(rows)) throw new TypeError('Expected a release array');
  return Object.entries(catalog).map(([id, [name, english, tagline, summary]]) => {
    const row = rows.find(item => (item?.product_id ?? item?.product) === id);
    const legacy = row?.product === id && row.status === undefined;
    const files = legacy ? row.downloads : row?.artifacts;
    const available = (legacy || row?.status === 'available') && typeof row.version === 'string' && row.version.trim();
    return {
      id, name: row?.name || name, tagline: row?.tagline || tagline, english, summary,
      version: row?.version, date: row?.release_date,
      changelog: safeURL(row?.changelog_url ?? '/changelog/'),
      artifacts: available && Array.isArray(files) ? files.map(artifact).filter(Boolean) : [],
    };
  });
}
