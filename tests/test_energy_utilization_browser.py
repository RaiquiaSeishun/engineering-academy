"""Regression tests for all nine KIE4028 pages, using the actual site and shared fixtures."""
import pytest
from playwright.sync_api import expect
from test_power_systems_browser import base, browser, page

DISPLAY = [4, 0, 1, 5, 5, 6, 6, 5, 1]
FORMULA = [6, 1, 3, 6, 6, 6, 8, 8, 5]
QUIZZES = [7, 7, 8, 8, 9, 9, 9, 9, 9]
LABS = [1, 1, 1, 1, 1, 1, 1, 2, 1]


def visit_eeu(page, base, lecture):
    response = page.goto(base + f"energy-utilization/lecture-{lecture:02}.html", wait_until="domcontentloaded")
    assert response.status == 200
    page.wait_for_function("window.MathJax && MathJax.startup && MathJax.startup.document && document.querySelector('mjx-container')", timeout=30000)
    page.evaluate("() => MathJax.startup.promise")
    expect(page.locator("#complete")).to_have_attribute("data-lesson", f"kie4028-week-{lecture:02}")


def assert_no_raw_math(page):
    assert page.locator("mjx-merror, [data-mjx-error]").count() == 0
    assert page.evaluate(r"""() => {
        const clone = document.querySelector('main').cloneNode(true);
        clone.querySelectorAll('mjx-container,script,style,code').forEach(e=>e.remove());
        return !/\\[\[\]()]/.test(clone.textContent);
    }"""), "Raw TeX delimiters remain in the lesson"


@pytest.mark.parametrize("lecture", range(1, 10))
def test_eeu_math_rendering(page, base, lecture):
    visit_eeu(page, base, lecture)
    page.locator("details").evaluate_all("(els) => els.forEach(e => e.open = true)")
    page.evaluate("() => MathJax.typesetPromise()")
    assert_no_raw_math(page)
    blocks = page.locator(".equation")
    assert blocks.count() == DISPLAY[lecture-1]
    for block in blocks.all():
        assert block.locator("mjx-container").count() > 0
    # Some revision cards are conceptual definitions rather than equations.
    assert page.locator(".formula").filter(has=page.locator("mjx-container")).count() == FORMULA[lecture-1]
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({"width": width, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 2, f"Page overflow: lecture {lecture}, width {width}"
    page.locator("#theme").click()
    assert_no_raw_math(page)


@pytest.mark.parametrize("lecture", range(1, 10))
def test_eeu_quizzes_labs_navigation(page, base, lecture):
    visit_eeu(page, base, lecture)
    assert page.locator("[data-quiz]").count() == QUIZZES[lecture-1]
    assert page.locator(".simulator").count() == LABS[lecture-1]
    for q in page.locator("[data-quiz]").all():
        button = q.locator("[data-check]")
        fb = q.locator("[data-feedback]")
        button.click()
        expect(fb).to_contain_text("Choose an answer")
        right = q.get_attribute("data-answer")
        choices = q.locator('input[type="radio"]')
        # Exercise both branches and repeat the right answer to check re-typesetting.
        for option in [q.locator(f'input[type="radio"][value="{right}"]'), q.locator(f'input[type="radio"]:not([value="{right}"])').first, q.locator(f'input[type="radio"][value="{right}"]')]:
            option.check()
            button.click()
            correct = option.get_attribute("value") == right
            expect(fb).to_have_class("feedback " + ("good" if correct else "bad"))
            source = q.get_attribute("data-correct" if correct else "data-explain")
            if r"\(" in source:
                expect(fb.locator("mjx-container").first).to_be_visible(timeout=15000)
                assert fb.locator("mjx-merror, [data-mjx-error]").count() == 0
            else:
                expect(fb).to_have_text(source)
    experiment = page.locator("[data-guided-experiment]")
    expect(experiment).to_have_count(1)
    predict = experiment.locator("[data-predict-check]")
    feedback = experiment.locator("[data-predict-feedback]")
    predict.click()
    expect(feedback).to_contain_text("Choose a prediction")
    correct = experiment.locator(f'input[type="radio"][value="{experiment.get_attribute("data-answer")}"]')
    wrong = experiment.locator('input[type="radio"]:not([value="' + experiment.get_attribute("data-answer") + '"])').first
    wrong.check()
    predict.click()
    expect(feedback).to_have_class("feedback bad")
    correct.check()
    predict.click()
    expect(feedback).to_have_class("feedback good")
    expect(page.locator("#prerequisites")).to_be_attached()
    expect(page.locator("#source-depth")).to_be_attached()
    assert page.locator("#connections a").count() >= 2
    for link in page.locator("#connections a").all():
        assert page.request.get(link.evaluate("(e)=>e.href")).ok
    expect(page.locator("#worked .guided-solution details")).to_have_count(3)
    correct_feedback = experiment.get_attribute("data-correct")
    if r"\\(" in correct_feedback or r"\\[" in correct_feedback:
        expect(feedback.locator("mjx-container").first).to_be_visible(timeout=15000)
        assert feedback.locator("mjx-merror, [data-mjx-error]").count() == 0
    for form in page.locator(".simulator form").all():
        prefix = form.get_attribute("id").removesuffix("-form")
        result = page.locator("#" + prefix + "-out") if page.locator("#" + prefix + "-out").count() else page.locator("#lab-output")
        initial = result.inner_text()
        assert initial and "Adjust controls" not in initial
        first = form.locator("input[type=number], input[type=range], select").first
        if first.evaluate("(e)=>e.tagName") == "SELECT":
            first.select_option(index=1)
        elif first.get_attribute("type") == "range":
            first.evaluate("(e)=>{e.value=e.max;e.dispatchEvent(new Event('input',{bubbles:true}))}")
        else:
            first.fill(first.get_attribute("max"))
        expect(result).not_to_have_text(initial)
        form.locator('button[type="reset"]').click()
        expect(result).to_have_text(initial)
    for link in page.locator(".lesson-nav a").all():
        assert page.request.get(link.evaluate("(e)=>e.href")).ok
    assert_no_raw_math(page)


def test_eeu_catalogue(page, base):
    page.goto(base)
    card = page.locator("#subjects .panel").filter(has=page.get_by_role("heading", name="Electrical Energy Utilization", exact=True))
    expect(card.locator("a")).to_have_count(9)
    card.locator("a").first.click()
    page.locator("#complete").click()
    expect(page.locator("#complete")).to_have_attribute("aria-pressed", "true")
    page.goto(base)
    expect(card.locator("progress")).to_have_attribute("value", "1")
