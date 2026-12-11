# Story Match

Story Match is a freelance marketplace for newsrooms. Editors post assignments, build rosters of
writers they trust and review pitches; freelancers set up a profile, browse open work and apply.
A small admin team moderates accounts, beats and homepage copy.

**Stack:** Next.js 15 (App Router) · React 19 · TypeScript · CSS Modules · Clerk for sign-in ·
PostgreSQL via `pg` · an S3-compatible bucket for profile photos · deployed on Railway.

## Contents

- [What is in the app](#what-is-in-the-app)
- [Project layout](#project-layout)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Testing and Git hooks](#testing-and-git-hooks)
- [Database setup](#database-setup) — schema, seeding an admin, CI and Railway
- Features: [signing up and settings](#signing-up-signing-in-and-settings) ·
  [the editor desk](#the-editor-desk) · [applying to assignments](#applying-to-assignments) ·
  [pitches and the inbox](#pitches-and-the-inbox) · [beats](#beats) ·
  [homepage copy](#homepage-copy) · [filter builder](#filter-builder) ·
  [search ranking](#search-ranking) · [work email verification](#work-business-email-verification) ·
  [age verification](#age-verification) · [profile photos](#profile-photo-uploads) ·
  [reports](#reporting-accounts-assignments-and-pitches) ·
  [suspensions and appeals](#suspensions-and-appeals) · [rosters](#rosters-and-favorites) ·
  [organizations and editors](#organizations-and-editors) ·
  [viewing as a user](#viewing-the-app-as-a-user) · [free right now timer](#free-right-now-timer)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Known issues and limitations](#known-issues-and-limitations)
- [Handoff notes](#handoff-notes)
- [Contributing](#contributing)
- [Credits](#credits)
- [License](#license)

## What is in the app

One account can be an editor, a freelancer or both, and switches between the two from the menu. Admin
is a separate permission.

| Who | Menu | Starts at |
|---|---|---|
| Editor | Desk · Roster · Find talent · Pitches · Organization | `/dashboard` |
| Freelancer | Available assignments · My pitches · Organizations · Editors | `/dashboard/freelancer` |
| Admin | Overview · Inbox · Beats · Homepage · Accounts · My account | `/admin` |

Signed-out visitors get the homepage, sign-up, log-in, password reset and the appeal form. A newsroom
can register at `/organizations/signup`.

Screen-by-screen guides are in [`docs/`](./docs): [editor](./docs/editor-features.pdf),
[freelancer](./docs/freelancer-features.pdf) and [admin](./docs/admin-features.pdf). Parts of them are
out of date; where a guide and this README differ, trust this README.

## Project layout

| Path | Contains |
|---|---|
| `app/dashboard/` | Editor and freelancer pages |
| `app/admin/` | Admin pages |
| `app/onboarding/`, `app/organizations/` | Profile setup and organization sign-up |
| `app/api/` | API routes |
| `app/components/`, `app/hooks/`, `app/utils/`, `app/types/` | Shared UI, hooks, helpers and types |
| `lib/` | Server-only code: database queries, photo storage and access checks |
| `db/schema.sql` | The whole database schema |
| `scripts/` | Database migration and admin seeding |
| `middleware.ts` | Who can open which page, and the read-only "view as" rules |

Pages are guarded by [`middleware.ts`](./middleware.ts). API routes check the signed-in person
themselves.

## Getting started

You need Node.js 22.20.0 (see `.nvmrc`), a PostgreSQL database and a Clerk development instance. To
work on the deployed app you also need access to Railway (hosting, database and photo bucket) and to
the Clerk Dashboard.

```bash
nvm use                       # Node version from .nvmrc
npm install                   # also installs the Husky Git hooks
# create .env.local first (see Environment variables)
export DOTENV_CONFIG_PATH=.env.local   # the two scripts below read .env unless told otherwise
npm run db:migrate            # apply db/schema.sql (safe to re-run)
npm run seed:admin            # optional: create a dev admin account
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Other scripts: `npm run build` / `npm start` for a production build, and `npm run lint` to run
ESLint with `--fix`.

### Editor setup

ESLint and Prettier are configured in `eslint.config.mjs` and `.prettierrc`. In VS Code, install the
[ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint) and
[Prettier](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode) extensions and
turn on format on save:

```json
{
  "editor.formatOnSave": true,
  "[javascript]": { "editor.defaultFormatter": "esbenp.prettier-vscode" },
  "[typescript]": { "editor.defaultFormatter": "esbenp.prettier-vscode" }
}
```

## Environment variables

Create a `.env.local` in the project root and fill in the variables below; it is ignored by Git.
Only `NEXT_PUBLIC_` variables reach the browser, so never put a secret in one.

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string, read on the server and by `db:migrate` |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | Clerk publishable key |
| `CLERK_SECRET_KEY` | Yes | Clerk secret key |
| `VIEW_AS_SECRET` | No | Signs the admin "view as" cookie; falls back to `CLERK_SECRET_KEY` |
| `AWS_S3_BUCKET_NAME` | For photos | Bucket for profile photos; without it uploads are turned off |
| `AWS_ENDPOINT_URL`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION` | For photos | S3-compatible credentials ([details](#profile-photo-uploads)) |
| `S3_PHOTO_PREFIX`, `S3_PHOTO_URL_TTL_SECONDS`, `S3_FORCE_PATH_STYLE` | No | Photo storage tuning |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_FIRST_NAME`, `SEED_ADMIN_LAST_NAME` | No | Used only by `npm run seed:admin` |

See the [Next.js environment variable docs](https://nextjs.org/docs/app/guides/environment-variables)
for how Next.js loads these files.

`npm run db:migrate` and `npm run seed:admin` run outside Next.js and read `.env`, not `.env.local`.
Set `DOTENV_CONFIG_PATH=.env.local` in the shell before running them, as in
[Getting started](#getting-started).

## Testing and Git hooks

Tests use [Jest](https://jestjs.io/) and
[React Testing Library](https://testing-library.com/docs/react-testing-library/intro/), and sit next to
the code they cover as `*.test.ts` / `*.test.tsx`. `jest.config.ts` and `jest.setup.ts` hold the
configuration.

```bash
npm test                # run everything once
npm run test:watch      # re-run on change
npm run test:coverage   # write a report to coverage/
```

[Husky](https://typicode.github.io/husky/) runs `npx lint-staged` (ESLint and Prettier on staged
files) and `npm test` before every commit, and `npm test` before every push. A failure stops the
commit or push.

On pushes and pull requests to `main`, `dev` and `version-2`, [CI](./.github/workflows/ci.yml) also
runs ESLint, the tests with coverage and a production build.

## Database setup

Onboarding profiles are saved through `POST /api/onboarding` to PostgreSQL using the
server-only `DATABASE_URL`. Apply [`db/schema.sql`](./db/schema.sql) to the configured
database before running the app. The endpoint links each record to the authenticated
Clerk user and updates the profile if onboarding is submitted again. The onboarding
tables are `users`, `editors`, and `freelancers`, matching the domain models in
`app/types/user.types.ts`.

Editors publish assignments through `POST /api/assignments`, which stores them in the
`assignments` table. The editor desk and the freelancer task feed read those rows on the
server, so what people see is exactly what an editor posted — there is no sample data to
fall back on, and an empty desk simply says nothing is open.

Whoever wrote a post is the only person who may edit, delete or assign it. Colleagues in the
same organization can read it on the organization page, and freelancers can read it while it
is open, but neither can change another person's post — the API answers 404 so ids from other
desks do not leak.

An assignment closes by itself once its deadline passes. The status is worked out from the
`deadline` column on every read rather than written back, so a closed post immediately leaves
the freelancer feed and refuses applications, answers and new assignments; it still appears on
the editor's desk and organization page under **Closed**. Moving the deadline into the future
reopens it, and a post with no deadline never closes. Posting and editing both require a
deadline that is still ahead, except that an edit may keep the past deadline a closed post
already has. Work someone was already assigned to stays **Assigned**, even when it is overdue.

Onboarding lets a user pick one role or both. Each selected role gets a profile and
a preferences step, so the flow is three steps for one role and five for both, and
the shared account fields (name, email, location) are collected once on the first
profile step. `users.roles` holds the set, with one row per role in `editors` and
`freelancers`; a role that is unticked later keeps its row. `db/schema.sql` is
idempotent, so re-running `npm run db:migrate` migrates a `users.role` column into
`users.roles` on an existing database.

### Seeding a dev admin account

Admins are Clerk identities whose `publicMetadata` lists `admin`, and they skip onboarding.
`seed:admin` pre-creates one with a placeholder email, so you do not have to click through
the Clerk Dashboard:

```bash
npm run seed:admin
```

The script uses the Clerk Backend API to create a **reserved** address (`admin@example.com`
by default), a generated password (printed once), and `publicMetadata: { role: 'admin' }`.
A reserved address is unverified but can still sign in, and nobody else can claim it. This
is not an invitation email — the account exists immediately.

Run `npm run db:migrate` first so the script can add the matching `users` row. Without
`DATABASE_URL` the row is skipped; the admin layout adds it on the first visit anyway.

| Variable | Default | Purpose |
|---|---|---|
| `SEED_ADMIN_EMAIL` | `admin@example.com` | Placeholder address; replace it with the real one later |
| `SEED_ADMIN_FIRST_NAME` | `Story` | |
| `SEED_ADMIN_LAST_NAME` | `Match Admin` | |

Useful flags:

- `--dry-run` prints the resolved account without calling Clerk or Postgres.
- `--force` resets the password and admin metadata when the address already exists.

The script refuses `sk_live_…` keys and `+clerk_test@` addresses.

`example.com` cannot receive mail. If Clerk's Device Trust asks for an email code on the
first password sign-in from a new device, that code cannot arrive — seed an address you can
read, or turn Device Trust off for the development instance.

### The admin's own account

The admin sidebar shows who is signed in, using the name and sign-in email Clerk holds. The
**My account** tab (`/admin/account`) lets an admin change their first and last name, change
their password, review the devices that are signed in, and sign out. Password and session
controls are Clerk's, so they work the same as the app's settings pages.

An unverified sign-in email shows a **Verify email** button. Clerk emails a one-time code to
the address, and entering it turns the badge to **Verified** (the same code strategy onboarding
uses for work emails). Verification is self-serve: the admin area stays available while the
address is unverified, and the placeholder address from `seed:admin` cannot receive the code.

A name change is written to Clerk first, then
[`PATCH /api/admin/me`](./app/api/admin/me/route.ts) updates `users.first_name` and
`users.last_name` so the Accounts tab stays in step. The endpoint is admin-only and answers
401 and 403 for anyone outside the team, like the other admin APIs.

### Migrations in CI

[`db/schema.sql`](./db/schema.sql) is checked by the pipeline in
[`.github/workflows/ci.yml`](./.github/workflows/ci.yml):

- **`Database schema (fresh Postgres)`** runs on every push and pull request. It starts an
  empty `postgres:16`, applies the schema, applies it again to prove it is idempotent, and
  then checks that the expected tables and `users` columns exist. A schema change that
  cannot apply to an empty database, or cannot be re-run, fails the pull request.

The pipeline never touches the deployed database. To apply the schema to a local database,
a service shell or the deployed one, run:

```bash
npm run db:migrate
```

Set the app service's `DATABASE_URL` to the PostgreSQL service reference
(`${{Postgres.DATABASE_URL}}`, replacing `Postgres` with the exact Railway service
name). The private hostname is available from Railway services, not from a local
computer.

## Signing up, signing in and settings

New accounts sign up with an email and a password of at least 15 characters, then confirm the address
with a code Clerk emails. **Forgot password?** on the log-in page sends a reset code. After signing in,
admins land in `/admin` and everyone else in `/dashboard`.

The avatar opens **My profile**, with profile completion, basic information and a card for each role.
The same details can be edited under **Settings → Profile**, and **Settings → Sign-in & security**
manages email, password, signed-in devices and sign out. Settings opens when you click your own name
in the menu.

## The editor desk

The desk (`/dashboard`) shows roster availability beside the editor's own assignments. Availability has
**day**, **week** and **month** views. Assignments can be searched, filtered by status, category and
location, and shown as cards or as a table; the layout is remembered in the browser. The list loads 20
at a time.

## Applying to assignments

A freelancer applies from an open assignment or an invitation with a note (up to 1,000 characters),
one to three links to published work and, if the listed pay does not suit them, a proposed rate.
Applications live in `assignment_applications`, one per freelancer per assignment: sending again
rewrites it and withdrawing deletes it. Run `npm run db:migrate` to create the table.

Only the editor who posted the assignment reads them. They are listed under Responses when the
assignment is opened. Each applied row links to that application's review in
[Pitches](./app/dashboard/pitches/PitchInbox.tsx), under the **Applied** tab. Accept, Negotiate and
Decline with notes are stored on the application (`status`, `feedback`, `feedback_at`), and a
freelancer who edits a reviewed application puts it back in **New**. No email is sent, and nobody can
apply to their own post. Someone who is both an editor and a freelancer can also read other
newsrooms' open assignments, so they have something to apply to.

Ticking freelancers in the New Assignment drawer sends invites instead of an open call: the post is
saved as `invited`, only those freelancers see it in their feed, and they answer by applying or
declining. An invitee's **Decline** is a quiet hide — no reasons or note are collected. The card leaves
the feed (with an Undo in the toast) and can be restored from the feed's **Hidden** filter. Editing
the post clears the stored decline, so the work reaches the freelancer again. Run
`npm run db:migrate` to create the `assignment_invites` table.

Accepting an application records the decision; assigning is a separate step. An editor assigns from
the desk with **Review candidates**, which is offered on invite-only posts.

## Pitches and the inbox

A pitch is a story idea a freelancer sends to one editor, using **+ Make a Pitch**. The recipient must
be the email of an editor on Story Match, and the same pitch cannot be sent to the same editor twice.
The draft is saved in the browser as it is typed and cleared once sent.

| Status | Set when | The freelancer can |
|---|---|---|
| New | The pitch arrives | Wait |
| Reviewed | The editor opens it | Wait |
| Negotiating | The editor asks for changes | Revise and pitch again |
| Accepted | The editor accepts it | Chat with the editor |
| Declined | The editor passes | Read the feedback |

Pitches live in `pitches` and chat messages (up to 2,000 characters) in `pitch_messages`.

The header inbox lists pitches for an editor, checking every 30 seconds, and roster notices for a
freelancer. Freelancer pages also reload their data every 30 seconds and announce a pitch that has
changed status. What has been read is remembered in the browser only.

## Beats

Freelancers pick the beats they cover during onboarding. That list is data, not a constant: the
Story Match team adds and removes beats from the **Beats** tab in the admin area, and the onboarding
picker reads [`GET /api/beats`](./app/api/beats/route.ts) when it opens, so a change is live on the
next visit.

Removing a beat only stops it being offered. Profiles store the names people picked directly, so
anyone who already chose it keeps it; nothing is rewritten. `Other/Not listed here` is not part of
the managed list — it is the chip that reveals the free-text field, and it is always offered.

New beats go to the end of the list; the ↑ and ↓ buttons on each row change the order freelancers
see. The move runs in a transaction that renumbers the whole list, so two admins reordering at once
cannot leave the order in an odd state.

`npm run db:migrate` creates the `beats` table and seeds it once from the built-in list in
[`app/onboarding/constants.ts`](./app/onboarding/constants.ts). The seed is skipped when the table
already has rows, so a beat the team removes is not brought back by the next migration.

## Homepage copy

The eyebrow line, the two headline lines and the blurb on the public homepage are data, not
constants: the Story Match team edits them from the **Homepage** tab in the admin area, and the
homepage reads the saved copy on every visit, so a change shows on the next reload.

The copy lives in the single-row `homepage_copy` table, written by
[`PUT /api/admin/homepage`](./app/api/admin/homepage/route.ts), which answers 401 and 403 for anyone
outside the team, just like the other admin APIs. The headline, highlighted line and blurb cannot be
saved blank; the eyebrow may be blank, which hides that line. The copy has no character limit.

`npm run db:migrate` creates the table and seeds it once with the copy the page shipped with. The seed
is skipped when the row already exists, so a later migration never overwrites the team's edits. If the
row cannot be read, the homepage falls back to the built-in copy in
[`lib/homepageCopy.ts`](./lib/homepageCopy.ts) rather than failing.

## Filter builder

**Find talent**, the **roster**, the editor desk and the freelancer **task feed** let people compose their own filters
instead of picking from fixed dropdowns. Each row picks a **field** (e.g. Beat, Medium or Location),
an **operator** (`is` or `is not`) and a value, and **Add filter** starts a new row. With more than
one row, **Match all** (AND, the default) or **Match any** (OR) decides whether an item has to
satisfy every condition or just one. The builder lives in
[`FilterBuilder`](./app/components/FilterBuilder/FilterBuilder.tsx); each page owns its fields and
decides what a value means — the roster maps a Location to the US state a city sits in, for instance.

On **Find talent** the conditions live in the URL as repeated `f` params, so a narrowed search can
be shared. Each is `field:operator:value`, e.g.
`?f=beat:is:Politics&f=location:is-not:Leeds,+UK&match=any`; only the first two colons split it, so a
value may contain more. `match=any` is written only when OR is chosen, and `all` is the default.
Links made before the builder (`?beat=Politics&medium=Audio&location=Leeds`) still open, read as a
single `is` condition per field. The roster, the desk and the task feed keep their conditions in page
state, so they reset on a reload. The `available=1` chip, the search box and the conditions are all applied
together.

## Search ranking

Searches return the closest match first, then fall back to the order the list already had. A result
is scored against the words typed and any filters applied, so a name or headline beat outranks a
mention buried in a bio, and a word that starts a value outranks one found in the middle of it.

- **Find talent** scores each freelancer against the search words and the `is` beat conditions in
  [`buildTalentQuery`](./lib/talent.ts). The score is part of the query, so the 60-row cap keeps the
  best matches rather than the first 60, and a beat-condition hit on a headline beat (+6) outranks
  one where the beat is only tagged (+3). With several beat conditions the best hit counts. Free
  right now, then name, still settle ties.
- **Assignments** (the task feed and the editor desk) rank the list they already filtered with
  [`rankBy`](./app/utils/relevance.utils.ts). *Sort by* offers **Relevance** and **Deadline**, each
  ascending or descending. **Relevance (descending)** is the default: newest first until someone
  searches, then closest match. **Deadline** ignores the search when ordering.
- **The roster page** keeps its own order control: choosing **Relevance** under *Sort by* ranks the
  roster against its search box, so an editor can hunt through a long shortlist the same way.

The weights live in `RELEVANCE_WEIGHTS` in
[`app/utils/relevance.utils.ts`](./app/utils/relevance.utils.ts) and are interpolated into the SQL
where ranking runs in the database, so the two cannot drift apart. Filters decide *which* rows match
exactly as before; only the order changes, and with no search text every list keeps its existing
order.

## Work (business) email verification

An editor's work email is proven through Clerk instead of being taken at face value, and Clerk
refuses to attach one email address to two accounts, so the same work email can never verify
twice:

1. The editor step calls `user.createEmailAddress({ email })` then
   `emailAddress.prepareVerification({ strategy: 'email_code' })`, so Clerk emails the one-time
   code. An address already verified on the account (for example the sign-up email) is accepted
   straight away.
2. **Verify** calls `emailAddress.attemptVerification({ code })`, and only a `verified` address
   completes the step. Consumer inboxes (Gmail, Outlook, Yahoo, …) are refused in the form
   because they don't prove a newsroom.
3. `POST /api/onboarding` re-checks the submitted address against the account's verified Clerk
   addresses (`currentUser()` in [`app/api/onboarding/route.ts`](./app/api/onboarding/route.ts)),
   so the flow cannot be bypassed from the client. Editing the work email clears the flag, so a
   new address has to be proven again.

No extra configuration is needed — Clerk sends the code. Adjust the email copy in the Clerk
Dashboard under Customization → Emails → Verification code.

## Age verification

Onboarding asks for a date of birth on the step after the role picker and refuses anyone under
`MINIMUM_AGE` (18) in [`app/utils/validation.utils.ts`](./app/utils/validation.utils.ts).

The date of birth is **never stored and never sent anywhere**:

- it lives only in the onboarding form state (`ProfileData.dateOfBirth`), which is not part of the
  payload `POST /api/onboarding` accepts and is not written to any table;
- the age check runs in the browser (`ageFrom` / `validateAge`), so the value never reaches the
  server, the logs or the database;
- reopening onboarding to add a role skips the step, because that person already completed it.

Because a self-reported date cannot be independently confirmed, the gate is a policy and UX
control rather than a security boundary. If it needs to be stricter later, compare the date on the
server and discard it without writing it.

## Profile photo uploads

Onboarding collects an optional profile photo on the first profile step. The browser
posts the file to `POST /api/uploads/photo`, which validates it (JPEG, PNG or WebP,
5 MB maximum, and the bytes must match the declared type) and stores it in the
project's S3 bucket. Only the object key is saved, in `users.photo_key`; because the
bucket is private, `lib/s3.ts` signs a short-lived GET URL whenever a photo is shown.

Photos are uploaded to a Railway bucket (`user-images`). Wire its S3-compatible
credentials to the app service:

```bash
eval "$(railway bucket credentials --bucket user-images)"   # prints the AWS_* values
railway variable set \
  AWS_ENDPOINT_URL="$AWS_ENDPOINT_URL" \
  AWS_ACCESS_KEY_ID="$AWS_ACCESS_KEY_ID" \
  AWS_SECRET_ACCESS_KEY="$AWS_SECRET_ACCESS_KEY" \
  AWS_S3_BUCKET_NAME="$AWS_S3_BUCKET_NAME" \
  AWS_DEFAULT_REGION="$AWS_DEFAULT_REGION" \
  --service se-iij-freelance-marketplace
```

The code reads the same names Railway's bucket credentials use, so any S3-compatible
host works. Optional knobs:

| Variable | Default | Purpose |
|---|---|---|
| `S3_PHOTO_PREFIX` | `photos` | Key prefix; objects live under `<prefix>/<clerk user id>/` |
| `S3_PHOTO_URL_TTL_SECONDS` | `3600` | Lifetime of a signed GET URL |
| `S3_FORCE_PATH_STYLE` | unset | Set to `true` for MinIO/LocalStack |

Without `AWS_S3_BUCKET_NAME` photo storage reports itself as unconfigured and uploads
are rejected, so the rest of the app keeps working. Run `npm run db:migrate` to add
the `users.photo_key` column. Replacing a photo writes a new object; the previous one
is left in the bucket.

## Reporting accounts, assignments and pitches

Every signed-in person can raise a flag on a person's account, an assignment or a pitch: the
small flag on talent and roster cards, on assignment cards and in the assignment drawer, and in
the editor's pitch inbox opens a short reason form. [`POST /api/flags`](./app/api/flags/route.ts)
takes the reporter from the session and reads the target's current name or title from the
database, so the queue cannot be filled with a false label from the browser. A person cannot
flag their own content, and a second flag on the same target while one is still open is
acknowledged without being stored twice.

Flags land in `/admin` beside account appeals. The team can mark one in review, resolve it or
dismiss it, and every decision stays in the Done tab where it can be changed or reopened.
[`PATCH /api/admin/flags/[id]`](<./app/api/admin/flags/[id]/route.ts>) is admin-only. Run
`npm run db:migrate` to add the `content_flags` table.

## Suspensions and appeals

**Admin → Accounts** suspends or reactivates a person. Suspending needs a reason of up to 500
characters and blocks sign-in; it deletes nothing, and an admin cannot suspend their own account.

A suspended person can appeal at `/appeal` with up to 2,000 characters. The form gives everyone the
same answer, so it cannot be used to find out who is suspended. Appeals land in the admin inbox, and
reactivating the account closes any that are waiting.

## Rosters and favorites

An editor's roster is a saved shortlist, not a membership request. Saving someone from
[Find talent](./app/dashboard/talent/page.tsx) or the [roster page](./app/dashboard/roster/page.tsx)
adds them straight away, so they appear on the desk and can be assigned without waiting for an
answer. Roster membership is not checked when a freelancer pitches an editor either.

The optional "Notify them" checkbox in the add dialog is the only part that reaches the freelancer.
They see the editor under "Saved by editors" and can accept or decline, but the answer only tells
the editor whether they are interested — it never changes the roster. A silent favorite starts as
`accepted` with `notified = false`, so it stays private; a notified one starts as `pending` with
`notified = true`.

An editor can also add someone who has not signed up yet by entering their email. The address sits
in `roster_contacts` and is drawn on the roster as an invitation card. When that address finishes
onboarding as a freelancer, the matching rows move to `roster_invites` and the person appears as a
normal account. With the notify flag on, Clerk sends a sign-up invitation email; if the send fails,
the address is still saved so the editor can try again.

Saving an account is one row in `roster_invites`; saving an email is one row in
`roster_contacts`. Removing either deletes that row. Run `npm run db:migrate` to add the
`roster_invites.notified` column and the `roster_contacts` table.

The heart on a freelancer card marks a favorite. Favorites are kept in the current browser, separate
from the roster, and the roster can be filtered to them.

## Organizations and editors

A newsroom page is created at `/organizations/signup` or during editor onboarding. It needs a name,
website, city, reach (**Local**, **US only** or **Global**), tagline, description and at least one
beat; a typical rate is optional. Each account has one page, and posting again replaces it. Pages live
in the `organizations` table.

Freelancers browse posted pages under **Organizations**, and the editors who have signed up under
**Editors**. An editor's own **Organization** page shows the posts and colleagues of the newsroom on
their profile.

## Viewing the app as a user

The team can look at the marketplace exactly as one person sees it without signing in as them.
**Admin → Accounts** has a "View as freelancer" / "View as editor" button on each row; someone who
works both sides gets both buttons. Either opens that person's workspace with a banner across the
top and an **Exit view** button.

The switch is a signed, http-only cookie (`sm_view_as`) that lasts 30 minutes. It is bound to the
admin who started it, so copying it into another browser does nothing, and middleware clears it if
that person is no longer an admin. [`lib/viewAs.ts`](./lib/viewAs.ts) resolves the acting user for
every page and loader, while [`lib/viewAsCookie.ts`](./lib/viewAsCookie.ts) verifies the cookie in
middleware without touching the database.

Viewing is **read-only**: middleware rejects every `POST`, `PATCH`, `PUT` and `DELETE` under `/api`
(except the team's own `/api/admin` routes), hides the create actions in the header, and keeps the
pitch composer and the person's own sign-in settings off limits. Each viewing writes a
`view_as_sessions` row — who looked, at whom, which workspace, and when they left — and the exit
button closes it.

Signing uses `VIEW_AS_SECRET` when set and falls back to `CLERK_SECRET_KEY`. If neither is present,
the button says viewing is not configured rather than issuing an unsigned cookie. Run
`npm run db:migrate` to add the `view_as_sessions` table.

## Free right now timer

The "I'm free right now" switch on the profile card and in the settings availability
form sets `users.available_now` and stores when it should stop in
`users.available_until`. Switching the flag on starts at the end of the person's local
day; the picker under the switch offers 30 minutes, 1 hour, 2 hours, "until end of day"
or a hand-picked time up to three days out. Switching it off clears the timer too.

Nothing sweeps the table: every read treats a flag whose timer has passed as off. The
roster, the talent search (including its "available now" filter and ordering) and the
profile and availability APIs all check the timestamp, and the roster note reads
"Free until 3:30 PM" while a timer is running. A row saved before this change has no
timer and stays free until the person switches it off.

Run `npm run db:migrate` to add the `users.available_until` column.

Apart from this switch, a freelancer sets a time zone, usual working days and hours, and single dates
that differ. Editors see the result on their roster and in Find talent.

## Deployment

The app runs on [Railway](https://railway.com/) as an app service with a PostgreSQL service and a
storage bucket. Railway deploys `main` to production, so merging a pull request releases it.

- Set the [environment variables](#environment-variables) on the app service.
- A deploy does not change the database. When a change touches [`db/schema.sql`](./db/schema.sql),
  run `npm run db:migrate` against the production database ([details](#migrations-in-ci)).
- Profile photos need the bucket credentials ([details](#profile-photo-uploads)).

## Troubleshooting

| Problem | What to do |
|---|---|
| `DATABASE_URL is required to run the database migration` | The script did not read `.env.local`. Run `export DOTENV_CONFIG_PATH=.env.local` and try again |
| `db:migrate` cannot reach a Railway database from your computer | The private hostname works only inside Railway; use the database's public connection string |
| A page or API fails on a missing table or column | Run `npm run db:migrate` against that database |
| Photo uploads are rejected | Set `AWS_S3_BUCKET_NAME` and the other `AWS_*` variables |
| The seeded admin is asked for an email code | `example.com` cannot receive mail; see [Seeding a dev admin account](#seeding-a-dev-admin-account) |
| "View as" says it is not configured | Set `VIEW_AS_SECRET` or `CLERK_SECRET_KEY` |

## Known issues and limitations

- Some sample data and placeholder content remain.
- Parts of the assignment and application workflow could be more complete.
- Notifications are limited.
- Some checks and preferences are handled only in the browser.
- Parts of the feature guides in [`docs/`](./docs) are out of date.

## Handoff notes

For the team that picks this up next.

- **Get access first:** Railway (hosting, database and photo bucket), the Clerk Dashboard and this
  repository. Ask BU Spark! for them.
- **Merging releases:** whatever reaches `main` is deployed to production.
- **Migrate by hand:** after a change to [`db/schema.sql`](./db/schema.sql), run `npm run db:migrate`
  against the production database.
- **Client decision:** the Institute's logo and its animation stay as they are.
- **Where to start:** review [Known issues](#known-issues-and-limitations) with the client and agree on priorities.

## Contributing

1. Branch from `main`.
2. Make the change, with tests beside the code, and update this README if behaviour changes.
3. Run `npm run lint` and `npm test`.
4. Open a pull request against `main` using the [template](./.github/pull_request_template.md), and check
   that CI passes before merging.

Schema changes go in [`db/schema.sql`](./db/schema.sql) and must be safe to run more than once.
[`VERSIONING.md`](./VERSIONING.md) explains how dependency and Node versions are managed.

## Credits

Story Match is built with [BU Spark!](https://github.com/BU-Spark) for the Institute for Independent
Journalists. See the
[contributors](https://github.com/BU-Spark/se-iij-freelance-marketplace/graphs/contributors).

## License

Released under the [GNU General Public License v3.0](./LICENSE).
