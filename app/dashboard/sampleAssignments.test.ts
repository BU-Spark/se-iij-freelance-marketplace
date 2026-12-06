import { findSampleAssignment, isSampleAssignment, listSampleDeskTasks } from './sampleAssignments';
import { SAMPLE_CANDIDATES } from './sampleCandidates';

describe('sample assignments', () => {
  const now = new Date(2030, 0, 1, 9, 0);
  const desk = listSampleDeskTasks(now);

  it('keeps every deadline in the future', () => {
    desk.forEach((task) => expect(task.deadline!.getTime()).toBeGreaterThan(now.getTime()));
  });

  it('finds a sample for the drawer by id and nothing else', () => {
    expect(findSampleAssignment(desk[0].id, now)).toMatchObject({ title: desk[0].title, status: 'open' });
    expect(findSampleAssignment('a-1')).toBeNull();
    expect(isSampleAssignment('a-1')).toBe(false);
  });

  it('fills the editor desk with one newsroom and candidates who all exist', () => {
    const known = SAMPLE_CANDIDATES.map((person) => person.id);

    expect(desk.every((task) => task.organizationId === 'meridian')).toBe(true);
    expect(new Set(desk.map((task) => task.status))).toEqual(new Set(['open', 'invited', 'assigned']));
    desk
      .flatMap((task) => [...task.interestedIds, ...(task.invitedIds ?? []), task.assignedToId ?? []].flat())
      .forEach((id) => expect(known).toContain(id));
  });
});
