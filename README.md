# Care Postcard

A web app that helps animal rescuers show monthly animal sponsors what their donations paid for. AI finds a fitting photo on the rescuer's own device, and the rescuer sends one postcard a month.

Made for the PetFinder.my AI Fur Good hackathon on Kaggle.

## What is real and what is simulated

- **Works:** photo search, message drafts, receipts, monthly totals, postcards, starting and cancelling sponsorships
- **Simulated:** first and recurring payments, and sending. Nobody is charged or messaged.
- **Storage:** everything stays in the visitor's browser. There is no server database, so a shared link opens only on the device that made it.

## Run it

You need Node.js 22 or later.

```bash
npm install
npm start
```

Open http://127.0.0.1:8791. The sample album works at once. Adding your own photos loads about 110 MB of model and runtime files from `public/`.

To publish the app, upload `public/` to any static host. `public/_headers` lets the search use multithreading (several CPU cores at once) on Cloudflare Pages, which makes it faster. Our live demo runs this way. On hosts that cannot send these headers, `public/isolate-sw.js` (a service worker) adds them in the browser.

## How the search works

1. `public/js/finder-worker.js` turns each photo into an embedding (a list of 768 numbers) with the vision encoder of SigLIP 2.
2. `public/data/kinds.json` holds the embeddings of the text prompts (short phrases) behind each photo category, such as *eating* or *resting*. `tools/build-phrases.py` made them.
   It also holds one small classifier per category and one that holds back upsetting photos, all trained on openly licensed photos.
3. `public/js/rank.js` scores the photos and suggests zero to five that pass the category's threshold. Near-duplicate photos appear once.

`notebook/care-postcard.ipynb` tests these suggestions, shows how the classifiers are trained and explains the limitations.

## Tests

- `node test/rank-parity.mjs test/rank-cases.json` compares the JavaScript suggestions with our Python version on random dog albums.
- `test/flow.mjs` and `test/cases.mjs` are end-to-end tests that run the app in Chrome. Set `CHROME` to your Chrome executable path. Both need at least eight photos of your own in `test-output/big/`. `cases.mjs` also expects at least two suggestions for *Resting*, so include several photos of a dog lying down.
- The scripts in `tools/` rebuild the prompt embeddings and model files. They expect the original model files in `../model-test/input/model/`. You do not need them to run the app.
- `test/limit.mjs` checks the rate limit of three new sponsorships an hour, which makes card testing (trying stolen cards) harder. It needs only `CHROME`.

## Licences

- **Code:** MIT, see `LICENSE`
- **Model:** SigLIP 2 base patch16-224 by Google, Apache 2.0, converted from `onnx-community/siglip2-base-patch16-224-ONNX`. `tools/convert-model.py` keeps the model's quantized 8-bit weights (stored at lower precision to save space) and changes the calculations to 32-bit floating point. The licence text is in `LICENSE-APACHE-2.0.txt`.
- **onnxruntime-web 1.31.1:** MIT, Copyright (c) Microsoft Corporation. The licence text is in `LICENSE-ONNXRUNTIME.txt`.
- **Sample photos:** we resized the photos. Each photo keeps its own licence, listed with its author and a licence link in `public/data/sample.json` and on the app's Photo credits and licences page. The MIT licence does not cover the photos, and some are CC BY-SA.
