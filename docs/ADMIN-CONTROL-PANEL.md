# HC-Community Admin Control Panel

The original HC-Community site is extended in `Realman614/Hc-Community-test`, based on original `main` commit `c41d6204b52c0ffc1b1d5b92d1ed05ccefe4bd88`. The original repository, production Firebase data and deployed rules remain unchanged. GitHub Pages is disabled in the public test repository. Committing or pushing this source does not deploy the site or its backend.

The implementation is usable and tested in local emulators. **Production admin activation remains disabled** in `admin-config.js` until you explicitly approve a reviewed Firebase rollout. The normal static site's public Firebase configuration is preserved in `firebase-config.js`. A separate GitHub repository does not create a separate Firebase database: do not enable admin features against the original live project as a substitute for staging.

## Try the complete website safely

Use Node 24.19+, Java 21+, Python or Node for static serving, and Chromium for browser tests. `.node-version` pins the development runtime. The deployable backend is independently configured for Node 22; its service code also runs on Node 22. No frontend build is required.

```sh
cd functions
npm ci
npm run dev
```

This starts the Auth, Firestore and Functions emulators for **`demo-hc-admin` only**, seeds sample accounts and serves the existing website on loopback port **8011**. The demo server substitutes only public frontend configuration modules at runtime; it does not edit the production configuration files. The panel and reports are enabled only in this local demo. It never uses a live Firebase project or production credentials.

Demo accounts are `developer@hc.test`, `leader@hc.test`, `moderator@hc.test` and `member@hc.test`. The intentionally public, local-only password is `LocalDemo-2026!`. The seeded leader manages the Math community and may assign Community Moderators. The seeded moderator can moderate every channel in Math, but no other community. Do not reuse this password for real accounts. Rerunning the seed preserves existing demo profiles/moderation work; restarting the emulators without import resets the local database.

Sign in with email, open **Settings → Admin Control Panel**, choose a scope and verify permissions. Settings is also accessible from the compact rail on mobile. Directory selection fills the account UID for profile, moderation, role and history views. Every administrative mutation shows a scope/target/change confirmation and requires a reason. Members can report posts/replies from the existing feed when the backend is enabled.

For ordinary static inspection, run `python3 -m http.server 8001 --bind 127.0.0.1` from the checkout. This serves the unchanged live-project configuration and leaves admin features disabled; it is not the isolated demo. Existing live sign-in/discussion operations still target the original Firebase project, so use the emulator demo for administrative work.

## Directory search update

The directory search now has a live suggestion list. It ranks exact username/email matches first, then prefixes, then partial matches. The first eight matches appear in the suggestion popup; selecting one loads that account into the details and moderation context. Arrow keys move through suggestions, Enter selects, and Escape closes the list.

In site-wide Developer scope, the backend searches Firebase Authentication accounts (including accounts without completed profiles) and matches username, email, display name, and UID. It scans up to ten pages of 50 accounts per search request, then sorts the matches by relevance. In community scope, the backend searches only members of that community and never returns private email addresses to community staff. It scans up to ten pages of 50 user profiles. The next-page control continues from the last scanned page. This is a bounded search, not an unlimited full-text index; accounts beyond the scan window may require a more specific query.

The directory panel styling was refreshed with a dedicated search field, suggestion popup, clearer result count/scope, responsive account rows, and a scrollable administration dialog. Production admin remains disabled in `admin-config.js`; this change does not deploy Functions, Firestore rules, indexes, App Check, or GitHub Pages.

## Tests and evidence

Stop the interactive demo before starting test emulators, then run from `functions`:

```sh
npm run test:all
```

The latest GitHub Actions run on commit `27dd1c32` executed **66 tests and all 66 passed**:

