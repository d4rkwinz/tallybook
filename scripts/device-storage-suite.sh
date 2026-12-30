#!/usr/bin/env bash
# Drives the device storage suite (docs/setup.md, "Storage suite on Android").
#
# Needs: the debug APK installed on a booted emulator, adb reverse tcp:8081
# tcp:8081, and Metro started with EXPO_PUBLIC_STORAGE_SUITE=1. The script
# runs only on an emulator: ANDROID_SERIAL must name emulator-<port>, or, when
# it is not set, adb devices must list exactly one emulator and nothing else
# (with no list at all, every call goes to emulator-5554). It removes earlier
# suite files, clears logcat, launches the app and follows the
# tallybook-storage-suite lines. At each PAUSE line it lists files/SQLite,
# kills the app process and starts it again, then waits for the next phase
# line from a new process. It exits 0 only after a summary with 0 failed, and
# writes everything it does and sees to the log file it names.
#
# Time limits, in seconds: STORAGE_SUITE_TIMEOUT for the whole run (900),
# STORAGE_SUITE_IDLE_TIMEOUT for the wait for the next suite line (300) and
# STORAGE_SUITE_CALL_TIMEOUT for each adb call (60).
#
# usage: scripts/device-storage-suite.sh [log file]
# Written for bash 3.2 (macOS) and later.
set -euo pipefail

package="com.kobiqx.tallybook"
activity="${package}/.MainActivity"
marker="tallybook-storage-suite"
adb="${ADB:-adb}"
limit="${STORAGE_SUITE_TIMEOUT:-900}"
idle_limit="${STORAGE_SUITE_IDLE_TIMEOUT:-300}"
call_limit="${STORAGE_SUITE_CALL_TIMEOUT:-60}"
log_file="${1:-${TMPDIR:-/tmp}/tallybook-storage-suite-$(date +%Y%m%d-%H%M%S).log}"
capture="$(mktemp "${TMPDIR:-/tmp}/tallybook-logcat.XXXXXX")"
call_file="$(mktemp "${TMPDIR:-/tmp}/tallybook-call.XXXXXX")"
logcat_pid=""
call_pid=""
call_output=""
timed_out=0
found_pid=""
found_size=""
phase=""
expect="start"         # start, then phase 1; after a kill: start, then the next phase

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
  local pid
  for pid in "$call_pid" "$logcat_pid"; do
    if [[ -n "$pid" ]]; then
      kill "$pid" 2>/dev/null || true
      wait "$pid" 2>/dev/null || true
    fi
  done
  rm -f "$capture" "$call_file"
}
trap cleanup EXIT

where() {
  if [[ -z "$phase" ]]; then
    printf 'before phase 1'
  elif [[ "$expect" == any ]]; then
    printf 'in phase %s' "$phase"
  else
    printf 'after phase %s' "$phase"
  fi
}

limited() {
  local status=0 ticks=0
  timed_out=0
  "$@" </dev/null >"$call_file" 2>&1 3<&- &
  call_pid=$!
  while kill -0 "$call_pid" 2>/dev/null; do
    if (( ticks >= call_limit * 10 )); then
      timed_out=1
      kill "$call_pid" 2>/dev/null || true
      sleep 0.2
      kill -9 "$call_pid" 2>/dev/null || true
      break
    fi
    sleep 0.1
    ticks=$((ticks + 1))
  done
  wait "$call_pid" 2>/dev/null || status=$?
  call_pid=""
  call_output="$(cat "$call_file")"
  call_output="${call_output//$'\r'/}"
  return "$status"
}

call() {
  local desc="$1" status=0
  shift
  limited "$@" || status=$?
  if [[ "$timed_out" == 1 ]]; then
    if [[ -n "$call_output" ]]; then
      say "$call_output"
    fi
    finish 1 "the adb call '${desc}' did not return within ${call_limit} s $(where)"
  fi
  return "$status"
}

# run <description> <command...>: logs the command and its output, keeps its status.
run() {
  local status=0 desc="$1"
  say "\$ ${desc}"
  shift
  call "$desc" "$@" || status=$?
  if [[ -n "$call_output" ]]; then
    say "$call_output"
  fi
  return "$status"
}

app_pid() {
  found_pid=""
  if call "adb shell pidof ${package}" "$adb" shell pidof "$package"; then
    found_pid="${call_output%% *}"
  fi
}

list_files() {
  run "adb shell run-as ${package} ls -l files/SQLite" "$adb" shell run-as "$package" ls -l files/SQLite || true
}

launch() {
  run "adb shell am start -n ${activity}" "$adb" shell am start -n "$activity"
}

file_size() {
  local status=0
  call "adb shell run-as ${package} stat -c %s files/SQLite/$1" \
    "$adb" shell run-as "$package" stat -c %s "files/SQLite/$1" || status=$?
  found_size="$call_output"
  return "$status"
}

