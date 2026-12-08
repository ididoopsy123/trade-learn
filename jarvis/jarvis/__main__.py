"""Launch JARVIS: python -m jarvis [--port 8765] [--no-browser] [--install-autostart | --remove-autostart]"""
import argparse, json, logging, logging.handlers, os, platform, sys, urllib.request, webbrowser
from pathlib import Path

from . import db as dbmod
from .agent import Context
from .monitor import Monitor
from .notify import Bus
from .server import App, make_server


def already_running(port):
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/ping", timeout=2) as r:
            return json.load(r).get("jarvis") is True
    except Exception:
        return False


def autostart(install, port):
    py = sys.executable.replace("python.exe", "pythonw.exe") if platform.system() == "Windows" else sys.executable
    cwd = str(Path(__file__).resolve().parent.parent)
    sysname = platform.system()
    if sysname == "Windows":
        f = Path(os.environ["APPDATA"]) / "Microsoft/Windows/Start Menu/Programs/Startup/jarvis.bat"
        body = f'@echo off\ncd /d "{cwd}"\nstart "" "{py}" -m jarvis --port {port} --no-browser\n'
    elif sysname == "Darwin":
        f = Path.home() / "Library/LaunchAgents/local.jarvis.plist"
        body = f"""<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>Label</key><string>local.jarvis</string>
<key>ProgramArguments</key><array><string>{py}</string><string>-m</string><string>jarvis</string>
<string>--port</string><string>{port}</string><string>--no-browser</string></array>
<key>WorkingDirectory</key><string>{cwd}</string><key>RunAtLoad</key><true/></dict></plist>
"""
    else:
        f = Path.home() / ".config/autostart/jarvis.desktop"
        body = (f"[Desktop Entry]\nType=Application\nName=JARVIS\nPath={cwd}\n"
                f"Exec={py} -m jarvis --port {port} --no-browser\nX-GNOME-Autostart-enabled=true\n")
    if install:
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(body)
        print(f"JARVIS will start in the background when you log in ({f}).")
    else:
        f.unlink(missing_ok=True)
        print("Autostart removed.")


def main():
    ap = argparse.ArgumentParser(prog="jarvis")
    ap.add_argument("--port", type=int, default=int(os.environ.get("JARVIS_PORT", 8765)))
    ap.add_argument("--no-browser", action="store_true", help="don't open the interface")
    ap.add_argument("--install-autostart", action="store_true")
    ap.add_argument("--remove-autostart", action="store_true")
    a = ap.parse_args()
    if a.install_autostart or a.remove_autostart:
        return autostart(a.install_autostart, a.port)

    url = f"http://127.0.0.1:{a.port}/"
    if already_running(a.port):
        print("JARVIS is already running:", url)
        if not a.no_browser:
            webbrowser.open(url)
        return

    dbmod.HOME.mkdir(parents=True, exist_ok=True)
    handler = logging.handlers.RotatingFileHandler(dbmod.HOME / "jarvis.log", maxBytes=1_000_000, backupCount=3)
    logging.basicConfig(level=logging.INFO, handlers=[handler, logging.StreamHandler()],
                        format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    db = dbmod.DB()
    ctx = Context(db, Bus(db))
    mon = Monitor(ctx)
    app = App(ctx, mon)
    srv = make_server(app, a.port)
    mon.start()
    print(f"JARVIS online at {url}  (data in {dbmod.HOME}; Ctrl+C to stop)")
    if not a.no_browser:
        webbrowser.open(url)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        app.stopping = True
        mon.stop.set()
        srv.server_close()
        print("JARVIS offline.")


if __name__ == "__main__":
    main()
