// Which copy of the app this is. Immanuel's own deploy (push to main →
// leunammih.github.io/health-tracker) leaves VITE_EDITION unset and behaves
// exactly as before. The friends' build is made from a release tag by
// .github/workflows/friends-release.yml with VITE_EDITION=friends, and lives on
// a different web origin so its browser storage can never mix with his.
// See docs/FRIENDS-RELEASE.md.

export const IS_FRIENDS = import.meta.env.VITE_EDITION === 'friends'

// The friends' shared Dropbox app's public "App key". Safe to ship in the bundle:
// the app uses OAuth with PKCE, so there is no client secret, and each person
// signs in to their own Dropbox and gets their own private Apps/<name>/ folder.
export const SHARED_DROPBOX_APP_KEY: string = (import.meta.env.VITE_DROPBOX_APP_KEY ?? '').trim()

export const HAS_SHARED_DROPBOX = SHARED_DROPBOX_APP_KEY !== ''
