#!/bin/bash
# usage: build.sh REFERENCE_FILE_NAME
mkdir -p /app/data/task /app/files /tmp/ref
[ -d /stage/task ] && cp -r /stage/task/. /app/data/task/
for f in /app/data/task/*; do
  [ -f "$f" ] || continue
  case "$f" in *.md|*.txt) ;; *) cp "$f" /app/files/ ;; esac
done
cp "/stage/ref/$1" /tmp/ref/
find /app/data/task -mindepth 1 -printf '%P
' | sort > /collect/task-files.txt
cd /app
if [ -f /stage/hooks/setup.sh ]; then
  bash /stage/hooks/setup.sh; s=$?; echo "setup $s" >> /collect/steps.txt
  [ $s -ne 0 ] && exit 10
fi
python3 "/tmp/ref/$1"; g=$?; echo "reference $g" >> /collect/steps.txt
if [ -f /stage/hooks/teardown.sh ]; then
  bash /stage/hooks/teardown.sh; t=$?; echo "teardown $t" >> /collect/steps.txt
  [ $t -ne 0 ] && exit 11
fi
shift
mkdir -p /collect/answer
for p in /app/part.FCStd /app/part.py; do [ -e "$p" ] && cp -r "$p" /collect/answer/; done
exit $g
