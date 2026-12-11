# Comparisons with Example

Example (`aircury/overboards-example-project`) is the organisation's model
project and the template new projects start from. The Elemwave marketing site
(`elemwave/marketing-site`) was not started from Example: it is a public static
website, a Next.js export served from S3 and CloudFront, in its own GitHub
organisation and cloud account, and Example has taken practices from it. This
record is of the comparisons made in the other direction, Example's practices
weighed for the site.

It says which Example revision the site was last compared with, what the site
keeps as its own in each area, what it took, and what it set aside and why.
Whatever differs from Example and is not listed here is the site's own, and is
not drift.

## Baseline

| What                                     | Revision                                                               |
| :--------------------------------------- | :--------------------------------------------------------------------- |
| Example, last checked                    | `39bd9075a6e77c163963e3d7526aeb73f61d8348` (staging, 11 December 2026) |
| The site, as it stood at that comparison | `eeb80c4cc100` (staging; main was at `81311cbad662`)                   |

The comparison of 7 December 2026 read only what Example changed after
`eb617199`.

The comparison of 6 December 2026 read only what Example changed after
`37fd0cc0`.

The comparison of 5 December 2026 read only what Example changed after
`742199eb`.

The comparison of 30 November 2026 was whole: Example as it stood against the
site as it stood, because no earlier revision had been recorded. It was made in
three areas (tooling, the product and documentation), not the five of a project
with a backend. No earlier comparison was found on the delivery board or in the
history; § History names the single practices taken before it.

## Making the next comparison

1. Compare Example from the revision above to its new revision. Read the
   difference in content, not the list of commits.
2. Skip what § Left out names, unless Example's change answers the reason
   recorded there.
3. Skip what § Offered to Example names: it came from the site.
4. Weigh each practice against the levels agreed in `README.md` § Development
   standards: several are low on purpose. Of a backend, database, sign-in or API
   practice, only the idea is a candidate.
5. File each practice worth taking as a card on the delivery board, with
   Example's files attached as they stood at the compared revision.
6. Record the new revision under § Baseline, one row under § History, and
   anything newly set aside under § Left out.

## Dispositions

Every status in this record is one of these words:

- **Kept**: the site's own, retained instead of Example's.
- **Adopted**: taken from Example as it is, apart from the names.
- **Adapted**: taken from Example and changed; the reason is recorded.
- **Left out**: Example has it and the site does not, for a reason recorded.

A card listed as taken records a decision to take the practice. The card says
whether it has been delivered.

## Areas

Every area is the site's own, so every status is Kept. Each entry says what the
site keeps and which cards were filed on 30 November 2026 to take a practice.

- **The site itself**. Kept. A Next.js static export in `projects/marketing/`
  (`projects/marketing/next.config.ts`), with its unit and browser suites and
  its lint, and the records for its chrome, booking, demo request and videos
  under `specs/decisions/`.
  Taken: EWM-206, EWM-207, EWM-210, EWM-211.
- **The local environment**. Kept. `docker-compose.yml` (the development server
  behind nginx), the `Makefile` and `specs/features/workspace-setup/spec.md`.
  Taken: nothing.
- **The verification gate and its checks**. Kept. `make ci` in three tiers, with
  CI held to the same targets
  (`specs/decisions/verification-gate-tiers-and-ci-parity.md`), and the site's
  own checks under `tools/`.
  Taken: EWM-199, EWM-202, EWM-204, EWM-205, EWM-212.
- **Hosting and deployment**. Kept. Two environments on S3 and CloudFront,
  declared in `infra/` with its runbook (`infra/README.md`); a release publishes
  the export CI checked (`specs/decisions/publish-the-checked-export.md`).
  Taken: EWM-203, EWM-209.
- **What a visitor and a crawler meet**. Kept. The security headers
  (`config/security-headers.json`), the crawler policy
  (`specs/features/search-visibility/spec.md`), the accessibility scan and the
  approved screenshots (their records under `specs/decisions/`),
  `docs/browser-support.md` and `docs/performance-budget.md`.
  Taken: EWM-200; waiting: EWM-213.
- **Agent guidance and skills**. Kept. `AGENTS.md`, `FRAMEWORK.local.md`; shared
  with Example through the framework and the skills submodule, not through it.
  Taken: EWM-208.
- **The delivery board and pipeline**. Kept. `README.md` § AI delivery board,
  `.overboards/red-run.json` and its launchers (`scripts/red-run/`).
  Taken: nothing.
