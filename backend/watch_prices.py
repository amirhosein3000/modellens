"""Read-only comparison with OpenRouter's public list. No inference or price mutation."""
import json
from decimal import Decimal
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import urlopen

def changes(snapshot, live):
    by_id={model["id"]:model.get("pricing", {}) for model in live}
    for item in snapshot:
        name=item["apiId"]
        prices=by_id.get(name)
        if not prices:
            yield f"{name} missing from feed"
            continue
        for key,field in [("prompt","input"),("completion","output")]:
            raw=prices.get(key)
            if raw is None or not Decimal(raw).is_finite() or Decimal(raw)<0:
                yield f"{name} unknown {field} rate"
            elif Decimal(raw)*1000000!=Decimal(item[field]):
                yield f"{name} {field} changed from {item[field]} to {Decimal(raw)*1000000} USD / million tokens"

if __name__=="__main__":
    snapshot=json.loads(Path(__file__).with_name("openrouter.json").read_text(encoding="utf-8"))
    url="https://openrouter.ai/api/v1/models"
    with urlopen(url, timeout=30) as feed:
        live=json.load(feed,parse_float=Decimal)["data"]
    print(datetime.now(timezone.utc).isoformat(),url)
    warnings=list(changes(snapshot,live))
    for line in warnings: print(line)
    if warnings: raise SystemExit("Review the snapshot before updating prices.")
    print("All tracked token prices match.")
