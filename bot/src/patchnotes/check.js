// npm run patchnotes : vérifie toutes les patch notes avant de les mettre en ligne.
const { readNotes } = require('./notes');

let failed = false;
for (const { id, problems } of readNotes()) {
  if (problems.length) failed = true;
  console.log(problems.length ? `✗ ${id}\n    ${problems.join('\n    ')}` : `✓ ${id}`);
}
process.exit(failed ? 1 : 0);
