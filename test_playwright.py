from playwright.sync_api import sync_playwright

print("DEBUG: script start")
with sync_playwright() as p:
    print("DEBUG: got playwright")
    browser = p.chromium.launch(headless=False)
    print("DEBUG: launched browser")
    page = browser.new_page()

    print("DEBUG: before goto")
    page.goto("https://example.com")
    print("DEBUG: after goto")

    print("TITLE:", page.title())
    input("DEBUG: press Enter to close browser...\n")

    browser.close()