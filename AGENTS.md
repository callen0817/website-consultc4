# Architecture rules

- Contact research runs as a daily free-only queue (contact-intel `mode: "queue"`, cron 10:00/10:20/10:40 UTC, state in `contact_queue`) — works through Ready to Send in readiness tiers without ever sending or changing statuses.
