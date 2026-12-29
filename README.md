# agent_config

Shared instructions and tools for Pi, Claude Code, and Codex.

## Usage

### Symlink agent instructions

```sh
stow --no-folding -t ~ --simulate --verbose pi claude codex agents herdr
```

Rerun without `--simulate` to apply. List only the packages you want to configure.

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

### Fork a Pi session in a Herdr pane

```
/fork-pane
```

`./install.sh` links the Herdr plugin. To install just the `fork-pane` plugin:

```
herdr plugin link "$PWD/herdr-plugins/pi-fork"
```

### Wake Pi when a dispatched agent finishes

The `wake-when-done.ts` extension gives Pi a `wake_when_done` tool. Pi runs a blocking command in the background, such as
`herdr --machine <label> agent prompt <agent> "<task>" --wait`, and starts a new turn when the command exits.

### Trust plugin hooks

```sh
npx -y context-mode@latest setup --agents codex
```
