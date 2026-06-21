from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    p='vpn'
    url=f"https://www.facebook.com/ads/library/?active_status=all&ad_type=all&country=US&q={p}"
    b=pw.chromium.launch()
    c=b.new_context(user_agent=("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36"), viewport={"width":1280,"height":800})
    page=c.new_page()
    page.goto(url)
    page.wait_for_selector("div[role='article']", timeout=15000)
    page.wait_for_timeout(2000)
    cards = page.locator("div[role='article']")
    if cards.count() > 0:
        html = cards.nth(0).inner_html()
        with open('first_card.html','w',encoding='utf-8') as f:
            f.write(html)
        print('wrote first_card.html')
    else:
        print('no cards')
    b.close()
