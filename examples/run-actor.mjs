const res = await fetch(
  "https://api.apify.com/v2/acts/rinchan-hoshino~ats-techstack-hiring-radar/run-sync-get-dataset-items",
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.APIFY_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      targets: ["greenhouse:cloudflare", "ashby:linear"],
      keywordFilter: "rust",
      remoteOnly: false,
      maxItemsPerCompany: 10,
      maxTotalItems: 20,
      failOnEmpty: true,
    }),
  },
);
if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
console.log(JSON.stringify(await res.json(), null, 2));
