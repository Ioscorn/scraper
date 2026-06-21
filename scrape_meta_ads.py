from playwright.sync_api import sync_playwright
import argparse
import csv
import time
import re


def scrape(query, country="US", headless=True, max_pages=3, delay_ms=2000, progress_callback=None):
    url = (
        "https://www.facebook.com/ads/library/?active_status=all&ad_type=all"
        f"&country={country}&q={query}"
    )
    names = []
    seen = set()

    def log(msg):
        print(msg)
        if progress_callback:
            try:
                progress_callback(msg)
            except Exception:
                pass

    def plausible_name(s: str) -> bool:
        s = s.strip()
        if not s:
            return False
        if len(s) < 2 or len(s) > 120:
            return False
        low = s.lower()
        # filter out common non-name tokens
        blacklist = ["sponsored", "see more", "ad", "ads library", "facebook", "like", "share"]
        if any(tok in low for tok in blacklist):
            return False
        # filter urls
        if "http" in low or ".com" in low or ".io" in low:
            return False
        # filter lines with many digits or punctuation
        letters = sum(c.isalpha() for c in s)
        if letters < 2:
            return False
        return True

    log(f"Launching Playwright Chromium browser (headless={headless})...")
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=headless)
        # create a context with a desktop-like UA and viewport to reduce mobile redirects
        context = browser.new_context(user_agent=(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
            " (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36"
        ), viewport={"width": 1280, "height": 800})
        page = context.new_page()
        
        log(f"Navigating to Meta Ads Library: {url}")
        page.goto(url)
        # try to accept cookie / consent dialogs if present
        try:
            btn = page.locator("button", has_text="Accept")
            if btn.count() > 0:
                log("Accepting cookies/consent dialog...")
                btn.first.click(timeout=2000)
        except Exception:
            pass
        try:
            log("Waiting for ad results to load...")
            page.wait_for_selector("div[role='article'], div._8nqp, div._8nsi", timeout=10000)
        except Exception:
            # no results found or slow load
            log("Timeout waiting for ad cards. The page might be empty or loading slowly.")
            pass
        page.wait_for_timeout(delay_ms)

        # try to extract server-rendered JSON embedded in the page HTML (fast and reliable)
        try:
            log("Extracting server-rendered JSON from page metadata...")
            content = page.content()
            # find page_name occurrences in the SSR JSON
            matches = re.findall(r'"page_name"\s*:\s*"([^"]+)"', content)
            ssr_count = 0
            for m in matches:
                name = m.strip()
                if name and name not in seen:
                    seen.add(name)
                    names.append(name)
                    ssr_count += 1
            if ssr_count > 0:
                log(f"Extracted {ssr_count} advertiser names from background page metadata.")
        except Exception:
            pass

        for page_idx in range(max_pages):
            page_num = page_idx + 1
            log(f"Scanning page/scroll {page_num} of {max_pages}...")
            # also attempt to collect new SSR data after scrolling
            try:
                content = page.content()
                matches = re.findall(r'"page_name"\s*:\s*"([^"]+)"', content)
                ssr_count = 0
                for m in matches:
                    name = m.strip()
                    if name and name not in seen:
                        seen.add(name)
                        names.append(name)
                        ssr_count += 1
                if ssr_count > 0:
                    log(f"Extracted {ssr_count} additional names from page metadata scroll.")
            except Exception:
                pass
            
            cards = page.locator("div[role='article'], div._8nqp, div._8nsi")
            try:
                count = cards.count()
                log(f"Found {count} ad card elements on page. Parsing names...")
            except Exception:
                count = 0

            card_added_count = 0
            for i in range(count):
                card = cards.nth(i)
                # collect text lines and anchor texts inside the card
                try:
                    inner = card.inner_text()
                except Exception:
                    inner = ""
                lines = [ln.strip() for ln in inner.splitlines() if ln.strip()]
                anchors = []
                try:
                    a_count = card.locator("a").count()
                    for j in range(min(a_count, 6)):
                        try:
                            at = card.locator("a").nth(j).inner_text().strip()
                            if at:
                                anchors.append(at)
                        except Exception:
                            continue
                except Exception:
                    anchors = []

                candidates = anchors + lines
                chosen = None
                for c in candidates:
                    if plausible_name(c):
                        chosen = c
                        break

                if chosen and chosen not in seen:
                    seen.add(chosen)
                    names.append(chosen)
                    card_added_count += 1

            log(f"Extracted {card_added_count} new advertiser names from ad cards.")
            log(f"Total unique names scraped so far: {len(names)}")

            # scroll a bit and wait for more content to load
            if page_num < max_pages:
                log(f"Scrolling down to trigger next lazy-load...")
                page.evaluate("window.scrollBy(0, document.body.scrollHeight)")
                page.wait_for_timeout(delay_ms)

        log("Closing browser context...")
        browser.close()

    log(f"Scrape completed. Found a total of {len(names)} unique names.")
    return names


def main():
    parser = argparse.ArgumentParser(description="Scrape app/ad names from Meta Ads Library")
    parser.add_argument("query", help="Search query or category to search for (e.g. 'vpn')")
    parser.add_argument("--country", default="US", help="Country code for Ads Library (default: US)")
    parser.add_argument("--pages", type=int, default=3, help="Number of scroll/pages to load")
    parser.add_argument("--headless", action="store_true", help="Run browser headless")
    parser.add_argument("--out", default="results.csv", help="CSV output filename")

    args = parser.parse_args()

    names = scrape(args.query, country=args.country, headless=args.headless, max_pages=args.pages)

    if names:
        with open(args.out, "w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(["name"])
            for n in names:
                writer.writerow([n])
        print(f"Wrote {len(names)} names to {args.out}")
    else:
        print("No names found. Try increasing --pages or changing the query.")


if __name__ == "__main__":
    main()
