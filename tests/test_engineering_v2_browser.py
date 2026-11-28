"""End-to-end coverage for the reference lecture and the Power Systems study centre."""
import re
from urllib.parse import urldefrag

from playwright.sync_api import expect

from test_power_systems_browser import visit, wait_for_lesson_layout


def open_study(page, base, fragment=""):
    assert page.goto(base + "power-systems/practice.html" + fragment).ok


def fill_number(question, value, unit):
    question.get_by_label("Value", exact=True).fill(str(value))
    question.get_by_label("Unit", exact=True).select_option(unit)


def shown_steps(page):
    return page.locator("[data-worked-step]:visible")


def test_guided_transmission_and_worked_revelation(page, base):
    visit(page, base, 1)
    lab = page.locator("#transmission-lab")
    expect(lab.get_by_role("button", name="Measure line current")).to_be_disabled()
    lab.get_by_label("Prediction").select_option("half")
    lab.get_by_role("button", name="Measure line current").press("Enter")
    expect(lab.get_by_role("heading", name="Observe line current")).to_be_focused()
    expect(lab.locator('[data-bar="i-reference"]')).to_contain_text("328.0 A")
    expect(lab.locator('[data-bar="i-comparison"]')).to_contain_text("164.0 A")
    lab.get_by_role("button", name="Compare copper loss").click()
    expect(lab.locator('[data-bar="loss-comparison"]')).to_contain_text("322.8 kW")
    expect(lab.locator("#trans-explanation")).to_contain_text("25.0%")
    lab.get_by_role("button", name="Adjust comparison inputs").click()
    lab.locator("#trans-kv").press("End")
    expect(lab.locator("#trans-kv-value")).to_have_text("132")
    lab.get_by_role("button", name="Compare copper loss").click()
    expect(lab.locator("#trans-explanation")).to_contain_text("6.3%")
    lab.get_by_role("button", name="Reset experiment").click()
    expect(lab.get_by_label("Prediction")).to_have_value("")
    expect(lab.locator("#trans-kv")).to_have_value("66")
    expect(lab.get_by_role("heading", name="Predict")).to_be_focused()
    expect(lab.get_by_role("button", name="Measure line current")).to_be_disabled()

    page.get_by_text("Open the worked steps", exact=True).click()
    expect(shown_steps(page)).to_have_count(0)
    for index in range(1, 5):
        page.get_by_role("button", name=f"Reveal step {index} of 4").click()
        expect(shown_steps(page)).to_have_count(index)
    expect(shown_steps(page).last).to_contain_text("1.24%")
    page.get_by_role("button", name="Hide all steps").click()
    expect(shown_steps(page)).to_have_count(0)
    expect(page.get_by_role("button", name="Reveal step 1 of 4")).to_be_focused()


def test_waveform_sign_validity_reset_and_dynamic_math(page, base):
    visit(page, base, 1)
    wave = page.locator("#wave-lab")
    path = wave.locator('[data-wave="current"]')
    lagging = path.get_attribute("d")
    wave.get_by_label("Current relative to voltage").select_option("lead")
    expect(wave.locator("#q3out")).to_contain_text("-")
    assert path.get_attribute("d") != lagging
    expect(wave.locator("#wave-description")).to_contain_text("leads")
    wave.locator("#pf").fill("1")
    expect(wave.locator("#q3out")).to_have_text("0.00 kVAr")
    expect(wave.locator("#wave-description")).to_contain_text("never goes below")
    wave.locator("#iline").fill("")
    expect(wave.locator("#s3out")).to_have_text("—")
    expect(wave.locator("#wave-figure")).to_be_hidden()
    wave.get_by_role("button", name="Reset waveform").click()
    expect(wave.locator("#pf")).to_have_value("0.85")
    expect(wave.get_by_label("Current relative to voltage")).to_have_value("lag")
    expect(wave.locator("#p3note mjx-container")).to_be_visible(timeout=30000)
    assert not wave.locator("mjx-merror").count()


