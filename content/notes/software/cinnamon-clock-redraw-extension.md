---
title: "Cinnamon clock redraw fix"
date: 2026-12-30
tags: [linux-mint, cinnamon, ai]
description: "The Cinnamon panel clock leaves traces of old digits. A small extension, written with AI, works around the bug until the fix reaches the system."
icon: 🕒
threads: false
---

The Linux Mint panel clock keeps leftover pieces of old digits on top of itself. A small thing, but it annoys you every minute. [The bug has been open](https://github.com/linuxmint/cinnamon/issues/13030) since August 2025.

Not everyone can reproduce it. I suspect the cause is the text scaling factor, which I have changed from the default.

You don't have to wait: with AI it is easy to add a Cinnamon extension that fixes a small thing like this. Mine redraws the clock after each time change: two files in your home folder, no root. I have checked it: it works 100%.

Paste this into a terminal:

```bash
d=~/.local/share/cinnamon/extensions/clock-redraw@local
mkdir -p "$d"

cat > "$d/metadata.json" <<'END'
{
  "uuid": "clock-redraw@local",
  "name": "Clock redraw fix",
  "description": "Redraw the clock applet after each clock change",
  "version": "1.0",
  "cinnamon-version": ["6.8"]
}
END

cat > "$d/extension.js" <<'END'
const AppletManager = imports.ui.appletManager;
const CinnamonDesktop = imports.gi.CinnamonDesktop;
const Mainloop = imports.mainloop;

let clock = null;
let signalId = 0;
let timeoutId = 0;

function init(metadata) {}

function redraw() {
    AppletManager.getRunningInstancesForUuid("calendar@cinnamon.org")
        .forEach(applet => applet.actor.queue_redraw());
}

function enable() {
    clock = new CinnamonDesktop.WallClock();
    signalId = clock.connect("notify::clock", () => {
        if (timeoutId > 0)
            Mainloop.source_remove(timeoutId);
        // Wait until the applet has set the new text
        timeoutId = Mainloop.timeout_add(200, () => {
            timeoutId = 0;
            redraw();
            return false;
        });
    });
}

function disable() {
    if (timeoutId > 0)
        Mainloop.source_remove(timeoutId);
    if (signalId > 0)
        clock.disconnect(signalId);
    timeoutId = 0;
    signalId = 0;
    clock = null;
}
END
```

Enable "Clock redraw fix" in System Settings → Extensions (restart Cinnamon if it is not listed). Remove it once [the fix in Muffin](https://github.com/linuxmint/muffin/pull/952) lands.
