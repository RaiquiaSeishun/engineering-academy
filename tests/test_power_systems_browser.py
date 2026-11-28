"""Browser regression suite for the eight KIE4004 lessons.

Run: pip install pytest playwright; playwright install chromium; pytest -v tests
The local HTTP server serves the actual repository files, not a mock page.
"""
import functools
import http.server
import os
from pathlib import Path
import threading

import pytest
from playwright.sync_api import sync_playwright, expect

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
    context = browser.new_context(viewport={"width": 1280, "height": 900})
    p = context.new_page()
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    bad_local = []
    p.on("response", lambda r: bad_local.append(r.url) if r.status >= 400 and r.url.startswith("http://127.0.0.1") and not r.url.endswith("/favicon.ico") else None)
    yield p
    context.close()
    assert not errors, f"Uncaught JavaScript exceptions: {errors}"
    assert not bad_local, f"Failed local resources: {bad_local}"

def visit(p, base, week):
    response = p.goto(base + f"power-systems/lecture-{week:02}.html", wait_until="domcontentloaded")
    assert response.status == 200
    expect(p.locator("#complete")).to_be_visible()
    return p

def val(p, selector):
    return float(p.locator(selector).inner_text().split()[0])

@pytest.mark.parametrize("week", range(1, 9))
def test_quizzes_details_anchors_and_navigation(page, base, week):
    visit(page, base, week)
    expect(page.locator("h1")).to_be_visible()
    ids = page.locator("[id]").evaluate_all("(els)=>els.map(e=>e.id)")
    assert len(ids) == len(set(ids))
    for anchor in page.locator('.toc a[href^="#"]').all():
        assert page.locator(anchor.get_attribute("href")).count() == 1
    quiz = page.locator("[data-quiz]")
    assert quiz.count() == (4 if week <= 4 else 6)
    for q in quiz.all():
        button = q.locator("[data-check]")
        fb = q.locator("[data-feedback]")
        button.click()
        expect(fb).to_contain_text("Choose an answer")
        right = q.get_attribute("data-answer")
        choices = q.locator('input[type="radio"]')
        for option in choices.all():
            option.check()
            button.click()
            expect(fb).to_have_class("feedback " + ("good" if option.get_attribute("value") == right else "bad"))
            expect(fb).to_have_text(q.get_attribute("data-correct" if option.get_attribute("value") == right else "data-explain"))
    for d in page.locator("details").all():
        summary = d.locator("summary")
        summary.click()
        assert d.evaluate("(e)=>e.open")
        summary.click()
        assert not d.evaluate("(e)=>e.open")
    links = page.locator(".lesson-nav a")
    assert links.count() == 2
    for link in links.all():
        href = link.evaluate("(e)=>e.href")
        assert page.request.get(href).ok
    if week < 8:
        links.last.click()
        expect(page).to_have_url(base + f"power-systems/lecture-{week+1:02}.html")

def test_catalogue_theme_completion(page, base):
    page.goto(base)
    card = page.locator("#subjects .panel").filter(has=page.get_by_role("heading", name="Power Systems", exact=True))
    expect(card.locator("a")).to_have_count(8)
    expect(card.locator("progress")).to_have_attribute("value", "0")
    card.locator("a").first.click()
    old = page.locator("html").get_attribute("data-theme")
    page.locator("#theme").click()
    new = "light" if old == "dark" else "dark"
    expect(page.locator("html")).to_have_attribute("data-theme", new)
    page.locator("#complete").click()
    expect(page.locator("#complete")).to_have_attribute("aria-pressed", "true")
    page.reload()
    expect(page.locator("#complete")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("html")).to_have_attribute("data-theme", new)
    page.goto(base)
    expect(card.locator("progress")).to_have_attribute("value", "1")
    expect(card.locator("a").first).to_contain_text("✓")
    card.locator("a").first.click()
    page.locator("#complete").click()
    expect(page.locator("#complete")).to_have_attribute("aria-pressed", "false")
    page.goto(base)
    expect(card.locator("progress")).to_have_attribute("value", "0")

