#!/usr/bin/env node
// Rebuilds assets/icons/manifest.json from the bundled icon folders.
// Cloud packs keep their own manifest in assets/icons/cloud/<provider>/manifest.json
// (written by fetch-cloud-icons.mjs) and are merged at load time.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICONS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'icons');

// Short names people type -> manifest key.
const ALIASES = {
  // brands
  pg: 'brands:postgresql', postgres: 'brands:postgresql', mongo: 'brands:mongodb',
  kafka: 'brands:apachekafka', k8s: 'brands:kubernetes', node: 'brands:nodedotjs', nodejs: 'brands:nodedotjs',
  nextjs: 'brands:nextdotjs', next: 'brands:nextdotjs', vue: 'brands:vuedotjs', java: 'brands:openjdk',
  golang: 'brands:go', gcp: 'brands:googlecloud', 'google-cloud': 'brands:googlecloud',
  spark: 'brands:apachespark', airflow: 'brands:apacheairflow', flink: 'brands:apacheflink',
  cassandra: 'brands:apachecassandra', elastic: 'brands:elasticsearch', es: 'brands:elasticsearch',
  'github-actions': 'brands:githubactions', traefik: 'brands:traefikproxy', envoy: 'brands:envoyproxy',
  gemini: 'brands:googlegemini', hf: 'brands:huggingface', cockroachdb: 'brands:cockroachlabs',
  socketio: 'brands:socketdotio', tailwind: 'brands:tailwindcss', ts: 'brands:typescript', js: 'brands:javascript',
  'spring-boot': 'brands:springboot', 'hashicorp-vault': 'brands:vault', otel: 'brands:opentelemetry',
  // generic concepts
  client: 'generic:laptop', browser: 'generic:app-window', web: 'generic:app-window', frontend: 'generic:app-window',
  mobile: 'generic:smartphone', phone: 'generic:smartphone', desktop: 'generic:monitor',
  db: 'generic:database', sql: 'generic:database', 'vector-db': 'generic:database-zap', vectordb: 'generic:database-zap',
  cache: 'generic:zap', queue: 'generic:list-ordered', 'message-queue': 'generic:list-ordered',
  stream: 'generic:activity', 'event-bus': 'generic:radio', pubsub: 'generic:radio', topic: 'generic:radio',
  storage: 'generic:hard-drive', disk: 'generic:hard-drive', bucket: 'generic:archive', 'object-storage': 'generic:archive',
  'load-balancer': 'generic:split', lb: 'generic:split', gateway: 'generic:router', 'api-gateway': 'generic:router',
  api: 'generic:webhook', service: 'generic:box', microservice: 'generic:box', services: 'generic:boxes',
  cdn: 'generic:globe', dns: 'generic:globe-lock', internet: 'generic:earth',
  auth: 'generic:key-round', identity: 'generic:fingerprint', secret: 'generic:key', secrets: 'generic:key',
  firewall: 'generic:shield', waf: 'generic:shield-check', security: 'generic:shield',
  worker: 'generic:cog', job: 'generic:cog', cron: 'generic:clock', scheduler: 'generic:calendar',
  function: 'generic:zap', lambda: 'generic:zap', serverless: 'generic:zap',
  vm: 'generic:server', host: 'generic:server', cluster: 'generic:boxes',
  llm: 'generic:brain', model: 'generic:brain', ml: 'generic:brain', ai: 'generic:sparkles', agent: 'generic:bot',
  email: 'generic:mail', notification: 'generic:bell', notifications: 'generic:bell', chat: 'generic:message-square',
  analytics: 'generic:chart-line', metrics: 'generic:chart-line', monitoring: 'generic:activity', logs: 'generic:file-text',
  logging: 'generic:file-text', dashboard: 'generic:layout-dashboard', payment: 'generic:credit-card', payments: 'generic:credit-card',
  admin: 'generic:user-cog', team: 'generic:users', customer: 'generic:user', iot: 'generic:cpu', device: 'generic:cpu',
  'data-warehouse': 'generic:warehouse', 'data-lake': 'generic:database', etl: 'generic:workflow', pipeline: 'generic:workflow',
  search: 'generic:search', cli: 'generic:terminal', repo: 'generic:git-branch', ci: 'generic:rocket', deploy: 'generic:rocket',
};

const titleCase = (s) => s.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

export function buildManifest() {
  const icons = {};
  for (const f of fs.readdirSync(path.join(ICONS, 'generic')).filter((f) => f.endsWith('.svg')).sort()) {
    const id = f.slice(0, -4);
    icons['generic:' + id] = { file: 'generic/' + f, title: titleCase(id), set: 'generic', tint: 'stroke' };
  }
  const meta = JSON.parse(fs.readFileSync(path.join(ICONS, 'brands', 'brands.json'), 'utf8'));
  for (const f of fs.readdirSync(path.join(ICONS, 'brands')).filter((f) => f.endsWith('.svg')).sort()) {
    const id = f.slice(0, -4);
    const m = meta[id] || {};
    icons['brands:' + id] = { file: 'brands/' + f, title: m.title || id, set: 'brands', tint: 'fill', color: m.hex || '#111827' };
  }
  for (const [alias, key] of Object.entries(ALIASES)) {
    if (!icons[key]) throw new Error(`alias ${alias} points to missing icon ${key}`);
  }
  return { version: 1, icons, aliases: ALIASES };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const m = buildManifest();
  fs.writeFileSync(path.join(ICONS, 'manifest.json'), JSON.stringify(m, null, 1) + '\n');
  console.log(`manifest.json: ${Object.keys(m.icons).length} icons, ${Object.keys(m.aliases).length} aliases`);
}
