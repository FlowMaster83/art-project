# Notes

## Feature 1

### Prompt

````text
Створи сторінку-каталог з картками, на яких є фото та дані: назва, жанри, рік, рейтинг, статус і мережа.
Дані бери з Art Institute of Chicago API.
Документація API: https://api.artic.edu/docs/#introduction.
Стек: Next, TypeScript, CSS-modules, Express.
Готово, коли сторінка завантажує дані з API і показує їх картками у кількості 20. На кожній картці є картинка (позиціонування - по центру картки), під картинкою три поля: автор назва і рік (позиціонування по лівому краю картки). Поки дані завантажуються, має бути видно індикатор. Якщо запит не вдався, з'являється повідомлення про помилку.
Перевір результат у браузері: покажи, що перевірив, що побачив і чого не перевірив.
Якщо в консолі є помилки, наведи їх.
Перед планом спитай мене про все, що незрозуміло.
Після затвердження плану спершу створи в NOTES.md розділ «Feature 1» з підрозділами Prompt, Plan changes і Plan.
У Prompt встав цей промпт без змін.
У Plan changes перелічи українською, що я просив змінити в плані, або напиши None.
У Plan встав затверджений план без змін, тільки зроби його заголовки на три рівні нижчими.
````

### Plan changes

- Прибрати Express зі стеку. Запит до API робити з браузера, без окремого сервера. (Перша версія плану. Пізніше скасовано: див. нижче.)
- Замінити Art Institute of Chicago API на TVmaze (https://www.tvmaze.com/api). Причина: ARTIC за Cloudflare блокує і браузер (помилка CORS), і Express (HTTP 403).
- Картки показують серіали (TV shows), а не картини.
- Замість поля «автор» показувати жанри.
- Повернути Express як проксі між Next.js і TVmaze.
- Поміняти місцями наповнення першого й другого поля картки: перше поле — назва, друге — жанри. Третє поле (рік) без змін. (Вимога після затвердження плану; текст Plan нижче не змінено.)
- Додати до картки ще три поля після року: рейтинг (rating), статус (status) і мережу (network, а якщо її немає — webChannel). Текст Plan нижче не змінено.

### Plan

#### Feature 1: Catalog page of TV shows (TVmaze API, Express proxy)

##### Context
The catalog page must show 20 cards. The data source changes from the Art Institute of Chicago API to TVmaze (`https://api.tvmaze.com`). Reason: ARTIC sits behind Cloudflare. The browser got a CORS error. Express got HTTP 403. TVmaze answers `curl` with 200 and sends `Access-Control-Allow-Origin: *`.

State of the repo now (uncommitted):
- Next.js 16 app in the repo root (`src/`), code written for ARTIC.
- Express and `tsx` installed. `server/index.ts` proxies ARTIC (returns 403, unusable).
- `NOTES.md` has the section "Feature 1" with the old plan.

Answers from the user:
- Cards show TV shows (`/shows?page=0`, first 20 by id).
- Field 1 (was "author") = genres.
- Express stays as a proxy.

Stack: Next.js, TypeScript, CSS Modules, Express.

##### Steps
1. Update `NOTES.md`, section "Feature 1".
   - Prompt: keep unchanged.
   - Plan changes: add (in Ukrainian) that the API changed to TVmaze, that cards show shows, that "author" is replaced by genres, and that Express is kept as a proxy.
   - Plan: replace with this plan, headings three levels lower.
2. `server/index.ts`: `GET /api/shows`.
   - Fetch `https://api.tvmaze.com/shows?page=0`. Take the first 20. Return only `id`, `name`, `genres`, `premiered`, `image.original`.
   - Upstream not OK, non-JSON, or network error: log it and return `502 {"error": "..."}`.
   - Port from `PORT`, default 4000.
3. `next.config.ts`: add `rewrites()`: `/api/shows` to `http://localhost:4000/api/shows`. Replace `www.artic.edu` in `images.remotePatterns` with `static.tvmaze.com`. Keep the existing template options.
4. `src/lib/artworks.ts` becomes `src/lib/shows.ts`.
   - Type `Show { id, name, genres, premiered, image }`.
   - `fetchShows(signal)` calls `/api/shows`. Throws on non-OK.
   - Helpers: `getGenres(show)` (first 3, joined with ", ", fallback "No genres") and `getYear(show)` (first 4 chars of `premiered`, fallback "Year unknown").
5. Rename `ArtworkCard` to `ShowCard` (`src/components/ShowCard/`).
   - Image centered in an image box (`next/image`, `object-fit: contain`, poster ratio 2/3). Under it: genres, title, year. Left-aligned.
   - No image: neutral placeholder. The card is still shown.
6. `Catalog.tsx` / `Catalog.module.css`: use `fetchShows` and `ShowCard`. Keep loading, error (with retry) and success states.
7. `page.tsx` heading and `layout.tsx` title: change to TV shows.
8. `package.json`: add script `"server": "tsx server/index.ts"`. Dev needs two terminals: `npm run server` and `npm run dev`.
9. Run `npm run lint` and `npm run build`.

##### Decisions (not given by the user)
- Genres: first 3, joined with ", ".
- Year: `premiered` year only.
- Poster: `image.original` through `next/image` (sharper than `medium` on retina).
- Poster aspect ratio 2/3 in the image box (TVmaze images are portrait).
- Browser calls Next (`/api/shows`) and Next rewrites to Express. Reason: no CORS setup and no `cors` package.
- No new dependencies (Express, `@types/express`, `tsx` are already installed).
- UI text in English, as before.
- Express returns a trimmed payload (5 fields), not the raw TVmaze JSON.
- No automated tests (the project has none). Checks are manual.

##### Verification
1. `npm run lint` and `npm run build` pass.
2. `curl localhost:4000/api/shows` returns 200 and 20 items.
3. Start both servers. Open `http://localhost:3000` in Chrome (Claude in Chrome).
4. Check: spinner (throttle network or reload and screenshot fast); 20 cards; poster centered; genres, title, year left-aligned.
5. Error check: stop Express, reload. Error message and retry button appear. Start Express, click retry, cards appear.
6. Read console and network. Report every error verbatim.
7. Report what was seen and what was not checked (other browsers, narrow widths, slow network).

### Code review

Перевірку виконав `/code-review`. Знайдено шість зауважень (одне важливе, п'ять дрібних). Рішення щодо кожного:

1. `server/index.ts:21` (важливе): запит до TVmaze без тайм-ауту, спінер може крутитися вічно. Рішення: виправити.
2. `next.config.ts:12` (дрібне): rewrite веде на фіксований порт 4000, а Express читає `PORT`. Рішення: виправити.
3. `src/lib/shows.ts:17` (дрібне): відповідь не перевіряється на масив, сторінка може впасти під час рендеру. Рішення: виправити.
4. `server/index.ts:18` (дрібне): немає кешу, кожен запит повністю завантажує список з TVmaze. Рішення: виправити.
5. `ShowCard.tsx:12` (дрібне): `alt` постера повторює назву, скрінрідер читає її двічі. Рішення: виправити.
6. `ShowCard.tsx:22` (дрібне): у картці шість рядків, а текст Plan описує три. Рішення: не виправляти (у запиті на виправлення були лише пункти 1–5). Розходження пояснено в «Plan changes».

### After review

- Виправити пункти 1–5 із Code review. Зроблено:
  - пункт 1: тайм-аут 10 с (`AbortSignal.timeout`) у `server/index.ts`;
  - пункт 2: порт береться зі змінної `API_PORT` в Express і в `next.config.ts` (не з `PORT`, бо її читає `next dev`);
  - пункт 3: `fetchShows` кидає помилку, якщо тіло відповіді не масив;
  - пункт 4: кеш успішної відповіді в пам'яті Express на 60 с;
  - пункт 5: `alt=""` у постера.

### Browser check

Chrome, `http://localhost:3000`.

1. Перший варіант (ARTIC API): відкрив сторінку, побачив повідомлення про помилку з кнопкою «Try again», карток 0.
2. Перший варіант (ARTIC API): натиснув «Try again», запит знову завершився помилкою `net::ERR_FAILED, CORS (MissingAllowOriginHeader)`; у консолі лише `[HMR] connected`.
3. TVmaze через Express: відкрив сторінку, побачив 20 карток з картинками, центр картинки збігається з центром блоку картинки, три поля вирівняні вліво; у консолі лише попередження Next про LCP для першої картинки. Сітка була однією вузькою колонкою.
4. Після виправлення `width: 100%` для `main`: перезавантажив сторінку, побачив сітку з чотирьох колонок.
5. Зупинив Express і перезавантажив сторінку: побачив «Could not load shows. Please try again.» і кнопку «Try again».
6. Запустив Express, у сторінці затримав `fetch` на 4 с і натиснув «Try again»: побачив спінер з текстом «Loading shows...», через 5 с з'явилися 20 карток, блоку помилки не було.
7. Після зміни місць полів: перезавантажив сторінку, побачив у першому рядку жирну назву, у другому жанри, у третьому рік, усі вирівняні вліво.
8. Після додавання рейтингу, статусу й мережі: перезавантажив сторінку, побачив по шість рядків у кожній з 20 карток («Rating: 6.6», «Status: Ended», «Network: CBS» у першій), запасних текстів немає, лише попередження про LCP в консолі.
9. Після виправлень з рев'ю: перезавантажив сторінку, побачив 20 карток, шість рядків у кожній, `alt=""` у всіх зображень, помилок у консолі немає.
10. Зупинив Express, перезавантажив сторінку, підмінив `fetch` на відповідь `{}` і натиснув «Try again»: побачив повідомлення про помилку, сторінка не впала; у консолі лише `[HMR]` і `[Fast Refresh]`.
