import { ORGANIZATIONS } from './freelancer/organizations/constants';
import { findSampleAssignment, isSampleAssignment, listSampleDeskTasks, listSampleTasks } from './sampleAssignments';
import { SAMPLE_CANDIDATES } from './sampleCandidates';

describe('sample assignments', () => {
  const now = new Date(2030, 0, 1, 9, 0);
  const tasks = listSampleTasks('user-1', now);

  it('gives each newsroom as many open samples as its card says', () => {
    ORGANIZATIONS.forEach((org) => {
      const open = tasks.filter((task) => task.organizationId === org.id && task.status === 'open');
      expect(open).toHaveLength(org.openAssignments);
    });
  });

  it('names the newsroom on the card and links to the freelancer drawer', () => {
    expect(tasks[0].contact.desk).toBe('The Meridian Post');
    expect(tasks[0].href).toBe(`/dashboard/freelancer?assignment=${tasks[0].id}`);
  });

  it('keeps every deadline in the future', () => {
    tasks.forEach((task) => expect(task.deadline!.getTime()).toBeGreaterThan(now.getTime()));
  });

  it('addresses invited and in-progress samples to the freelancer looking', () => {
    const invited = tasks.filter((task) => task.status === 'invited');
    const assigned = tasks.filter((task) => task.status === 'assigned');

    expect(invited).toHaveLength(1);
    expect(invited[0].invitedIds).toEqual(['user-1']);
    expect(assigned).toHaveLength(2);
    assigned.forEach((task) => expect(task.assignedToId).toBe('user-1'));
  });

  it('finds a sample for the drawer by id and nothing else', () => {
    expect(findSampleAssignment(tasks[0].id, now)).toMatchObject({ title: tasks[0].title, status: 'open' });
    expect(findSampleAssignment('a-1')).toBeNull();
    expect(isSampleAssignment('a-1')).toBe(false);
  });

  it('fills the editor desk with one newsroom and candidates who all exist', () => {
    const desk = listSampleDeskTasks(now);
    const known = SAMPLE_CANDIDATES.map((person) => person.id);

    expect(desk.every((task) => task.organizationId === 'meridian')).toBe(true);
    expect(new Set(desk.map((task) => task.status))).toEqual(new Set(['open', 'invited', 'assigned']));
    desk
      .flatMap((task) => [...task.interestedIds, ...(task.invitedIds ?? []), task.assignedToId ?? []].flat())
      .forEach((id) => expect(known).toContain(id));
  });
});
