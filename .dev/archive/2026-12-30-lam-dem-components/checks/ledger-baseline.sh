#!/bin/sh
# Criterion ledger-baseline-matches-base-commit of contract lam-dem-components.
# Evidence for the tester only: npm test and the app never run or import this file.
#
# Copies the base commit into a temporary directory outside the repository, adds
# the named files from the current checkout, links node_modules and runs the
# named test files there with one Jest worker. With no argument it uses the
# Ledger baseline test and its JSON, so it passes only if the base code renders
# the recorded tree.
set -eu

BASE=84ec18320848095769bbaa0b1a50572f084725fe
R=$(git rev-parse --show-toplevel)
cd "$R"

if [ "$#" -eq 0 ]; then
  set -- src/features/ledger/LedgerScreen.baseline.test.tsx src/features/ledger/ledgerBaseline.json
fi

T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT

git archive "$BASE" | tar -x -C "$T"
tests=""
for f in "$@"; do
  mkdir -p "$T/$(dirname "$f")"
  cp "$R/$f" "$T/$f"
  case "$f" in
    *.test.ts | *.test.tsx) tests="$tests $f" ;;
  esac
done
if [ -z "$tests" ]; then
  echo "no test file named" >&2
  exit 2
fi
ln -s "$R/node_modules" "$T/node_modules"

cd "$T"
# shellcheck disable=SC2086
npx jest $tests --maxWorkers=1 --ci
