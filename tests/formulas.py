"""Check rendered radical geometry, including a hidden solution, in offline Chrome."""
from pathlib import Path
from shutil import copytree
from subprocess import run
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

with TemporaryDirectory() as tmp, sync_playwright() as engine:
    folder = Path(tmp) / "course"
    copytree("examples/map", folder)
    source = folder / "scale.md"
    text = source.read_text(encoding="utf8")
    formulas = r"""
Standardize by dividing by the standard deviation $k=0.5/\sqrt{1/18}$.

$$\sqrt{\frac{1}{18}}=\frac{1}{3\sqrt{2}}$$

| Quantity | Formula |
| --- | --- |
| Standard deviation | $\sqrt{(x_1-\bar x)^2+(x_2-\bar x)^2+(x_3-\bar x)^2}/\sqrt{3}$ |

"""
    source.write_text(text.replace("## Read the legend", formulas + "## Read the legend")
                      .replace("::solution", r"""::solution
A diagonal check gives $\sqrt{60^2+80^2}=100$.

""", 1), encoding="utf8")
    guide = folder / "offline.html"
    run(["npm", "run", "build", "--", folder, guide], check=True)
    browser = engine.chromium.launch(channel="chrome", headless=True)
    for width in (360, 1280):
        page = browser.new_page(viewport={"width": width, "height": 850}, offline=True)
        page.set_default_timeout(4000)
        page.goto(guide.as_uri())
        page.locator('[data-question="outward"]').get_by_text('Solution', exact=True).click()
        page.evaluate("document.fonts.ready")
        roots = page.locator(".prose .sqrt svg")
        assert roots.count() >= 6
        for root in roots.all():
            # KaTeX clips a wide SVG to its parent. A blanket height:auto shrinks
            # that SVG to a fraction of a pixel while the page still fits perfectly.
            assert root.evaluate("""el => {
                const rect = el.getBoundingClientRect()
                return rect.height >= 0.8 * el.parentElement.getBoundingClientRect().height
                    && rect.height > 8 && rect.width > 0
            }"""), (width, root.bounding_box())
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        table = page.locator(".comparison").first
        if width == 360:
            assert table.evaluate("el => {el.scrollLeft = el.scrollWidth; return el.scrollLeft > 0}")
        page.close()
    browser.close()
    print("Offline math in prose, display, table and solution passed at 360 and 1280 px.")
