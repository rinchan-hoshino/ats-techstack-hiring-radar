#!/usr/bin/env bash
set -euo pipefail
: "${APIFY_TOKEN:?Set APIFY_TOKEN in your environment}"

curl -sS -X POST \
  "https://api.apify.com/v2/acts/rinchan-hoshino~ats-techstack-hiring-radar/run-sync-get-dataset-items" \
  -H "Authorization: Bearer ${APIFY_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"targets":["greenhouse:cloudflare","ashby:linear"],"keywordFilter":"rust","remoteOnly":false,"maxItemsPerCompany":10,"maxTotalItems":20,"failOnEmpty":true}'
