GREEN := "\033[0;32m"
NC := "\033[0;0m"

LOG := @sh -c '\
       printf ${GREEN}; \
       echo -e "\n> $$1\n"; \
       printf ${NC}' VALUE

-include .env

SHELL := bash
HOST ?= 127.0.0.1
PORT ?= 8228
DATABASE_PATH ?= data/progress.db
NVM_DIR ?= ${HOME}/.nvm
NODE := source ${NVM_DIR}/nvm.sh && nvm use --silent &&

targets ::
	@awk -F'::?[[:space:]]*' '/^[a-zA-Z0-9][^$$#\/\t=]*::?([^=]|$$)/ { \
	    gsub(/^[[:space:]]+|[[:space:]]+$$/, "", $$1); \
	    gsub(/^[[:space:]]+|[[:space:]]+$$/, "", $$2); \
	    split($$1,A,/ /); \
	    target=A[1]; \
	    deps=$$2; \
	    printf "%s", target; \
	    if (deps) printf " → %s", deps; \
	    print "" \
	}' $(MAKEFILE_LIST)

node_modules: package.json package-lock.json
	$(LOG) "Installing dependencies"
	@${NODE} npm ci
	@touch node_modules

install: node_modules

dev: node_modules
	$(LOG) "Starting the dev server on http://${HOST}:${PORT}"
	@${NODE} npx next dev -H ${HOST} -p ${PORT}

build: node_modules
	$(LOG) "Building"
	@${NODE} npx next build

start:
	$(LOG) "Serving on http://${HOST}:${PORT}"
	@${NODE} npx next start -H ${HOST} -p ${PORT}

run: build start

typecheck: node_modules
	$(LOG) "Type checking"
	@${NODE} npx tsc --noEmit

lint: node_modules
	$(LOG) "Linting"
	@${NODE} npx eslint .

check: typecheck lint build

test-unit: node_modules
	$(LOG) "Running unit tests"
	@${NODE} npx vitest run --project unit --project unit-ui

test-integration: node_modules
	$(LOG) "Running integration tests"
	@${NODE} npx vitest run --project integration

test-acceptance: build
	$(LOG) "Running acceptance tests"
	@${NODE} npx vitest run --project acceptance

test-e2e: build
	$(LOG) "Running end-to-end tests"
	@${NODE} npx vitest run --project e2e

test: test-unit test-integration test-acceptance test-e2e

examples:
	$(LOG) "Serving the example puzzles with a throwaway database on http://${HOST}:${PORT}"
	@${NODE} PUZZLES_DIR=examples DATABASE_PATH=$$(mktemp -d)/progress.db PHOTOS_DIR= npx next dev -H ${HOST} -p ${PORT}

backup:
	$(LOG) "Backing up ${DATABASE_PATH}"
	@mkdir -p data/backups
	@sqlite3 ${DATABASE_PATH} ".backup 'data/backups/progress-$$(date +%Y%m%d-%H%M%S).db'"
	@ls -1t data/backups | head -1

photo-assets:
	$(LOG) "Building photo crops and thumbnails"
	@python3 tools/build_photo_assets.py --photos photos --catalog data/catalog.json --out data

clean:
	$(LOG) "Removing build output"
	@rm -rf .next tsconfig.tsbuildinfo

clean-test:
	$(LOG) "Removing leftover test directories"
	@rm -rf $${TMPDIR:-/tmp}/puzzle-tracker-*

.PHONY: targets install dev build start run typecheck lint check test-unit test-integration test-acceptance test-e2e test examples backup photo-assets clean clean-test
