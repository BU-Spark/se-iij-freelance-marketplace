/** The id one application uses in the Pitches inbox and in a deep link */
export function applicationReviewId(assignmentId: string, freelancerId: string): string {
  return `${assignmentId}:${freelancerId}`;
}

/** Splits an application review id back into its parts; null when it is not one */
export function parseApplicationReviewId(value: string): { assignmentId: string; freelancerId: string } | null {
  const [assignmentId, freelancerId, ...rest] = value.split(':');
  if (!assignmentId || !freelancerId || rest.length > 0) return null;
  return { assignmentId, freelancerId };
}

/** Where the Pitches inbox opens this application for review */
export function applicationReviewHref(assignmentId: string, freelancerId: string): string {
  return `/dashboard/pitches?application=${encodeURIComponent(applicationReviewId(assignmentId, freelancerId))}`;
}
