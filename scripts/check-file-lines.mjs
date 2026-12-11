#!/usr/bin/env node
/**
 * Automated File Modularization Guard (agent.md Rule #1: < 800 lines per file).
 *
 * Enforces:
 * 1. Every new or currently-compliant source file MUST stay <= 800 lines.
 * 2. Grandfathered legacy files in `scripts/file-line-budget-baseline.json` are
 *    ratchet-frozen: they may NEVER grow past their recorded ceiling, only shrink.
 * 3. Anti-Compression Rule: violations MUST be resolved by decomposing into
 *    Domain Sub-components / Sub-modules with Barrel/Facade exports — NEVER by
 *    compressing formatting, removing blank lines, or stripping types.
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BASELINE_PATH = path.join(ROOT, 'scripts', 'file-line-budget-baseline.json');

const ALLOWED_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.css']);
const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  '.git',
  '.aistudio',
  '.vercel',
  'public',
  'supabase',
]);

function loadBaseline() {
  if (!fs.existsSync(BASELINE_PATH)) {
    return { maxLines: 800, legacyCeilings: {} };
  }
  const raw = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));
  return {
    maxLines: Number(raw.maxLines) || 800,
    legacyCeilings:
      raw.legacyCeilings && typeof raw.legacyCeilings === 'object'
        ? raw.legacyCeilings
        : {},
  };
}

function walkSourceFiles(dir, acc = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.') && entry.name !== '.') continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walkSourceFiles(fullPath, acc);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name);
      if (ALLOWED_EXTENSIONS.has(ext)) {
        acc.push(fullPath);
      }
    }
  }
  return acc;
}

function countFileLines(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  if (content.length === 0) return 0;
  return content.replace(/\r?\n$/, '').split(/\r?\n/).length;
}

function main() {
  const { maxLines, legacyCeilings } = loadBaseline();
  const files = walkSourceFiles(ROOT);

  const newViolations = [];
  const legacyGrowthViolations = [];
  const cleanedUpLegacy = [];

  for (const absPath of files) {
    const relPath = path.relative(ROOT, absPath).split(path.sep).join('/');
    const lines = countFileLines(absPath);
    const hasLegacyCeiling = Object.prototype.hasOwnProperty.call(
      legacyCeilings,
      relPath
    );

    if (hasLegacyCeiling) {
      const ceiling = Number(legacyCeilings[relPath]);
      if (lines > ceiling) {
        legacyGrowthViolations.push({ relPath, lines, ceiling });
      } else if (lines <= maxLines) {
        cleanedUpLegacy.push({ relPath, lines, ceiling });
      }
    } else if (lines > maxLines) {
      newViolations.push({ relPath, lines, limit: maxLines });
    }
  }

  if (cleanedUpLegacy.length > 0) {
    console.log(
      `\n[file-line-guard] Nice! ${cleanedUpLegacy.length} legacy file(s) are now <= ${maxLines} lines and can be removed from scripts/file-line-budget-baseline.json:`
    );
    for (const item of cleanedUpLegacy) {
      console.log(`  - ${item.relPath}: ${item.lines} lines (was ${item.ceiling})`);
    }
  }

  const totalErrors = newViolations.length + legacyGrowthViolations.length;
  if (totalErrors === 0) {
    console.log(
      `[file-line-guard] OK — checked ${files.length} source files (limit: ${maxLines} lines, ${Object.keys(legacyCeilings).length} grandfathered legacy ceilings respected).`
    );
    process.exit(0);
  }

  console.error('\n======================================================================');
  console.error(`FILE MODULARIZATION GUARD FAILED (agent.md Rule #1: <= ${maxLines} lines)`);
  console.error('======================================================================');

  if (newViolations.length > 0) {
    console.error(`\nNew file(s) exceeding ${maxLines} lines:`);
    for (const v of newViolations) {
      console.error(
        `  ✗ ${v.relPath} — ${v.lines} lines (exceeds limit of ${v.limit} by +${v.lines - v.limit})`
      );
    }
  }

  if (legacyGrowthViolations.length > 0) {
    console.error('\nGrandfathered legacy file(s) that GREW beyond their frozen ceiling:');
    for (const v of legacyGrowthViolations) {
      console.error(
        `  ✗ ${v.relPath} — ${v.lines} lines (frozen ceiling: ${v.ceiling}, grew by +${v.lines - v.ceiling})`
      );
    }
  }

  console.error('\nREQUIRED FIX (Strict Anti-Compression Policy — see agent.md):');
  console.error('  1. DO NOT compress, minify, collapse lines, strip whitespace, or remove TypeScript types.');
  console.error('  2. DO NOT add new entries or bump ceilings in scripts/file-line-budget-baseline.json.');
  console.error('  3. DECOMPOSE the oversized file into focused Domain Sub-components / Sub-modules');
  console.error('     (recommended 150–450 lines per file) and keep a clean Barrel/Facade export');
  console.error('     so the codebase stays modular and easy to scale.');
  console.error('======================================================================\n');

  process.exit(1);
}

main();
