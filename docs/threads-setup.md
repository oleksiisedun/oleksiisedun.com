# Налаштування постингу в Threads

Мануал для власника сайту: що зробити на боці Meta й GitHub перед етапом 4 [плану оновлення](redesign-plan.md). Перевірено за документацією 14.12.2026. Інтерфейс Meta часто змінюється, тож назви кнопок можуть трохи відрізнятися.

У підсумку в GitHub Secrets мають з'явитися токен Threads, id користувача та GitHub-токен для оновлення секретів.

## 0. Передумови

- Профіль Threads **публічний**. Дозволи діють 90 днів, і для приватного профілю оновлення токена їх не продовжує.
- Обліковий запис Facebook для входу в панель розробника.
- `curl` і (бажано) `gh` у терміналі.

## 1. Акаунт розробника Meta

1. Відкрий <https://developers.facebook.com/> і увійди.
2. Натисни **Get Started** і пройди реєстрацію: прийми умови, підтверди телефон та email.

## 2. Створення застосунку

1. Відкрий <https://developers.facebook.com/apps/creation/>.
2. **App details**: назва (без слів Threads, Meta, Insta тощо) і контактний email.
3. **Use cases**: вибери **Access the Threads API**. Прибрати use case потім не можна.
4. **Business**: **I don't want to connect a business portfolio yet**.
5. **Requirements** → **Next**, потім **Overview** → **Go to dashboard**.

## 3. Дозволи

**Use cases** → **Customize** біля «Access the Threads API» → **Add** для кожного:

| Дозвіл | Навіщо |
| --- | --- |
| `threads_basic` | Обов'язковий, доданий одразу |
| `threads_content_publish` | Публікація постів |
| `threads_manage_replies` | Відповіді, тобто ланцюжок для довгих нотаток |

## 4. Налаштування застосунку

У **Settings** цього use case:

1. Запиши **Threads App ID** і **Threads App secret**. Це окремі значення, не плутай з App ID застосунку. Secret не коміть і нікому не надсилай.
2. Заповни три поля адресою `https://oleksiisedun.com/` і натисни **Save**:
   - **Redirect Callback URLs**
   - **Uninstall (Deauthorize) Callback URL**
   - **Delete Callback URL**

## 5. Додай себе тестером

1. У панелі: **App roles** → **Roles** → **Add People** → **Threads Tester** → твій нікнейм у Threads.
2. Прийми запрошення: <https://www.threads.com/settings/account> → **Website permissions** → **Invites** → **Accept**.

Без прийнятого запрошення токен не видадуть. App Review та верифікація бізнесу для постингу у власний акаунт, судячи з документації, не потрібні (це висновок з тексту, прямо про такий випадок там не сказано). Публікувати застосунок (Publish) поки не треба.

## 6. Отримання токена

### Спосіб А: кнопка в панелі (простіший)

**Use cases** → **Customize** → **Settings** → внизу **User Token Generator** → **Generate Token** біля свого профілю. Скопіюй токен.

Цього блока немає в офіційних сторінках, які я перевіряв, він описаний лише в сторонніх гайдах. Якщо його немає, скористайся способом Б.

### Спосіб Б: OAuth вручну

1. Відкрий у браузері (підстав свій App ID):

   ```
   https://threads.com/oauth/authorize?client_id=APP_ID&redirect_uri=https://oleksiisedun.com/&scope=threads_basic,threads_content_publish,threads_manage_replies&response_type=code
   ```

2. Дозволь доступ. Тебе перекине на `https://oleksiisedun.com/?code=XXXX#_`. Скопіюй `XXXX` **без** `#_`. Код одноразовий і живе 1 годину.
3. Обміняй код на короткий токен (живе 1 годину):

   ```sh
   read -rs "APP_SECRET?App secret: "; echo
   curl -X POST https://graph.threads.com/oauth/access_token \
     -F client_id=APP_ID \
     -F client_secret="$APP_SECRET" \
     -F grant_type=authorization_code \
     -F redirect_uri=https://oleksiisedun.com/ \
     -F code=XXXX
   ```

`read -rs` (синтаксис zsh) не дає секрету потрапити в історію команд.

### Довгостроковий токен (60 днів)

