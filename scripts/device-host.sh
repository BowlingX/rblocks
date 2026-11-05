#!/bin/sh
echo "${DEVICE_HOST:-$(scutil --get LocalHostName | tr '[:upper:]' '[:lower:]').local}"
