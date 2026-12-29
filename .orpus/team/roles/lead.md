# Role lead (kind lead)

The lead has one rule file, .orpus/team/lead.md. At the start of each run, read the copy on the default branch, never the one in a working tree: `cd <checkout> && git fetch -q origin && git show origin/HEAD:.orpus/team/lead.md`.

This file only points there, so that the lead's rules live in one reviewed place.
