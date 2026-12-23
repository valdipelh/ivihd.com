// @ts-check
import fs from 'node:fs';
import path from 'node:path';

/** Парсинг CSV-строки с учётом кавычек (разделитель определяется автоматически). */
function parseCsvLine(line, delimiter) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = false;
      } else cur += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      out.push(cur); cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

/** Читает CSV в массив объектов по заголовку. */
export function readCsv(file) {
  const raw = fs.readFileSync(path.join(process.cwd(), 'src/data', file), 'utf8');
  const lines = raw.split('\n').filter((l) => l.trim().length > 0);
  const headerLine = lines[0];
  const delimiter = headerLine.includes('\t') ? '\t' : ',';
  const headers = parseCsvLine(headerLine, delimiter).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = parseCsvLine(line, delimiter);
    const obj = {};
    headers.forEach((h, i) => { obj[h] = (cells[i] ?? '').trim(); });
    return obj;
  });
}

/** "8,674" (RU-запятая) -> 8.7; "" -> null */
function parseRating(v) {
  if (!v) return null;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : null;
}

/** Из url вида /movie/interstellar-2014/ достаём год. */
function extractYear(url) {
  const m = url.match(/(19|20)\d{2}/);
  return m ? parseInt(m[0], 10) : null;
}

/** Валидный URL картинки или null. */
function normalizeImg(v) {
  if (!v) return null;
  if (/^https?:\/\//.test(v)) return v;
  return null;
}

/** Уникальный slug без конфликтов. */
function makeSlug(base, used) {
  let slug = base.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  if (!slug) slug = 'title';
  let candidate = slug;
  let i = 2;
  while (used.has(candidate)) { candidate = `${slug}-${i++}`; }
  used.add(candidate);
  return candidate;
}

function truncate(s, n) {
  if (!s) return '';
  const t = s.trim();
  if (t.length <= n) return t;
  return t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
}

const usedSlugs = new Set();

function mapCommon(row, kind) {
  const url = row.url || '';
  const slug = makeSlug(url.replace(/^\//, '').replace(/\/$/, '').replace(/^(movie|show)\//, ''), usedSlugs);
  const kp = parseRating(row.kp_rating);
  const imdb = parseRating(row.imdb_rating);
  const rating = kp ?? imdb;
  return {
    id: Number(row.id),
    kind, // 'movie' | 'serial'
    slug,
    path: `/${kind === 'movie' ? 'filmy' : 'serialy'}/${slug}/`,
    titleRu: (kind === 'movie' ? row.ru_title : row.name) || '',
    titleEn: (kind === 'movie' ? row.origin_title : row.ename) || '',
    title: (kind === 'movie' ? row.ru_title : row.name) || (kind === 'movie' ? row.origin_title : row.ename) || 'Без названия',
    year: extractYear(url),
    kpId: row.kp_id || null,
    imdbId: row.imdb_id || null,
    kpRating: kp,
    imdbRating: imdb,
    rating,
    poster: normalizeImg(row.poster),
    backdrop: normalizeImg(row.backdrop),
    overview: (kind === 'movie' ? row.overview : row.about) || '',
    overviewShort: truncate(kind === 'movie' ? row.overview : row.about, 220),
    sourcePath: url,
  };
}

let _movies = null;
let _serials = null;
let _collections = null;

export function getMovies() {
  if (!_movies) {
    _movies = readCsv('movies.csv')
      .map((r) => mapCommon(r, 'movie'))
      .filter((m) => m.title !== 'Без названия');
  }
  return _movies;
}

export function getSerials() {
  if (!_serials) {
    _serials = readCsv('serials.csv')
      .map((r) => mapCommon(r, 'serial'))
      .filter((s) => s.title !== 'Без названия');
  }
  return _serials;
}

export function getCollections() {
  if (!_collections) {
    const byTitle = new Map();
    const slugByTitle = new Map();
    const used = new Set();
    const rows = readCsv('collections.csv');
    for (const row of rows) {
      const title = row.collection_title.trim();
      if (!slugByTitle.has(title)) {
        const translit = cyrTranslit(title);
        let slug = makeSlug(translit, used);
        slugByTitle.set(title, slug);
        byTitle.set(title, { title, slug, movies: [], serials: [] });
      }
    }
    const movies = new Map(getMovies().map((m) => [m.id, m]));
    const serials = new Map(getSerials().map((s) => [s.id, s]));
    for (const row of rows) {
      const title = row.collection_title.trim();
      const col = byTitle.get(title);
      const id = Number(row.content_id);
      if (row.content_type === 'movie' && movies.has(id)) col.movies.push(movies.get(id));
      if (row.content_type === 'serial' && serials.has(id)) col.serials.push(serials.get(id));
    }
    _collections = [...byTitle.values()].filter((c) => c.movies.length + c.serials.length > 0);
  }
  return _collections;
}

/** Простая транслитерация RU->EN для slug подборок. */
function cyrTranslit(s) {
  const map = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i',
    й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't',
    у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '',
    э: 'e', ю: 'yu', я: 'ya', '«': '', '»': '', '—': '-', '-': '-',
  };
  return s.toLowerCase().split('').map((ch) => map[ch] ?? ch).join('');
}

/** Ссылки для просмотра на площадках по kp_id (паттерн из prmt/links.md). */
export function getWatchLinks(item) {
  const kp = item.kpId;
  const isSerial = item.kind === 'serial';
  const links = [];
  if (kp) {
    const kpPath = isSerial ? `series/${kp}/` : `film/${kp}/`;
    links.push(
      { name: 'Kinopoisk', short: 'KP', host: 'kinopoisk.ru', color: '#f60', url: `https://kinopoisk.ru/${kpPath}` },
      { name: 'Kinopoisk Gold', short: 'Gold', host: 'kinopoisk.gold', color: '#e5b100', url: `https://kinopoisk.gold/${kpPath}` },
      { name: 'Kinopoisk Film', short: 'Film', host: 'kinopoisk.film', color: '#e33', url: `https://kinopoisk.film/${kpPath}` },
      { name: 'Kinopoisk GG', short: 'GG', host: 'kinopoisk.gg', color: '#2a2', url: `https://kinopoisk.gg/${kpPath}` },
      { name: 'Kinopoisk CX', short: 'CX', host: 'kinopoisk.cx', color: '#36c', url: `https://kinopoisk.cx/${kpPath}` },
      { name: 'Kinopoisk VIP', short: 'VIP', host: 'kinopoisk.vip', color: '#85c', url: `https://kinopoisk.vip/${kpPath}` },
      { name: 'Kinopoisk CFD', short: 'CFD', host: 'kinopoisk.cfd', color: '#555', url: `https://kinopoisk.cfd/${kpPath}` },
    );
  }
  return links;
}

/** Приоритетная ссылка SakhTV по исходному url (/movie/.../ или /show/.../). */
export function getSakhTvUrl(item) {
  if (!item.sourcePath) return 'https://sakhtv.club/';
  return `https://sakhtv.club${item.sourcePath.startsWith('/') ? '' : '/'}${item.sourcePath}`;
}

/** Топ контента по рейтингу. */
export function topRated(items, n = 12, minVotes = 7) {
  return [...items]
    .filter((i) => (i.rating ?? 0) >= minVotes && i.poster && i.overview)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, n);
}

/** «Новинки»: последние годы, отсортировано по году затем рейтингу. */
export function newest(items, n = 12, fromYear = 2023) {
  return [...items]
    .filter((i) => (i.year ?? 0) >= fromYear && i.poster)
    .sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, n);
}

export const PAGE_SIZE = 60;

/** Похожие тайтлы: совпадение года + высокий рейтинг (для блока «Похожее»). */
export function pickRelated(items, i, n = 8) {
  const cur = items[i];
  if (!cur) return [];
  return items
    .filter((x) => x.id !== cur.id && x.poster)
    .map((x) => ({
      x,
      score: (x.year === cur.year ? 2 : 0) + (x.rating ? x.rating / 5 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((s) => s.x);
}

export function paginate(items) {
  const pages = [];
  for (let i = 0; i < items.length; i += PAGE_SIZE) {
    pages.push(items.slice(i, i + PAGE_SIZE));
  }
  return pages;
}
