// Installs the renderer's npm dependencies on first use, so the agent never has to.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { SKILL_DIR } from './paths.mjs';

export function ensureDeps() {
  const need = ['elkjs', 'roughjs', '@resvg/resvg-js', 'opentype.js', 'fflate'];
  const missing = need.filter((d) => !fs.existsSync(path.join(SKILL_DIR, 'node_modules', d)));
  if (!missing.length) return;
  process.stderr.write(`Installing renderer dependencies (${missing.join(', ')}) in ${SKILL_DIR} ...\n`);
  try {
    execSync('npm install --omit=dev --no-audit --no-fund', { cwd: SKILL_DIR, stdio: ['ignore', 'ignore', 'inherit'] });
  } catch (e) {
    process.stderr.write(`npm install failed. Run it yourself:\n  cd "${SKILL_DIR}" && npm install\n`);
    process.exit(2);
  }
}
