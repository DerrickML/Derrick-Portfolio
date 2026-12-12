const sharp = require('sharp');
const path = require('node:path');
const fs = require('node:fs');

async function build() {
    const dir = path.join(__dirname, '../public/assets/generated');
    fs.mkdirSync(dir, { recursive: true });
    for (const [source, target, width] of [
        ['bg', 'hero', 2100], ['bg', 'hero-small', 1200], ['me-0', 'portrait', 686],
        ['favicon', 'favicon', 48], ['apple-touch-icon', 'touch', 180],
    ]) {
        const image = sharp(path.join(dir, '../img', source + '.png')).resize({ width, withoutEnlargement: true });
        if (target === 'touch' || target === 'favicon') await image.png().toFile(path.join(dir, target + '.png'));
        else await image.webp({ quality: 82 }).toFile(path.join(dir, target + '.webp'));
    }
    fs.copyFileSync(require.resolve('sortablejs/Sortable.min.js'), path.join(dir, 'sortable.min.js'));
}

build().catch(error => { console.error(error.message); process.exitCode = 1; });
