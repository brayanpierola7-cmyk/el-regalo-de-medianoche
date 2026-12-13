const fs = require('node:fs');
const path = require('node:path');

const unlockAt = Date.parse('2026-12-25T00:00:00-04:00');
const publicFiles = ['index.html', 'style.css', 'script.js', 'favicon.svg', 'vista-previa.jpg'];

function buildPages(source, output, { now = Date.now(), letter, preview = false } = {}) {
  if (!Number.isFinite(now)) throw new Error('Hora del entorno inválida.');
  const unlocked = !preview && now >= unlockAt;
  if (unlocked) {
    let parsed;
    try { parsed = JSON.parse(letter); } catch {}
    if (parsed?.title !== 'Entre tú y yo' || !Array.isArray(parsed.paragraphs)
        || parsed.paragraphs.length === 0
        || !parsed.paragraphs.every(paragraph => typeof paragraph === 'string' && paragraph.trim())) {
      throw new Error('Configura MIDNIGHT_LETTER_JSON con la carta válida antes de desplegar a partir de medianoche.');
    }
  }

  fs.mkdirSync(output);
  for (const name of publicFiles) {
    const file = path.join(source, name);
    if (!fs.lstatSync(file).isFile()) throw new Error('Archivo público inválido.');
    fs.copyFileSync(file, path.join(output, name));
  }
  if (unlocked) fs.writeFileSync(path.join(output, 'secret-letter.json'), letter, { flag: 'wx' });
}

if (require.main === module) {
  try {
    const [, , source, output, flag] = process.argv;
    if (source === '--clock') console.log(`ready=${Date.now() >= unlockAt}`);
    else buildPages(source, output, { letter: process.env.MIDNIGHT_LETTER_JSON, preview: flag === '--preview' });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { buildPages, unlockAt };
