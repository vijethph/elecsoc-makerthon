"""
Serial logic for web-based UI. Parses lines like "INPUT, A, 225" or "OUTPUT, B, 100".
Maintains 16 channels A–P, broadcasts JSON over WebSocket (same format).
"""
import logging
import serial
import json
import threading
import asyncio
import webbrowser
import time
from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

_ser = None
_ws_loop = None
_ws_clients = set()
_CHANNELS = "ABCDEFGHIJKLMNOP"  # 16 channels A-P
# state[channel] = {"direction": "INPUT"|"OUTPUT", "value": 0-255}
_state = {c: {"direction": "INPUT", "value": 0} for c in _CHANNELS}


def connect(port, baud=9600):
    """Open serial connection. Returns True on success, False on failure."""
    global _ser
    try:
        _ser = serial.Serial(port, baud)
        return True
    except Exception:
        return False


def get_serial():
    """Read one line from serial. Returns decoded string, or None if not connected."""
    if _ser is None:
        return None
    try:
        line = _ser.readline().decode("utf-8", errors="ignore").strip()
        return line if line else None
    except Exception:
        return None


def write_serial(text):
    """Write text to serial (adds newline if missing). Safe to call from any thread. No-op if not connected."""
    if _ser is None:
        return False
    try:
        s = text if isinstance(text, bytes) else (text + "\n" if not text.endswith("\n") else text)
        if not isinstance(s, bytes):
            s = s.encode("utf-8", errors="replace")
        _ser.write(s)
        _ser.flush()
        return True
    except Exception:
        return False


def parse_line(line):
    """
    Parse "INPUT, A, 225" or "OUTPUT, B, 100".
    Returns (direction, channel, value) or None. channel in A..P, value 0-255.
    """
    if not line or not line.strip():
        return None
    parts = [p.strip() for p in line.split(",")]
    if len(parts) < 3:
        return None
    direction = parts[0].upper()
    if direction not in ("INPUT", "OUTPUT"):
        return None
    channel = parts[1].upper()
    if channel not in _CHANNELS:
        return None
    try:
        value = int(float(parts[2]))
        value = max(0, min(255, value))
    except (ValueError, TypeError):
        return None
    return (direction, channel, value)


def update_state(direction, channel, value):
    """Update in-memory state for one channel."""
    global _state
    if channel in _state:
        _state[channel]["direction"] = direction
        _state[channel]["value"] = value


def get_channels_json():
    """Return current channel values as dict for JSON/WebSocket: { "A": 225, "B": 0, ... }."""
    return {c: _state[c]["value"] for c in _CHANNELS}


def get_channels_json_formatted():
    """Return channels as list of { Channel, Type, Value } for WebSocket."""
    return [
        {
            "Channel": c,
            "Type": "Input" if _state[c]["direction"] == "INPUT" else "Output",
            "Value": _state[c]["value"],
        }
        for c in _CHANNELS
    ]


def get_full_state_json():
    """Return full state (direction + value per channel) for optional use."""
    return {
        c: {"direction": _state[c]["direction"], "value": _state[c]["value"]}
        for c in _CHANNELS
    }


# --- WebSocket (same host/port as before: 127.0.0.1:8765) ---

def _write_serial_sync(text):
    """Blocking write for use in executor. Writes to serial and echoes to console as pure output."""
    write_serial(text)
    if text:
        print(text, end="")


def _apply_channels_state(channels):
    """Update internal state from a channels list (from another program)."""
    global _state
    if not isinstance(channels, list):
        return
    for item in channels:
        if not isinstance(item, dict):
            continue
        ch = item.get("Channel")
        if ch not in _CHANNELS:
            continue
        typ = item.get("Type", "").strip()
        direction = "INPUT" if typ.lower() == "input" else "OUTPUT"
        try:
            val = int(item.get("Value", 0))
            val = max(0, min(255, val))
        except (TypeError, ValueError):
            continue
        _state[ch] = {"direction": direction, "value": val}


