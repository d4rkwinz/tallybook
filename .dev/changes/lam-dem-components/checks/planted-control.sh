#!/bin/sh
# Criterion no-control-tests-catch-a-planted-control of contract lam-dem-components.
# Evidence for the tester only: npm test and the app never run or import this file.
#
# Copies the committed HEAD into a temporary directory outside the repository,
# links node_modules, plants a Pressable without a role at the top of the Ledger
# screen there, checks that the file changed, and runs the two no-control tests.
# It exits 0 only if both tests fail.
set -eu

R=$(git rev-parse --show-toplevel)
cd "$R"

T=$(mktemp -d)
J=$(mktemp)
B=$(mktemp)
trap 'rm -rf "$T" "$J" "$B"' EXIT

git archive HEAD | tar -x -C "$T"
ln -s "$R/node_modules" "$T/node_modules"

F="$T/src/features/ledger/LedgerScreen.tsx"
cp "$F" "$B"
node -e '
const fs = require("fs");
const file = process.argv[1];
const anchor = "<View style={styles.screen}>";
let text = fs.readFileSync(file, "utf8");
if (!text.includes(anchor)) {
  console.error("anchor not found: " + anchor);
  process.exit(2);
}
text = "import { Pressable as PlantedPressable } from \"react-native\";\n" +
  text.replace(anchor, anchor + "<PlantedPressable testID=\"planted-control\" onPress={() => undefined} />");
fs.writeFileSync(file, text);
' "$F"
if cmp -s "$B" "$F"; then
  echo "LedgerScreen.tsx did not change" >&2
  exit 2
fi
grep -q 'testID="planted-control"' "$F"

cd "$T"
npx jest src/features/ledger/LedgerScreen.test.tsx src/app/App.test.tsx --maxWorkers=1 --json --outputFile="$J" >/dev/null 2>&1 || true
node -e '
const r = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const want = ["LedgerScreen renders no control", "App opens no database and renders no control"];
const all = r.testResults.flatMap((s) => s.assertionResults);
const status = want.map((n) => [n, (all.find((a) => a.fullName === n) || {}).status || "missing"]);
const ok = status.every(([, s]) => s === "failed");
console.log(ok ? "both no-control tests fail on the planted control" : "not caught: " + JSON.stringify(status));
process.exit(ok ? 0 : 1);
' "$J"
