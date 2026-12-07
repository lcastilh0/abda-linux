<p align="center">
  <img src="web/abda-logo.svg" alt="Abda Linux Logo" width="110" />
</p>

<h1 align="center">Abda Linux 1.0 (Genesis)</h1>

<p align="center">
  An <strong>Ubuntu 24.04</strong>-based Linux distribution running in the browser with a modern desktop environment, live-synced file manager, and its own native CLI (<code>abda</code>).
</p>

---

## Features

- **Abda Desktop Environment**: sleek dark-blue Linux Mint-inspired desktop with a bottom panel, categorized Start Menu with live search, draggable/resizable windows, and 4 wallpapers.
- **Full Linux Terminal**: real `bash` shell running Ubuntu 24.04 with `sudo`, `python3.12`, `git`, and `docker.io`.
- **Live-Synced File Manager**: standard `/root` home directories (`Desktop`, `Documents`, `Downloads`, `Images`, `Music`, `Videos`, `Projects`) synced in real time with the terminal.
- **Abda Editor**: integrated text and script editor that saves and executes files directly on the Linux filesystem.
- **Hardware Settings**: configure **RAM** (`256 MB` to `1536 MB`) and **vCPUs** (`1` to `8`) directly from the Settings app.
- **Internet Access**: local network bridge via `c2w-net` supporting `apt-get`, `git clone`, `abda install`, and online workflows.

---

## Official CLI (`abda`)

| Command | Description |
| --- | --- |
| `abda help` | Show all available commands |
| `abda info` / `abdafetch` | Display Abda Linux system information |
| `abda doctor` | Run CPU, RAM, disk, and network diagnostics |
| `abda update` | Update package repositories |
| `abda install <pkg>` | Install packages |
| `abda remove <pkg>` | Remove installed packages |
| `abda search <query>` | Search available packages |
| `abda theme <name>` | Change desktop wallpaper live (`blue`, `ocean`, `charcoal`, `indigo`) |
| `abda open <app>` | Open a desktop app from the terminal (`files`, `editor`, `monitor`, `settings`, `about`) |
| `abda notify "<msg>"` | Send a native desktop notification |
| `abda new <name>` | Scaffold a new project in `~/Projects/<name>` with `README.md`, `main.py`, and `git init` |
| `abda clean` | Clean temporary files and package caches |

---

## Prerequisites

- **Docker** (with BuildKit/Buildx enabled)
- **Python 3** (for the local HTTP server)
- **container2wasm (`c2w` and `c2w-net`)** — download the Linux x86_64 release from [container2wasm/releases](https://github.com/container2wasm/container2wasm/releases) and extract it into `bin/`:

```bash
mkdir -p bin
curl -fsSL https://github.com/container2wasm/container2wasm/releases/download/v0.8.5/container2wasm-v0.8.5-linux-amd64.tar.gz -o /tmp/c2w.tar.gz
tar -xzf /tmp/c2w.tar.gz -C bin
```

---

## Build & Run

1. **Build the Abda Linux image** *(the first build compiles the runtime and takes a few minutes; subsequent builds use Docker cache and take ~40s)*:
   ```bash
   ./build.sh
   ```
   *(Optional: customize default snapshot RAM and CPUs via `VM_MEMORY_SIZE_MB=512 VM_CORE_NUMS=4 ./build.sh`.)*

2. **Start the web server and network bridge**:
   ```bash
   ./start.sh
   ```

3. **Open in your browser**:
   ```text
   http://127.0.0.1:8080
   ```

---

## Project Structure

```text
abda/
├── Dockerfile                 # Abda Linux Ubuntu 24.04 image definition
├── build.sh                   # Builds the Docker image and exports runtime assets to web/
├── start.sh                   # Starts the network bridge (c2w-net) and local web server
├── rootfs/
│   ├── etc/profile.d/abda.sh  # Shell prompt, welcome banner, and silent filesystem sync
│   └── usr/local/bin/
│       ├── abda               # Official Abda Linux CLI
│       ├── abdafetch          # System info banner
│       ├── abda-help          # Help command shortcut
│       └── abda-sync          # Silent Terminal <-> File Manager synchronizer
└── web/
    ├── index.html             # Abda Desktop interface
    ├── desktop.css            # Dark-blue Mint-inspired stylesheet
    ├── desktop.js             # Window manager, apps, and terminal integration
    ├── abda-logo.svg          # Official Abda Linux vector logo
    ├── server.py              # Local HTTP server with COOP/COEP headers and Range support
    └── vendor/                # xterm.js, xterm.css, and xterm-pty
```
