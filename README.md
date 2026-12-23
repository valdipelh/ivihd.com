<h1 align="center">
  <img src="https://raw.githubusercontent.com/sakhtv/ivihd.com/main/public/favicon.ico" width="48" alt="IVI HD"/>
  <br/>IVI HD — ivihd.com
</h1>

<p align="center">
  Статический каталог фильмов и сериалов. Astro 7 (SSG) + Tailwind CSS 4 + Vite.
  <br/>~20 000 страниц, тёмная тема, IVI-красный бренд, JSON-LD, sitemap.
</p>

<p align="center">
  <a><img src="https://img.shields.io/badge/Astro-7.4-ef5350?logo=astro&logoColor=fff" alt="Astro"/></a>
  <a><img src="https://img.shields.io/badge/Tailwind-4.3-06b6d4?logo=tailwindcss&logoColor=fff" alt="Tailwind"/></a>
  <a><img src="https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=fff" alt="Vite"/></a>
  <a><img src="https://img.shields.io/badge/Node-%3E=22.22-339933?logo=node.js&logoColor=fff" alt="Node"/></a>
  <a><img src="https://img.shields.io/badge/license-MIT-green" alt="License"/></a>
</p>

---

<h2>🎬 О проекте</h2>

IVI HD — бесплатный каталог кинопроизведений без рекламы и регистрации. Все тайтлы берутся из CSV-базы (`src/data/*.csv`), которая обновляется раз в сутки. На сайте:

- **~12 400 фильмов** и **~8 500 сериалов** с постерами, рейтингами Кинопоиска / IMDb, описаниями.
- **Подборки** по жанрам и темам (колекции из `collections.csv`).
- **7 зеркал Кинопоиска** на каждой карточке + приоритетная ссылка на **SakhTV.Club** («3 дня бесплатно»).
- SEO: полные `title`/`description`, JSON-LD (`Movie`, `TVSeries`, `BreadcrumbList`, `ItemList`, `HowTo`, `WebSite`), `canonical`, OG-теги, `rel=prev/next`, sitemap с приоритетами, `robots.txt`.
- SSG: вся сборка статична, в браузер не попадает ни серверного кода, ни секретов.

<h2>📊 Данные</h2>

| Источник | Записей | Что содержит |
|---|---:|---|
| `src/data/movies.csv` | 12 385 | Фильмы: название, год, рейтинг Кинопоиска/IMDb, постер, бэкдроп, описание |
| `src/data/serials.csv` | 8 477 | Сериалы: название, год, рейтинг, постер, описание |
| `src/data/collections.csv` | 2 745 | Подборки: название → фильм/сериал |
| **Итого** | **~23 600 строк** | Единый источник правды для всего сайта |

<p align="center">
  <img src="https://img.shields.io/badge/Фильмы-12385-ef5350?style=for-the-badge"/>
  <img src="https://img.shields.io/badge/Сериалы-8477-06b6d4?style=for-the-badge"/>
  <img src="https://img.shields.io/badge/Подборки-2745-6c757d?style=for-the-badge"/>
  <img src="https://img.shields.io/badge/Страниц-~20000-28a745?style=for-the-badge"/>
</p>

<h2>🏗 Архитектура</h2>

```mermaid
flowchart TD
    subgraph DATA["Данные (обновляются раз в сутки)"]
      M[movies.csv]
      S[serials.csv]
      C[collections.csv]
    end

    DATA --> UTILS["src/utils/catalog.ts"]
    UTILS --> PAGES["src/pages/*.astro"]

    subgraph PAGES["Страницы (SSG)"]
      I[index.astro]:::page
      F[filmy/[slug].astro]:::page
      SF[serialy/[slug].astro]:::page
      P[podborki/[slug].astro]:::page
      PL[platforms.astro]:::page
      ST[sakhtv.astro]:::page
      N[404.astro]:::page
    end

    PAGES --> COMPS["Компоненты: Card, Row, Header, Footer, SakhTvPromo, Seo"]
    COMPS --> LAYOUT["Layout: PageLayout.astro"]

    LAYOUT --> BUILD["astro build → dist/"]
    BUILD --> DEPLOY["./deploy.sh → сервер → nginx"]

    classDef page fill:#ef5350,stroke:#b71c1c,color:#fff;
```

<h2>🔁 Поток данных каталога</h2>

```mermaid
flowchart LR
    CSV["CSV строка"] --> PARSE["parseCsvLine<br/>разделитель , или tab"]
    PARSE --> MAP["mapCommon<br/>slug, год из url, рейтинг kp ?? imdb"]
    MAP --> FILTER["filter без названия + poster http(s)"]
    FILTER --> CACHE["getMovies / getSerials / getCollections<br/>кеш в памяти"]

    CACHE --> WL["getWatchLinks(item)<br/>7 зеркал Кинопоиска по kp_id"]
    CACHE --> SAKH["getSakhTvUrl(item)<br/>приоритетная ссылка sakhtv.club"]
    CACHE --> TOP["topRated / newest / pickRelated / paginate"]

    WL --> CARD["Card.astro + Seo.astro<br/>JSON-LD Movie/TVSeries"]
    SAKH --> CARD
    TOP --> CARD
```

<h2>🧩 Структура сайта</h2>

