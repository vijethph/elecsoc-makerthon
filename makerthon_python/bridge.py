import customtkinter as ctk
import threading
import json
from serial_logic import connect, getSerial, parseLine, run_serial_websocket, broadcast_serial_json

PORT = "COM9"
BAUD = 9600

last_line = None
last_serial_items = []  # (name, value, kind, is_dummy=False) from last serial line
dummy_items = []        # (name, value, kind, is_dummy=True)
last_items = []         # last_serial_items + dummy_items
rows = []  # (value_box, value_widget, icon_frame, overwrite_btn) per row
error_message = None   # current error text or None
NAME_WIDTH = 120
VALUE_BOX_WIDTH = 80


def to_0_255(value, kind):
    """Digital: map 0/1 to 0/255. Analog: return as int (0-255)."""
    if kind == "D":
        try:
            return 255 if int(float(str(value).strip())) != 0 else 0
        except (ValueError, TypeError):
            return 0
    try:
        return int(float(value))
    except (ValueError, TypeError):
        return 0


def get_current_json_data():
    """Return current inputs as a dict {name: value 0-255} for JSON/WebSocket."""
    data = {}
    if rows and last_items:
        for (_, val_widget, _, _), (name, value, kind, _) in zip(rows, last_items):
            if isinstance(val_widget, ctk.CTkEntry):
                data[name] = to_0_255(val_widget.get(), kind)
            else:
                data[name] = to_0_255(value, kind)
    return data


def make_icon(parent, letter):
    """Circular label with A or D."""
    f = ctk.CTkFrame(parent, width=28, height=28, corner_radius=14, fg_color=("gray80", "gray30"))
    f.pack_propagate(False)
    ctk.CTkLabel(f, text=letter, font=("", 12, "bold")).place(relx=0.5, rely=0.5, anchor="center")
    return f


def update_boxes(line):
    global last_line, last_serial_items, last_items, error_message
    try:
        if line is not None:
            if line == last_line:
                return
            last_line = line
            stripped = line.strip()
            if stripped.upper().startswith("ERROR:"):
                error_message = stripped[6:].strip() if len(stripped) > 6 else stripped
                last_serial_items = []
                last_items = dummy_items.copy()
                refresh_ui()
                broadcast_serial_json(get_current_json_data())
                return
            error_message = None
            parsed = parseLine(line)
            if parsed:
                last_serial_items = [(name, value, kind, False) for (name, value, kind) in parsed]
                last_items = last_serial_items + dummy_items
        refresh_ui()
        broadcast_serial_json(get_current_json_data())
    except Exception:
        pass


def refresh_ui():
    global rows, last_items, last_serial_items, error_message
    try:
        if error_message is not None:
            for w in content_frame.winfo_children():
                w.destroy()
            rows.clear()
            ctk.CTkLabel(content_frame, text=error_message or "ERROR:", font=("", 14), text_color=("red", "red"), anchor="w").pack(fill="x", padx=5, pady=10)
            return
        if not last_items:
            for w in content_frame.winfo_children():
                w.destroy()
            rows.clear()
            ctk.CTkLabel(content_frame, text="(waiting...)", font=("", 14)).pack(anchor="w")
            return
        n_serial = len(last_serial_items)
        if len(rows) != len(last_items):
            for w in content_frame.winfo_children():
                w.destroy()
            rows.clear()
            for i, (name, value, kind, _) in enumerate(last_items):
                row = ctk.CTkFrame(content_frame, fg_color="transparent")
                row.pack(fill="x", pady=4)
                name_label = ctk.CTkLabel(row, text=name, font=("", 14), anchor="w", width=NAME_WIDTH)
                name_label.pack(side="left", padx=(0, 12))
                value_box = ctk.CTkFrame(row, width=VALUE_BOX_WIDTH, height=32, corner_radius=6, fg_color=("gray90", "gray20"), border_width=1, border_color=("gray70", "gray40"))
                value_box.pack_propagate(False)
                vl = ctk.CTkLabel(value_box, text=str(to_0_255(value, kind)), font=("", 14))
                vl.place(relx=0.5, rely=0.5, anchor="center")
                value_box.pack(side="left", padx=(0, 10))
                icon = make_icon(row, "A" if kind == "A" else "D")
                icon.pack(side="left")
                ow_btn = ctk.CTkButton(row, text="Overwrite", width=80, command=lambda idx=i: toggle_row_overwrite(idx))
                ow_btn.pack(side="left", padx=(5, 0))
                rows.append((value_box, vl, icon, ow_btn))
        else:
            for idx, ((value_box, vl, icon_frame, _), (name, value, kind, _)) in enumerate(zip(rows, last_items)):
                if idx < n_serial:
                    if not isinstance(vl, ctk.CTkEntry):
                        vl.configure(text=str(to_0_255(value, kind)))
                    for child in icon_frame.winfo_children():
                        child.configure(text="A" if kind == "A" else "D")
                # dummy rows (idx >= n_serial) are left as-is
    except Exception:
        pass


