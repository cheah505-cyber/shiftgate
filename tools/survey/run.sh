#!/usr/bin/env bash
# Survey runner: shallow-clone every repository in sample.tsv and record one
# `shiftgate doctor --json` report per repository.
#
# This is a research helper, not part of the published package. It is not run in CI.
# Usage: SURVEY_ROOT=/tmp/sg-survey ./run.sh
set -u

here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../.." && pwd)
root=${SURVEY_ROOT:-/tmp/sg-survey}
work=$root/work
out=$root/out
cli=$repo/bin/shiftgate.mjs

mkdir -p "$work" "$out"
# An explicit config override neutralizes any .shiftgate.json committed by a
# sampled repository, so every repository is judged by the same defaults.
printf '{}\n' > "$root/default.json"

survey_one() {
  name="$1"
  slug="${name//\//__}"
  dst="$work/$slug"
  if [ ! -d "$dst/.git" ]; then
    git clone --depth 1 --quiet "https://github.com/$name.git" "$dst" \
      2> "$out/$slug.clone.err" || { echo "CLONE_FAIL	$name" >> "$root/clone.log"; return 0; }
  fi
  if ! env -u APPIMAGE node "$cli" doctor "$dst" --no-host --json \
      --config "$root/default.json" > "$out/$slug.json" 2> "$out/$slug.err"; then
    echo "DOCTOR_NONZERO	$name" >> "$root/exit.log"
  fi
  echo "OK	$name" >> "$root/done.log"
}

export -f survey_one
export root work out cli

awk -F'\t' 'NF>0 {print $1}' "$here/sample.tsv" \
  | xargs -P 4 -I{} bash -c 'survey_one "$@"' _ {}

node "$here/aggregate.mjs" "$root"
