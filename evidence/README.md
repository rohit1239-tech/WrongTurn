# Competition evidence guide

This directory is a collection plan and a set of blank journals. A planned test, generated fixture or proposed feature is not proof of completion.

## How to keep a verifiable record

1. Give each work item a short ID and link it to a requirement or question. Use the same ID in the [daily log](DEVELOPMENT_LOG.md), [model journal](MODEL_USAGE.md) and [review log](REVIEW_LOG.md) where relevant.
2. Save the smallest material that supports the claim. Record date, environment, input, actual action, result and limitations. Distinguish a design walkthrough, a local observation, a CI run and a deployed check.
3. Use relative links for retained files. A suggested future path is `evidence/<stage>/<date>-<topic>/`. Add a commit or workflow link only after it exists. Keep pre-commit work identifiable by an input snapshot or work item ID.
4. Preserve the first failure as well as the correction and rerun. Use synthetic cases for public replay. Capture seed, versions, settings, starting map, ordered edits, expected and actual result, and the smallest reproducer.
5. Keep raw participant notes, private floor plans, personal data, credentials and unredacted prompts outside public artifacts. Inspect PDFs and screenshots as well as text. An ignore rule alone does not ensure privacy.
6. Before submission, check links from a clean copy, retain durable summaries of expiring CI artifacts, and list unsupported or unfinished claims as gaps. Prefer a short traceable chain of evidence over a gallery of screenshots.

## Judging categories

| Category | Points | Evidence to collect | What a judge should be able to verify |
| --- | ---: | --- | --- |
| Lifecycle Coverage and Depth | 30 | Dated work items connecting a real problem, requirement, design decision, implementation, check, review, release and recurring check | How a decision traveled through all eight stages and what changed along the way |
| Codex Capability Use and Fit | 25 | Redacted prompt references, relevant outputs or diffs, actual review findings, reusable skill definition and a demonstrated replay | Which specific work Codex helped with, what the engineer rejected or corrected, and how the result was checked |
| Model and Reasoning-Effort Discipline | 20 | Actual model and effort settings when visible, choice rationale, comparable outcomes, retries and lessons in the model journal | Why a particular level of effort was appropriate and when the approach changed |
| Working Result and Engineering Craft | 15 | Reproducible synthetic maps, oracle comparisons, browser journeys, accessibility checks, measured performance, release reference and limitations | Whether the core route, repair and field workflow works on a named version |
| Problem Worth Solving and Originality | 10 | Consented, de-identified incident summaries, contrary evidence and a demonstration contrasting physical reachability with signed travel | Whether the need is grounded and what the signage audit contributes |

## Lifecycle coverage

| Stage | Primary record to retain | Minimum context |
| --- | --- | --- |
| Understand | Research plan, actual permitted notes and findings if obtained | Hypothesis, participant context, counterexamples and uncertainty |
| Plan | Requirements, graph fixture, decision records and roadmap revisions | Options considered, constraints, exit checks and scope changes |
| Build | Focused diff or commit and model journal entry | Requirement, prompt, human edits and reason for the approach |
| Test | Test outputs, recorded manual checks and benchmark inputs | Version, setup, expected versus actual, seed and unresolved cases |
| Review | Codex review record linked to a specific change | Finding, severity, disposition, correction and recheck |
| Document | User guide and verified setup or walkthrough record | Exact version, commands actually run and limitations |
| Ship | Release reference, preview or deployment URL and smoke-check record | Build identity, environment, result and rollback reference |
| Automate | Workflow definition, actual run links and demonstrated reusable skill | Trigger, seed policy, replay procedure, artifact retention and recovery outcome |

## Choosing and recording model effort

Use the simplest available setting that fits the task. Routine formatting may require little reasoning. A proof about sign changes or an ambiguous regression may justify a more capable model or greater reasoning effort. Record what was actually used and why. If settings were automatic or hidden, state that explicitly. Do not infer them from output quality. Record observed time or cost only when available and comparable.

## Submission index template

Add rows only for claims with supporting records. Keep incomplete items in the daily log.

| Claim and work ID | Stage | Rubric category | Primary evidence | Independent check | Remaining limitation |
| --- | --- | --- | --- | --- | --- |