def test_week1(page, base):
    visit(page, base, 1)
    page.locator("#iline").fill("18")
    page.locator("#pf").fill("0.8")
    assert val(page,"#s3out") == pytest.approx(12.94, abs=.01)
    assert val(page,"#p3out") == pytest.approx(10.35, abs=.01)
    assert val(page,"#q3out") == pytest.approx(7.76, abs=.01)
    page.locator("#pf").fill("1")
    assert val(page,"#q3out") == 0
    page.locator("#pf").fill("1.2")
    expect(page.locator("#p3note")).to_contain_text("power factor between 0 and 1")
    page.locator("#vhv").fill("220")
    assert val(page,"#xhvout") == pytest.approx(.24, abs=.0001)
    assert val(page,"#puout") == pytest.approx(.0124, abs=.0001)
    page.locator("#snew").fill("200")
    assert val(page,"#znewout") == pytest.approx(.48, abs=.0001)

def test_week2(page, base):
    visit(page, base, 2)
    expect(page.locator("#ybusnote")).to_contain_text("−j4.00")
    page.locator("#open23").select_option(label=page.locator("#open23 option").last.inner_text())
    expect(page.locator("#ybusnote")).to_contain_text("open circuit")
    page.locator("#x12").fill("0.2")
    expect(page.locator("#ybusnote")).to_contain_text("y12 = −j5.00")
    page.locator("#x12").fill("0")
    expect(page.locator("#ybusout")).to_contain_text("Enter positive reactances")

def test_week3(page, base):
    visit(page, base, 3)
    page.locator("#nr-step").click()
    assert val(page,"#nr-k") == 1
    assert val(page,"#nr-delta") == pytest.approx(-.05)
    assert val(page,"#nr-v") == pytest.approx(.95)
    page.locator("#nr-run").click()
    expect(page.locator("#nr-status")).to_contain_text("Converged")
    assert val(page,"#nr-res") < 1e-5
    page.locator("#nr-reset").click()
    assert val(page,"#nr-k") == 0
    page.locator("#nr-angle").fill("5")
    page.locator("#nr-voltage").fill("1.1")
    page.locator("#nr-reset").click()
    assert val(page,"#nr-v") == pytest.approx(1.1)
    page.locator("#nr-voltage").fill("0")
    page.locator("#nr-reset").click()
    expect(page.locator("#nr-status")).to_contain_text("positive voltage")

def test_week4(page, base):
    visit(page, base, 4)
    page.locator("#fd-step").click()
    assert val(page,"#fd-k") == 1
    assert val(page,"#fd-v2") == pytest.approx(.895385, abs=.00001)
    page.locator("#fd-run").click()
    expect(page.locator("#fd-status")).to_contain_text("Converged")
    assert val(page,"#fd-max") < 1e-5
    page.locator("#fd-reset").click()
    assert val(page,"#fd-k") == 0
    assert val(page,"#fd-v2") == 1

def result(p):
    return p.locator("[data-results]")

def test_week5(page, base):
    visit(page, base, 5)
    expect(result(page)).to_contain_text("540.000")
    expect(result(page)).to_contain_text("20.8000")
    expect(page.locator("[data-plot] path").last).to_be_visible()
    page.locator("#pa").fill("-0.24")
    expect(result(page)).to_contain_text("-540.000")
    page.locator("#pa").fill("0")
    expect(result(page)).to_contain_text("Final angle: 10.0000")
    page.locator("#p").fill("3")
    expect(result(page)).to_contain_text("even")
    page.locator("[data-reset]").click()
    expect(result(page)).to_contain_text("20.8000")

def test_week6(page, base):
    visit(page, base, 6)
    expect(result(page)).to_contain_text("Pre-fault Pmax = 2.1000")
    expect(result(page)).to_contain_text("28.437")
    page.locator("#x").fill("1")
    expect(result(page)).to_contain_text("Pre-fault Pmax = 1.0500")
    page.locator("#pm").fill("2")
    expect(result(page)).to_contain_text("No pre-fault equilibrium")
    page.locator("[data-reset]").click()
    expect(result(page)).to_contain_text("28.437")

def test_week7(page, base):
    visit(page, base, 7)
    expect(result(page)).to_contain_text("81.722")
    expect(result(page)).to_contain_text("energy margin positive")
    page.locator("#clear").fill("100")
    expect(result(page)).to_contain_text("First-swing unstable")
    page.locator("#case").select_option("nonzero")
    expect(result(page)).to_contain_text("115.173")
    expect(result(page)).to_contain_text("numerical integration")
    page.locator("#case").select_option("mid")
    expect(result(page)).to_contain_text("82.758")
    page.locator("[data-reset]").click()
    expect(result(page)).to_contain_text("81.722")
    page.locator("#h").fill("10")
    expect(result(page)).to_contain_text("81.722")
    expect(result(page)).to_contain_text("0.31413")

