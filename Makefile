s = app

# The gate's stages read the whole tree. `make ci`, `make cheap-tier` and
# `make ci-stage` run each stage in a make of their own (MAKELEVEL above 0),
# which a FILES or PATHS given to the outer make reaches, from its command line
# or its environment, and would narrow a stage that still reports "passed". So
# a make another make started empties every variable that narrows a stage; a
# make started by hand keeps them. CHECK_FILES is what the two static checks
# read, so an outer make's own CHECK_FILES is emptied too. A stage that takes a
# new narrowing variable adds it here.
ifneq ($(MAKELEVEL),0)
override FILES :=
override PATHS :=
override CHECK_FILES :=
endif

# Containers that mount the working tree run as the invoking user, so the gate
# leaves no root-owned files behind. A caller that already exports these
# (a rootless Docker host mapping 0:0 to the shared workspace owner) is
# respected instead of being overridden. Under `sudo`, `id` answers root's, so
# the user and group `sudo` names as its invoker come first, each on its own.
export HOST_UID ?= $(or $(SUDO_UID),$(shell id -u))
export HOST_GID ?= $(or $(SUDO_GID),$(shell id -g))

# The host port nginx publishes. Choose another when port 80 is already taken,
# for example by a second checkout's stack: `make up APP_HTTP_PORT=8081`.
export APP_HTTP_PORT ?= 80

# Pinned to the major version CI runs, so a local failure belongs to the change
# rather than to the image. Official images come from the approved registry;
# Playwright publishes no official image, so its own is pinned to the
# @playwright/test version instead.
NODE_IMAGE = public.ecr.aws/docker/library/node:26-alpine
PLAYWRIGHT_IMAGE = mcr.microsoft.com/playwright:v1.65.2-noble
# The security analyser's own image: the approved registry does not publish
# Semgrep, so its own image is pinned to an exact version, as Playwright's is.
SEMGREP_IMAGE = semgrep/semgrep:1.188.0
repo-run = docker run --rm -u $(HOST_UID):$(HOST_GID) -e HOME=/tmp \
	-v "$(CURDIR):/repo" -w /repo $(NODE_IMAGE) sh -lc

# How many workers `make e2e` gives the browser suite. Only hosted CI names
# another count; the gate at a desk or on an Overboards worker keeps one.
E2E_WORKERS ?= 1

# The shared package cache root an Overboards worker names
# (OVERBOARDS_PACKAGE_CACHE_DIR), where npm keeps the installs' downloads, in
# the project's own directory, so a warm master carries them to the next run.
# Decided once per make command, here, by scripts/package-cache-dir.sh, so an
# installing command says once that a root cannot be used. A root that cannot
# be used is emptied for the commands a recipe starts, so a gate's stages do
# not say it again. The root is taken as typed and reaches the script through
# the environment. With no root named, nothing here runs and every install
# keeps its throwaway cache.
ifneq ($(value OVERBOARDS_PACKAGE_CACHE_DIR),)
override OVERBOARDS_PACKAGE_CACHE_DIR := $(value OVERBOARDS_PACKAGE_CACHE_DIR)
export OVERBOARDS_PACKAGE_CACHE_DIR
PACKAGE_CACHE_NPM_DIR := $(shell sh scripts/package-cache-dir.sh)
ifeq ($(PACKAGE_CACHE_NPM_DIR),)
override OVERBOARDS_PACKAGE_CACHE_DIR :=
endif
else
PACKAGE_CACHE_NPM_DIR :=
endif
export PACKAGE_CACHE_NPM_DIR
# The `run` options of a container that installs: the decided directory as
# npm's cache, read from the environment rather than pasted into shell text.
npm-cache-run = $(if $(PACKAGE_CACHE_NPM_DIR),-v "$$PACKAGE_CACHE_NPM_DIR:/package-cache" -e npm_config_cache=/package-cache)

.PHONY: help
help: ## Display this help message
	@sh scripts/make-help.sh $(MAKEFILE_LIST)

# --- Verification ---

.PHONY: ci
ci: ## Run every CI check: prepare, then the cheap tier in parallel, then verify (no way to leave a tier out)
	@sh scripts/run-ci-gate.sh