| Suite | Passed | Evidence |
| --- | ---: | --- |
| Unit, policy, service, DOM and startup regressions | 31 | Hierarchy, self/founder protection, request replay, scoped controls, account-switch privacy, theme/post rendering, local-runtime guards, startup recovery and community validation |
| Real Firestore emulator | 26 | Direct-write denials; ordinary signup, communities and discussion transactions; channel validation; bans/mutes/locks/suspension/revocation; scoped audit isolation, report privacy/rate limits and role revocation |
| Auth/Functions and Chromium integration | 9 | Token checks, immediate role changes, reports, reset-email requests, disabled-account state, revoked-session denial, desktop admin workflows, community-wide moderator scope and mobile reporting |

The historical 60-test baseline passed together from fresh emulators on 2026-10-23. The current site-refresh branch has now been exercised by GitHub Actions; the test steps passed on commit `27dd1c32`. **The workflow is not fully green:** its final `npm audit --omit=dev` step reports **9 dependency vulnerabilities (7 moderate and 2 critical)**, including advisories affecting `cross-spawn` and `websocket-driver`. Dependency remediation and a clean follow-up audit are still required. Do not interpret the passing test steps as a clean security audit. JavaScript syntax, asset paths, static responses, module loading, original-checkout cleanliness and backup integrity were also checked. Emulator ports stay on loopback.

Individual commands: `npm test`, `npm run test:emulator`, `npm run test:integration`. Browser tests use `/usr/bin/chromium` when available, otherwise Playwright's installed Chromium; set `CHROMIUM_PATH` if needed. Install a browser with `npx playwright install chromium` where network policy permits. Browser tests never disable TLS verification: in this cloud environment they relay only official Firebase SDK modules through curl's verified system trust store because Chromium does not inherit the environment proxy CA. SDK contents are not mocked. Tests assert that browser traffic does not reference the production project.

The original regressions can also run from the checkout with `node --test tests/*.test.cjs`. No deployed Firebase/App Check checks, real inbox email delivery, production session behavior, GitHub Pages deployment or new-task restoration were performed. Emulator success is not a claim that those production integrations are configured.

## Trusted data model

Existing collections are retained: `users`, `usernames`, each user's `memberships`, `communities`, `communityStats`, `posts`, post `likes` and `replies`. Built-in community/channel IDs come directly from the existing application. Existing posts/replies keep their historical author names after a profile rename.

| Server-owned path | Purpose |
| --- | --- |
| `globalRoles/{uid}` | Global `developer` assignment and actor/time |
| `communities/{communityId}/adminRoles/{uid}` | Community `leader` assignment; explicit `manageModerators` delegation |
| `communities/{communityId}/moderators/{uid}` | Server-owned Community Moderator assignment; applies to every channel in that community |
| `communities/{communityId}/moderatorBadges/{uid}` | Minimal public read-only badge marker; browser writes are denied |
| `publicProfiles/{uid}` | Safe profile-card fields only: display name, username and HTTPS photo URL; no email, grade or class details |
| `accountStatus/{uid}` | Suspension, revoked-session barrier, Auth-operation lock/outcome |
| `communities/{communityId}/restrictions/{uid}` | Community ban/mute, reason, actor/time |
| `communities/{communityId}/channelRoles/{channelId}/restrictions/{uid}` | Channel-specific mute, reason, actor/time |
| `channelCatalog/{communityId}` | Valid channel IDs, synchronized atomically with channel edits |
| `adminAudit/{autoId}` | Actor, target, exact scope, community/channel IDs, timestamp, action, reason, request ID, outcome and content IDs |
| `adminRequests/{actorUid_requestUuid}` | Request digest/result for idempotency |
| `adminRateLimits/{uid}`, `reportRateLimits/{uid}` | Administrative mutation and report limits |
| `reports/{serverDerivedId}` | Reporter, stored parent scope/author, post/reply IDs, reason, time, resolution status/actor |

