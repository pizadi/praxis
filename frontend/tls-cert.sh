#!/bin/sh
# Runs from nginx's /docker-entrypoint.d/ on every start: creates a
# self-signed certificate on first boot only. To use a real/CA-signed cert,
# replace server.crt/server.key in the certs volume and restart web.
set -e
dir=/etc/nginx/certs
[ -s "$dir/server.crt" ] && [ -s "$dir/server.key" ] && exit 0
mkdir -p "$dir"
openssl req -x509 -nodes -newkey rsa:2048 -days 3650 \
    -subj "/CN=praxis" \
    -addext "subjectAltName=${TLS_SAN:-DNS:localhost,IP:127.0.0.1}" \
    -keyout "$dir/server.key" -out "$dir/server.crt"
chmod 600 "$dir/server.key"