def test_week8(page, base):
    visit(page, base, 8)
    expect(page.locator("[data-rows] tr")).to_have_count(1)
    page.locator("[data-step]").click()
    expect(page.locator("[data-rows] tr")).to_have_count(2)
    expect(result(page)).to_contain_text("27.7663")
    page.locator("[data-run]").click()
    expect(page.locator("[data-rows] tr")).to_have_count(22)
    expect(page.locator("[data-rows] tr").nth(4)).to_contain_text("Clearing (avg)")
    expect(page.locator("[data-rows] tr").nth(7)).to_contain_text("53.3173")
    expect(result(page)).to_contain_text("First turning point")
    expect(page.locator("[data-step]")).to_be_disabled()
    page.locator("#tc").fill("0.21")
    expect(result(page)).to_contain_text("integer multiples")
    page.locator("[data-reset]").click()
    expect(page.locator("[data-rows] tr")).to_have_count(1)
    page.locator("#tc").fill("0.8")
    page.locator("#end").fill("3")
    page.locator("[data-run]").click()
    expect(page.locator("[data-rows] tr")).to_have_count(61)

@pytest.mark.parametrize("width", [320, 390, 768, 1280])
@pytest.mark.parametrize("week", range(1, 9))
def test_responsive(page, base, width, week):
    page.set_viewport_size({"width":width,"height":844})
    visit(page,base,week)
    # A math CDN may be inaccessible; check both the initial and rendered layout when available.
    try:
        page.wait_for_function("window.MathJax && window.MathJax.startup && window.MathJax.startup.document", timeout=5000)
    except Exception:
        pass
    overflow = page.evaluate("document.documentElement.scrollWidth - innerWidth")
    assert overflow <= 2, f"Week {week} at {width}px: horizontal page overflow {overflow}px; overflowing elements: {page.evaluate('Array.from(document.querySelectorAll("main *")).filter(e=>e.getBoundingClientRect().right>innerWidth+2 && !e.closest(".diagram,.table-wrap,.equation,.matrix,.formula,.toc,.iteration-log")).slice(0,8).map(e=>[e.tagName,e.className,e.getBoundingClientRect().right])')}"
    page.locator("[data-quiz]").first.locator("input").first.check()
    page.locator("[data-quiz]").first.locator("[data-check]").click()
    expect(page.locator("[data-quiz]").first.locator("[data-feedback]")).not_to_be_empty()
    page.locator("#theme").click()
    assert page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 2


@pytest.mark.parametrize("week", range(1, 9))
def test_math_rendering(page, base, week):
    visit(page, base, week)
    page.wait_for_function("window.MathJax && window.MathJax.startup && window.MathJax.startup.document && document.querySelector('mjx-container')", timeout=30000)
    page.evaluate("() => window.MathJax.startup.promise")
    # Open solutions so even equations inside closed details are checked.
    page.locator("details").evaluate_all("(els) => els.forEach(e => e.open = true)")
    page.evaluate("() => window.MathJax.typesetPromise()")
    assert page.locator("mjx-merror, [data-mjx-error]").count() == 0
    blocks = page.locator(".equation, .matrix")
    assert blocks.count() > 0
    for i, b in enumerate(blocks.all()):
        assert b.locator("mjx-container").count() > 0, f"Week {week}, equation block {i+1} is not rendered"
    if week >= 5:
        for i, b in enumerate(page.locator(".formula").all()):
            assert b.locator("mjx-container").count() > 0, f"Week {week}, formula sheet entry {i+1} is not rendered"
    assert page.evaluate(r"""() => {
        const clone = document.querySelector('main').cloneNode(true);
        clone.querySelectorAll('mjx-container,script,style,code').forEach(e=>e.remove());
        return !/\\[\[\]()]/.test(clone.textContent);
    }"""), "Raw LaTeX delimiters remain in lesson"
    if week in (1, 2):
        target = "#p3note" if week == 1 else "#ybusout"
        page.locator("#iline" if week == 1 else "#x12").fill("20" if week == 1 else "0.2")
        expect(page.locator(target + " mjx-container")).to_be_visible(timeout=15000)
        assert page.locator("mjx-merror, [data-mjx-error]").count() == 0
    page.set_viewport_size({"width":390, "height":844})
    assert page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 2
