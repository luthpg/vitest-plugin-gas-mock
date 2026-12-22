import { execFileSync } from 'node:child_process';

const ROOT_DIR = process.cwd();

function parseArgs(argv) {
  let base = null;
  let ci = false;
  let strict = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--ci') {
      ci = true;
    } else if (arg === '--strict') {
      strict = true;
    } else if (arg === '--base' && i + 1 < argv.length) {
      base = argv[i + 1];
      i++;
    }
  }
  return { base, ci, strict };
}

function runGit(args) {
  try {
    return execFileSync('git', args, {
      cwd: ROOT_DIR,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    const stderr = err?.stderr ? String(err.stderr).trim() : String(err);
    console.error(`❌ Git command failed: git ${args.join(' ')}`);
    if (stderr) {
      console.error(`   ${stderr}`);
    }
    process.exit(1);
  }
}

function collectChangedFiles(base, ci) {
  const files = new Set();

  if (ci && !base) {
    console.error(
      '❌ Doc-Sync gate error: --ci mode requires --base <ref> to verify committed changes.',
    );
    process.exit(1);
  }

  if (base) {
    const diffOut = runGit([
      'diff',
      '--name-only',
      '--no-renames',
      `${base}...HEAD`,
    ]);
    for (const line of diffOut.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed) files.add(trimmed);
    }
  }

  // In CI mode, evaluate only committed changes in the target range so working tree artifacts cannot spoof sync.
  if (!ci) {
    const statusOut = runGit(['status', '--porcelain', '-uall']);
    for (const line of statusOut.split(/\r?\n/)) {
      if (line.length < 4) continue;
      const filePath = line.slice(3).trim();
      if (filePath) {
        const normalized = filePath.includes(' -> ')
          ? filePath.split(' -> ')[1].trim()
          : filePath;
        files.add(normalized);
      }
    }
  }

  return [...files];
}

const RULES = [
  {
    name: 'Public API / Package Entry',
    severity: 'REQUIRED',
    match: (file) =>
      [
        'src/index.ts',
        'src/plugin.ts',
        'src/setup.ts',
        'src/runtime/helpers.ts',
        'src/runtime/types.ts',
        'package.json',
      ].includes(file),
    docs: ['README.md', '.ai/api-contract.md', '.ai/invariants.md'],
  },
  {
    name: 'Build / Type / Tooling Config',
    severity: 'REQUIRED',
    match: (file) =>
      /^tsconfig.*\.json$/.test(file) ||
      ['tsdown.config.ts', 'vitest.config.ts', 'biome.json'].includes(file),
    docs: ['.ai/invariants.md', '.ai/pitfalls/packaging-and-types.md'],
  },
  {
    name: 'CI / Release Workflows',
    severity: 'REQUIRED',
    match: (file) => /^\.github\/workflows\/.*\.ya?ml$/.test(file),
    docs: ['.ai/pitfalls/workflow-ci.md'],
  },
  {
    name: 'Core Implementation / Generator',
    severity: 'RECOMMENDED',
    match: (file) => file.startsWith('src/') || file.startsWith('generator/'),
    docs: ['.ai/architecture.md'],
  },
  {
    name: 'Tests',
    severity: 'CHECK_IF_SPEC_CHANGED',
    match: (file) => file.startsWith('tests/'),
    docs: ['.ai/testing.md'],
  },
];

const { base, ci, strict } = parseArgs(process.argv.slice(2));
const changedFiles = collectChangedFiles(base, ci);

if (changedFiles.length === 0) {
  console.log('✅ Doc-Sync check passed (no changed files detected).');
  process.exit(0);
}

const changedSet = new Set(changedFiles);
let hasRequiredFailure = false;

console.log(`🔍 Doc-Sync check (${changedFiles.length} changed file(s)):\n`);

for (const rule of RULES) {
  const matchedSources = changedFiles.filter((f) => rule.match(f));
  if (matchedSources.length === 0) continue;

  const syncedDocs = rule.docs.filter((doc) => changedSet.has(doc));
  const ok = syncedDocs.length > 0;

  if (ok) {
    console.log(
      `  ✅ [${rule.severity}] ${rule.name}: synced (${syncedDocs.join(', ')})`,
    );
  } else {
    const icon = rule.severity === 'REQUIRED' ? '❌' : '⚠️';
    console.log(`  ${icon} [${rule.severity}] ${rule.name}`);
    console.log(`     Changed: ${matchedSources.join(', ')}`);
    console.log(`     Update at least one of: ${rule.docs.join(', ')}`);
    if (rule.severity === 'REQUIRED') {
      hasRequiredFailure = true;
    }
  }
}

if (hasRequiredFailure && (ci || strict)) {
  const mode = ci ? 'CI mode' : 'strict mode';
  console.error(
    `\n❌ Doc-Sync gate failed in ${mode}: required documentation updates are missing.`,
  );
  process.exit(1);
}

if (hasRequiredFailure) {
  console.log(
    '\n⚠️  Doc-Sync warning: required documentation updates are pending (will fail in --strict / --ci mode).',
  );
} else {
  console.log('\n✅ Doc-Sync check passed.');
}
