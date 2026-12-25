---
id: qui-dxd8
status: closed
deps: []
links: []
created: 2026-12-25T08:02:31Z
type: task
priority: 1
assignee: lispmeister
---
# Benchmark and improve QFILE transfer performance

Measure and optimize transfers over real and controlled networks, including latency, loss, concurrent mail, direct and relay paths and checkpoint cost.

## Acceptance Criteria

Collect reproducible timings, improve throughput with bounded resource use and preserve existing peers, approvals and restart durability.


## Notes

**2026-12-25T08:24:53Z**

Ran three 8 MiB samples per build and path on Linux with 20 ms per router egress, loss and forced relay. Median delayed direct completion fell from 9261 to 7003 ms. Across public HyperDHT, 20 MiB took 122141/99133 ms on the previous build and 80727/61512 ms with QFILE-RANGE/4. Both endpoints exited 0 in all runs. The receiver persists every verified chunk even inside a four-chunk response. Single-chunk interoperability and mixed compilers passed. Added session counts, first progress and concurrent mail timing, and a separate write/sync sample.
