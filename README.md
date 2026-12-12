# Preston Gray Portfolio

Source for https://preston-gray.com, Preston Gray's portfolio site. Built with Vite and React as three static Vite entries (no router).
Proofs, About, Index and Contact open as overlays on the homepage, not as
separate pages.

## Routes

- `/` - poster homepage
- `/work/` - work index
- `/small-business/` - services page for business owners

A dev-only `/styleguide/` route is also built.

## Commands

```sh
npm run dev     # local dev server
npm run build   # production build into dist/
npm run lint    # ESLint
```

Visual harness (needs `npm run dev` running):

```sh
BASE_URL=<dev server URL> node scripts/visual-matrix.mjs
```

## Deployment

`main` builds and deploys to production on Cloudflare Pages. Work happens on
feature branches; merges to `main` are the owner's call.

## More

- `CLAUDE.md` - operating manual: branch workflow, colour rules, hard rules,
  motion scale
- `docs/` - migration notes, decision logs and review reports
