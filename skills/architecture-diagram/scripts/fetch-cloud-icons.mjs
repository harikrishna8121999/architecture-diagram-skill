#!/usr/bin/env node
/**
 * Download official cloud icon packs to assets/icons/cloud/<provider>/ and index them.
 * The packs are NOT committed to this repo: each vendor's terms allow use in diagrams,
 * but redistribution is unclear, so every user downloads them from the vendor.
 *
 *   node scripts/fetch-cloud-icons.mjs aws gcp azure k8s        download + index
 *   node scripts/fetch-cloud-icons.mjs all
 *   node scripts/fetch-cloud-icons.mjs aws --url <zip-url>       use a specific pack URL
 *   node scripts/fetch-cloud-icons.mjs oci --from <zip|folder>   index SVGs you already have (any provider name)
 *
 * After indexing, use names like "aws:ec2", "gcp:bigquery", "azure:virtual-machine", "k8s:pod".
 * Search them with: node scripts/icons.mjs search <word>
 */
import fs from 'node:fs';
import path from 'node:path';
import { ensureDeps } from './lib/deps.mjs';
import { ICONS_DIR } from './lib/paths.mjs';

ensureDeps();
const { unzipSync } = await import('fflate');

const UA = { 'User-Agent': 'Mozilla/5.0 (architecture-diagram-skill icon fetcher)' };
const slug = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function get(url) {
  const r = await fetch(url, { headers: UA, redirect: 'follow' });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
  return r;
}
async function findLink(page, re) {
  const html = await (await get(page)).text();
  const m = html.match(re);
  if (!m) throw new Error(`No download link found on ${page}. The page layout may have changed: download the pack by hand and run with --from <zip>.`);
  return m[0].startsWith('/') ? new URL(m[0], page).href : m[0];
}
async function zipFiles(source) {
  const buf = /^https?:/.test(source) ? Buffer.from(await (await get(source)).arrayBuffer()) : fs.readFileSync(source);
  return unzipSync(new Uint8Array(buf), { filter: (f) => /\.svg$/i.test(f.name) && !f.name.includes('__MACOSX') });
}
function folderFiles(dir) {
  const out = {};
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.svg$/i.test(e.name)) out[path.relative(dir, p).replace(/\\/g, '/')] = fs.readFileSync(p);
    }
  };
  walk(dir);
  return out;
}

