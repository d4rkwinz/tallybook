#!/bin/sh
# Criterion components-not-connected of contract lam-dem-components.
# Evidence for this rev only, not a repository test (lead decision B stands).
# npm test and the app never run or import this file.
#
# Outside src/shared/ui, a non-test file may name src/shared/ui only to import
# the tokens module. Any other mention (a component, an index) fails.
set -u

cd "$(git rev-parse --show-toplevel)"

found=$(grep -rEn "shared/ui|/ui/" src index.ts | grep -vE "^src/shared/ui/|\.test\.tsx?:|shared/ui/tokens['\"]")
if [ -n "$found" ]; then
  echo "src/shared/ui is used outside the tokens module:"
  echo "$found"
  exit 1
fi
echo "no file outside src/shared/ui uses more than its tokens module"
