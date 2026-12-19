# Codex review log

Use one copy per actual review. A review request alone does not establish that a review happened. Preserve the original finding separately from the engineer's assessment and verification.

## Blank review record

| Field | Record |
| --- | --- |
| Review ID, date and lifecycle stage | |
| Work item and related requirement | |
| Reviewed base and head, or exact local diff reference | |
| Scope, exclusions and requested checks | |
| Codex review prompt and output references | |
| Actual model and effort or linked model journal entry | |
| Checks the reviewer actually performed | |
| Review summary and residual risks | |

### Findings

| ID | Severity | File and location | Reported issue and impact | Reproduction or supporting evidence | Engineer disposition and rationale |
| --- | --- | --- | --- | --- | --- |

Use an explicit disposition such as accepted, disputed, deferred or needs investigation. For a review reporting no findings, record its actual scope and gaps. Leave the table empty.

### Corrections and verification

| Finding ID | Correction or reason left open | Change reference | Regression check and input | Observed result and evidence | Status and follow-up |
| --- | --- | --- | --- | --- | --- |

Record the failing behavior before the change where possible. Link the actual rerun and any subsequent review. Keep unresolved items visible in the [daily log](DEVELOPMENT_LOG.md).
