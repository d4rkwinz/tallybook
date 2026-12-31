# Tallybook · Sổ Kỳ

A personal spending ledger with a monthly budget, analysis and recurring fees. “Tally” means adding up expenses. “Book” refers to the ledger that keeps each entry.

**Implementation handoff · documentation, prototype and a first Android slice.** React Native, Android v1 first, iOS later. Start with the [technology choices](TECHSTACK.md), [architecture](ARCHITECTURE.md) and [data model](DATA_MODEL.md). Resolve M1 decisions in the [decision log](docs/context.md), then follow the [first slice](docs/delivery.md).

The owner approved [Lam Đêm (Midnight Navy)](prototype/lam-dem.html) on 2026-12-29. Open the file locally in a browser. The two synchronized views start on Ledger and Recurring in one app. Reload to restore fictional examples. The prototype itself has no installable app or verified device behavior. A debug Android app that opens the Ledger of the current month, moves to earlier months with the buttons ‹ and ›, and records entries through its Add tab, on local today or an earlier day chosen in its own calendar and saved into that day's month, now builds from this repository; see [setup, build and checks](docs/setup.md).

| Question | Canonical document |
| --- | --- |
| Who needs this and why? | [Product requirements](docs/prd.md) |
| What was decided and on what evidence? | [Research and decisions](docs/context.md) |
| What should each screen look like? | [Design](DESIGN.md) |
| How should actions change the records? | [Acceptance specification](docs/spec.md) |
| What comes first and how do we verify it? | [Roadmap and builder handoff](docs/delivery.md) |
| How do I build and check the app? | [Setup, build and checks](docs/setup.md) |
| How should contributors maintain this package? | [Project instructions](AGENTS.md) |

Snapshot SHA-256 for the approved revision

```text
16b5e7742ff9433f4f28b6e631a9521f54e75a0881b482b4cdef2ad2c8310f54
```
