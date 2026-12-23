# Codex & Claude Usage — GNOME Shell extension

A top-bar indicator for **GNOME Shell 46 to 51** that shows how much of your
**Codex (ChatGPT)**, **Claude Code**, **Antigravity CLI** and **OpenCode Go** quota you have used,
with two stacked panel rows and a detailed dropdown. Go also reports monthly
quota; plan and account details are shown only when supplied by a provider.

It merges the ideas of two single-provider extensions into one:

- [bmikuska46/codex-usage-gnome](https://github.com/bmikuska46/codex-usage-gnome) (Codex, GNOME 50, Python D-Bus backend)
- [Ayce45/claude-usage-extension](https://github.com/Ayce45/claude-usage-extension), itself a backport of
  [Haletran/claude-usage-extension](https://github.com/Haletran/claude-usage-extension) (Claude, GNOME 43/44)

Unlike the Codex original there is **no Python service, no systemd unit and no
D-Bus daemon of its own**: the extension is pure GJS and reads the OAuth tokens that the
`codex` and `claude` command-line tools already store on disk. OpenCode Go uses
an explicitly saved API key in your desktop keyring instead.

## Features

- One panel button with a segment per provider: icon, percentage and/or a
  small progress bar. Each provider can be hidden.
- Dropdown with a section per provider: 5-hour and weekly bars coloured by
  severity, "Resets in …" with a live countdown during the last five minutes,
  plan type, account e-mail, limit-reached warning.
- Per-model quotas: scoped limits the Claude API reports, such as the weekly
  Fable limit on Max plans, are listed under the two standard windows. Can be
  switched off in the settings.
- Codex banked resets: the number of stored rate-limit resets, shown under
  the Codex windows. Window titles follow the
  length the API reports, so a plan with only a weekly window is labelled
  as such.
- Per-provider error states (not logged in, login expired, network error) so
  one broken provider never hides the other.
- Choose whether percentages mean **used** quota (Claude style) or
  **remaining** quota (Codex style), and which window the panel number follows.
- Picks up a new login immediately by watching the credential files.
- Optional HTTP proxy, configurable refresh interval.
- Codex access tokens that expired are refreshed **in memory only**; the CLI's
  `auth.json` is never modified. If the refresh fails you are asked to run
  `codex login`.

## Requirements

- GNOME Shell 46, 47, 48, 49, 50 or 51 (Wayland or X11).
- For Codex: the [Codex CLI](https://github.com/openai/codex) logged in with a
  ChatGPT account (`codex login`). Tokens are read from `$CODEX_HOME/auth.json`,
  `~/.codex/auth.json` or `~/.config/codex/auth.json`. API-key logins have no
  plan quota and are ignored.
- For Claude: [Claude Code](https://docs.anthropic.com/en/docs/claude-code)
  logged in with a Claude subscription. Tokens are read from
  `$CLAUDE_CONFIG_DIR/.credentials.json` or `~/.claude/.credentials.json`.
- For Antigravity: sign in with `agy login` and check that `agy usage --json`
  reports quotas. GNOME Shell must find `agy` in its PATH or in `~/.local/bin`.
- For OpenCode Go: a Go API key saved in extension preferences, libsecret
  introspection and a running desktop Secret Service/keyring. No OpenCode CLI
  installation or credential discovery is needed.

You need at least one configured provider; the others can be switched off in
the settings.

## Install

### Debian package (Ubuntu 24.04 / GNOME 46, Ubuntu 26.04 / GNOME 50)

Every [release](https://github.com/Gitii/gnome-codex-claude-usage/releases)
ships one `.deb` per supported Ubuntu, built and tested on that Ubuntu by the
`Package` workflow. Pick the file matching your release
(`…~ubuntu24.04_all.deb` or `…~ubuntu26.04_all.deb`) and install it:

```sh
sudo apt install ./gnome-shell-extension-codex-claude-usage_*_all.deb
```

The package installs the extension system-wide under
`/usr/share/gnome-shell/extensions/` and its schema under
`/usr/share/glib-2.0/schemas/`. Log out and back in, then enable it:

```sh
gnome-extensions enable codex-claude-usage@gitii.github.io
```

The package has no compiled code, so either file works on any GNOME 46 to 51
system with its declared dependencies installed. Remove it with
`sudo apt remove gnome-shell-extension-codex-claude-usage`.

### From source

```sh
git clone https://github.com/Gitii/gnome-codex-claude-usage.git
cd gnome-codex-claude-usage
make install
```

Then log out and back in (required on Wayland) and enable it:

```sh
gnome-extensions enable codex-claude-usage@gitii.github.io
```

`make zip` builds `build/codex-claude-usage@gitii.github.io.shell-extension.zip`,
which can be installed with `gnome-extensions install --force <zip>` or
uploaded to extensions.gnome.org.

Source/ZIP installations need Soup 3 and libsecret introspection plus a running
desktop Secret Service. On Debian/Ubuntu install `gir1.2-soup-3.0
gir1.2-secret-1 gnome-keyring`. Missing libsecret affects only Go secure storage,
not Codex or Claude.

### Uninstall

```sh
make uninstall
```

## Settings

Open them from the dropdown ("Settings…") or with
`gnome-extensions prefs codex-claude-usage@gitii.github.io`.

| Setting | Values | Default |
| --- | --- | --- |
| Codex / Claude Code | on/off per provider | both on |
| Antigravity CLI | on/off | off |
| Show OpenCode Go | on/off | off |
| Display mode | percentage, progress bar, both | percentage |
| Percentages show | used, remaining | used |
| Panel value | 5-hour and weekly stacked, 5-hour window, weekly window, whichever is more used | stacked |
| Show icons | on/off | on |
| Per-model windows | on/off | on |
| Refresh interval | 30 to 3600 s | 180 s |
| Proxy URL | e.g. `http://localhost:3128` | system default |

### Antigravity CLI

When enabled, the extension runs `agy usage --json` on each refresh with a
20-second timeout. The CLI handles authentication and networking using its
own configuration. The extension's proxy setting does not apply to agy.

The panel shows Gemini's active 5-hour and weekly limits, falling back to
the first available group if Gemini is absent. Enable per-model windows to
see other groups such as Claude and GPT in the dropdown. Disabled limits
are omitted. An exhausted secondary group does not mark Gemini as exhausted.

### OpenCode Go key setup

In the OpenCode Go preferences group, enter an API key in the masked field and
choose **Save key**. The extension owns one key in the desktop Secret Service
keyring; it does not discover OpenCode CLI accounts. Saving replaces the old key,
clears the entry, and enables Go. **Remove saved key** deletes it and disables Go.
The saved key is never filled into the entry or revealed. Merely hiding Go keeps
the key saved. Storage failures leave the previous key and visibility unchanged;
unlock/start your desktop keyring and retry. There is no plaintext fallback.

Saved-key changes take effect without reloading the extension. Background reads
do not unlock the keyring: unlock it explicitly if Go reports locked storage.
Go needs no CLI installation. Its 5-hour and optional weekly quotas occupy the
two panel rows; monthly stays in the dropdown even with Per-model windows off.
**Whichever is more used** considers all three Go quotas. Unknown resets show
“—”; missing optional quotas are omitted, never invented as zero.

Go uses `https://opencode.ai/zen/go/v1/usage`, verified on 2026-10-21 but not
documented in the Console API reference. Endpoint stability, minimum restricted
key permissions and non-subscriber responses remain unverified. A 401 asks you
to replace the rejected/expired key; a 403 asks you to check workspace permissions
and Go access. Neither establishes subscription status. Reaching 100% included
quota does not establish that all inference is blocked (paid extra usage may apply).

## Migrating from the original extensions

- **codex-usage-gnome**: the Python backend is no longer needed. Remove it
  with the upstream uninstall steps (`systemctl --user disable --now
  codex-usage.service`, remove the D-Bus service file, `pip uninstall
  codex-usage`). If you logged in through `codex-usage-login` rather than the
  Codex CLI, run `codex login` once; this extension reads the CLI's tokens.
- **claude-usage-extension**: nothing to migrate. Disable the old extension to
  avoid two indicators.

## Development

```sh
make check           # syntax, schema, metadata and node unit tests
make lint            # eslint (needs node/npx)
make test-providers  # provider modules under gjs against the mock API
make test-secret-store # isolated real Secret Service and settings notifications
make test-nested     # nested GNOME Shell against the mock API (see below)
```

`make test-providers` needs `gjs` and the Soup 3 introspection data
(`gjs gir1.2-soup-3.0` on Ubuntu, `gjs libsoup3` on Fedora). It runs the real
credential, HTTP and token-refresh code for every scenario without a GNOME
Shell, and is what CI runs.

`make test-secret-store` additionally needs `gir1.2-secret-1 gnome-keyring
dbus-x11` (Debian/Ubuntu). It creates a disposable HOME, keyring, and private
D-Bus session, using dummy keys only. It tests save/read/replace/remove, real
GSettings notifications, and repeated locked reads without unlocking. Node tests
simulate missing bindings, unavailable storage, and failed mutations; those
failure cases do not depend on a real service. Never point tests at a real keyring.

### Testing without real accounts

`scripts/mock-api.py` serves fake Codex, Claude and Go endpoints and writes fake
credential files. `scripts/test-nested.sh` starts it, points the extension at
it through the hidden `*-url` settings keys, and launches
`gnome-shell --nested --wayland` with the extension enabled. The default harness
uses a private bus, HOME/XDG directories and dummy keyring, seeding `go-dummy-key`
through the production save helper. Requires `gnome-keyring` and libsecret.
Never use real keys with the mock endpoints. Scenarios:

```sh
scripts/test-nested.sh                        # normal usage
SCENARIO=codex-expired scripts/test-nested.sh # stale Codex token -> in-memory refresh
SCENARIO=claude-expired scripts/test-nested.sh
SCENARIO=limit scripts/test-nested.sh         # limit reached
REAL=1 scripts/test-nested.sh                 # your real credentials
```

Go scenarios: `go-optional`, `go-malformed`, `go-malformed-monthly`, `go-401`,
`go-403`, `go-500`, `go-non-json`. Provider tests also cover missing keys and
offline operation, and controlled delayed responses for replace/remove/disable.
Secret injection exists only at the test boundary, not in production settings
or environment variables. All provider tests isolate HOME and XDG directories
so a missing mock credential cannot fall back to a real CLI account.

For headless GNOME versions supporting it, use
`SHELL_ARGS='--headless --wayland --virtual-monitor 1400x900' scripts/test-nested.sh`.
On versions where nested mode was renamed, pass the supported flags in `SHELL_ARGS`.
Add `PROBE=1 CCU_EVIDENCE_DIR=/tmp/opencode/go-ui GSK_RENDERER=cairo` to run
automated Shell-actor assertions and capture the rendered Go states. The test
probe is installed only in the disposable profile and is not part of the ZIP.

Manual UI checklist (use only the harness dummy key):

- Open Settings; confirm masked entry, no saved-key reveal, Save/Remove and
  saved/not-saved status. Save `go-dummy-key`, verify entry clears and Go enables;
  remove, then save again without reloading Shell.
- Inspect percentage/bar/both, used/remaining, stacked/primary/weekly/highest,
  icon on/off, and monthly remaining visible with Per-model windows off.
- Inspect both light and dark Shell themes: the supplied official square mark
  should remain readable in panel and menu, without recoloring.
- With the disposable keyring locked or service stopped, refresh and inspect
  Go-only recovery guidance; Codex/Claude must remain usable.
- Disable/re-enable the extension and hide/show Go; old values must not return
  after removal/replacement. Manual and periodic refresh should still work.

Actual UI validation evidence is recorded in `docs/testing/opencode-go.md`.

### Testing other GNOME versions

Run the same script inside a Fedora `toolbox` of the release that ships the
GNOME version you want; toolbox shares your Wayland socket, so the nested
shell opens as a window on your desktop:

| GNOME | Fedora |
| --- | --- |
| 46 | 40 |
| 47 | 41 |
| 48 | 42 |
| 49 | 43 |
| 50 | 44 |
| 51 | 45 |

```sh
toolbox create -d fedora -r 42 gnome48
toolbox enter gnome48
sudo dnf install -y gnome-shell gnome-extensions-app python3 make glib2
make test-nested
```

### Releasing

Bump `version` and `version-name` in `metadata.json` and the top entry of
`debian/changelog`, then push a tag:

```sh
git tag v1.0.0
git push origin v1.0.0
```

The `Package` workflow builds the `.deb` files in Ubuntu 24.04 and 26.04
containers, runs the unit and provider tests in each, and attaches the
packages to a GitHub release for the tag.

Alternatively run the `Package` workflow manually (Actions, "Run
workflow") on `main` with `release_tag` set to the new tag, e.g. `v1.1.2`.
The release job then creates the tag and the release itself. The tag must
match the version at the top of `debian/changelog`. Builds on ordinary pushes upload
the same `.deb` files as workflow artifacts with a `+git<date>.<sha>`
version. A local build needs `dpkg-dev` and `debhelper`:

```sh
dpkg-buildpackage -us -uc -b   # writes ../gnome-shell-extension-codex-claude-usage_*.deb
```

### Compatibility notes

- ESM extension modules (GNOME 45+ style) throughout.
- `St.BoxLayout.vertical` was deprecated in 48 and removed in 51;
  `lib/compat.js` picks `orientation` when available.
- `disable()` is synchronous, as required since 51; in-flight requests are
  invalidated with a generation counter.
- All timers, file monitors and the Soup session are torn down on disable.

## Privacy and security

- Tokens are read from the CLIs' files and sent only to the respective
  provider's API (`chatgpt.com` / `auth.openai.com` and `api.anthropic.com`).
  The saved Go key is sent only to `opencode.ai` by default. Hidden `*-url`
  settings are for dummy-key mock testing only; changing them changes the
  destination of credentials.
- Codex/Claude credential files remain read-only (refresh is in memory). Explicit
  Go key saves/removals write only to Secret Service; GSettings contains visibility
  and a nonsecret change counter, never the key. No credentials are logged.
- Usage APIs are undocumented and may change without notice.

## License

GPL-3.0-or-later. The Claude and Codex brand marks in `icons/` are the
monochrome icons from [thesvg.org](https://github.com/glincker/thesvg) (MIT);
the trademarks belong to Anthropic and OpenAI respectively. The official
OpenCode square marks are supplied unmodified from https://opencode.ai/brand;
that page supplies no explicit asset license. See `icons/OPENCODE-NOTICE.md`
in the extension for provenance. Not affiliated with, funded by or endorsed by
OpenAI, Anthropic, Google or OpenCode.
