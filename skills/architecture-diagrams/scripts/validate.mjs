#!/usr/bin/env node
/** Fast check of a spec without rendering. Exit 0 = valid, 1 = errors. Usage: node scripts/validate.mjs <spec.json> */
import fs from 'node:fs';
import { validateSpec } from './lib/spec.mjs';

const file = process.argv[2];
if (!file) { console.error('Usage: node scripts/validate.mjs <spec.json>'); process.exit(1); }
let raw;
try { raw = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.error(`Invalid JSON in ${file}: ${e.message}`); process.exit(1); }
const { errors, warnings } = validateSpec(raw);
for (const e of errors) console.log('ERROR   ' + e);
for (const w of warnings) console.log('WARNING ' + w);
if (!errors.length && !warnings.length) console.log('Spec is valid.');
process.exit(errors.length ? 1 : 0);
