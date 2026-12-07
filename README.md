# Vapi Learning Track

Build your way through the Vapi Learning Track, from a first voice assistant to tools, handoffs, and call review.

## Run locally

```sh
npm install
npm run docs:dev
```

## Build

```sh
npm run docs:build
npm run docs:preview
```

## Publish with GitHub Pages

Push to the `main` branch after creating a GitHub repository, then set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The workflow in `.github/workflows/pages.yml` builds the VitePress site and deploys it to GitHub Pages.

The chapter source files live in `docs/chapters/` as Markdown. Navigation is configured in `docs/.vitepress/config.ts`.