- **Documentation and decision records**. Kept. `specs/decisions/README.md` (a
  record is named by its topic and edited in place) and the behaviour catalogue
  under `specs/features/`.
  Taken: this record, Adapted from Example's `docs/template-adoption.md` for a
  project not started from it.
- **The commitment levels**. Kept. The site's own, as a public site in
  production (`README.md` § Development standards,
  `docs/development-standards-assessment.md`).
  Taken: EWM-201.

Example's backend, database, sign-in and API contract have no counterpart here:
the site has no server, no store, no sign-in and no API. The "waiting" cards are
in Deep backlog: each says what would bring it forward.

The comparison also found things that are not Example's practices. They were
filed as ordinary cards: EWM-214 (four defects of the publication path), EWM-215
(the choice of CI runner while the repository is public), EWM-216 (the framework
files at 2.6.1 where 2.10.1 is current) and EWM-217 (documents, comments and one
test that point at what the repository does not have). Example's answers to
seven existing cards were added to them as comments: EWM-20, EWM-21, EWM-31,
EWM-177, EWM-181, EWM-186 and EWM-193.

## Left out

Decided on 30 November 2026. Each entry names what Example has and why the site
does not take it. Where the standards ask for a practice set aside here, EWM-201
settles it as a gap or as a deviation.

Weighed and set aside by decision: nothing. Every candidate put to the decision
was filed.

Not brought, because the cost is out of proportion:

- **Every requirement named by a test, a check that links and cited records
  resolve, and a ceiling on `FRAMEWORK.local.md`**: 114 requirements carry no
  annotation, EWM-217 corrects the few references that lead nowhere, and the
  file is 163 lines. EWM-201 proposes the three as deviations. Brought in when
  a requirement or a cited record is found untested or unresolved with no check
  having caught it, or `FRAMEWORK.local.md` passes 330 lines.
- **Gate resume with its run record, and deployment steps as tested scripts**:
  the first is about 950 lines for a gate whose cost is one stage, the browser
  tests; the second is a rewrite of a release path that works. Brought in when
  a stage other than the browser tests costs a gate run more than once in a
  month, or a release fails for a reason a tested script would have caught.
- **A lint for undefined Tailwind classes**: a hand check found every token
  defined (`projects/marketing/app/globals.css`). Brought in when a defect is
  traced to an undefined Tailwind class.
- **A report of resources changed by hand, and telling the pipeline which files
  nearly every card changes**: no case of either is recorded. Brought in when
  the first case of either is recorded.
- **A glossary of the product's words, and Example's registers of traps and its
  notes**: a marketing site's words are its copy, and the lessons are tied to no
  failure of the site. Brought in when a failure of the site is traced to a
  misread product word or to a trap one of Example's registers records.

Not brought, as a class, after the review of Example made on 25 November 2026:

- hand-written readers of YAML, shell or SQL where a maintained tool exists;
- tests that hold the wording of a document;
- home-built analysers with a standard equivalent;
- specifications, and requirement coverage, for tooling.

A class is brought in when a defect of the site is traced to its absence.

Not brought, because the site decided the matter itself or it does not fit:

- **A secret scanner as a gate stage, no retry in the browser suite, an
  accessibility scan limited by tags, and an outage allowance for the dependency
  audit**: EWM-199, EWM-207, EWM-200 and EWM-202 take each practice in the
  site's own form (GitHub's own scanning, one retry kept, axe's default rule
  set, an audit that cannot run fails). Example's form is brought in when the
  site's own one misses what it would have caught: a committed secret, a flaky
  test passing on its retry, an accessibility defect outside axe's default set,
  or an audit outage holding back a release more than once in a month.
- **Exact base image tags, image scanning, local ports bound to loopback, log
  expiry and resource tags**: images are pinned to a major version by decision
  (`specs/decisions/verification-gate-tiers-and-ci-parity.md`), production is
  files in a bucket, and the local stack serves a public site. Brought in when a
  moved image tag breaks a run, production gains a server, or the local stack
  serves anything that is not public.
- **A role per job declared in the repository**: the deploy role and the CI
  image-pull role are kept by hand in the account (`infra/README.md`), and the
  workflows name them by `DEPLOY_ROLE_ARN` and `CI_IMAGES_ROLE_ARN`. Brought in
  when either hand-kept role is rebuilt, or a change to one by another
  repository that shares it breaks this site's deploy or CI.
