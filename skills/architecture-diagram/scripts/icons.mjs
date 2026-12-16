#!/usr/bin/env node
/**
 * Find icon names for a diagram spec.
 *
 *   node scripts/icons.mjs search <word> [more words]   ranked matches, e.g. "search kafka", "search load balancer"
 *   node scripts/icons.mjs list [set]                   all names in a set: generic, brands, aws, gcp, azure, oci, k8s
 *   node scripts/icons.mjs sets                         installed sets and counts
 *   node scripts/icons.mjs fetch <name> [--pick <set:icon>] [--as <name>] [--list]
 *       no local match? download an open-licensed icon from Iconify (needs internet).
 *       Saves to assets/icons/custom/ and prints the name to use, e.g. "custom:slack".
 */
import { loadManifest, searchIcons, reloadManifest, resolveKey } from './lib/icons.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const m = loadManifest();
if (cmd === 'search' && rest.length) {
  for (const word of [rest.join('-'), ...(rest.length > 1 ? rest : [])]) {
    const hits = searchIcons(word, 10);
    console.log(`${word}: ${hits.length ? hits.map((h) => `${h.key} (${h.title})`).join(', ') : 'no match'}`);
  }
} else if (cmd === 'list') {
  const set = rest[0];
  const keys = Object.keys(m.icons).filter((k) => !set || k.startsWith(set + ':'));
  console.log(keys.join('\n'));
} else if (cmd === 'sets') {
  const counts = {};
  for (const k of Object.keys(m.icons)) { const s = k.split(':')[0]; counts[s] = (counts[s] || 0) + 1; }
  for (const [s, c] of Object.entries(counts)) console.log(`${s}: ${c}`);
  const missing = ['aws', 'gcp', 'azure', 'oci', 'k8s'].filter((p) => !counts[p]);
  const auto = missing.filter((p) => p !== 'oci');
  if (auto.length) console.log(`Not installed: ${auto.join(', ')}. Run: node scripts/fetch-cloud-icons.mjs ${auto.join(' ')}`);
  if (missing.includes('oci')) console.log('OCI has no SVG pack; import your own with: node scripts/fetch-cloud-icons.mjs oci --from <folder>');
} else if (cmd === 'fetch' && rest.length) {
  const { searchIconify, fetchIcon } = await import('./lib/iconify.mjs');
  const opt = { words: [] };
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--pick') opt.pick = rest[++i];
    else if (rest[i] === '--as') opt.as = rest[++i];
    else if (rest[i] === '--list') opt.list = true;
    else opt.words.push(rest[i]);
  }
  const query = opt.words.join(' ');
  const local = resolveKey(query);
  if (local && !opt.pick && !opt.list) {
    console.log(`Already available: ${local}. Use it, or pass --pick to download another.`);
    process.exit(0);
  }
  let cands;
  try { cands = await searchIconify(opt.pick ? opt.pick.split(':')[1] : query, 10); }
  catch (e) {
    console.error(`Iconify search failed (${e.message}). Offline? Use a generic icon instead: node scripts/icons.mjs search <word>`);
    process.exit(2);
  }
  if (opt.pick) {
    const c = cands.find((x) => x.id === opt.pick);
    if (!c) { console.error(`${opt.pick} not found among open-licensed results. Candidates: ${cands.map((x) => x.id).join(', ')}`); process.exit(1); }
    cands = [c];
  }
  if (!cands.length) { console.error(`No open-licensed icon found for "${query}". Use a generic icon, or leave the monogram.`); process.exit(1); }
  if (opt.list) {
    for (const c of cands) console.log(`${c.id}  (${c.setName}, ${c.license})  preview: https://api.iconify.design/${c.prefix}/${c.name}.svg`);
    process.exit(0);
  }
  const best = cands[0];
  const res = await fetchIcon(best, opt.as || (opt.pick ? undefined : query));
  reloadManifest();
  console.log(`Saved ${best.id} (${best.setName}, ${best.license}) as "${res.key}".`);
  console.log(`Use in the spec: "icon": "${res.key}". Check it in the rendered PNG.`);
  if (cands.length > 1) console.log(`Not right? Alternatives: ${cands.slice(1, 6).map((c) => c.id).join(', ')}  (re-run with --pick <id>)`);
} else {
  console.log('Usage: node scripts/icons.mjs search <word> | list [set] | sets | fetch <name> [--pick set:icon] [--as name] [--list]');
  process.exit(1);
}