def test_progressive_practice_units_hints_and_first_attempt(page, base):
    visit(page, base, 1)
    practice = page.locator("[data-power-practice]")
    expect(practice.locator("fieldset")).to_have_count(10)
    meaning = practice.locator("fieldset").nth(0)
    meaning.get_by_role("button", name="Check answer").click()
    expect(meaning.get_by_role("status")).to_have_text("Choose an answer.")
    meaning.get_by_role("button", name="Show hint").press("Enter")
    expect(meaning.locator("li")).to_be_focused()
    meaning.get_by_role("button", name="Show next hint").click()
    meaning.get_by_role("radio", name="90 V on every bus").check()
    meaning.get_by_role("button", name="Check answer").click()
    expect(meaning.get_by_role("status")).to_contain_text("a decrease of 10%")
    meaning.get_by_role("button", name="Show solution").click()
    expect(meaning.get_by_role("status")).to_contain_text("0.90 × base voltage")
    meaning.get_by_role("radio", name="90% of the chosen voltage base").check()
    meaning.get_by_role("button", name="Check answer").click()
    expect(meaning.get_by_role("status")).to_contain_text("Correct")
    evidence = page.evaluate("""() => Object.keys(localStorage).filter(k => k.startsWith('ea-v2:evidence:'))
      .map(k => JSON.parse(localStorage.getItem(k)))""")
    assert [(row["correct"], row["hints"]) for row in evidence] == [(False, 2)]

    loss = practice.locator("fieldset").nth(1)
    loss.get_by_role("checkbox", name="Line current halves.").check()
    loss.get_by_role("checkbox", name="Copper loss halves.").check()
    loss.get_by_role("button", name="Check answer").click()
    expect(loss.get_by_role("status")).to_contain_text("square of current")

    order = practice.locator("fieldset").nth(4)
    for index, value in enumerate(("actual", "new", "divide"), 1):
        order.get_by_label(f"Step {index}", exact=True).select_option(value)
    order.get_by_role("button", name="Check answer").click()
    expect(order.get_by_role("status")).to_contain_text("Correct")

    apparent = practice.locator("fieldset").nth(5)
    amps, volts = map(int, re.findall(r"\d+", apparent.locator("legend").inner_text())[:2])
    answer = (3 ** 0.5) * amps * volts
    fill_number(apparent, round(answer, 1), "kW")
    apparent.get_by_role("button", name="Check answer").click()
    expect(apparent.get_by_role("status")).to_contain_text("dimension")
    fill_number(apparent, round(answer, 1), "VA")
    apparent.get_by_role("button", name="Check answer").click()
    expect(apparent.get_by_role("status")).to_contain_text("Correct")

    page.get_by_role("button", name="Start a fresh practice set").click()
    expect(practice.locator("fieldset").first).to_be_focused()
    expect(practice.get_by_role("radio").first).not_to_be_checked()


