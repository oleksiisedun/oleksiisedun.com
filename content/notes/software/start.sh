#!/bin/sh
# Запуск (і перезапуск) панелі
DIR=$(dirname "$(readlink -f "$0")")
# Під час автозапуску (без термінала) писати все в conky.log
if [ ! -t 1 ]; then
    exec > "$DIR/conky.log" 2>&1
    date
    # Дочекатися робочого столу (не довше хвилини)
    n=0
    until pgrep -x nemo-desktop >/dev/null || [ $n -ge 60 ]; do sleep 1; n=$((n+1)); done
    sleep 3
fi
pkill -x conky 2>/dev/null
# Дочекатися, поки стара панель справді закриється
n=0
while pgrep -x conky >/dev/null && [ $n -lt 25 ]; do sleep 0.2; n=$((n+1)); done
sleep "${1:-0}"
exec "$DIR/conky-x86_64-v1.27.3.AppImage" -c "$DIR/conky.conf"