.PHONY: cheap-tier
cheap-tier: ## Run the prepare tier, then the cheap tier in parallel, alone: no test suite, export or browser; never a verdict
	@sh scripts/run-cheap-tier.sh

.PHONY: ci-stages
ci-stages: ## List the gate's stages by the names make ci prints
	@sh scripts/run-ci-stage.sh --list

.PHONY: ci-stage
ci-stage: ## Re-run one gate stage as a diagnostic, never a verdict: make ci-stage STAGE="Lint"
	@sh scripts/run-ci-stage.sh "$(STAGE)"

.PHONY: ci-images
# The Playwright image is left to `make e2e`, whose `docker run` pulls it on
# first use: pulling it here would cost every job that never runs a browser.
ci-images: ## Make the Node image and the app image available (idempotent)
	@./scripts/ensure-ci-images.sh $(NODE_IMAGE)
	docker compose build ${s}

.PHONY: node-modules-ownership
node-modules-ownership: ## Give the node_modules volume back to the invoking user (idempotent)
	@docker compose run --rm --no-deps --user 0:0 ${s} sh -lc \
		'[ -z "$$(find /app/node_modules ! -user $(HOST_UID) | head -n 1)" ] || chown -R $(HOST_UID):$(HOST_GID) /app/node_modules'

.PHONY: deps
deps: node-modules-ownership ## Install the app's dependencies in the container unless they already match package-lock.json (idempotent)
	@docker compose run --rm -T $(npm-cache-run) ${s} sh -s < scripts/ensure-app-dependencies.sh

.PHONY: deps-workspace
# Compose mounts the app's node_modules volume inside the bind-mounted app
# directory, so on a fresh checkout Docker can create dependency directories
# on the host as root, and an install into them as the invoking user fails.
# Only a workspace whose installation no longer matches its declared
# dependencies is recreated and reinstalled; a current one is left alone.
deps-workspace: ## Install the app and infrastructure dependencies the repository-level checks read, unless they already match their lock files (idempotent)
	@docker run --rm --user 0:0 -v "$(CURDIR):/repo" $(NODE_IMAGE) sh -c \
		'set -eu; \
		for workspace in /repo/projects/marketing /repo/infra; do \
			if (cd "$$workspace" && sh /repo/scripts/ensure-app-dependencies.sh --check) 2>/dev/null; then continue; fi; \
			chown $(HOST_UID):$(HOST_GID) "$$workspace"; \
			rm -rf "$$workspace/node_modules"; \
			mkdir -p "$$workspace/node_modules"; \
			chown -R $(HOST_UID):$(HOST_GID) "$$workspace/node_modules"; \
		done'
	@docker run --rm -u $(HOST_UID):$(HOST_GID) -e HOME=/tmp $(npm-cache-run) \
		-v "$(CURDIR):/repo" -w /repo $(NODE_IMAGE) sh -lc \
		'for workspace in projects/marketing infra; do (cd $$workspace && sh /repo/scripts/ensure-app-dependencies.sh) || exit 1; done'

.PHONY: format
format: ## Lay out the tree with the pinned Prettier, in place, naming each file it changed (whole tree; .prettierignore says what it leaves alone)
	@$(repo-run) 'sh scripts/require-workspace-dependencies.sh projects/marketing'
	@$(repo-run) 'sh scripts/format-tree.sh --write'

.PHONY: format-check
format-check: ## Check the tree's layout with the pinned Prettier, changing nothing and naming each unformatted file (what CI runs)
	@$(repo-run) 'sh scripts/require-workspace-dependencies.sh projects/marketing'
	@$(repo-run) 'sh scripts/format-tree.sh --check'

