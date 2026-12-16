# Icon and font licences

| Folder | Source | Licence |
|---|---|---|
| `generic/` | [Lucide](https://lucide.dev) | ISC, see `generic/LICENSE-lucide.txt` |
| `brands/` | [Simple Icons](https://simpleicons.org) | CC0 1.0, see `brands/LICENSE-simple-icons.md`. Logos are trademarks of their owners; see `brands/DISCLAIMER-simple-icons.md` |
| `cloud/` (not in git) | AWS, Google Cloud, Microsoft Azure, Kubernetes | Downloaded by `scripts/fetch-cloud-icons.mjs` from the vendor. Vendor terms apply; each folder gets a `TERMS.md` |
| `../fonts/` | Inter, Architects Daughter, Patrick Hand, JetBrains Mono (Google Fonts) | SIL Open Font License 1.1, see `OFL-*.txt` |

To add brand logos: copy SVGs from the `simple-icons` npm package into `brands/`, add their title and hex colour to
`brands/brands.json`, then run `node scripts/build-icon-manifest.mjs`.
