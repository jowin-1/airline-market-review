# Northstar Air Market Review Workbench

An airline market-intelligence application for analysts, reviewers, and administrators. It uses an existing Supabase project and the `airline_market_workbench` schema.

## Run locally

Use Node.js 24 or another supported Node.js LTS release that meets the minimum in `package.json`.

```sh
npm ci
cp .env.example .env.local
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` to the project's URL and publishable key. Sign in with an email and password from an existing Supabase Auth account.

```sh
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/). Run `npm run build` to produce the static site in `dist/`.

## Put the code on GitHub and deploy later

1. Create an empty GitHub repository. In a local copy of the project, include `.github/`, `.gitignore`, `.env.example`, the package files, the Vite config, `index.html`, `src/`, and this README. Leave `.env.local`, `node_modules/`, and `dist/` out of the commit.
2. When ready to push, run the following from the project folder. Replace the remote URL with your repo URL.

   ```sh
   git init -b main
   git add .github .gitignore .env.example README.md index.html package.json package-lock.json vite.config.js src
   git commit -m "Add Northstar Air Market Review Workbench"
   git remote add origin https://github.com/OWNER/REPOSITORY.git
   git push -u origin main
   ```

3. In GitHub, go to **Settings → Secrets and variables → Actions → Variables**. Add the repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Vite embeds these client-side values in the Pages build.
4. When ready to publish, choose **GitHub Actions** under **Settings → Pages → Build and deployment → Source**. Under **Actions**, run **Deploy Northstar Air to GitHub Pages** manually. The workflow only runs on manual dispatch. Relative assets and hash routes support project subpaths and direct links such as `/#/reviews`.

## Supabase prerequisites

The app uses email/password sign-in, so this flow needs no Pages redirect URL. The custom schema must already be exposed through the Supabase Data API, the access-token hook must emit the designated PostgreSQL role claims, and existing Auth users and database grants must support their workbench roles. Analysts and reviewers need matching active `workbench_user` rows for writes that use their ID.

The Explorer joins existing tables in the client to derive competition classifications and exit definitions. Dashboard fares are unweighted means across reporting markets. Passenger and seat totals sum available observations, and DB1B sampled counts are shown separately from T-100 counts. Load factors are displayed as percentages from fractional values.

Create a draft to attach evidence and save a recommendation before submitting it. Decision recording and status changes are separate writes. If the decision saves and the status update fails, the detail screen offers a status-only retry and refreshes the history.


If Supabase returns `PGRST106` or “Invalid schema” after sign-in, open the project's **Data API** settings. Add `airline_market_workbench` to **Exposed schemas**, keep the existing entries, and save. Retry loading data from the workbench. This changes which schemas the Data API can route to. Existing database grants still determine what each role can read or write.
