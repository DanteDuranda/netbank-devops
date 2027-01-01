# Csak olvasható Git-szerver a laborhoz; írni az eszközkonténer tud, a közös köteten át.
FROM alpine:3.25@sha256:deacde40308b959536d03736c06b3d40e090189155a25fe244ec5c606cf9dc2e
RUN apk add --no-cache git git-daemon && git config --system safe.directory '*'
USER 65534:65534
CMD ["git", "daemon", "--reuseaddr", "--export-all", "--base-path=/srv/git", "/srv/git"]