Profile `role` and membership `role` labels grant **no administrative authority**. Assignment writes are Admin SDK only. The founding developer UID `QTTZIpXc36Pdc6Tf5urjHcD84dV2` remains trusted on the server and cannot be restricted, suspended, removed or demoted through this panel. No browser, including the developer's browser, can directly write trusted assignments, restrictions, catalog, requests, reports or audit records.

## Permission matrix

| Capability | Developer | Community Leader | Community Moderator | Member |
| --- | --- | --- | --- | --- |
| Directory and account details | All Auth accounts, including incomplete profiles | Assigned community members/restricted former members; no private Auth details | No directory | No |
| Profile/username/HTTPS picture management | Site-wide completed profiles | No | No | Existing profile setup |
| Global and leader assignments | Yes | No | No | No |
| Community moderator assignments | Yes | Assigned community, only with explicit delegation | No | No |
| Post/reply removal, pin, lock | Exact selected community/channel | Any channel in assigned community | Any channel in assigned community | Existing own-post deletion |
| Temporary mute | Selected community/channel | Any channel in assigned community | Any channel in assigned community | No |
| Community ban/member removal | Selected community | Assigned community | No | Existing join/leave |
| Suspension/restoration/reset email/session revocation | Site-wide | No | No | Existing own forgot-password flow |
| Community/channel edit and report resolution | Selected community | Assigned community | No | Existing community creation and scoped reporting |
| Audit | All or selected scope | Own community and its channels | Exact assigned channel | No |

Staff must have active membership and no community ban. Leaders cannot sanction developers/leaders; moderators cannot sanction peers or higher authority. Staff cannot assign roles to themselves or sanction themselves. Revoking assignments works even after a member leaves, preventing old authority from returning on rejoin. Member removal revokes community leader/moderator assignments and cleans up legacy channel assignments. Owners cannot be removed by this operation; ownership transfer and channel deletion are intentionally excluded to preserve existing discussions.

Mutes expire automatically, with a maximum duration of 30 days. They block new posts/replies. Community bans block participation and rejoining while preserving the existing shared school-feed reads. A ban can be lifted even after membership removal. Locks block new replies. Ordinary own-post deletion and like removal remain available. All moderated posts/replies are checked against the **stored parent post** and exact selected scope. Scope keys use unambiguous tuple encoding, including for IDs containing separators.

## Profile cards and role badges

Post and reply author names are clickable. The profile card shows the member's public display name and username, an optional HTTPS profile picture, and the trusted role badge relevant to the community being viewed: `DEV` or `MOD · COMMUNITY`. Developer and moderator name colors are presentation only; server-owned assignments remain the source of authority. Emails, grade, class and password information are not included in public profile cards.

The `publicProfiles/{uid}` mirror is intentionally separate from the private `users/{uid}` record. Members can read only the safe public fields; owner writes must match their own private profile, and the browser cannot add role or email fields. The Admin SDK synchronizes the public mirror when a developer edits a profile. Older posts retain a safe author-name/username fallback if a public profile mirror has not yet been created.

The profile-decoration shop and paid checkout are **not implemented yet**. No payment details are collected and no purchases are simulated. A real paid store needs an approved payment provider, school approval, refund handling and appropriate guardian/age safeguards before it should accept money.

## Backend and audit behavior

The `adminPanel` callable runs in `us-central1`. Production requires App Check, a verified account, a revoked-token check through the Admin SDK and fresh authorization against server-owned roles/status on each operation. Mutations require a sign-in within the last 15 minutes, a reason and a UUID. Changing an editable browser profile/role name never changes permissions. Account switches immediately clear private panel state and invalidate in-flight view responses.

Firestore changes and audit entries commit in one transaction. Auth actions first record an intent/lock, then perform the Admin SDK effect and append a succeeded/failed result. Suspension/session barriers are written before Auth effects so failures stay closed. Restoration clears suspension only after Auth succeeds and preserves the old-session barrier. Old sessions must sign in again; a forced ID-token refresh alone does not change authentication time.

