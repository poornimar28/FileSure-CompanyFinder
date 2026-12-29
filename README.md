# CompanyFinder Pro — FileSure company-search take-home

A professional, responsive and dependency-free company search application using the supplied fictional dataset. The source contains 600 company records, 10 states, 4 statuses and 90 former names. No backend, database, login, API key, or network search service is needed.

## Try it
For the source version, open a terminal in this directory and run:

```bash
python -m http.server 8000
```

Open http://localhost:8000/ in a browser. On Windows, use `py -m http.server 8000` if `python` is not recognized.

For a quick offline preview, open the separately delivered CompanyFinder-Pro-preview.html in Chrome or Edge. The ZIP contains the maintainable multi-file source intended for GitHub.

## How it works

- `data/companies.csv`: original, unedited FileSure data.
- `scripts/prepare-data.js` / `src/csv.js`: validate the schema and uniqueness of company numbers, parse quoted CSV correctly, and generate the data module.
- `src/search.js`: normalize input, build searchable fields, rank exact CIN, partial CIN, exact/current and previous names, prefixes and fuzzy token matches. The edit-distance function treats swapped adjacent letters as one change. Filters are applied together before ranking. Results are sorted deterministically.
- `src/app.js`: event listeners, live search, filters, removable filter chips, sorting, match highlights, company detail dialog, copy CIN, pagination, and empty/long-query handling.
- `index.html` / `styles.css`: semantic accessible results table that adapts to cards on mobile.
- `tests/search.test.js`: automated search and parser checks. All 600 exact CINs are covered.

Input → normalize (case, punctuation and suffixes) → apply state/status restrictions → score indexed current/old names and CIN → rank, optionally sort, and render the current page.

A static approach makes sense for only 600 records: everything runs locally and there is no server cost or external API latency. In a production search over millions of records, use a server-side search index with pagination and benchmarked ranking instead.

## Test

Install only Node.js (no npm dependencies) and run:

```bash
npm test
```

Use these examples in the browser:

| Query | Expected |
|---|---|
| A or Bl | Beginning-of-name matches appear first as you type |
| Bluepak Chemicals | Bluepeak Chemicals Private Limited appears first |
| Everline Foods Pvt Ltd | Quillon Agro India Private Limited; previous-name match |
| U7 or U76 | Matching CIN prefixes appear while typing |
| U61825MH1991PTC101233 | Bluepeak Chemicals Private Limited |
| Bluepeak Chemicals P. Ltd. | Same company; abbreviated legal suffix |
| Chandika Textiles Private Limited | Three exact-name records at top, different CINs |
| Bluepeak + Maharashtra + Active | All displayed records meet both filters |
| zzzzzzzqqqqq | Helpful no-results message |
| 161+ characters | Too-long message |
| Clear query and reset filters | Return to all 600 companies |
| Company name or arrow | Open a details panel with all supplied data |
| Sort by highest paid-up capital | Results ordered by capital descending |

Confirmed issue during development: the initial normalization did not recognize “P Ltd” and returned zero matches. The current implementation normalizes P Ltd, P. Ltd., and joined PvtLtd. A regression test covers those three variants.

Limitations: fuzzy ranking is heuristic, not a guarantee that every possible typo is corrected; the correct CIN and name still need to be checked. Test the visual layout in Chrome/Edge and on a phone before submitting. A keyboard shortcut (/) focuses the search input, Escape closes the details dialog, and result counts are announced to assistive technology.

## Deploy to GitHub Pages

1. Create a new repository on your GitHub account (e.g. company-finder). Keep it public for the required submission.
2. Extract this ZIP and upload the contents of its project directory into the repository root. Ensure index.html sits at the root, not one folder deeper.
3. In repository **Settings → Pages**, select **Deploy from a branch**, main, /(root), then Save.
4. Wait for GitHub to display a deployed Pages URL. Open it in a signed-out/incognito browser and confirm all searches work.
5. Copy the public repository and deployed page URLs.

## Submission checklist

FileSure requires four items: publicly accessible live page, public GitHub repository, actual full unedited AI chats (Markdown in the ai-chats folder plus share links where supported), and a genuine unscripted video demonstration. The video is about 5 minutes, maximum 10, with screen and camera on. Do not submit only a PDF, screenshots, or an AI-generated reconstruction of the chats. Export the real messages; if a conversation includes unrelated personal details or can't be exported, ask the recruiter how to provide it securely and completely. This package does not contain an invented transcript or recorded video.

Before sending, review how search scoring works, make at least one deliberate change yourself, and test the deployed app. Record your genuine understanding and observed results, not a script.

Dataset source: https://careers.filesure.in/public/data/companies.csv (fictional data supplied for this exercise).
