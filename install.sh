#!/usr/bin/env bash
set -eo pipefail

export PATH="$PATH:$HOME/.local/bin"

# Install missing CLIs with their official installers
command -v pi >/dev/null || curl -fsSL https://pi.dev/install.sh | sh
command -v codex >/dev/null || curl -fsSL https://chatgpt.com/codex/install.sh | sh
command -v claude >/dev/null || curl -fsSL https://claude.ai/install.sh | bash

# Herdr TUI
command -v herdr >/dev/null || curl -fsSL https://herdr.dev/install.sh | sh
herdr integration install pi
repo_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
herdr plugin link "$repo_dir/herdr-plugins/neovim-links"
herdr plugin link "$repo_dir/herdr-plugins/pi-fork"

# Pi extensions
pi install npm:context-mode
pi install npm:pi-subagents
pi install npm:pi-web-access
pi install npm:@juicesharp/rpiv-ask-user-question
pi install npm:@juicesharp/rpiv-btw

# Codex plugin
codex plugin marketplace add mksglu/context-mode
codex plugin add context-mode@context-mode

# Claude Code plugin
claude plugin marketplace add mksglu/context-mode
claude plugin install context-mode@context-mode
