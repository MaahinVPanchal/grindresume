#!/usr/bin/env bash
# Store a Nebius Token Factory key privately for a future capped Otari test.
# Does not register provider, start/restart services, send network requests or incur spend.
set -eu
if [ "$(id -u)" != 0 ]; then
  printf 'Run inside the restored Ubuntu WSL session as root.\n' >&2
  exit 1
fi
if [ ! -t 0 ]; then
  printf 'Open an interactive Ubuntu terminal; secret input must not be piped.\n' >&2
  exit 1
fi
umask 077
dir=/root/.local/share/grindresume-otari
install -d -m 700 "$dir"
dest="$dir/nebius-test.env"
if [ -e "$dest" ]; then
  printf 'A Nebius key file already exists; left unchanged.\n'
  exit 0
fi
read -r -s -p 'Paste Nebius Token Factory API key (hidden): ' secret
printf '\n'
if [ "${#secret}" -lt 16 ] || [[ "$secret" =~ [[:space:]] ]]; then
  unset secret
  printf 'Input was empty, too short or contained whitespace. Nothing saved.\n' >&2
  exit 1
fi
tmp=$(mktemp "$dir/nebius-key.XXXXXXXX")
trap 'rm -f -- "$tmp"; unset secret' EXIT
printf 'NEBIUS_API_KEY=%s\n' "$secret" > "$tmp"
unset secret
chmod 600 "$tmp"
# Hard-link creation fails if the destination already exists: no overwrite.
ln -- "$tmp" "$dest"
printf 'Nebius API key stored privately (not displayed). No provider or paid request configured.\n'
