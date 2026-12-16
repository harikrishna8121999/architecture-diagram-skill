#!/usr/bin/env node
// Renders every spec in examples/ to examples/out/ (all formats), and the README gallery to docs/gallery/.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const render = path.join(root, 'skills', 'architecture-diagrams', 'scripts', 'render.mjs');
const run = (args) => execFileSync(process.execPath, [render, ...args], { stdio: 'inherit' });

const specs = fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.json'));
for (const s of specs) run([path.join(root, 'examples', s), '--format', 'all', '--out', path.join(root, 'examples', 'out')]);

if (process.argv.includes('--gallery')) {
  const g = path.join(root, 'docs', 'gallery');
  run([path.join(root, 'examples', 'rag-chatbot.json'), '--theme', 'all', '--format', 'png', '--scale', '1.5', '--out', g]);
  for (const s of ['how-it-works', 'aws-serverless', 'k8s-microservices', 'event-driven', 'gcp-data-pipeline', 'aws-web-app']) {
    run([path.join(root, 'examples', s + '.json'), '--format', 'png', '--scale', '1.5', '--out', g]);
  }
}
