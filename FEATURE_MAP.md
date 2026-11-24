# Feature Map — `apify-ats-jobs`

| Module | Responsibility | Key Exports |
| --- | --- | --- |
| `src/schema.ts` | Strict Zod input/output schemas & TypeScript types | `ActorInputSchema`, `JobPostingSchema`, `CompensationSchema`, `RunSummary` |
| `src/resolver.ts` | URL/shorthand parsing & concurrent 4-ATS auto-detection probe | `parseTargetInput`, `resolveTarget` |
| `src/signals.ts` | Word-boundary tech-stack signal dictionary, salary regex parser, HTML-to-text, workplace inference | `extractTechStackSignals`, `extractCompensationFromText`, `htmlToPlainText`, `inferWorkplaceType` |
| `src/ats/greenhouse.ts` | Greenhouse public JSON API fetcher & normalizer | `fetchGreenhouseJobs`, `parseGreenhouseJobs` |
| `src/ats/lever.ts` | Lever public JSON API fetcher & normalizer | `fetchLeverJobs`, `parseLeverJobs` |
| `src/ats/ashby.ts` | Ashby public posting API fetcher & normalizer | `fetchAshbyJobs`, `parseAshbyJobs` |
| `src/ats/workable.ts` | Workable v1 widget fetcher (with v3 POST fallback) & normalizer | `fetchWorkableJobs`, `parseWorkableV1Jobs`, `parseWorkableV3Jobs` |
| `src/ats/index.ts` | Unified ATS dispatcher | `fetchAtsJobs` |
| `src/filters.ts` | Keyword, remoteOnly, and department filtering | `filterJobPostings` |
| `src/main.ts` | Apify Actor entrypoint, dataset push, `RUN_SUMMARY` KV output, `failOnEmpty` guard | — |
