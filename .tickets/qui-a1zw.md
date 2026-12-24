---
id: qui-a1zw
status: closed
deps: [qui-ku6t, qui-5vi5]
links: []
created: 2026-12-24T08:05:16Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Split remaining codecs into independent implementation tickets

Use the upstream coverage map and tested uint API to allocate distinct modules and tests to workers. Assign one owner to shared types and exports.

## Acceptance Criteria

Every remaining test group has a ticket or a documented exclusion. Link dependencies and create a final clean-clone interoperability and CI acceptance ticket.

## Notes

**2026-12-24T08:46:20Z**

Shared interfaces and exports belong to the integration owner in qui-1acp. Assigned each upstream group 2–48 exactly once across 15 family tickets. Group 1 is covered by qui-5vi5 and qui-ibem. Final M1 verification is qui-8w1e. integers qui-ud9d, floats qui-ddtb, big_numbers qui-fzua, buffers qui-01w0, typed_arrays qui-nwaj, strings qui-wpwp, fixed qui-9905, arrays qui-6oqz, json_values qui-hi0v, lexint qui-cw1v, dates qui-kxdk, dynamic qui-t4k8, frames qui-ruon, addresses qui-6lnh, records qui-i9fy.
