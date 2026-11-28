import * as esbuild from 'esbuild';
import fs from 'fs';
const r = await esbuild.build({ entryPoints: ['src/main.ts'], bundle: true, minify: true, format: 'iife', write: false, loader: { '.png': 'dataurl' }, target: 'es2020' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = fs.readFileSync('index.template.html', 'utf8').replace('/*BUNDLE*/', () => js);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/chalk-court.html', html);
console.log('dist/chalk-court.html', (html.length / 1024).toFixed(0) + ' KB');

// GitHub Pages / iPad home-screen build: same page plus app meta tags, icons and an offline cache
const head = `<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Chalk Court">
<meta name="theme-color" content="#1f1628">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="icon" href="icon-192.png">
<link rel="manifest" href="manifest.webmanifest">`;
const sw = `<script>if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');</script>`;
fs.mkdirSync('dist/web', { recursive: true });
fs.writeFileSync('dist/web/index.html', html.replace('</title>', () => '</title>\n' + head).replace('</body>', () => sw + '\n</body>'));
for (const f of fs.readdirSync('web-static')) fs.copyFileSync('web-static/' + f, 'dist/web/' + f);
fs.writeFileSync('dist/web/.nojekyll', '');
console.log('dist/web ready');
