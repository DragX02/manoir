FROM ghcr.io/astral-sh/uv:python3.13-bookworm-slim

ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PYTHONUNBUFFERED=1
WORKDIR /app

COPY pyproject.toml uv.lock README.md ./
RUN uv sync --frozen --no-dev --no-install-project

COPY manoir_mcp ./manoir_mcp
RUN uv sync --frozen --no-dev

RUN useradd --create-home --uid 10001 mcp
USER mcp

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s CMD python -c "import urllib.request;urllib.request.urlopen('http://127.0.0.1:8000/sante')"
CMD ["/app/.venv/bin/manoir-mcp-web"]
