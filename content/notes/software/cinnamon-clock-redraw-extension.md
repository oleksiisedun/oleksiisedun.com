---
lang: uk
title: "Дрібний баг у Cinnamon? Виправте його розширенням із ШІ"
date: 2026-12-30
tags: [linux-mint, cinnamon, ai]
description: "Годинник на панелі Cinnamon залишає сліди старих цифр. Маленьке розширення, написане з ШІ, обходить цей баг, доки виправлення не потрапило в систему."
icon: 🕒
threads: false
---

Годинник на панелі Linux Mint лишає на собі шматки старих цифр. Дрібниця, але дратує щохвилини. [Баг відкритий](https://github.com/linuxmint/cinnamon/issues/13030) із серпня 2025 року.

Відтворюється не в усіх. Підозрюю, причина в коефіцієнті масштабування тексту, який у мене змінений.

Чекати не обов’язково: з ШІ легко додати розширення Cinnamon, яке виправить таку дрібницю. Моє перемальовує годинник після кожної зміни часу: два файли в домашній теці, без root. Перевірено: працює на 100%.

Вставте в термінал:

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

Увімкніть «Clock redraw fix» у «Системні параметри» → «Розширення». Коли [виправлення в Muffin](https://github.com/linuxmint/muffin/pull/952) вийде, видаліть.
