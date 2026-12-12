# Overboards convergence plan

## Where the project stands

The project is worked by the standard Overboards pipeline.
`README.md` § AI delivery board names its board and the branches the pipeline works, and its § Registration records the runner's shared standard stage declaration.
By the standards' own test ("Developing with Overboards"), the project has converged on Overboards, and [the assessment](development-standards-assessment.md) records that.
This plan lists what the project lacked against the development standards at the project revision the assessment records.
It holds no task of its own: every task is a card on the delivery board.

## What it lacks, and the cards that carry it

- **Levels.** `U1` and `T1` sit below the static public site minimum (`U2`, `T2`): no availability target or support response times are agreed with Elemwave. Each is a deviation whose reopening condition is proposed.
- **Review and branches.** `staging` requires neither the `CI` check nor a review, which is a proposed deviation. The release path checks no approval, a decided deviation. `main`'s protection exempts administrators and lets `j-d` skip review, so `R` does not meet `R3`: a decided deviation, reopened when EWM-234's merge actions are run. Every commit names its card save two record-keeping subjects, a decided deviation.
- **Documentation.** The project has no check that its relative links resolve, no size budget on its agent guidance and no glossary of the product's terms, the three `D2` clauses, each a proposed deviation. `CLAUDE.md` points to `AGENTS.md` rather than importing it, which is a proposed deviation. The framework-managed guidance does not state the failure its rules prevent, a change the framework's own release owes and EWM-255 waits for.
- **Static analysis and code shape.** There is no formatter (EWM-229). The code-shape gates are home-built and do not reach all the code (EWM-227). The root `.editorconfig` and its pinned checker are delivered (EWM-212). The linter rejects a non-null assertion in product code only, a decided deviation.
- **Tests and coverage.** The rules for the test runs that are not brought (to-do tests, reasonless skips, the runners' warnings) are a decided deviation.
- **Continuous integration.** The production build cannot fail on a warning, because Next.js has no such setting, a decided deviation. Reinstalling in every job is a decided deviation. The runner rules not brought while the repository is public are a decided deviation.
- **Supply chain.** Node's version has no single source, and the release job's browser install is not a frozen install, each a decided deviation. Images are pinned to a major version rather than an exact one, there is no lockfile linter, and one deployment role serves both environments, each a proposed deviation. The release's live check runs in the job that holds the deployment role, so work that needs no credentials is not kept apart from the job that has them; no card carries it yet.
- **Deployment.** A newer staging publication cancels the one in progress, which is a proposed deviation. The publication path has known defects, and the live check opens only the home page in a browser, so it judges the content policy on that page only (EWM-214).
- **Security.** No static security analyser runs in CI (EWM-250). An outage fails the audit rather than being retried and recorded as incomplete, which is a proposed deviation. Audit exceptions record no start date, a decided deviation.
- **Infrastructure.** The site bucket has no lifecycle rules though it keeps every earlier release's fingerprinted files, CDK's log groups have no retention, and two deploy steps test the environment's name, each a decided deviation.
- **Accessibility.** The light-only look is recorded as a decided deviation with its reopening condition.

The open decisions that block an outcome are listed under "Unresolved" in [the assessment](development-standards-assessment.md).
