"""Shared HTTP server, browser and clean page for the site regression suites."""
import functools
import http.server
import os
from pathlib import Path
import threading

import pytest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ENGINE = os.environ.get("EA_BROWSER", "chromium")

@pytest.fixture(scope="session")
def base():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{server.server_port}/"
    server.shutdown()
    server.server_close()

@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = getattr(p, ENGINE).launch()
        yield b
        b.close()

@pytest.fixture
def page(browser):
    context = browser.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
    p = context.new_page()
    errors = []
    def record_page_error(error):
        stack = error.stack or ""
        # WebKit can report an exception from Playwright's injected hit-test listener.
        if (ENGINE == "webkit" and error.message == "The provided value is non-finite"
                and "at elementsFromPoint (undefined:" in stack
                and "at expectHitTarget (:" in stack and "at listener (:" in stack):
            return
        errors.append(stack or str(error))

    p.on("pageerror", record_page_error)
    bad_local = []
    p.on("response", lambda r: bad_local.append(r.url) if r.status >= 400 and r.url.startswith("http://127.0.0.1") and not r.url.endswith("/favicon.ico") else None)
    yield p
    context.close()
    assert not errors, f"Uncaught JavaScript exceptions: {errors}"
    assert not bad_local, f"Failed local resources: {bad_local}"