def test_topic_review_preserves_completion_and_retries_mistakes(page, base):
    page.goto(base)
    page.evaluate("""() => {
      localStorage.setItem('ea-theme', 'dark');
      localStorage.setItem('ea-complete:kie4004-week-01', '1');
    }""")
    visit(page, base, 1)
    expect(page.locator("#complete")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    open_study(page, base, "#practice-complex")
    expect(page.get_by_role("heading", name="Complex power and power factor practice")).to_be_visible()
    sign = page.locator("[data-topic-questions] fieldset").first
    for _ in range(2):
        sign.get_by_role("radio", name="Positive", exact=True).check()
        sign.get_by_role("button", name="Check answer").click()
        expect(sign.get_by_role("status")).to_contain_text("leading current gives negative Q")
        page.get_by_role("link", name="Practise Complex power and power factor", exact=True).click()
    card = page.locator("#revision details").filter(has=page.get_by_text("Complex power and power factor", exact=True))
    card.locator("summary").click()
    expect(card).to_contain_text("0% first-attempt accuracy (0/2)")
    expect(card).to_contain_text("Reversing the reactive-power sign (2)")
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    assert page.evaluate("localStorage.getItem('ea-complete:kie4004-week-01')") == "1"


def test_cumulative_matrix_and_spaced_review(page, base):
    day = 86400000
    open_study(page, base)
    page.get_by_role("button", name="Start cumulative quiz").click()
    expect(page.locator("[data-topic-questions] fieldset")).to_have_count(19)
    matrix = page.locator("[data-topic-questions] fieldset").filter(has_text="coefficient of j")
    branch, shunt = map(int, re.findall(r"−j(\d+)", matrix.locator("legend").inner_text()))
    for (row, col), number in zip(((1, 1), (1, 2), (2, 1), (2, 2)), [-branch - shunt, branch, branch, -branch]):
        matrix.get_by_label(f"Row {row}, col {col}", exact=True).fill(str(number))
    matrix.get_by_role("button", name="Check answer").click()
    expect(matrix.get_by_role("status")).to_contain_text("Correct")
    page.clock.install()
    page.clock.fast_forward(day + 3000)
    page.reload()
    expect(page.get_by_role("link", name="Practise Network matrix", exact=True)).to_be_visible()
    page.get_by_role("link", name="Practise Network matrix", exact=True).click()
    matrix = page.locator("[data-topic-questions] fieldset")
    branch, shunt = map(int, re.findall(r"−j(\d+)", matrix.locator("legend").inner_text()))
    for (row, col), number in zip(((1, 1), (1, 2), (2, 1), (2, 2)), [-branch - shunt, branch, branch, -branch]):
        matrix.get_by_label(f"Row {row}, col {col}", exact=True).fill(str(number))
    matrix.get_by_role("button", name="Check answer").click()
    card = page.locator("#revision details").filter(has=page.get_by_text("Network matrix", exact=True))
    card.locator("summary").click()
    expect(card).to_contain_text("Mastery demonstrated")


def test_exam_resume_submission_and_retained_marking(page, base):
    open_study(page, base)
    page.get_by_role("button", name="Start mock exam", exact=True).click()
    expect(page.get_by_role("timer")).to_contain_text(re.compile(r"24:\d\d|25:00"))
    exam = page.locator("[data-centre-exam]")
    expect(exam.locator("fieldset")).to_have_count(12)
    expect(exam.get_by_role("button", name="Show hint")).to_have_count(0)
    expect(exam.get_by_text("Solutions and marking")).to_have_count(0)
    item = exam.locator("fieldset").first
    prompt = item.locator("legend").inner_text()
    mw, kv, factor, resistance = map(float, re.findall(r"\d+(?:\.\d+)?", prompt)[:4])
    kw = ((mw * 1000) / (kv * factor)) ** 2 * resistance / 1000
    fill_number(item, round(kw, 1), "kW")
    page.reload()
    expect(item.locator("legend")).to_have_text(prompt)
    expect(item.get_by_label("Value", exact=True)).to_have_value(str(round(kw, 1)))
    page.get_by_role("button", name="Submit exam", exact=True).click()
    expect(exam.get_by_role("status")).to_contain_text("11 of 12")
    page.get_by_role("button", name="Keep working").click()
    expect(page.get_by_role("button", name="Submit exam", exact=True)).to_be_focused()
    page.get_by_role("button", name="Submit exam", exact=True).click()
    page.get_by_role("button", name="Submit and see results").click()
    expect(exam.get_by_role("heading", name="Exam submitted · 3/27 marks")).to_be_focused()
    exam.get_by_text("Transmission losses · 3/3 marks", exact=True).click()
    expect(exam.get_by_text("Your response · " + str(round(kw, 1)) + " kW", exact=True)).to_be_visible()
    page.reload()
    page.get_by_role("button", name="Review last mock exam").click()
    expect(exam.get_by_role("heading", name="Exam submitted · 3/27 marks")).to_be_visible()
    assert page.evaluate("Object.keys(localStorage).filter(k => k.startsWith('ea-v2:evidence:')).length") == 1
    page.get_by_role("button", name="Start new mock exam").click()
    expect(page.get_by_role("button", name="Review last mock exam")).to_be_hidden()
    expect(page.get_by_role("timer")).to_be_visible()


def test_exam_expiry_while_practising(page, base):
    page.clock.install()
    open_study(page, base)
    page.get_by_role("button", name="Start mock exam", exact=True).click()
    page.goto(base + "power-systems/practice.html#practice-swing")
    page.reload()
    expect(page.get_by_role("heading", name="The swing equation practice")).to_be_visible()
    page.clock.fast_forward(25 * 60 * 1000 + 500)
    expect(page.get_by_role("heading", name="The swing equation practice")).to_be_visible()
    expect(page.get_by_role("heading", name="Time expired · 0/27 marks")).to_be_hidden()
    page.get_by_role("button", name="Review last mock exam").click()
    expect(page.get_by_role("heading", name="Time expired · 0/27 marks")).to_be_visible()
    expect(page.get_by_role("timer")).to_have_count(0)


def test_v2_navigation_glossary_and_mobile(page, base):
    for path in ["", "power-systems/lecture-01.html", "power-systems/practice.html", "power-systems/glossary.html"]:
        assert page.goto(base + path).ok
        if path.endswith("practice.html"):
            page.get_by_role("button", name="Start cumulative quiz").click()
        if path.endswith("glossary.html"):
            expect(page.locator("#line-voltage + dd mjx-container")).to_be_visible(timeout=30000)
        for width in [320, 390, 768, 1280]:
            page.set_viewport_size({"width": width, "height": 840})
            assert page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 2, (path, width)
        page.locator("#theme").click()
        assert page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 2

    visit(page, base, 1)
    for link in page.locator("#connections a").all():
        url, anchor = urldefrag(link.evaluate("(element) => element.href"))
        assert page.request.get(url).ok
        if anchor:
            page.goto(url + "#" + anchor)
            assert page.locator("#" + anchor).count() == 1
            page.goto(base + "power-systems/lecture-01.html")


@pytest.mark.parametrize("week", [2, 3, 4])
def test_v2_lesson_guided_practice_and_progressive_worked_steps(page, base, week):
    visit(page, base, week)
    wait_for_lesson_layout(page)
    practice = page.locator("[data-power-practice]")
    expect(practice.locator("fieldset")).to_have_count(2)
    first = practice.locator("fieldset").first
    first.get_by_role("radio").first.check()
    first.get_by_role("button", name="Check answer").click()
    expect(first.get_by_role("status")).not_to_be_empty()
    worked = page.locator("details[data-worked-steps]").first
    worked.locator("summary").click()
    steps = worked.locator("[data-worked-step]")
    expect(steps).not_to_be_empty()
    expect(worked.locator("[data-worked-step]:visible")).to_have_count(0)
    worked.get_by_role("button", name=re.compile("Reveal step")).click()
    expect(worked.locator("[data-worked-step]:visible")).to_have_count(1)
    worked.get_by_role("button", name="Hide all steps").click()
    expect(worked.locator("[data-worked-step]:visible")).to_have_count(0)
    guided = page.locator("[data-guided-sequence]")
    prediction = guided.locator("[data-prediction]")
    next_step = guided.locator("[data-next]")
    expect(next_step).to_be_disabled()
    prediction.select_option(index=1)
    expect(next_step).to_be_enabled()
    next_step.click()
    next_step.click()
    guided.locator("[data-previous]").click()
    guided.locator("[data-reset]").click()
    expect(prediction).to_have_value("")
    expect(next_step).to_be_disabled()
