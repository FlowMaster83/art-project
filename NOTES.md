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

## Feature 2

### Prompt

````text
Додай над каталогом поле пошуку за назвою серіалу.
Якщо пошук іде через API, використай наявну функцію запиту з src/lib/shows.ts.
Коли нічого не знайдено, сторінка показує повідомлення про це.
Готово, коли поле пошуку розташоване справа від напису TV shows, при введенні назви, сторінка показує серіали, які відповідають введеному слову в полі пошуку. Якщо такої назви немає, на сторінці має бути напис No shows with this title, а сама сторінка не має показувати жодної картки. Це перевірити можна через введення назви в поле пошуку.
Перевір результат у браузері: покажи, що перевірив, що побачив і чого не перевірив.
Якщо в консолі є помилки, наведи їх.
Перед планом спитай мене про все, що незрозуміло.
Після затвердження плану спершу створи в NOTES.md розділ «Feature 2» з підрозділами Prompt, Plan changes і Plan.
У Prompt встав цей промпт без змін.
У Plan changes перелічи українською, що я просив змінити в плані, або напиши None.
У Plan встав затверджений план без змін, тільки зроби його заголовки на три рівні нижчими.
````

### Plan changes

None

### Plan

#### Feature 2: Search field for the TV shows catalog

##### Context
The catalog shows the first 20 TV shows. The user wants a search field right of the "TV shows" heading. Typing a title shows the matching shows. No match shows the text "No shows with this title" and zero cards. Answers from the user: search goes through the TVmaze API; empty field shows the default 20 shows.

TVmaze has `GET https://api.tvmaze.com/search/shows?q=<text>`. It returns `[{ score, show }]`. The search is fuzzy, so a result may not contain the exact typed substring.

##### Steps
1. `NOTES.md`: add section "Feature 2" with Prompt (unchanged), Plan changes (in Ukrainian, or None) and Plan (this plan, headings three levels lower).
2. `server/index.ts`: `GET /api/shows` accepts optional `q`.
   - `q` empty or missing: current behavior (first 20, 60 s cache).
   - `q` not empty (trimmed): fetch `https://api.tvmaze.com/search/shows?q=<encoded q>` with the same 10 s timeout. Take `item.show`, map with the existing mapper (extract it to a function, no behavior change), limit 20. No match returns `[]` with status 200.
   - Upstream errors: same `502` handling as now. No cache for search results.
3. `src/lib/shows.ts`: change `fetchShows(signal?, query?)`. The same function is reused. With a non-empty `query` it requests `/api/shows?q=<encodeURIComponent(query)>`. Existing checks stay.
4. `src/components/Catalog/Catalog.tsx` (+ CSS module):
   - Add `query` state and a debounced value (300 ms). The effect calls `fetchShows(signal, debouncedQuery)`. The AbortController cancels outdated requests.
   - Move the `<h1>TV shows</h1>` from `page.tsx` into `Catalog`, in a header row: heading on the left, `<input type="search">` on the right (flex, `justify-content: space-between`, wraps on narrow screens). The input has an accessible label and stays mounted in every state.
   - Loading and error states render only in the results area, below the header. Typing does not lose focus.
   - Success with an empty list: render `<p role="status">No shows with this title</p>` and no `<ul>`, so no cards.
5. `src/app/page.tsx`: remove the `<h1>` (it moves to `Catalog`). Remove the unused `.heading` rule only if it becomes unused.
6. Run `npm run lint` and `npm run build`.

##### Decisions (not given by the user)
- Search is server-side through Express, which calls the TVmaze search endpoint. Reason: the user chose the API.
- Debounce 300 ms. Reason: avoids a request per keystroke.
- Whitespace-only input counts as empty.
- Result limit 20, same as the default list.
- Search results are not cached.
- UI text in English, as in the existing UI.
- Heading moves into `Catalog` so that the heading and the field share a row. No new dependencies.
- No automated tests (the project has none). Checks are manual.

