#!/bin/sh
# Unpacks the project the work request refers to into /app/project.
set -e
cd /app
python3 -m zipfile -e /app/data/task/project.zip /app/
