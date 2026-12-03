import { clerkClient, clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse, type NextRequest } from 'next/server';
import { isAdminMetadata } from './lib/auth';
import { VIEW_AS_COOKIE, verifyViewAsCookieValue } from './lib/viewAsCookie';

const isAdminRoute = createRouteMatcher(['/admin(.*)']);
const isDashboardRoute = createRouteMatcher(['/dashboard(.*)']);
const isOnboardingRoute = createRouteMatcher(['/onboarding(.*)']);
const isProtectedRoute = createRouteMatcher(['/dashboard(.*)', '/onboarding(.*)']);
const isApiRoute = createRouteMatcher(['/api(.*)']);
// The admin APIs keep working while viewing as someone; they act on the team's own behalf
const isAdminApiRoute = createRouteMatcher(['/api/admin(.*)']);
// Pages that only make sense for the person themselves, not for someone looking at their account
const isOwnAccountRoute = createRouteMatcher(['/dashboard/settings/security(.*)']);
const isComposeRoute = createRouteMatcher(['/dashboard/freelancer/make-a-pitch(.*)']);
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * The admin's verified view-as cookie, or null. Only a cookie signed for the *signed-in* person
 * counts, so it cannot be reused in someone else's browser.
 */
const readViewAs = async (request: NextRequest, userId: string | null) => {
  if (!userId) return null;

  const raw = request.cookies.get(VIEW_AS_COOKIE)?.value;
  if (!raw) return null;

  const payload = await verifyViewAsCookieValue(raw);
  return payload && payload.a === userId ? payload : null;
};
const isPublicRoute = createRouteMatcher([
  '/',
  '/login(.*)',
  '/signup(.*)',
  '/forgot-password(.*)',
  // A ban blocks sign-in, so the appeal form has to work without a session
  '/appeal(.*)',
]);

/** Admin is kept in public metadata, which is not on the session token by default */
const isAdmin = async (userId: string) => {
  try {
    const client = await clerkClient();
    const user = await client.users.getUser(userId);
    return isAdminMetadata(user.publicMetadata);
  } catch (error) {
    console.error('Could not check whether this person is an admin.', error);
    return false;
  }
};

/** Signed-in people start where their role belongs: the admin area for the team, the app for everyone else */
const landingPath = async (userId: string) => ((await isAdmin(userId)) ? '/admin' : '/dashboard');

export default clerkMiddleware(async (auth, request) => {
  const { userId } = await auth();
  const viewAs = await readViewAs(request, userId);

  // Viewing as someone is read-only: nothing that writes may reach the account being viewed
  if (viewAs && isApiRoute(request) && !isAdminApiRoute(request) && WRITE_METHODS.has(request.method)) {
    return NextResponse.json(
      { error: 'You are viewing as another person, so changes are turned off.' },
      { status: 403 }
    );
  }

  // Clerk's sign-in cards and the pitch composer belong to the signed-in person, not the one viewed
  if (viewAs && isOwnAccountRoute(request)) {
    return NextResponse.redirect(new URL('/dashboard/settings', request.url));
  }

  if (viewAs && isComposeRoute(request)) {
    return NextResponse.redirect(new URL('/dashboard/freelancer', request.url));
  }

  // The admin area is for the Story Match team only
  if (isAdminRoute(request)) {
    if (!userId) return NextResponse.redirect(new URL('/login', request.url));
    if (!(await isAdmin(userId))) return NextResponse.redirect(new URL('/dashboard', request.url));
    return;
  }

  if (userId && isPublicRoute(request)) {
    return NextResponse.redirect(new URL(await landingPath(userId), request.url));
  }

  // Signed-out people go to our own login page, not Clerk's hosted sign-in
  if (isProtectedRoute(request) && !userId) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Admins never onboard: their basic row is filled in from Clerk on the first admin visit
  if (userId && isOnboardingRoute(request) && (await isAdmin(userId))) {
    return NextResponse.redirect(new URL('/admin', request.url));
  }

  // An admin belongs in the admin area, unless they are deliberately viewing as someone else.
  // A view-as cookie that is not backed by a current admin is ignored and cleared.
  if (userId && isDashboardRoute(request)) {
    const admin = await isAdmin(userId);

    if (!admin && viewAs) {
      const response = NextResponse.redirect(new URL('/dashboard', request.url));
      response.cookies.delete(VIEW_AS_COOKIE);
      return response;
    }

    if (admin && !viewAs) {
      return NextResponse.redirect(new URL('/admin', request.url));
    }
  }
});

export const config = {
  matcher: ['/((?!_next|.*\\..*).*)', '/(api|trpc)(.*)'],
};
