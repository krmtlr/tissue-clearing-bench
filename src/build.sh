#!/bin/sh
# Rebuilds ../index.html from the source modules (page, engine, chemistry, interface).
cd "$(dirname "$0")"
{ cat wrap_head.html page_en.html
  printf '\n<script>\n'; cat engine_en.js
  printf '\n</script>\n<script>\n'; cat mix.js
  printf '\n</script>\n<script>\n'; cat ui_en.js
  printf '\n</script>\n'
  cat wrap_tail.html; } > ../index.html