Password-reset requests use the target's **server-fetched email** and Firebase's reset-email endpoint. Only the demo runtime redirects that endpoint to the loopback Auth emulator. Existing passwords, password hashes, service-account credentials and reset links/codes are never returned to the panel. There is no impersonation, covert login or unrestricted support mode.

Repeated request UUIDs cannot replay completed Auth effects. A crash can leave an action pending; inspect audit/Auth state before issuing a new request. Locks expire after two minutes; functions time out after one minute. There is no background reconciliation worker. Audit records are append-only through this backend and denied to browser writes. Firebase project owners and other Admin SDK IAM identities can still alter Firestore; external tamper-evident retention, least-privilege IAM, alerts and failure reconciliation remain operational work.

Reports derive scope/target from stored content, accept only eligible members/staff, enforce 10 reports per hour and use actor-bound server-derived IDs to prevent another reporter from overwriting a report with a reused UUID. Administrative mutations are limited to 30 per minute per actor. Report submission does not grant report-directory or audit access.

Directory/post/role/report/audit lists are paged. Search is page-based, not a full-text index. Posts show up to 50 replies per post; very large discussions need a future reply-pagination extension. Audit is chronological and target-filterable; community history includes its channel actions. `firestore.indexes.json` contains the reviewed composite-index definitions; production index creation is not verified by the emulator.

## Rules and production activation

There was no `firestore.rules` in the original checkout. The owner supplied the published rules in chat. `security/firestore.candidate.rules` is an **undeployed** candidate based on them. Emulator tests confirm compilation, direct-write enforcement and preservation of existing profile/username, member-count, custom-community and discussion transactions.

Intentional differences: account suspension/revocation barriers; no browser profile self-promotion; no direct privileged post/reply deletion; valid-channel/mute/ban/lock checks; server-owned admin/report data; community/channel updates through the audited backend; private directory access through the callable. Privileged legacy deletion now uses the backend rather than an unaudited fallback.

Production activation still requires your explicit approval:

1. Use a separate Firebase staging project first. Configure public web configuration and `HC_FIREBASE_WEB_API_KEY` for that project, a public reCAPTCHA/App Check site key, authorized domains, Functions permissions/billing and required outbound access. Use runtime identity, never frontend service-account secrets.
2. Review the candidate and indexes against published rules. Run this local suite and staging acceptance checks. `firebase.backend.json` describes only the Functions deployment; `firebase.emulator.json` is local/demo configuration.
3. Explicitly approve Functions/rules/index deployment. None has been deployed by this work. Production always enforces App Check; bypass is allowed only when Functions is actually emulated, the project is `demo-*`, and both Auth and Firestore emulator hosts are loopback addresses.
4. Only after approved rollout, configure `admin-config.js` for staging and enable it. Verify genuine App Check rejection/acceptance, reset email arrival, session revocation across open tabs, rules/index behavior, founding-developer access and role boundaries with separate test accounts.
5. Test original sign-in, verification, profile creation, Settings, themes, join/leave, post/like/reply/delete, reload persistence and startup retry. Check desktop/mobile accessibility. Production promotion and GitHub Pages enablement each require approval.

## Every changed or added file

