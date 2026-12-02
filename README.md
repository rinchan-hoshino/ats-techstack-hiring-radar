# Greenhouse, Lever, Ashby & Workable Hiring Radar

Extract structured job postings, normalized compensation bands, and deterministic B2B tech-stack signals directly from public corporate ATS APIs with zero login or browser overhead:

- **Greenhouse** (`boards-api.greenhouse.io`)
- **Lever** (`api.lever.co`)
- **Ashby** (`api.ashbyhq.com`)
- **Workable** (`apply.workable.com`, v1 widget + v3 fallback)

## Quick Start

Click **Start** with the prefilled input to pull 20 structured job postings from `greenhouse:cloudflare` and `ashby:linear` in a few seconds:

```json
{
  "targets": [
    "greenhouse:cloudflare",
    "ashby:linear"
  ],
  "maxItemsPerCompany": 10,
  "maxTotalItems": 20,
  "failOnEmpty": true
}
```

## Key Capabilities

1. **Smart Target Resolution (`src/resolver.ts`)**
   - Accepts raw ATS URLs (`https://boards.greenhouse.io/cloudflare`, `https://jobs.ashbyhq.com/linear`, `https://jobs.lever.co/plaid`, `https://apply.workable.com/workable/`), shorthand (`greenhouse:cloudflare`), `{ platform, slug }` objects, or bare company slugs (`"linear"`).
   - Bare slugs or `platform: "auto"` concurrently probe all 4 public ATS APIs with fast timeouts and prefer active boards with open roles.
2. **Unified Zod-Validated Schema (`src/schema.ts`)**
   - Normalizes `id`, `platform`, `companySlug`, `title`, `department`, `team`, `location`, `workplaceType` (`remote | hybrid | onsite | unknown`), `employmentType`, `compensation`, `techStackSignals`, `publishedAt`, `applyUrl`, and `descriptionText`.
3. **Word-Boundary Tech-Stack Signal Extraction (`src/signals.ts`)**
   - Matches 60+ B2B engineering, cloud, data, AI/ML, and GTM signals (`Rust`, `Go`, `TypeScript`, `Python`, `Kubernetes`, `Terraform`, `Snowflake`, `Databricks`, `PyTorch`, `CUDA`, etc.) with strict word boundaries so `"Go"` never matches `"Google"` or `"Good"`.
4. **Compensation Normalization**
   - Extracts structured salary bands from Ashby (`summaryComponents`) and Lever (`salaryRange`), with a regex salary parser fallback on plain-text job descriptions.
5. **Filtering & Diagnostics**
   - Supports `keywordFilter`, `remoteOnly`, `departments`, `maxItemsPerCompany`, `maxTotalItems`, and `failOnEmpty`, writing per-target diagnostics to Key-Value Store `RUN_SUMMARY`.

## Local Development

```bash
npm install
npm run typecheck
npm test
npm run start:dev
```
