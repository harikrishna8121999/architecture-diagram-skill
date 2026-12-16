# Patterns for common systems

Contents: [Three-tier web app](#three-tier-web-app) · [Microservices](#microservices) · [Event-driven](#event-driven) ·
[RAG / LLM app](#rag--llm-app) · [Data pipeline](#data-pipeline) · [Kubernetes deployment](#kubernetes-deployment) ·
[Multi-region](#multi-region)

Each pattern says how to shape the spec. Full examples are in the repo's `examples/` folder.

## Three-tier web app

- `direction: right`. Order: users -> CDN/edge -> load balancer -> app servers -> database/cache.
- Groups: `aws-cloud` > `aws-region` > `aws-vpc` > `aws-subnet-public` (LB) and `aws-subnet-private` (app, DB).
- Show replicas as 2 nodes ("App 1", "App 2"), not 5. Label DB edges "SQL", cache edges "get/set".

## Microservices

- `direction: right`. Gateway on the left, services in the middle, each service's own datastore to its right.
- Put services in one `zone` group ("Services") and data stores in another ("Data"), or one group per bounded context.
- Sync calls solid ("REST", "gRPC"). Async calls dashed through a broker node ("Kafka", "RabbitMQ").
- Over ~8 services: draw the gateway + broker + service groups only, and make one detail diagram per context.

## Event-driven

- Producer -> broker -> consumers, `direction: right`. The broker is one node with a messaging icon (`kafka`, `aws:sqs`,
  `aws:eventbridge`, `gcp:pubsub`), `kind: messaging`.
- Label edges with event names ("order.created"). All broker edges dashed.
- Consumers that write to stores: put the store right of the consumer.

## RAG / LLM app

- Two paths. Group them: "Ingestion" (sources -> chunk/embed job -> vector store) and "Query path"
  (user -> UI -> API -> retrieve -> LLM). The vector store sits between the groups.
- Number the query path with `step` 1-5. Kinds: `ai` for model, embedder, agent; `data` for stores.
- Icons: `llm`, `agent`, `vector-db`, `anthropic`, `googlegemini`, `huggingface`, `langchain`, `ollama`, `aws:bedrock`.

## Data pipeline

- `direction: right`, stages as columns: sources -> ingest -> raw storage -> transform -> warehouse -> BI/consumers.
- One group per stage, or groups per platform (e.g. `gcp-project`).
- Batch edges solid with a schedule label ("hourly"). Streaming edges dashed ("stream").

## Kubernetes deployment

- `k8s-cluster` group > one `k8s-namespace` group per namespace.
- Ingress -> Service -> Deployment (Pods) chains, `direction: right`. Stateful stores as `k8s:statefulset` or the
  managed service outside the cluster.
- Fetch icons first: `node scripts/fetch-cloud-icons.mjs k8s`. Use `k8s:ingress`, `k8s:service`, `k8s:deployment`, `k8s:pod`.

## Multi-region

- `direction: down` with one `aws-region` (or `gcp-region`) group per region side by side; global services (DNS, CDN)
  above them, outside the region groups.
- Replication edges between the regions' data stores: dashed, labelled "async replication".