const PROVIDERS = {
  aws: {
    page: 'https://aws.amazon.com/architecture/icons/',
    link: /https:\/\/d1\.awsstatic\.com\/[^"'\s]*Icon-package[^"'\s]*\.zip/i,
    terms: 'https://aws.amazon.com/architecture/icons/',
    pick(name) {
      let m = name.match(/Architecture-Service-Icons[^/]*\/[^/]+\/64\/Arch_(.+)_64\.svg$/);
      if (m) return { id: slug(m[1]), title: m[1].replace(/-/g, ' '), rank: 0 };
      m = name.match(/Resource-Icons[^/]*\/[^/]+\/Res_(.+)_48\.svg$/);
      if (m) return { id: slug(m[1]), title: m[1].replace(/[-_]/g, ' '), rank: 1 };
      return null;
    },
    // short name -> candidates (first one that exists wins)
    aliases: {
      ec2: ['amazon-ec2'], s3: ['amazon-simple-storage-service'], rds: ['amazon-rds'], aurora: ['amazon-aurora'],
      lambda: ['aws-lambda'], 'api-gateway': ['amazon-api-gateway'], cloudfront: ['amazon-cloudfront'],
      elb: ['elastic-load-balancing'], alb: ['elastic-load-balancing-application-load-balancer', 'elastic-load-balancing'],
      nlb: ['elastic-load-balancing-network-load-balancer', 'elastic-load-balancing'], dynamodb: ['amazon-dynamodb'],
      sqs: ['amazon-simple-queue-service'], sns: ['amazon-simple-notification-service'], eventbridge: ['amazon-eventbridge'],
      'step-functions': ['aws-step-functions'], eks: ['amazon-elastic-kubernetes-service'], ecs: ['amazon-elastic-container-service'],
      ecr: ['amazon-elastic-container-registry'], fargate: ['aws-fargate'], cognito: ['amazon-cognito'], route53: ['amazon-route-53'],
      iam: ['aws-identity-and-access-management'], kms: ['aws-key-management-service'], 'secrets-manager': ['aws-secrets-manager'],
      waf: ['aws-waf'], cloudwatch: ['amazon-cloudwatch'], elasticache: ['amazon-elasticache'], redshift: ['amazon-redshift'],
      athena: ['amazon-athena'], glue: ['aws-glue'], kinesis: ['amazon-kinesis', 'amazon-kinesis-data-streams'],
      msk: ['amazon-managed-streaming-for-apache-kafka'], bedrock: ['amazon-bedrock'], sagemaker: ['amazon-sagemaker-ai', 'amazon-sagemaker'],
      opensearch: ['amazon-opensearch-service'], efs: ['amazon-efs'], ebs: ['amazon-elastic-block-store'], vpc: ['amazon-virtual-private-cloud'],
      'nat-gateway': ['amazon-vpc-nat-gateway'], 'internet-gateway': ['amazon-vpc-internet-gateway'], appsync: ['aws-appsync'],
      amplify: ['aws-amplify'], ses: ['amazon-simple-email-service'], codepipeline: ['aws-codepipeline'], cloudtrail: ['aws-cloudtrail'],
    },
  },
  gcp: {
    zips: [
      'https://services.google.com/fh/files/misc/google-cloud-legacy-icons.zip',
      'https://services.google.com/fh/files/misc/category-icons.zip',
      'https://services.google.com/fh/files/misc/core-products-icons.zip',
    ],
    terms: 'https://cloud.google.com/icons',
    pick(name) {
      let m = name.match(/^Unique Icons\/([^/]+)\/SVG\/[^/]+\.svg$/);
      if (m) return { id: slug(m[1]), title: m[1], rank: 0 };
      m = name.match(/^Category Icons\/([^/]+)\/SVG\/[^/]+\.svg$/);
      if (m) return { id: 'category-' + slug(m[1].replace(/ _ /g, ' and ')), title: m[1].replace(/ _ /g, ' & '), rank: 1 };
      m = name.match(/^([a-z0-9_]+)\/\1\.svg$/);
      if (m) return { id: slug(m[1]), title: m[1].replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()), rank: 2 };
      return null;
    },
    aliases: {
      gke: ['gke', 'google-kubernetes-engine'], gcs: ['cloud-storage'], 'cloud-storage': ['cloud-storage'], gce: ['compute-engine'],
      'compute-engine': ['compute-engine'], 'cloud-run': ['cloud-run'], 'cloud-functions': ['cloud-functions'], pubsub: ['pubsub'],
      bigquery: ['bigquery'], bq: ['bigquery'], 'cloud-sql': ['cloud-sql'], spanner: ['cloud-spanner'], firestore: ['firestore'],
      vertex: ['vertexai'], 'vertex-ai': ['vertexai'], 'load-balancing': ['cloud-load-balancing'], 'cloud-cdn': ['cloud-cdn'],
      'cloud-armor': ['cloud-armor'], memorystore: ['memorystore'], dataflow: ['dataflow'], dataproc: ['dataproc'], 'api-gateway': ['api-gateway'],
      apigee: ['apigee'], iam: ['identity-and-access-management'], vpc: ['virtual-private-cloud'],
    },
  },
  azure: {
    page: 'https://learn.microsoft.com/en-us/azure/architecture/icons/',
    link: /https:\/\/arch-center\.azureedge\.net\/icons\/[^"'\s]+\.zip/i,
    terms: 'https://learn.microsoft.com/en-us/azure/architecture/icons/',
    pick(name) {
      const m = name.match(/Icons\/([^/]+)\/\d+-icon-service-(.+)\.svg$/);
      if (!m) return null;
      return { id: slug(m[2]), title: m[2].replace(/-/g, ' '), rank: 0 };
    },
    aliases: {
      vm: ['virtual-machine'], aks: ['kubernetes-services'], 'app-service': ['app-services'], functions: ['function-apps'],
      'sql-database': ['sql-database'], cosmosdb: ['azure-cosmos-db'], 'storage-account': ['storage-accounts'], blob: ['storage-accounts'],
      'service-bus': ['azure-service-bus'], 'event-hubs': ['event-hubs'], 'key-vault': ['key-vaults'], 'front-door': ['front-door-and-cdn-profiles'],
      'app-gateway': ['application-gateways'], 'load-balancer': ['load-balancers'], openai: ['azure-openai'], entra: ['entra-id', 'azure-active-directory'],
      vnet: ['virtual-networks'], 'api-management': ['api-management-services'], 'container-apps': ['container-apps-environments', 'worker-container-app'],
      monitor: ['monitor'], redis: ['cache-redis'],
    },
  },
  k8s: {
    tree: 'https://api.github.com/repos/kubernetes/community/git/trees/main?recursive=1',
    raw: 'https://raw.githubusercontent.com/kubernetes/community/main/',
    terms: 'https://github.com/kubernetes/community/tree/main/icons',
    pick(name) {
      const m = name.match(/^icons\/svg\/(resources|control_plane_components|infrastructure_components)\/unlabeled\/([^/]+)\.svg$/);
      if (!m) return null;
      return { id: slug(m[2]), title: m[2], rank: 0 };
    },
    aliases: {
      deployment: ['deploy'], service: ['svc'], ingress: ['ing'], namespace: ['ns'], configmap: ['cm'], statefulset: ['sts'],
      daemonset: ['ds'], persistentvolume: ['pv'], persistentvolumeclaim: ['pvc'], cronjob: ['cronjob'], hpa: ['hpa'], secret: ['secret'],
      'api-server': ['api'], 'control-plane': ['control-plane'], scheduler: ['sched'], 'controller-manager': ['c-m'],
    },
  },
  oci: {
    manualOnly: 'Oracle publishes OCI icons only as draw.io, Visio and PowerPoint toolkits (no SVG pack): https://docs.oracle.com/en-us/iaas/Content/General/Reference/graphicsfordiagrams.htm . Export the icons you need to SVG from draw.io, then run: node scripts/fetch-cloud-icons.mjs oci --from <folder>',
    terms: 'https://docs.oracle.com/en-us/iaas/Content/General/Reference/graphicsfordiagrams.htm',
  },
};

function writeProvider(provider, files, cfg, source) {
  const dir = path.join(ICONS_DIR, 'cloud', provider);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const chosen = new Map();
  for (const [name, data] of Object.entries(files)) {
    const p = cfg.pick ? cfg.pick(name) : { id: slug(path.basename(name, '.svg')), title: path.basename(name, '.svg'), rank: 0 };
    if (!p || !p.id) continue;
    const prev = chosen.get(p.id);
    if (!prev || p.rank < prev.rank) chosen.set(p.id, { ...p, data });
  }
  const icons = {};
  for (const [id, v] of chosen) {
    fs.writeFileSync(path.join(dir, id + '.svg'), v.data);
    icons[provider + ':' + id] = { file: id + '.svg', title: v.title, set: provider, tint: 'none' };
  }
  const aliases = {};
  for (const [a, cands] of Object.entries(cfg.aliases || {})) {
    const hit = cands.find((c) => icons[provider + ':' + c]);
    if (hit) aliases[provider + ':' + a] = provider + ':' + hit;
  }
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ provider, source, fetched: new Date().toISOString().slice(0, 10), icons, aliases }, null, 1));
  fs.writeFileSync(path.join(dir, 'TERMS.md'), `# ${provider} icons\n\nDownloaded from ${source} on ${new Date().toISOString().slice(0, 10)}.\nThese files belong to their owner. Use them under the vendor's terms: ${cfg.terms}\nThey are git-ignored and must not be committed or redistributed with this repo.\n`);
  return { count: Object.keys(icons).length, aliases: Object.keys(aliases).length, dir };
}