| Раздел | Путь | Что внутри |
|---|---|---|
| Главная | `/` | Топ по рейтингу, новинки, баннер SakhTV |
| Фильмы | `/filmy/[slug]/` | Карточка фильма, 7 зеркал, похожие |
| Сериалы | `/serialy/[slug]/` | Карточка сезона/сериала, ссылки просмотра |
| Подборки | `/podborki/[slug]/` | Подборки из `collections.csv` |
| Площадки | `/platforms/` | Логотипы IVI, Кинопоиск, Okko, Netflix и др. |
| SakhTV | `/sakhtv/` | Инструкция регистрации, промо «3 дня бесплатно» |
| 404 | `/404.html` | Страница не найдена |

<h2>🔗 Зеркала Кинопоиска (7 шт.)</h2>

В `getWatchLinks` по `kp_id` формируются ссылки:

| # | Площадка | Хост | Цвет |
|---|---|---|---|
| 1 | Kinopoisk | kinopoisk.ru | #f60 |
| 2 | Kinopoisk Gold | kinopoisk.gold | #e5b100 |
| 3 | Kinopoisk Film | kinopoisk.film | #e33 |
| 4 | Kinopoisk GG | kinopoisk.gg | #2a2 |
| 5 | Kinopoisk CX | kinopoisk.cx | #36c |
| 6 | Kinopoisk VIP | kinopoisk.vip | #85c |
| 7 | Kinopoisk CFD | kinopoisk.cfd | #555 |

Приоритетная CTA — `https://sakhtv.club` через `getSakhTvUrl`.

<h2>⚙️ Стек</h2>

<table>
  <tr>
    <td><b>Фреймворк</b></td>
    <td>Astro 7 (SSG), Vite</td>
  </tr>
  <tr>
    <td><b>Стили</b></td>
    <td>Tailwind CSS 4, бренд IVI-красный (brand-400..700), тёмная тема ink-950..700</td>
  </tr>
  <tr>
    <td><b>Данные</b></td>
    <td>CSV в `src/data/`, парсер `src/utils/catalog.ts`</td>
  </tr>
  <tr>
    <td><b>SEO</b></td>
    <td>JSON-LD через `set:html`, sitemap, OG, canonical, hreflang-кластер IVI/ivi/іві/иви</td>
  </tr>
  <tr>
    <td><b>Деплой</b></td>
    <td>`./deploy.sh` — сборка + rsync на сервер + `chmod o+rx` для nginx</td>
  </tr>
</table>

<h2>🚀 Быстрый старт</h2>

```bash
# 1. Установить зависимости
npm ci

# 2. Запустить dev-сервер (порт 4321)
npm run dev

# 3. Собрать статику в dist/
npm run build

# 4. Предпросмотр сборки локально
npm run preview
```

<h3>Данные</h3>
```bash
# Обновить каталог из источника (раз в сутки)
cp <источник>/movies.csv <источник>/serials.csv <источник>/collections.csv src/data/
```

<h2>📂 Дерево проекта</h2>

```
ivihd.com/
├── .astro/              # сгенерированные типы Astro (не в коммит)
├── dist/                # результат сборки (не в коммит)
├── public/              # статика: favicon, robots.txt, логотипы площадок
├── src/
│   ├── components/      # Card, Row, Header, Footer, SakhTvPromo, Seo
│   ├── data/            # movies.csv, serials.csv, collections.csv (не в коммит)
│   ├── layouts/         # PageLayout.astro
│   ├── pages/           # главная, /filmy/, /serialy/, /podborki/, /platforms/, /sakhtv/, 404
│   ├── styles/          # global.css (брендовые цвета, тёмная тема)
│   └── utils/
│       └── catalog.ts   # парсер CSV, ссылки просмотра, рейтинг, подборки
├── astro.config.mjs
├── deploy.sh            # скрипт деплоя с IP сервера (не в коммит)
├── package.json
├── package-lock.json
├── tsconfig.json
└── .gitignore           # node_modules, dist, .astro, src/data/*.csv, deploy.sh, AGENTS.md, .env
```

<h2>📜 Правила разработки (из AGENTS.md)</h2>

<details>
<summary>Развернуть</summary>

- Не выносить `getStaticPaths`-хелперы из frontmatter без импорта из `utils/`.
- Импорт из `src/pages/*/[...].astro` — ровно 2 уровня: `../../`.
- Не рендерить JSON-LD через шаблонные строки — только `set:html`.
- Картинки только `http(s)`; рейтинг `kp_rating ?? imdb_rating`; slug/год из `url`.
- Не выносить хелперы без необходимости (YAGNI): stdlib и нативные фичи primero.
</details>

<h2>🔐 Безопасность</h2>

- IP сервера, учётки и пути деплоя живут только в `deploy.sh` и `AGENTS.md` — оба файла в `.gitignore`, не коммитятся.
- В репозиторий не попадают персональные данные, ключи, `.env`, CSV-база и артефакты сборки.
- В исходном коде (`src/`) нет IP-адресов и учётных записей сервера — только публичные ссылки на `sakhtv.club` и зеркала Кинопоиска.

---

<p align="center">
  <b>IVI HD</b> · ivihd.com · SEO-кластер: IVI / ivi / іві / иви / 3 дня бесплатно
  <br/>
  <a><img src="https://img.shields.io/badge/Deploy-rsync+nginx-ef5350"/></a>
  <a><img src="https://img.shields.io/badge/SSG-Astro 7-ef5350"/></a>
  <a><img src="https://img.shields.io/badge/Style-Tailwind 4-06b6d4"/></a>
</p>
