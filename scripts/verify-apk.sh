#!/usr/bin/env bash
# Checks the debug APK and the release-variant APK of Tallybook.
#
# Per APK: package, minimum SDK, both launcher labels, allowBackup false, and the
# backup rule files that android:dataExtractionRules and android:fullBackupContent
# point to. The rule files are found by resource name, because the release build
# shortens resource paths (res/xml/... becomes res/4j.xml).
# Release only: the embedded JavaScript bundle and no application-debuggable, and
# a bundle that can be read, is not empty and does not contain the storage suite
# marker (the suite is dev-only; see docs/setup.md).
#
# Every search reads captured output through a here-string. A pipe into grep -q
# can fail under pipefail: grep exits at the first match and the writer gets
# SIGPIPE on long output. Written for bash 3.2 (macOS) and later.
set -euo pipefail

if [[ $# -ne 2 || ! -f "${1:-}" || ! -f "${2:-}" ]]; then
  echo "usage: verify-apk.sh <debug apk> <release apk> (both files must exist)" >&2
  exit 2
fi
debug_apk="$1"
release_apk="$2"

if [[ -n "${AAPT2:-}" ]]; then
  aapt2="$AAPT2"
else
  sdk_root="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
  if [[ -z "$sdk_root" ]]; then
    echo "ANDROID_HOME or ANDROID_SDK_ROOT must point to the Android SDK" >&2
    exit 2
  fi
  aapt2="$sdk_root/build-tools/36.0.0/aapt2"
fi
if [[ ! -x "$aapt2" ]]; then
  echo "aapt2 not found at $aapt2; install Android SDK build-tools 36.0.0" >&2
  exit 2
fi
if ! command -v unzip >/dev/null 2>&1; then
  echo "unzip is required" >&2
  exit 2
fi

expect_package="${EXPECT_PACKAGE:-com.kobiqx.tallybook}"
expect_min_sdk="${EXPECT_MIN_SDK:-24}"
expect_label="${EXPECT_LABEL:-Tallybook}"
expect_label_vi="${EXPECT_LABEL_VI:-Sổ Kỳ}"
suite_marker="tallybook-storage-suite"
domains="root file database sharedpref external device_root device_file device_database device_sharedpref"

apk_failures=0
total_failures=0
bundle_file=""

remove_bundle_file() {
  if [[ -n "$bundle_file" ]]; then
    rm -f "$bundle_file"
    bundle_file=""
  fi
}
trap remove_bundle_file EXIT

mismatch() {
  echo "mismatch $1: $2" >&2
  apk_failures=$((apk_failures + 1))
}

# has_line <text> <exact line>
has_line() {
  grep -qxF -- "$2" <<<"$1"
}

# has_fact <facts> <exact line>: the same as has_line, without a process, for the
# short output of rule_facts.
has_fact() {
  [[ $'\n'"$1"$'\n' == *$'\n'"$2"$'\n'* ]]
}

# first_line <text> <prefix>: prints the first line that starts with the prefix.
# The prefixes are fixed field names of this script, with no regex characters.
first_line() {
  if ! grep -m1 -e "^$2" <<<"$1"; then
    return 0
  fi
}

check_badging() {
  local variant="$1" badging="$2" line
  line="$(first_line "$badging" "package: ")"
  if [[ "$line" != "package: name='${expect_package}' "* ]]; then
    mismatch "${variant}:package" "expected package: name='${expect_package}', found ${line:-nothing}"
  fi
  local field expected
  for field in minSdkVersion application-label application-label-vi; do
    case "$field" in
      minSdkVersion) expected="minSdkVersion:'${expect_min_sdk}'" ;;
      application-label) expected="application-label:'${expect_label}'" ;;
      application-label-vi) expected="application-label-vi:'${expect_label_vi}'" ;;
    esac
    if ! has_line "$badging" "$expected"; then
      line="$(first_line "$badging" "${field}:")"
      mismatch "${variant}:${field}" "expected ${expected}, found ${line:-nothing}"
    fi
  done
  if [[ "$variant" == release ]] && has_line "$badging" "application-debuggable"; then
    mismatch "${variant}:debuggable" "the release APK is debuggable"
  fi
  if [[ "$variant" == debug ]] && ! has_line "$badging" "application-debuggable"; then
    mismatch "${variant}:debuggable" "the debug APK is not debuggable"
  fi
}

# attribute_reference <manifest tree> <attribute>: prints the @0x... reference, if any.
attribute_reference() {
  local line
  while IFS= read -r line; do
    if [[ "$line" =~ android:$2\(0x[0-9a-f]+\)=@(0x[0-9a-f]+)$ ]]; then
      printf '%s\n' "${BASH_REMATCH[1]}"
      return 0
    fi
  done <<<"$1"
  return 0
}

application_attributes() {
  local line trimmed in_application=0
  while IFS= read -r line; do
    trimmed="${line#"${line%%[! ]*}"}"
    case "$trimmed" in
      "E: application" | "E: application "*) in_application=1 ;;
      "E: "*) in_application=0 ;;
      "A: "*)
        if [[ "$in_application" -eq 1 ]]; then
          printf '%s\n' "$trimmed"
        fi
        ;;
    esac
  done <<<"$1"
  return 0
}

