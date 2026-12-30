import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const changelog = fs.readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');

test('package version follows semantic versioning', () => {
  assert.match(pkg.version, /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/);
  assert.equal(pkg.name, 'allprompt-studio');
});

test('the current package version has a changelog entry', () => {
  assert.ok(changelog.includes(`## [${pkg.version}]`), `CHANGELOG.md must contain ## [${pkg.version}]`);
});

test('the changelog documents the initial 1.0.0 release', () => {
  assert.match(changelog, /## \[1\.0\.0\]/);
  assert.match(changelog, /## \[1\.1\.0\]/);
});
