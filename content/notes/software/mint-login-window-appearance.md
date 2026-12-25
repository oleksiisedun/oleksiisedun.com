---
lang: uk
title: "Вікно входу Linux Mint, як у вашій системі"
date: 2026-12-25
tags: [linux-mint, cinnamon]
description: "Скрипт, який переносить шрифт, масштаб тексту, тему, іконки та курсор із Cinnamon на вікно входу Linux Mint, зокрема дробове масштабування, якого немає в налаштуваннях Login Window."
icon: 🔑
---

Робочий стіл налаштований під себе, а вікно входу виглядає чужим: інший шрифт, інша тема, інший розмір тексту. Цей скрипт за один запуск переносить на нього вигляд вашої системи: шрифт, масштаб тексту, згладжування, тему, іконки та курсор.

Частину цього можна виставити вручну в програмі «Login Window», але не все. Наприклад, масштаб там буває лише 100% або 200%. На моніторі 2560×1440 я працюю зі 100% і коефіцієнтом масштабування тексту 1,3, тож на екрані входу текст був або надто дрібний, або вдвічі більший.

Починаючи з Mint 27 (Slick Greeter 2.2.15), параметр `xft-dpi` у `/etc/lightdm/slick-greeter.conf` читається як дробове число, а `font-name` враховується і для написів самого вікна входу. Отже, можна просто перенести налаштування робочого столу у конфіг greeter-а, без жодних обхідних шляхів через `xrandr`.

## Що робить скрипт

Скрипт зчитує поточні налаштування Cinnamon і записує їх у `slick-greeter.conf`:

| Cinnamon | slick-greeter.conf |
|---|---|
| Шрифт за замовчуванням | `font-name` |
| Коефіцієнт масштабування тексту | `xft-dpi` (96 × коефіцієнт) |
| Hinting / Antialiasing / RGBA order | `xft-hintstyle`, `xft-antialias`, `xft-rgba` |
| Тема, іконки, курсор | `theme-name`, `icon-theme-name`, `cursor-theme-name`, `cursor-theme-size` |

Цілочисельний HiDPI (`enable-hidpi`) вимикається. Перед змінами робиться резервна копія конфігу.

## Скрипт

Вставте в термінал від імені свого користувача, не через `sudo`. Пароль скрипт запитає сам:

```bash
get() { gsettings get "$1" "$2" | tr -d "'"; }
I=org.cinnamon.desktop.interface
X=org.cinnamon.settings-daemon.plugins.xsettings

FONT=$(get $I font-name)
DPI=$(LC_ALL=C awk -v f="$(get $I text-scaling-factor)" 'BEGIN{printf "%.1f", 96*f}')
HINT="hint$(get $X hinting)"
case "$(get $X antialiasing)" in
  none)      AA=false; RGBA=none ;;
  grayscale) AA=true;  RGBA=none ;;
  *)         AA=true;  RGBA=$(get $X rgba-order) ;;
esac
GTK=$(get $I gtk-theme)
ICONS=$(get $I icon-theme)
CURSOR=$(get $I cursor-theme)
CSIZE=$(get $I cursor-size)

echo "Шрифт: $FONT | DPI: $DPI | $HINT, AA=$AA, $RGBA"
echo "Тема: $GTK | Іконки: $ICONS | Курсор: $CURSOR ($CSIZE)"

sudo env FONT="$FONT" DPI="$DPI" HINT="$HINT" AA="$AA" RGBA="$RGBA" \
         GTK="$GTK" ICONS="$ICONS" CURSOR="$CURSOR" CSIZE="$CSIZE" bash -c '
f=/etc/lightdm/slick-greeter.conf
for d in "/usr/share/themes/$GTK" "/usr/share/icons/$ICONS" "/usr/share/icons/$CURSOR"; do
  [ -d "$d" ] || echo "УВАГА: $d не знайдено — greeter не бачить тем із домашньої теки"
done
touch "$f"
cp "$f" "$f.bak.$(date +%Y%m%d-%H%M%S)"
grep -q "^\[Greeter\]" "$f" || { printf "[Greeter]\n" | cat - "$f" > "$f.tmp" && mv "$f.tmp" "$f"; }
for kv in "enable-hidpi=off" "font-name=$FONT" "xft-dpi=$DPI" "xft-antialias=$AA" \
          "xft-hintstyle=$HINT" "xft-rgba=$RGBA" "theme-name=$GTK" "icon-theme-name=$ICONS" \
          "cursor-theme-name=$CURSOR" "cursor-theme-size=$CSIZE"; do
  k=${kv%%=*}
  sed -i "/^#\?$k *=/d" "$f"
  sed -i "/^\[Greeter\]/a $kv" "$f"
done
echo "---- $f ----"; cat "$f"
'
```

Щоб побачити результат, вийдіть із сеансу. Після зміни шрифту, теми чи масштабу в Cinnamon скрипт можна просто запустити ще раз.

## Примітки

- **Скидання налаштувань.** Програма «Login Window» (`lightdm-settings`) перезаписує `slick-greeter.conf`. Якщо щось змінили в ній, запустіть скрипт повторно.
- **Теми з домашньої теки.** Вікно входу запускається від системного користувача й не бачить `~/.themes` та `~/.icons`. Такі теми треба скопіювати в `/usr/share/themes` або `/usr/share/icons`.
- **Відкат змін.** Резервні копії лежать поруч із конфігом. Щоб відкотитися, скопіюйте потрібну назад:
  `sudo cp /etc/lightdm/slick-greeter.conf.bak.<дата> /etc/lightdm/slick-greeter.conf`
- **Інші середовища.** Скрипт розрахований на Cinnamon. У MATE чи Xfce налаштування зберігаються в інших схемах `gsettings`/`xfconf`.
