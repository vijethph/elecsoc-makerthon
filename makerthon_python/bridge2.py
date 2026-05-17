"""
Run locally: serves the website, connects to Arduino serial, streams serial to the page.
- HTTP on 8000, WebSocket on 8765.
- Set SERIAL_PORT below to your Arduino's port (e.g. COM3, COM15, /dev/ttyUSB0).
"""
import os
import sys
import time
import threading
import argparse 
import webbrowser
import http.server
import socketserver
from pathlib import Path

# Add this directory so serial_logic2 can be imported
sys.path.insert(0, str(Path(__file__).resolve().parent))

# Require websockets so we fail fast with a clear fix (same Python as this script)
try:
    import websockets
except ImportError:
    print("Missing 'websockets'. Install it for this Python:")
    print("  ", sys.executable, "-m pip install websockets")
    sys.exit(1)

import serial_logic2 as sl

HTTP_PORT = 8000
WS_PORT = 8765
HOST = "127.0.0.1"
URL = f"http://{HOST}:{HTTP_PORT}"

# Change this to your Arduino's port (e.g. "COM3", "COM15", "/dev/ttyUSB0")
SERIAL_PORT = "COM17"
SERIAL_BAUD = 115200


def serial_reader_thread():
    """Read serial lines, broadcast raw line and parsed channel updates."""
    while True:
        if sl._ser is None:
            time.sleep(0.5)
            continue
        line = sl.get_serial()
        if line:
            print(line)
            sl.broadcast_serial_json({"serial": line})
            parsed = sl.parse_line(line)
            if parsed:
                direction, channel, value = parsed
                sl.update_state(direction, channel, value)
                sl.broadcast_serial_json({"channels": sl.get_channels_json_formatted()})
        else:
            time.sleep(0.02)


def main():
    directory = Path(__file__).resolve().parent
    os.chdir(directory)

    # WebSocket server (for browser)
    sl.run_serial_websocket(host=HOST, port=WS_PORT)

    # Serial connection
    if sl.connect(SERIAL_PORT, SERIAL_BAUD):
        print(f"Serial: {SERIAL_PORT} @ {SERIAL_BAUD}")
        t = threading.Thread(target=serial_reader_thread, daemon=True)
        t.start()
    else:
        print(f"Could not open {SERIAL_PORT}. Change SERIAL_PORT in this file and try again.")

    # HTTP server
    handler = http.server.SimpleHTTPRequestHandler
    with socketserver.TCPServer((HOST, HTTP_PORT), handler) as httpd:
        print(f"Serving at {URL}")
        webbrowser.open(URL)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nStopped.")


if __name__ == "__main__":
    main()
