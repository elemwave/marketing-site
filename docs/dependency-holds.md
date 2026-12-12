# Dependency holds

The one record of every dependency held below its newest stable release:
runtimes, images, tools, actions and packages.
Each entry gives the version held, the newest release measured, the reason,
the condition that releases it, and the date it was last checked.

The versions in use are read from the manifests, the lockfiles and the pins,
never from this file, so no entry copies one.
A dependency at its newest stable release is not a hold, even when it is pinned
to an exact version, and nor is one whose newer release is still within the
release-age wait that the board's recurring dependency card applies.
Neither is listed here.

The dependency maintenance run reads this file before raising anything.
When it lands a dependency change, it re-measures and re-dates every entry in
that change, removes an entry once its release condition is met and the update
is taken, and adds an entry for every dependency it leaves below its newest
stable release for a reason.
A run that lands nothing, or whose scope does not re-measure earlier
hold-backs, leaves this file as it is.
A decision record that holds a package back adds its entry here in the same
change (`FRAMEWORK.local.md` § "A decision record can hold a dependency at its
version").
With no hold, this file says so and keeps the date it was last checked.

Last checked for holds across both workspaces, the images, the actions and the
Node runtime on 12 Dec 2026.

## Holds

### `typescript` (`projects/marketing` and `infra`)

- **Version held** — the 6 major line, in both workspaces.
- **Newest release measured** — 7.0.2 (`npm view typescript dist-tags`, 12 Dec 2026;
  7.1 is at release candidate).
- **Reason** — packages the project uses refuse TypeScript 7, each at its
  newest release:
  `typescript-eslint`, which `eslint-config-next` brings, peers
  `typescript >=4.8.4 <6.1.0`;
  `eslint-plugin-sonarjs` depends on `typescript >=5 <6.1.0`;
  `ts-jest` peers `typescript >=4.3 <7`.
  Kept back by Jose Diaz on 1 Nov 2026 (card EWM-31).
- **Released when** — every package the project uses that states a TypeScript
  range accepts the newest TypeScript 7 release; the upgrade itself is card
  EWM-31.
- **Last checked** — 12 Dec 2026.

### `next` and `eslint-config-next` (`projects/marketing`)

- **Version held** — 16.4.6, in both packages, which move together.
- **Newest release measured** — 16.5.1 (`npm view next dist-tags`, 12 Dec 2026).
  16.5.0, published 2 Dec 2026, is the newest release that had met its
  release-age wait when this was recorded, and 16.5.1 is newer still.
- **Reason** — the CI run on `main` after 16.5.0 landed (EWM-269) failed the
  performance budget: `javascriptGzippedBytes` was 211.0 kB against the
  210.0 kB limit in
  [`projects/marketing/performance-budget.json`](../projects/marketing/performance-budget.json).
  Raising a limit is a decision, not maintenance
  ([`performance-budget.md`](./performance-budget.md)), so the update is held
  back rather than the limit moved. At 16.4.6 the same export measures
  208.8 kB locally.
- **Released when** — a Next release keeps the first-visit JavaScript within
  the recorded limit, or a person decides to raise that limit for it.
- **Last checked** — 12 Dec 2026.
