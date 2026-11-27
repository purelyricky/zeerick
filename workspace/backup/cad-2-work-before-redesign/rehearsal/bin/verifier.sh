#!/bin/bash
{ mkdir -p /tests && cp -r /stage/verifier/. /tests/ && cp /stage/ref/gold.py /tests/gold.py; } || exit 1
{ test -s /tests/grade.py && test -s /tests/report.py; } || exit 1
{ mkdir -p /app /tests/hidden && python3 /tests/gold.py && mv /app/part.FCStd /tests/hidden/truth.FCStd && mv /app/scene.FCStd /app/rules.json /tests/hidden/ && rm -rf /app && mkdir -p /app /out; } || exit 1
mkdir -p /collect/tests && cp -r /tests/. /collect/tests/
