import re
from bs4 import BeautifulSoup

def main():
    print("Reading page_debug.html...")
    with open("page_debug.html", "r", encoding="utf-8") as f:
        html = f.read()

    soup = BeautifulSoup(html, "html.parser")
    print("Parsing completed.")

    # Count classes
    print("Counting selector matches:")
    cards_original = soup.find_all("div", role="article")
    print(f"div[role='article']: {len(cards_original)} matches")
    
    cards_new = soup.find_all("div", class_="_8nqp")
    print(f"div._8nqp: {len(cards_new)} matches")
    
    # Also inspect one _8nqp card content to see if we can get text
    if cards_new:
        print("\n--- First Card text sample ---")
        print(cards_new[0].get_text(separator=" | ")[:400])

if __name__ == "__main__":
    main()
