---
lang: uk
title: "Conky на Linux Mint"
date: 2026-12-28
tags: [linux, conky, mint, claude]
description: "Системний монітор Conky на робочому столі Linux Mint, конфіг, зроблений з Claude, і обхідне рішення для панелі, яка після запуску лишається порожньою."
icon: 📊
---

[Conky](https://github.com/brndnmtthws/conky) — легкий системний монітор, який малює інформацію прямо на робочому столі. Разом із Claude я зробив для нього конфіг: дата й uptime, кільця CPU, RAM і GPU, температури, диски, мережа (Wi-Fi, сигнал, пінг), батарея (потужність, час роботи, знос) і топ процесів.

![Мій робочий стіл Linux Mint із панеллю Conky](conky-desktop.jpg)

![Панель зблизька](conky-panel.png)

## Bug

Conky запущений, вікно існує, помилок немає, але на робочому столі порожньо. І не щоразу: після одного перезапуску панель є, після іншого немає.

Середовище: Linux Mint 27 (Cinnamon, X11), Conky 1.27.3 AppImage, `double_buffer = true`, малювання через Lua та `conky_surface()`.

Ймовірна причина: після запуску Conky просить віконний менеджер змінити розмір вікна, і якщо це стається із затримкою, поверхня `conky_surface()` лишається прив'язаною до старого буфера. Це висновок із коду й тестів, розробники його ще не підтверджували. Звіт про помилку: [#2623](https://github.com/brndnmtthws/conky/issues/2623).

## Workaround

Малювати кадр у пам'яті, потім переносити його на `conky_surface()` і обов'язково викликати `cairo_surface_flush`:

```lua
function conky_main()
    if conky_window == nil then return end
    local cs = conky_surface()
    if not cs then return end
    local ww, wh = conky_window.width, conky_window.height

    local frame = cairo_image_surface_create(CAIRO_FORMAT_ARGB32, ww, wh)
    cr = cairo_create(frame)
    local k = ww / W * EXTRA
    cairo_scale(cr, k, k)
    local ok, err = pcall(draw)
    if not ok then print('rings.lua: ' .. tostring(err)) end
    cairo_destroy(cr)

    local out = cairo_create(cs)
    cairo_set_operator(out, CAIRO_OPERATOR_SOURCE)
    cairo_set_source_surface(out, frame, 0, 0)
    cairo_paint(out)
    cairo_destroy(out)
    cairo_surface_flush(cs)  -- обов'язково: інакше кадр не дійде до вікна
    cairo_surface_destroy(frame)
end
```

Не допомогли: `double_buffer = false` (панель з'являється, але блимає) та лише `cairo_surface_flush` без проміжного кадру.

## Результат

Панель працює. Сам Conky не виправлено, помилка лишається в програмі, а цей прийом її обходить.

Ще дві дрібниці:

- Аплет «показати робочий стіл» і `Super+D` ховають вікно типу `normal`. Допомагає `own_window_type = 'desktop'`, з ним панель також є на всіх робочих просторах.
- Стрілки `↓ ↑` можуть показуватися квадратиками, тому в конфігу вони намальовані лініями.

## Конфіг

Файли [conky.conf](conky.conf), [rings.lua](rings.lua) та [start.sh](start.sh) — у `~/Applications/Conky` разом з AppImage. Автозапуск через Startup Applications: `sh /home/USER/Applications/Conky/start.sh`, затримка 10 с.
