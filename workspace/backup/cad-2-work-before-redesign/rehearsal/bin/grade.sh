#!/bin/bash
mkdir -p /tests /app /out
cp -r /stage/tests/. /tests/
cp -r /stage/answer/. /app/
cd /app
python3 /tests/report.py; r=$?
[ -f /out/reward.json ] && cp /out/reward.json /collect/
exit $r