- **`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and
  `noPropertyAccessFromIndexSignature`**: level L3 where the site agreed L2, at
  116, 4 and 10 errors. Brought in when the site agrees level L3.
- **Web vitals reported from browsers, a nightly run of the gate and a bundle
  budget kept by size-limit**: O1 and U1 are agreed on purpose, and the site's
  own budget also holds the largest image and the total weight
  (`docs/performance-budget.md`). Brought in when the site agrees a level above
  O1 or U1, or a slowdown reaches visitors that the budget did not catch.
- **Styles under a per-request nonce, server-side reads and server-action
  forms**: a static site has no server, and the exception for styles is recorded
  (`docs/development-standards-assessment.md`). Brought in when the site gains
  a server.
- **Lint rules against raw HTML and dynamic code**: above the agreed S2, and no
  visitor input reaches a page. Brought in when the site agrees a level above
  S2, or visitor input reaches a page. Semgrep is no longer set aside: it runs
  as the gate's `Security analysis` stage, which the standards ask for at every
  level.
- **No release for a documentation-only change, a fail-on-demand route and time
  budgets for suites**: each set aside for projects compared before this one,
  and nothing differs here. Brought in when a later comparison finds the site
  differs from those projects in what set them aside.

## Offered to Example

These Example cards came from the site. A later comparison never proposes
bringing one back: EXA-275 to EXA-277, EXA-496 and EXA-608. Example last read
the site at staging `89eedb7009c5` (25 November 2026).

## Practices

Elemwave Marketing's position on each practice in Example's catalogue
(`docs/practices.md` in Example), one row per entry, in two tables (active and retired), each in id order.
Every row was weighed against the Example revision this record says Elemwave Marketing caught up with, which each spread moves,
so a later change to a practice Elemwave Marketing took is offered again;
a row's note says `last weighed at example <revision>` while such a change waits for a decision.
The statuses are adopted, adapted (how and why), own equivalent (where),
not yet (the condition, or `until the catalogue's condition` for an entry the catalogue holds back),
and declined (why, who, when).
A practice Example retired is removed (the card that took it out), removing (the open card taking it out),
kept (why, who, when) or not carried (Elemwave Marketing never had it).
A row's note says what the spread needs in one clause; the evidence is in the cards and decision records it names.
A card that changes Elemwave Marketing's position on a practice updates its row in the same change.
An entry with no row has not been assessed.

### Active

