import { build } from 'rolldown'; import { execFileSync } from 'child_process';
await build({ input: 'test/match.ts', platform: 'node', output: { file: 'dist/test-match.mjs' }, logLevel: 'warn' });
execFileSync('node', ['dist/test-match.mjs', process.argv[2] ?? '6'], { stdio: 'inherit' });
