# B2B Multi-ATS Hiring & Tech-Stack Signal Aggregator

Zero-login, high-speed Apify Actor that aggregates structured job postings, normalized compensation bands, and deterministic B2B tech-stack signals from the four dominant public corporate ATS platforms:

- **Greenhouse** (`boards-api.greenhouse.io`)
- **Lever** (`api.lever.co`)
- **Ashby** (`api.ashbyhq.com`)
- **Workable** (`apply.workable.com`, v1 widget + v3 fallback)

## Key Capabilities

1. **Smart Target Resolution (`src/resolver.ts`)**
   - Accepts raw ATS URLs (`https://boards.greenhouse.io/stripe`, `https://jobs.ashbyhq.com/linear`, `https://jobs.lever.co/plaid`, `https://apply.workable.com/workable/`), shorthand (`greenhouse:stripe`), `{ platform, slug }` objects, or bare company slugs (`"linear"`).
   - Bare slugs or `platform: "auto"` concurrently probe all 4 public ATS APIs with fast timeouts and prefer active boards with open roles.
2. **Unified Zod-Validated Schema (`src/schema.ts`)**
   - Normalizes `id`, `platform`, `companySlug`, `title`, `department`, `team`, `location`, `workplaceType` (`remote | hybrid | onsite | unknown`), `employmentType`, `compensation`, `techStackSignals`, `publishedAt`, `applyUrl`, and `descriptionText`.
3. **Word-Boundary Tech-Stack Signal Extraction (`src/signals.ts`)**
   - Matches ~75 B2B engineering, cloud, data, AI/ML, and GTM signals (`Rust`, `Go`, `TypeScript`, `Python`, `Kubernetes`, `Terraform`, `Snowflake`, `Databricks`, `PyTorch`, `CUDA`, etc.) with strict lookaround boundaries so `"Go"` never matches `"Google"` or `"Good"`.
4. **Compensation Normalization**
   - Extracts structured salary bands from Ashby (`summaryComponents`) and Lever (`salaryRange`), with a regex salary parser fallback on plain-text job descriptions.
5. **Filtering & Fail-Fast Health Check**
   - Supports `keywordFilter`, `remoteOnly`, `departments`, `maxItemsPerCompany`, `maxTotalItems`, and `failOnEmpty` with per-target diagnostics saved to Key-Value Store `RUN_SUMMARY`.

## Local Development

```bash
npm install
npm run typecheck
npm test
npm run start:dev
```
