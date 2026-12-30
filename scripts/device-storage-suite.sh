#!/usr/bin/env bash
# Drives the device storage suite (docs/setup.md, "Storage suite on Android").
#
# Needs: the debug APK installed on a booted emulator or device, adb reverse
# tcp:8081 tcp:8081, and Metro started with EXPO_PUBLIC_STORAGE_SUITE=1. The
# script removes earlier suite files, clears logcat, launches the app and
# follows the tallybook-storage-suite lines. At each PAUSE line it lists
# files/SQLite, kills the app process and starts it again, then waits for the
# next phase line from a new process. It exits 0 only after a summary with
# 0 failed, and writes everything it does and sees to the log file it names.
#
# usage: scripts/device-storage-suite.sh [log file]
# Written for bash 3.2 (macOS) and later.
set -euo pipefail

package="com.kobiqx.tallybook"
activity="${package}/.MainActivity"
marker="tallybook-storage-suite"
adb="${ADB:-adb}"
limit="${STORAGE_SUITE_TIMEOUT:-900}"
log_file="${1:-${TMPDIR:-/tmp}/tallybook-storage-suite-$(date +%Y%m%d-%H%M%S).log}"
capture="$(mktemp "${TMPDIR:-/tmp}/tallybook-logcat.XXXXXX")"
logcat_pid=""

: >"$log_file"

say() {
  printf '%s\n' "$*" >>"$log_file"
  printf '%s\n' "$*"
}

finish() {
  local code="$1"
  shift
  say "$*"
  say "exit ${code}; log: ${log_file}"
  exit "$code"
}

cleanup() {
  if [[ -n "$logcat_pid" ]]; then
    kill "$logcat_pid" 2>/dev/null || true
    wait "$logcat_pid" 2>/dev/null || true
  fi
  rm -f "$capture"
}
trap cleanup EXIT

# run <description> <command...>: logs the command and its output, keeps its status.
run() {
  local status=0 output
  say "\$ $1"
  shift
  output="$("$@" 2>&1)" || status=$?
  if [[ -n "$output" ]]; then
    say "$output"
  fi
  return "$status"
}

app_pid() {
  local pid
  pid="$("$adb" shell pidof "$package" 2>/dev/null || true)"
  pid="${pid//$'\r'/}"
  printf '%s' "${pid%% *}"
}

list_files() {
  run "adb shell run-as ${package} ls -l files/SQLite" "$adb" shell run-as "$package" ls -l files/SQLite || true
}

launch() {
  run "adb shell am start -n ${activity}" "$adb" shell am start -n "$activity"
}

file_size() {
  local out
  out="$("$adb" shell run-as "$package" stat -c %s "files/SQLite/$1" 2>&1)" || {
    printf '%s' "${out//$'\r'/}"
    return 1
  }
  printf '%s' "${out//$'\r'/}"
}

spill_check() {
  local pause="$1" name grow file size journal
  name="${pause%% grow-past=*}"
  grow="${pause##* grow-past=}"
  grow="${grow%% *}"
  file="${pause##* file=}"
  file="${file%% *}"
  size="$(file_size "$file")" || finish 1 "${name}: stat of ${file} failed: ${size}"
  journal="$(file_size "${file}-journal")" || finish 1 "${name}: stat of ${file}-journal failed: ${journal}"
  say "${name}: ${file} size=${size} journal=${journal} grow-past=${grow}"
  local value
  for value in "$grow" "$size" "$journal"; do
    if [[ ! "$value" =~ ^[0-9]+$ ]]; then
      finish 1 "${name}: '${value}' is not a number of bytes"
    fi
  done
  if (( size <= grow )); then
    finish 1 "${name}: ${file} is ${size} bytes, not larger than ${grow}"
  fi
  if (( journal == 0 )); then
    finish 1 "${name}: ${file}-journal is empty"
  fi
  say "spill-check ${file} size=${size} grow-past=${grow} journal=${journal} ok"
}

say "log: ${log_file}"
say "device: $("$adb" shell getprop ro.build.fingerprint 2>&1 | tr -d '\r')"

