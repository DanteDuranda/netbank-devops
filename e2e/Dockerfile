# A kívülről, HTTP-n át végzett próbák és a Python-kód lintje.
FROM python:3.14-alpine@sha256:fc403c2c50f4565c87acd31ec1c134cd3bbd7819a35f3018307515d7ed1f6c86
WORKDIR /work
RUN pip install --no-cache-dir pytest==9.2.0 ruff==0.17.7
COPY pyproject.toml ./
COPY e2e/ e2e/
COPY tooling/ tooling/
USER 65534:65534
CMD ["pytest", "e2e"]