.PHONY: lint
lint: ## Lint the app, tools/, infra/ and the root scripts/ (FILES="a.tsx b.tsx" narrows the app only), reading every area before it fails, then check both manifests' packages
	$(repo-run) 'sh scripts/require-workspace-dependencies.sh projects/marketing infra'
	@status=0; unused=0; \
	docker compose run --rm ${s} npm run lint -- $(filter-out ../% infra/%,$(FILES)) || { code=$$?; status=1; [ "$$code" != 2 ] || unused=1; }; \
	docker compose run --rm -v app_node_modules:/node_modules:ro ${s} npm run lint:tools || { code=$$?; status=1; [ "$$code" != 2 ] || unused=1; }; \
	docker compose run --rm -v app_node_modules:/node_modules:ro -v "$(CURDIR)/infra:/infra:ro" ${s} npm run lint:infra || { code=$$?; status=1; [ "$$code" != 2 ] || unused=1; }; \
	docker compose run --rm -v app_node_modules:/node_modules:ro -v "$(CURDIR)/scripts:/scripts:ro" ${s} npm run lint:scripts || { code=$$?; status=1; [ "$$code" != 2 ] || unused=1; }; \
	[ "$$unused" = 0 ] || echo 'An area exited 2. If the output above names suppressions that do not occur anymore, make lint-suppressions removes them; it also records every current finding of the held rules, so review its diff.'; \
	exit $$status
	$(repo-run) 'cd projects/marketing && node_modules/.bin/knip --dependencies --treat-config-hints-as-errors'
	$(repo-run) 'cd infra && ../projects/marketing/node_modules/.bin/knip --dependencies --treat-config-hints-as-errors'

# Each area's list of accepted findings (eslint-suppressions.json) holds the findings of the
# length and complexity rules, and in the app of the whole complexity rule set, already in the
# code. ESLint writes the lists itself: `--suppress-rule` records each held rule's present count
# (creating a missing list), then `--prune-suppressions` drops the rules and files whose findings
# have gone; the two cannot be combined, and in the other order a missing list is refused. The
# app's held rules are read from its configuration's `shapeRules` export. Every area is recorded
# whole, from the directory its lint runs in, so each entry's path is the one the lint reads; the
# repository is mounted read-write for the three areas `make lint` mounts read-only. The gate and
# CI never run this.
.PHONY: lint-suppressions
lint-suppressions: ## Re-record every area's list of accepted findings (eslint-suppressions.json) over the whole tree; review the diff before committing it
	@status=0; \
	rules=$$(docker compose run --rm -T ${s} node --input-type=module -e 'const { shapeRules } = await import("./eslint.config.mjs"); console.log(["max-lines", ...Object.keys(shapeRules)].join(","));') || status=1; \
	echo 'lint-suppressions: app, recording'; \
	docker compose run --rm ${s} npx eslint --suppressions-location eslint-suppressions.json --suppress-rule "$$rules" || status=1; \
	echo 'lint-suppressions: app, pruning'; \
	docker compose run --rm ${s} npx eslint --suppressions-location eslint-suppressions.json --prune-suppressions || status=1; \
	echo 'lint-suppressions: tools/, recording'; \
	docker compose run --rm -v app_node_modules:/node_modules:ro -v "$(CURDIR):/repo" -w /repo ${s} /node_modules/.bin/eslint --config tools/eslint.config.mjs --suppressions-location tools/eslint-suppressions.json --suppress-rule max-lines,sonarjs/cognitive-complexity tools || status=1; \
	echo 'lint-suppressions: tools/, pruning'; \
	docker compose run --rm -v app_node_modules:/node_modules:ro -v "$(CURDIR):/repo" -w /repo ${s} /node_modules/.bin/eslint --config tools/eslint.config.mjs --suppressions-location tools/eslint-suppressions.json --prune-suppressions tools || status=1; \
	echo 'lint-suppressions: infra/, recording'; \
	docker compose run --rm -v app_node_modules:/node_modules:ro -v "$(CURDIR):/repo" -w /repo/infra ${s} /node_modules/.bin/eslint --suppressions-location eslint-suppressions.json --suppress-rule max-lines,sonarjs/cognitive-complexity . || status=1; \
	echo 'lint-suppressions: infra/, pruning'; \
	docker compose run --rm -v app_node_modules:/node_modules:ro -v "$(CURDIR):/repo" -w /repo/infra ${s} /node_modules/.bin/eslint --suppressions-location eslint-suppressions.json --prune-suppressions . || status=1; \
	echo 'lint-suppressions: scripts/, recording'; \
	docker compose run --rm -v app_node_modules:/node_modules:ro -v "$(CURDIR):/repo" -w /repo/scripts ${s} /node_modules/.bin/eslint --suppressions-location eslint-suppressions.json --suppress-rule max-lines,sonarjs/cognitive-complexity . || status=1; \
	echo 'lint-suppressions: scripts/, pruning'; \
	docker compose run --rm -v app_node_modules:/node_modules:ro -v "$(CURDIR):/repo" -w /repo/scripts ${s} /node_modules/.bin/eslint --suppressions-location eslint-suppressions.json --prune-suppressions . || status=1; \
	exit $$status

