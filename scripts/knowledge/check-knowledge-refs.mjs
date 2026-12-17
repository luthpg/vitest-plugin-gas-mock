import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', 'generated']);

function isGitIgnored(relPath) {
  try {
    execFileSync('git', ['check-ignore', '--quiet', '--', relPath], {
      cwd: ROOT_DIR,
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

function collectMarkdownFiles(dirPath, results) {
  if (!fs.existsSync(dirPath)) return;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dirPath, entry.name);
    const relPath = path.relative(ROOT_DIR, fullPath).replace(/\\/g, '/');
    if (isGitIgnored(relPath)) continue;

    if (entry.isDirectory()) {
      collectMarkdownFiles(fullPath, results);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      results.push(fullPath);
    }
  }
}

function stripFencedCodeBlocks(content) {
  const lines = content.split(/\r?\n/);
  let fenceChar = null;
  let fenceLen = 0;

  return lines.map((line) => {
    if (fenceChar === null) {
      const openMatch = line.match(/^\s*(`{3,}|~{3,})(.*)$/);
      if (openMatch) {
        const marker = openMatch[1];
        const rest = openMatch[2];
        // CommonMark: backtick fence info strings cannot contain backticks
        if (marker[0] !== '`' || !rest.includes('`')) {
          fenceChar = marker[0];
          fenceLen = marker.length;
          return '';
        }
      }
      return line;
    }

    const closePattern = new RegExp(`^\\s*${fenceChar}{${fenceLen},}\\s*$`);
    if (closePattern.test(line)) {
      fenceChar = null;
      fenceLen = 0;
    }
    return '';
  });
}

const ROOT_PATH_PREFIXES = [
  'src/',
  'generator/',
  'tests/',
  'scripts/',
  '.ai/',
  '.github/',
  '.agents/',
  '.agent/',
];

const ROOT_EXACT_FILES = new Set([
  'AGENTS.md',
  'README.md',
  'package.json',
  'tsconfig.json',
  'build.config.ts',
  'vitest.config.ts',
  'biome.json',
]);

function checkFile(filePath, errors) {
  const relFile = path.relative(ROOT_DIR, filePath).replace(/\\/g, '/');
  const rawContent = fs.readFileSync(filePath, 'utf8');
  const lines = stripFencedCodeBlocks(rawContent);

  const rawLines = rawContent.split(/\r?\n/);
  const lineCount =
    rawLines.length > 0 && rawLines[rawLines.length - 1] === ''
      ? rawLines.length - 1
      : rawLines.length;
  if (relFile === 'AGENTS.md' && lineCount > 100) {
    errors.push(`${relFile}: exceeds 100 lines (${lineCount} lines)`);
  }
  if (relFile.startsWith('.ai/') && lineCount > 200) {
    errors.push(`${relFile}: exceeds 200 lines (${lineCount} lines)`);
  }

  lines.forEach((line, index) => {
    const lineNo = index + 1;

    // 1. Check relative Markdown links
    const linkRegex = /\[[^\]]*\]\(([^)]+)\)/g;
    for (const match of line.matchAll(linkRegex)) {
      const rawTarget = match[1].trim();
      if (
        rawTarget.startsWith('http://') ||
        rawTarget.startsWith('https://') ||
        rawTarget.startsWith('mailto:') ||
        rawTarget.startsWith('#')
      ) {
        continue;
      }
      if (rawTarget.startsWith('file://')) {
        errors.push(
          `${relFile}:${lineNo}: forbidden file:// link "${rawTarget}"`,
        );
        continue;
      }

      const cleanTarget = rawTarget.split('#')[0].split('?')[0];
      if (!cleanTarget) continue;

      const resolved = path.resolve(path.dirname(filePath), cleanTarget);
      if (!fs.existsSync(resolved)) {
        errors.push(`${relFile}:${lineNo}: broken link "${rawTarget}"`);
      }
    }

    // 2. Check inline code root-relative paths
    const codeRegex = /`([^`]+)`/g;
    for (const match of line.matchAll(codeRegex)) {
      const token = match[1].trim();
      if (
        token.includes('*') ||
        token.includes('<') ||
        token.includes('>') ||
        token.includes(' ') ||
        token.includes('{') ||
        token.includes('...') ||
        token.startsWith('dist/') ||
        token.startsWith('generated/')
      ) {
        continue;
      }

      const isRootPrefix = ROOT_PATH_PREFIXES.some((prefix) =>
        token.startsWith(prefix),
      );
      const isExactFile = ROOT_EXACT_FILES.has(token);
      if (!isRootPrefix && !isExactFile) continue;

      const cleanToken = token.replace(/\/+$/, '');
      const resolved = path.resolve(ROOT_DIR, cleanToken);
      if (!fs.existsSync(resolved)) {
        errors.push(`${relFile}:${lineNo}: missing referenced path "${token}"`);
      }
    }
  });
}

const targetFiles = [];
for (const rootDoc of ['AGENTS.md', 'GEMINI.md', 'CLAUDE.md']) {
  const full = path.join(ROOT_DIR, rootDoc);
  if (fs.existsSync(full) && !isGitIgnored(rootDoc)) {
    targetFiles.push(full);
  }
}
collectMarkdownFiles(path.join(ROOT_DIR, '.ai'), targetFiles);
collectMarkdownFiles(path.join(ROOT_DIR, '.agents', 'skills'), targetFiles);

const errors = [];
for (const filePath of targetFiles) {
  checkFile(filePath, errors);
}

if (errors.length > 0) {
  console.error('❌ Knowledge reference check failed:\n');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `✅ Knowledge reference check passed (${targetFiles.length} markdown files verified).`,
);