spill_check() {
  local pause="$1" name grow file size journal
  name="${pause%% grow-past=*}"
  grow="${pause##* grow-past=}"
  grow="${grow%% *}"
  file="${pause##* file=}"
  file="${file%% *}"
  file_size "$file" || finish 1 "${name}: stat of ${file} failed: ${found_size}"
  size="$found_size"
  file_size "${file}-journal" || finish 1 "${name}: stat of ${file}-journal failed: ${found_size}"
  journal="$found_size"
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

choose_emulator() {
  local emulator='^emulator-[0-9]+$' status=0 row serial state rows="" count=0 only=""
  if [[ -n "${ANDROID_SERIAL:-}" ]]; then
    if [[ ! "$ANDROID_SERIAL" =~ $emulator ]]; then
      finish 1 "ANDROID_SERIAL is ${ANDROID_SERIAL}, not emulator-<port>; this script runs only on an emulator"
    fi
    say "target: ${ANDROID_SERIAL} (from ANDROID_SERIAL)"
    return 0
  fi
  call "adb devices" "$adb" devices || status=$?
  if [[ "$status" -eq 0 ]]; then
    while IFS= read -r row; do
      if [[ "$row" != *$'\t'* ]]; then
        continue
      fi
      serial="${row%%$'\t'*}"
      state="${row#*$'\t'}"
      count=$((count + 1))
      rows="${rows}${rows:+, }${serial} ${state}"
      if [[ "$serial" =~ $emulator && "$state" == device ]]; then
        only="$serial"
      fi
    done <<<"$call_output"
  fi
  if [[ "$status" -ne 0 || "$count" -eq 0 ]]; then
    ANDROID_SERIAL="emulator-5554"
    say "adb devices gave no device list; every call goes to ${ANDROID_SERIAL}"
    return 0
  fi
  if [[ "$count" -ne 1 || -z "$only" ]]; then
    finish 1 "adb devices lists ${rows}; this script runs only on one emulator: set ANDROID_SERIAL=emulator-<port>"
  fi
  ANDROID_SERIAL="$only"
  say "target: ${ANDROID_SERIAL} (the only device)"
}

say "log: ${log_file}"
choose_emulator
export ANDROID_SERIAL

call "adb shell getprop ro.build.fingerprint" "$adb" shell getprop ro.build.fingerprint || true
say "device: ${call_output}"

run "adb shell am force-stop ${package}" "$adb" shell am force-stop "$package"
# The glob must expand inside run-as, as the app user: the remote shell gets
# the double quotes, so sh -c receives the whole rm command.
run "adb shell run-as ${package} sh -c \"rm -f files/SQLite/storage-suite-*\"" \
  "$adb" shell "run-as ${package} sh -c \"rm -f files/SQLite/storage-suite-*\""
list_files
run "adb logcat -c" "$adb" logcat -c

"$adb" logcat -v raw -s ReactNativeJS:V </dev/null >"$capture" 2>/dev/null &
logcat_pid=$!

launch
started_at=$SECONDS
last_line_at=$SECONDS
seen=0
first_phase=""
current_pid=""
old_pid=""
failures=0
passes=0

awaited() {
  case "$expect" in
    start) printf "the '%s start' line" "$marker" ;;
    phase) printf 'a phase line' ;;
    *) printf 'a PAUSE or summary line' ;;
  esac
}

handle_line() {
  local text="$1" pid
  last_line_at=$SECONDS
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
    phase="${rest#phase }"
    app_pid
    pid="$found_pid"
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
      app_pid
      old_pid="$found_pid"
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
        app_pid
        now="$found_pid"
        if [[ "$now" != "$old_pid" ]]; then
          break
        fi
        sleep 0.5
        tries=$((tries + 1))
      done
      if [[ "$now" == "$old_pid" ]]; then
        method="am force-stop (after run-as kill -9 left ${old_pid})"
        run "adb shell am force-stop ${package}" "$adb" shell am force-stop "$package"
        app_pid
        now="$found_pid"
      fi
      say "killed process ${old_pid} with ${method}"
      if [[ -n "$now" && "$now" != "$old_pid" ]]; then
        say "Android started the app again as process ${now}"
      else
        launch
      fi
      expect="start"
      last_line_at=$SECONDS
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
    finish 1 "no summary within ${limit} s $(where) (${passes} pass lines, ${failures} fail lines)"
  fi
  total="$(wc -l <"$capture" | tr -d ' ')"
  if [[ "$total" -gt "$seen" ]]; then
    chunk="$(sed -n "$((seen + 1)),${total}p" "$capture")"
    seen="$total"
    while IFS= read -r line <&3; do
      line="${line//$'\r'/}"
      if [[ "$line" == *"${marker} "* ]]; then
        handle_line "${marker} ${line#*"${marker} "}"
      fi
    done 3<<<"$chunk"
  elif (( SECONDS - last_line_at >= idle_limit )); then
    finish 1 "no suite line for ${idle_limit} s $(where), waiting for $(awaited)"
  else
    sleep 1
  fi
done
