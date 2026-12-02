import { redirect } from 'next/navigation';
import { assignmentDrawerHref } from '../../utils/dashboard.utils';

type AssignmentsPageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

/** The old assignment list now lives on the freelancer dashboard; send old links there */
export default async function AssignmentsPage({ searchParams }: AssignmentsPageProps) {
  const openId = (await searchParams)?.assignment;
  const base = '/dashboard/freelancer';
  redirect(typeof openId === 'string' ? assignmentDrawerHref(base, openId) : base);
}
