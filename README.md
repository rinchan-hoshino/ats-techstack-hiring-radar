# Greenhouse, Lever, Ashby & Workable Hiring Radar

[![Apify Actor](https://img.shields.io/badge/Apify_Store-ats--techstack--hiring--radar-00C853?logo=apify&logoColor=white)](https://apify.com/rinchan-hoshino/ats-techstack-hiring-radar)
[![MCP Ready](https://img.shields.io/badge/MCP-Apify_MCP_Server-4F46E5)](https://mcp.apify.com/?tools=rinchan-hoshino/ats-techstack-hiring-radar)

**Run on Apify Store:** [https://apify.com/rinchan-hoshino/ats-techstack-hiring-radar](https://apify.com/rinchan-hoshino/ats-techstack-hiring-radar)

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

## AI Agent & Apify MCP Server

Connect Claude Desktop, Cursor, Windsurf, or any MCP-compatible coding/GTM agent directly to `rinchan-hoshino/ats-techstack-hiring-radar` via the official **Apify MCP Server**.

### Option 1: Hosted Remote MCP (`mcp.apify.com`)

Add to `.cursor/mcp.json` or `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "ats-hiring-radar": {
      "url": "https://mcp.apify.com/?tools=rinchan-hoshino/ats-techstack-hiring-radar",
      "headers": {
        "Authorization": "Bearer <YOUR_APIFY_TOKEN>"
      }
    }
  }
}
```

### Option 2: Local Stdio MCP (`@apify/actors-mcp-server`)

```json
{
  "mcpServers": {
    "ats-hiring-radar": {
      "command": "npx",
      "args": [
        "-y",
        "@apify/actors-mcp-server",
        "--tools",
        "rinchan-hoshino/ats-techstack-hiring-radar"
      ],
      "env": {
        "APIFY_TOKEN": "<YOUR_APIFY_TOKEN>"
      }
    }
  }
}
```

Example agent prompt:
> *"Use `ats-techstack-hiring-radar` to scan `greenhouse:cloudflare`, `ashby:linear`, and `lever:plaid` for remote engineering roles mentioning Rust or Kubernetes, and summarize compensation bands."*

## Examples

Runnable API & MCP snippets using `APIFY_TOKEN` from your environment are in [`examples/`](./examples/):

- [`examples/run_actor.py`](./examples/run_actor.py) — Python stdlib (`urllib.request`)
- [`examples/run-actor.mjs`](./examples/run-actor.mjs) — Node.js 20+ native `fetch`
- [`examples/run-actor.sh`](./examples/run-actor.sh) — cURL
- [`examples/mcp-config.json`](./examples/mcp-config.json) — Hosted `mcp.apify.com` client config

## Local Development

```bash
npm install
npm run typecheck
npm test
npm run start:dev
```