async function fetchProvider(provider, opts) {
  const cfg = PROVIDERS[provider] || { terms: '(unknown provider: check the vendor terms yourself)' };
  if (opts.from) {
    const files = fs.statSync(opts.from).isDirectory() ? folderFiles(opts.from) : await zipFiles(opts.from);
    return writeProvider(provider, files, cfg.pick ? cfg : { ...cfg, pick: null }, path.resolve(opts.from));
  }
  if (!PROVIDERS[provider]) throw new Error(`Unknown provider "${provider}". Known: ${Object.keys(PROVIDERS).join(', ')}. For others use --from <zip|folder>.`);
  if (cfg.manualOnly) throw new Error(cfg.manualOnly);
  if (cfg.tree) {
    const tree = await (await get(cfg.tree)).json();
    const names = tree.tree.map((t) => t.path).filter((p) => cfg.pick(p));
    const files = {};
    await Promise.all(names.map(async (n) => { files[n] = Buffer.from(await (await get(cfg.raw + n)).arrayBuffer()); }));
    return writeProvider(provider, files, cfg, cfg.terms);
  }
  const urls = opts.url ? [opts.url] : cfg.zips || [await findLink(cfg.page, cfg.link)];
  const files = {};
  for (const u of urls) { process.stderr.write(`Downloading ${u}\n`); Object.assign(files, await zipFiles(u)); }
  return writeProvider(provider, files, cfg, urls.join(' '));
}

const args = process.argv.slice(2);
const opts = {};
const names = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--from') opts.from = args[++i];
  else if (args[i] === '--url') opts.url = args[++i];
  else names.push(args[i]);
}
const list = names.includes('all') ? ['aws', 'gcp', 'azure', 'k8s'] : names;
if (!list.length) { console.log('Usage: node scripts/fetch-cloud-icons.mjs <aws|gcp|azure|k8s|oci|all> [--url <zip>] [--from <zip|folder>]'); process.exit(1); }
let failed = 0;
for (const p of list) {
  try {
    const r = await fetchProvider(p, opts);
    console.log(`${p}: ${r.count} icons, ${r.aliases} short names -> ${r.dir}`);
  } catch (e) {
    failed++;
    console.error(`${p}: ${e.message}`);
  }
}
process.exit(failed ? 1 : 0);
