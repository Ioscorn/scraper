from playwright.sync_api import sync_playwright

p = 'vpn'
url = f"https://www.facebook.com/ads/library/?active_status=all&ad_type=all&country=US&q={p}"

with sync_playwright() as pw:
    b = pw.chromium.launch()
    c = b.new_context(user_agent=("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36"), viewport={"width": 1280, "height": 800})
    page = c.new_page()
    page.goto(url)
    page.wait_for_timeout(7000)
    page.screenshot(path='ads_library_debug.png', full_page=True)
    print('screenshot saved')
    b.close()
