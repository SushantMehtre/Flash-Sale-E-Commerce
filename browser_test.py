"""Run from this folder with Playwright and Chrome installed."""
import sys, subprocess, tempfile, shutil, time
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as folder, sync_playwright() as p:
    shutil.copy("server.py",folder)
    shutil.copytree("frontend",folder+"/frontend")
    port=15172
    proc=subprocess.Popen([sys.executable,"server.py"],cwd=folder,env={"APP_TEST_MODE":"1","PORT":str(port),"SystemRoot":__import__("os").getenv("SystemRoot","")},stderr=subprocess.DEVNULL)
    try:
        browser=p.chromium.launch(channel="chrome")
        page=browser.new_page(viewport={"width":1360,"height":940})
        page.set_default_timeout(6000)
        time.sleep(1)
        page.goto("http://127.0.0.1:"+str(port))
        page.locator(".action").first.wait_for()
        page.screenshot(path="preview.png",full_page=True)
        page.wait_for_function("Array.from(document.images).every(i=>i.complete && i.naturalWidth>0)")
        assert page.locator('img').count()==8
        unique=set()
        for idx in range(1,4):
            page.get_by_label('Slide '+str(idx),exact=True).click()
            page.wait_for_function("Array.from(document.images).every(i=>i.complete && i.naturalWidth>0)")
            unique.update(page.locator('article h3').all_text_contents())
            if idx>1:page.screenshot(path=f'slide-{idx}.png',full_page=True)
        assert len(unique)==24
        page.get_by_label('Slide 1',exact=True).click()
        page.locator('.ask').first.click()
        page.wait_for_function("document.querySelector('#messages p:last-child').innerText.includes('Sony')")
        page.get_by_text("Compare audio",exact=True).click()
        page.wait_for_function("document.querySelector('#messages p:last-child').innerText.includes('JBL')")
        page.get_by_label("Your question").fill("What is good for jogging?")
        page.get_by_text("Send",exact=True).click()
        page.wait_for_function("document.querySelector('#messages p:last-child').innerText.includes('Nike')")
        print(page.locator('#mode').inner_text().encode('ascii','replace'))
        page.locator('#closeGuide').click()
        page.get_by_label("Slide 3",exact=True).click()
        for label in ["Add to cart","Cart · 1","Place demo order"]:
            if label.startswith("Cart"):
                page.get_by_text(label,exact=True).wait_for()
                page.reload()
            page.get_by_text(label,exact=True).first.click()
        page.locator("#result").wait_for()
        print("Browser flow passed")
        browser.close()
    finally:
        proc.terminate()
        proc.wait()