| File | Purpose |
| --- | --- |
| `index.html` | Settings entry, mobile Settings button, public member profile dialog, panel/report modules and isolated panel stylesheet |
| `style.css` | Existing scroll-scene layout/motion retained; remaining frosted backdrop blur removed from base UI |
| `app.js` | Existing model/refresh hooks, trusted DEV/MOD badges, clickable profile cards, pin/lock UI and member report buttons |
| `firebase-auth.js` | Removes browser role promotion; callable/App Check transport; emulators; account-switch protection; safe public-profile mirror reads/writes; trusted moderator badge reads |
| `firebase-config.js` | Same original public Firebase configuration, separated for safe local-demo substitution |
| `admin-config.js` | Public admin configuration, disabled for production by default |
| `admin-panel.js` | Scope verification, directory/account views, profiles, roles, moderation, community/channel forms, reports, audit and confirmations |
| `admin-panel.css` | Responsive, theme-aware administration and reporting surfaces |
| `reports.js` | Accessible member report dialog and authenticated submission |
| `functions/index.js` | App Check callable, revoked-token verification and reset-email adapter |
| `functions/policy.js` | Scope validation, permission matrix, hierarchy and founder/self protection |
| `functions/service.js` | Transactional authorization, community-wide moderator roles, directory ranking, profile mirror sync, restrictions, account actions, scoped content/reports, audit/idempotency and paging |
| `functions/local-runtime.js` | Strict demo-only emulator checks; no production App Check bypass |
| `functions/builtins.json` | Existing nine built-in communities' exact channel IDs |
| `functions/package.json` | Backend/runtime dependencies and development/test commands |
| `functions/package-lock.json` | Reproducible dependency versions and integrity metadata |
| `functions/test/policy.test.cjs` | Role/input/ID/expiry validation |
| `functions/test/service.test.cjs` | Real service with a transaction adapter; supplements emulator testing |
| `functions/test/panel.test.cjs` | Confirmation, permission, scope, safe-rendering and account-switch DOM checks |
| `functions/test/site.test.cjs` | Existing page, Settings/theme and post-display regressions |
| `functions/test/runtime.test.cjs` | Demo guard rejects production/remote emulator configurations |
| `functions/test/security.emulator.cjs` | Real rules/service security and ordinary-flow tests |
| `functions/test/callable.integration.cjs` | Actual Auth/Functions/Firestore interaction and session/account actions |
| `functions/test/browser.integration.cjs` | Real Chromium desktop/mobile workflows with the real callable and emulators |
| `security/firestore.candidate.rules` | Undeployed rules candidate, including privacy-safe public profiles and read-only moderator badge markers; no production rules changed |
| `firestore.indexes.json` | Chronological scoped-audit index definitions, not deployed |
| `firebase.backend.json` | Explicit Node 22 backend configuration, not deployed |
| `firebase.emulator.json` | Loopback-only demo emulators and candidate rules |
| `dev/launch.cjs` | Starts only the demo emulators for development/integration testing |
| `dev/start.cjs` | Seeds demo data, then starts local serving |
| `dev/seed.cjs` | Loopback/demo-guarded sample accounts and content |
| `dev/server.cjs` | Root static assets only; safe local configuration substitution, no credential/source-directory browsing |
| `.node-version` | Node 24.19.0 development pin |
| `.gitignore` | Excludes dependencies, local environment/credential files and emulator outputs |
| `README.md` | Entry points for local demo, tests and reviewed rollout guide |
| `docs/ADMIN-CONTROL-PANEL.md` | This data model, permission matrix, profile-card privacy, evidence, limitations and file-by-file guide |
| `site-theme.css` | Standard, Midnight and Soft theme palettes; solid non-glass surfaces; role badge and profile-card styling |
| `.github/workflows/ci.yml` | Runs unit, Firestore/Auth/Functions emulator and Chromium tests; applies non-breaking dependency fixes and checks production dependency advisories |

`about.html` was updated to share the theme palette and favicon; the original images/icons, original live public Firebase settings and original repository remain unchanged. Events/notifications/mentions still use their pre-existing demo data. The Apple Liquid Glass/frosted-panel treatment was removed from the test copy while the existing long-scroll motion/layout was preserved; general post-loading optimization remains future work.

Backups are retained outside the checkout: verified complete-history bundles `Hc-Community-main.bundle` and `Hc-Community-before-admin.bundle`, plus `Hc-Community-test-before-continuation.tgz` preserving the prior working implementation. Cloud setup/startup instructions are saved separately; publishing a cloud snapshot does not deploy this website or Firebase backend.