##### Verification
1. `npm run lint` and `npm run build` pass.
2. `curl "localhost:4000/api/shows?q=breaking"` returns 200 with matching shows. `q=zzzzqqqq` returns `[]`. No `q` returns 20.
3. Start `npm run server` and `npm run dev`. Open `http://localhost:3000` in Chrome (Claude in Chrome).
4. Check: the field is right of the "TV shows" heading; typing a known title shows matching cards; typing a nonsense title shows "No shows with this title" and zero cards; clearing the field returns 20 cards; the spinner shows while searching; the input keeps focus.
5. Error check: stop Express, type a title: error message appears.
6. Read the console and network. Report every error verbatim.
7. Report what was seen and what was not checked (other browsers, narrow widths, slow network).

### Code review

Перевірку виконав `/code-review` двічі.

Перший запуск: п'ять дрібних зауважень. Рішення щодо кожного (ви сказали виправити всі пункти):

1. `server/index.ts:100` (дрібне): запити пошуку до TVmaze без кешу й обробки ліміту, відповідь 429 перетворюється на 502. Рішення: виправити (кеш пошуку й окрема відповідь 429).
2. `server/index.ts:53` (дрібне): повторний параметр `?q=a&q=b` дає масив, і сервер віддає звичайний список. Рішення: виправити (береться перший елемент).
3. `server/index.ts:83` (дрібне): елемент відповіді без `show` валить увесь пошук у 502. Рішення: виправити (такі елементи відкидаються).
4. `Catalog.tsx:65` (дрібне): повідомлення «No shows with this title» показується і без пошуку, а нечіткий пошук TVmaze може повернути картки без введеного слова. Рішення: виправити (повідомлення лише при непорожньому запиті, сервер залишає лише назви з введеним текстом).
5. `Catalog.module.css:17` (дрібне): поле пошуку з жорстким кольором рамки, у темній темі її майже не видно. Рішення: виправити (кольори зі змінних `--foreground` і `--background`).

