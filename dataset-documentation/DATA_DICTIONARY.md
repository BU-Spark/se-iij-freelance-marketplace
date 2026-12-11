# Data dictionary

The Story Match PostgreSQL database, as defined in [`db/schema.sql`](../db/schema.sql).
**Required** means the column cannot be empty (NULL).

| Table                                                 | Holds                                                                 | Fields |
| ----------------------------------------------------- | --------------------------------------------------------------------- | ------ |
| [`users`](#users)                                     | One row per person with a profile                                     | 16     |
| [`editors`](#editors)                                 | Editor details for a user                                             | 10     |
| [`freelancers`](#freelancers)                         | Freelancer details for a user                                         | 14     |
| [`assignments`](#assignments)                         | Work posted by editors                                                | 16     |
| [`assignment_invites`](#assignment_invites)           | Freelancers invited to an assignment                                  | 3      |
| [`beats`](#beats)                                     | Reporting topics offered during onboarding                            | 4      |
| [`account_appeals`](#account_appeals)                 | Requests from suspended people to be reviewed                         | 7      |
| [`content_flags`](#content_flags)                     | Reports about an account, assignment or pitch                         | 10     |
| [`roster_invites`](#roster_invites)                   | Freelancers an editor has saved to their roster                       | 6      |
| [`roster_contacts`](#roster_contacts)                 | Email addresses saved to a roster before the person has an account    | 5      |
| [`pitches`](#pitches)                                 | Story ideas sent by a freelancer to one editor                        | 18     |
| [`organizations`](#organizations)                     | A newsroom's public page                                              | 12     |
| [`view_as_sessions`](#view_as_sessions)               | Log of admins viewing the app as a user                               | 9      |
| [`assignment_responses`](#assignment_responses)       | A freelancer's answer to an assignment (negotiating or declined)      | 7      |
| [`pitch_messages`](#pitch_messages)                   | Chat messages on an accepted pitch                                    | 5      |
| [`assignment_applications`](#assignment_applications) | A freelancer's application to an assignment, with the editor's review | 10     |
| [`homepage_copy`](#homepage_copy)                     | Welcome text on the public homepage (one row)                         | 6      |

## users

One row per person with a profile.

| Column              | Type        | Required | Description                                         |
| ------------------- | ----------- | -------- | --------------------------------------------------- |
| `id`                | UUID        | Yes      | Unique identifier                                   |
| `clerk_id`          | TEXT        | Yes      | Account id at Clerk, the sign-in service            |
| `email`             | TEXT        | Yes      | Email address                                       |
| `first_name`        | TEXT        | Yes      | First name                                          |
| `last_name`         | TEXT        | Yes      | Last name                                           |
| `roles`             | TEXT[]      | Yes      | editor, freelancer or both                          |
| `short_bio`         | TEXT        | No       | Short biography                                     |
| `long_bio`          | TEXT        | No       | Long biography                                      |
| `photo_key`         | TEXT        | No       | Location of the profile photo in the storage bucket |
| `preferences`       | JSONB       | Yes      | Display and notification preferences                |
| `available_now`     | BOOLEAN     | Yes      | Whether the person says they are free now           |
| `available_until`   | TIMESTAMPTZ | No       | When that flag expires                              |
| `suspended_at`      | TIMESTAMPTZ | No       | When the account was suspended                      |
| `suspension_reason` | TEXT        | No       | Why it was suspended                                |
| `created_at`        | TIMESTAMPTZ | Yes      | When the row was created                            |
| `updated_at`        | TIMESTAMPTZ | Yes      | When the row was last changed                       |

## editors

Editor details for a user.

| Column              | Type        | Required | Description                        |
| ------------------- | ----------- | -------- | ---------------------------------- |
| `user_id`           | UUID        | Yes      | The user this row belongs to       |
| `organization_id`   | TEXT        | No       | Newsroom the editor belongs to     |
| `desks`             | TEXT[]      | Yes      | Desks the editor works on          |
| `job_title`         | TEXT        | Yes      | Job title                          |
| `years_at_desk`     | INTEGER     | Yes      | Years in the role                  |
| `location`          | TEXT        | No       | Location, free text                |
| `pitch_preferences` | JSONB       | Yes      | What the editor wants from pitches |
| `availability`      | JSONB       | No       | Weekly availability and exceptions |
| `created_at`        | TIMESTAMPTZ | Yes      | When the row was created           |
| `updated_at`        | TIMESTAMPTZ | Yes      | When the row was last changed      |

## freelancers

Freelancer details for a user.

| Column              | Type        | Required | Description                        |
| ------------------- | ----------- | -------- | ---------------------------------- |
| `user_id`           | UUID        | Yes      | The user this row belongs to       |
| `location`          | TEXT        | No       | Location, free text                |
| `rate`              | TEXT        | No       | Rate, free text                    |
| `community_covered` | TEXT        | No       | Community the person reports on    |
| `beats`             | TEXT[]      | Yes      | Beats covered                      |
| `beat_other`        | TEXT        | No       | A beat not in the list             |
| `skills`            | TEXT[]      | Yes      | Skills                             |
| `beat_tags`         | TEXT[]      | Yes      | Extra topic tags                   |
| `work_mediums`      | TEXT[]      | Yes      | Formats the person works in        |
| `tools`             | TEXT[]      | Yes      | Tools used                         |
| `portfolio`         | JSONB       | Yes      | Portfolio entries                  |
| `availability`      | JSONB       | No       | Weekly availability and exceptions |
| `created_at`        | TIMESTAMPTZ | Yes      | When the row was created           |
| `updated_at`        | TIMESTAMPTZ | Yes      | When the row was last changed      |

## assignments

Work posted by editors.

| Column                | Type        | Required | Description                     |
| --------------------- | ----------- | -------- | ------------------------------- |
| `id`                  | UUID        | Yes      | Unique identifier               |
| `organization_id`     | TEXT        | No       | Newsroom that posted it         |
| `created_by_user_id`  | UUID        | Yes      | Editor who posted it            |
| `title`               | TEXT        | Yes      | Title                           |
| `description`         | TEXT        | Yes      | Full description                |
| `category`            | TEXT        | Yes      | Topic category                  |
| `slug`                | TEXT        | Yes      | Short name for the item         |
| `contact`             | TEXT        | Yes      | Contact for the assignment      |
| `location`            | TEXT        | Yes      | Location, free text             |
| `length`              | TEXT        | Yes      | Expected length, free text      |
| `deadline`            | TIMESTAMPTZ | No       | Deadline                        |
| `compensation`        | TEXT        | Yes      | Pay offered or asked, free text |
| `status`              | TEXT        | Yes      | open, invited or assigned       |
| `assigned_to_user_id` | UUID        | No       | Freelancer assigned             |
| `created_at`          | TIMESTAMPTZ | Yes      | When the row was created        |
| `updated_at`          | TIMESTAMPTZ | Yes      | When the row was last changed   |

## assignment_invites

Freelancers invited to an assignment.

| Column               | Type        | Required | Description                          |
| -------------------- | ----------- | -------- | ------------------------------------ |
| `assignment_id`      | UUID        | Yes      | The assignment (assignments.id)      |
| `freelancer_user_id` | UUID        | Yes      | The freelancer (users.id)            |
| `invited_at`         | TIMESTAMPTZ | Yes      | When the invitation or save happened |

## beats

Reporting topics offered during onboarding.

| Column       | Type        | Required | Description              |
| ------------ | ----------- | -------- | ------------------------ |
| `id`         | UUID        | Yes      | Unique identifier        |
| `name`       | TEXT        | Yes      | Beat name                |
| `sort_order` | INTEGER     | Yes      | Position in the list     |
| `created_at` | TIMESTAMPTZ | Yes      | When the row was created |

## account_appeals

Requests from suspended people to be reviewed.

| Column       | Type        | Required | Description                            |
| ------------ | ----------- | -------- | -------------------------------------- |
| `id`         | UUID        | Yes      | Unique identifier                      |
| `user_id`    | UUID        | No       | The user this row belongs to           |
| `email`      | TEXT        | Yes      | Email given on the appeal              |
| `message`    | TEXT        | Yes      | Appeal text                            |
| `status`     | TEXT        | Yes      | open, reviewing, resolved or dismissed |
| `created_at` | TIMESTAMPTZ | Yes      | When the row was created               |
| `updated_at` | TIMESTAMPTZ | Yes      | When the row was last changed          |

## content_flags

Reports about an account, assignment or pitch.

| Column             | Type        | Required | Description                            |
| ------------------ | ----------- | -------- | -------------------------------------- |
| `id`               | UUID        | Yes      | Unique identifier                      |
| `target_type`      | TEXT        | Yes      | account, assignment or pitch           |
| `target_id`        | UUID        | Yes      | Id of the reported item                |
| `target_label`     | TEXT        | Yes      | Name of the item when reported         |
| `reason`           | TEXT        | Yes      | Reason for the report                  |
| `reporter_user_id` | UUID        | No       | Who reported it                        |
| `reporter_name`    | TEXT        | Yes      | Reporter's name                        |
| `status`           | TEXT        | Yes      | open, reviewing, resolved or dismissed |
| `created_at`       | TIMESTAMPTZ | Yes      | When the row was created               |
| `updated_at`       | TIMESTAMPTZ | Yes      | When the row was last changed          |

## roster_invites

Freelancers an editor has saved to their roster.

| Column               | Type        | Required | Description                          |
| -------------------- | ----------- | -------- | ------------------------------------ |
| `editor_user_id`     | UUID        | Yes      | The editor (users.id)                |
| `freelancer_user_id` | UUID        | Yes      | The freelancer (users.id)            |
| `invited_at`         | TIMESTAMPTZ | Yes      | When the invitation or save happened |
| `status`             | TEXT        | Yes      | pending, accepted or declined        |
| `responded_at`       | TIMESTAMPTZ | No       | When the freelancer answered         |
| `notified`           | BOOLEAN     | Yes      | Whether the freelancer was told      |

## roster_contacts

Email addresses saved to a roster before the person has an account.

| Column           | Type        | Required | Description                                           |
| ---------------- | ----------- | -------- | ----------------------------------------------------- |
| `id`             | UUID        | Yes      | Unique identifier                                     |
| `editor_user_id` | UUID        | Yes      | The editor (users.id)                                 |
| `email`          | TEXT        | Yes      | Saved email address                                   |
| `notified`       | BOOLEAN     | Yes      | Whether the editor asked for the person to be emailed |
| `invited_at`     | TIMESTAMPTZ | Yes      | When the invitation or save happened                  |

## pitches

Story ideas sent by a freelancer to one editor.

| Column                  | Type        | Required | Description                                      |
| ----------------------- | ----------- | -------- | ------------------------------------------------ |
| `id`                    | UUID        | Yes      | Unique identifier                                |
| `freelancer_user_id`    | UUID        | Yes      | The freelancer (users.id)                        |
| `target_editor_user_id` | UUID        | Yes      | Editor who receives it                           |
| `slug`                  | TEXT        | Yes      | Short name for the item                          |
| `category`              | TEXT        | Yes      | Topic category                                   |
| `tags`                  | TEXT[]      | Yes      | Extra labels                                     |
| `summary`               | TEXT        | Yes      | Short summary                                    |
| `description`           | TEXT        | Yes      | Full description                                 |
| `location`              | TEXT        | Yes      | Location, free text                              |
| `length`                | TEXT        | Yes      | Expected length, free text                       |
| `deadline`              | TEXT        | Yes      | Deadline                                         |
| `compensation`          | TEXT        | Yes      | Pay offered or asked, free text                  |
| `status`                | TEXT        | Yes      | new, reviewed, negotiating, accepted or declined |
| `feedback`              | JSONB       | No       | The editor's decision and comments               |
| `feedback_at`           | TIMESTAMPTZ | No       | When the decision was shared                     |
| `submitted_at`          | TIMESTAMPTZ | Yes      | When it was sent                                 |
| `created_at`            | TIMESTAMPTZ | Yes      | When the row was created                         |
| `updated_at`            | TIMESTAMPTZ | Yes      | When the row was last changed                    |

## organizations

A newsroom's public page.

| Column           | Type        | Required | Description                   |
| ---------------- | ----------- | -------- | ----------------------------- |
| `id`             | UUID        | Yes      | Unique identifier             |
| `owner_clerk_id` | TEXT        | Yes      | Account that created the page |
| `name`           | TEXT        | Yes      | Newsroom name                 |
| `website`        | TEXT        | Yes      | Website                       |
| `city`           | TEXT        | Yes      | City                          |
| `reach`          | TEXT        | Yes      | local, us or global           |
| `tagline`        | TEXT        | Yes      | Tagline                       |
| `bio`            | TEXT        | Yes      | Description                   |
| `beats`          | TEXT[]      | Yes      | Beats covered                 |
| `rate`           | TEXT        | Yes      | Typical rate                  |
| `created_at`     | TIMESTAMPTZ | Yes      | When the row was created      |
| `updated_at`     | TIMESTAMPTZ | Yes      | When the row was last changed |

## view_as_sessions

Log of admins viewing the app as a user.

| Column            | Type        | Required | Description              |
| ----------------- | ----------- | -------- | ------------------------ |
| `id`              | UUID        | Yes      | Unique identifier        |
| `admin_clerk_id`  | TEXT        | Yes      | Admin's Clerk id         |
| `admin_user_id`   | UUID        | No       | Admin's user row, if any |
| `target_user_id`  | UUID        | Yes      | User being viewed        |
| `target_clerk_id` | TEXT        | Yes      | That user's Clerk id     |
| `target_name`     | TEXT        | Yes      | That user's name         |
| `role`            | TEXT        | Yes      | Workspace viewed         |
| `started_at`      | TIMESTAMPTZ | Yes      | Start time               |
| `ended_at`        | TIMESTAMPTZ | No       | End time                 |

## assignment_responses

A freelancer's answer to an assignment (negotiating or declined).

| Column               | Type        | Required | Description                     |
| -------------------- | ----------- | -------- | ------------------------------- |
| `assignment_id`      | UUID        | Yes      | The assignment (assignments.id) |
| `freelancer_user_id` | UUID        | Yes      | The freelancer (users.id)       |
| `kind`               | TEXT        | Yes      | negotiating or declined         |
| `reasons`            | TEXT[]      | Yes      | Reasons for declining           |
| `note`               | TEXT        | Yes      | Optional note                   |
| `proposal`           | TEXT        | Yes      | Proposed change                 |
| `answered_at`        | TIMESTAMPTZ | Yes      | When the answer was given       |

## pitch_messages

Chat messages on an accepted pitch.

| Column           | Type        | Required | Description              |
| ---------------- | ----------- | -------- | ------------------------ |
| `id`             | UUID        | Yes      | Unique identifier        |
| `pitch_id`       | UUID        | Yes      | The pitch (pitches.id)   |
| `sender_user_id` | UUID        | Yes      | Who sent the message     |
| `body`           | TEXT        | Yes      | Message text             |
| `created_at`     | TIMESTAMPTZ | Yes      | When the row was created |

## assignment_applications

A freelancer's application to an assignment, with the editor's review.

| Column               | Type        | Required | Description                                      |
| -------------------- | ----------- | -------- | ------------------------------------------------ |
| `assignment_id`      | UUID        | Yes      | The assignment (assignments.id)                  |
| `freelancer_user_id` | UUID        | Yes      | The freelancer (users.id)                        |
| `note`               | TEXT        | Yes      | Application note                                 |
| `samples`            | TEXT[]      | Yes      | Links to published work                          |
| `rate`               | TEXT        | Yes      | Proposed rate                                    |
| `status`             | TEXT        | Yes      | new, reviewed, negotiating, accepted or declined |
| `feedback`           | JSONB       | No       | The editor's decision and comments               |
| `feedback_at`        | TIMESTAMPTZ | No       | When the decision was shared                     |
| `created_at`         | TIMESTAMPTZ | Yes      | When the row was created                         |
| `updated_at`         | TIMESTAMPTZ | Yes      | When the row was last changed                    |

## homepage_copy

Welcome text on the public homepage (one row).

| Column               | Type        | Required | Description                                 |
| -------------------- | ----------- | -------- | ------------------------------------------- |
| `id`                 | BOOLEAN     | Yes      | Fixed value that keeps the table to one row |
| `eyebrow`            | TEXT        | Yes      | Small line above the headline               |
| `headline`           | TEXT        | Yes      | Headline                                    |
| `headline_highlight` | TEXT        | Yes      | Highlighted line                            |
| `blurb`              | TEXT        | Yes      | Paragraph under the headline                |
| `updated_at`         | TIMESTAMPTZ | Yes      | When the row was last changed               |