def _send_output_channels_to_serial(channels):
    """Write each Output channel from the list to Arduino serial (OUTPUT,Channel,Value)."""
    if not isinstance(channels, list):
        return
    for item in channels:
        if not isinstance(item, dict):
            continue
        if str(item.get("Type", "")).strip().lower() != "output":
            continue
        ch = item.get("Channel")
        if ch not in _CHANNELS:
            continue
        try:
            val = int(item.get("Value", 0))
            val = max(0, min(255, val))
        except (TypeError, ValueError):
            continue
        line = f"OUTPUT,{ch},{val}\n"
        write_serial(line)
        print(line, end="")


async def _ws_handler(websocket):
    """
    Handle messages from any client (browser or another program).
    - JSON with "channels" key: update internal state and broadcast to all clients (no serial).
    - Anything else: write straight to Arduino serial (same as terminal input).
    """
    _ws_clients.add(websocket)
    try:
        async for raw in websocket:
            try:
                text = raw.decode("utf-8", errors="replace") if isinstance(raw, bytes) else raw
                if text is None:
                    continue
                # Check for channel-update JSON from another program
                try:
                    data = json.loads(text)
                    if isinstance(data, dict) and "channels" in data:
                        channels = data["channels"]
                        _apply_channels_state(channels)
                        await _broadcast_msg(text)
                        # Send output channel updates to Arduino so it can set outputs and echo back
                        loop = asyncio.get_running_loop()
                        await loop.run_in_executor(None, _send_output_channels_to_serial, channels)
                        continue
                except (json.JSONDecodeError, TypeError):
                    pass
                # Plain text or other JSON: send to Arduino serial
                loop = asyncio.get_running_loop()
                await loop.run_in_executor(None, _write_serial_sync, text)
            except Exception:
                pass
    except Exception:
        pass
    finally:
        _ws_clients.discard(websocket)


async def _broadcast_msg(msg):
    for ws in list(_ws_clients):
        try:
            await ws.send(msg)
        except Exception:
            pass


def run_serial_websocket(host="127.0.0.1", port=8765):
    """Start WebSocket server. Use broadcast_serial_json(data) to push JSON to clients."""
    try:
        import websockets
    except ImportError:
        raise ImportError("websockets required: pip install websockets")

    # Avoid noisy tracebacks when something connects without a WebSocket handshake (e.g. browser opening the port)
    logging.getLogger("websockets").setLevel(logging.CRITICAL)

    global _ws_loop

    async def _run_server():
        """Create server only after the event loop is running (required by websockets 12+)."""
        async with websockets.serve(_ws_handler, host, port) as server:
            await asyncio.Future()  # run forever

    def run_server():
        global _ws_loop
        _ws_loop = asyncio.new_event_loop()
        asyncio.set_event_loop(_ws_loop)
        _ws_loop.run_until_complete(_run_server())

    t = threading.Thread(target=run_server, daemon=True)
    t.start()
    time.sleep(0.2)


def broadcast_serial_json(data):
    """Send a dict as JSON to all connected WebSocket clients. Safe to call from any thread."""
    if not _ws_loop:
        return
    msg = json.dumps(data)
    asyncio.run_coroutine_threadsafe(_broadcast_msg(msg), _ws_loop)


# --- HTTP server (serve single HTML) and open browser ---

def run_http_server(port=8080, directory=None):
    """Serve files from directory (default: same folder as this file). Runs in daemon thread."""
    if directory is None:
        directory = Path(__file__).resolve().parent
    directory = Path(directory)

    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(directory), **kwargs)

        def log_message(self, format, *args):
            pass  # quiet

    server = HTTPServer(("127.0.0.1", port), Handler)
    t = threading.Thread(target=server.serve_forever, daemon=True)
    t.start()
    time.sleep(0.1)
    return server


def open_browser(url="http://127.0.0.1:8080"):
    """Open default browser to url."""
    webbrowser.open(url)