resource_values() {
  local found=0 line trimmed
  while IFS= read -r line; do
    trimmed="${line#"${line%%[! ]*}"}"
    if [[ "$found" -eq 1 ]]; then
      case "$trimmed" in
        "resource 0x"* | "type "*) return 0 ;;
        "") ;;
        *) printf '%s\n' "$trimmed" ;;
      esac
    elif [[ "$trimmed" == "resource $2 $3" || "$trimmed" == "resource $2 $3 "* ]]; then
      found=1
    fi
  done <<<"$1"
  return 0
}

rule_layout() {
  local line trimmed indent tag root_indent="" pending="" domain="-" path="-"
  while IFS= read -r line; do
    trimmed="${line#"${line%%[! ]*}"}"
    indent=$((${#line} - ${#trimmed}))
    case "$trimmed" in
      "E: "*)
        if [[ -n "$pending" ]]; then
          printf '%s %s %s\n' "$pending" "$domain" "$path"
        fi
        tag="${trimmed#E: }"
        tag="${tag%% *}"
        if [[ -z "$root_indent" ]]; then
          root_indent="$indent"
        fi
        pending="$((indent - root_indent)) ${tag}"
        domain="-"
        path="-"
        ;;
      'A: domain="'*)
        domain="${trimmed#A: domain=\"}"
        domain="${domain%\" (Raw: *}"
        ;;
      'A: path="'*)
        path="${trimmed#A: path=\"}"
        path="${path%\" (Raw: *}"
        ;;
      "A: "*) pending="${pending} ${trimmed}" ;;
    esac
  done <<<"$1"
  if [[ -n "$pending" ]]; then
    printf '%s %s %s\n' "$pending" "$domain" "$path"
  fi
}

expected_layout() {
  local section domain
  printf '0 %s - -\n' "$1"
  if [[ -z "$2" ]]; then
    for domain in $domains; do
      printf '4 exclude %s .\n' "$domain"
    done
    return 0
  fi
  for section in $2; do
    printf '4 %s - -\n' "$section"
    for domain in $domains; do
      printf '8 exclude %s .\n' "$domain"
    done
  done
}

# rule_facts <xmltree of a rule file>: prints "root <tag>", "section <tag>",
# "include <container>" and "exclude <container> <domain> <path>" lines.
rule_facts() {
  local line trimmed tag root="" container="" pending=0 domain="" path=""
  while IFS= read -r line; do
    trimmed="${line#"${line%%[! ]*}"}"
    case "$trimmed" in
      "E: "*)
        if [[ "$pending" -eq 1 ]]; then
          printf 'exclude %s %s %s\n' "$container" "$domain" "$path"
          pending=0
        fi
        tag="${trimmed#E: }"
        tag="${tag%% *}"
        if [[ -z "$root" ]]; then
          root="$tag"
          container="$tag"
          printf 'root %s\n' "$tag"
        elif [[ "$tag" == exclude ]]; then
          pending=1
          domain=""
          path=""
        elif [[ "$tag" == include ]]; then
          printf 'include %s\n' "$container"
        else
          container="$tag"
          printf 'section %s\n' "$tag"
        fi
        ;;
      'A: domain="'*)
        domain="${trimmed#A: domain=\"}"
        domain="${domain%%\"*}"
        ;;
      'A: path="'*)
        path="${trimmed#A: path=\"}"
        path="${path%%\"*}"
        ;;
    esac
  done <<<"$1"
  if [[ "$pending" -eq 1 ]]; then
    printf 'exclude %s %s %s\n' "$container" "$domain" "$path"
  fi
}

# check_rules <variant> <label> <facts> <root tag> <sections, space separated, or "">
check_rules() {
  local variant="$1" label="$2" facts="$3" root="$4" sections="$5"
  local where="${variant}:${label}" containers section domain line
  if ! has_fact "$facts" "root ${root}"; then
    mismatch "${where}:root" "expected the root element <${root}>"
    return 0
  fi
  if [[ $'\n'"$facts" == *$'\ninclude '* ]]; then
    mismatch "${where}:include" "the rules include data; they must only exclude"
  fi
  while IFS= read -r line; do
    section="${line#section }"
    if [[ "$line" == "section "* && " ${sections} " != *" ${section} "* ]]; then
      mismatch "${where}:unexpected-${section}" "unexpected element <${section}>"
    fi
  done <<<"$facts"
  containers="${sections:-$root}"
  for section in $containers; do
    if [[ -n "$sections" ]] && ! has_fact "$facts" "section ${section}"; then
      mismatch "${where}:${section}" "missing <${section}>"
      continue
    fi
    for domain in $domains; do
      if ! has_fact "$facts" "exclude ${section} ${domain} ."; then
        mismatch "${where}:${section}:${domain}" "no <exclude domain=\"${domain}\" path=\".\"/> in <${section}>"
      fi
    done
  done
}

