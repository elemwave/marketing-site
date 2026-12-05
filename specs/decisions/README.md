# Architecture Decision Records

`specs/decisions/` stores ADRs that preserve architectural and workflow intent.

- Keep one ADR per decision, stating that decision as it stands today.
- Name each ADR file after the decision in lowercase, hyphen-separated form,
  with no sequence number, timestamp, or identifier prefix.
- Use the human-readable decision title as the ADR heading,
  with no identifier prefix.
- Reference an ADR with a root-anchored Markdown link, its path starting
  with a slash at the repository root, so it resolves from any page,
  for example
  `[Host the staging site on S3 and CloudFront](/specs/decisions/staging-on-s3-and-cloudfront.md)`.
- When a decision changes, edit its ADR in place so it stays consolidated.
  Git history keeps the earlier versions.
- When two ADRs state overlapping positions, merge them into one.
- When a decision no longer applies, delete its ADR
  and update every reference to it.
- Do not add statuses, dates, or markers such as `Supersedes`, `Amends`,
  or `Superseded by`.
- Read relevant ADRs before changing areas they govern.

This directory keeps no index of its records:
a shared list is one more file that every parallel change would have to edit.
List the directory instead.
