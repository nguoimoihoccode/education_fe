import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const repo = join(root, '..');
const readSource = (relativePath: string) =>
  readFileSync(join(repo, relativePath), 'utf8');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

test('the /unauthorized route renders the access-denied page, not the marketing ComingSoon page (BUG-QT-S2)', () => {
  const app = readSource('src/App.tsx');
  const page = readSource('src/pages/Unauthorized.tsx');

  assert.match(app, /const Unauthorized = lazy\(\(\) => import\('@\/pages\/Unauthorized'\)\)/);
  assert.match(app, /<Route path="\/unauthorized" element=\{<Unauthorized \/>\} \/>/);
  assert.doesNotMatch(app, /path="\/unauthorized" element=\{<ComingSoon \/>\}/);
  assert.match(page, /không có quyền truy cập trang này/i);
  assert.match(page, /to="\/"/);
});

test('app-shell pages do not paint the hardcoded dark gradient overlay that breaks the light theme (BUG-QT-S1)', () => {
  // The slate-* mirror scale flips every utility with the theme; a literal
  // #020617/#0f172a gradient stays dark in light mode and hides dark-on-light text.
  const offenders = walk(join(repo, 'src'))
    .filter((file) => /\.(tsx|ts|css)$/.test(file))
    .filter((file) => {
      const source = readFileSync(file, 'utf8');
      return source.includes('circle_at_top_left') || source.includes('#020617,#0f172a');
    })
    .map((file) => file.slice(repo.length + 1));

  assert.deepEqual(offenders, []);
  const mySchool = readSource('src/pages/student/MySchoolPage.tsx');
  assert.doesNotMatch(mySchool, /radial-gradient/);
});
