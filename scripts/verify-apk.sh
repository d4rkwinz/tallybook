#!/usr/bin/env bash
set -euo pipefail

apk="${1:-}"
if [[ -z "$apk" || ! -f "$apk" ]]; then
  echo "usage: verify-apk.sh <path to apk> (file not found: '${apk}')" >&2
  exit 2
fi

sdk_root="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [[ -z "$sdk_root" ]]; then
  echo "ANDROID_HOME or ANDROID_SDK_ROOT must point to the Android SDK" >&2
  exit 2
fi

aapt2="$sdk_root/build-tools/36.0.0/aapt2"
if [[ ! -x "$aapt2" ]]; then
  echo "aapt2 not found at $aapt2; install Android SDK build-tools 36.0.0" >&2
  exit 2
fi

expect_package="${EXPECT_PACKAGE:-com.kobiqx.tallybook}"
expect_min_sdk="${EXPECT_MIN_SDK:-24}"
expect_label="${EXPECT_LABEL:-Tallybook}"
expect_label_vi="${EXPECT_LABEL_VI:-Sổ Kỳ}"

badging="$("$aapt2" dump badging "$apk")"

found_line() {
  local prefix="$1"
  printf '%s\n' "$badging" | grep -m1 "^${prefix}" || true
}

failures=0

check_prefix() {
  local field="$1" expected_line="$2" prefix="$3"
  local line
  line="$(found_line "$prefix")"
  if [[ "$line" != "$expected_line"* ]]; then
    echo "mismatch ${field}: expected ${expected_line}, found ${line:-nothing}" >&2
    failures=$((failures + 1))
  fi
}

check_line() {
  local field="$1" expected_line="$2" prefix="$3"
  local line
  if ! printf '%s\n' "$badging" | grep -qxF -- "$expected_line"; then
    line="$(found_line "$prefix")"
    echo "mismatch ${field}: expected ${expected_line}, found ${line:-nothing}" >&2
    failures=$((failures + 1))
  fi
}

check_prefix package "package: name='${expect_package}' " "package: "
check_line minSdkVersion "minSdkVersion:'${expect_min_sdk}'" "minSdkVersion:"
check_line application-label "application-label:'${expect_label}'" "application-label:"
check_line application-label-vi "application-label-vi:'${expect_label_vi}'" "application-label-vi:"

if [[ "$failures" -gt 0 ]]; then
  exit 1
fi

echo "verified ${expect_package}"
