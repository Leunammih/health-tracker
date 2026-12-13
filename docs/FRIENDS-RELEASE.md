# The friends' build — setup and release routine

Friends use a **separate copy** of the app on its **own web address**. Pushing to `main` still
deploys only Immanuel's own app (https://leunammih.github.io/health-tracker/), exactly as before.
Friends get a new version only when a release tagged `friends-v…` is published.

Why a different address and not just another folder on `leunammih.github.io`: browsers keep stored
data per *origin* (the part up to the first `/`). Two sites on the same origin would share one local
database and one settings record, so testing the friends' build on his phone could overwrite his own
data. A free GitHub organisation has its own origin (`<org>.github.io`).

What differs in the friends' build (`VITE_EDITION=friends`):

- **Dropbox:** a shared friends' Dropbox app key is built in, so Settings shows one **Connect Dropbox**
  button. Each friend signs in to *their own* Dropbox; the app gets a private `Apps/<app name>/`
  folder there. Immanuel never sees their data or tokens (OAuth with PKCE, no client secret).
  "Advanced: use my own Dropbox app" still offers the manual key field.
- **Claude key:** optional, with guided steps and a **Test key** button (also in his own build, where
  the steps only show while no key is set). Each friend pays Anthropic for their own use.
- Home Screen name **hTA**, and a "Friends' edition" chip in Settings → App version.

## One-time setup (Immanuel, about 15 minutes)

### 1. The organisation and its site

1. GitHub → your avatar → **Your organizations** → **New organization** → **Free** plan. Pick a
   name, e.g. `hta-friends`. The friends' address will be `https://hta-friends.github.io/`.
2. In the new org, create a **public** repository named exactly `hta-friends.github.io` (the org
   name + `.github.io`). Tick "Add a README" so it isn't empty.

### 2. A token that lets this repo publish into that one

1. GitHub → Settings → Developer settings → **Fine-grained tokens** → Generate new token.
2. Resource owner: **the new org**. Repository access: **Only select repositories** → the
   `….github.io` repo. Permissions → Repository → **Contents: Read and write**. Expiry: up to a year
   (put a reminder in your calendar — releases fail with a clear error once it expires).
3. If the org asks an admin to approve the token, approve it (you are the admin).
4. In **Leunammih/health-tracker** → Settings → Secrets and variables → Actions:
   - **Secrets** → New repository secret `FRIENDS_DEPLOY_TOKEN` = the token.
   - The workflow already defaults to `hta-friends/hta-friends.github.io`. Only if you used another org
     or repo name: **Variables** → New repository variable `FRIENDS_PAGES_REPO` = `<org>/<repo>`.

### 3. The friends' Dropbox app (a new one — not your own)

1. https://www.dropbox.com/developers/apps → **Create app** → Scoped access → **App folder** → name
   it something friends will recognise on the consent screen (e.g. `hTA Health Tracker`).
2. **Permissions** tab: tick `files.content.write` and `files.content.read` → Submit.
3. **Settings** tab:
   - Redirect URIs → add `https://hta-friends.github.io/` (exactly, with the final `/`).
   - Development users → **Enable additional users** (otherwise only you can connect).
   - Copy the **App key**.
4. The workflow has the friends' App key (`go03tuyfc9fkv4i`, app created 2026-12-13) built in as its
   default. To use another app, set the Actions variable `FRIENDS_DROPBOX_APP_KEY`. The key is public
   by design (PKCE); do **not** put the App *secret* anywhere.

### 4. First release, then switch Pages on

1. Make the first release (see below). The workflow pushes the built site to a `gh-pages` branch
   of the org repo.
2. In the org repo → Settings → **Pages** → Source: *Deploy from a branch* → `gh-pages` / `(root)`
   → Save. After a minute the app is live at `https://hta-friends.github.io/`.

If you use a different repo name than `<org>.github.io`, the address becomes
`https://<org>.github.io/<repo>/`: also set the variable `FRIENDS_BASE` = `/<repo>/` and use that
full address as the Dropbox redirect URI.

## Releasing a version to friends

Only after your own phone has tested the version on your own app:

- GitHub → health-tracker → **Releases** → Draft a new release → **Choose a tag** → type a new tag
  such as `friends-v1` (then `friends-v2`, …) on `main` → write one line on what's new → Publish.
- The **Release the friends' build** workflow builds that exact commit and publishes it. Friends'
  installed apps show the usual "A new version is ready — Update" banner; nothing is forced.
- To re-publish an older tag (a rollback): Actions → Release the friends' build → Run workflow →
  enter the tag.

## Trying the friends' build locally

```sh
VITE_DROPBOX_APP_KEY=<friends app key> npm run dev:friends     # dev server
VITE_DROPBOX_APP_KEY=<friends app key> npm run build:friends   # production build in dist/
```

A local origin (`http://localhost:5173/`) only connects to Dropbox if it is also added as a
redirect URI on the friends' Dropbox app.

## What a friend does

1. Open the address in **Safari** → Share → **Add to Home Screen** → open the **hTA** icon.
   Do all setup inside the installed app (Safari tabs and Home Screen apps keep separate storage,
   and Safari may clear a site's data after 7 days without a visit).
2. Settings → **Connect Dropbox** → sign in → Allow.
3. Optional: Settings → Claude API → follow the three steps → **Test key**.
