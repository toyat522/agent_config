# agent_config

Shared instructions and tools for Pi, Claude Code, and Codex.

## Usage

### Symlink agent instructions

```sh
stow --no-folding -t ~ --simulate --verbose pi claude codex agents
```

Rerun without `--simulate` to apply. List only the agents you want to configure.

### Pi inline images in tmux

The `pi` Stow package includes `tmux-images.ts` for inline image previews in
Kitty. With nested tmux over SSH, both servers need `allow-passthrough on`,
which `nixcfg` sets.

### Install shared tools

Requires Node.js 24.15+ and `npx`. On Ubuntu, install Node.js from NodeSource:

```sh
curl -fsSL https://deb.nodesource.com/setup_26.x | sudo bash -
sudo apt-get install -y nodejs
```

Then run:

```sh
./install.sh
```

### Trust plugin hooks

```sh
npx -y context-mode@latest setup --agents codex
```
