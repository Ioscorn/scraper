from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=False)

    page = browser.new_page()

    page.goto(
        "https://www.facebook.com/ads/library/?active_status=all&ad_type=all&country=US&q=vpn"
    )

    input("Press Enter to close...")

    browser.close()
    