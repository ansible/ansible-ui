import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const workingDirectory = process.cwd();
const repositoryRoot = existsSync(join(workingDirectory, 'framework', 'package.json'))
  ? workingDirectory
  : resolve(workingDirectory, '..');

describe('repository quality commands', () => {
  it('keeps npm test focused on Vitest and exposes the full check command', () => {
    const { scripts } = JSON.parse(readFileSync(join(repositoryRoot, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };

    expect(scripts.test).toBe('nx run-many --target=vitest');
    expect(scripts.check).toBe('nx run-many --target=vitest,prettier,tsc,eslint');
    expect(scripts.upgrade).toContain('npm run check');
    expect(scripts.upgrade).not.toContain('npm test');
  });

  it('checks clean and dev checkouts consistently while ignoring local settings', () => {
    const checkout = mkdtempSync(join(tmpdir(), 'ansible-ui-prettier-ignore-'));

    try {
      copyFileSync(join(repositoryRoot, '.prettierignore'), join(checkout, '.prettierignore'));
      copyFileSync(join(repositoryRoot, '.gitignore'), join(checkout, '.gitignore'));
      copyFileSync(join(repositoryRoot, '.prettierrc.json'), join(checkout, '.prettierrc.json'));
      writeFileSync(join(checkout, 'clean.json'), '{\n  "fixture": true\n}\n');

      const prettierExecutable = join(repositoryRoot, 'node_modules', '.bin', 'prettier');
      const runPrettier = () =>
        spawnSync(prettierExecutable, ['--check', '.'], { cwd: checkout, encoding: 'utf8' });

      expect(runPrettier().status).toBe(0);
      mkdirSync(join(checkout, '.claude'));
      writeFileSync(join(checkout, '.claude', 'settings.local.json'), '{"local":    "value"}\n');
      expect(runPrettier().status).toBe(0);

      const trackedFile = join(checkout, 'tracked.json');
      writeFileSync(trackedFile, '{"tracked":    "value"}\n');
      expect(runPrettier().status).toBe(1);
    } finally {
      rmSync(checkout, { recursive: true, force: true });
    }
  });
});
