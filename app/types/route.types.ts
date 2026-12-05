/** The context Next.js hands a `[id]` route handler */
export type IdRouteContext = { params: Promise<{ id: string }> };
