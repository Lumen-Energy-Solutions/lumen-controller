import os
from flask import Flask, send_from_directory

DIST_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "ui", "dist")

static_app = Flask(__name__, static_folder=None)


@static_app.route("/", defaults={"path": ""})
@static_app.route("/<path:path>")
def serve(path):
    full_path = os.path.join(DIST_DIR, path)
    if path and os.path.isfile(full_path):
        return send_from_directory(DIST_DIR, path)
    return send_from_directory(DIST_DIR, "index.html")


def start_static_server():
    static_app.run(host="0.0.0.0", port=4173)
