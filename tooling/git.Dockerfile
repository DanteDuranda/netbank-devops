# Csak olvasható Git-szerver a laborhoz; írni az eszközkonténer tud, a közös köteten át.
FROM alpine:3.25@sha256:69447917796609cfd4bc55d0e4989e311549510ca3c5ee4eb768e25dce5f78bc
RUN apk add --no-cache git git-daemon && git config --system safe.directory '*'
USER 65534:65534
CMD ["git", "daemon", "--reuseaddr", "--export-all", "--base-path=/srv/git", "/srv/git"]
