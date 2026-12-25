// node test/run-match.mjs [Spiele] – alle Teile laufen parallel; Teil@2 spielt auf Platz 2, CUP=1 LV=3–8 wählt Turniergegner samt Platz und Wetter
import { build } from 'rolldown'; import { spawn } from 'child_process';
await build({ input: 'test/match.ts', platform: 'node', output: { file: 'dist/test-match.mjs' }, logLevel: 'warn' });
const codes = await Promise.all((process.argv[3]?.split(',') ?? ['ki', 'mensch', 'turnier', 'flanke', 'tricks', 'trickser']).map(p => new Promise(r => spawn('node', ['dist/test-match.mjs', process.argv[2] ?? '6', p], { stdio: 'inherit' }).on('exit', r))));
process.exit(codes.some(c => c) ? 1 : 0);
