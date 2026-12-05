# Overboards convergence plan

## Where the project stands

The project is worked by the standard Overboards pipeline.
`README.md` § AI delivery board names its board and the branches the pipeline works, and its § Registration records the runner's shared standard stage declaration.
By the standards' own test ("Developing with Overboards"), the project has converged on Overboards, and [the assessment](development-standards-assessment.md) records that.
This plan lists what the project lacked against the development standards at the project revision the assessment records.
It holds no task of its own: every task is a card on the delivery board.

## What it lacks, and the cards that carry it

- **Review and branches.** `staging` requires neither the `CI` check nor a review, which is a proposed deviation. Administrators can bypass review on `main`, and the release path checks no approval (EWM-234). Commits can land without a card reference (EWM-236).
- **Documentation.** Decision records and documents break the documentation rules (EWM-237). `CLAUDE.md` points to `AGENTS.md` rather than importing it, which is a proposed deviation. The guidance's rules do not state the failure they prevent (EWM-238).
- **Static analysis and code shape.** No ShellCheck or actionlint (EWM-204). The compiler and lint rules the code follows are not held (EWM-211). The lint does not reach `infra/`, and a suppression needs no reason (EWM-228). There is no formatter (EWM-229), and no check for unused packages (EWM-230). The code-shape gates are home-built and do not reach all the code (EWM-227). There is no `.editorconfig` or checker for it (EWM-212).
- **Tests and coverage.** Untested files are not named (EWM-231). Test runs pass on focused, assertion-free and to-do tests (EWM-232).
- **Continuous integration.** Jobs have no time limit (EWM-209). CI runs on drafts and reinstalls in every job (EWM-235). Deploy ignores the runner target (EWM-239). No command runs the cheap tier alone (EWM-241). Production builds pass on warnings (EWM-233).
- **Containers.** Under `sudo`, the identifiers the gate's containers run as are root's, not the invoker's, so they write root-owned files into the working tree (EWM-240).
- **Supply chain.** Deploy grants permissions at workflow level and keeps the repository token (EWM-244). Node's version has no single source, and no record lists dependencies held back (EWM-245). The release installs its live-check browser in the job that holds the deployment role (EWM-209).
- **Deployment.** The publication path has known defects (EWM-214). Open pages can mix releases, and the live check skips assets and most headers (EWM-246).
- **Security.** No static security analyser runs in CI (EWM-250). An outage fails the audit rather than being retried and recorded as incomplete, which is a proposed deviation. Audit exceptions record no start date (EWM-248).
- **Infrastructure.** Production stacks have no deletion protection, and the site bucket and logs have no retention rules (EWM-247).
- **Accessibility.** The home page's carousel dots are under the minimum target size (EWM-225). No test checks the visible focus indicator (EWM-243). The light-only look is recorded as a deviation with no reopening condition (EWM-237).

The open decisions that block an outcome are listed under "Unresolved" in [the assessment](development-standards-assessment.md).
