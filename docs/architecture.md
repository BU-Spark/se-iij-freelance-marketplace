# Architecture: how the server code fits together

This doc maps the **server layer** of Story Match: `middleware.ts`, the route handlers under
`app/api/**`, and the data-access modules under `lib/**`. UI pages, components and client hooks are
out of scope; they appear only as the origin of the requests.

The diagrams were built from a named-import audit of every `lib/*.ts` module and every
`app/api/**/route.ts` file, so edges represent functions that are actually referenced, not just
files that mention each other. Re-run that audit when adding routes or modules.

## Contents

- [1. At a glance](#1-at-a-glance)
- [2. Shared primitives](#2-shared-primitives)
- [3. Module graph](#3-module-graph)
- [4. Feature graphs](#4-feature-graphs)
  - [Assignments and applications](#41-assignments-and-applications)
  - [Pitches and messages](#42-pitches-and-messages)
  - [Roster and invitations](#43-roster-and-invitations)
  - [Profile, availability and photos](#44-profile-availability-and-photos)
  - [Talent search and favorites](#45-talent-search-and-favorites)
  - [Admin area](#46-admin-area)
  - [Organizations and onboarding](#47-organizations-and-onboarding)
  - [Public and account endpoints](#48-public-and-account-endpoints)
- [5. Route reference table](#5-route-reference-table)
- [6. Conventions and gotchas](#6-conventions-and-gotchas)

## 1. At a glance

Every request has the same spine: Clerk middleware decides whether the request survives, a route
handler works out **who the request is being answered as**, calls one or more `lib` functions, and
those functions talk to Postgres through a single pooled client. Two side services hang off the
spine: Clerk (session + admin metadata) and S3 (private profile photos, served as signed URLs).

```mermaid
flowchart LR
  subgraph Client["Client (out of scope)"]
    UI["pages / components / hooks"]
  end

  subgraph Edge["Edge"]
    MW["middleware.ts<br/>route matchers + view-as guard"]
  end

  subgraph API["app/api/** (34 route handlers)"]
    R["route.ts<br/>runtime = nodejs"]
  end

  subgraph Lib["lib/** (24 modules)"]
    L["data access + identity helpers"]
  end

  PG[("Postgres")]
  Clerk[["Clerk<br/>session + public metadata"]]
  S3[["S3 bucket<br/>private photos"]]

  UI -->|"fetch /api/*"| MW
  MW -->|"/api/* or /dashboard/*"| R
  R -->|"function calls"| L
  L -->|"db.query / db.connect"| PG

  MW -.->|"clerkMiddleware, getUser"| Clerk
  L -.->|"currentUser"| Clerk
  L -.->|"putObject, getSignedUrl"| S3
```

**Layers, in order of control flow**

| Layer                 | Responsibility                                                                                                 | Depends on                            |
| --------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `middleware.ts`       | Public vs. protected routes, admin-only pages, onboarding gate, read-only enforcement while viewing as someone | `lib/auth`, `lib/viewAsCookie`, Clerk |
| `app/api/**/route.ts` | Parse and validate the body, resolve the acting user, call loaders/writers, shape the response                 | `lib/*`, `app/utils/*`                |
| `lib/*`               | SQL, row→model mapping, permission predicates, identity resolution                                             | `lib/db`, Clerk, S3                   |
| `lib/db.ts`           | One shared `pg.Pool` (`db.query`, `db.connect` for transactions)                                               | `DATABASE_URL`                        |

## 2. Shared primitives

Five things most routes depend on. Learn these and the rest of the graphs read as variations.

```mermaid
flowchart TD
  subgraph Routes["Route handlers"]
    pub["public routes<br/>appeals, auth/destination, organizations"]
    user["signed-in routes<br/>assignments, pitches, roster, profile, …"]
    admin["admin routes<br/>/api/admin/**"]
  end

  subgraph Guards["lib/apiGuards.ts"]
    team["requireTeam()"]
    role["requireProfileRole(role)"]
  end

  subgraph Identity["Identity"]
    acting["viewAs.getActingSession()<br/>viewAs.getActingUserId()"]
    adminCheck["auth.isSignedInUserAdmin()<br/>auth.isAdminMetadata()"]
    landing["auth.landingPathFor()"]
    roleLoad["profile.loadProfileRoles()"]
  end

  subgraph Token["View-as cookie"]
    cookie["viewAsCookie<br/>signViewAsCookie / verifyViewAsCookieValue"]
    audit["viewAsAudit<br/>recordViewAsStart / recordViewAsEnd"]
  end

  db[("db")]
  mw["middleware.ts<br/>readViewAs()"]
  clerk[["Clerk"]]

  admin --> team
  user --> role
  user --> acting
  pub --> landing
  team -->|"auth()"| clerk
  team --> adminCheck
  adminCheck --> clerk
  role -->|"auth()"| clerk
  role --> roleLoad
  roleLoad --> db
  acting --> cookie
  mw --> cookie
  mw -->|"isAdminMetadata"| adminCheck
  admin --> audit
  user -->|"db.query"| db
  admin -->|"db.query"| db
```

### `lib/db.ts` — the one pool

`db` is a module-scoped `pg.Pool`, cached on `globalThis` outside production so hot reloads do not
leak connections. Nearly every loader calls `db.query(...)`.

Four route handlers also call `db.connect()` to hold a client across statements in one transaction:
`POST /api/assignments`, `PATCH /api/profile`, `PATCH /api/profile/availability`, and
`POST /api/onboarding`. `lib/beats.moveBeat` does the same internally for reordering.

### `lib/viewAs.ts` — whose data a request sees

`getActingSession()` is the single decision point:

- no session → `{ actorClerkId: null, actingClerkId: null, viewAs: null }`
- normal session → actor and acting user are the same
- a **verified** view-as cookie that belongs to the signed-in user → `actingClerkId` becomes the
  viewed person, and `viewAs` is populated

`getActingUserId()` is the shorthand every loader-level route uses. The cookie is only honoured when
its signature is valid **and** `payload.a` matches the signed-in Clerk id, so a copied cookie is
useless in another browser. Anything unexpected falls back to the real account.

`lib/viewAs.ts` also re-exports the cookie constants and sign/verify helpers from
`lib/viewAsCookie.ts`, so routes import from `viewAs` and never touch the crypto module directly.

### `lib/auth.ts` — who is on the team

Admin is not a marketplace role (the database only knows `editor` and `freelancer`); it lives in the
Clerk user's **public metadata** as `{ role: 'admin' }` or `{ roles: ['admin'] }`.

| Function                                     | Used by                                                      |
| -------------------------------------------- | ------------------------------------------------------------ |
| `isAdminMetadata(publicMetadata)`            | `middleware.ts` (pure, no network)                           |
| `isAdminUser(user)` / `landingPathFor(user)` | `GET /api/auth/destination`                                  |
| `isSignedInUserAdmin()`                      | only `apiGuards.requireTeam()` (calls Clerk `currentUser()`) |

No route calls `isSignedInUserAdmin()` directly — `lib/apiGuards.ts` (below) wraps it and fails closed
(a Clerk outage reads as "not an admin").

### `lib/apiGuards.ts` — route-level permission gates

Middleware guards **pages**, not `/api`, so every protected route re-checks its permission inside the
handler. `apiGuards` is the one place that does it. A guard answers either
`{ allowed: true, userId }` or `{ allowed: false, response }`, and the route passes its own wording so
each feature keeps the messages it wrote.

| Export                               | Checks                                                       | Used by                                          |
| ------------------------------------ | ------------------------------------------------------------ | ------------------------------------------------ |
| `requireTeam(messages)`              | signed in **and** Clerk public metadata says admin           | all 9 `/api/admin/**` routes                     |
| `requireProfileRole(role, messages)` | signed in **and** `profile.loadProfileRoles` includes `role` | the 4 roster routes (`editor`, one `freelancer`) |
| `refuse(error, status)`              | — (builds the JSON error body)                               | admin, assignment, pitch and onboarding routes   |

Two details worth knowing:

- `requireProfileRole` separates a failed profile lookup (`lookupFailure` → 500) from a genuine
  "not allowed" (403), so a database blip never tells an editor they are not an editor.
- `requireTeam` fails closed: if Clerk cannot answer, nobody is on the team.

### `lib/viewAsCookie.ts` + `lib/viewAsAudit.ts` — impersonation

| Function                         | Purpose                                                          |
| -------------------------------- | ---------------------------------------------------------------- |
| `signViewAsCookie(session)`      | HMAC-signed payload with a 30-minute TTL (`VIEW_AS_TTL_SECONDS`) |
| `verifyViewAsCookieValue(value)` | Signature + expiry check; returns `null` on any problem          |
| `toSession` / `toPayload`        | Convert between the stored payload and the app model             |
| `recordViewAsStart(...)`         | Opens a `view_as_sessions` row when an admin starts viewing      |
| `recordViewAsEnd(id)`            | Closes that row; safe to call twice                              |

`viewAsAudit` imports only the `ViewAsRole` **type** from `viewAsCookie`, so the audit trail has no
runtime dependency on the cookie code.

### `middleware.ts` — the gate

`middleware.ts` imports exactly two things from `lib`: `isAdminMetadata` and the cookie helpers.

- Public: `/`, `/login(.*)`, `/signup(.*)`, `/forgot-password(.*)`, `/appeal(.*)`
- Protected: `/dashboard(.*)`, `/onboarding(.*)`
- Admin pages: `/admin(.*)` (checked against Clerk public metadata)
- While viewing as someone: **all non-admin API writes are blocked** (`POST`, `PUT`, `PATCH`,
  `DELETE`). `/api/admin/**` is exempt because it acts on the team's own behalf — notably the
  `DELETE /api/admin/view-as` that ends the session.
- Own-account-only pages (e.g. `/dashboard/settings/security`) and the pitch composer redirect away
  during view-as, because they belong to the signed-in person rather than the one being viewed.

## 3. Module graph

`lib` modules and the functions they import from each other. Every data module also depends on
`lib/db.ts`; that edge is shown once from the group to keep the graph readable.

```mermaid
flowchart LR
  subgraph Access["Identity and access"]
    auth["auth"]
    guards["apiGuards"]
    viewAs["viewAs"]
    cookie["viewAsCookie"]
    audit["viewAsAudit"]
    workspace["workspace"]
  end

  subgraph Data["Data access"]
    profile["profile"]
    assignments["assignments"]
    applications["applications"]
    pitches["pitches"]
    roster["roster"]
    talent["talent"]
    accounts["accounts"]
    appeals["appeals"]
    flags["flags"]
    beats["beats"]
    homepage["homepageCopy"]
    organization["organization"]
    orgPages["organizationPages"]
    invitations["invitations"]
    users["users"]
    freelancerCols["freelancerColumns"]
    s3["s3"]
  end

  db[("db<br/>pg.Pool")]
  mw["middleware.ts"]

  guards -->|"isSignedInUserAdmin"| auth
  guards -->|"loadProfileRoles"| profile
  workspace -->|"loadProfileRoles"| profile
  workspace -->|"getActingUserId"| viewAs
  viewAs -->|"toSession, verifyViewAsCookieValue, VIEW_AS_COOKIE"| cookie
  audit -->|"ViewAsRole (type only)"| cookie
  audit -->|"userIdFor"| users
  roster -->|"sendRosterInvitation"| invitations
  roster -->|"userIdFor"| users
  roster -->|"FREELANCER_COLUMNS"| freelancerCols
  talent -->|"FREELANCER_COLUMNS"| freelancerCols

  mw -->|"isAdminMetadata"| auth
  mw -->|"VIEW_AS_COOKIE, verifyViewAsCookieValue"| cookie

  Data -->|"db.query / db.connect"| db
```

Only a handful of edges cross module boundaries inside `lib`, which is why the module graph is so
sparse:

1. `apiGuards → auth` (`isSignedInUserAdmin`) and `apiGuards → profile` (`loadProfileRoles`) — the
   route guards wrap the two permission lookups.
2. `roster → invitations` — `inviteFreelancers` emails the invitee through `sendRosterInvitation`.
3. `roster → users` and `viewAsAudit → users` — both need `userIdFor(clerkId)` to turn a Clerk id
   into a `users.id`; `lib/users.ts` owns that one query.
4. `roster → freelancerColumns` and `talent → freelancerColumns` — the roster cards and the talent
   directory read the same freelancer columns from `FREELANCER_COLUMNS`.
5. `viewAs → viewAsCookie` — session resolution verifies and decodes the cookie.
6. `viewAsAudit → viewAsCookie` — imports the `ViewAsRole` **type only** (no runtime dependency).
7. `workspace → profile` (`loadProfileRoles`) and `workspace → viewAs` (`getActingUserId`) — the
   workspace guard reads roles for the acting user.

`lib/users.ts` and `lib/freelancerColumns.ts` are deliberately tiny leaves: one query and one SQL
column list, extracted so `roster`, `talent` and `viewAsAudit` stop duplicating them.

## 4. Feature graphs

Each section lists the routes for one feature, the `lib` functions those routes call, and the tables
the module owns. Permission predicates are pure functions (no I/O) and are marked as such.

### 4.1 Assignments and applications

Two modules share this feature: `lib/assignments.ts` owns postings plus freelancer responses, and
`lib/applications.ts` owns a freelancer's application to a posting (with the editor's applicant list).

```mermaid
flowchart TD
  subgraph Routes["Routes"]
    r1["GET|POST /api/assignments"]
    r2["DELETE|PATCH /api/assignments/[id]"]
    r3["POST /api/assignments/[id]/assign"]
    r4["GET /api/assignments/[id]/applicants"]
    r5["GET /api/assignments/responses"]
    r6["DELETE|PUT /api/assignments/[id]/response"]
    r7["PUT|DELETE /api/assignments/[id]/application"]
    r8["GET /api/applications"]
  end

  acting["viewAs.getActingSession / getActingUserId"]

  subgraph Assign["lib/assignments.ts"]
    lav["loadAssignmentViewer"]
    perms["canEditAssignment<br/>canViewAssignment<br/>canAnswerAssignment<br/>belongsToViewer<br/>(pure)"]
    reads["listOpenAssignments<br/>listDeskAssignments<br/>getAssignment<br/>listAssignmentResponses"]
    writes["deleteAssignment<br/>assignFreelancer<br/>saveAssignmentResponse<br/>deleteAssignmentResponse"]
  end

  subgraph Apps["lib/applications.ts"]
    aReads["listApplicants<br/>listApplicantUpdates"]
    aWrites["saveApplication<br/>deleteApplication"]
  end

  tAssign[("assignments")]
  tResp[("assignment_responses")]
  tApps[("assignment_applications")]
  tUsers[("users / editors")]

  Routes --> acting
  acting --> lav
  r1 --> reads
  r2 --> perms
  r2 --> writes
  r3 --> perms
  r3 --> writes
  r4 --> perms
  r4 --> aReads
  r5 --> reads
  r6 --> perms
  r6 --> writes
  r7 --> aWrites
  r8 --> aReads

  reads --> tAssign
  reads --> tResp
  writes --> tAssign
  writes --> tResp
  aWrites --> tApps
  aReads --> tApps
  aReads --> tUsers
  lav --> tUsers
```

| Route                               | Methods           | Key functions                                                                                                                                     |
| ----------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/assignments`                  | `GET`, `POST`     | `getActingUserId`, `loadAssignmentViewer`, `listDeskAssignments` (GET, mapped with `toDeskAssignment`); POST inserts in a route-owned transaction |
| `/api/assignments/[id]`             | `DELETE`, `PATCH` | `getAssignment`, `canEditAssignment`, `deleteAssignment`; PATCH updates in a transaction                                                          |
| `/api/assignments/[id]/assign`      | `POST`            | `getAssignment`, `canEditAssignment`, `assignFreelancer`                                                                                          |
| `/api/assignments/[id]/applicants`  | `GET`             | `getAssignment`, `canEditAssignment`, `listApplicants`                                                                                            |
| `/api/assignments/responses`        | `GET`             | `loadAssignmentViewer`, `listAssignmentResponses`                                                                                                 |
| `/api/assignments/[id]/response`    | `DELETE`, `PUT`   | `getActingSession`, `getAssignment`, `canAnswerAssignment`, `saveAssignmentResponse`, `deleteAssignmentResponse`                                  |
| `/api/assignments/[id]/application` | `PUT`, `DELETE`   | `getActingSession`, `getAssignment`, `saveApplication`, `deleteApplication`                                                                       |
| `/api/applications`                 | `GET`             | `loadAssignmentViewer`, `listApplicantUpdates`                                                                                                    |

**How the permission predicates are used.** `loadAssignmentViewer` turns a Clerk id into
`{ userId, roles, organizationId }` by joining `users` and `editors`. The predicates then decide
visibility without extra queries:

- `belongsToViewer` — the posting is tied to the viewer's organization (or, for a posting with no
  organization, was created by the viewer)
- `authoredByViewer` — the viewer created the posting; an organization posting also requires they are
  still in that organization
- `canEditAssignment` — `authoredByViewer` **and** the viewer is an editor. Colleagues in the same
  organization can read an organization posting but cannot edit it
- `canViewAssignment` — editors: their organization's postings, plus open ones if they also freelance;
  everyone else: open postings only
- `canAnswerAssignment` — the assigned freelancer only

Editors only see open assignments their organization posted (or, before an organization exists,
their own posts); freelancers see every open assignment. `GET /api/assignments` serves both the desk
and the freelancer pitch picker.

### 4.2 Pitches and messages

`lib/pitches.ts` covers the whole conversation: the pitch, the editor's decision, and the chat
messages attached to it.

```mermaid
flowchart TD
  subgraph Routes["Routes"]
    p1["GET|POST /api/pitches"]
    p2["PATCH /api/pitches/[id]"]
    p3["GET|POST /api/pitches/[id]/messages"]
  end

  acting["viewAs.getActingSession / getActingUserId"]

  subgraph Lib["lib/pitches.ts"]
    viewer["loadPitchViewer"]
    perms["canViewPitch<br/>canEditPitch<br/>(pure)"]
    reads["listPitchesForEditor<br/>listPitchesForFreelancer<br/>getPitch<br/>listPitchMessages"]
    writes["createPitch<br/>setPitchStatus<br/>saveFeedback<br/>createPitchMessage"]
    lookup["findEditorByEmail"]
    map["toPitch / toMessage<br/>(pure mappers)"]
    status["STATUS_FOR_DECISION<br/>(re-export of pitch.utils)"]
  end

  tPitches[("pitches")]
  tMessages[("pitch_messages")]
  tUsers[("users")]

  Routes --> acting
  acting --> viewer
  p1 --> reads
  p1 --> writes
  p1 --> lookup
  p2 --> perms
  p2 --> writes
  p2 --> status
  p3 --> perms
  p3 --> reads
  p3 --> writes

  viewer --> tUsers
  lookup --> tUsers
  reads --> tPitches
  reads --> tMessages
  writes --> tPitches
  writes --> tMessages
  writes --> tUsers
  map -.-> reads
```

| Route                        | Methods       | Key functions                                                                                                                                 |
| ---------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/pitches`               | `GET`, `POST` | `getActingUserId`, `loadPitchViewer`, then `listPitchesForEditor` / `listPitchesForFreelancer`; POST uses `findEditorByEmail` + `createPitch` |
| `/api/pitches/[id]`          | `PATCH`       | `loadPitchViewer`, `getPitch`, `canEditPitch`, `setPitchStatus`, `saveFeedback`, `STATUS_FOR_DECISION`                                        |
| `/api/pitches/[id]/messages` | `GET`, `POST` | `getActingSession`, `loadPitchViewer`, `getPitch`, `canViewPitch`, `listPitchMessages`, `createPitchMessage`                                  |

**Pitch status is derived, not free-form.** `STATUS_FOR_DECISION` (from `app/utils/pitch.utils.ts`
and re-exported by `lib/pitches.ts`) maps an editor's decision + feedback to the stored status, so
the route and the library cannot disagree about what a decision means. `saveFeedback` writes the
decision and the matching status in one statement.

**Messages are scoped to the pitch.** The pitch id doubles as the chat `conversationId`; both sides
poll `listPitchMessages`, and only `canViewPitch` callers may read or append.

### 4.3 Roster and invitations

`lib/roster.ts` is the editor's saved freelancers: both people with accounts and email-only contacts
added before that person signs up. `lib/invitations.ts` sends the email.

```mermaid
flowchart TD
  subgraph Routes["Routes"]
    ro1["POST /api/roster/contacts"]
    ro2["DELETE /api/roster/contacts/[id]"]
    ro3["POST /api/roster/invites"]
    ro4["DELETE|PATCH /api/roster/invites/[id]"]
  end

  guard["apiGuards.requireProfileRole<br/>('editor', or 'freelancer' for invites)"]
  roleLoad["profile.loadProfileRoles"]

  subgraph Roster["lib/roster.ts"]
    lookups["loadEditorRoster<br/>listSavedIds<br/>listRoster"]
    contacts["addRosterContact<br/>removeRosterContact"]
    invites["inviteFreelancers<br/>removeFromRoster<br/>respondToInvite<br/>listInvitesForFreelancer"]
    upsert["membership upsert<br/>(shared by save and invite)"]
    link["linkRosterContacts(client, userId, email)"]
  end

  mail["invitations.sendRosterInvitation"]

  tRoster[("roster_contacts")]
  tInvites[("roster_invites")]
  tUsers[("users / editors / freelancers")]

  Routes --> guard
  guard --> roleLoad
  roleLoad --> tUsers
  ro1 --> contacts
  ro2 --> contacts
  ro3 --> invites
  ro4 --> invites

  contacts --> upsert
  invites --> upsert
  invites --> mail
  upsert --> tRoster
  contacts --> tRoster
  invites --> tInvites
  upsert --> tUsers
  lookups --> tUsers
  lookups --> tRoster
  link --> tRoster
```

| Route                       | Methods           | Key functions                                                                                       |
| --------------------------- | ----------------- | --------------------------------------------------------------------------------------------------- |
| `/api/roster/contacts`      | `POST`            | `apiGuards.requireProfileRole('editor')`, `addRosterContact`                                        |
| `/api/roster/contacts/[id]` | `DELETE`          | `apiGuards.requireProfileRole('editor')`, `removeRosterContact`                                     |
| `/api/roster/invites`       | `POST`            | `apiGuards.requireProfileRole('editor')`, `inviteFreelancers`                                       |
| `/api/roster/invites/[id]`  | `DELETE`, `PATCH` | `apiGuards.requireProfileRole` (`'editor'` / `'freelancer'`), `removeFromRoster`, `respondToInvite` |

**Why the guard runs first.** `roster` rows hang off the editor's `users` id, not their Clerk id, so
each route calls `requireProfileRole('editor', …)` — or `'freelancer'` for answering an invite — and
uses the returned `userId` for the library call. The guard reads `auth()` **directly**, not
`getActingUserId()`, which keeps a roster tied to the real account; middleware already blocks the
write during view-as. The membership upsert is shared by a direct save and by an invite email that
matches an existing freelancer, so both paths keep `roster_contacts` consistent.

`linkRosterContacts` is the odd one out: it takes a `PoolClient`, so only the onboarding transaction
calls it (see [4.7](#47-organizations-and-onboarding)) — it links pre-existing email-only contacts to
a brand-new account.

### 4.4 Profile, availability and photos

This feature is split between `lib` and route-owned SQL. `lib/profile.ts` reads the row and roles;
the profile and availability routes own their transactional writes because they span `users`,
`editors` and `freelancers`. `lib/s3.ts` stores and signs photos.

```mermaid
flowchart TD
  subgraph Routes["Routes"]
    pr1["GET|PATCH /api/profile"]
    pr2["GET|PATCH /api/profile/availability"]
    pr3["GET /api/profile/onboarding"]
    pr4["POST /api/uploads/photo"]
  end

  acting["viewAs.getActingUserId"]

  subgraph Profile["lib/profile.ts"]
    row["loadProfileRow"]
    roles["loadProfileRoles"]
    has["hasProfile"]
    ensure["ensureBasicUser"]
  end

  subgraph S3["lib/s3.ts"]
    s3util["isPhotoStorageConfigured<br/>photoKeyFor<br/>isPhotoKeyFor<br/>PHOTO_KEY_PREFIX"]
    s3io["putPhoto<br/>getSignedPhotoUrl"]
  end

  utils["profile / availability / photo utils<br/>(validation & mapping)"]

  tUsers[("users")]
  tEditors[("editors")]
  tFreelancers[("freelancers")]
  bucket[["S3 bucket"]]

  Routes --> acting
  pr1 --> acting
  pr2 --> acting
  pr3 --> row
  pr1 --> row
  pr1 --> s3io
  pr4 --> s3io
  pr4 --> s3util
  pr1 --> utils
  pr2 --> utils
  pr4 --> utils

  row --> tUsers
  row --> tEditors
  row --> tFreelancers
  roles --> tUsers
  pr1 -->|"route transaction"| tUsers
  pr1 -->|"route transaction"| tEditors
  pr1 -->|"route transaction"| tFreelancers
  pr2 -->|"route transaction"| tUsers
  pr2 -->|"route transaction"| tFreelancers
  s3io --> bucket
```

| Route                       | Methods        | Key functions                                                                                                                |
| --------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `/api/profile`              | `GET`, `PATCH` | `getActingUserId`, `loadProfileRow`, `isPhotoStorageConfigured`, `getSignedPhotoUrl`; PATCH in a transaction                 |
| `/api/profile/availability` | `GET`, `PATCH` | `getActingUserId`; reads and writes `users.available_*`, `editors.availability`, `freelancers.availability` in a transaction |
| `/api/profile/onboarding`   | `GET`          | `loadProfileRow` (decides whether onboarding is already done)                                                                |
| `/api/uploads/photo`        | `POST`         | `isPhotoStorageConfigured`, `photoKeyFor`, `putPhoto`, `getSignedPhotoUrl`                                                   |

**Photos never leak public URLs.** The bucket is private. `photoKeyFor` builds a per-user key
(`photos/<userId>/…`), `putPhoto` writes the bytes, and every read goes through `getSignedPhotoUrl`.
`isPhotoKeyFor` is the ownership check onboarding uses to ensure a submitted key came from that
user's own upload folder.

**Availability is role-scoped.** The same route reads/writes `users` flags plus whichever of
`editors`/`freelancers` matches the acting user's roles, which is why it needs one transaction.

### 4.5 Talent search and favorites

`lib/talent.ts` builds a dynamic SQL query from filter chips; `lib/roster.ts` supplies the editor's
saved ids so the directory can mark favorites.

```mermaid
flowchart TD
  talent["lib/talent.ts"]
  cols["freelancerColumns<br/>FREELANCER_COLUMNS"]
  bq["buildTalentQuery(filters)<br/>(pure SQL builder)"]
  st["searchTalent(filters, now)"]
  opts["listTalentFilterOptions"]
  clips["toClips(raw)<br/>(pure, drops non-http(s) links)"]

  rosterLib["lib/roster.ts"]
  saved["listSavedIds(editorClerkId)"]
  rosterTable[("roster_contacts / roster_invites")]
  users[("users / freelancers")]

  talent --> cols
  bq --> st
  st --> users
  opts --> users
  clips -.-> st
  saved --> rosterTable
```

`buildTalentQuery` is exported separately so the SQL can be unit-tested without a database; it
escapes `%`/`_` in LIKE terms and binds every value. `toClips` sanitizes portfolio links because they
end up in an `href`. The freelancer fields come from `FREELANCER_COLUMNS`, the same list
`lib/roster.ts` uses for its cards, so the two views cannot drift apart. There is no talent API
route — search runs in a server component (out of scope), so this module is reached from the page
layer.

### 4.6 Admin area

Admin routes share one gate (`apiGuards.requireTeam`, which wraps `isSignedInUserAdmin`) and each
module owns one queue or setting.

```mermaid
flowchart TD
  subgraph Routes["/api/admin/**"]
    g1["PATCH /api/admin/accounts/[id]"]
    g2["POST /api/admin/accounts/[id]/view-as"]
    g3["DELETE /api/admin/view-as"]
    g4["PATCH /api/admin/appeals/[id]"]
    g5["PATCH /api/admin/flags/[id]"]
    g6["POST /api/admin/beats"]
    g7["DELETE|PATCH /api/admin/beats/[id]"]
    g8["PUT /api/admin/homepage"]
    g9["PATCH /api/admin/me"]
  end

  gate["apiGuards.requireTeam<br/>(signed in + Clerk public metadata)"]

  subgraph Admin["lib/admin modules"]
    accounts["accounts<br/>getAccount, suspendAccount,<br/>reactivateAccount, listAdminAccounts,<br/>countAccountsByStatus"]
    appeals["appeals<br/>listOpenAppeals, countOpenAppeals,<br/>resolveAppeals, setAppealStatus"]
    flags["flags<br/>loadFlagTarget, submitFlag,<br/>listFlags, countFlagsByStatus,<br/>setFlagStatus"]
    beats["beats<br/>listBeats, addBeat, removeBeat,<br/>moveBeat, isMoveDirection"]
    home["homepageCopy<br/>getHomepageCopy, saveHomepageCopy"]
    audit["viewAsAudit<br/>recordViewAsStart/End"]
  end

  cookie["viewAsCookie<br/>signViewAsCookie, VIEW_AS_COOKIE"]

  tUsers[("users")]
  tAppeals[("account_appeals")]
  tFlags[("content_flags")]
  tBeats[("beats")]
  tHome[("homepage_copy")]
  tSessions[("view_as_sessions")]

  Routes --> gate
  g1 --> accounts
  g1 --> appeals
  g2 --> accounts
  g2 --> cookie
  g2 --> audit
  g3 --> cookie
  g3 --> audit
  g4 --> appeals
  g5 --> flags
  g6 --> beats
  g7 --> beats
  g8 --> home
  g9 -->|"direct UPDATE users"| tUsers

  accounts --> tUsers
  appeals --> tAppeals
  appeals --> tUsers
  flags --> tFlags
  beats --> tBeats
  home --> tHome
  audit --> tSessions
```

| Route                              | Methods           | Key functions                                                                 |
| ---------------------------------- | ----------------- | ----------------------------------------------------------------------------- |
| `/api/admin/accounts/[id]`         | `PATCH`           | `getAccount`, `suspendAccount` / `reactivateAccount`, `resolveAppeals`        |
| `/api/admin/accounts/[id]/view-as` | `POST`            | `getAccount`, `signViewAsCookie` + `VIEW_AS_TTL_SECONDS`, `recordViewAsStart` |
| `/api/admin/view-as`               | `DELETE`          | `verifyViewAsCookieValue`, `recordViewAsEnd`, clears the cookie               |
| `/api/admin/appeals/[id]`          | `PATCH`           | `setAppealStatus` (+ `AppealDecision` discriminator)                          |
| `/api/admin/flags/[id]`            | `PATCH`           | `setFlagStatus`                                                               |
| `/api/admin/beats`                 | `POST`            | `MAX_BEAT_NAME_LENGTH`, `addBeat`                                             |
| `/api/admin/beats/[id]`            | `DELETE`, `PATCH` | `removeBeat`; `isMoveDirection` + `moveBeat`                                  |
| `/api/admin/homepage`              | `PUT`             | `saveHomepageCopy`                                                            |
| `/api/admin/me`                    | `PATCH`           | `requireTeam`, then a direct `users` update (name only)                       |

**Cross-module behaviour worth knowing**

- Reactivating an account also resolves that person's open appeals (`resolveAppeals`), because
  reinstatement is the answer to the appeal; the two queues therefore do not drift.
- Flags are polymorphic: `loadFlagTarget` resolves an account / assignment / pitch id to a label and
  owner, and labels are copied at report time so the queue stays readable after edits or deletes.
- View-as is a cookie, not a DB session: starting it signs the cookie and opens an audit row;
  ending it clears the cookie and closes the row (idempotent).
- `beats.moveBeat` reorders inside a transaction so two rows cannot swap to the same position.

### 4.7 Organizations and onboarding

```mermaid
flowchart TD
  subgraph Routes["Routes"]
    o1["GET|POST /api/organizations"]
    o2["POST /api/onboarding"]
  end

  orgPages["organizationPages<br/>listOrganizationPages<br/>saveOrganizationPage"]
  profile["profile<br/>ensureBasicUser / hasProfile"]
  link["roster.linkRosterContacts"]
  s3["s3.isPhotoKeyFor"]
  clerk[["Clerk currentUser"]]

  tOrgs[("organizations")]
  tUsers[("users / editors / freelancers")]
  tRoster[("roster_contacts")]

  o1 --> orgPages
  o2 --> profile
  o2 --> link
  o2 --> s3
  o2 -->|"auth, currentUser"| clerk

  orgPages --> tOrgs
  profile --> tUsers
  link --> tRoster
```

| Route                | Methods       | Key functions                                                                                              |
| -------------------- | ------------- | ---------------------------------------------------------------------------------------------------------- |
| `/api/organizations` | `GET`, `POST` | `listOrganizationPages`, `saveOrganizationPage`                                                            |
| `/api/onboarding`    | `POST`        | `ensureBasicUser`-equivalent writes in a transaction, `isPhotoKeyFor`, `linkRosterContacts`, `currentUser` |

`POST /api/onboarding` is the only route that writes across `users`, `editors`, `freelancers` **and**
`roster_contacts` in one transaction. It also re-reads the Clerk profile so the row starts with the
right name and email. `lib/organization.ts` (`listOrganizationTeam`) has no API route — it is read
only from the organization page.

### 4.8 Public and account endpoints

These are the routes that work without a marketplace session, or that only translate identity into a
destination.

```mermaid
flowchart LR
  ap["POST /api/appeals"] --> submit["appeals.submitAppeal"]
  dest["GET /api/auth/destination"] --> landing["auth.landingPathFor"]
  beats["GET /api/beats"] --> listBeats["beats.listBeats"]
  flag["POST /api/flags"] --> submitFlag["flags.submitFlag"]
  flagUtl["app/utils/assignment.utils"] -.-> flag
  apUtl["app/utils/validation.utils"] -.-> ap

  submit --> tAppeals[("account_appeals")]
  submit --> tUsers[("users")]
  listBeats --> tBeats[("beats")]
  submitFlag --> tFlags[("content_flags")]
```

| Route                   | Methods | Key functions                                                    |
| ----------------------- | ------- | ---------------------------------------------------------------- |
| `/api/appeals`          | `POST`  | `submitAppeal` (unauthenticated: a ban blocks sign-in)           |
| `/api/auth/destination` | `GET`   | `landingPathFor` — `/admin` for the team, `/dashboard` otherwise |
| `/api/beats`            | `GET`   | `listBeats`                                                      |
| `/api/flags`            | `POST`  | `submitFlag` (target resolved server-side via `loadFlagTarget`)  |

`/api/flags` and `/api/appeals` validate their bodies with `app/utils/*` helpers before touching the
database; `submitFlag` re-resolves the target label from the database rather than trusting the
request, so a report cannot label someone else's content.

## 5. Route reference table

All 34 route handlers, alphabetically by path. Every one exports `runtime = 'nodejs'`.

| Path                                | Methods           | `lib` modules → functions                                                                                                                                   | Tables                                                                    |
| ----------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `/api/admin/accounts/[id]`          | `PATCH`           | `apiGuards.requireTeam`; `accounts.getAccount`, `suspendAccount`, `reactivateAccount`; `appeals.resolveAppeals` (on reactivation)                           | `users`, `account_appeals`                                                |
| `/api/admin/accounts/[id]/view-as`  | `POST`            | `apiGuards.requireTeam`; `accounts.getAccount`; `viewAs.signViewAsCookie`, `VIEW_AS_COOKIE`, `VIEW_AS_TTL_SECONDS`; `viewAsAudit.recordViewAsStart`         | `users`, `view_as_sessions`                                               |
| `/api/admin/appeals/[id]`           | `PATCH`           | `apiGuards.requireTeam`; `appeals.setAppealStatus`                                                                                                          | `account_appeals`, `users`                                                |
| `/api/admin/beats`                  | `POST`            | `apiGuards.requireTeam`; `beats.MAX_BEAT_NAME_LENGTH`, `addBeat`                                                                                            | `beats`                                                                   |
| `/api/admin/beats/[id]`             | `DELETE`, `PATCH` | `apiGuards.requireTeam`; `beats.removeBeat`, `isMoveDirection`, `moveBeat`                                                                                  | `beats`                                                                   |
| `/api/admin/flags/[id]`             | `PATCH`           | `apiGuards.requireTeam`; `flags.setFlagStatus`                                                                                                              | `content_flags`                                                           |
| `/api/admin/homepage`               | `PUT`             | `apiGuards.requireTeam`; `homepageCopy.saveHomepageCopy`                                                                                                    | `homepage_copy`                                                           |
| `/api/admin/me`                     | `PATCH`           | `apiGuards.requireTeam`; direct `db` update (name only)                                                                                                     | `users`                                                                   |
| `/api/admin/view-as`                | `DELETE`          | `apiGuards.requireTeam`; `viewAs.VIEW_AS_COOKIE`, `verifyViewAsCookieValue`; `viewAsAudit.recordViewAsEnd`                                                  | `view_as_sessions`, `users`                                               |
| `/api/appeals`                      | `POST`            | `appeals.submitAppeal`                                                                                                                                      | `account_appeals`, `users`                                                |
| `/api/applications`                 | `GET`             | `viewAs.getActingUserId`; `assignments.loadAssignmentViewer`; `applications.listApplicantUpdates`                                                           | `assignment_applications`, `assignment_responses`, `assignments`, `users` |
| `/api/assignments`                  | `GET`, `POST`     | `viewAs.getActingUserId`; `assignments.loadAssignmentViewer`, `listDeskAssignments`; POST writes in a route-owned transaction                               | `assignments`, `users`, `editors`                                         |
| `/api/assignments/[id]`             | `DELETE`, `PATCH` | `assignments.getAssignment`, `loadAssignmentViewer`, `canEditAssignment`, `deleteAssignment`; PATCH in a transaction                                        | `assignments`                                                             |
| `/api/assignments/[id]/applicants`  | `GET`             | `viewAs.getActingUserId`; `assignments.getAssignment`, `loadAssignmentViewer`, `canEditAssignment`; `applications.listApplicants`                           | `assignments`, `assignment_applications`, `users`                         |
| `/api/assignments/[id]/application` | `PUT`, `DELETE`   | `viewAs.getActingSession`; `apiGuards.refuse`; `assignments.getAssignment`, `loadAssignmentViewer`; `applications.saveApplication`, `deleteApplication`     | `assignment_applications`, `assignments`                                  |
| `/api/assignments/[id]/assign`      | `POST`            | `assignments.getAssignment`, `loadAssignmentViewer`, `canEditAssignment`, `assignFreelancer`; route transaction                                             | `assignments`, `users`                                                    |
| `/api/assignments/[id]/response`    | `DELETE`, `PUT`   | `viewAs.getActingSession`; `assignments.getAssignment`, `loadAssignmentViewer`, `canAnswerAssignment`, `saveAssignmentResponse`, `deleteAssignmentResponse` | `assignment_responses`, `assignments`                                     |
| `/api/assignments/responses`        | `GET`             | `viewAs.getActingUserId`; `assignments.loadAssignmentViewer`, `listAssignmentResponses`                                                                     | `assignment_responses`, `assignments`, `users`                            |
| `/api/auth/destination`             | `GET`             | `auth.landingPathFor`                                                                                                                                       | —                                                                         |
| `/api/beats`                        | `GET`             | `beats.listBeats`                                                                                                                                           | `beats`                                                                   |
| `/api/flags`                        | `POST`            | `flags.submitFlag` (target resolved with `loadFlagTarget`)                                                                                                  | `content_flags`, `users`, `assignments`, `pitches`                        |
| `/api/onboarding`                   | `POST`            | `s3.isPhotoKeyFor`; `roster.linkRosterContacts`; route transaction; Clerk `currentUser`                                                                     | `users`, `editors`, `freelancers`, `roster_contacts`                      |
| `/api/organizations`                | `GET`, `POST`     | `organizationPages.listOrganizationPages`, `saveOrganizationPage`                                                                                           | `organizations`                                                           |
| `/api/pitches`                      | `GET`, `POST`     | `viewAs.getActingUserId`; `pitches.loadPitchViewer`, `listPitchesForEditor` / `listPitchesForFreelancer`; `findEditorByEmail`, `createPitch`                | `pitches`, `users`                                                        |
| `/api/pitches/[id]`                 | `PATCH`           | `pitches.loadPitchViewer`, `getPitch`, `canEditPitch`, `setPitchStatus`, `saveFeedback`, `STATUS_FOR_DECISION`                                              | `pitches`                                                                 |
| `/api/pitches/[id]/messages`        | `GET`, `POST`     | `viewAs.getActingSession` / `getActingUserId`; `pitches.loadPitchViewer`, `getPitch`, `canViewPitch`, `listPitchMessages`, `createPitchMessage`             | `pitch_messages`, `pitches`, `users`                                      |
| `/api/profile`                      | `GET`, `PATCH`    | `viewAs.getActingUserId`; `profile.loadProfileRow`; `s3.isPhotoStorageConfigured`, `getSignedPhotoUrl`; PATCH in a transaction                              | `users`, `editors`, `freelancers`                                         |
| `/api/profile/availability`         | `GET`, `PATCH`    | `viewAs.getActingUserId`; route transaction                                                                                                                 | `users`, `editors`, `freelancers`                                         |
| `/api/profile/onboarding`           | `GET`             | `profile.loadProfileRow`                                                                                                                                    | `users`, `editors`, `freelancers`                                         |
| `/api/roster/contacts`              | `POST`            | `apiGuards.requireProfileRole('editor')`; `roster.addRosterContact`                                                                                         | `roster_contacts`, `users`                                                |
| `/api/roster/contacts/[id]`         | `DELETE`          | `apiGuards.requireProfileRole('editor')`; `roster.removeRosterContact`                                                                                      | `roster_contacts`                                                         |
| `/api/roster/invites`               | `POST`            | `apiGuards.requireProfileRole('editor')`; `roster.inviteFreelancers`                                                                                        | `roster_invites`, `roster_contacts`, `users`                              |
| `/api/roster/invites/[id]`          | `DELETE`, `PATCH` | `apiGuards.requireProfileRole` ('editor' / 'freelancer'); `roster.removeFromRoster`, `respondToInvite`                                                      | `roster_invites`, `roster_contacts`                                       |
| `/api/uploads/photo`                | `POST`            | `s3.isPhotoStorageConfigured`, `photoKeyFor`, `putPhoto`, `getSignedPhotoUrl`                                                                               | — (S3)                                                                    |

## 6. Conventions and gotchas

- **Node runtime everywhere.** Every route sets `runtime = 'nodejs'`; `pg` and the AWS SDK need it.
- **Resolve the acting user once, at the top.** `getActingUserId()` (or `getActingSession()` when the
  view-as context itself matters) is the first call in any route that reads personal data. Never
  read `auth().userId` for data scoping — that would bypass view-as.
- **Protected APIs go through `lib/apiGuards.ts`.** Middleware only matches `/admin` pages, so every
  protected route re-checks in the handler: `/api/admin/**` calls `requireTeam()`, the roster routes
  call `requireProfileRole()`. Both fail closed and return `{ allowed, response }`, so a route never
  repeats the 401/403 branching by hand.
- **Guards gate the real account, loaders use the acting one.** `requireTeam` / `requireProfileRole`
  read `auth()` (the signed-in person), because permissions belong to whoever is signed in. Data
  loaders then use `getActingUserId()` so an admin viewing as someone sees that person's rows.
- **`/api/admin/**` is exempt from the view-as write block\*\*, because the team must be able to end a
  session and work on their own account while viewing someone else. Everything else that writes is
  blocked by middleware during view-as.
- **Transactions take a client.** When multiple statements must land together, `const client =
await db.connect()` and use `client.query`, releasing in `finally`. Do not mix `db.query` into a
  transaction — it uses a different connection.
- **Permission predicates are pure.** `canEdit*`, `canView*`, `canAnswer*`, `belongs*`,
  `authoredBy*` take an already-loaded viewer + model and do no I/O, which keeps them unit-testable
  and cheap to call several times per request.
- **Row mappers are named `to*`.** `toAssignment`, `toPitch`, `toMessage`, `toFlagReport`,
  `toAdminAccount`, `toClips` convert snake_case rows (and `Date`/string timestamps) into the app
  models. Keep that boundary; routes should not see `*_snake_case` fields.
- **Labels come from the database, not the request.** Flags and appeals copy the target label/name
  at write time so the queue stays readable after the underlying row changes.
- **The S3 bucket is private.** Never return `photo_key`; sign it with `getSignedPhotoUrl`, and only
  accept keys that start with the caller's own `photos/<userId>/` prefix.
- **Shared route shapes live in `app/types/route.types.ts`.** `[id]` handlers type their context as
  `IdRouteContext` instead of restating `{ params: Promise<{ id: string }> }`.
- **Schema lives in one place.** `db/schema.sql` is applied by `npm run db:migrate`
  (`scripts/migrate.mjs`). There are no incremental migrations; the file uses `CREATE TABLE IF NOT
EXISTS`, so adding a column means editing the file and back-filling manually.

### Table ownership

| Table                                 | Owning module                                                                                                   |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `users`, `editors`, `freelancers`     | `profile.ts` and `users.ts` (reads), `roster.ts`/`talent.ts` (joined reads), profile/onboarding routes (writes) |
| `assignments`, `assignment_responses` | `assignments.ts`                                                                                                |
| `assignment_applications`             | `applications.ts`                                                                                               |
| `pitches`, `pitch_messages`           | `pitches.ts`                                                                                                    |
| `roster_contacts`, `roster_invites`   | `roster.ts`                                                                                                     |
| `account_appeals`                     | `appeals.ts`                                                                                                    |
| `content_flags`                       | `flags.ts`                                                                                                      |
| `beats`                               | `beats.ts`                                                                                                      |
| `homepage_copy`                       | `homepageCopy.ts`                                                                                               |
| `organizations`                       | `organizationPages.ts`                                                                                          |
| `view_as_sessions`                    | `viewAsAudit.ts`                                                                                                |
