import { cpSync, existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTsc } from '../GameStarter/scripts/run-tsc.mjs';
import { prepareWeiyanPlaytest } from './ai/prepare-weiyan-playtest.mjs';
import { writeChapterAccess } from '../GameStarter/scripts/chapter-access-manifest.mjs';
// Development only: reuse the verified 1129 Mac package's web assets, then compile this branch.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const assets = resolve(process.argv[2] || resolve(root, '.cache/release-1129/Wuzhangyuan-Mac-Web/game/web'));
const out = resolve(root, 'GameStarter/web-demo/.build');
if (!existsSync(resolve(assets, 'index.html')) || !existsSync(resolve(assets, 'media/manifest.json'))) throw new Error('请提供 1129 Mac 包解压后的 game/web 目录');
cpSync(assets, out, { recursive: true });
runTsc(['-p', resolve(root, 'GameStarter/web-demo/tsconfig.json'), '--outDir', out], { stdio: 'inherit' });
function patch(dir) {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
        const path = resolve(dir, item.name);
        if (item.isDirectory()) patch(path);
        else if (item.name.endsWith('.js')) writeFileSync(path, readFileSync(path, 'utf8')
            .replace(/(from\s+['"])(\.[^'"]+)(['"])/g, (_, a, b, c) => `${a}${b.endsWith('.js') ? b : b + '.js'}${c}`)
            .replace(/(import\(['"])(\.[^'"]+)(['"]\))/g, (_, a, b, c) => `${a}${b.endsWith('.js') ? b : b + '.js'}${c}`));
    }
}
patch(resolve(out, 'GameStarter'));
writeFileSync(resolve(out, 'package.json'), '{"type":"module","private":true}\n');
for (const name of ['chibi.css', 'chapter-five.css']) cpSync(resolve(root, 'GameStarter/web-demo/public', name), resolve(out, name));
for (const [dir, file] of [['chibi', 'chapter-chibi.story.json'], ['jingzhou', 'chapter-five.reports.json'], ['jingzhou', 'chapter-five.story.json'], ['luofengpo', 'chapter-seven.story.json']]) cpSync(resolve(root, 'content/chapters', dir, file), resolve(out, 'story', file));
writeChapterAccess(root, out);
await prepareWeiyanPlaytest(out);
console.log('第三／五章开发试玩已构建。启动：DEMO_PORT=8913 node GameStarter/web-demo/serve.mjs');
