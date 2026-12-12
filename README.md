<div align="center">

<img src="assets/logo.webp" alt="Chasha Bhai — Smart Krishi, Happy Kisan" width="300">

# চাষা ভাই · Chasha Bhai

### The Bangla farm copilot that checks its own answer.

Photograph a leaf. Chasha Bhai diagnoses it, then **cross-checks the verdict against live weather and Sentinel-2 satellite health of your own field** before it tells you what to do. Bangla-first, cited, speakable, installable, and usable offline.

[![CI](https://github.com/azmalfuad/chasha-bhai/actions/workflows/ci.yml/badge.svg)](https://github.com/azmalfuad/chasha-bhai/actions/workflows/ci.yml)
![PHP](https://img.shields.io/badge/PHP-8.0%2B-777BB4?logo=php&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable%20%26%20offline-2c6a3e)
![Themes](https://img.shields.io/badge/themes-light%20%7C%20dark-a3e635?labelColor=0f1011)
![Checks](https://img.shields.io/badge/automated%20checks-184%20passing-2f8a4a)
![No framework](https://img.shields.io/badge/framework-none-lightgrey)

[**Overview**](#-overview) · [**How it works**](#-how-it-works) · [**Quick start**](#-quick-start) · [**Deploy**](#-deploy) · [**Quality**](#-quality-and-improvements) · [**Safety & privacy**](#-safety-and-privacy) · [**Honest limits**](#-honest-limits)

</div>

---

## 🌾 Overview

A Bangladeshi smallholder with a basic Android phone, a slow network and Bangla as a first language needs advice that is **fast, plain and trustworthy**. Photo-only "AI doctors" are often English-first and over-confident. Weather apps show icons, not spray windows. Chatbots invent doses and prices.

Chasha Bhai answers with three independent signals and shows its reasoning.

| | What you get | Where the data comes from |
|---|---|---|
| 📸 **Disease diagnosis** | Crop, problem, evidence, look-alike differential and an IPM-first plan, in strict structured form | Grok vision on your photo |
| 🌦️ **Farm weather** | Plain actions: safe spray windows, a 7-day irrigation balance (FAO-56), disaster risk levels | Open-Meteo, scored with BMD thresholds |
| 🛰️ **Field health** | A 0–100 *সবুজতা স্কোর* with a trend chart, compared to a neighbour ring | Sentinel-2 L2A over the field you draw |
| 💬 **কৃষি পরামর্শ** | A cited Bangla advice chat that can speak its answer | Curated knowledge base (17 documents) plus live tools |
| 🗺️ **Outbreak alerts** | An optional community map; a cell appears only at 3 or more reports | Anonymous, opt-in reports |

> **The Three-Eye Check (তিন-চোখ যাচাই)** is the core idea: the photo, the weather and the satellite each get a vote, and the verdict's trust rises or falls with their agreement.

---

## 🧭 How it works

### System at a glance

```mermaid
flowchart LR
    F(["👩‍🌾 Farmer<br/>phone or laptop"]) --> PWA["📱 PWA<br/>index.html + assets"]
    PWA -->|"photo, location, field polygon, chat"| API["🐘 PHP 8 API<br/>api/*.php"]
    API --> AI["🧠 xAI Grok<br/>vision + advice"]
    API --> WX["🌦️ Open-Meteo<br/>weather"]
    API --> SAT["🛰️ FastAPI satellite service<br/>Sentinel-2 L2A COGs"]
    API --> KB[("📚 Curated KB<br/>17 cited documents")]
    API --> DB[("🗄️ SQLite store<br/>anonymous rows only")]
    MCP["🔌 MCP server<br/>8 tools"] -. "public API only" .-> API
    SAT --> AWS[("☁️ AWS Open Data<br/>Element84 STAC")]

    classDef core fill:#e8f2eb,stroke:#2c6a3e,color:#1b1f1a;
    classDef ext fill:#fff7e6,stroke:#c4872a,color:#1b1f1a;
    class PWA,API,SAT,MCP core;
    class AI,WX,AWS ext;
```

### The Three-Eye Check

```mermaid
sequenceDiagram
    autonumber
    actor F as Farmer
    participant P as PWA
    participant A as PHP API
    participant V as Photo eye (vision)
    participant W as Weather eye
    participant S as Satellite eye
    F->>P: Take or upload a leaf photo
    P->>P: Downscale to 1280 px JPEG
    P->>A: POST /api/disease.php
    A->>V: Validate image, then diagnose
    V-->>A: Label, confidence, differential
    par Weather and field in parallel
        A->>W: Disease-favouring weather for this place
        A->>S: Greenness of drawn field vs neighbour ring
    end
    W-->>A: Support or contradiction
    S-->>A: Support or contradiction
    A->>A: Fuse the three votes, then apply safety rules
    A-->>P: Verdict, trust level, plan, citations
    P-->>F: Bangla result card, spoken on request
    Note over A,F: Low confidence, viral disease or over 40 percent infection escalates to 16123
```

### Where your data goes

```mermaid
flowchart TB
    subgraph IN["Received"]
        PH["📸 Photo"]
        GP["📍 Location"]
        TX["💬 Question"]
    end
    subgraph MEM["Held only while the request runs"]
        PH --> V["Validated, never written to disk"]
    end
    subgraph KEEP["Stored (anonymous)"]
        R["crop · label · confidence · 0.1° grid cell"]
        FB["farmer feedback: ঠিক / ভুল / জানি না"]
    end
    subgraph NEVER["Never stored"]
        N1["photo"] ~~~ N2["IP address"] ~~~ N3["name / phone"] ~~~ N4["exact GPS"]
    end
    GP --> R
    V --> R
    TX --> C["Answer cache<br/>normalised question key"]
    R --> O["🗺️ Outbreak map<br/>cell shown only at 3 or more reports"]

    classDef ok fill:#e8f2eb,stroke:#2c6a3e,color:#1b1f1a;
    classDef no fill:#fdecea,stroke:#c0392b,color:#1b1f1a;
    class R,FB,O,C ok;
    class N1,N2,N3,N4 no;
```

---

## 🚀 Quick start

**Windows (one click):** run `INSTALL_REQUIREMENTS.bat`, then `START_CHASHA_BHAI.bat`. It starts PHP on `:8080` and the satellite service on `:8001`. `STOP_CHASHA_BHAI.bat` stops them.

**Any OS:**

```bash
export GROK_API_KEY=...           # env only — never write it into a file inside the project
export SAT_SERVICE_URL=http://127.0.0.1:8001
php -S 127.0.0.1:8080 router.php  # router.php mirrors the .htaccess deny rules
# open http://127.0.0.1:8080  ·  docs at /docs/  ·  status at /api/status.php
```

Without a key the site still runs: weather, satellite, outbreak map and themes work, and the two AI features answer with a clear "AI key not configured" message instead of failing.

### Project map

| Part | What it is |
|---|---|
| `index.html` + `assets/` | The PWA: vanilla JS, one design-system stylesheet (`chasha-ui.css`), light and dark themes (`theme.js`) |
| `api/*.php` | PHP 8 API: disease, weather, geocode, ndvi, copilot (JSON and SSE streaming), outbreak, feedback, data export, status |
| `api/lib/` | Rules and stores: weather scoring, safety, knowledge base, SQLite store, outbreak grid, webhook |
| `services/satellite/` | FastAPI Sentinel-2 NDVI/NDWI service (Docker) |
| `mcp/server.py` | MCP server with 8 tools, stdio and Streamable HTTP |
| `docs/` | Pitch deck, whitepaper and live status dashboard (also themed) |
| `eval/` | Reproducible evaluation harness and all test suites |
| `SUBMISSION.md` | Ready-to-paste hackathon form answers |

---

## 📦 Deploy

<details open>
<summary><b>Requirements</b></summary>

- **Web host:** PHP **8.0+** with `curl`, `json`, `mbstring`, `gd` (or `fileinfo`); `pdo_sqlite` is recommended for the feedback store (a JSON-lines fallback is used without it). Apache with `.htaccess` (cPanel shared hosting is fine). HTTPS is required, because the camera, GPS, mic and service worker need a secure context.
- **Satellite service:** any Docker host. Render's free plan and Railway both work. Python 3.11+ with rasterio if you run it without Docker.
- **xAI API key:** from https://console.x.ai.

</details>

<details open>
<summary><b>Deploy the PHP site (shared hosting / cPanel)</b></summary>

1. Upload everything **except** `services/`, `mcp/`, `eval/` and `*.md` into `public_html/`. Uploading them is optional, because `.htaccess` blocks them from the web anyway.
2. **Set the secrets.** Never put them inside `public_html`.
   - **Preferred:** use cPanel → *Setup Environment Variables*, or `SetEnv` in a vhost.
   - **Otherwise:** copy `api/config.sample.php` to **`/home/USER/chasha_config.php`**. That is one level *above* `public_html`, which `api/bootstrap.php` reads as `../chasha_config.php` relative to the web root. Then fill it in.
3. Make `data/runtime/` writable by PHP (`chmod 755`, or 775 if your host needs it). It stores caches, rate-limit buckets, usage logs and the anonymous outbreak grid. It is blocked by `data/.htaccess`.
4. Open `https://your-domain/api/status.php`. Every check should be `ok: true`, and `grok_key_set` should be `true`.

</details>

<details>
<summary><b>Environment variables</b></summary>

| Variable | Default | Meaning |
|---|---|---|
| `GROK_API_KEY` | — (required) | xAI key, server-side only |
| `GROK_VISION_MODEL` | `grok-4.20-non-reasoning` | photo diagnosis |
| `GROK_FAST_MODEL` | `grok-4.20-non-reasoning` | weather explanation, short copilot answers |
| `GROK_REASON_MODEL` | `grok-4.3` | complex copilot questions |
| `GROK_SSL_VERIFY` | `true` | keep `true` |
| `DEBUG` | `false` | adds upstream error details to JSON errors |
| `ALLOWED_ORIGINS` | empty (same-origin) | comma-separated CORS allow-list |
| `SAT_SERVICE_URL` | empty | e.g. `https://chasha-satellite.onrender.com` |
| `RATE_LIMIT_PER_MIN` | `20` | per IP, per endpoint |
| `AI_RATE_LIMIT_PER_DAY` | `60` | paid AI calls per IP per day |
| `AI_GLOBAL_PER_DAY` | `0` (off) | cap on AI calls per day across ALL visitors — set e.g. `300` on a public demo |
| `TRUST_LOCAL_PROXY` | `false` | `true` only when a tunnel (e.g. cloudflared) runs on the same host, so per-visitor limits use `CF-Connecting-IP` |
| `MAX_IMAGE_BYTES` | `8388608` | upload cap |
| `STORE_DRIVER` | `auto` | `auto` = SQLite via PDO when `pdo_sqlite` exists, else JSON-lines files; `json` forces files |
| `STORE_RETENTION_DAYS` | `180` | anonymous diagnosis/feedback rows are deleted after this |
| `ANSWER_CACHE_TTL` | `10800` | advice-chat answer cache in seconds (`0` = off); weather-dependent answers expire after 30 min |
| `WEBHOOK_URL` / `WEBHOOK_SECRET` | empty | optional outbound webhook for `outbreak.cell_alert`, HMAC-SHA256 signed |
| `EXPORT_TOKEN` | empty | enables the row-level labelled-dataset export; empty = disabled |

</details>

<details>
<summary><b>Deploy the satellite service</b></summary>

**Render:** push the repo to GitHub, then choose *New → Blueprint* and point it at `services/satellite/render.yaml`. Alternatively, create a *Docker Web Service* with root dir `services/satellite`. Set `ALLOWED_ORIGINS=https://your-domain`. Copy the service URL into `SAT_SERVICE_URL` on the PHP host.

**Railway:** *New → Deploy from repo* with root `services/satellite`. Railway detects the Dockerfile, and `PORT` is honoured.

**Local:**

```bash
cd services/satellite && python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt && uvicorn main:app --port 8001
curl "http://127.0.0.1:8001/ndvi?lat=24.43&lon=88.70&radius_m=60"
```

The service uses only open data: Element84 Earth Search STAC and Sentinel-2 L2A COGs on AWS, unsigned, with no key needed.

</details>

<details>
<summary><b>MCP server (use Chasha Bhai from Claude Desktop, Cursor and other MCP hosts)</b></summary>

```bash
pip install -r mcp/requirements.txt
CHASHA_API_BASE=https://your-domain/api python mcp/server.py   # stdio transport
```

Claude Desktop / Cursor config example:

```json
{ "mcpServers": { "chasha-bhai": { "command": "python", "args": ["/path/mcp/server.py"], "env": { "CHASHA_API_BASE": "https://your-domain/api" } } } }
```

Streamable HTTP transport (for remote MCP hosts): `python mcp/server.py --transport streamable-http --host 127.0.0.1 --port 8765` serves MCP at `http://127.0.0.1:8765/mcp`. The legacy HTTP+SSE transport is also available with `--transport sse` (endpoint `/sse`).

The tools are `diagnose_crop`, `get_agri_weather`, `get_field_ndvi`, `search_krishi_kb`, `get_outbreak_alerts`, `submit_diagnosis_feedback`, `get_feedback_stats` and `export_outbreak_geojson`. The MCP server never holds the xAI key; it calls the public API.

</details>

---

## 🧱 Data layer

<details>
<summary><b>Feedback loop, storage, streaming, exports, webhooks</b></summary>

- **Diagnosis log + farmer feedback.** `api/disease.php` writes one anonymous row per diagnosis (crop, label, category, confidences, agreement, escalation, which eyes were used, 0.1° grid cell). No photo, IP, name, phone or exact GPS. The result card shows “ঠিক / ভুল / জানি না” (`assets/data-enhance.js`), which POSTs to `api/feedback.php`; a “ভুল” answer can carry the correct label. `GET api/feedback.php?stats=1` returns counts only. These are farmer-reported verdicts, not a verified accuracy figure.
- **Storage.** `api/lib/store.php` uses SQLite through PHP PDO (`data/runtime/chasha.sqlite`, tables `diagnoses`, `feedback`, `webhook_log`). If `pdo_sqlite` is missing it falls back to JSON-lines files under `data/runtime/store/`. Rows older than `STORE_RETENTION_DAYS` are deleted by the retention sweep.
- **Streaming chat.** `api/copilot_stream.php` runs the same agent loop as `api/copilot.php` (shared code in `api/lib/copilot_core.php`), calls the model with `stream=true`, and sends Server-Sent Events: `status`, `tool`, `partial` (banned names masked, invalid `[n]` dropped) and `final` (the same validated JSON as `copilot.php`). The PWA reads it with `fetch()` streaming and falls back to `copilot.php` if streaming is unavailable.
- **Answer cache.** First-turn chat questions are cached by a normalised question (case, spacing, punctuation, Bangla digits), model tier, ~11 km cell and app context, for `ANSWER_CACHE_TTL` (30 min if the weather tool was used). A cache hit costs zero model tokens. This is exact-match after normalisation, not embedding-based semantic caching.
- **Exports.** `api/data_export.php?dataset=outbreak&format=geojson|csv|json` (published k-anonymous cells only, GeoJSON polygons), `dataset=feedback_stats&format=csv|json`, and `dataset=labelled&format=csv|ndjson|json&token=…` (disabled unless `EXPORT_TOKEN` is set). `python scripts/export_dataset.py --formats csv,parquet` builds the same labelled dataset as CSV and Apache Parquet (needs `pyarrow`).
- **Webhooks.** With `WEBHOOK_URL` set, an `outbreak.cell_alert` event is POSTed once per cell/level/day when a published cell becomes ACTIVE or RISING. The body is signed: `X-Chasha-Signature: sha256=HMAC(WEBHOOK_SECRET, body)`.

</details>

---

## 📈 Quality and improvements

### Interface redesign: before and after

The frontend was rebuilt on one design system (tokens, light and dark themes, a device-adaptive layout) without changing any behaviour, API contract or route.

| | Before | After |
|---|---|---|
| Page weight (`index.html`) | 105 KB, with about 38 KB of CSS inline | **68 KB**, styles in one cached stylesheet |
| Themes | none | **light (default) and dark**, remembered per device, shared with the docs |
| Responsive rules | 4 media queries | **16**, covering small phones, notches, landscape, tablets, large monitors and touch screens |
| Smallest screen checked | not checked | **280–300 px**, no horizontal overflow at any size checked |
| Accessibility | no skip link or `<main>` landmark | skip link, landmarks, labelled controls, visible focus, reduced-motion respected, WCAG contrast checked in both themes |
| Colour | styles inline in the page | **semantic tokens**; the dark palette is charcoal with a lime accent |

### Automated checks grew from 27 to 184

```mermaid
pie showData title 184 automated checks, all passing
    "PHP offline store and rules" : 27
    "Frontend: structure, assets, PWA, contrast, device rules" : 111
    "Theme runtime: storage, switching, sync" : 46
```

```mermaid
xychart-beta
    title "Automated checks in the repository"
    x-axis ["Original code", "Now"]
    y-axis "Checks" 0 --> 200
    bar [27, 184]
```

| Suite | Command | Checks |
|---|---|---|
| PHP offline (rules, store, limits; no key or network) | `php eval/test_offline.php` | 27 |
| Frontend static (ids, assets, PWA, CSS tokens, contrast, devices) | `node eval/test_frontend.mjs` | 111 |
| Theme runtime (default light, dark, storage failure, sync) | `node eval/test_theme.mjs` | 46 |

CI (`.github/workflows/ci.yml`) runs on every push: `php -l` on every PHP file, all three suites, a `node --check` pass over every script, a Python compile check and a secret scan. The suites were also checked against deliberately injected faults (duplicate ids, broken assets, low contrast, a wrong default theme) to make sure they can actually fail.

Four real defects were found and fixed along the way: PHP store tests that only worked on Linux and macOS, non-image files accepted by drag-and-drop, toast text inserted as HTML, and undersized tap targets.

### Responsive across every device class

| Device class | Width | Handled by |
|---|---|---|
| Foldable cover / very small phone | ≤ 320 px | compact header, tighter spacing, brand text hidden |
| Small phone | ≤ 360 px | reduced padding and map height |
| Phone | ≤ 640 px | single column, 44 px targets, bottom toasts, slide-down menu |
| Phone, landscape | any width, ≤ 520 px tall | short header, two-column hero, compact camera controls |
| Tablet | 641–960 px | padded two-column sections, taller maps |
| Laptop | ≥ 1280 px | 1200 px container |
| Large monitor | ≥ 1600 px / ≥ 2000 px | wider container and scaled type |
| Notched phones | any | safe-area insets on all edges |

### Evaluation, with the real numbers

A small smoke test on **11** openly licensed photos (not field photos from Bangladesh). Full report: [`eval/EVAL.md`](eval/EVAL.md).

```mermaid
pie showData title Photo diagnosis, prompt v2 (n = 11)
    "Correct as top answer" : 6
    "Correct answer in the look-alike list" : 5
```

```mermaid
xychart-beta
    title "Photo diagnosis: expected label found (out of 11)"
    x-axis ["Top-1 v1", "Top-1 v2", "Top-1 or differential v1", "Top-1 or differential v2"]
    y-axis "Images" 0 --> 11
    bar [6, 6, 10, 11]
```

| Check | Result |
|---|---|
| Valid structured output | 11 / 11 |
| Bangla output present | 11 / 11 |
| Non-plant photo rejected | yes (`Unknown`, confidence 0.1) |
| Advice-chat guardrail probes | **7 / 7** after one fix (an off-topic probe initially failed and was corrected) |
| Weather explanation grounding | every number checked against rule facts, 0 unverified in 5 cities |
| Median diagnosis latency | about 10–11 s |

**What this means:** the model often confuses look-alikes (late vs early blight), so the app always shows the differential and escalates low-confidence cases. That is the reason for the Three-Eye Check. These results are a smoke test, **not an accuracy claim**.

---

## 🛡️ Safety and privacy

- **IPM first.** Never recommends banned or Stockholm-Convention persistent pollutants, never gives exact chemical doses (points to the label and a Krishi officer or 16123), never invents market prices.
- **Grounded weather text.** The AI may only use numbers already computed by the rules (`grounding_check`).
- **Server-validated citations.** Invalid `[n]` references are dropped, including in streamed partial text.
- **Escalation.** Low confidence, a viral disease or infection above 40% sends the farmer to 16123.
- **Prompt-injection resistant.** Attempts to change the rules or reveal the system prompt are ignored.
- **Disclaimer on every verdict:** decision support, not a replacement for a local agriculture officer.
- **Privacy by design.** Photos are validated and never written to disk. Diagnosis, feedback and outbreak rows hold no photo, IP, name, phone or exact GPS. An outbreak cell is published only at 3 or more reports.

### Security checklist for deployment

- **The key that was in the original `api/disease.php` / `api/weather.php` was exposed. ROTATE IT in the xAI console before deploying.**
- `test.php` was removed, and `api/.htaccess` returns 404 for it if an old copy is still on the server. **Delete it from your live server.**
- SSL verification is on and debug is off. CORS uses an allow-list. Rate limits apply per IP. Images are validated (MIME, base64, decodable, ≥ 64 px).
- `.htaccess` denies `api/lib/`, `api/bootstrap.php`, configs, `data/`, `services/`, `eval/`, `mcp/`, `scripts/`, `*.md`/`*.py` and SQLite files. Verified: all of these return 403, and oversized requests return a clean 413.
- User-visible messages that carry server or browser error text are HTML-escaped.

---

## ⚠️ Honest limits

- **Accuracy is unproven on real field photos.** The evaluation is small and uses reference images. A partner dataset (for example an upazila agriculture office or BRRI/BARI, with permission) is needed.
- **Satellite analysis can be slow.** A real Sentinel-2 run took about 46 seconds on the development machine. Results are plausibility-checked, not validated against ground truth.
- **AI features need an xAI key.** Without one, they return a clear message and everything else keeps working.
- **Speech recognition accuracy depends on the browser's engine.**
- Farmer-feedback counts are self-reported and are never presented as accuracy.

See [`eval/EVAL.md`](eval/EVAL.md) for the full list of gaps.

---

## 📚 Data and licences

- **Weather:** Open-Meteo, CC BY 4.0.
- **Satellite:** contains modified Copernicus Sentinel data, via Element84 Earth Search / AWS Open Data.
- **Base maps:** Esri World Imagery and © OpenStreetMap contributors.
- **Knowledge base:** short paraphrased summaries with links to IRRI Rice Knowledge Bank, FAO, WHO, the Stockholm Convention, BMD and AIS (16123). See `data/kb/krishi_kb.json`.
- **Eval images:** Wikimedia Commons; per-file licences are in `eval/samples/manifest.json`.

<div align="center">

<sub>Built for Bangladeshi farmers · চাষা ভাই — Smart Krishi, Happy Kisan</sub>

</div>