check_rule_file() {
  local variant="$1" apk="$2" manifest="$3" resources="$4" attribute="$5" resource="$6" root="$7" sections="$8"
  local reference values path tree
  reference="$(attribute_reference "$manifest" "$attribute")"
  if [[ -z "$reference" ]]; then
    mismatch "${variant}:${attribute}" "no android:${attribute} reference on <application>"
    return 0
  fi
  values="$(resource_values "$resources" "$reference" "xml/${resource}")"
  if [[ -z "$values" ]]; then
    mismatch "${variant}:${attribute}-resource" "android:${attribute} does not point to the resource xml/${resource}"
    return 0
  fi
  if [[ "$values" == *$'\n'* || "$values" != "() (file) "*" type=XML" ]]; then
    mismatch "${variant}:${resource}-variants" "expected one file in the default configuration, found: ${values//$'\n'/; }"
    return 0
  fi
  path="${values#"() (file) "}"
  path="${path% type=XML}"
  if ! tree="$("$aapt2" dump xmltree --file "$path" "$apk")"; then
    mismatch "${variant}:${resource}" "cannot read ${path}"
    return 0
  fi
  if [[ "$(rule_layout "$tree")" != "$(expected_layout "$root" "$sections")" ]]; then
    mismatch "${variant}:${resource}:layout" "the rules differ from the expected list in order or nesting"
  fi
  check_rules "$variant" "$resource" "$(rule_facts "$tree")" "$root" "$sections"
}

# check_bundle_marker <variant> <apk>: reads the embedded bundle into a temporary
# file and searches that file, so no search reads from a pipe. A bundle that
# cannot be read or is empty fails too, so the check cannot pass by reading nothing.
check_bundle_marker() {
  local variant="$1" apk="$2" status=0
  bundle_file="$(mktemp "${TMPDIR:-/tmp}/verify-apk-bundle.XXXXXX")"
  if ! unzip -p "$apk" assets/index.android.bundle >"$bundle_file" 2>/dev/null || [[ ! -s "$bundle_file" ]]; then
    mismatch "${variant}:storage-suite" "cannot read a non-empty assets/index.android.bundle to look for ${suite_marker}"
  else
    LC_ALL=C grep -a -q -F -- "$suite_marker" "$bundle_file" || status=$?
    if [[ "$status" -eq 0 ]]; then
      mismatch "${variant}:storage-suite" "the bundle contains ${suite_marker}; the storage suite must stay out of release builds"
    elif [[ "$status" -ne 1 ]]; then
      mismatch "${variant}:storage-suite" "cannot search the bundle for ${suite_marker}"
    fi
  fi
  remove_bundle_file
}

check_apk() {
  local variant="$1" apk="$2" badging manifest application resources entries
  apk_failures=0

  if ! badging="$("$aapt2" dump badging "$apk")"; then
    mismatch "${variant}:badging" "aapt2 dump badging failed"
  else
    check_badging "$variant" "$badging"
  fi

  if ! manifest="$("$aapt2" dump xmltree --file AndroidManifest.xml "$apk")"; then
    mismatch "${variant}:manifest" "aapt2 dump xmltree of AndroidManifest.xml failed"
  elif ! resources="$("$aapt2" dump resources "$apk")"; then
    mismatch "${variant}:resources" "aapt2 dump resources failed"
  else
    if [[ "$(grep -cE '^ *E: application( |$)' <<<"$manifest")" != 1 ]]; then
      mismatch "${variant}:application" "expected exactly one <application> element"
    fi
    application="$(application_attributes "$manifest")"
    if ! grep -qE 'android:allowBackup\(0x01010280\)=false$' <<<"$application"; then
      mismatch "${variant}:allowBackup" "expected android:allowBackup(0x01010280)=false on <application>"
    fi
    if [[ "$manifest" == *"android:backupAgent("* ]]; then
      mismatch "${variant}:backupAgent" "the manifest declares android:backupAgent"
    fi
    check_rule_file "$variant" "$apk" "$application" "$resources" \
      dataExtractionRules data_extraction_rules data-extraction-rules "cloud-backup device-transfer"
    check_rule_file "$variant" "$apk" "$application" "$resources" \
      fullBackupContent full_backup_content full-backup-content ""
  fi

  if [[ "$variant" == release ]]; then
    if ! entries="$(unzip -Z1 "$apk")"; then
      mismatch "${variant}:bundle" "cannot list the APK entries"
    elif ! has_line "$entries" "assets/index.android.bundle"; then
      mismatch "${variant}:bundle" "no embedded JavaScript bundle (assets/index.android.bundle)"
    fi
    check_bundle_marker "$variant" "$apk"
  fi

  if [[ "$apk_failures" -eq 0 ]]; then
    echo "verified ${expect_package} (${variant})"
  fi
  total_failures=$((total_failures + apk_failures))
}

check_apk debug "$debug_apk"
check_apk release "$release_apk"

if [[ "$total_failures" -gt 0 ]]; then
  exit 1
fi
