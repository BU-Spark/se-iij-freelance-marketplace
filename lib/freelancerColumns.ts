/**
 * The freelancer fields the roster cards and the talent directory both read, qualified for the
 * `users u JOIN freelancers f` query. Column order does not matter: `pg` returns named fields.
 */
export const FREELANCER_COLUMNS = `
    u.id,
    u.first_name,
    u.last_name,
    u.available_now,
    u.available_until,
    f.location,
    f.beats,
    f.beat_tags,
    f.work_mediums,
    f.availability`;