run "adb shell am force-stop ${package}" "$adb" shell am force-stop "$package"
# The glob must expand inside run-as, as the app user: the remote shell gets
# the double quotes, so sh -c receives the whole rm command.
run "adb shell run-as ${package} sh -c \"rm -f files/SQLite/storage-suite-*\"" \
  "$adb" shell "run-as ${package} sh -c \"rm -f files/SQLite/storage-suite-*\""
list_files
run "adb logcat -c" "$adb" logcat -c

"$adb" logcat -v raw -s ReactNativeJS:V >"$capture" 2>/dev/null &
logcat_pid=$!

launch
started_at=$SECONDS
seen=0
expect="start"         # start, then phase 1; after a kill: start, then the next phase
first_phase=""
current_pid=""
old_pid=""
failures=0
passes=0

handle_line() {
  local text="$1" pid
  say "$text"
  local rest="${text#"${marker} "}"
  if [[ "$expect" == start ]]; then
    if [[ "$rest" != start ]]; then
      finish 1 "the first suite line after a launch is not '${marker} start'"
    fi
    expect="phase"
    return 0
  fi
  if [[ "$expect" == phase ]]; then
    if [[ "$rest" != "phase "* ]]; then
      finish 1 "expected a phase line after '${marker} start'"
    fi
    if [[ -z "$first_phase" ]]; then
      first_phase="${rest#phase }"
      if [[ "$first_phase" != 1 ]]; then
        finish 1 "the first phase line is not phase 1; remove the suite files and run again"
      fi
    fi
    pid="$(app_pid)"
    if [[ -z "$pid" || "$pid" == "$old_pid" ]]; then
      finish 1 "the phase line did not come from a new process (pid '${pid}', old '${old_pid}')"
    fi
    current_pid="$pid"
    say "process ${current_pid}"
    expect="any"
    return 0
  fi
  case "$rest" in
    "pass "*) passes=$((passes + 1)) ;;
    "fail "*) failures=$((failures + 1)) ;;
    "PAUSE "*)
      say "== ${rest}: files/SQLite"
      list_files
      if [[ "$rest" == *" grow-past="*" file="* ]]; then
        spill_check "$rest"
      fi
      old_pid="$(app_pid)"
      if [[ -z "$old_pid" ]]; then
        finish 1 "no process to kill at ${rest}"
      fi
      local method="run-as kill -9"
      if ! run "adb shell run-as ${package} kill -9 ${old_pid}" "$adb" shell run-as "$package" kill -9 "$old_pid"; then
        method="am force-stop"
        run "adb shell am force-stop ${package}" "$adb" shell am force-stop "$package"
      fi
      local tries=0 now=""
      while [[ $tries -lt 20 ]]; do
        now="$(app_pid)"
        if [[ "$now" != "$old_pid" ]]; then
          break
        fi
        sleep 0.5
        tries=$((tries + 1))
      done
      if [[ "$now" == "$old_pid" ]]; then
        method="am force-stop (after run-as kill -9 left ${old_pid})"
        run "adb shell am force-stop ${package}" "$adb" shell am force-stop "$package"
        now="$(app_pid)"
      fi
      say "killed process ${old_pid} with ${method}"
      if [[ -n "$now" && "$now" != "$old_pid" ]]; then
        say "Android started the app again as process ${now}"
      else
        launch
      fi
      expect="start"
      ;;
    "summary: "*)
      local summary="${rest#summary: }"
      if [[ "$summary" == *" passed, 0 failed" && "$failures" -eq 0 ]]; then
        finish 0 "storage suite passed: ${summary}"
      fi
      finish 1 "storage suite failed: ${summary}; ${failures} fail lines"
      ;;
  esac
}

while true; do
  if (( SECONDS - started_at > limit )); then
    finish 1 "no summary within ${limit} s (${passes} pass lines, ${failures} fail lines)"
  fi
  total="$(wc -l <"$capture" | tr -d ' ')"
  if [[ "$total" -gt "$seen" ]]; then
    chunk="$(sed -n "$((seen + 1)),${total}p" "$capture")"
    seen="$total"
    while IFS= read -r line; do
      line="${line//$'\r'/}"
      if [[ "$line" == *"${marker} "* ]]; then
        handle_line "${marker} ${line#*"${marker} "}"
      fi
    done <<<"$chunk"
  else
    sleep 1
  fi
done
