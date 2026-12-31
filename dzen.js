(function () {
    'use strict';

    if (window.dzen_video_lampa_plugin) return;
    window.dzen_video_lampa_plugin = true;

    if (!Array.isArray) {
        Array.isArray = function (arg) {
            return Object.prototype.toString.call(arg) === '[object Array]';
        };
    }

    var PLUGIN_VERSION = '1.0.3';
    var MENU_TITLE = 'Дзен Видео';
    var HISTORY_SOURCE = 'dzen';
    var STORAGE_PREFIX = 'dzen_v1_';
    var KEY_HISTORY = STORAGE_PREFIX + 'history';
    var KEY_PROGRESS = STORAGE_PREFIX + 'progress';
    var KEY_QUALITY = STORAGE_PREFIX + 'quality';
    var KEY_PROXY = STORAGE_PREFIX + 'cors_proxy';
    var KEY_SHORTS = STORAGE_PREFIX + 'hide_shorts';
    var KEY_EMBED = STORAGE_PREFIX + 'allow_embed';
    var KEY_SHELF_CACHE = STORAGE_PREFIX + 'shelf_cache_v2';

    var HISTORY_LIMIT = 20;
    var REQ_TIMEOUT = 10000;
    var THROTTLE_MS = 100;
    var MAX_CONCURRENT = 3;
    var BACKOFF_429_MS = 1500;
    var FEED_CACHE_TTL = 5 * 60 * 1000;
    var FEED_CACHE_MAX = 80;
    var SHELF_CACHE_TTL = 15 * 60 * 1000;
    var SHELF_CACHE_MAX_KEYS = 16;
    var SHELF_CACHE_CARDS = 12;
    var CARDS_PER_ROW = 16;
    var SHELVES_PER_BATCH = 3;
    var MAX_PAGINATION_HOPS = 40;
    var EXPIRES_MARGIN_SEC = 300;
    var CLICK_GUARD_MS = 1500;

    var API_EXPORT = 'https://dzen.ru/api/v3/launcher/video-export?country_code=ru&clid=1400&lang=ru';
    var API_ORIGINAL = 'https://dzen.ru/api/v3/launcher/video-related-original?country_code=ru&clid=1400&lang=ru';
    var API_SEARCH = 'https://dzen.ru/api/web/v1/zen-search?country_code=ru&lang=ru&clid=1400&forced_request_type=long_video_search&type_filter=video&query=';

    var ALLOWED_HOST_SUFFIXES = [
        'dzen.ru',
        'dzeninfra.ru',
        'okcdn.ru',
        'vkuser.net',
        'yandex.net',
        'yandex.ru'
    ];

    var WEB_PROXIES = [
        'https://api.codetabs.com/v1/proxy?quest=',
        'https://api.allorigins.win/raw?url=',
        'https://corsproxy.io/?url='
    ];

    var ICON_MENU = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M12 2C12 8.2 8.2 12 2 12C8.2 12 12 15.8 12 22C12 15.8 15.8 12 22 12C15.8 12 12 8.2 12 2Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
    var ICON_SEARCH = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>';

    var STYLE = [
        '.items-line .card--dzen { width: 21em; }',
        '.card--dzen .card__view { padding-bottom: 56.25%; margin-bottom: 0.7em; }',
        '.card--dzen .card__img { object-fit: cover; }',
        '.card--dzen .card__title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.3; max-height: 2.6em; }',
        '.card--dzen .card__age { margin-top: 0.35em; font-size: 0.9em; opacity: 0.6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
        '.card__dzen-badge { position: absolute; right: 0.6em; bottom: 0.6em; padding: 0.2em 0.45em; border-radius: 0.4em; background: rgba(0, 0, 0, 0.78); font-size: 0.85em; font-weight: 600; line-height: 1.2; color: #fff; }',
        '.card__dzen-progress { position: absolute; left: 0.6em; top: 0.6em; padding: 0.2em 0.45em; border-radius: 0.4em; background: rgba(255, 80, 0, 0.9); font-size: 0.8em; font-weight: 600; line-height: 1.2; color: #fff; z-index: 2; pointer-events: none; }',
        '.card__dzen-progress--done { background: rgba(0, 0, 0, 0.78); }',
        '.card--dzen-tile { width: 15em !important; }',
        '.card--dzen-tile .card__img { display: none !important; }',
        '.card--dzen-tile .card__view { padding-bottom: 56.25%; background: rgba(255, 255, 255, 0.08); border-radius: 0.8em; display: flex; align-items: center; justify-content: center; }',
        '.card--dzen-tile .card__dzen-tile-label { position: absolute; left: 0.8em; right: 0.8em; top: 50%; transform: translateY(-50%); -webkit-transform: translateY(-50%); text-align: center; font-size: 1.05em; font-weight: 600; line-height: 1.25; color: #fff; }',
        '.card--dzen-tile .card__dzen-tile-label svg { width: 2.2em; height: 2.2em; display: inline-block; vertical-align: middle; }',
        '.card--dzen-tile .card__title { display: none !important; }',
        '.card--dzen-tile .card__dzen-tile-sub { display: block; margin-top: 0.35em; font-size: 0.78em; font-weight: 400; opacity: 0.65; }'
    ].join('\n');

    var TEXT = {
        dzen_title: 'Дзен Видео',
        dzen_search: 'Поиск',
        dzen_search_input: 'Поиск в Дзен Видео',
        dzen_search_prefix: 'Поиск: ',
        dzen_sections: 'Разделы Дзен Видео',
        dzen_recent: 'Недавно просмотренное',
        dzen_recommended: 'Рекомендации',
        dzen_exclusives: 'Эксклюзивы Дзен',
        dzen_subs_count: 'подразд.',
        dzen_watched_done: '✓ Просмотрено',
        dzen_empty: 'Видео не найдены',
        dzen_no_conn: 'Нет связи с Dzen (проверьте сеть или CORS-прокси)',
        dzen_stream_err: 'Прямой поток недоступен — открываем встроенный плеер',
        dzen_stream_no_embed: 'Прямой поток недоступен (резервный iframe-плеер выключен в настройках)',
        dzen_set_quality_name: 'Приоритетное качество',
        dzen_set_quality_descr: 'Выбор потока из HLS-манифеста или MP4 (Авто — адаптивный HLS)',
        dzen_set_quality_auto: 'Авто (HLS)',
        dzen_set_shorts_name: 'Скрывать короткие ролики (< 90 с)',
        dzen_set_shorts_descr: 'Показывать только полноценные горизонтальные видео',
        dzen_set_embed_name: 'Резервный iframe-плеер Дзена',
        dzen_set_embed_descr: 'Выкл (по умолчанию): 0 стороннего JS, только прямые потоки HLS/MP4. Вкл: открывает встроенный плеер Дзена при сбое потока (выполняет JS Дзена и собирает телеметрию)',
        dzen_set_proxy_name: 'CORS-прокси (только Web)',
        dzen_set_proxy_descr: 'Опционально для браузера на ПК (на Android TV запросы идут напрямую)'
    };

    // Двухуровневая структура разделов и подразделов dzen.ru/video (10 разделов, 48 подразделов)
    var SECTIONS = [
        {
            id: 'main',
            title: 'Главное и рекомендации',
            subs: [
                { id: 'rec', title: 'Рекомендации', fetcher: 'export', query: '' },
                { id: 'orig', title: 'Эксклюзивы Дзен', fetcher: 'original', query: '' },
                { id: 'top_yt', title: 'Популярные ютуберы в Дзене', fetcher: 'search', query: 'популярные блогеры видео' },
                { id: 'new_day', title: 'Новинки дня', fetcher: 'search', query: 'новинки видео 2026' }
            ]
        },
        {
            id: 'cinema',
            title: 'Кино и сериалы',
            subs: [
                { id: 'filmy_serialy', title: 'Фильмы и сериалы', fetcher: 'search', query: 'фильмы и сериалы' },
                { id: 'kino_obzory', title: 'Обзоры кино и сериалов', fetcher: 'search', query: 'обзоры фильмов и сериалов' },
                { id: 'us_movies', title: 'Американские фильмы', fetcher: 'search', query: 'американские фильмы обзор' },
                { id: 'animation', title: 'Анимация и мультфильмы', fetcher: 'search', query: 'мультфильмы и анимация' },
                { id: 'actors', title: 'Актёры и киноиндустрия', fetcher: 'search', query: 'актеры кино интервью' }
            ]
        },
        {
            id: 'tech',
            title: 'Технологии и IT',
            subs: [
                { id: 'gadgets', title: 'Гаджеты и электроника', fetcher: 'search', query: 'гаджеты и электроника' },
                { id: 'it_dev', title: 'IT и программирование', fetcher: 'search', query: 'it технологии программирование' },
                { id: 'smartphones', title: 'Смартфоны', fetcher: 'search', query: 'обзор смартфонов' },
                { id: 'pc_laptops', title: 'ПК и ноутбуки', fetcher: 'search', query: 'сборка пк и ноутбуки' },
                { id: 'drones_3d', title: 'Дроны и 3D-принтеры', fetcher: 'search', query: 'дроны и 3d принтеры' },
                { id: 'photo', title: 'Камеры и фототехника', fetcher: 'search', query: 'камеры и фототехника' }
            ]
        },
        {
            id: 'science_culture',
            title: 'Наука и культура',
            subs: [
                { id: 'science', title: 'Наука и открытия', fetcher: 'search', query: 'наука документальный фильм' },
                { id: 'space', title: 'Космос и астрономия', fetcher: 'search', query: 'космос и астрономия' },
                { id: 'history', title: 'Археология и история', fetcher: 'search', query: 'археология и история' },
                { id: 'culture', title: 'Культура и искусство', fetcher: 'search', query: 'культура и искусство' },
                { id: 'showbiz', title: 'Шоу-бизнес', fetcher: 'search', query: 'шоу бизнес новости' }
            ]
        },
        {
            id: 'auto',
            title: 'Авто и транспорт',
            subs: [
                { id: 'all_auto', title: 'Всё об автомобилях', fetcher: 'search', query: 'обзор автомобилей тест драйв' },
                { id: 'auto_repair', title: 'Авторемонт и обслуживание', fetcher: 'search', query: 'авторемонт и обслуживание' },
                { id: 'rare_auto', title: 'Раритетные автомобили', fetcher: 'search', query: 'раритетные автомобили реставрация' },
                { id: 'motorsport', title: 'Автоспорт', fetcher: 'search', query: 'автоспорт гонки' },
                { id: 'transport', title: 'Техника и транспорт', fetcher: 'search', query: 'техника и транспорт' }
            ]
        },
        {
            id: 'sport',
            title: 'Спорт',
            subs: [
                { id: 'football', title: 'Футбол', fetcher: 'search', query: 'футбол обзор матчей' },
                { id: 'hockey', title: 'Хоккей и КХЛ', fetcher: 'search', query: 'хоккей кхл обзор' },
                { id: 'martial_arts', title: 'Единоборства', fetcher: 'search', query: 'единоборства бои' },
                { id: 'chess', title: 'Шахматы', fetcher: 'search', query: 'шахматы разбор партий' },
                { id: 'ball_sports', title: 'Волейбол и баскетбол', fetcher: 'search', query: 'волейбол и баскетбол' }
            ]
        },
        {
            id: 'travel',
            title: 'Путешествия',
            subs: [
                { id: 'world_travel', title: 'Путешествия по миру', fetcher: 'search', query: 'путешествия влог' },
                { id: 'russia_hike', title: 'Походы по России', fetcher: 'search', query: 'путешествия походы по россии' },
                { id: 'cities', title: 'Москва и города', fetcher: 'search', query: 'обзор городов прогулка' },
                { id: 'aviation', title: 'Авиация и аэропорты', fetcher: 'search', query: 'авиация самолеты аэропорты' },
                { id: 'sea', title: 'Морские путешествия', fetcher: 'search', query: 'морские путешествия судоходство' }
            ]
        },
        {
            id: 'food',
            title: 'Еда и рецепты',
            subs: [
                { id: 'recipes', title: 'Рецепты', fetcher: 'search', query: 'простые рецепты готовка' },
                { id: 'restaurants', title: 'Рестораны и обзоры', fetcher: 'search', query: 'обзор ресторанов еда' },
                { id: 'home_food', title: 'Домашняя кухня', fetcher: 'search', query: 'домашняя кухня ужин' },
                { id: 'baking', title: 'Выпечка и десерты', fetcher: 'search', query: 'выпечка и десерты рецепт' }
            ]
        },
        {
            id: 'beauty',
            title: 'Красота и стиль',
            subs: [
                { id: 'fashion', title: 'Мода и стиль', fetcher: 'search', query: 'мода и стиль тренды' },
                { id: 'skincare', title: 'Уход и косметика', fetcher: 'search', query: 'уход за кожей косметика' },
                { id: 'nails', title: 'Маникюр и бьюти', fetcher: 'search', query: 'маникюр и бьюти' },
                { id: 'fitness', title: 'Фитнес и здоровье', fetcher: 'search', query: 'фитнес тренировки здоровье' }
            ]
        },
        {
            id: 'games',
            title: 'Игры',
            subs: [
                { id: 'videogames', title: 'Видеоигры', fetcher: 'search', query: 'видеоигры новости' },
                { id: 'walkthrough', title: 'Прохождения игр', fetcher: 'search', query: 'прохождение игры' },
                { id: 'esports', title: 'Киберспорт', fetcher: 'search', query: 'киберспорт турнир' },
                { id: 'game_reviews', title: 'Обзоры игр', fetcher: 'search', query: 'обзор новой игры' }
            ]
        }
    ];

    var apiQueue = [];
    var apiActiveCount = 0;
    var apiPumpTimer = null;
    var lastApiTs = 0;
    var apiBackoffUntil = 0;
    var feedCache = {};
    var feedCacheKeys = [];
    var cardModules = null;
    var playLock = false;
    var playLockTimer = null;
    var playSessionSeq = 0;
    var lastClickTs = 0;
    var activeEmbedOverlay = null;
    var activeEmbedKeyHandler = null;
    var prevControllerName = 'content';
    var wakeLockObj = null;
    var keepAliveTimer = null;
    var activePlayingCard = null;
    var favoriteGuardInstalled = false;

    function tr(key, fallback) {
        if (Object.prototype.hasOwnProperty.call(TEXT, key)) return TEXT[key];
        return fallback || key;
    }

    function storageGet(k, def) {
        try {
            if (window.Lampa && Lampa.Storage && typeof Lampa.Storage.get === 'function') {
                return Lampa.Storage.get(k, def);
            }
        } catch (e) {}
        return def;
    }

    function storageSet(k, v) {
        try {
            if (window.Lampa && Lampa.Storage && typeof Lampa.Storage.set === 'function') {
                Lampa.Storage.set(k, v);
            }
        } catch (e) {}
    }

    function stripTags(s) {
        if (s === null || s === undefined) return '';
        return String(s)
            .replace(/<[^>]*>/g, ' ')
            .replace(/[\x00-\x1f\x7f-\x9f]+/g, ' ')
            .replace(/\s+/g, ' ')
            .replace(/^\s+|\s+$/g, '');
    }

    function isSafeKey(k) {
        return typeof k === 'string' && k.length > 0 && k.length <= 80 &&
            k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
    }

    function parseUrlParts(url) {
        if (typeof url !== 'string') return null;
        var s = url.replace(/^\s+|\s+$/g, '');
        if (!/^https?:\/\//i.test(s)) return null;
        if (s.indexOf('@') !== -1) {
            var beforeSlash = s.replace(/^https?:\/\//i, '').split('/')[0];
            if (beforeSlash.indexOf('@') !== -1) return null;
        }
        var a = document.createElement('a');
        a.href = s;
        var proto = String(a.protocol || '').toLowerCase();
        var host = String(a.hostname || '').toLowerCase();
        var port = String(a.port || '');
        if (proto !== 'https:' && proto !== 'http:') return null;
        if (!host || host.indexOf('.') === -1) return null;
        if (port && port !== '80' && port !== '443') return null;
        if (/^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|localhost$|::1$)/.test(host)) return null;
        return { proto: proto, host: host, href: s };
    }

    function isAllowedHost(url) {
        var p = parseUrlParts(url);
        if (!p) return false;
        var i;
        for (i = 0; i < ALLOWED_HOST_SUFFIXES.length; i++) {
            var suf = ALLOWED_HOST_SUFFIXES[i];
            if (p.host === suf || p.host.slice(-(suf.length + 1)) === ('.' + suf)) return true;
        }
        return false;
    }

    function safeDzenUrl(url) {
        if (!url || typeof url !== 'string') return '';
        var s = url.replace(/^\s+|\s+$/g, '');
        if (s.indexOf('http://avatars.dzeninfra.ru') === 0) {
            s = 'https://' + s.slice(7);
        }
        if (!isAllowedHost(s)) return '';
        return s;
    }

    function isValidProxyBase(url) {
        if (typeof url !== 'string') return '';
        var s = url.replace(/^\s+|\s+$/g, '');
        if (!/^https?:\/\/[^\/\s@]+/i.test(s)) return '';
        return s;
    }

    function isTvOrAndroid() {
        try {
            if (window.Lampa && Lampa.Platform && typeof Lampa.Platform.is === 'function') {
                if (Lampa.Platform.is('android') || Lampa.Platform.is('tizen') || Lampa.Platform.is('webos') || Lampa.Platform.is('orsay') || Lampa.Platform.is('netcast')) {
                    return true;
                }
            }
        } catch (e) {}
        try {
            if (window.location && window.location.protocol === 'file:') return true;
        } catch (e2) {}
        return false;
    }

    function formatDuration(sec) {
        var n = parseInt(sec, 10) || 0;
        if (n <= 0) return '';
        var h = Math.floor(n / 3600);
        var m = Math.floor((n % 3600) / 60);
        var s = n % 60;
        var sStr = s < 10 ? ('0' + s) : String(s);
        if (h > 0) {
            var mStr = m < 10 ? ('0' + m) : String(m);
            return h + ':' + mStr + ':' + sStr;
        }
        return m + ':' + sStr;
    }

    function formatViews(v) {
        var n = parseInt(v, 10) || 0;
        if (n <= 0) return '';
        if (n >= 1000000) return (Math.round(n / 100000) / 10) + 'M';
        if (n >= 1000) return (Math.round(n / 100) / 10) + 'K';
        return String(n);
    }

    function getCardModules() {
        if (!cardModules && window.Lampa && Lampa.Card && typeof Lampa.Card.module === 'function') {
            cardModules = Lampa.Card.module('Card');
        }
        return cardModules;
    }

    function injectStyles() {
        if (document.getElementById('dzen-video-plugin-style')) return;
        var st = document.createElement('style');
        st.id = 'dzen-video-plugin-style';
        st.type = 'text/css';
        st.textContent = STYLE;
        (document.head || document.documentElement).appendChild(st);
    }

    // ---------- THROTTLED CONCURRENT NETWORK LAYER + CACHE ----------

    function getFeedCache(url) {
        if (!Object.prototype.hasOwnProperty.call(feedCache, url)) return null;
        var entry = feedCache[url];
        if (!entry || (Date.now() - entry.ts) > FEED_CACHE_TTL) {
            delete feedCache[url];
            return null;
        }
        return entry.data;
    }

    function setFeedCache(url, data) {
        if (!url || !data) return;
        if (!Object.prototype.hasOwnProperty.call(feedCache, url)) {
            feedCacheKeys.push(url);
            if (feedCacheKeys.length > FEED_CACHE_MAX) {
                var oldest = feedCacheKeys.shift();
                if (oldest) delete feedCache[oldest];
            }
        }
        feedCache[url] = { ts: Date.now(), data: data };
    }

    function pumpApiQueue() {
        if (apiPumpTimer || !apiQueue.length || apiActiveCount >= MAX_CONCURRENT) return;
        var now = Date.now();
        var waitThrottle = Math.max(0, THROTTLE_MS - (now - lastApiTs));
        var waitBackoff = Math.max(0, apiBackoffUntil - now);
        var wait = Math.max(waitThrottle, waitBackoff);

        apiPumpTimer = setTimeout(function () {
            apiPumpTimer = null;
            if (!apiQueue.length || apiActiveCount >= MAX_CONCURRENT) return;
            lastApiTs = Date.now();
            var job = apiQueue.shift();
            if (!job) return;
            apiActiveCount += 1;

            var released = false;
            var release = function () {
                if (released) return;
                released = true;
                apiActiveCount = Math.max(0, apiActiveCount - 1);
                pumpApiQueue();
            };

            try {
                job(release);
            } catch (e) {
                release();
            }

            if (apiQueue.length && apiActiveCount < MAX_CONCURRENT) {
                pumpApiQueue();
            }
        }, wait);
    }

    function enqueueApi(fn) {
        apiQueue.push(fn);
        pumpApiQueue();
    }

    function parseJsonSafe(raw) {
        if (raw && typeof raw === 'object') return raw;
        if (typeof raw !== 'string') return null;
        var s = raw.replace(/^\s+|\s+$/g, '');
        if (!s || (s.charAt(0) !== '{' && s.charAt(0) !== '[')) return null;
        try {
            return JSON.parse(s);
        } catch (e) {
            return null;
        }
    }

    function xhrText(url, timeoutMs, cb) {
        var done = false;
        var xhr = null;
        var timer = null;
        var finish = function (err, text) {
            if (done) return;
            done = true;
            if (timer) { clearTimeout(timer); timer = null; }
            cb(err, text);
        };
        try {
            xhr = new XMLHttpRequest();
            xhr.open('GET', url, true);
            try { xhr.timeout = timeoutMs; } catch (et) {}
            xhr.onreadystatechange = function () {
                if (xhr.readyState !== 4) return;
                if (xhr.status >= 200 && xhr.status < 300) {
                    finish(null, xhr.responseText);
                } else {
                    if (xhr.status === 429) {
                        apiBackoffUntil = Math.max(apiBackoffUntil, Date.now() + BACKOFF_429_MS);
                    }
                    finish('http_' + xhr.status, null);
                }
            };
            xhr.onerror = function () { finish('net', null); };
            xhr.ontimeout = function () { finish('timeout', null); };
            timer = setTimeout(function () {
                if (!done) {
                    try { xhr.abort(); } catch (ea) {}
                    finish('timeout', null);
                }
            }, timeoutMs + 200);
            xhr.send();
        } catch (e) {
            finish('exc', null);
        }
    }

    function buildProxyList(skipCustom) {
        var list = [];
        if (!skipCustom) {
            var custom = isValidProxyBase(storageGet(KEY_PROXY, ''));
            if (custom) list.push(custom);
        }
        var i;
        for (i = 0; i < WEB_PROXIES.length; i++) list.push(WEB_PROXIES[i]);
        return list;
    }

    function requestDzenText(url, validator, cb, customTimeout) {
        if (!isAllowedHost(url)) {
            cb('blocked_host', null);
            return;
        }
        var timeoutMs = customTimeout || REQ_TIMEOUT;
        var target = url;
        var parts = parseUrlParts(target);
        var isDzenHost = !!(parts && (parts.host === 'dzen.ru' || parts.host.slice(-8) === '.dzen.ru'));
        if (isDzenHost && target.indexOf('zen_sso_checked=') === -1) {
            target += (target.indexOf('?') === -1 ? '?' : '&') + 'zen_sso_checked=1';
        }

        var tryProxies = function (proxies, idx) {
            if (idx >= proxies.length) {
                cb('all_failed', null);
                return;
            }
            var proxied = proxies[idx] + encodeURIComponent(target);
            xhrText(proxied, timeoutMs, function (err, text) {
                if (!err && text && (!validator || validator(text))) {
                    cb(null, text);
                    return;
                }
                tryProxies(proxies, idx + 1);
            });
        };

        if (isTvOrAndroid() && window.Lampa && Lampa.Reguest) {
            var net = new Lampa.Reguest();
            net.timeout(timeoutMs);
            net.native(target, function (resp) {
                var txt = (typeof resp === 'string') ? resp : JSON.stringify(resp);
                if (txt && (!validator || validator(txt))) {
                    cb(null, txt);
                    return;
                }
                var customTvProxy = isValidProxyBase(storageGet(KEY_PROXY, ''));
                if (customTvProxy) tryProxies([customTvProxy], 0);
                else cb('native_invalid', null);
            }, function () {
                var customTvProxy2 = isValidProxyBase(storageGet(KEY_PROXY, ''));
                if (customTvProxy2) tryProxies([customTvProxy2], 0);
                else cb('native_err', null);
            }, false, { dataType: 'text' });
            return;
        }

        var customProxy = isValidProxyBase(storageGet(KEY_PROXY, ''));
        if (customProxy) {
            xhrText(customProxy + encodeURIComponent(target), timeoutMs, function (errC, textC) {
                if (!errC && textC && (!validator || validator(textC))) {
                    cb(null, textC);
                    return;
                }
                xhrText(target, 3500, function (errD, textD) {
                    if (!errD && textD && (!validator || validator(textD))) {
                        cb(null, textD);
                        return;
                    }
                    tryProxies(buildProxyList(true), 0);
                });
            });
            return;
        }

        xhrText(target, 3500, function (err, text) {
            if (!err && text && (!validator || validator(text))) {
                cb(null, text);
                return;
            }
            tryProxies(buildProxyList(true), 0);
        });
    }

    function isJsonResponse(txt) {
        return !!parseJsonSafe(txt);
    }

    function isM3u8Response(txt) {
        return typeof txt === 'string' && txt.indexOf('#EXTM3U') !== -1;
    }

    function dzenApiGet(url, cb) {
        var cached = getFeedCache(url);
        if (cached) {
            setTimeout(function () { cb(null, cached); }, 0);
            return;
        }
        enqueueApi(function (release) {
            var cachedLater = getFeedCache(url);
            if (cachedLater) {
                release();
                cb(null, cachedLater);
                return;
            }
            requestDzenText(url, isJsonResponse, function (err, text) {
                release();
                if (err) {
                    cb(err, null);
                    return;
                }
                var data = parseJsonSafe(text);
                if (!data) {
                    cb('parse_err', null);
                    return;
                }
                setFeedCache(url, data);
                cb(null, data);
            });
        });
    }

    // ---------- NORMALIZATION & STREAMS ----------

    function extractVideoId(item) {
        var link = String((item && item.link) || '');
        var m = link.match(/\/video\/watch\/([A-Za-z0-9_\-]+)/i);
        if (m && m[1]) return m[1];
        var pid = String((item && (item.publication_object_id || item.id)) || '');
        if (/^[A-Za-z0-9_\-]{6,48}$/.test(pid)) return pid;
        return '';
    }

    function parseStreamExpires(url) {
        var m = String(url || '').match(/[?&]expires=(\d{10,13})/i);
        if (!m) return 0;
        var n = parseInt(m[1], 10) || 0;
        if (n > 1000000000000) n = Math.floor(n / 1000);
        return n;
    }

    function isStreamFresh(url) {
        var exp = parseStreamExpires(url);
        if (!exp) return true;
        var nowSec = Math.floor(Date.now() / 1000);
        return (exp - nowSec) > EXPIRES_MARGIN_SEC;
    }

    function extractStreamsFromVideo(v) {
        var hlsUrl = '';
        var mp4Map = {};
        if (!v || typeof v !== 'object') return { hls: '', mp4Map: mp4Map };

        var i;
        if (Array.isArray(v.streams)) {
            for (i = 0; i < v.streams.length; i++) {
                var s = v.streams[i];
                var u = (typeof s === 'string') ? s : (s && s.url ? String(s.url) : '');
                u = safeDzenUrl(u);
                if (!u) continue;
                if (u.indexOf('.m3u8') !== -1 && !hlsUrl) hlsUrl = u;
            }
        }
        if (!hlsUrl && typeof v.id === 'string' && v.id.indexOf('.m3u8') !== -1) {
            hlsUrl = safeDzenUrl(v.id);
        }

        if (v.resolutions && typeof v.resolutions === 'object') {
            var k;
            for (k in v.resolutions) {
                if (!Object.prototype.hasOwnProperty.call(v.resolutions, k) || !isSafeKey(k)) continue;
                var ru = safeDzenUrl(v.resolutions[k]);
                if (!ru) continue;
                var num = parseInt(k, 10) || 0;
                var lbl = num >= 1900 ? '1080p' : (num >= 1200 ? '720p' : (num >= 800 ? '480p' : (num >= 600 ? '360p' : '240p')));
                if (!mp4Map[lbl]) mp4Map[lbl] = ru;
            }
        }

        if (Array.isArray(v.mp4_streams)) {
            for (i = 0; i < v.mp4_streams.length; i++) {
                var ms = v.mp4_streams[i];
                var mu = (typeof ms === 'string') ? ms : (ms && ms.url ? String(ms.url) : '');
                mu = safeDzenUrl(mu);
                if (mu && !mp4Map['MP4']) mp4Map['MP4'] = mu;
            }
        }

        return { hls: hlsUrl, mp4Map: mp4Map };
    }

    function resolveImageUrl(item, v) {
        var raw = item && item.image;
        if (raw && typeof raw === 'object') {
            if (typeof raw.urlTemplate === 'string' && raw.urlTemplate) {
                var ns = String(raw.namespace || 'zen_doc').replace(/[^a-z0-9_\-]/gi, '');
                var sz = String(raw.sizeName || 'scale_600').replace(/[^a-z0-9_\-]/gi, '');
                raw = raw.urlTemplate.replace('{namespace}', ns || 'zen_doc').replace('{size}', sz || 'scale_600');
            } else if (typeof raw.url === 'string') {
                raw = raw.url;
            } else {
                raw = '';
            }
        }
        if (!raw && v) {
            if (Array.isArray(v.firstFrames) && v.firstFrames[0] && v.firstFrames[0].url) raw = v.firstFrames[0].url;
            else if (Array.isArray(v.first_frames) && v.first_frames[0]) raw = typeof v.first_frames[0] === 'string' ? v.first_frames[0] : (v.first_frames[0].url || '');
            else if (Array.isArray(v.previews) && v.previews[0]) raw = typeof v.previews[0] === 'string' ? v.previews[0] : (v.previews[0].url || '');
        }
        return safeDzenUrl(String(raw || ''));
    }

    function normalizeDzenItem(item) {
        if (!item || typeof item !== 'object') return null;
        var v = item.video;
        if (!v || typeof v !== 'object') return null;
        var hideShorts = storageGet(KEY_SHORTS, true) !== false;
        var dur = parseInt(v.duration, 10) || 0;
        if (hideShorts && (v.isShortVideo || v.is_short_video || (dur > 0 && dur < 90))) return null;

        var vid = extractVideoId(item);
        if (!vid) return null;

        var title = stripTags(item.title || v.title || 'Видео').substring(0, 140) || 'Видео';
        var channel = stripTags(item.domain_title || (item.source && item.source.title) || '').substring(0, 64);
        var viewsStr = stripTags(v.views_formatted || '') || formatViews(v.views || item.views || 0);
        var img = resolveImageUrl(item, v);
        var streams = extractStreamsFromVideo(v);
        var watchLink = safeDzenUrl(item.link || ('https://dzen.ru/video/watch/' + encodeURIComponent(vid)));
        var pubDate = parseInt(item.publication_date || item.publicationDate || v.publication_date || v.publicationDate || 0, 10) || 0;

        var metaParts = [];
        if (channel) metaParts.push(channel);
        if (viewsStr) metaParts.push(viewsStr);

        return {
            id: 'dzen_' + vid,
            dzenId: vid,
            source: HISTORY_SOURCE,
            _dzen_plugin: true,
            title: title,
            name: title,
            original_title: metaParts.join(' · '),
            img: img,
            poster: img,
            background_image: img,
            channel: channel,
            duration: dur,
            views: viewsStr,
            pubDate: pubDate,
            watchLink: watchLink,
            hlsUrl: streams.hls,
            mp4Map: streams.mp4Map,
            params: { module: getCardModules() }
        };
    }

    function sortCardsNewestFirst(cards) {
        if (!Array.isArray(cards) || cards.length < 2) return cards;
        cards.sort(function (a, b) {
            return (b.pubDate || 0) - (a.pubDate || 0);
        });
        return cards;
    }

    function extractFeedResponse(data) {
        var root = (data && data.feedData && typeof data.feedData === 'object') ? data.feedData : data;
        var rawItems = (root && Array.isArray(root.items)) ? root.items : [];
        var cards = [];
        var seen = {};
        var i;
        for (i = 0; i < rawItems.length; i++) {
            var card = normalizeDzenItem(rawItems[i]);
            if (!card || seen[card.dzenId]) continue;
            seen[card.dzenId] = true;
            cards.push(card);
        }
        sortCardsNewestFirst(cards);
        var moreLink = '';
        if (root && root.more && typeof root.more.link === 'string') {
            moreLink = safeDzenUrl(root.more.link);
        }
        return { cards: cards, moreLink: moreLink };
    }

    function buildSubUrl(sub) {
        if (!sub) return API_EXPORT;
        if (sub.fetcher === 'export') return API_EXPORT;
        if (sub.fetcher === 'original') return API_ORIGINAL;
        return API_SEARCH + encodeURIComponent(String(sub.query || sub.title || 'видео'));
    }

    function dzenFetchCards(startUrl, minCards, maxHops, existingSeen, cb) {
        var collected = [];
        var seen = existingSeen || {};
        var curUrl = startUrl;
        var hops = 0;
        var limitHops = maxHops || 2;
        var targetCount = minCards || 12;

        var step = function () {
            if (!curUrl || hops >= limitHops || collected.length >= targetCount) {
                sortCardsNewestFirst(collected);
                cb(collected.length ? null : 'empty', {
                    cards: collected,
                    moreLink: curUrl || '',
                    hops: hops
                });
                return;
            }
            var reqUrl = curUrl;
            curUrl = '';
            hops += 1;
            dzenApiGet(reqUrl, function (err, data) {
                if (err || !data) {
                    sortCardsNewestFirst(collected);
                    cb(collected.length ? null : (err || 'empty'), {
                        cards: collected,
                        moreLink: '',
                        hops: hops
                    });
                    return;
                }
                var parsed = extractFeedResponse(data);
                var i;
                for (i = 0; i < parsed.cards.length; i++) {
                    var c = parsed.cards[i];
                    if (!seen[c.dzenId]) {
                        seen[c.dzenId] = true;
                        collected.push(c);
                    }
                }
                curUrl = parsed.moreLink || '';
                if (collected.length < targetCount && curUrl && hops < limitHops) {
                    step();
                } else {
                    sortCardsNewestFirst(collected);
                    cb(collected.length ? null : 'empty', {
                        cards: collected,
                        moreLink: curUrl,
                        hops: hops
                    });
                }
            });
        };

        step();
    }

    // ---------- PERSISTENT DEVICE SHELF CACHE (15 MIN, COMPACT) ----------

    function readShelfCacheStore() {
        var raw = storageGet(KEY_SHELF_CACHE, null);
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
        return raw;
    }

    function hydrateCachedCard(it) {
        if (!it || !it.dzenId || !isSafeKey(it.dzenId)) return null;
        var title = stripTags(it.title || 'Видео').substring(0, 140) || 'Видео';
        var channel = stripTags(it.channel || '').substring(0, 64);
        var viewsStr = stripTags(it.views || '');
        var img = safeDzenUrl(it.img || '');
        var metaParts = [];
        if (channel) metaParts.push(channel);
        if (viewsStr) metaParts.push(viewsStr);
        return {
            id: 'dzen_' + it.dzenId,
            dzenId: it.dzenId,
            source: HISTORY_SOURCE,
            _dzen_plugin: true,
            title: title,
            name: title,
            original_title: metaParts.join(' · '),
            img: img,
            poster: img,
            background_image: img,
            channel: channel,
            duration: parseInt(it.duration, 10) || 0,
            views: viewsStr,
            pubDate: parseInt(it.pubDate, 10) || 0,
            watchLink: safeDzenUrl(it.watchLink || ('https://dzen.ru/video/watch/' + encodeURIComponent(it.dzenId))),
            hlsUrl: safeDzenUrl(it.hlsUrl || ''),
            mp4Map: {},
            params: { module: getCardModules() }
        };
    }

    function getCachedShelf(cacheKey) {
        if (!isSafeKey(cacheKey)) return null;
        try {
            var store = readShelfCacheStore();
            if (!Object.prototype.hasOwnProperty.call(store, cacheKey)) return null;
            var entry = store[cacheKey];
            if (!entry || !Array.isArray(entry.items) || (Date.now() - (entry.ts || 0)) > SHELF_CACHE_TTL) {
                return null;
            }
            var cards = [];
            var i;
            for (i = 0; i < entry.items.length; i++) {
                var c = hydrateCachedCard(entry.items[i]);
                if (c) cards.push(c);
            }
            if (!cards.length) return null;
            return { cards: cards, hasMore: !!entry.hasMore };
        } catch (e) {
            return null;
        }
    }

    function setCachedShelf(cacheKey, cards, hasMore) {
        if (!isSafeKey(cacheKey) || !Array.isArray(cards) || !cards.length) return;
        try {
            var store = readShelfCacheStore();
            var compact = [];
            var i;
            for (i = 0; i < cards.length && compact.length < SHELF_CACHE_CARDS; i++) {
                var c = cards[i];
                if (!c || !c.dzenId) continue;
                compact.push({
                    dzenId: c.dzenId,
                    title: stripTags(c.title || '').substring(0, 120),
                    channel: stripTags(c.channel || '').substring(0, 48),
                    duration: c.duration || 0,
                    views: c.views || '',
                    pubDate: c.pubDate || 0,
                    img: safeDzenUrl(c.img || ''),
                    watchLink: safeDzenUrl(c.watchLink || ''),
                    hlsUrl: safeDzenUrl(c.hlsUrl || '')
                });
            }
            store[cacheKey] = { ts: Date.now(), hasMore: !!hasMore, items: compact };
            var keys = Object.keys(store);
            if (keys.length > SHELF_CACHE_MAX_KEYS) {
                keys.sort(function (a, b) {
                    return ((store[a] && store[a].ts) || 0) - ((store[b] && store[b].ts) || 0);
                });
                var removeCount = keys.length - SHELF_CACHE_MAX_KEYS;
                for (i = 0; i < removeCount; i++) {
                    delete store[keys[i]];
                }
            }
            storageSet(KEY_SHELF_CACHE, store);
        } catch (e) {}
    }

    function fetchShelfCached(cacheKey, url, minCards, maxHops, cb) {
        var cached = getCachedShelf(cacheKey);
        if (cached && cached.cards.length) {
            setTimeout(function () {
                cb(null, { cards: cached.cards, moreLink: cached.hasMore ? 'cached' : '' });
            }, 0);
            return;
        }
        dzenFetchCards(url, minCards, maxHops, null, function (err, res) {
            if (!err && res && res.cards.length) {
                setCachedShelf(cacheKey, res.cards, !!res.moreLink);
            }
            cb(err, res);
        });
    }

    // ---------- M3U8 QUALITY PARSER (from rutube.js) ----------

    function resolveRelUrl(baseUrl, rel) {
        if (/^https?:\/\//i.test(rel)) return rel;
        if (rel.indexOf('//') === 0) return 'https:' + rel;
        var m = baseUrl.match(/^(https?:\/\/[^\/]+)/i);
        if (rel.indexOf('/') === 0) return m ? (m[1] + rel) : rel;
        var clean = String(baseUrl).split('#')[0].split('?')[0];
        var dir = clean.substring(0, clean.lastIndexOf('/') + 1);
        return dir + rel;
    }

    function parseMasterM3u8(m3u8Text, masterUrl) {
        var lines = String(m3u8Text || '').split(/\r?\n/);
        var qualities = {};
        var currentRes = 0;
        var i;
        for (i = 0; i < lines.length; i++) {
            var line = lines[i].replace(/^\s+|\s+$/g, '');
            if (line.indexOf('#EXT-X-STREAM-INF') === 0) {
                var rm = line.match(/RESOLUTION=(\d+)x(\d+)/i);
                currentRes = rm ? (parseInt(rm[2], 10) || 0) : 0;
            } else if (line && line.charAt(0) !== '#') {
                if (currentRes > 0) {
                    var full = safeDzenUrl(resolveRelUrl(masterUrl, line));
                    if (full) {
                        var lbl = currentRes >= 2000 ? '2160p' : (currentRes >= 1400 ? '1440p' : (currentRes >= 1000 ? '1080p' : (currentRes >= 700 ? '720p' : (currentRes >= 460 ? '480p' : '360p'))));
                        if (!qualities[lbl]) qualities[lbl] = full;
                    }
                }
                currentRes = 0;
            }
        }
        return qualities;
    }

    function pickPreferredQuality(qualMap, pref) {
        var order = ['2160p', '1440p', '1080p', '720p', '480p', '360p', '240p', 'MP4'];
        if (pref && pref !== 'auto' && qualMap[pref]) return qualMap[pref];
        var prefNum = parseInt(pref, 10) || 0;
        var i;
        if (prefNum > 0) {
            for (i = 0; i < order.length; i++) {
                var k = order[i];
                var kn = parseInt(k, 10) || 0;
                if (qualMap[k] && kn > 0 && kn <= prefNum) return qualMap[k];
            }
        }
        for (i = 0; i < order.length; i++) {
            if (qualMap[order[i]]) return qualMap[order[i]];
        }
        return '';
    }

    // ---------- ISOLATED HISTORY & PROGRESS ----------

    function getProgressMap() {
        var m = storageGet(KEY_PROGRESS, {});
        return (m && typeof m === 'object' && !Array.isArray(m)) ? m : {};
    }

    function getVideoProgress(dzenId) {
        if (!isSafeKey(dzenId)) return null;
        var m = getProgressMap();
        return Object.prototype.hasOwnProperty.call(m, dzenId) ? m[dzenId] : null;
    }

    function saveVideoProgress(dzenId, pos, dur) {
        if (!isSafeKey(dzenId) || !(dur > 0)) return;
        var m = getProgressMap();
        var pct = Math.max(0, Math.min(100, Math.round((pos / dur) * 100)));
        m[dzenId] = { pos: Math.floor(pos), dur: Math.floor(dur), pct: pct, ts: Date.now() };
        storageSet(KEY_PROGRESS, m);
    }

    function getHistoryCards() {
        var arr = storageGet(KEY_HISTORY, []);
        if (!Array.isArray(arr)) return [];
        var out = [];
        var i;
        for (i = 0; i < arr.length && out.length < HISTORY_LIMIT; i++) {
            var it = arr[i];
            if (!it || !it.dzenId || !isSafeKey(it.dzenId)) continue;
            out.push({
                id: 'dzen_' + it.dzenId,
                dzenId: it.dzenId,
                source: HISTORY_SOURCE,
                _dzen_plugin: true,
                title: stripTags(it.title || 'Видео').substring(0, 140),
                name: stripTags(it.title || 'Видео').substring(0, 140),
                original_title: stripTags(it.channel || ''),
                img: safeDzenUrl(it.img || ''),
                poster: safeDzenUrl(it.img || ''),
                background_image: safeDzenUrl(it.img || ''),
                channel: stripTags(it.channel || ''),
                duration: parseInt(it.duration, 10) || 0,
                watchLink: 'https://dzen.ru/video/watch/' + encodeURIComponent(it.dzenId),
                hlsUrl: '',
                mp4Map: {},
                params: { module: getCardModules() }
            });
        }
        return out;
    }

    function pushHistory(card) {
        if (!card || !card.dzenId || !isSafeKey(card.dzenId)) return;
        var arr = storageGet(KEY_HISTORY, []);
        if (!Array.isArray(arr)) arr = [];
        var out = [{
            dzenId: card.dzenId,
            title: stripTags(card.title || '').substring(0, 140),
            channel: stripTags(card.channel || '').substring(0, 64),
            img: safeDzenUrl(card.img || ''),
            duration: card.duration || 0,
            ts: Date.now()
        }];
        var i;
        for (i = 0; i < arr.length && out.length < HISTORY_LIMIT; i++) {
            var it = arr[i];
            if (!it || !it.dzenId || it.dzenId === card.dzenId) continue;
            out.push(it);
        }
        storageSet(KEY_HISTORY, out);
    }

    function isOurCardObj(card) {
        if (!card || typeof card !== 'object') return false;
        if (card._dzen_plugin || card.source === HISTORY_SOURCE) return true;
        if (typeof card.id === 'string' && card.id.indexOf('dzen_') === 0) return true;
        return false;
    }

    function installHistoryIsolation() {
        if (favoriteGuardInstalled) return;
        favoriteGuardInstalled = true;
        try {
            if (window.Lampa && Lampa.Favorite && typeof Lampa.Favorite.add === 'function' && !Lampa.Favorite.__dzenIsolated) {
                Lampa.Favorite.__dzenIsolated = true;
                var origFavAdd = Lampa.Favorite.add;
                Lampa.Favorite.add = function (where, card) {
                    if (isOurCardObj(card)) return;
                    return origFavAdd.apply(this, arguments);
                };
            }
            if (window.Lampa && Lampa.Account && Lampa.Account.Bookmarks && typeof Lampa.Account.Bookmarks.push === 'function' && !Lampa.Account.Bookmarks.__dzenIsolated) {
                Lampa.Account.Bookmarks.__dzenIsolated = true;
                var origBmPush = Lampa.Account.Bookmarks.push;
                Lampa.Account.Bookmarks.push = function (method, type, card) {
                    if (isOurCardObj(card)) return;
                    return origBmPush.apply(this, arguments);
                };
            }
        } catch (e) {}
    }

    // ---------- SCREENSAVER & WAKE LOCK GUARD ----------

    function acquireKeepAlive() {
        releaseKeepAlive();
        try {
            if (window.Lampa && Lampa.Screensaver && typeof Lampa.Screensaver.stopSlideshow === 'function') {
                Lampa.Screensaver.stopSlideshow();
            }
        } catch (e1) {}
        keepAliveTimer = setInterval(function () {
            try {
                if (window.Lampa && Lampa.Screensaver && typeof Lampa.Screensaver.stopSlideshow === 'function') {
                    Lampa.Screensaver.stopSlideshow();
                }
            } catch (e2) {}
        }, 25000);
        try {
            if (navigator && navigator.wakeLock && typeof navigator.wakeLock.request === 'function') {
                navigator.wakeLock.request('screen').then(function (lock) {
                    wakeLockObj = lock;
                }, function () {});
            }
        } catch (e3) {}
    }

    function releaseKeepAlive() {
        if (keepAliveTimer) {
            clearInterval(keepAliveTimer);
            keepAliveTimer = null;
        }
        if (wakeLockObj) {
            var ref = wakeLockObj;
            wakeLockObj = null;
            try { if (typeof ref.release === 'function') ref.release(); } catch (e) {}
        }
    }

    // ---------- EMBED FALLBACK & PLAYBACK ----------

    function closeEmbedOverlay(restoreCtrl) {
        if (activeEmbedKeyHandler) {
            try { window.removeEventListener('keydown', activeEmbedKeyHandler, true); } catch (e1) {}
            activeEmbedKeyHandler = null;
        }
        if (activeEmbedOverlay) {
            var ov = activeEmbedOverlay;
            activeEmbedOverlay = null;
            try {
                var frs = ov.getElementsByTagName('iframe');
                var i;
                for (i = 0; i < frs.length; i++) {
                    try { frs[i].src = 'about:blank'; } catch (e2) {}
                }
                while (ov.firstChild) ov.removeChild(ov.firstChild);
                if (ov.parentNode) ov.parentNode.removeChild(ov);
            } catch (e3) {}
        }
        releaseKeepAlive();
        if (restoreCtrl) {
            try {
                if (window.Lampa && Lampa.Controller && typeof Lampa.Controller.toggle === 'function') {
                    Lampa.Controller.toggle(prevControllerName || 'content');
                }
            } catch (e4) {}
        }
    }

    function openEmbedFallback(seq, embedUrl, title) {
        if (seq !== playSessionSeq) return;
        releasePlayLock();
        closeEmbedOverlay(false);

        var safeUrl = safeDzenUrl(embedUrl);
        if (!safeUrl) {
            try { Lampa.Noty.show(tr('dzen_no_conn', 'Нет связи с Dzen')); } catch (en) {}
            return;
        }

        try {
            if (window.Lampa && Lampa.Controller && typeof Lampa.Controller.enabled === 'function') {
                var cur = Lampa.Controller.enabled();
                if (cur && cur.name && cur.name !== 'dzen_embed_player') prevControllerName = String(cur.name);
            }
        } catch (ec0) {}

        var ov = document.createElement('div');
        ov.id = 'dzen-embed-overlay';
        ov.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:#000;z-index:99999;overflow:hidden;';

        var fr = document.createElement('iframe');
        fr.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;border:0;display:block;';
        fr.setAttribute('frameborder', '0');
        fr.setAttribute('allowfullscreen', 'true');
        fr.setAttribute('allow', 'autoplay; fullscreen; encrypted-media; picture-in-picture');
        fr.setAttribute('referrerpolicy', 'no-referrer');
        fr.src = safeUrl;
        ov.appendChild(fr);

        var closeBtn = document.createElement('div');
        closeBtn.textContent = '×';
        closeBtn.title = title || MENU_TITLE;
        closeBtn.style.cssText = 'position:absolute;top:16px;right:20px;width:44px;height:44px;line-height:42px;text-align:center;font-size:28px;color:#fff;background:rgba(0,0,0,0.65);border:1px solid rgba(255,255,255,0.35);border-radius:22px;cursor:pointer;z-index:100000;';
        closeBtn.onclick = function () { closeEmbedOverlay(true); };
        ov.appendChild(closeBtn);

        document.body.appendChild(ov);
        activeEmbedOverlay = ov;
        acquireKeepAlive();

        activeEmbedKeyHandler = function (e) {
            var code = e ? (e.keyCode || e.which) : 0;
            if (code === 27 || code === 8 || code === 461 || code === 10009) {
                if (e && typeof e.preventDefault === 'function') e.preventDefault();
                if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
                closeEmbedOverlay(true);
            }
        };
        try { window.addEventListener('keydown', activeEmbedKeyHandler, true); } catch (ek) {}

        try {
            if (window.Lampa && Lampa.Controller && typeof Lampa.Controller.add === 'function') {
                Lampa.Controller.add('dzen_embed_player', {
                    toggle: function () {},
                    back: function () { closeEmbedOverlay(true); }
                });
                Lampa.Controller.toggle('dzen_embed_player');
            }
        } catch (ec1) {}
    }

    function stopPlayLoading() {
        try {
            if (window.Lampa && Lampa.Loading && typeof Lampa.Loading.stop === 'function') {
                Lampa.Loading.stop();
            }
        } catch (e) {}
    }

    function releasePlayLock() {
        playLock = false;
        stopPlayLoading();
        if (playLockTimer) {
            clearTimeout(playLockTimer);
            playLockTimer = null;
        }
    }

    function resolveFreshStreams(card, cb) {
        if (card.hlsUrl && isStreamFresh(card.hlsUrl)) {
            cb({ hls: card.hlsUrl, mp4Map: card.mp4Map || {}, embedUrl: '' });
            return;
        }
        // Прямой приоритетный запрос мимо очереди полок apiQueue для мгновенного отклика по тапу
        var q = String(card.title || card.dzenId || '').substring(0, 60);
        requestDzenText(API_SEARCH + encodeURIComponent(q), isJsonResponse, function (err, text) {
            var data = (!err && text) ? parseJsonSafe(text) : null;
            if (data) {
                var res = extractFeedResponse(data);
                var i;
                for (i = 0; i < res.cards.length; i++) {
                    if (res.cards[i].dzenId === card.dzenId && (res.cards[i].hlsUrl || pickPreferredQuality(res.cards[i].mp4Map || {}, 'auto'))) {
                        cb({ hls: res.cards[i].hlsUrl, mp4Map: res.cards[i].mp4Map || {}, embedUrl: '' });
                        return;
                    }
                }
            }
            var watchUrl = card.watchLink || ('https://dzen.ru/video/watch/' + encodeURIComponent(card.dzenId));
            var allowEmbed = storageGet(KEY_EMBED, false) === true;
            requestDzenText(watchUrl, null, function (err2, html) {
                if (!err2 && html) {
                    var m3 = html.match(/https:\/\/vd\d+\.okcdn\.ru\/video\.m3u8[^"'\\\s]+/i);
                    var emb = allowEmbed ? html.match(/https:\/\/dzen\.ru\/embed\/[A-Za-z0-9_\-]+/i) : null;
                    cb({
                        hls: m3 ? safeDzenUrl(m3[0]) : '',
                        mp4Map: {},
                        embedUrl: emb ? safeDzenUrl(emb[0]) : ''
                    });
                    return;
                }
                cb({ hls: '', mp4Map: {}, embedUrl: '' });
            }, 5000);
        }, 4500);
    }

    function launchNativeLampaPlayer(seq, card, primaryUrl, qualityDict) {
        if (seq !== playSessionSeq) return;
        releasePlayLock();
        activePlayingCard = card;
        acquireKeepAlive();

        var opts = {
            url: primaryUrl,
            title: card.title || MENU_TITLE,
            poster: card.img || ''
        };
        if (qualityDict && Object.keys(qualityDict).length) {
            opts.quality = qualityDict;
        }
        var prog = getVideoProgress(card.dzenId);
        if (prog && prog.pos > 10 && prog.pct < 92) {
            opts.timeline = { time: prog.pos, duration: prog.dur, percent: prog.pct };
        }
        try {
            Lampa.Player.play(opts);
            Lampa.Player.playlist([opts]);
        } catch (e) {
            releaseKeepAlive();
            try { Lampa.Noty.show(tr('dzen_no_conn', 'Ошибка запуска плеера')); } catch (e2) {}
        }
    }

    function playCard(card) {
        if (!card || !card.dzenId) return;
        var now = Date.now();
        if (now - lastClickTs < CLICK_GUARD_MS) return;
        lastClickTs = now;
        if (playLock) return;

        playLock = true;
        if (playLockTimer) { clearTimeout(playLockTimer); playLockTimer = null; }
        playSessionSeq += 1;
        var seq = playSessionSeq;
        playLockTimer = setTimeout(function () {
            if (seq === playSessionSeq) releasePlayLock();
        }, 12000);

        closeEmbedOverlay(false);
        pushHistory(card);

        var prefQ = String(storageGet(KEY_QUALITY, 'auto') || 'auto');
        var needsNetwork = !(card.hlsUrl && isStreamFresh(card.hlsUrl)) || (prefQ !== 'auto' && isTvOrAndroid());
        if (needsNetwork) {
            try {
                if (window.Lampa && Lampa.Loading && typeof Lampa.Loading.start === 'function') {
                    Lampa.Loading.start(function () {
                        playSessionSeq += 1;
                        releasePlayLock();
                    });
                }
            } catch (el) {}
        }

        resolveFreshStreams(card, function (resolved) {
            if (seq !== playSessionSeq) return;
            var hls = resolved.hls || '';
            var mp4Map = resolved.mp4Map || {};
            var mp4Pick = pickPreferredQuality(mp4Map, prefQ);

            // Desktop Web: prefer progressive MP4 if available (avoids okcdn CORS on HLS)
            if (!isTvOrAndroid() && mp4Pick) {
                launchNativeLampaPlayer(seq, card, mp4Pick, mp4Map);
                return;
            }

            if (hls) {
                if (prefQ === 'auto') {
                    var qDict = { 'Авто (HLS)': hls };
                    var k;
                    for (k in mp4Map) {
                        if (Object.prototype.hasOwnProperty.call(mp4Map, k) && !qDict[k]) qDict[k] = mp4Map[k];
                    }
                    launchNativeLampaPlayer(seq, card, hls, qDict);
                    return;
                }
                requestDzenText(hls, isM3u8Response, function (errM, m3u8Text) {
                    if (seq !== playSessionSeq) return;
                    var parsedQ = (!errM && m3u8Text) ? parseMasterM3u8(m3u8Text, hls) : {};
                    parsedQ['Авто (HLS)'] = hls;
                    var chosen = pickPreferredQuality(parsedQ, prefQ) || hls;
                    launchNativeLampaPlayer(seq, card, chosen, parsedQ);
                }, 2500);
                return;
            }

            if (mp4Pick) {
                launchNativeLampaPlayer(seq, card, mp4Pick, mp4Map);
                return;
            }

            if (resolved.embedUrl && storageGet(KEY_EMBED, false) === true) {
                try { Lampa.Noty.show(tr('dzen_stream_err', 'Прямой поток недоступен — открываем встроенный плеер')); } catch (en) {}
                openEmbedFallback(seq, resolved.embedUrl + '?autoplay=1', card.title);
                return;
            }

            releasePlayLock();
            try {
                Lampa.Noty.show(storageGet(KEY_EMBED, false) === true
                    ? tr('dzen_no_conn', 'Нет связи с Dzen')
                    : tr('dzen_stream_no_embed', 'Прямой поток недоступен (резервный iframe-плеер выключен в настройках)'));
            } catch (en2) {}
        });
    }

    // ---------- UI CARDS & TWO-LEVEL NAVIGATION ----------

    function decorateVideoCard(cardEl, item) {
        if (!cardEl) return;
        var root = cardEl[0] ? cardEl[0] : cardEl;
        if (!root || !root.classList) return;
        root.classList.add('card--dzen');
        var view = root.querySelector('.card__view');
        if (!view) return;

        if (item.duration > 0) {
            var durEl = document.createElement('div');
            durEl.className = 'card__dzen-badge';
            durEl.textContent = formatDuration(item.duration);
            view.appendChild(durEl);
        }

        var prog = getVideoProgress(item.dzenId);
        if (prog && prog.pct >= 5) {
            var pEl = document.createElement('div');
            pEl.className = 'card__dzen-progress' + (prog.pct >= 90 ? ' card__dzen-progress--done' : '');
            pEl.textContent = prog.pct >= 90 ? tr('dzen_watched_done', '✓ Просмотрено') : (prog.pct + '%');
            view.appendChild(pEl);
        }
    }

    function decorateTileCard(cardEl, item) {
        if (!cardEl) return;
        var root = cardEl[0] ? cardEl[0] : cardEl;
        if (!root || !root.classList) return;
        root.classList.add('card--dzen');
        root.classList.add('card--dzen-tile');
        var view = root.querySelector('.card__view');
        if (!view) return;
        var wrap = document.createElement('div');
        wrap.className = 'card__dzen-tile-label';
        if (item.is_search) {
            var iconBox = document.createElement('div');
            iconBox.innerHTML = ICON_SEARCH;
            wrap.appendChild(iconBox);
            var sTxt = document.createElement('span');
            sTxt.textContent = tr('dzen_search', 'Поиск');
            wrap.appendChild(sTxt);
        } else {
            var titleNode = document.createElement('span');
            titleNode.textContent = stripTags(item.title || '');
            wrap.appendChild(titleNode);
            if (item.subCount > 0) {
                var subNode = document.createElement('span');
                subNode.className = 'card__dzen-tile-sub';
                subNode.textContent = item.subCount + ' ' + tr('dzen_subs_count', 'подразд.');
                wrap.appendChild(subNode);
            }
        }
        view.appendChild(wrap);
    }

    function startSearchInput() {
        try {
            Lampa.Input.edit({
                title: tr('dzen_search_input', 'Поиск в Дзен Видео'),
                value: '',
                free: true,
                nosave: true
            }, function (val) {
                var q = stripTags(val || '');
                if (!q) return;
                Lampa.Activity.push({
                    url: '',
                    title: tr('dzen_search_prefix', 'Поиск: ') + q,
                    component: 'dzen_sub_list',
                    sub: { id: 'search', title: q, fetcher: 'search', query: q },
                    page: 1
                });
            });
        } catch (e) {}
    }

    function openSectionHub(section) {
        Lampa.Activity.push({
            url: '',
            title: section.title,
            component: 'dzen_section_hub',
            sectionId: section.id,
            page: 1
        });
    }

    function openSubList(sub, title) {
        Lampa.Activity.push({
            url: '',
            title: title || (sub && sub.title) || MENU_TITLE,
            component: 'dzen_sub_list',
            sub: sub,
            page: 1
        });
    }

    function setupCardInstance(cardObj, item) {
        if (!item) return;
        if (item.is_tile) {
            cardObj.use({
                onCreate: function () {
                    decorateTileCard(this.html, item);
                },
                onEnter: function () {
                    if (item.is_search) startSearchInput();
                    else if (item.section) openSectionHub(item.section);
                }
            });
            return;
        }
        cardObj.use({
            onCreate: function () {
                decorateVideoCard(this.html, item);
            },
            onEnter: function () {
                playCard(item);
            }
        });
    }

    function setupLineInstance(line) {
        line.use({
            onMore: function (data) {
                if (data && data.more) {
                    if (data.more.section) openSectionHub(data.more.section);
                    else if (data.more.sub) openSubList(data.more.sub, data.title);
                }
            },
            onInstance: setupCardInstance
        });
    }

    function buildSectionsTileRow() {
        var mods = getCardModules();
        var results = [{
            id: 'dzen_tile_search',
            is_tile: true,
            is_search: true,
            title: tr('dzen_search', 'Поиск'),
            name: tr('dzen_search', 'Поиск'),
            params: { module: mods }
        }];
        var i;
        for (i = 0; i < SECTIONS.length; i++) {
            var sec = SECTIONS[i];
            results.push({
                id: 'dzen_sec_' + sec.id,
                is_tile: true,
                section: sec,
                subCount: sec.subs.length,
                title: sec.title,
                name: sec.title,
                params: { module: mods }
            });
        }
        return {
            title: tr('dzen_sections', 'Разделы Дзен Видео'),
            results: results,
            total_pages: 1,
            params: { items: { mapping: 'line' } }
        };
    }

    function findSectionById(sectionId) {
        var i;
        for (i = 0; i < SECTIONS.length; i++) {
            if (SECTIONS[i].id === sectionId) return SECTIONS[i];
        }
        return SECTIONS[0];
    }

    // Главный экран: Поиск + плитки всех 10 разделов + Недавние + Рекомендации + Эксклюзивы + полки всех разделов при скролле
    function MainPage(object) {
        var comp = Lampa.Maker.make('Main', object);
        var sectionQueue = [];
        var loading = false;
        var destroyed = false;

        var loadSectionBatch = function (secBatch, done) {
            if (!secBatch.length) {
                done([]);
                return;
            }
            var lines = new Array(secBatch.length);
            var pending = secBatch.length;
            var finished = false;
            var finish = function () {
                if (finished) return;
                finished = true;
                var out = [];
                var j;
                for (j = 0; j < lines.length; j++) {
                    if (lines[j]) out.push(lines[j]);
                }
                done(out);
            };
            var i;
            for (i = 0; i < secBatch.length; i++) {
                (function (sec, idx) {
                    var primarySub = (sec.subs && sec.subs[0]) ? sec.subs[0] : { id: sec.id, title: sec.title, fetcher: 'search', query: sec.title };
                    fetchShelfCached('sec_' + sec.id, buildSubUrl(primarySub), 12, 2, function (err, res) {
                        if (!err && res && res.cards.length) {
                            lines[idx] = {
                                title: sec.title,
                                results: res.cards.slice(0, CARDS_PER_ROW),
                                total_pages: 2,
                                more: { section: sec }
                            };
                        }
                        pending -= 1;
                        if (pending <= 0) finish();
                    });
                })(secBatch[i], i);
            }
        };

        comp.use({
            onCreate: function () {
                var self = this;
                sectionQueue = SECTIONS.slice(1);
                var initialLines = [buildSectionsTileRow()];
                var recent = getHistoryCards();
                if (recent.length) {
                    initialLines.push({
                        title: tr('dzen_recent', 'Недавно просмотренное'),
                        results: recent,
                        total_pages: 1
                    });
                }

                var recSub = { id: 'rec', title: tr('dzen_recommended', 'Рекомендации'), fetcher: 'export', query: '' };
                var origSub = { id: 'orig', title: tr('dzen_exclusives', 'Эксклюзивы Дзен'), fetcher: 'original', query: '' };

                var topSlots = new Array(2);
                var pending = 2;
                var doneTop = function () {
                    if (destroyed) return;
                    var j;
                    for (j = 0; j < topSlots.length; j++) {
                        if (topSlots[j]) initialLines.push(topSlots[j]);
                    }
                    self.build(initialLines);
                };

                fetchShelfCached('main_rec', API_EXPORT, 12, 1, function (err1, res1) {
                    if (!err1 && res1 && res1.cards.length) {
                        topSlots[0] = {
                            title: recSub.title,
                            results: res1.cards.slice(0, CARDS_PER_ROW),
                            total_pages: res1.moreLink ? 2 : 1,
                            more: { sub: recSub }
                        };
                    }
                    pending -= 1;
                    if (pending <= 0) doneTop();
                });

                fetchShelfCached('main_orig', API_ORIGINAL, 12, 1, function (err2, res2) {
                    if (!err2 && res2 && res2.cards.length) {
                        topSlots[1] = {
                            title: origSub.title,
                            results: res2.cards.slice(0, CARDS_PER_ROW),
                            total_pages: res2.moreLink ? 2 : 1,
                            more: { sub: origSub }
                        };
                    }
                    pending -= 1;
                    if (pending <= 0) doneTop();
                });
            },
            onNext: function (resolve, reject) {
                if (destroyed || loading || !sectionQueue.length) {
                    reject();
                    return;
                }
                loading = true;
                var batch = sectionQueue.splice(0, SHELVES_PER_BATCH);
                loadSectionBatch(batch, function (lines) {
                    loading = false;
                    if (destroyed) { reject(); return; }
                    if (lines.length) resolve(lines);
                    else if (sectionQueue.length) {
                        loading = true;
                        var retry = sectionQueue.splice(0, SHELVES_PER_BATCH);
                        loadSectionBatch(retry, function (lines2) {
                            loading = false;
                            if (destroyed) { reject(); return; }
                            if (lines2.length) resolve(lines2);
                            else reject();
                        });
                    } else reject();
                });
            },
            onInstance: setupLineInstance,
            onDestroy: function () {
                destroyed = true;
                loading = false;
                sectionQueue = [];
            }
        });
        return comp;
    }

    // Экран раздела: загружаем ВСЕ подразделы (4–6 полок), чтобы на любом экране (1080p/4K/TV)
    // гарантированно отображались все подразделы без застревания на 2 строках
    function SectionHubPage(object) {
        var comp = Lampa.Maker.make('Main', object);
        var section = findSectionById(object && object.sectionId);
        var destroyed = false;

        var loadAllSubs = function (subsList, done) {
            if (!subsList.length) {
                done([]);
                return;
            }
            var lines = new Array(subsList.length);
            var pending = subsList.length;
            var finished = false;
            var finish = function () {
                if (finished) return;
                finished = true;
                var out = [];
                var j;
                for (j = 0; j < lines.length; j++) {
                    if (lines[j]) out.push(lines[j]);
                }
                done(out);
            };
            var i;
            for (i = 0; i < subsList.length; i++) {
                (function (sub, idx) {
                    fetchShelfCached('sub_' + sub.id, buildSubUrl(sub), 12, 2, function (err, res) {
                        if (!err && res && res.cards.length) {
                            lines[idx] = {
                                title: sub.title,
                                results: res.cards.slice(0, CARDS_PER_ROW),
                                total_pages: res.moreLink ? 2 : 1,
                                more: { sub: sub }
                            };
                        }
                        pending -= 1;
                        if (pending <= 0) finish();
                    });
                })(subsList[i], i);
            }
        };

        comp.use({
            onCreate: function () {
                var self = this;
                var allSubs = section.subs.slice();
                loadAllSubs(allSubs, function (lines) {
                    if (destroyed) return;
                    if (!lines.length) self.empty(tr('dzen_empty', 'Видео не найдены'));
                    else self.build(lines);
                });
            },
            onInstance: setupLineInstance,
            onDestroy: function () {
                destroyed = true;
            }
        });
        return comp;
    }

    // Полный список подраздела / поиска с пагинацией more.link
    function SubListPage(object) {
        var comp = Lampa.Maker.make('Category', object);
        var sub = (object && object.sub) || { id: 'rec', title: MENU_TITLE, fetcher: 'export', query: '' };
        var nextUrl = '';
        var hops = 0;
        var seenIds = {};
        var loading = false;
        var destroyed = false;

        comp.use({
            onCreate: function () {
                var self = this;
                dzenFetchCards(buildSubUrl(sub), 24, 3, seenIds, function (err, res) {
                    if (destroyed) return;
                    if (err && (!res || !res.cards.length)) {
                        self.empty(err === 'empty' ? tr('dzen_empty', 'Видео не найдены') : tr('dzen_no_conn', 'Нет связи с Dzen'));
                        return;
                    }
                    nextUrl = (res && res.moreLink) || '';
                    hops = (res && res.hops) || 1;
                    var cards = (res && res.cards) || [];
                    if (!cards.length) {
                        self.empty(tr('dzen_empty', 'Видео не найдены'));
                        return;
                    }
                    self.build({ results: cards, total_pages: nextUrl ? MAX_PAGINATION_HOPS : 1 });
                });
            },
            onNext: function (resolve, reject) {
                if (destroyed || loading || !nextUrl || hops >= MAX_PAGINATION_HOPS) {
                    reject();
                    return;
                }
                loading = true;
                var reqUrl = nextUrl;
                nextUrl = '';
                dzenFetchCards(reqUrl, 12, 2, seenIds, function (err, res) {
                    loading = false;
                    if (destroyed) { reject(); return; }
                    hops += (res && res.hops) || 1;
                    nextUrl = (res && res.moreLink) || '';
                    var cards = (res && res.cards) || [];
                    if (cards.length) resolve({ results: cards, total_pages: nextUrl ? MAX_PAGINATION_HOPS : hops });
                    else reject();
                });
            },
            onInstance: setupCardInstance,
            onDestroy: function () {
                destroyed = true;
                loading = false;
                nextUrl = '';
            }
        });
        return comp;
    }

    // ---------- GLOBAL SEARCH, MENU & SETTINGS ----------

    function registerGlobalSearch() {
        try {
            if (!window.Lampa || !Lampa.Search || typeof Lampa.Search.addSource !== 'function') return;
            Lampa.Search.addSource({
                title: tr('dzen_title', MENU_TITLE),
                search: function (params, onComplete) {
                    var q = stripTags((params && params.query) || '');
                    if (!q) { onComplete([]); return; }
                    dzenFetchCards(API_SEARCH + encodeURIComponent(q), 12, 2, null, function (err, res) {
                        if (err || !res || !res.cards.length) { onComplete([]); return; }
                        onComplete([{
                            title: tr('dzen_title', MENU_TITLE),
                            results: res.cards.slice(0, CARDS_PER_ROW),
                            total_pages: 1
                        }]);
                    });
                },
                onCancel: function () {},
                onSelect: function (params) {
                    if (params && params.element) playCard(params.element);
                },
                onMore: function (params) {
                    var q = stripTags((params && params.query) || '');
                    if (q) openSubList({ id: 'search', title: q, fetcher: 'search', query: q }, tr('dzen_search_prefix', 'Поиск: ') + q);
                }
            });
        } catch (e) {}
    }

    function openMain() {
        Lampa.Activity.push({
            url: '',
            title: tr('dzen_title', MENU_TITLE),
            component: 'dzen_main',
            page: 1
        });
    }

    function addMenu() {
        var title = tr('dzen_title', MENU_TITLE);
        var sort = storageGet('menu_sort', []);
        if (!Array.isArray(sort)) sort = [];
        if (sort.indexOf(title) < 0) {
            sort.push(title);
            storageSet('menu_sort', sort);
        }
        Lampa.Menu.addButton(ICON_MENU, title, openMain);
    }

    function addSettings() {
        if (!window.Lampa || !Lampa.SettingsApi) return;
        Lampa.SettingsApi.addComponent({
            component: 'dzen_video',
            name: tr('dzen_title', MENU_TITLE),
            icon: ICON_MENU
        });
        Lampa.SettingsApi.addParam({
            component: 'dzen_video',
            param: {
                name: KEY_QUALITY,
                type: 'select',
                values: {
                    auto: tr('dzen_set_quality_auto', 'Авто (HLS)'),
                    '1080p': '1080p',
                    '720p': '720p',
                    '480p': '480p',
                    '360p': '360p'
                },
                default: 'auto'
            },
            field: {
                name: tr('dzen_set_quality_name', 'Приоритетное качество'),
                description: tr('dzen_set_quality_descr', 'Выбор потока из HLS-манифеста или MP4')
            }
        });
        Lampa.SettingsApi.addParam({
            component: 'dzen_video',
            param: {
                name: KEY_SHORTS,
                type: 'trigger',
                default: true
            },
            field: {
                name: tr('dzen_set_shorts_name', 'Скрывать короткие ролики (< 90 с)'),
                description: tr('dzen_set_shorts_descr', 'Показывать только полноценные горизонтальные видео')
            }
        });
        Lampa.SettingsApi.addParam({
            component: 'dzen_video',
            param: {
                name: KEY_EMBED,
                type: 'trigger',
                default: false
            },
            field: {
                name: tr('dzen_set_embed_name', 'Резервный iframe-плеер Дзена'),
                description: tr('dzen_set_embed_descr', 'Выкл (по умолчанию): 0 стороннего JS, только прямые потоки HLS/MP4. Вкл: открывает встроенный плеер Дзена при сбое потока (выполняет JS Дзена и собирает телеметрию)')
            }
        });
        Lampa.SettingsApi.addParam({
            component: 'dzen_video',
            param: {
                name: KEY_PROXY,
                type: 'input',
                values: '',
                default: '',
                placeholder: 'https://your-proxy.example/?url='
            },
            field: {
                name: tr('dzen_set_proxy_name', 'CORS-прокси (только Web)'),
                description: tr('dzen_set_proxy_descr', 'Опционально для браузера на ПК (на Android TV запросы идут напрямую)')
            }
        });
    }

    function bindPlayerLifecycle() {
        try {
            if (!window.Lampa || !Lampa.PlayerVideo || !Lampa.PlayerVideo.listener) return;
            Lampa.PlayerVideo.listener.follow('timeupdate', function (e) {
                if (!activePlayingCard || !e) return;
                var cur = parseFloat(e.current) || 0;
                var dur = parseFloat(e.duration) || activePlayingCard.duration || 0;
                if (cur > 5 && dur > 0 && Math.floor(cur) % 10 === 0) {
                    saveVideoProgress(activePlayingCard.dzenId, cur, dur);
                }
            });
            Lampa.PlayerVideo.listener.follow('ended', function () {
                if (activePlayingCard && activePlayingCard.duration > 0) {
                    saveVideoProgress(activePlayingCard.dzenId, activePlayingCard.duration, activePlayingCard.duration);
                }
                activePlayingCard = null;
                releaseKeepAlive();
            });
            Lampa.PlayerVideo.listener.follow('destroy', function () {
                activePlayingCard = null;
                releaseKeepAlive();
                playSessionSeq += 1;
                releasePlayLock();
            });
        } catch (e) {}
    }

    function init() {
        injectStyles();
        installHistoryIsolation();
        bindPlayerLifecycle();
        Lampa.Component.add('dzen_main', MainPage);
        Lampa.Component.add('dzen_section_hub', SectionHubPage);
        Lampa.Component.add('dzen_sub_list', SubListPage);
        addMenu();
        addSettings();
        registerGlobalSearch();
    }

    function start() {
        if (!window.Lampa || !Lampa.Listener || !Lampa.Maker || !Lampa.Menu) {
            setTimeout(start, 100);
            return;
        }
        if (window.appready) {
            init();
            return;
        }
        Lampa.Listener.follow('app', function (e) {
            if (e && e.type === 'ready') init();
        });
    }

    window.__dzen_video_plugin_meta = { version: PLUGIN_VERSION, sections: SECTIONS.length };
    start();
})();
