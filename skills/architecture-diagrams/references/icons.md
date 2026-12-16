# Icons

Contents: [Lookup](#lookup) · [Bundled sets](#bundled-sets) · [Cloud packs](#cloud-packs) · [Downloading a missing icon](#downloading-a-missing-icon) · [Your own icons](#your-own-icons)

## Lookup

Write the icon name in the spec. The renderer resolves it in this order:

1. Full key: `brands:postgresql`, `generic:database`, `aws:amazon-ec2`
2. Alias: `postgres`, `db`, `queue`, `aws:ec2`, `gcp:gcs`
3. Bare id, searched in: custom, brands, generic, aws, gcp, azure, oci, k8s

Always search first. Never guess a cloud icon id:

```bash
node scripts/icons.mjs search lambda
node scripts/icons.mjs search "load balancer"
node scripts/icons.mjs list k8s
```

## Bundled sets

| Set | Source | Licence | Count |
|---|---|---|---|
| `generic` | Lucide | ISC | 169 concepts: user, server, database, queue, cache, globe, shield, brain, bot ... |
| `brands` | Simple Icons | CC0 (trademarks belong to their owners) | 147 tech logos: postgresql, redis, apachekafka, docker, kubernetes, react, openai ... |

Useful aliases: `client browser web mobile desktop db sql vector-db cache queue stream event-bus pubsub storage bucket
lb load-balancer gateway api-gateway api service cdn dns internet auth identity secret firewall waf worker job cron
scheduler function serverless vm cluster llm model ml ai agent email notification analytics metrics monitoring logs
dashboard payment admin team customer iot data-warehouse data-lake etl pipeline search cli repo ci deploy`,
plus brand short names `pg postgres mongo kafka k8s node nextjs vue java golang gcp spark airflow elastic gemini hf`.

Simple Icons removed some logos at the owners' request (for example AWS, Azure, Oracle, Slack, OpenAI). Use the cloud
packs or a generic icon for those.

## Cloud packs

Official vendor icons are downloaded on each user's machine and never committed:

```bash
node scripts/fetch-cloud-icons.mjs aws        # ~720 service + resource icons
node scripts/fetch-cloud-icons.mjs gcp        # ~250 product + category icons
node scripts/fetch-cloud-icons.mjs azure      # ~640 service icons
node scripts/fetch-cloud-icons.mjs k8s        # ~35 Kubernetes resource icons
node scripts/fetch-cloud-icons.mjs all
```

Short names per pack (examples):

- AWS: `aws:ec2 aws:s3 aws:rds aws:aurora aws:lambda aws:api-gateway aws:cloudfront aws:alb aws:elb aws:dynamodb aws:sqs
  aws:sns aws:eventbridge aws:step-functions aws:eks aws:ecs aws:fargate aws:cognito aws:route53 aws:iam aws:kms aws:waf
  aws:cloudwatch aws:elasticache aws:redshift aws:athena aws:glue aws:kinesis aws:msk aws:bedrock aws:sagemaker aws:vpc`
- GCP: `gcp:gke gcp:gcs gcp:gce gcp:cloud-run gcp:cloud-functions gcp:pubsub gcp:bigquery gcp:cloud-sql gcp:spanner
  gcp:firestore gcp:vertex-ai gcp:load-balancing gcp:cloud-cdn gcp:memorystore gcp:dataflow gcp:apigee`
- Azure: `azure:vm azure:aks azure:app-service azure:functions azure:sql-database azure:cosmosdb azure:storage-account
  azure:service-bus azure:event-hubs azure:key-vault azure:front-door azure:app-gateway azure:openai azure:vnet`
- Kubernetes: `k8s:pod k8s:deployment k8s:service k8s:ingress k8s:namespace k8s:configmap k8s:secret k8s:statefulset
  k8s:daemonset k8s:pvc k8s:job k8s:cronjob k8s:hpa k8s:node`

Oracle (OCI) publishes icons only as draw.io, Visio and PowerPoint toolkits, with no SVG pack. Export the SVGs you
need from draw.io, then index them: `node scripts/fetch-cloud-icons.mjs oci --from ./my-oci-svgs`.

If a vendor page changes and the download link is not found, download the zip by hand and run
`node scripts/fetch-cloud-icons.mjs aws --from ./Icon-package.zip`.

## Downloading a missing icon

When nothing local matches, `icons.mjs fetch` gets one from the [Iconify](https://iconify.design) API
(about 200,000 open-source icons). It needs internet.

```bash
node scripts/icons.mjs fetch slack                   # best match, saved as custom:slack
node scripts/icons.mjs fetch "vector db" --list      # list candidates with preview URLs
node scripts/icons.mjs fetch pinecone --pick logos:pinecone-icon --as pinecone
```

How it chooses:

- Only sets with a permissive licence are used: MIT, ISC, Apache-2.0, CC0, CC-BY, BSD, Unlicense, OFL.
- Exact names win. Then full-colour brand sets (`logos`, `devicon`, `skill-icons`), then `simple-icons`,
  then general sets (`mdi`, `tabler`, `lucide` ...).
- The SVG is checked: no scripts, event handlers or `foreignObject`.
- One-colour icons (`currentColor`) are drawn in the theme colour. Colour logos keep their colours.

Files go to `assets/icons/custom/` (git-ignored) with `manifest.json` and `ATTRIBUTION.md` (source, author, licence).
If you publish a diagram that uses a CC-BY icon, credit the author from that file. Logos are trademarks of their owners.

If `fetch` says `Already available`, use the printed local name.

## Your own icons

Any folder or zip of SVGs can become a set: `node scripts/fetch-cloud-icons.mjs mycorp --from ./svgs`.
Names come from the file names (`Billing Service.svg` becomes `mycorp:billing-service`).
