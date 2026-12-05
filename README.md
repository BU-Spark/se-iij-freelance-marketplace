This is a template for Spark! DS 519 projects. It has pre-configured eslint.config.mjs - ([`ESLint`](https://eslint.org/)) and .prettierrc - ([`Prettier`](https://prettier.io/)) to reflect industry standard development guidelines.

## Architecture

How the server code fits together — `middleware.ts`, the `app/api/**` route handlers, and the
`lib/**` data-access modules — is mapped with diagrams in
[`docs/architecture.md`](./docs/architecture.md).

## Setting Up Your Developer Experience

To get the most out of ESLint and Prettier, It is recommended to make the changes to you IDE:

#### Add this code to your _.vscode/settings.json_

```json
{
  "editor.formatOnSave": true,
  "[javascript]": {
    "editor.defaultFormatter": "esbenp.prettier-vscode"
  },
  "[typescript]": {
    "editor.defaultFormatter": "esbenp.prettier-vscode"
  }
}
```

#### Download these VSCode extensions:

- [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint)
- [Prettier](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode)

## Getting Started

This template uses Next.js. If you havent used Next before or need more information, take a look here:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

To run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to see the result. Do not use Microsoft Edge 🤮

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## Testing Your Application

This template comes pre-configured with a robust testing setup to help you ensure code quality and maintainability. We use [Jest](https://jestjs.io/) as the testing framework and [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/) for testing React components.

<details>
  <summary><strong>Key Testing Features & Configuration</strong></summary>

#### Integrated Tools

- **Jest:** A delightful JavaScript Testing Framework with a focus on simplicity. It works out of the box for most Next.js projects.
- **React Testing Library (RTL):** Provides light-weight utility functions on top of `react-dom` and `react-dom/test-utils`, in a way that encourages better testing practices. Its primary guiding principle is: _"The more your tests resemble the way your software is used, the more confidence they can give you."_
- **`@testing-library/jest-dom`:** Custom Jest matchers to extend Jest with useful assertions for DOM states (e.g., `toBeInTheDocument()`, `toHaveClass()`).

#### Configuration Files

- **`jest.config.ts`:** The main configuration file for Jest. It defines how Jest discovers and runs your tests, what environment to use (e.g., `jsdom` for browser-like environment), and any transformations needed (e.g., using `ts-node` for TypeScript).
- **`jest.setup.ts`:** This file is run before each test suite. It's used for global test setup, such as importing `@testing-library/jest-dom` to make its matchers available in all tests, or for setting up global mocks (like the `window.matchMedia` mock included in this template).

#### Test File Location

- Tests are co-located with the components or modules they are testing. For example, tests for `MyComponent.tsx` would typically be in a file named `MyComponent.test.tsx` within the same directory. This makes it easy to find and manage tests alongside the code they cover. Our `jest.config.ts` is set up to discover these `*.test.tsx` (and `*.test.ts`) files.

</details>

<details>
  <summary><strong>Running Tests</strong></summary>

You can run your tests using the following npm scripts:

- **`npm test`**: Runs all tests once. This is also the command used by the automated pre-commit and pre-push hooks.
  ```bash
  npm test
  ```
- **`npm run test:watch`**: Runs tests in watch mode. Jest will re-run tests related to changed files, which is very useful during development.
  ```bash
  npm run test:watch
  ```
- **`npm run test:coverage`**: Runs all tests and generates a code coverage report. This helps you see what percentage of your codebase is covered by tests. The report will be generated in a `coverage/` directory.
  ```bash
  npm run test:coverage
  ```
  </details>

<details>
  <summary><strong>Automated Testing with Husky</strong></summary>

To maintain code quality and prevent regressions, this template uses [Husky](https://typicode.github.io/husky/) to manage Git hooks. The following hooks are configured:

- **`pre-commit`**: Before any commit is finalized, this hook runs:
  1.  `npx lint-staged`: Lints and formats staged files (`*.{js,jsx,ts,tsx}`) using ESLint and Prettier.
  2.  `npm test`: Runs the entire test suite.
      If either linting/formatting fails or any test fails, the commit will be aborted, allowing you to fix the issues before committing.

- **`pre-push`**: Before any push to a remote repository, this hook runs:
  1.  `npm test`: Runs the entire test suite.
      If any test fails, the push will be aborted.

This ensures that your codebase remains well-formatted, lint-free, and that all tests are passing before changes are shared or integrated.

</details>

<details>
  <summary><strong>Testing Philosophy</strong></summary>

- **Focus on User Behavior:** Write tests that verify the functionality of your components from a user's perspective. React Testing Library encourages this by providing utilities to query and interact with the DOM in a way similar to how a user would.
- **Unit & Integration Tests:** Aim for a healthy mix of unit tests (testing individual functions or components in isolation) and integration tests (testing how multiple components work together).
- **Confidence, Not Coverage Alone:** While code coverage is a useful metric, the primary goal of testing is to give you confidence that your application works as expected. Prioritize tests that cover critical user flows and complex logic.
- **Readable and Maintainable Tests:** Write clear, concise, and well-structured tests. Like your application code, test code should also be maintainable.
</details>

## Managing Environment Variables

Properly managing environment variables is crucial for security and for configuring your application differently across various environments (development, testing, production). Next.js has built-in support for environment variables.

- **Key File: `.env.local`**: Use this for your local development. It **must** be added to `.gitignore` to protect sensitive information like API keys.
- **Client-Side Variables**: To expose a variable to the browser, prefix it with `NEXT_PUBLIC_` (e.g., `NEXT_PUBLIC_ANALYTICS_ID`). These are accessible via `process.env.NEXT_PUBLIC_YOUR_VARIABLE`. **Never store secrets in `NEXT_PUBLIC_` variables.**
- **Server-Side Variables**: Variables without the `NEXT_PUBLIC_` prefix (e.g., `DATABASE_URL`) are only available server-side via `process.env.YOUR_VARIABLE`.
- **Viewing as a user**: `VIEW_AS_SECRET` (optional) signs the admin's read-only "view as" cookie. When it is unset, `CLERK_SECRET_KEY` is used instead.
- **Best Practice: `.env.example`**: Create an `.env.example` file in your project root. This file should list all environment variables your application needs, with placeholder values. It **should be committed to version control** as a template for other developers.

For more comprehensive details, refer to the [official Next.js documentation on environment variables](https://nextjs.org/docs/pages/building-your-application/configuring/environment-variables).

## Adding Additional Tech

Most projects will require the use of other technologies. Below are a few guides and recommedations for integrating commonly used software into your Next.js project.

- [Next.js Setup w/ Prisma](https://www.dhiwise.com/post/the-ultimate-guide-to-next-js-prisma-setup)
- [Emotion & Next.js](https://www.dhiwise.com/post/implementing-nextjs-emotions-in-your-project) - Emotion is the default CSS-in JS library for all new Spark! projects. Use Emotion instead of styled-components, as styled-components is not as easily compatible with Server Side Rendering, or Typed CSS variables. Emotion is also more readily compatible with a wide array of component libraries.
- [Clerk Setup w/ Next.js](https://clerk.com/docs/quickstarts/nextjs) - Clerk will be the default user authentication software for all new Spark! projects. Please reach out to Omar for creating and retrieving API keys for your project. Do NOT use firebase/auth even if your project uses Firestore.
- ### Component Libraries
  All new projects will be required to use a [design system](https://www.figma.com/blog/design-systems-101-what-is-a-design-system/) You will receive designs from your DS488 design team which will utilize a design kit. Use the corresponding component library to implement those designs on the front end of your project.

## Database setup

Onboarding profiles are saved through `POST /api/onboarding` to PostgreSQL using the
server-only `DATABASE_URL`. Apply [`db/schema.sql`](./db/schema.sql) to the configured
database before running the app. The endpoint links each record to the authenticated
Clerk user and updates the profile if onboarding is submitted again. The onboarding
tables are `users`, `editors`, and `freelancers`, matching the domain models in
`app/types/user.types.ts`.

Editors publish assignments through `POST /api/assignments`, which stores them in the
`assignments` table. The `/dashboard/assignments` discovery page reads the open rows
directly from that table on the server and is rendered dynamically, so a newly posted
assignment appears on the next request. The editor dashboard and the freelancer task feed
load the same rows, so what people see is exactly what an organization posted — there is no
sample data to fall back on, and an empty desk simply says nothing is open.

Whoever wrote a post is the only person who may edit, delete or assign it. Colleagues in the
same organization can read it on the organization page, and freelancers can read it while it
is open, but neither can change another person's post — the API answers 404 so ids from other
desks do not leak.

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

| Variable                | Default             | Purpose                                                 |
| ----------------------- | ------------------- | ------------------------------------------------------- |
| `SEED_ADMIN_EMAIL`      | `admin@example.com` | Placeholder address; replace it with the real one later |
| `SEED_ADMIN_FIRST_NAME` | `Story`             |                                                         |
| `SEED_ADMIN_LAST_NAME`  | `Match Admin`       |                                                         |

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

## Applying to assignments

A freelancer applies from an open assignment on their desk with a note, links to published work
and, if the listed pay does not suit them, a proposed rate. Applications live in
`assignment_applications`, one per freelancer per assignment: sending again rewrites it and
withdrawing deletes it. Run `npm run db:migrate` to create the table.

Only the editor who posted the assignment reads them. Applications, "I'm interested" and
negotiate answers reach that editor's header inbox, which checks every 30 seconds, and are listed
under Applicants when the assignment is opened. Declines are not shown, no email is sent, and
nobody can apply to their own post. Someone who is both an editor and a freelancer can also read
other newsrooms' open assignments, so they have something to apply to.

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

**Find talent**, the **roster** and the freelancer **task feed** let people compose their own filters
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
single `is` condition per field. The roster and the task feed keep their conditions in page state, so
they reset on a reload. The `available=1` chip, the search box and the conditions are all applied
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
- **Assignments** (the freelancer directory, the task feed and the editor desk's assignment column)
  rank the list they already filtered with [`rankBy`](./app/utils/relevance.utils.ts), with recency
  or deadline as the tie-break. The desk's roster column ranks people the same way.
- **The roster page** keeps its own order control: choosing **Relevance** under _Sort by_ ranks the
  roster against its search box, so an editor can hunt through a long shortlist the same way.
- **The freelancer task feed** has the same _Sort by_ choice: **Relevance** (the default) leads with
  the closest match and falls back to deadline, while **Deadline** keeps the due-soonest task first
  even while a search narrows the list.

The weights live in `RELEVANCE_WEIGHTS` in
[`app/utils/relevance.utils.ts`](./app/utils/relevance.utils.ts) and are interpolated into the SQL
where ranking runs in the database, so the two cannot drift apart. Filters decide _which_ rows match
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

| Variable                   | Default  | Purpose                                                    |
| -------------------------- | -------- | ---------------------------------------------------------- |
| `S3_PHOTO_PREFIX`          | `photos` | Key prefix; objects live under `<prefix>/<clerk user id>/` |
| `S3_PHOTO_URL_TTL_SECONDS` | `3600`   | Lifetime of a signed GET URL                               |
| `S3_FORCE_PATH_STYLE`      | unset    | Set to `true` for MinIO/LocalStack                         |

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
[`PATCH /api/admin/flags/[id]`](./app/api/admin/flags/[id]/route.ts) is admin-only. Run
`npm run db:migrate` to add the `content_flags` table.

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
form sets `users.available_now` and, from this release, stores when it should stop in
`users.available_until`. Switching the flag on starts at the end of the person's local
day; the picker under the switch offers 30 minutes, 1 hour, 2 hours, "until end of day"
or a hand-picked time up to three days out. Switching it off clears the timer too.

Nothing sweeps the table: every read treats a flag whose timer has passed as off. The
roster, the talent search (including its "available now" filter and ordering) and the
profile and availability APIs all check the timestamp, and the roster note reads
"Free until 3:30 PM" while a timer is running. A row saved before this change has no
timer and stays free until the person switches it off.

Run `npm run db:migrate` to add the `users.available_until` column.
