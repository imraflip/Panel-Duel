// Builds dist/index.html: one offline file with the font and every script inlined.
const fs = require('fs'), path = require('path');
const root = __dirname, src = (f) => fs.readFileSync(path.join(root, 'src', f), 'utf8');
const fontPath = process.env.BANGERS || path.join(root, 'assets', 'bangers-latin-400-normal.woff2');
const font = fs.readFileSync(fontPath).toString('base64');
const scripts = ['comic.js', 'rules.js', 'game.js', 'audio.js', 'main.js'].map((f) => `<script>\n${src(f)}\n</script>`).join('\n');
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Panel Duel</title>
<style>
@font-face { font-family: 'Bangers'; src: url(data:font/woff2;base64,${font}) format('woff2'); font-display: block; }
html, body { margin: 0; height: 100%; background: #0d0b10; overflow: hidden; }
canvas { display: block; position: fixed; left: 0; top: 0; width: 100vw; height: 100vh; touch-action: none; outline: none; }
.preload { position: fixed; left: -9999px; top: 0; font-family: 'Bangers'; }
</style>
</head>
<body>
<canvas id="back" aria-hidden="true"></canvas>
<canvas id="game" tabindex="0" aria-label="Panel Duel game"></canvas>
<div class="preload">PANEL DUEL</div>
${scripts}
</body>
</html>
`;
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'index.html'), html);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
