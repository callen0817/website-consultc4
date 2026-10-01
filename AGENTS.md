# Architecture rules

- Contact research runs through one durable free-only queue with a database lease (`contact-intel` queue/sweep modes, cron 10:00/10:20/10:40 UTC, state in `contact_queue`) — internal classification may cover the full backlog immediately, external work stays bounded, and neither path sends nor changes statuses.
- C4_OUTREACH_V3 uses plain, recognizable service terms in the first two sentences and is generated as a versioned optional draft for every eligible unsent Ready-to-Send opportunity — prior versions remain in history and approved copy changes only after explicit staff replacement.