# Both checks run in the tools image (the Compose `tools` service), which they
# build on first use. A FILES given on make's own command line reaches them as
# CHECK_FILES, taken as typed and split by xargs, so a name holding a space is
# written in quotes, a `$` needs no escaping, and nothing in the list is expanded
# or run; a FILES or CHECK_FILES left in the environment narrows nothing. In a
# make the gate started, the guard at the top has emptied FILES already.
lint-shell lint-workflows: export CHECK_FILES := $(if $(filter command line,$(origin FILES)),$(value FILES))

.PHONY: lint-shell
lint-shell: ## Analyse every tracked shell script with ShellCheck (add FILES="a.sh b.sh" to narrow)
	@sh scripts/check-shell-scripts.sh

.PHONY: lint-workflows
lint-workflows: ## Lint the GitHub workflows and their inline scripts with actionlint (add FILES=".github/workflows/ci.yml" to narrow)
	@sh scripts/check-workflows.sh

.PHONY: typecheck
typecheck: ## Type-check the app and the infrastructure (whole-project; tsc takes no file argument)
	docker compose run --rm ${s} npm run typecheck
	$(repo-run) 'sh scripts/require-workspace-dependencies.sh infra'
	$(repo-run) 'cd infra && npx tsc --noEmit'

.PHONY: test
test: test-app test-infrastructure ## App and infrastructure tests with the coverage gates

.PHONY: test-app
test-app: ## App and tooling tests with the coverage gates (whole suite; coverage needs every file)
	$(repo-run) 'sh scripts/require-workspace-dependencies.sh projects/marketing'
	$(repo-run) 'cd projects/marketing && npm run test:coverage'

.PHONY: test-infrastructure
test-infrastructure: ## Infrastructure tests; the whole run applies the per-file coverage rule (add PATHS=... to narrow, without coverage)
	$(repo-run) 'sh scripts/require-workspace-dependencies.sh infra'
	$(repo-run) 'cd infra && npx jest $(if $(PATHS),$(PATHS),--coverage)'

# --- Docker ---

.PHONY: e2e
e2e: ## Browser tests across the supported browsers (build first)
	docker run --rm -u $(HOST_UID):$(HOST_GID) -e HOME=/tmp -e CI=1 -e E2E_WORKERS=$(E2E_WORKERS) \
		-v "$(CURDIR):/repo" -w /repo/projects/marketing \
		$(PLAYWRIGHT_IMAGE) npx playwright test

.PHONY: e2e-update-visuals
e2e-update-visuals: ## Approve an intended visual change: rewrite the visual baselines in the pinned image (build first)
	docker run --rm -u $(HOST_UID):$(HOST_GID) -e HOME=/tmp -e CI=1 \
		-v "$(CURDIR):/repo" -w /repo/projects/marketing \
		$(PLAYWRIGHT_IMAGE) npx playwright test e2e/visual-regression.spec.ts --project=chromium --update-snapshots

.PHONY: audit
audit: ## Fail on high or critical dependency advisories in every ecosystem
	$(repo-run) 'sh scripts/require-workspace-dependencies.sh projects/marketing infra'
	$(repo-run) 'cd projects/marketing && node /repo/tools/audit-gate/run.js --scope marketing'
	$(repo-run) 'cd infra && node /repo/tools/audit-gate/run.js --scope infrastructure'