def generate_json():
    try:
        data = {}
        if not rows or not last_items:
            text = "{}"
        else:
            for (_, val_widget, _, _), (name, value, kind, _) in zip(rows, last_items):
                if isinstance(val_widget, ctk.CTkEntry):
                    data[name] = to_0_255(val_widget.get(), kind)
                else:
                    data[name] = to_0_255(value, kind)
            text = json.dumps(data, indent=2)
        popup = ctk.CTkToplevel(root)
        popup.title("Generated JSON")
        popup.geometry("320x200")
        popup.transient(root)
        ctk.CTkLabel(popup, text=text, font=("", 12), anchor="w").pack(padx=20, pady=20, anchor="w")
    except Exception as e:
        err_popup = ctk.CTkToplevel(root)
        err_popup.title("Error")
        err_popup.geometry("360x120")
        err_popup.transient(root)
        ctk.CTkLabel(err_popup, text="Error: " + str(e), font=("", 12), anchor="w").pack(padx=20, pady=20, anchor="w")


def add_dummy_dialog():
    global dummy_items, last_items

    dlg = ctk.CTkToplevel(root)
    dlg.title("Add dummy input")
    dlg.geometry("320x200")
    dlg.transient(root)
    dlg.grab_set()

    name_var = ctk.StringVar(value="dummy")
    value_var = ctk.StringVar(value="0")
    type_var = ctk.StringVar(value="A")

    ctk.CTkLabel(dlg, text="Name", font=("", 12)).pack(anchor="w", padx=20, pady=(20, 2))
    name_entry = ctk.CTkEntry(dlg, textvariable=name_var, width=200)
    name_entry.pack(fill="x", padx=20, pady=(0, 10))

    ctk.CTkLabel(dlg, text="Value (0–255)", font=("", 12)).pack(anchor="w", padx=20, pady=(0, 2))
    value_entry = ctk.CTkEntry(dlg, textvariable=value_var, width=80)
    value_entry.pack(anchor="w", padx=20, pady=(0, 10))

    ctk.CTkLabel(dlg, text="Type", font=("", 12)).pack(anchor="w", padx=20, pady=(0, 2))
    type_frame = ctk.CTkFrame(dlg, fg_color="transparent")
    type_frame.pack(anchor="w", padx=20, pady=(0, 15))
    ctk.CTkRadioButton(type_frame, text="Analog (A)", variable=type_var, value="A").pack(side="left", padx=(0, 15))
    ctk.CTkRadioButton(type_frame, text="Digital (D)", variable=type_var, value="D").pack(side="left")

    def on_add():
        global error_message
        name = name_var.get().strip() or "dummy"
        try:
            v = int(value_var.get().strip())
            v = max(0, min(255, v))
        except (ValueError, TypeError):
            v = 0
        kind = type_var.get().strip().upper()
        if kind != "D":
            kind = "A"
        dummy_items.append((name, str(v), kind, True))
        last_items.clear()
        last_items.extend(last_serial_items)
        last_items.extend(dummy_items)
        error_message = None
        refresh_ui()
        broadcast_serial_json(get_current_json_data())
        dlg.destroy()

    ctk.CTkButton(dlg, text="Add", command=on_add).pack(pady=10)


def read_serial():
    while True:
        line = getSerial()
        if line is not None:
            root.after(0, lambda l=line: update_boxes(l))


def toggle_row_overwrite(i):
    global last_items
    if i >= len(rows) or i >= len(last_items):
        return
    value_box, val_widget, icon_frame, btn = rows[i]
    name, _, kind, _ = last_items[i]
    if isinstance(val_widget, ctk.CTkEntry):
        raw = val_widget.get()
        val_widget.destroy()
        vl = ctk.CTkLabel(value_box, text=str(to_0_255(raw, kind)), font=("", 14))
        vl.place(relx=0.5, rely=0.5, anchor="center")
        last_items[i] = (name, raw, kind, last_items[i][3])
        rows[i] = (value_box, vl, icon_frame, btn)
        btn.configure(text="Overwrite")
        broadcast_serial_json(get_current_json_data())
    else:
        current = val_widget.cget("text")
        val_widget.destroy()
        entry = ctk.CTkEntry(value_box, width=VALUE_BOX_WIDTH - 10, font=("", 14))
        entry.insert(0, current)
        entry.place(relx=0.5, rely=0.5, anchor="center")
        rows[i] = (value_box, entry, icon_frame, btn)
        btn.configure(text="Resume")
        broadcast_serial_json(get_current_json_data())


root = ctk.CTk()
root.title("Arduino Inputs")
root.geometry("400x280")

# Header: title left, port right
header = ctk.CTkFrame(root, fg_color="transparent")
header.pack(fill="x", padx=20, pady=(20, 10))
ctk.CTkLabel(header, text="Arduino Inputs", font=("", 20, "bold")).pack(side="left")
ctk.CTkLabel(header, text=f"port: {PORT}", font=("", 12), text_color=("gray50", "gray60")).pack(side="right")

# Content: vertical rows
content_frame = ctk.CTkFrame(root, fg_color="transparent")
content_frame.pack(fill="both", expand=True, padx=20, pady=10)
ctk.CTkLabel(content_frame, text="(waiting...)", font=("", 14)).pack(anchor="w")

if connect(PORT, BAUD):
    thread = threading.Thread(target=read_serial, daemon=True)
    thread.start()
else:
    for w in content_frame.winfo_children():
        w.destroy()
    ctk.CTkLabel(content_frame, text="(failed to connect)", font=("", 14)).pack(anchor="w")

try:
    run_serial_websocket(host="127.0.0.1", port=3000)
except Exception as e:
    print("WebSocket server not started:", e)

ctk.CTkButton(root, text="Generate JSON", command=generate_json).pack(pady=15)
ctk.CTkButton(root, text="Add dummy input", command=add_dummy_dialog).pack(pady=(0, 15))

root.mainloop()
