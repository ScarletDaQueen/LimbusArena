// Génère public/manifest.json : la liste des fichiers que l'écran de chargement précharge.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'public');
const SKIP = new Set(['ui/loading', 'manifest.json', 'stages', 'sounds/ost']);
const out = [];
const walk = (rel) => {
  for (const n of fs.readdirSync(path.join(root, rel))) {
    const r = rel ? `${rel}/${n}` : n;
    if (SKIP.has(r)) continue;
    const st = fs.statSync(path.join(root, r));
    if (st.isDirectory()) walk(r);
    else if (/\.(png|gif|jpe?g|webp|svg)$/i.test(n)) out.push({ u: r, t: 'img' });
    else if (/\.(mp3|ogg|wav)$/i.test(n)) out.push({ u: r, t: 'audio' });
  }
};
walk('');
fs.writeFileSync(path.join(root, 'manifest.json'), JSON.stringify(out));
console.log(`manifest : ${out.length} fichiers`);
