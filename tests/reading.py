"""Offline reader journeys. Run after npm run build with Playwright and Chrome."""
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright


def journey(page, uri, width):
    page.set_default_timeout(2400)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.goto(uri + '#lesson/slope')

    def button(name):
        return page.get_by_role('button', name=name, exact=True).first

    def shortcut(name):
        if width <= 900:
            button('Toggle chapter list').press('Enter')
        page.locator('.shortcuts').get_by_role('button', name=name, exact=True).click()

    def fits():
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert page.locator('nav').evaluate('nav=>nav.scrollWidth <= nav.clientWidth')

    expect(page.locator('h1')).to_contain_text('steeper')
    button('Toggle chapter list').press('Enter')
    if width <= 900:
        expect(page.locator('.drawer .shelf [aria-current]')).to_be_focused()
        page.keyboard.press('Escape')
        expect(button('Toggle chapter list')).to_be_focused()
    else:
        expect(page.locator('aside')).to_have_count(0)
        button('Toggle chapter list').press('Enter')
        expect(page.locator('.shelf [aria-current]')).to_contain_text('steeper')
    button('Quick review').press('Enter')
    expect(page.locator('dialog .recap')).to_have_count(1)
    page.keyboard.press('Escape')
    button('Find').press('Enter')
    page.locator('dialog .outline summary').first.click()
    page.locator('dialog .outline button').first.click()
    expect(page.get_by_role('heading',name='Read the legend')).to_be_focused()
    button('Back to reading').click()
    expect(page.locator('h1')).to_contain_text('steeper')
    fits()
    term = page.locator('[data-term=run]').first
    term.evaluate("e=>e.scrollIntoView({block:'center'})")
    term.focus()
    y = page.evaluate('scrollY')
    anchor = page.locator('figure').first
    before = anchor.bounding_box()['y']
    term.press('Enter')
    note = page.locator('#definition')
    expect(note).to_be_visible()
    box = note.bounding_box()
    assert 0 <= box['x'] and box['x'] + box['width'] <= width
    assert abs(anchor.bounding_box()['y'] - before) <= 1
    page.keyboard.press('Escape')
    expect(term).to_be_focused()
    assert abs(page.evaluate('scrollY') - y) <= 1

    trail = page.locator('figure').filter(has_text='Where does the trail')
    for label, value in [('First half', '5%'), ('Last half', '15%'), ('Entire trail', '10%')]:
        button(label).press('Enter')
        expect(trail.locator('output b')).to_have_text(value)
        expect(button(label)).to_have_attribute('aria-pressed', 'true')
        fits()

    task = page.locator('[data-question=climb]')
    button('Guided').press('Enter')
    progress = page.locator('.practice-heading')
    expect(progress).to_contain_text('0 of 2 checked')
    assert progress.bounding_box()['y'] >= page.locator('nav').bounding_box()['height']
    title = task.locator('h3')
    expect(title).to_be_in_viewport(ratio=1)
    assert title.bounding_box()['y'] >= page.locator('nav').bounding_box()['height']
    written = page.locator('#task-steeper')
    written.locator('textarea').fill('Compare both climbs over 100 m')
    written.locator('summary').last.press('Enter')
    written.locator('select').select_option('1')
    expect(written.locator('.feedback')).to_contain_text('1 / 2')
    written.get_by_role('button', name='Retry').press('Enter')
    expect(written.locator('textarea')).to_be_focused()
    expect(written.locator('textarea')).to_have_value('Compare both climbs over 100 m')
    expect(written.locator('details[open]')).to_have_count(0)
    written.locator('summary').last.click()
    written.locator('select').select_option('0')
    shortcut('Review')
    page.get_by_role('button', name='Retry · A bigger climb').click()
    expect(written.locator('textarea')).to_be_focused()
    expect(written.locator('textarea')).to_have_value('Compare both climbs over 100 m')
    expect(written.locator('details[open], .feedback')).to_have_count(0)
    expect(progress).to_contain_text('0 of 2 checked')
    task.locator('.flag').click()
    task.get_by_role('button', name='Scratch work').click()
    task.locator('textarea').fill('16 m over 200 m')
    button('Text size').click()
    fits()
    task.locator('textarea').evaluate("e=>e.scrollIntoView({block:'center'})")
    y = page.evaluate('scrollY')
    page.wait_for_timeout(280)
    page.reload()
    expect(task.locator('textarea')).to_have_value('16 m over 200 m')
    expect(task.locator('.flag')).to_have_attribute('aria-pressed', 'true')
    page.wait_for_timeout(150)
    assert abs(page.evaluate('scrollY') - y) <= 2
    shortcut('Contents')
    page.locator('dialog [data-lesson=scale]').click()
    shortcut('Revisit')
    page.locator('dialog button.chapter').filter(has_text='Between two huts').click()
    expect(task.locator('textarea')).to_have_value('16 m over 200 m')
    expect(task).to_be_in_viewport()
    fits()
    shortcut('Contents')
    page.fill('[type=search]', 'paper length')
    expect(page.locator('dialog mark').first).to_be_visible()
    page.keyboard.press('Escape')
    task.locator('textarea').evaluate("e=>e.scrollIntoView({block:'center'})")
    before = task.bounding_box()['y']
    page.wait_for_timeout(280)
    page.reload()
    expect(task).to_be_in_viewport()
    assert abs(task.bounding_box()['y'] - before) <= 2
    assert not errors, errors
    print('PASS reading', width)


with TemporaryDirectory() as tmp, sync_playwright() as api:
    file = Path(tmp) / 'renamed copy.html'
    copyfile('dist/map.html', file)
    browser = api.chromium.launch(channel='chrome', headless=True)
    for width in (1320, 390, 320):
        page = browser.new_page(offline=True, viewport={'width': width, 'height': 810})
        journey(page, file.as_uri(), width)
        page.close()
    browser.close()
