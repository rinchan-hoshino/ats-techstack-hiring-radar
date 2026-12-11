import json, os, urllib.request

req = urllib.request.Request(
    "https://api.apify.com/v2/acts/rinchan-hoshino~ats-techstack-hiring-radar/run-sync-get-dataset-items",
    data=json.dumps({
        "targets": ["greenhouse:cloudflare", "ashby:linear"],
        "keywordFilter": "rust",
        "remoteOnly": False,
        "maxItemsPerCompany": 10,
        "maxTotalItems": 20,
        "failOnEmpty": True,
    }).encode(),
    headers={"Authorization": f"Bearer {os.environ['APIFY_TOKEN']}", "Content-Type": "application/json"},
)
with urllib.request.urlopen(req, timeout=120) as res:
    print(json.dumps(json.loads(res.read()), indent=2))
