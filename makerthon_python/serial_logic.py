import serial
import json
import threading
import asyncio

_ser = None
_ws_loop = None
_ws_clients = set()

def connect(port, baud=9600):
    """Open serial connection. Returns True on success, False on failure."""
    global _ser
    try:
        _ser = serial.Serial(port, baud)
        return True
    except Exception:
        return False


def getSerial():
    """Read one line from serial. Returns decoded string, or None if not connected."""
    if _ser is None:
        return None
    line = _ser.readline().decode("utf-8", errors="ignore").strip()
    return line if line else None


def parseLine(line):
    """Parse 'A name value, D name value,...' — A or D first, then name, then value. Returns list of (name, value, kind)."""
    items = []
    for part in line.split(","):
        part = part.strip()
        if not part:
            continue
        tokens = part.split()
        if len(tokens) < 2:
            continue
        kind = "D" if tokens[0].upper() == "D" else "A"
        name = tokens[1]
        value = " ".join(tokens[2:]) if len(tokens) > 2 else ""
        items.append((name, value, kind))
    return items


def _to_0_255(value, kind):
    """Digital: 0/1 -> 0/255. Analog: int 0-255."""
    if kind == "D":
        try:
            return 255 if int(float(str(value).strip())) != 0 else 0
        except (ValueError, TypeError):
            return 0
    try:
        return int(float(value))
    except (ValueError, TypeError):
        return 0


def line_to_json(line):
    """Parse a serial line and return a dict {name: value_0_255, ...}. Empty/invalid line -> {}."""
    if not line or line.strip().upper().startswith("ERROR:"):
        return {}
    items = parseLine(line)
    return {name: _to_0_255(value, kind) for (name, value, kind) in items}


async def _ws_handler(websocket, path=None):
    _ws_clients.add(websocket)
    try:
        await websocket.wait_closed()
    finally:
        _ws_clients.discard(websocket)


async def _broadcast_msg(msg):
    for ws in list(_ws_clients):
        try:
            await ws.send(msg)
        except Exception:
            pass


def run_serial_websocket(host="127.0.0.1", port=3000):
    """Start a WebSocket server on host:port (localhost). Call broadcast_serial_json(data) to push JSON to all connected clients.
    The JSON should be updated as often as serial data arrives (e.g. from the UI when it receives a new line)."""
    try:
        import websockets
    except ImportError:
        raise ImportError("websockets required: pip install websockets")

    global _ws_loop

    def run_server():
        global _ws_loop
        _ws_loop = asyncio.new_event_loop()
        asyncio.set_event_loop(_ws_loop)

        async def _start():
            return await websockets.serve(_ws_handler, host, port)

        # Start the server inside the event loop (ensure websockets calls
        # asyncio.get_running_loop() from within a running loop).
        server = _ws_loop.run_until_complete(_start())
        # Keep the loop running to accept connections.
        try:
            _ws_loop.run_forever()
        finally:
            server.close()
            _ws_loop.run_until_complete(server.wait_closed())

    t = threading.Thread(target=run_server, daemon=True)
    t.start()
    # allow server to bind
    import time
    time.sleep(0.2)


def broadcast_serial_json(data):
    """Send a dict as JSON to all connected WebSocket clients. Safe to call from any thread."""
    if not _ws_loop or not _ws_clients:
        return
    msg = json.dumps(data)
    asyncio.run_coroutine_threadsafe(_broadcast_msg(msg), _ws_loop)