Другий запуск: шість зауважень (одне важливе, п'ять дрібних). Ви сказали виправити всі пункти й питати про суперечливі. Рішення щодо кожного:

1. `server/index.ts:99` (важливе): фільтр за підрядком відкидає справжні збіги («marvels agents», подвійний пробіл, діакритика). Рішення: виправити (нормалізація рядків).
2. `server/index.ts:112` (дрібне): якщо `name` не рядок, фільтр кидає помилку і пошук дає 502. Рішення: виправити (перевірка `typeof show.name === "string"`).
3. `server/index.ts:105` (дрібне): кеш пошуку суперечить плану («без кешу»). Ви вибрали: лишити кеш, записати в NOTES.md.
4. `Catalog.tsx:12` (дрібне): затримка 500 мс, у плані 300 мс. Ви вибрали: повернути 300 мс.
5. `server/index.ts:78` (дрібне): відповідь 429 змінила поведінку звичайного списку (було 502). Ви вибрали: прибрати 429 повністю.
6. `globals.css:15` (дрібне): `scrollbar-gutter: stable` (глобально) і `min-height: 60vh` поза планом. Ви вибрали: лишити обидва, записати в NOTES.md.

### After review

- Виправити всі п'ять пунктів першого рев'ю й додатково прибрати стрибки інтерфейсу під час пошуку. Зроблено:
  - кеш пошуку на 60 с (до 100 записів) і окрема відповідь 429;
  - перший елемент для повторного `q`;
  - відкидання елементів без `show`;
  - повідомлення «No shows with this title» лише при непорожньому запиті (без запиту: «No shows to display»), фільтр за назвою на сервері;
  - кольори поля пошуку зі змінних `--foreground` і `--background`;
  - стрибки: під час нового пошуку лишаються попередні картки (напівпрозорі), `min-height: 60vh` для області результатів, `scrollbar-gutter: stable` на `html`.
- Зробити затримку пошуку 500 мс через власний хук `useDebounce` (`src/hooks/useDebounce.ts`). Зроблено. Пізніше, у другому рев'ю, ви вирішили повернути 300 мс.
- Виправити всі пункти другого рев'ю і питати про суперечливі. Зроблено:
  - порівняння нормалізованих рядків (без регістру, діакритики й апострофів, інша пунктуація як пробіл);
  - перевірка, що `name` є рядком;
  - запит із самої пунктуації дає порожній список;
  - затримка знову 300 мс;
  - відповідь 429 прибрано;
  - кеш пошуку, `scrollbar-gutter` і `min-height: 60vh` залишено за вашим вибором.

### Browser check

Chrome. Рядки 1–5: власна збірка на `http://localhost:3100` з Express на порту 4100. Далі: `http://localhost:3000`.

1. Відкрив сторінку: побачив заголовок «TV shows», поле пошуку праворуч від нього і 20 карток (спочатку постери були сірі).
2. Клікнув у поле і ввів «breaking»: побачив 10 карток («Breaking Bad», «Breaking Bear», «Breaking Amish» та ін.), поле лишилося у фокусі.
3. Виділив текст і ввів «zzzzqqqq»: побачив «No shows with this title» і 0 карток.
4. Очистив поле: побачив 20 карток. У консолі повідомлень не було.
5. Зупинив Express і ввів «arrow»: побачив «Could not load shows. Please try again.» і кнопку «Try again».
6. На 3000 зі старим Express ввів «breaking», потім «zzzzqqqq»: в обох випадках лишилося 20 карток, повідомлення про порожній результат не було.
7. На 3000 викликав `fetch('/api/shows?q=breaking')` зі сторінки: відповідь 200, 20 серіалів, перший «Under the Dome». У консолі лише попередження Next про LCP для першої картинки.
8. Після перезапуску Express на 3000 ввів «breaking»: побачив 10 карток, перший «Breaking Bad».
9. На 3000 ввів «zzzzqqqq»: побачив «No shows with this title» і 0 карток.
10. На 3000 очистив поле: побачив 20 карток. У консолі лише попередження про LCP.
11. Після вашого повідомлення про помилку `useEffect` відкрив сторінку заново і ввів «arrow»: побачив 10 карток, помилок у консолі не було.
12. Після виправлень першого рев'ю: ввів «breaking», потім «zzzzqqqq», потім очистив поле, і записував положення елементів кожні 50 мс (210 замірів). Поле (x=1217, y=25), заголовок (x=369) і ширина смуги прокрутки (15 px) не змінювалися. Кількість карток змінювалася 20, 10, 0, 20. У консолі лише попередження про LCP.
13. Після `useDebounce` на 500 мс підмінив `fetch` і ввів «breaking»: запит пішов через 538 мс після останнього введення, побачив 10 карток («Breaking Bad» перша).
14. Ввів «zzzzqqqq»: запит пішов через 528 мс, побачив «No shows with this title» і 0 карток. Помилок у консолі не було.
15. Після виправлень другого рев'ю (300 мс) ввів «marvels agents»: запит пішов через 331 мс, побачив 4 картки, перша «Marvel's Agents of S.H.I.E.L.D.».
16. Ввів «zzzzqqqq»: побачив «No shows with this title» і 0 карток. Помилок у консолі не було.

## Feature 3

### Prompt

````text
Додай перемикач світлої і темної теми.
Вибрана тема зберігається після перезавантаження сторінки.
Готово, коли зліва від поля пошуку буде перемикач з темної на світлу тему у вигляді одноконтурних іконок сонця та місяця відповідно, а при кліку перемикається світла тема (задній фон білий, картки білі, але мають голубий бордер) на темну (як зараз) і у зворотньому порядку, при перевантаженні сторінки, тема має зберігатись.
Перевір результат у браузері: покажи, що перевірив, що побачив і чого не перевірив.
Якщо в консолі є помилки, наведи їх.
Перед планом спитай мене про все, що незрозуміло.
Після затвердження плану спершу створи в NOTES.md розділ «Feature 3» з підрозділами Prompt, Plan changes і Plan.
У Prompt встав цей промпт без змін.
У Plan changes перелічи українською, що я просив змінити в плані, або напиши None.
У Plan встав затверджений план без змін, тільки зроби його заголовки на три рівні нижчими.
````

### Plan changes

None

### Plan

#### Feature 3: Light/dark theme switch

##### Context
The page has only a dark theme that follows `prefers-color-scheme`. The user wants a toggle to the left of the search field. It uses outline sun and moon icons. The chosen theme must survive a page reload.

Answers from the user:
- Default theme (nothing saved): system theme (`prefers-color-scheme`).
- Icon shows the theme the click switches to: sun in dark theme, moon in light theme.
- Light theme: white background, white cards, card border light blue `#93c5fd`.
- Dark theme: as now. Cards stay white with the grey border `#ddd`.

Stack: Next.js 16 (App Router), TypeScript, CSS Modules. No new dependencies.

##### Steps
1. Read the Next.js guides in `node_modules/next/dist/docs/` for `layout`, `next/script` and hydration warnings (AGENTS.md rule). Then code.
2. `src/app/globals.css`: replace the `prefers-color-scheme` media blocks with attribute selectors.
   - `:root` and `:root[data-theme="light"]`: `--background: #fff; --foreground: #171717; --card-border: #93c5fd; color-scheme: light`.
   - `:root[data-theme="dark"]`: `--background: #0a0a0a; --foreground: #ededed; --card-border: #ddd; color-scheme: dark`.
3. `src/app/layout.tsx`: add an inline script in `<head>` that runs before first paint.
   - It reads `localStorage["theme"]`. If the value is `light` or `dark`, it uses it. Otherwise it uses `matchMedia("(prefers-color-scheme: dark)")`.
   - It sets `document.documentElement.dataset.theme`. It is wrapped in `try/catch` (localStorage can be blocked).
   - Add `suppressHydrationWarning` to `<html>` (the script changes its attributes before React hydrates).
   - Purpose: no flash of the wrong theme on reload.
4. New `src/components/ThemeToggle/ThemeToggle.tsx` + `ThemeToggle.module.css` (client component).
   - Reads the current theme from `document.documentElement.dataset.theme` with `useSyncExternalStore` (server snapshot = `null`, so no hydration mismatch).
   - Click: set `data-theme`, write `localStorage["theme"]`.
   - Button with inline SVG outline icons (`stroke="currentColor"`, `fill="none"`): sun in dark theme, moon in light theme.
   - `aria-label` "Switch to light theme" / "Switch to dark theme". Visible focus ring. Border and color use `var(--foreground)`, to match the search field.
   - Before the theme is known (server render) the button renders without an icon, with a fixed size, so the layout does not jump.
5. `src/components/Catalog/Catalog.tsx` + `Catalog.module.css`: in `.header`, wrap `ThemeToggle` and the search input in one `div` (flex, gap 8px, `ThemeToggle` first). Heading stays on the left. Keep wrapping on narrow screens.
6. `src/components/ShowCard/ShowCard.module.css`: `border: 1px solid var(--card-border)`. Nothing else changes.
7. Run `npm run lint` and `npm run build`.

##### Decisions (not given by the user)
- Theme state lives in `data-theme` on `<html>` plus `localStorage` key `theme`. No React context or library.
- Inline script in `<head>` to avoid a flash on reload.
- No "follow system" third state. After the first click the saved choice wins.
- Dark theme cards unchanged (user's answer).
- Spinner and "Try again" button colors unchanged (they already read fine on white).
- No tests: the project has no test setup. Adding one is a new framework, so it needs your decision.
- UI text (aria-labels) in English, as the existing UI.

##### Verification (browser, Chrome)
Needs two terminals: `npm run server` and `npm run dev`.
1. Open the page. Check the toggle is left of the search field and the icon matches the theme.
2. Click: dark to light. Check white background, white cards, light blue border (computed style `#93c5fd`).
3. Click again: back to dark, cards with grey border.
4. Reload in each theme. Check the theme stays and there is no visible flash.
5. Clear `localStorage` and emulate system dark/light. Check the default follows the system.
6. Narrow window: header wraps and nothing overlaps.
7. Read the console. Report all errors (especially hydration warnings).
Will not be checked: Safari/Firefox, real screen readers, blocked localStorage in the browser.

### Code review

`/code-review` знайшов п'ять дрібних зауважень (nit). Помилок, що ламають роботу, не було.

1. `ThemeToggle.tsx:62`: логіка вибору теми є двічі (`resolveTheme()` і рядок `themeInitScript`), копії можуть розійтися. Рішення: виправити, дублювання прибрати обов'язково. Зроблено: одна функція `initTheme` у `src/lib/theme.ts`, скрипт у `<head>` будується з неї через `toString()`.
2. `ThemeToggle.tsx:87`: до гідрації `aria-label` кнопки хибний («Switch to dark theme» у темній темі). Рішення: виправити. Зроблено: поки тема невідома, підпис «Toggle theme».
3. `theme.ts:34`: `matchMedia` викликається поза `try/catch`, скрипт може впасти. Рішення: виправити. Зроблено: усе тіло `initTheme` у `try/catch`, у разі помилки тема `light`.
4. `globals.css:1`: без JavaScript користувач із темною системною темою бачить світлу. Рішення: виправити. Зроблено: додано `@media (prefers-color-scheme: dark)` для `:root:not([data-theme])`.
5. `ThemeToggle.tsx:71`: тема не синхронізується між вкладками (немає слухача `storage`). Рішення: не виправляти. Ви не включили цей пункт у список виправлень.

### After review

- Виправити зауваження 2, 3 та 4.
- Зробити рефактор зауваження 1 і обов'язково прибрати дублювання логіки теми.

### Browser check

Перша перевірка (Chrome, `http://localhost:3000`, Express запущений мною):

- Відкрив сторінку, очистив `localStorage`, перезавантажив: побачив темну тему, іконку сонця зліва від поля пошуку і картки.
- Клікнув перемикач: побачив світлу тему, фон `rgb(255,255,255)`, білі картки, бордер `rgb(147,197,253)`, `aria-label` «Switch to dark theme», у `localStorage` `light`.
- Перезавантажив сторінку у світлій темі: тема лишилась світлою.
- Клікнув перемикач ще раз: побачив темну тему, фон `rgb(10,10,10)`, бордер карток `rgb(221,221,221)`, у `localStorage` `dark`.
- Перезавантажив сторінку в темній темі: тема лишилась темною, сонце на кнопці.
- Збільшив ділянку кнопки у світлій темі: побачив іконку місяця зліва від поля пошуку.
- Прочитав консоль: помилок немає, одне попередження Next.js про `loading="eager"` для першої картинки (LCP).
- Спробував змінити розмір вікна до 400px (`resize_window`): viewport на скріншоті не змінився, тому вузький екран цим способом не перевірено.

Друга перевірка (системна тема, вузька ширина):

- Підмінив `matchMedia` на темну тему, очистив `localStorage` і запустив скрипт з `<head>`: `data-theme` став `dark`.
- Підмінив `matchMedia` на світлу тему і запустив скрипт: `data-theme` став `light`.
- Записав у `localStorage` `light`, підмінив системну тему на темну і запустив скрипт: `data-theme` став `light`.
- Відкрив сторінку в iframe шириною 360px: заголовок зверху, кнопка (x 16–54) і поле пошуку (x 62–325) на другому рядку, без накладання. Горизонтального скролу немає (`scrollWidth` 341), у світлій темі видно місяць.
- Отримав HTML через `fetch('/')`: скрипт теми стоїть до `<body>`. Після гідрації кнопка не `disabled`.
- Перезавантажив сторінку і прочитав консоль: лише `[HMR] connected`, помилок немає.

Третя перевірка (після виправлень з рев'ю):

- Очистив `localStorage` і відкрив сторінку: `dark`, підпис «Switch to light theme», 20 карток, бордер `rgb(221,221,221)`.
- Клікнув перемикач: `light`, підпис «Switch to dark theme», бордер `rgb(147,197,253)`, у `localStorage` `light`.
- Вручну зняв атрибут `data-theme` з `<html>`: підпис став «Toggle theme», бордер `rgb(221,221,221)` (спрацював фолбек `prefers-color-scheme`).
- Перезавантажив сторінку: `light`, у `localStorage` `light`, 20 карток, на скріншоті місяць зліва від пошуку.
- Прочитав консоль за шаблоном `error|warn|hydrat`: повідомлень немає.

Не перевірено в браузері: режим із вимкненим JavaScript, блокований `localStorage`, справжня системна світла тема ОС, відновлення атрибута після remount у dev Strict Mode, інші браузери.

## Feature 4

### Prompt

````text
Додай модальне вікно з деталями картки: клік на картку відкриває вікно з докладнішими даними про цей елемент.
У вікні покажи картинку, назву та усі поля, які в нас є + ті, що пропонує API за своїм функціоналом.
Готово, коли клік на будь-яку картку відкриває вікно з даними саме цього елемента; вікно закривається кнопкою, клавішею Esc і кліком поза ним, а клік усередині його не закриває; у вікні немає undefined, null і порожніх полів (поле без даних не показується разом із підписом).
Як перевірити: відкрий щонайменше три різні картки й звір дані з відповіддю API; закрий вікно кожним із трьох способів; відкрий елемент, у якого бракує частини даних, а якщо такого немає, тимчасово підстав null та порожній рядок і потім прибери ці зміни; переглянь вікно у світлій і темній темі та відкрий картку з результатів пошуку.
Перевір результат у браузері: покажи, що перевірив, що побачив і чого не перевірив.
Якщо в консолі є помилки, наведи їх.
Перед планом спитай мене про все, що незрозуміло.
Після затвердження плану спершу створи в NOTES.md розділ «Feature 4» з підрозділами Prompt, Plan changes і Plan.
У Prompt встав цей промпт без змін.
У Plan changes перелічи українською, що я просив змінити в плані, або напиши None.
У Plan встав затверджений план без змін, тільки зроби його заголовки на три рівні нижчими.
````

### Plan changes

None

### Plan

#### Feature 4: Show details modal

##### Context
A click on a card must open a modal with full data for that show. The modal shows the image, the title and all fields the card has. It also shows extra fields from TVmaze: summary, type, language, runtime, premiere and end dates, schedule, network country, and cast. Links are not included (user choice).

Answers from the user:
- Extra data: summary, type, language, runtime; schedule and dates; cast.
- Source: new Express endpoint `GET /api/shows/:id`.

##### Steps
1. `NOTES.md`: add section "Feature 4" with Prompt (verbatim), Plan changes (Ukrainian, or None) and Plan (this plan, headings three levels lower). Do this first, after approval.
2. `server/index.ts`: add `GET /api/shows/:id`.
   - Validate `id` as a positive integer. Else `400`.
   - Fetch `https://api.tvmaze.com/shows/{id}` and `/shows/{id}/cast` in parallel. Use the existing timeout and the same checks as the list route (status, JSON content type).
   - Show 404 from TVmaze: return `404`. Other upstream errors: `502 {"error": ...}`. A cast failure does not fail the request: return an empty cast.
   - Return a `ShowDetails` object: the existing `PublicShow` fields plus `summary` (HTML tags stripped, entities decoded), `type`, `language`, `runtime`, `premiered`, `ended`, `schedule` (days, time), `networkCountry`, `cast` (first 8: person name, character name, person image).
   - Missing values are `null` or `[]`. Small in-memory cache with TTL, like the list route.
3. `next.config.ts`: add a rewrite `/api/shows/:id` to the Express server. Image host `static.tvmaze.com` is already allowed.
4. `src/lib/shows.ts`: add the `ShowDetails` type and `fetchShowDetails(id, signal)`. Add a helper that builds the list of `{label, value}` rows and skips every empty value (`null`, `undefined`, empty string, empty array). The label is never shown without a value.
5. New component `src/components/ShowModal/ShowModal.tsx` + `.module.css`.
   - Native `<dialog>` opened with `showModal()`. Esc closes it (native). A click on the backdrop closes it (`event.target === dialog`). A click inside does not. A close button closes it.
   - Shows the card data at once (from the list item), then loads details. While loading: spinner. On error: message and "Try again" button. The request is aborted on close.
   - Styles use theme variables from `globals.css`. Add modal colour variables for light and dark. Page scroll is locked while the modal is open.
   - The image uses `next/image` with a meaningful `alt`.
6. `ShowCard` becomes a real `<button>` (keyboard accessible) and takes an `onOpen` prop. `Catalog.tsx` keeps `selectedShow` state and renders one `ShowModal`. It works for the default list and for search results, because both use `renderGrid`.
7. UI language: English, like the existing UI text.

##### Reused code
`PublicShow`/`toPublicShow`, the upstream fetch checks and cache pattern in `server/index.ts`; `getGenres`, `getRating`, `getNetwork`, `getYear` in `src/lib/shows.ts`; spinner and button styles in `Catalog.module.css`.

##### Verification
- `npm run lint` and `npx tsc --noEmit`. `npm run build`.
- `curl` the new endpoint for 3 ids, for an invalid id (400) and for a missing id (404).
- In the browser (Chrome tools), with both servers running:
  1. Open at least 3 different cards. Compare data with the TVmaze response.
  2. Close the modal by the button, by Esc, and by a click outside. Check that a click inside does not close it.
  3. Open a show with missing data. If none exists, substitute `null` and an empty string temporarily, check, then remove the change.
  4. Check light and dark theme.
  5. Search for a title and open a card from the results.
  6. Read the console. Report all errors.
- Report what was checked, what was seen, and what was not checked.
- No commit unless the user asks.

### Code review

`/code-review` знайшов шість зауважень: два важливі і чотири дрібні (nit).

1. `ShowCard.tsx:12`: картка стала `<button>`, а всередині лишились `<div>` і `<p>`. Це недопустимий HTML, бо кнопка може містити лише inline-елементи. Екранний читач читає всю картку як одну назву кнопки. Важливе. Рішення: виправити. Зроблено: `<div>` і `<p>` замінено на `<span>` із `display: block`.
2. `ShowModal.tsx:68`: якщо виділити текст у вікні й відпустити мишу над фоном, вікно закривається, бо клік потрапляє на сам `<dialog>`. Важливе. Рішення: виправити. Зроблено: вікно закривається, лише якщо і натискання миші, і клік були на фоні.
3. `ShowModal.tsx:139`: фото акторів приходять із сервера, але вікно їх не показує. Дрібне. Рішення: виправити. Зроблено: показано круглі мініатюри 36×36 біля акторів.
4. `shows.ts:105`: рядки «Year» і «Premiered» дублюють один одного. Дрібне. Рішення: виправити. Зроблено: рядок «Year» прибрано, лишився «Premiered».
5. `ShowModal.tsx:36`: при закритті вікна `body.style.overflow` скидається в порожній рядок, а не в попереднє значення. Дрібне. Рішення: не виправляти. Ви не включили цей пункт у список виправлень.
6. `globals.css:18`: змінні `--modal-*` у блоці `@media` мають хибний відступ. Дрібне. Рішення: не виправляти. Ви не включили цей пункт у список виправлень.

### After review

- Виправити зауваження 1, 2, 3 і 4.
- Змінити курсор на `pointer` при наведенні на іконку очищення поля пошуку (хрестик в інпуті).
- Виправити блокування прокрутки: сторінка за відкритим вікном прокручувалась. Зроблено: `overflow: hidden` тепер ставиться на `html`, а не на `body` (`html` і `body` мають `overflow-x: hidden`, тому прокручується `html`); для `<dialog>` додано `overscroll-behavior: contain`.

### Browser check

Перша перевірка (Chrome, production-збірка на `http://localhost:3010`, Express на порту 4010; порти 3000 і 4000 тоді займали старі процеси):

1. Відкрив сторінку: побачив темну тему і 20 карток.
2. Скриптом клікнув по картках 1, 6 і 13 і порівняв вікно з відповіддю `/api/shows/{id}`: побачив «Under the Dome», «The 100» і «The Flash». Назва, початок summary і актори збіглися з API. У тексті вікон немає `undefined`, `null` і `NaN`.
3. Клікнув першу картку мишею: побачив вікно з постером, полями, summary і акторами.
4. Клікнув усередині вікна: вікно лишилось відкритим.
5. Натиснув Esc: вікно закрилось.
6. Відкрив картку, клікнув по фону поза вікном: вікно закрилось.
7. Відкрив картку, клікнув кнопку ×: вікно закрилось.
8. Підмінив у вкладці `fetch` так, що деталі прийшли з `null`, порожніми рядками й масивами, і відкрив картку «Arrow»: вікно показало лише «Year», «Status» і «Premiered» (поля з даних списку), без порожніх підписів. Підміну зняв, файли не змінював.
9. Ввів у пошук «breaking» і відкрив першу картку з результатів: побачив вікно «Breaking Bad» з правильними даними.
10. Перший клік по перемикачу теми схибив (координати були хибні, тема лишилась темною). Клікнув ще раз по перемикачу: тема стала світлою.
11. Відкрив картку у світлій темі: побачив читабельне біле вікно з голубим бордером.
12. Перезавантажив сторінку, відкрив другу картку («Person of Interest»): вікно відкрилось. Консоль перед цим не фіксувалась (інструмент починає збір з першого виклику); після перезавантаження повідомлень немає.

Друга перевірка (після виправлень, Chrome, dev-сервер `http://localhost:3000` після перезапуску процесів):

1. Перезавантажив сторінку, скриптом перевірив першу картку: усередині кнопки немає `div` і `p`. Вигляд карток на скріншоті не змінився.
2. Відкрив першу картку: у вікні 8 акторів із 8 фото, жодне не зламане. Рядка «Year» немає, є «Premiered». Бачив скріншот із круглими мініатюрами.
3. Симулював подіями миші натискання всередині вікна і клік, що потрапив на фон: вікно лишилось відкритим. Симулював натискання і клік на фоні: вікно закрилось. Справжнє перетягування мишею не виконував.
4. Натиснув Esc: вікно закрилось.
5. Ввів у поле пошуку «x»: побачив хрестик очищення. У завантаженому CSS є правило `cursor: pointer` для `::-webkit-search-cancel-button`. `getComputedStyle` для цього псевдоелемента повернув `text`, тому реальний вигляд курсора не бачив.
6. Прочитав консоль: помилок немає.

Не перевірено: вузький екран, Safari, Firefox, екранні читачі, повільна мережа, реальний вигляд курсора над хрестиком, справжнє виділення тексту мишею з відпусканням на фоні.

Третя перевірка (блокування прокрутки, headless Chrome 1280×700, `http://localhost:3000`, прокрутка подіями коліщатка через DevTools Protocol):

1. Без вікна прокрутив сторінку: `scrollY` змінився з 0 на 400.
2. Відкрив картку і крутив коліщатко вниз і вгору над фоном: `scrollY` лишився 400.
3. Крутив коліщатко всередині вікна далі за його кінець: вікно дійшло до кінця (`scrollTop` 249 з 249), `scrollY` лишився 400.
4. Натиснув Esc: вікно закрилось, `overflow` на `html` знову порожній, прокрутка сторінки запрацювала (`scrollY` 800).
5. Контроль: у відкритому вікні підставив стару поведінку (`hidden` на `body` замість `html`) і крутнув над фоном: `scrollY` змінився з 800 на 2264, тобто перевірка ловить цю помилку.
6. Консоль: помилок і попереджень немає, лише повідомлення React DevTools і `[HMR] connected`.

Не перевірено: прокрутка дотиком, клавішами та перетягуванням смуги прокрутки, окремий ефект `overscroll-behavior` (сторінку вже блокує `overflow` на `html`).
