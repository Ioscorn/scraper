import os
import json
import csv
import uuid
import queue
import threading
from datetime import datetime
from flask import Flask, request, jsonify, Response, send_from_directory, render_template

# Import the scrape function from our modified scraper module
from scrape_meta_ads import scrape

app = Flask(
    __name__,
    static_folder="static",
    template_folder="templates"
)

SCRAPES_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "scrapes")
HISTORY_FILE = os.path.join(SCRAPES_DIR, "history.json")

# Ensure scrapes directory exists
os.makedirs(SCRAPES_DIR, exist_ok=True)

def load_history():
    if not os.path.exists(HISTORY_FILE):
        return []
    try:
        with open(HISTORY_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []

def save_history(history):
    try:
        with open(HISTORY_FILE, "w", encoding="utf-8") as f:
            json.dump(history, f, indent=2)
    except Exception as e:
        print(f"Error saving history: {e}")

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/history", methods=["GET"])
def get_history():
    history = load_history()
    # Sort history by timestamp descending
    history.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
    return jsonify(history)

@app.route("/api/history/<run_id>", methods=["GET"])
def get_past_results(run_id):
    history = load_history()
    run = next((r for r in history if r["id"] == run_id), None)
    if not run:
        return jsonify({"error": "Run not found"}), 404
    
    csv_path = os.path.join(SCRAPES_DIR, run["filename"])
    if not os.path.exists(csv_path):
        return jsonify({"error": "Results CSV file not found on disk"}), 404
        
    names = []
    try:
        with open(csv_path, "r", encoding="utf-8") as f:
            reader = csv.reader(f)
            header = next(reader, None)  # skip header
            for row in reader:
                if row:
                    names.append(row[0])
    except Exception as e:
        return jsonify({"error": f"Failed to read results: {str(e)}"}), 500
        
    return jsonify({
        "metadata": run,
        "results": names
    })

@app.route("/api/download/<run_id>", methods=["GET"])
def download_results(run_id):
    history = load_history()
    run = next((r for r in history if r["id"] == run_id), None)
    if not run:
        return jsonify({"error": "Run not found"}), 404
    
    filename = run["filename"]
    return send_from_directory(SCRAPES_DIR, filename, as_attachment=True, download_name=f"meta_ads_{run['query']}_{run_id[:8]}.csv")

@app.route("/api/scrape")
def run_scrape_endpoint():
    query = request.args.get("query", "").strip()
    country = request.args.get("country", "US").strip().upper()
    try:
        pages = int(request.args.get("pages", 3))
    except ValueError:
        pages = 3
    headless = request.args.get("headless", "true").lower() == "true"

    if not query:
        return jsonify({"error": "Query parameter 'query' is required"}), 400

    def event_stream():
        msg_queue = queue.Queue()
        run_id = str(uuid.uuid4())
        filename = f"scrape_{run_id}.csv"
        csv_filepath = os.path.join(SCRAPES_DIR, filename)

        # Scraper worker function
        def worker():
            try:
                msg_queue.put({"type": "log", "message": f"Starting search for '{query}' in {country}..."})
                
                # Callback to queue messages
                def callback(msg):
                    msg_queue.put({"type": "log", "message": msg})

                names = scrape(
                    query=query,
                    country=country,
                    headless=headless,
                    max_pages=pages,
                    progress_callback=callback
                )

                if names:
                    # Save results to CSV file
                    with open(csv_filepath, "w", newline="", encoding="utf-8") as f:
                        writer = csv.writer(f)
                        writer.writerow(["name"])
                        for name in names:
                            writer.writerow([name])
                    
                    # Save to history index
                    run_metadata = {
                        "id": run_id,
                        "query": query,
                        "country": country,
                        "pages": pages,
                        "timestamp": datetime.now().isoformat(),
                        "results_count": len(names),
                        "filename": filename
                    }
                    history = load_history()
                    history.append(run_metadata)
                    save_history(history)

                    msg_queue.put({
                        "type": "complete",
                        "run_id": run_id,
                        "results": names,
                        "count": len(names)
                    })
                else:
                    msg_queue.put({
                        "type": "complete",
                        "run_id": run_id,
                        "results": [],
                        "count": 0,
                        "message": "No names found."
                    })
            except Exception as e:
                import traceback
                traceback.print_exc()
                msg_queue.put({"type": "error", "message": f"Scraper error: {str(e)}"})

        # Start scraping in background thread
        thread = threading.Thread(target=worker)
        thread.start()

        # Stream logs back to frontend via SSE
        while thread.is_alive() or not msg_queue.empty():
            try:
                # Poll the queue for new messages
                event = msg_queue.get(timeout=0.5)
                yield f"data: {json.dumps(event)}\n\n"
            except queue.Empty:
                # Yield keep-alive comment to prevent timeouts
                yield ": keepalive\n\n"
            except Exception as e:
                yield f"data: {json.dumps({'type': 'error', 'message': f'Stream error: {str(e)}'})}\n\n"
                break

    return Response(event_stream(), mimetype="text/event-stream")

if __name__ == "__main__":
    print("Starting Meta Ads Scraper server on http://127.0.0.1:5000...")
    app.run(debug=True, host="127.0.0.1", port=5000)
