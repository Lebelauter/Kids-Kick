// node test/run-match.mjs [Spiele] – alle Teile laufen parallel
import { build } from 'rolldown'; import { spawn } from 'child_process';
await build({ input: 'test/match.ts', platform: 'node', output: { file: 'dist/test-match.mjs' }, logLevel: 'warn' });
const codes = await Promise.all(['ki', 'mensch', 'turnier', 'flanke'].map(p => new Promise(r => spawn('node', ['dist/test-match.mjs', process.argv[2] ?? '6', p], { stdio: 'inherit' }).on('exit', r))));
process.exit(codes.some(c => c) ? 1 : 0);
