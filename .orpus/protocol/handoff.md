# Handoff

How the sessions of this team talk to each other. Edit it for this repository; it is owner-review.

## Message kinds

Each message starts with one fixed first line:

| Kind | First line |
|---|---|
| A PR is ready for test and review | `[PR ready] #<n> <sha>` |
| A contract or its revision | `[contract] <id> rev <n>` |
| An evaluation | `[eval] #<n> <sha> PASS` or `[eval] #<n> <sha> FAIL` |
| A verdict | `[verdict] #<n> <sha> SHIP`, `FIX-FIRST` or `BLOCKED` |
| Something only the owner can decide | `[needs owner] <what>` |

After the first line: each command run with its result, the files touched, and the open questions.

A message is a notice. The records that count are ledger lines: a `[verdict]` message does not record a verdict, `orpus verdict` does.

## Channel

- Orca worker mail, to the lead or the session named in the task spec.
- A report longer than five lines goes to a file under `[hooks] report_paths`; the message carries its path.
- A long-lived session keeps a short handoff note in its Orca bot memory: where the work stands, the next step, what is in flight with its head sha, and the commands that confirm it after a restart.
