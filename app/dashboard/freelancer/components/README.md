# Freelancer dashboard components

Import components and Props types as named exports from `./components`.
Internal component imports use direct sibling paths to avoid barrel cycles.

- `TaskCard` / `TaskCardProps`: assignment content and freelancer-relative status, drawn with the shared `AssignmentCardLayout`.
- `TaskSummary` / `TaskSummaryProps`: counts and links that select a task status.
- `ActiveAssignments` / `ActiveAssignmentsProps`: ongoing work, independent of feed filters.
- `TaskResponse` / `TaskResponseProps`: interest and negotiate answers, plus the invited-only Decline that hides the card (and "Show again" under the Hidden filter).

`FreelancerDashboard` retains filter/page state and task ownership selection. Its existing default export remains compatible with callers; `FreelancerDashboardProps` is exported.
`freelancer.utils.ts` owns shared feed status types, labels, page size and status derivation.

The feed's search, sort and category/location panel is the shared `AssignmentFilters` in `app/dashboard/components`, the same one the editor desk uses; `searchAssignments` in `dashboard.utils.ts` applies it.
