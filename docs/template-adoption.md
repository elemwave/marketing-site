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

| What                                     | Revision                                                              |
| :--------------------------------------- | :-------------------------------------------------------------------- |
| Example, last checked                    | `e420c17ec184bc7feaa8380a939a4709bf9f2969` (staging, 7 December 2026) |
| The site, as it stood at that comparison | `eeb80c4cc100` (staging; main was at `81311cbad662`)                  |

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
  Taken: EWM-199, EWM-202, EWM-204, EWM-205; waiting: EWM-212.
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

## History

| Compared on                                         | Example revision         | Taken                                                                                         | Set aside                                                                                                                                                                                                                                                                                                                                                         |
| :-------------------------------------------------- | :----------------------- | :-------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Earlier, single practices with Example as the model | Not recorded             | EWM-108, EWM-178                                                                              | Not recorded                                                                                                                                                                                                                                                                                                                                                      |
| 30 November 2026                                    | `742199ebfc93` (staging) | EWM-199 to EWM-213; comments on EWM-20, EWM-21, EWM-31, EWM-177, EWM-181, EWM-186 and EWM-193 | § Left out                                                                                                                                                                                                                                                                                                                                                        |
| 5 December 2026                                     | `37fd0cc069c3` (staging) | Nothing                                                                                       | All 14 cards: EXA-750, 751 and 765 (no sign-in, proxy or API), EXA-754, 755, 756, 759 and 769 (no image scanning, and none of those packages), EXA-758 and 761 (already as the cards allow), EXA-762 and 763 (the site neither makes the claim nor has the test), EXA-764 (a client site without dark mode) and EXA-766 (one browser worker, on GitHub's runners) |
| 6 December 2026                                     | `eb617199ced9` (staging) | EWM-258                                                                                       | 15 cards: EXA-804 (already required), EXA-790 (EWM-232 took half; the rest is a recorded deviation), and EXA-734, 767, 768, 771, 776, 793, 795, 798, 799, 801, 802, 803 and 806 (a static site with no backend, sign-in, production roles or dark mode)                                                                                                           |
| 7 December 2026                                     | `e420c17ec184` (staging) | Nothing                                                                                       | All 22 cards: EXA-784 and 812 (the site already has them), EXA-786 (EWM-227 brings it), EXA-778, 822, 780, 772 and 789 (they do not apply to a static export), EXA-818, 808, 819, 791, 782, 785, 817, 820, 807, 777, 787, 811 and 779 (no backend, sign-in, Lambda or emergency deployment) and EXA-781 (§ Left out, its condition not met)                       |