.PHONY: security-analysis
# The analyser's own status and output are the stage's verdict: no script sits
# between this target and it. The tree is mounted read-only, so a run leaves
# nothing behind, and the registry's rule sets are fetched on every run.
# Under --strict a rule that times out fails the run, and the default 5 s per
# rule and file was reached by the largest test files on 6 Dec 2026 (5.00 s
# measured), so the bound is raised to 30 s to keep the verdict independent of
# the machine's load.
security-analysis: ## Fail on a known insecure pattern in the site's TypeScript and JavaScript (whole tree; no narrowed form)
	@./scripts/ensure-ci-images.sh $(SEMGREP_IMAGE)
	@docker run --rm -u $(HOST_UID):$(HOST_GID) -e HOME=/tmp \
		-v "$(CURDIR):/src:ro" -w /src $(SEMGREP_IMAGE) \
		semgrep scan --config p/typescript --config p/javascript \
		--error --strict --verbose --timeout 30 --metrics=off --disable-version-check \
		projects/marketing infra tools scripts

.PHONY: shape
shape: shape-size shape-duplication shape-complexity ## Run every code-shape gate (whole tree; no narrowed form)

.PHONY: shape-size shape-size-report shape-size-update
shape-size: ## File size against the 800-line ceiling
	./scripts/check-file-size-budgets.sh
shape-size-report: ## File sizes, safe on a failing tree
	./scripts/check-file-size-budgets.sh --report
shape-size-update: ## Re-record the file size baseline
	./scripts/check-file-size-budgets.sh --update

.PHONY: shape-duplication shape-duplication-report shape-duplication-update
shape-duplication: ## Duplication against the per-area budgets
	./scripts/check-duplication-budgets.sh
shape-duplication-report: ## Duplication, safe on a failing tree
	./scripts/check-duplication-budgets.sh --report
shape-duplication-update: ## Re-record the duplication budgets
	./scripts/check-duplication-budgets.sh --update

.PHONY: shape-complexity shape-complexity-report shape-complexity-update
shape-complexity: ## Complexity against the recorded counts
	docker compose run --rm ${s} npm run shape
shape-complexity-report: ## Complexity, safe on a failing tree
	docker compose run --rm ${s} npm run shape:report
shape-complexity-update: ## Re-record the complexity baseline
	docker compose run --rm ${s} npm run shape:update

.PHONY: shape-apply-drift
shape-apply-drift: ## Apply the mechanical baseline drift (local only; never run in CI)
	./scripts/check-file-size-budgets.sh --apply-drift
	docker compose run --rm ${s} npm run shape:apply-drift

.PHONY: init
init: rm build install deps-workspace up ## Build image, install dependencies and start the app

.PHONY: build
build: ## Build containers
	docker compose build

.PHONY: up
up: ## Start containers (detached)
	docker compose up -d
	@$(MAKE) --no-print-directory urls

.PHONY: urls
urls: ## Reprint the addresses the running stack publishes
	@sh scripts/print-urls.sh "$(APP_HTTP_PORT)"

.PHONY: logs
logs: ## Show docker containers logs (Add "c=..." to see a specific container)
	docker compose logs -f ${c}

.PHONY: stop
stop: ## Stop containers
	docker compose stop

.PHONY: rm
rm: ## Stop and delete containers / clean volumes
	docker compose stop
	docker compose rm -v -f

.PHONY: bash
bash: ## Connect to the app container
	docker compose exec ${s} sh

# --- npm (runs inside the app container) ---

.PHONY: install
install: node-modules-ownership ## Install project dependencies
	docker compose run --rm $(npm-cache-run) ${s} npm ci --prefer-offline

.PHONY: performance-budget
performance-budget: ## Check the static export against the performance budget (build first)
	docker compose run --rm ${s} npm run perf:budget

.PHONY: up-prod
up-prod: ## Build the static export and serve it on the same port as make up
	$(MAKE) --no-print-directory app-build
	docker compose run --rm --service-ports ${s} npm run start:export

.PHONY: app-build
app-build: ## Build the static export of the app (projects/marketing/out)
	docker compose run --rm ${s} npm run build
