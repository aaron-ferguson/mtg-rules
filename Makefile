# Common tasks. Generated folders are rebuilt from sources/ + curated/; never hand-edit them.
PY ?= python3

.PHONY: all build merge validate test mcp check cases

all: merge build validate test cases

build:            ## regenerate rule files + index/ from sources/*.pdf and curated/*.json
	$(PY) scripts/build.py

merge:            ## fold curated/parts/*.json (agent enrichment) into curated/*.json
	$(PY) scripts/merge_curated.py

validate:         ## fidelity vs. independent PDF extraction, links, ids, sizes, curated ids, enrichment drift
	$(PY) scripts/validate.py

mcp:
	cd mcp && npm ci && npm run build

test: mcp         ## MCP unit tests + judge-scenario search regression
	cd mcp && npm test

cases:            ## source policy + outdated-ruling checks on validation/cases.jsonl; writes validation/REVIEW.md
	$(PY) scripts/check_cases.py

check: build      ## fail if committed generated output differs from a fresh build
	git diff --exit-code -- comprehensive-rules tournament-rules infraction-procedure-guide judging-regular-rel index \
	  || (echo "Generated files are out of date or were hand-edited. Run 'make build' and commit." && exit 1)