<!-- prettier-ignore -->
| AX | Practice | Status | Cards | Note |
| --- | --- | --- | --- | --- |
| AX-1 | One tiered gate, `make ci`, that CI runs stage by stage | **adopted** | EWM-241, EWM-258 | the site's own three tiers declared once, CI's jobs calling the same make targets under a parity test; EXA-815's planted-case stage and EXA-814's test time budgets never existed here (Jose Diaz, daily page, 10 Dec 2026) |
| AX-2 | Every check can be narrowed to the files a change touched | **own equivalent** | EWM-204, EWM-252 | `FILES` narrows the app's lint, the shell analysis, the workflow lint and the editor conventions check, `PATHS` the infrastructure tests; the app and browser suites narrow only by hand |
| AX-3 | The gate runs in its own Compose project per checkout, publishing no port | **declined** |  | beyond the standards: a gate run publishes no port, and no failure from sharing the default Compose project is recorded (Jose Diaz, 7 Dec 2026) |
| AX-4 | Formatters and editorconfig cover every file; the local gate applies them and CI only checks | **adapted** | EWM-212, EWM-229 | pinned Prettier, applied by the gate and checked by CI; a root `.editorconfig` that agrees with it, held over every tracked file by the pinned editorconfig-checker in the cheap tier and CI's `Lint` job, which checks and rewrites nothing (EWM-212); EXA-839, taken from EWM-227, changed only Example's lint (Jose Diaz, daily page, 10 Dec 2026) |
| AX-6 | TypeScript is strict and linted with type information, zero warnings | **adapted** | EWM-211, EWM-228 | strict with the two type-aware promise rules; the three L3 flags left out at the agreed L2, non-null barred in product code only (Jose Diaz, 30 Nov 2026); EXA-839 came from EWM-227 and asks nothing more (Jose Diaz, daily page, 10 Dec 2026) |
| AX-8 | Code shape is held to limits: complexity, file length and duplication, with baselines that only fall | **adapted** | EWM-65, EWM-227 | file length and cognitive complexity by stock ESLint rules in ESLint's own suppressions; no depth or parameter limit; duplication in the app and `infra/` only; EXA-839 took this from EWM-227, and EXA-814's inline-style rules stay out while the content policy admits inline style (Jose Diaz, daily page, 10 Dec 2026) |
| AX-9 | No recorded figure may be looser than on the target branch | **declined** |  | the standards ask it from R4; at the site's R3 they ask only that the person approving sees a rise, and allow no ratchet of the site's own (Jose Diaz, 7 Dec 2026) |
| AX-10 | Shell scripts and GitHub workflows pass ShellCheck and actionlint | **adopted** | EWM-204 | `make lint-workflows` is actionlint alone, as EXA-815 left Example's check; the few tests of workflow-level permissions and of the `CI` verdict's wiring are kept as cheap (Jose Diaz, daily page, 8 Dec 2026) |
| AX-11 | Dependencies install from the lockfile only, with install scripts withheld | **adapted** | EWM-205, EWM-249 | frozen installs, install scripts withheld; no lockfile linter (Jose Diaz, 30 Nov 2026) and the release's browser install kept (Jose Diaz, 5 Dec 2026) |
| AX-12 | No declared package goes unused | **adopted** | EWM-230 | knip in dependency mode over both manifests, each excuse reasoned in `knip.jsonc`; an excuse no longer needed fails; EXA-839 and EXA-814 only dropped Example's excuses for files it deleted (Jose Diaz, daily page, 10 Dec 2026) |
| AX-13 | The production build fails on a warning nobody accepted | **adopted** | EWM-233, EWM-262 | the CDK synthesis fails on an unacknowledged warning; EWM-262 fails `next build` on any warning not accepted in `turbopack.ignoreIssue` (Jose Diaz, 7 Dec 2026); EXA-840 came from EWM-233 (Jose Diaz, daily page, 10 Dec 2026) |
| AX-14 | The client bundle has a size budget | **own equivalent** |  | the site's performance budget holds gzipped JavaScript, the largest image and the export's total weight; size-limit set aside (Jose Diaz, 30 Nov 2026) |
| AX-15 | A test run fails on any test that did not really run, and nothing is retried | **adapted** | EWM-207, EWM-232 | focused and assertion-free tests fail; one browser retry, but a test that needs it fails the run (Jose Diaz, 30 Nov 2026); to-do tests and runner warnings a deviation |
| AX-19 | Each test, and each browser check, arranges its own data and its own signed-in person | **declined** |  | does not apply: the site stores no records and has no sign-in, so a test has no data or person to arrange (Jose Diaz, 7 Dec 2026) |
| AX-20 | Doubles only where the real thing is out of reach, each held to the real adapter by one contract suite | **declined** |  | does not apply: the site has no backend with ports and adapters; its stand-ins replace a third-party widget and framework parts (Jose Diaz, 7 Dec 2026) |
| AX-23 | Coverage floors sit just below the measurement and only rise; untested files are named | **adopted** | EWM-231 | aggregate floors pinned just under the measurement; Vitest and Jest name every untested file, each exemption reasoned in the coverage settings; EXA-814's test time budgets never existed here (Jose Diaz, daily page, 10 Dec 2026) |
| AX-24 | Browser checks run against the production build and keep their trace on failure | **adopted** |  | the static export served as it is published; trace kept on failure, and CI uploads the report from every run not cancelled; the checks always ran in one copy, as EXA-814 now does (Jose Diaz, daily page, 10 Dec 2026) |
| AX-25 | Browser checks act only on the hydrated, settled page | **declined** |  | beyond the standards, and no failure of the browser checks is traced to an unhydrated page (Jose Diaz, 7 Dec 2026) |
| AX-26 | Every page is scanned for accessibility in a real browser | **adapted** | EWM-28, EWM-121, EWM-200, EWM-243 | axe's default rules plus target size, desktop and 375 px, every Tab stop; light only (Jose Diaz, 4 Dec 2026); the page list is named by hand, not tested; EXA-814 changed only comments (Jose Diaz, daily page, 10 Dec 2026) |
| AX-27 | The shared layout is compared with approved screenshots, recorded only in the pinned Playwright image | **adopted** | EWM-44 | desktop Chromium, 50-pixel tolerance, pinned image; light only (Jose Diaz, 4 Dec 2026); Playwright's default `updateSnapshots`, no list of changed approvals; approvals already run in one copy, as EXA-814 now does (Jose Diaz, daily page, 10 Dec 2026) |
| AX-28 | The supported browsers are published, and the browser checks run in exactly those | **adapted** |  | `browserslist` floors published in `docs/browser-support.md`, every spec in Chromium, Firefox, WebKit and a phone profile on every run; the list kept in step by review, as EXA-797 does, and EXA-814's one-at-a-time Chrome project serves records the site does not keep (Jose Diaz, daily page, 10 Dec 2026) |
| AX-30 | Everything runs in containers through make, as the host user | **adopted** | EWM-240 | Compose and the Makefile, containers as the invoking user, `sudo` included, Next.js's committed `.env` holding the only settings; EXA-815's second local copy, EXA-797's version comments, EXA-814's browser-check copies and EXA-841's toolkit image (weighed under AX-40) have no counterpart here (Jose Diaz, daily page, 10 Dec 2026) |
| AX-31 | Jobs run on Aircury's runners unless a required variable or a per-run box says otherwise | **adapted** | EWM-108, EWM-215, EWM-239 | the variable is required and stays `github-hosted` while the repository is public, release jobs pinned with their reason and no per-run box (Jose Diaz, 5 Dec 2026); `ci.yml` recalls `runs-on` by anchor, and EXA-825's login job (weighed under AX-35) and EXA-814's nightly budgets leave the runner rules as they are (Jose Diaz, daily page, 10 Dec 2026) |
| AX-33 | CI runs on main and by hand, never on its own on a pull request, cancels superseded runs, and gives one verdict, `CI` | **adapted** | EWM-109, EWM-235, EWM-259 | also on a push to `staging`, which publishes the staging site; EWM-259 took EXA-829's change, never on a pull request and by hand elsewhere (Jose Diaz, daily page, 8 Dec 2026); EXA-825, EXA-841 and EXA-814 changed only Example's records and release steps (Jose Diaz, daily page, 10 Dec 2026) |
| AX-34 | Installs and caches are keyed on lockfile, manifest and install recipe | **adapted** | EWM-40, EWM-235 | no cache across CI jobs, whose installs take under a minute (Jose Diaz's Auto-pilot, 5 Dec 2026), and the local stamp hashes manifest and lockfile, not the recipe; EXA-815's anchored steps are already how `ci.yml` is written (Jose Diaz, daily page, 8 Dec 2026) |
| AX-35 | Images come from ECR Public, pulled logged in, one login per run obtained by a job that runs no repository code | **adapted** | EWM-54, EWM-239 | each job logs in through a pull-only role, a job's own Docker configuration and the anonymous fallback not taken while public (Jose Diaz, 5 Dec 2026); EXA-825's one login job is not taken, the check jobs holding the identity token only while they run the branch's own scripts, every tool in a container that never sees it (Jose Diaz, daily page, 10 Dec 2026) |
| AX-36 | main is re-verified every night | **declined** |  | no nightly run: O1 and U1 are agreed on purpose; brought in when the site agrees a level above them, or a slowdown reaches visitors (Jose Diaz, 30 Nov 2026) |
| AX-37 | Production releases only a revision whose CI verdict is green | **adopted** | EWM-19, EWM-26, EWM-127, EWM-214 | Deploy finds the push run of `CI` that checked the revision and requires its `CI` job green before any credential, for staging as for production |
| AX-38 | A green main releases production, and only forward | **adapted** | EWM-203 | on `main` CI dispatches only while the verified revision is the tip; no comparison with the live revision, a recorded deviation (Jose Diaz, 7 Dec 2026) |
| AX-39 | A person can release an urgent fix on its quick checks | **declined** |  | the standards allow an emergency release but do not ask for one, and a whole CI run takes about 14 minutes (Jose Diaz, 7 Dec 2026) |
| AX-40 | One deployment workflow for every environment, releasing exactly what it built, from a clean copy | **adapted** | EWM-26, EWM-209, EWM-214, EWM-246 | one Deploy for both environments publishes the export CI checked; CDK synthesises at release holding the role, as the staging credentials and the published pages it reads need it, so EXA-841's checked output deployed by a toolkit apart from the release copy is not taken, a `Y3` rule above the agreed `Y2`; no GitHub environment, and staging cancels a superseded run (Jose Diaz, daily page, 10 Dec 2026) |
| AX-41 | Every deployed part's health answer says whether it can work and names the revision it runs | **own equivalent** | EWM-25 | the published `/version.json` names the revision and the live check reads it back; a static site has no data store to report on |
| AX-43 | After a release, a browser with no cloud credential opens the released site's public pages | **own equivalent** | EWM-25, EWM-209, EWM-246 | Deploy's live check opens the home page in Chromium and fetches the rest; it runs with the release's cloud role in its environment, a gap for the spread |
| AX-44 | Rolling back is a redeploy of a named revision whole, or one alias command | **adapted** | EWM-203 | a person runs Deploy naming the revision and why; its checked export is kept 7 days, after which its CI run is re-run first; no rehearsal recorded |
| AX-45 | Every environment's infrastructure is synthesised in CI and held to a cost and hygiene policy | **adapted** | EWM-233, EWM-247 | both environments synthesised by the infrastructure tests, holding deletion protection and warnings; no tag or cost policy (Jose Diaz, 30 Nov 2026) |
| AX-46 | Differences between environments are declared capabilities | **adapted** | EWM-247 | `siteEnvironment` declares access, indexing and deletion protection; Deploy and the live check still test for `staging` (Jose Diaz's Auto-pilot, 5 Dec 2026) |
| AX-48 | Each hosted environment has a recovery inventory and a restore procedure | **own equivalent** |  | `infra/README.md`'s first-time setup rebuilds each part in order; the site keeps no data of its own, so nothing is restored |
| AX-49 | Sign-in is delegated to Link Hub as a full satellite | **declined** |  | does not apply: a public marketing site with no sign-in (Jose Diaz, 7 Dec 2026) |
| AX-53 | Sign-in shows the restricted-use notice and the previous sign-in, and records acceptance of the terms of use | **declined** |  | does not apply: the site has no sign-in (Jose Diaz, 7 Dec 2026) |
| AX-55 | An object is authorised for each action, and a refused one looks absent | **declined** |  | does not apply: nobody signs in to the site or acts on any object in it (Jose Diaz, 7 Dec 2026) |
| AX-57 | Every answer carries the protective headers and is not stored by default | **adopted** |  | the headers at the CDN from one declaration, checked live after each publication, not nightly; no page sits behind a session, so nothing needs `no-store` |
| AX-58 | Pages run under an enforcing content policy with a per-request nonce, proved in the browser | **adapted** |  | inline scripts admitted by the hashes of the built pages, as a static export has no server to mint a nonce; styles keep `'unsafe-inline'` (Jose Diaz, 30 Nov 2026) |
| AX-59 | Only the CDN reaches the application | **not yet** |  | until the site gains a server |
| AX-60 | Staging asks for an HTTP Basic credential at the edge | **own equivalent** |  | the site's own CloudFront Function on staging; the credential is set by an operator in Parameter Store and the edge holds it encoded, not as a digest |
| AX-61 | Hosted configuration is declared once: generated secrets are made once and unseen, operator values are required before a release | **own equivalent** |  | staging's two operator values are checked present by name, unprinted, before each staging publication; the site generates no secret |
| AX-62 | Every hosted secret has a written rotation procedure | **not yet** |  | until the catalogue's condition (one rotation is rehearsed in Example and the date recorded) |
| AX-63 | What the product keeps about a person is listed, each place with its lifetime | **declined** |  | does not apply: the site keeps nothing about a person; demo requests go to a hosted form and bookings to Calendly (Jose Diaz, 7 Dec 2026) |
| AX-64 | A person the identity service deletes is erased from the product | **declined** |  | does not apply: the site keeps no person and uses no identity service (Jose Diaz, 7 Dec 2026) |
| AX-65 | Dependencies are audited on every hosted run and nightly, with time-boxed deferrals | **adapted** | EWM-202, EWM-248 | a gate stage on every CI run and daily through the recurring dependency card, with no nightly, an outage failing rather than passing as incomplete (Jose Diaz, 30 Nov 2026); EXA-846's and EXA-849's image fixes have no counterpart in Alpine images with no image scan (Jose Diaz, daily page, 10 Dec 2026) |
| AX-66 | Container images are scanned on a schedule, with time-boxed exceptions | **not yet** |  | until the site gains a server |
| AX-67 | A secret committed in any tracked file fails the gate | **adapted** | EWM-199 | GitHub's secret scanning and push protection on the public repository, which the standards accept there, and no gate stage (Jose Diaz, 30 Nov 2026), so EXA-843's and EXA-847's Trivy allow-list changes have nothing to act on here (Jose Diaz, daily page, 10 Dec 2026) |
| AX-68 | Code is checked for known insecure patterns by Semgrep's maintained packs | **adopted** | EWM-250 | the registry's `p/typescript` and `p/javascript` fetched as published on every run, with no pack digest or exceptions file, as EXA-826 asks; no finding accepted yet (Jose Diaz, daily page, 8 Dec 2026) |
| AX-69 | Workflows pin every external action to a full commit SHA, and their tokens start from nothing | **adopted** | EWM-205 | pins held by GitHub's setting, which also holds any action a login job as EXA-825's would add (Jose Diaz, daily page, 10 Dec 2026) |
| AX-70 | Each CI job assumes its own OIDC role, trusted only by its branch or environment | **adapted** | EWM-20 | OIDC only, but one hand-kept deploy role for both environments, guarded by a ruleset on `staging`, and one CI images role; a recorded deviation (Jose Diaz, 7 Dec 2026) |
| AX-74 | Aggregates record domain events and the use case announces them inside its unit | **declined** |  | does not apply: the site has no backend, so no aggregates or use cases (Jose Diaz, 7 Dec 2026) |
| AX-81 | API contract changes are refused when the running release could not read them | **declined** |  | does not apply: the site has no backend or API contract (Jose Diaz, 7 Dec 2026) |
| AX-87 | Pages read their data on the server, through one gateway per feature, with import directions held by the lint | **not yet** |  | until the site gains a server |
| AX-90 | Failures and unknown addresses land on the product's own screens, with a reference | **adapted** | EWM-210 | the site's own screens with a reload and no reference: a static site has no server log for one to point to |
| AX-91 | Every page has a skip link, one main landmark and heading, its own title and a visible focus ring | **own equivalent** | EWM-4, EWM-243 | focus shows the browser's ring or the control's own, and a browser walk of every Tab stop fails one that looks the same focused and unfocused |
| AX-92 | Screens are styled with Tailwind over the design system's tokens, with no literal colour and every class linted | **adapted** | EWM-193 | Tailwind over `@theme` tokens with faces in the repository; older literal colours remain a recorded gap, and no class lint (Jose Diaz, 30 Nov 2026); the menu is already a native `<dialog>` with no UI library, as EXA-542's record now decides (Jose Diaz, daily page, 10 Dec 2026) |
| AX-93 | Light, Dark and System modes, with the design system's dark neutrals | **declined** | EWM-222 | the Elemwave brand's look is light only (Jose Diaz, 4 Dec 2026) |
| AX-94 | Every product requirement is named by a test, and every name a test gives exists | **declined** |  | no requirement carries an annotation; brought in when one is found untested (Jose Diaz, 30 Nov 2026) |
| AX-109 | Every dialog comes from one shared primitive that owns focus, on the native modal `<dialog>` | **adapted** |  | the menu is a native modal `<dialog>`; booking is Calendly's own modal, its focus trap given up in a decision record; no shared primitive or lint |
| AX-110 | Markdown or HTML from outside the product renders inert: no raw HTML, no fetched images | **declined** |  | does not apply: the site renders only its own content; its one raw HTML is its own JSON-LD record (Jose Diaz, 7 Dec 2026) |
| AX-112 | What a change owes another system is written with it and delivered after the commit, once | **declined** |  | does not apply: the site changes nothing in another system and sends nothing to one (Jose Diaz, 7 Dec 2026) |
| AX-113 | A product on another product's database changes none of it and checks it against the owner's structure | **declined** |  | does not apply: the site has no database (Jose Diaz, 7 Dec 2026) |
| AX-114 | Two programs that share one store are tested against the same worked examples | **declined** |  | does not apply: the site has no store (Jose Diaz, 7 Dec 2026) |
| AX-115 | A credential the product keeps for someone is sealed so only the part that uses it can open it | **declined** |  | does not apply: the site keeps no credential for anyone (Jose Diaz, 7 Dec 2026) |
| AX-152 | A token the product issues is shown once, kept only as its hash, and starts with a prefix that says what it is | **declined** |  | does not apply: the site issues no token (Jose Diaz, 7 Dec 2026) |
| AX-153 | Requests to addresses people or other systems supply reach only public destinations | **declined** |  | does not apply: the site requests no address people or other systems supply; the live check reads the site's own address (Jose Diaz, 7 Dec 2026) |
| AX-155 | The development stack publishes its ports on this machine's loopback, more widely only for a remote engine or a QA environment | **not yet** |  | until the local stack serves anything that is not public: it serves only the public site and has no sign-in, as § Left out decided on 30 Nov (Jose Diaz, daily page, 11 Dec 2026) |

### Retired in Example

<!-- prettier-ignore -->
| AX | Practice | Status | Cards | Note |
| --- | --- | --- | --- | --- |
| AX-118 | Workflows and commands read by hand-written awk readers | **not carried** |  |  |
| AX-119 | Guidance notes held to fixed phrases | **not carried** |  |  |
| AX-120 | A wall-clock check with its own PHP, TypeScript and shell tokenisers | **not carried** |  |  |
| AX-121 | Migration lock safety judged by a hand-written SQL tokeniser | **not carried** |  |  |
| AX-122 | A home-made Markdown line-length judge | **not carried** |  |  |
| AX-123 | Hand-written security analysis rules pinned by planted cases | **not carried** |  |  |
| AX-124 | A home-made source reachability check for dead code | **not carried** |  |  |
| AX-125 | Spec coverage over the project's own tooling specs, with an exemptions list | **not carried** |  |  |
| AX-126 | An in-memory double, a broken double and a contract for every port, held by a port inventory | **not carried** |  |  |
| AX-127 | Four change outcomes and attempt keys for store failures | **not carried** |  |  |
| AX-128 | A failure redactor that kept exception messages out of the logs | **not carried** |  |  |
| AX-129 | Hand-made route access records and session and origin guards instead of Symfony Security | **not carried** |  |  |
| AX-130 | Link Hub records nothing reads: machine callers, access-level history and access ends | **not carried** |  |  |
| AX-131 | A hand-written cache of Link Hub's signing keys | **not carried** |  |  |
| AX-132 | Reads bounded one by one through a read budget | **not carried** |  |  |
| AX-133 | API compression in PHP and a second session system for notices | **not carried** |  |  |
| AX-134 | A checker of declared test skips | **not carried** |  |  |
| AX-135 | Browser checks dealt by a home-made dealer under a counted request allowance | **not carried** |  |  |
| AX-136 | Browser checks that waited on React internals for the starting moment | **not carried** |  |  |
| AX-137 | Custom ESLint plugins, hand-written HTML-sink selectors and tests of the lint | **not carried** |  |  |
| AX-138 | A regex scanner of import directions | **not carried** |  |  |
| AX-139 | A copy of OpenNext's Lambda wrapper that recorded page-server requests | **not carried** |  |  |
| AX-140 | A release watcher that polled health | **not carried** |  |  |
| AX-141 | Home-made frontend checks: Firefox selection, per-file coverage, internal-manifest budget and copied design tokens | **not carried** |  |  |
| AX-142 | Hand-applied IAM: a permissions boundary, CDK execution policies and access documents | **not carried** |  |  |
| AX-143 | A maintenance mode built into releases | **not carried** |  |  |
| AX-144 | Tests of the recovery and rollback runbooks' wording | **not carried** |  |  |
| AX-145 | A home-made deployment audit and failed-release diagnosis | **not carried** |  |  |
| AX-146 | A post-release verification script with client-script and probe checks | **not carried** |  |  |
| AX-147 | A home-made template policy engine for synthesised stacks | **not carried** |  |  |
| AX-148 | Rollback by rebuilding an old release tree on today's scripts | **not carried** |  |  |
| AX-149 | A stack-settled check and a registry login shared across jobs | **not carried** |  |  |
| AX-150 | Credentialled-image and version-pin checks, with a row per pin | **not carried** |  |  |
| AX-151 | Home-made dependency major-drift, release-downgrade and runtime-family checks | **not carried** |  |  |

## History

| Compared on                                         | Example revision         | Taken                                                                                         | Set aside                                                                                                                                                                                                                                                                                                                                                         |
| :-------------------------------------------------- | :----------------------- | :-------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Earlier, single practices with Example as the model | Not recorded             | EWM-108, EWM-178                                                                              | Not recorded                                                                                                                                                                                                                                                                                                                                                      |
| 30 November 2026                                    | `742199ebfc93` (staging) | EWM-199 to EWM-213; comments on EWM-20, EWM-21, EWM-31, EWM-177, EWM-181, EWM-186 and EWM-193 | § Left out                                                                                                                                                                                                                                                                                                                                                        |
| 5 December 2026                                     | `37fd0cc069c3` (staging) | Nothing                                                                                       | All 14 cards: EXA-750, 751 and 765 (no sign-in, proxy or API), EXA-754, 755, 756, 759 and 769 (no image scanning, and none of those packages), EXA-758 and 761 (already as the cards allow), EXA-762 and 763 (the site neither makes the claim nor has the test), EXA-764 (a client site without dark mode) and EXA-766 (one browser worker, on GitHub's runners) |
| 6 December 2026                                     | `eb617199ced9` (staging) | EWM-258                                                                                       | 15 cards: EXA-804 (already required), EXA-790 (EWM-232 took half; the rest is a recorded deviation), and EXA-734, 767, 768, 771, 776, 793, 795, 798, 799, 801, 802, 803 and 806 (a static site with no backend, sign-in, production roles or dark mode)                                                                                                           |
| 7 December 2026                                     | `e420c17ec184` (staging) | Nothing                                                                                       | All 22 cards: EXA-784 and 812 (the site already has them), EXA-786 (EWM-227 brings it), EXA-778, 822, 780, 772 and 789 (they do not apply to a static export), EXA-818, 808, 819, 791, 782, 785, 817, 820, 807, 777, 787, 811 and 779 (no backend, sign-in, Lambda or emergency deployment) and EXA-781 (§ Left out, its condition not met)                       |
