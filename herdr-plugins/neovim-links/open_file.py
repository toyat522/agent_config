"""Open a Ctrl-clicked file link beside its source Herdr pane."""

import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit


LINK_ENV = "HERDR_NVIM_FILE_LINK"


def file_location(url):
    parts = urlsplit(url)
    if parts.scheme != "file" or parts.netloc not in ("", "localhost") or parts.query:
        raise ValueError("expected a local file URL")
    path = unquote(parts.path, errors="strict")
    if not path.startswith("/") or path.startswith("//") or any(ord(ch) < 32 or ord(ch) == 127 for ch in path):
        raise ValueError("invalid path in file link")
    location = re.fullmatch(r"L([0-9]{1,10})(?:C([0-9]{1,10}))?(?:-L?[0-9]{1,10})?", parts.fragment)
    if parts.fragment and not location:
        raise ValueError("unsupported file location")
    line, column = (int(location[1]), int(location[2] or 1)) if location else (1, 1)
    if not (1 <= line <= 2_147_483_647 and 1 <= column <= 2_147_483_647):
        raise ValueError("invalid line or column")
    file = Path(path)
    if not file.is_file():
        raise ValueError("linked file does not exist on this machine")
    return file, line, column


def split_direction(herdr, pane):
    try:
        output = subprocess.check_output([herdr, "pane", "layout", "--pane", pane], text=True, timeout=2)
        panes = json.loads(output)["result"]["layout"]["panes"]
        rect = next(item["rect"] for item in panes if item["pane_id"] == pane)
        # Terminal cells are roughly twice as tall as they are wide.
        return "right" if rect["width"] >= 2 * rect["height"] else "down"
    except (KeyError, TypeError, ValueError, StopIteration, OSError, subprocess.SubprocessError):
        return "right"


def main(args):
    if args == ["--editor"]:
        file, line, column = file_location(os.environ[LINK_ENV])
        os.execvp("nvim", ["nvim", "--cmd", "set nomodeline", f"+call cursor({line},{column})", "--", str(file)])
    if args:
        raise ValueError("unexpected arguments")
    url = os.environ["HERDR_PLUGIN_CLICKED_URL"]
    file, _, _ = file_location(url)
    if not shutil.which("nvim"):
        raise ValueError("nvim is not on this machine's PATH")
    herdr = os.environ["HERDR_BIN_PATH"]
    pane = os.environ["HERDR_PANE_ID"]
    response = subprocess.check_output([
        herdr, "plugin", "pane", "open", "--plugin", os.environ["HERDR_PLUGIN_ID"],
        "--entrypoint", "editor", "--target-pane", pane, "--placement", "split",
        "--direction", split_direction(herdr, pane), "--cwd", str(file.parent), "--focus",
        "--env", f"{LINK_ENV}={url}",
    ], text=True, timeout=10)
    new_pane = json.loads(response)["result"]["plugin_pane"]["pane"]["pane_id"]
    # Herdr requires a manifest title even when the pane should have no manual label.
    subprocess.run([herdr, "pane", "rename", new_pane, "--clear"], check=True, timeout=3)


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except (KeyError, ValueError, OSError, subprocess.SubprocessError) as error:
        sys.exit(f"Open in Neovim: {error}")
