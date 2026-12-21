import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..');

function collectFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(full));
    } else if (/\.(ts|css|html|md|py)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('Compliance & copy guardrails', () => {
  const files = [
    ...collectFiles(path.join(ROOT, 'src')),
    ...collectFiles(path.join(ROOT, 'pipeline')),
    ...collectFiles(path.join(ROOT, 'docs')),
    path.join(ROOT, 'index.html'),
    path.join(ROOT, 'README.md'),
  ].filter((f) => fs.existsSync(f));

  it('contains zero em-dashes in source, pipeline, HTML, README, or docs', () => {
    const offenders: string[] = [];
    for (const file of files) {
      if (fs.readFileSync(file, 'utf8').includes('\u2014')) {
        offenders.push(path.relative(ROOT, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  it('bundles zero raw GRID files inside src/', () => {
    const bad = collectFiles(path.join(ROOT, 'src')).filter((f) => /\.(zst|jsonl)$/i.test(f));
    expect(bad).toEqual([]);
  });
});
