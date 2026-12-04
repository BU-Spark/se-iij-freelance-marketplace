import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { createClerkClient } from '@clerk/backend';
import pg from 'pg';

const ADMIN_ROLE = 'admin';
const DEFAULT_EMAIL = 'admin@example.com';
const DEFAULT_FIRST_NAME = 'Story';
const DEFAULT_LAST_NAME = 'Match Admin';
// Kept in step with app/utils/password.utils.ts
const MIN_PASSWORD_LENGTH = 15;

const flags = new Set(process.argv.slice(2));
const dryRun = flags.has('--dry-run');
const force = flags.has('--force');

function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function clerkMessage(error) {
  return error?.errors?.[0]?.longMessage ?? error?.errors?.[0]?.message ?? error?.message ?? String(error);
}

/**
 * The account is created through the Backend API, so a live key would create a real production
 * user. This is a development tool and refuses to run anywhere else.
 */
function readConfig() {
  const secretKey = process.env.CLERK_SECRET_KEY?.trim();
  if (!secretKey) stop('CLERK_SECRET_KEY is required. Add it to .env before seeding.');

  if (secretKey.startsWith('sk_live_')) {
    stop('CLERK_SECRET_KEY is a production key (sk_live_…). This script only seeds development accounts.');
  }

  const email = (process.env.SEED_ADMIN_EMAIL ?? DEFAULT_EMAIL).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    stop(`SEED_ADMIN_EMAIL is not a valid address: ${email}`);
  }

  if (email.includes('+clerk_test@')) {
    stop(
      'SEED_ADMIN_EMAIL uses Clerk’s test-email pattern. This script pre-creates a reserved account ' +
        'instead, so use a normal placeholder address such as admin@example.com.'
    );
  }

  return {
    secretKey,
    email,
    firstName: (process.env.SEED_ADMIN_FIRST_NAME ?? DEFAULT_FIRST_NAME).trim(),
    lastName: (process.env.SEED_ADMIN_LAST_NAME ?? DEFAULT_LAST_NAME).trim(),
    databaseUrl: process.env.DATABASE_URL?.trim() || null,
  };
}

function generatePassword() {
  const password = `Spk!${randomBytes(18).toString('base64url')}`;
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Generated password is shorter than the app’s ${MIN_PASSWORD_LENGTH} character minimum.`);
  }
  return password;
}

const isAdminMetadata = (metadata) => {
  const { role, roles } = metadata ?? {};
  const values = [role, ...(Array.isArray(roles) ? roles : [])];
  return values.some((value) => typeof value === 'string' && value.trim().toLowerCase() === ADMIN_ROLE);
};

/** Clerk's email filter is a partial match, so narrow it down to the exact address ourselves. */
async function findUserByEmail(client, email) {
  const { data } = await client.users.getUserList({ emailAddress: [email], limit: 100 });
  return data.find((user) => user.emailAddresses.some((address) => address.emailAddress.toLowerCase() === email));
}

/**
 * Mirrors `ensureBasicUser` in lib/profile.ts so the admin area already has its row on the first
 * visit. The Clerk account is what matters; a missing table or database is reported, not fatal.
 */
async function rememberBasicUser(config, user) {
  if (!config.databaseUrl) return 'skipped';

  const primary = user.emailAddresses.find((address) => address.id === user.primaryEmailAddressId);
  const pool = new pg.Pool({ connectionString: config.databaseUrl });

  try {
    const result = await pool.query(
      `INSERT INTO users (clerk_id, email, first_name, last_name)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (clerk_id) DO NOTHING`,
      [
        user.id,
        primary?.emailAddress ?? config.email,
        user.firstName ?? config.firstName,
        user.lastName ?? config.lastName,
      ]
    );
    return result.rowCount ? 'stored' : 'unchanged';
  } catch (error) {
    if (error?.code === '42P01') return 'missing-table';
    throw error;
  } finally {
    await pool.end();
  }
}

const DATABASE_NOTES = {
  stored: 'Profile row stored in the database.',
  unchanged: 'Profile row already existed and was left as it is.',
  skipped: 'DATABASE_URL is not set, so the profile row was skipped (the admin area adds it on first visit).',
  'missing-table': 'The users table is missing. Run `npm run db:migrate`, then log in to fill the row.',
};

async function main() {
  const config = readConfig();
  const password = generatePassword();

  if (dryRun) {
    console.log('Dry run — nothing will be created.');
    console.log(`  Email:    ${config.email}`);
    console.log(`  Name:     ${config.firstName} ${config.lastName}`);
    console.log(`  Password: generated (${password.length} characters, printed when the account is created)`);
    console.log(`  Admin:    publicMetadata.role = "${ADMIN_ROLE}"`);
    console.log(`  Database: ${config.databaseUrl ? 'would store the users row' : 'DATABASE_URL not set, would skip'}`);
    console.log('Re-run without --dry-run to create the account.');
    return;
  }

  const client = createClerkClient({ secretKey: config.secretKey });
  const existing = await findUserByEmail(client, config.email);

  let user;
  let status;

  if (!existing) {
    user = await client.users.createUser({
      emailAddress: [config.email],
      // Reserved: unverified, still usable for sign-in, and nobody else can claim the address.
      emailAddressIdentificationStatus: ['reserved'],
      password,
      firstName: config.firstName,
      lastName: config.lastName,
      publicMetadata: { role: ADMIN_ROLE },
    });
    status = 'created';
  } else if (force) {
    user = await client.users.updateUser(existing.id, { password });
    user = await client.users.updateUserMetadata(existing.id, { publicMetadata: { role: ADMIN_ROLE } });
    status = 'reset';
  } else {
    const admin = isAdminMetadata(existing.publicMetadata);
    console.log(`\nA Clerk account already exists for ${config.email}. Nothing was changed.`);
    console.log(`  Clerk ID: ${existing.id}`);
    console.log(`  Admin:    ${admin ? 'yes' : 'no'}`);
    if (!admin) {
      console.log('\nRe-run with --force to add the admin role and set a new password.');
    }
    return;
  }

  const database = await rememberBasicUser(config, user);

  console.log(`\nAdmin account ${status}.`);
  console.log(`  Email:    ${config.email}`);
  console.log(`  Password: ${password}`);
  console.log(`  Clerk ID: ${user.id}`);
  console.log(`  Admin:    publicMetadata.role = "${ADMIN_ROLE}"`);
  console.log('\nSign in at http://localhost:3000/login');
  console.log(DATABASE_NOTES[database]);

  if (emailNeedsMailbox(config.email)) {
    console.log(
      '\nThe address is reserved but cannot receive mail. If Clerk asks for an email code on a new ' +
        'device, set SEED_ADMIN_EMAIL to an inbox you can read and re-run with --force.'
    );
  }
}

/** `example.com` is reserved by the standards and can never receive mail. */
function emailNeedsMailbox(email) {
  return email.endsWith('@example.com');
}

main().catch((error) => {
  stop(`Could not seed the admin account: ${clerkMessage(error)}`);
});
