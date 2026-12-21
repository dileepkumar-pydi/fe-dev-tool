# DevTools frontend

React frontend for the DevTools API. The supplied DevTools Web App Design and its second revision have been adapted to the existing application, including category pages, tool search, responsive navigation, and a PDF operation catalog with upload, queue management, and downloads.

The second revision adds a dark glass theme across landing, dashboard, categories, tools, and PDF workflows, with cyan/teal accents, ambient gradients, translucent panels, and responsive PDF navigation. The tool catalog also includes local web formatting, JWT decoding, regex testing, and text/JSON comparison.

## Run

```sh
npm install
npm run dev
```

Set `VITE_API_BASE_URL` in `.env.local` to use a local backend:

```text
VITE_API_BASE_URL=http://localhost:8080/v1/dev-tool
```

Without this setting the app uses the existing hosted service. Existing tool processing, including PDF and file operations, uses that API; files are uploaded for processing. The new web formatter, JWT decoder, regex tester, and diff checker run locally without uploading inputs.

## JSON tools

Open `#/app/json` to format, minify, validate, sort nested keys, query with JSON Pointer, or convert between JSON and YAML or JSON Lines. Choose **Load example** for a sample input. Copy or download the output after processing. These operations send the input to the configured API. Sorting and JSON Lines require the matching backend update.

## Routes

- `#/`: landing page
- `#/app/dashboard`: dashboard
- `#/app/<tool>`: Base64, JSON, hash, text, timestamp, number, escape, UUID, color, file, PDF, web, JWT, regex, or diff tool
- `#/category/<tool>`: category listing
- `#/app/pdf/<operation>`: direct PDF operation workspace

The design's `#/dashboard` and `#/tools/<tool>` links are also accepted. Unknown routes show a 404 page. Hash routing preserves compatibility with static hosting.

## Validation

```sh
npm run lint
npm test
npm run build
```

The landing page and workspace focus on direct tool access. Tool pages show their working controls and results without promotional badges or example sections. API key management is not provided by the service, so navigation exposes its existing API documentation.

Local tools limit inputs to 100,000 characters. The diff checker allows 800 lines per input and ignores object key order in JSON mode. Regex testing runs in a worker with a 1.5-second timeout. JWT decoding does not verify signatures. Code formatting uses dynamically loaded Prettier parsers.


## Image Tools

Open `#/app/image` from the sidebar, home directory, or dashboard. Each of the 13 image workflows has a direct route at `#/app/image/<operation>` and appears in tool search. The workspace supports batch uploads, queue reordering, settings, result previews, individual downloads, and ZIP downloads. Crop and region redaction support pointer selection and numeric coordinates.

Image processing uses the configured backend at `/api/image/*`. Deploy both repositories, or set `VITE_API_BASE_URL=http://localhost:8080/v1/dev-tool` for local development. These endpoints are new; older deployed backends will not support them.

Inputs: JPG, PNG, static GIF, BMP, single-page TIFF; conversion from JPG accepts JPEG only. Upload limits are 20 images, 20 MB/file, 80 MB/batch, 12 million pixels/image, and 40 million pixels/batch. HTML accepts one uploaded static HTML file up to 500 KB; scripts and external resources are disabled. Animated GIF creation accepts equal-sized JPG frames. Animated and multipage source images are rejected. Unsupported codecs include SVG, WebP, HEIC, PSD, and RAW.

The background remover uses an edge-connected color/tolerance selection. Upscaling uses bicubic interpolation. Region redaction uses manual selection and pixelation. These tools do not perform AI segmentation, AI restoration, or automatic face detection. Photo editing includes brightness, contrast, filters, inside frames, and a text overlay. Cancellation stops the browser request; server work already started may complete.

## Text and UUID tools

At `#/app/text`, choose a naming style, URL slug, or **Clean and sort lines**. Choose **Use as input** to chain transformations. Text and input statistics are processed by the configured API.

At `#/app/uuid`, generate 1–1,000 UUIDs in one request. Toggle uppercase, compact formatting, and JSON output without generating new IDs. Copy or download the displayed batch. Validation accepts both compact and hyphenated input. Deploy the matching backend for line cleanup, batch generation, and compact validation.

## Java workspace

Open `#/app/java` and select **Example** in any tool to try it.

- `#/app/java/trace` reads one standard Java exception chain, deepest cause first. Set a package prefix to highlight the first matching explicit frame per cause. Suppressed branches and frames abbreviated with `... N more` are omitted.
- `#/app/java/threads` groups conventional HotSpot `jstack` or `jcmd Thread.print` entries by state, explicit stack and contested monitor. Click a state to filter. Owners are inferred from matching `- locked` lines in the same snapshot. This is not a deadlock detector.
- `#/app/java/record` sends a sample object and record name to the configured API, then offers copy and .java download. Remove sensitive fields first. Review inferred types against your schema.

Both diagnostic parsers run locally and accept up to two million characters per sample.

### Build and configuration tools

- `#/app/java/maven` reads the default ASCII output of `mvn dependency:tree -Dverbose`. It shows explicit “omitted for conflict with” entries, including selected versions and dependency paths. It cannot infer missing conflicts from a non-verbose tree.
- `#/app/java/properties` compares two Java properties files using their final values. It lists added, removed and changed keys plus the physical line numbers of overrides. It does not resolve Spring placeholders or profiles. Only keys appear in the report.
- `#/app/java/cron` previews 1–50 future Spring runs in the chosen time zone and UTC. The optional start is interpreted in that zone. Leave it empty to start from now.

The Maven and properties tools run locally with a one-million-character limit per input. Only the cron preview requires the new API endpoint.
