"""Run after npm run build. Requires Playwright for Python and Google Chrome."""
from pathlib import Path
from tempfile import TemporaryDirectory
from shutil import copyfile
from playwright.sync_api import sync_playwright, expect

def test(tab, url, width, blocked):
    issues=[]
    tab.on('pageerror',lambda err: issues.append(str(err)))
    tab.on('request',lambda req: issues.append(req.url[:80]) if req.url.startswith('http') else None)
    tab.set_default_timeout(3500)
    if blocked:
        tab.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('unavailable')}})")
    tab.goto(url)
    tab.locator('h1').first.wait_for()
    license_text = tab.locator('#syllakit-license').evaluate('el => el.content.textContent')
    assert license_text == Path('LICENSE').read_text(encoding='utf-8')
    notices = tab.locator('#third-party-notices').evaluate('el => el.content.textContent')
    for package in ('react', 'react-dom', 'scheduler', 'katex'):
        assert (Path('node_modules') / package / 'LICENSE').read_text(encoding='utf-8') in notices
    tab.evaluate("document.fonts.ready")
    assert tab.evaluate('document.documentElement.scrollWidth<=innerWidth')
    term=tab.locator('[data-term]').first
    term.focus()
    tab.keyboard.press('Enter')
    expect(tab.locator('#definition')).to_be_visible()
    tab.keyboard.press('Escape')
    expect(term).to_be_focused()
    expect(tab.locator('#definition')).to_have_count(0)
    slider=tab.locator('input[type=range]').first
    slider.focus()
    for key, expected in [('Home',30),('ArrowRight',45),('End',120)]:
        tab.keyboard.press(key)
        expect(tab.locator('figure output').first).to_contain_text(str(expected)+' metres')
    q=tab.locator('[data-question="outward"]')
    assert q.locator('details[open]').count()==0
    q.locator('textarea').fill('4 cm times 25 m per cm')
    q.locator('[name=answer]').fill('25')
    q.get_by_text('Check answer',exact=True).click()
    expect(q.locator('.feedback')).to_contain_text('0 /')
    expect(q.locator('.reason')).to_contain_text('four lengths')
    assert q.locator('details[open]').count()==0
    q.get_by_text('Retry',exact=True).click()
    q.locator('[name=answer]').fill('100')
    q.locator('[name=answer]').press('Enter')
    expect(q.locator('.feedback')).to_contain_text('Correct')
    if not blocked:
        tab.reload()
        expect(q.locator('.feedback')).to_contain_text('Correct')
    else:
        expect(tab.get_by_text('Storage unavailable',exact=False)).to_be_visible()
    q.locator('summary').last.click()
    assert tab.evaluate('document.documentElement.scrollWidth<=innerWidth')
    if width <= 900:
        tab.get_by_role('button',name='Toggle chapter list').click()
    tab.get_by_role('button',name='Timed check',exact=True).first.click()
    tab.click('#start')
    assert tab.locator('#exam summary').count()==0
    tab.fill('#exam textarea','3 cm then 1.5 cm')
    tab.check('#exam input[value="1"]')
    if not blocked:
        tab.reload()
        expect(tab.locator('#exam textarea')).to_have_value('3 cm then 1.5 cm')
    tab.click('#finish')
    tab.locator('[data-question="compare"] summary').click()
    tab.select_option('select','3')
    expect(tab.locator('#exam')).to_contain_text('4 / 4')
    assert not issues,issues
    print('PASS',width,'storage blocked' if blocked else 'persistent')
with TemporaryDirectory() as tmp, sync_playwright() as api:
    file=Path(tmp)/'a different name.html'
    copyfile('dist/map.html',file)
    browser=api.chromium.launch(channel='chrome',headless=True)
    for w,denied in [(1220,False),(360,True),(390,False)]:
        page=browser.new_page(offline=True,viewport={'width':w,'height':830},reduced_motion='reduce')
        test(page,file.as_uri(),w,denied)
        page.close()
    browser.close()
