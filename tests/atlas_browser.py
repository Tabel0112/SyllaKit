"""Run python3 tests/atlas.py first. Exercise real content after a file copy."""
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
from playwright.sync_api import expect, sync_playwright


def journey(browser, url, width):
    p = browser.new_page(viewport={'width': width, 'height': 800}, offline=True)
    p.set_default_timeout(2800)
    errors = []
    p.on('pageerror', lambda error: errors.append(str(error)))
    p.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    p.goto(url + '#lesson/crossing')
    q = p.locator

    def fit():
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert q('nav').bounding_box()['y'] == 0

    def shelf():
        if width <= 900:
            q('nav .menu').press('Enter')
        expect(q('.book-title strong')).to_have_text('MAP101')
        assert q('.shelf button').count() == 14

    shelf()
    if width <= 900:
        p.keyboard.press('Escape')
    expect(q('figure svg path')).to_have_count(3)
    expect(q('table tbody tr').last).to_contain_text('100 m')
    expect(q('pre')).to_contain_text('return (east**2')
    expect(q('.katex-display')).to_have_count(2)
    assert q('table').evaluate('e=>e.parentNode.scrollWidth<=e.parentNode.clientWidth')
    fit()
    q('.tabs .quick').press('Enter')
    expect(q('dialog')).to_contain_text('denominator')
    p.keyboard.press('Escape')
    expect(q('.quick')).to_be_focused()
    q('.tabs button').filter(has_text='Guided').click()
    expect(q('#task-diagonal')).to_be_in_viewport()
    assert not q('details[open]').count()
    q('#task-diagonal input[name=answer]').fill('70')
    q('#task-diagonal input[name=answer]').press('Enter')
    expect(q('#task-diagonal .feedback')).to_contain_text('0 / 1')
    q('nav .find').click()
    q('dialog input[type=search]').fill('Hold the drawing fixed')
    q('dialog button.chapter').first.click()
    expect(q('h2').filter(has_text='Hold the drawing')).to_be_in_viewport()
    assert q('h2').filter(has_text='Hold the drawing').bounding_box()['y'] >= q('nav').bounding_box()['height']-1
    slider = q('figure input')
    slider.press('End')
    expect(q('figure output')).to_contain_text('120 metres')
    assert q('figure rect').get_attribute('width') == '288'
    slider.press('Home')
    expect(q('figure output')).to_contain_text('30 metres')
    assert q('figure rect').get_attribute('width') == '72'
    q('nav .find').click()
    q('dialog input[type=search]').fill('Station 12')
    q('dialog button.chapter').first.click()
    expect(q('h1')).to_contain_text('Station 12')
    q('nav .back').click()
    expect(q('h2').filter(has_text='Hold the drawing')).to_be_in_viewport()
    expect(slider).to_have_value('1000')
    expect(q('figure output')).to_contain_text('30 metres')
    q('nav .back').click()
    expect(q('#task-diagonal')).to_be_in_viewport()
    expect(q('#task-diagonal input[name=answer]')).to_have_value('70')
    q('.tabs button').filter(has_text='Solo').click()
    q('dialog button.chapter').filter(has_text='Check the sign').click()
    expect(q('#task-justify')).to_be_in_viewport()
    q('#task-justify textarea').fill('12 + 5')
    q('#task-justify summary').last.click()
    expect(q('#task-justify details[open]')).to_contain_text('corrected sign')
    fit()
    shelf()
    q('.shelf button').last.click()
    expect(q('h1')).to_contain_text('Station 12')
    fit()
    shelf()
    q('.shelf button').nth(1).click()
    expect(q('h1')).to_contain_text('steady')
    q('figure').first.get_by_text('Last half', exact=True).click()
    expect(q('figure output').first).to_contain_text('15%')
    sliders = q('figure').last.locator('input')
    sliders.first.press('Home')
    sliders.last.press('End')
    expect(q('figure output').last).to_contain_text('200%')
    expect(q('figure').last.locator('svg path').last).to_have_attribute('d','M50 20V90')
    fit()
    assert not errors, errors
    print('PASS atlas', width)
    p.close()


with TemporaryDirectory() as folder, sync_playwright() as pw:
    url = copyfile('dist/atlas.html', Path(folder)/'field notes.html').as_uri()
    browser = pw.chromium.launch(channel='chrome', headless=True)
    for width in (1320, 390, 320):
        journey(browser, url, width)
    browser.close()