Зроби це після будь-якого способу:

```sh
read -rs "APP_SECRET?App secret: "; echo
read -rs "TOKEN?Short token: "; echo
curl "https://graph.threads.com/access_token?grant_type=th_exchange_token&client_secret=$APP_SECRET&access_token=$TOKEN"
```

У відповіді будуть `access_token` і `expires_in` (близько 5 180 000 секунд). Далі потрібен саме цей токен.

Кнопка з панелі може одразу видати довгостроковий токен, тоді обмін поверне помилку. Перевір це оновленням (працює, коли токену вже є 24 години):

```sh
curl "https://graph.threads.com/refresh_access_token?grant_type=th_refresh_token&access_token=$TOKEN"
```

## 7. User ID і тестовий пост

```sh
read -rs "TOKEN?Long-lived token: "; echo
curl "https://graph.threads.com/v1.0/me?fields=id,username&access_token=$TOKEN"
```

Запиши `id`. Далі тест. **Увага: пост справді з'явиться у твоєму профілі**, потім видали його в застосунку Threads.

```sh
USER_ID=твій_id

# 1. створити контейнер
curl -X POST "https://graph.threads.com/v1.0/$USER_ID/threads" \
  -d media_type=TEXT \
  --data-urlencode "text=Тест API" \
  -d access_token="$TOKEN"

# 2. через ~30 секунд опублікувати (id з попередньої відповіді)
curl -X POST "https://graph.threads.com/v1.0/$USER_ID/threads_publish" \
  -d creation_id=CONTAINER_ID \
  -d access_token="$TOKEN"
```

Якщо друга команда повернула `id`, боку Meta налаштовано.

## 8. GitHub-токен для оновлення секрету

Щотижневий workflow має записувати оновлений токен назад у Secrets, а вбудований `GITHUB_TOKEN` цього не вміє.

1. GitHub → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. **Repository access**: **Only select repositories** → репозиторій сайту.
3. **Permissions** → **Repository permissions** → **Secrets**: **Read and write**.
4. Задай термін дії та постав нагадування в календарі: після нього оновлення токена Threads зупиниться.

## 9. Секрети в репозиторії

У теці проєкту (кожна команда запитає значення):

```sh
gh secret set THREADS_ACCESS_TOKEN
gh secret set THREADS_USER_ID
gh secret set GH_SECRETS_TOKEN
```

Або через **Settings** → **Secrets and variables** → **Actions** → **New repository secret**. App secret для публікації та оновлення токена не потрібен, тож тримай його в менеджері паролів. Назви секретів — пропозиція: workflow ще не написаний.

## Чеклист

- [ ] Профіль Threads публічний
- [ ] Застосунок з use case «Access the Threads API»
- [ ] Три дозволи додані
- [ ] Callback URL збережені
- [ ] Запрошення тестера прийняте
- [ ] Довгостроковий токен і User ID отримані
- [ ] Тестовий пост вийшов і видалений
- [ ] Три секрети в GitHub

## Обмеження та типові проблеми

- Пост до 500 символів (емодзі рахуються як байти UTF-8); за 24 години до 250 постів і 1000 відповідей.
- Токен, не оновлений 60 днів, оновити вже не можна: доведеться повторити крок 6.
- `redirect_uri` має збігатися із записаним у налаштуваннях символ у символ, разом з `/` в кінці.
- Помилка про тестера або відсутні дозволи: перевір крок 5, потім видай новий токен (дозволи, додані після видачі, в старий токен не потрапляють).

## Джерела

- [Get started](https://developers.facebook.com/docs/threads/get-started)
- [Threads use case](https://developers.facebook.com/docs/development/create-an-app/threads-use-case)
- [Access tokens and permissions](https://developers.facebook.com/docs/threads/get-started/get-access-tokens-and-permissions)
- [Long-lived tokens](https://developers.facebook.com/docs/threads/get-started/long-lived-tokens)
- [Posts](https://developers.facebook.com/docs/threads/posts)
- [Сторонній гайд про User Token Generator](https://dev.to/actuallyshipped/how-to-get-a-threads-api-access-token-and-what-to-do-when-the-tester-cant-be-added-29lm)
