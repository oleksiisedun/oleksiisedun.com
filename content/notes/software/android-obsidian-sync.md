---
lang: uk
title: Синхронізація Obsidian на Android через Git
date: 2026-12-18
tags: [obsidian, android, git, termux, bash]
description: "Як я синхронізую Obsidian-сховище між телефоном і комп'ютером без плагінів і платних сервісів: Termux, Git і планувальник Android."
icon: 🔄
---

Obsidian на Android не вміє синхронізуватися через Git «з коробки», а офіційна синхронізація платна. Я зробив [android-obsidian-sync](https://github.com/oleksiisedun/android-obsidian-sync): два Bash-скрипти, які синхронізують сховище через звичайний Git-репозиторій. Без плагінів Obsidian і без сторонніх сервісів.

## Як це працює

Планувальник Android (`termux-job-scheduler`) кожні 15 хвилин запускає скрипт `obsidian-sync` через Termux. Тому синхронізація працює, навіть коли Termux закритий. Один запуск виконує такі кроки:

1. Комітить усі локальні зміни.
2. Забирає зміни зі сервера (`git fetch`).
3. Робить `rebase` поверх віддаленої гілки.
4. Відправляє результат (`git push`).

Якщо два пристрої відправили зміни одночасно, скрипт чекає випадковий час і пробує ще раз (до трьох спроб). Одночасно працює лише один запуск: це гарантує файл-замок `.git/obsidian-sync.lock`, який вважається застарілим через 30 хвилин.

## Встановлення

1. Встановіть **Termux** і **Termux:API** з **F-Droid**, а **Obsidian** з Google Play.
2. У Termux виконайте:

   ```bash
   curl -fsSLO https://raw.githubusercontent.com/oleksiisedun/android-obsidian-sync/main/setup.sh && bash setup.sh
   ```

3. Відкрийте створену теку як сховище в Obsidian.
4. У налаштуваннях Android: Застосунки → Termux і Termux:API → Батарея → «Без обмежень».

Інсталятор повторювано безпечний і робить сім кроків: ставить пакети, просить доступ до пам'яті телефону, питає адресу репозиторію, генерує SSH-ключ (його треба додати як deploy key із правом запису), клонує сховище, встановлює команду `obsidian-sync` і вмикає розклад. Також він додає до `.gitignore` файли, що постійно змінюються (`.obsidian/workspace.json`, `.trash/`), щоб вони не створювали конфліктів.

## Команди

| Команда | Що робить |
| --- | --- |
| `obsidian-sync` | Синхронізує зараз |
| `obsidian-sync status` | Перевіряє, чи все працює |
| `obsidian-sync log` | Показує журнал помилок і конфліктів |
| `obsidian-sync schedule 30` | Змінює інтервал (мінімум 15 хвилин) |

## Конфлікти

Головна вимога: **не втратити жодних даних**.

- Зміни в різних місцях однієї нотатки Git зливає сам.
- Якщо на двох пристроях змінили ті самі рядки, нотатка комітиться з маркерами `<<<<<<<`, `=======`, `>>>>>>>`, і конфлікт видно в журналі.
- Для бінарних файлів (зображення, PDF) ваша версія зберігається поруч як `файл.conflict-дата`.

## Цікаві деталі реалізації

- **Шебанг.** У репозиторії він `#!/usr/bin/env bash`, але на Android немає `/usr/bin/env`, а планувальник запускає скрипт напряму. Тому `setup.sh` переписує перший рядок встановленої копії на повний шлях до `bash` із Termux.
- **Переносимість.** Той самий скрипт працює в Termux, Linux і macOS. На macOS немає `timeout`, тому є запасний варіант без нього.
- **Локаль.** Скрипт розпізнає помилки за англійськими повідомленнями Git, тому на початку виставлено `LC_ALL=C`.
- **Перевірки.** `make check` запускає `bash -n`, `shellcheck` і `shfmt -d`, а `make fmt` форматує код.

## На комп'ютері

Той самий скрипт можна запускати на Linux і macOS через cron:

```bash
curl -fsSL https://raw.githubusercontent.com/oleksiisedun/android-obsidian-sync/main/obsidian-sync -o ~/.local/bin/obsidian-sync
chmod +x ~/.local/bin/obsidian-sync
mkdir -p ~/.config/obsidian-sync && echo "$HOME/Notes" > ~/.config/obsidian-sync/vault
( crontab -l 2>/dev/null; echo "*/5 * * * * $HOME/.local/bin/obsidian-sync" ) | crontab -
```

Код і актуальна інструкція: [github.com/oleksiisedun/android-obsidian-sync](https://github.com/oleksiisedun/android-obsidian-sync).
