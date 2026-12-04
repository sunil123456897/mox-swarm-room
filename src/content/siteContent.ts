import type { StackItem, VerifiedProof, WorkflowBlock } from '../core/types';

export const AUTHOR = {
  name: 'Иван Староселец',
  role: 'AI-First Builder · Enterprise QA (2+ года)',
  telegramHandle: '@IvanIvanovichIvanov25',
  telegramUrl: 'https://t.me/IvanIvanovichIvanov25',
  githubHandle: 'sunil123456897',
  githubUrl: 'https://github.com/sunil123456897',
  repoUrl: 'https://github.com/sunil123456897/mox-swarm-room',
} as const;

export interface AuthorReason {
  readonly text: string;
  readonly proofLabel: string;
  readonly url: string;
}

export const THREE_REASONS: readonly AuthorReason[] = [
  {
    text: 'Управляю ИИ под жёсткий контракт: 243 ветки автомата и 3D Фурье-движок (0.18% RMS) без WebGL и заглушек.',
    proofLabel: 'Perevod3 · 79 тестов, strict TS',
    url: 'https://github.com/sunil123456897/Perevod3',
  },
  {
    text: '2+ года в enterprise QA — проверяю диффы модельных правок автотестами, линтерами и живым экраном без it.skip.',
    proofLabel: 'Exel_otchet · 1369 pytest, mypy --strict',
    url: 'https://github.com/sunil123456897/Exel_otchet',
  },
  {
    text: 'Довожу сложные задачи до независимой приёмки: улучшил оценку C_89 у Теренса Тао, решение принято в main.',
    proofLabel: 'teorth/optimizationproblems#460',
    url: 'https://github.com/teorth/optimizationproblems/pull/460',
  },
];

export const VERIFIED_PROOFS: readonly VerifiedProof[] = [
  {
    id: 'perevod3',
    label: 'Perevod3',
    metric: '79 тестов · strict TS',
    summary:
      'Веб-студия перевода новелл с чистым ESLint, строгим TypeScript и 79 автотестами критических пользовательских сценариев.',
    url: 'https://github.com/sunil123456897/Perevod3',
  },
  {
    id: 'exel-otchet',
    label: 'Exel_otchet',
    metric: '1369 pytest · mypy --strict',
    summary:
      'Инструмент автоматической обработки отчётов с жёсткой проверкой контрактов: 1369 автотестов pytest, строгий mypy --strict и чистый ruff.',
    url: 'https://github.com/sunil123456897/Exel_otchet',
  },
  {
    id: 'tao-460',
    label: 'teorth/optimizationproblems#460',
    metric: 'C_89 <= 0.0301388757',
    summary:
      'Улучшил численную оценку в открытой задаче оптимизации из репозитория математика Теренса Тао — результат независимо перепроверен и принят в main.',
    url: 'https://github.com/teorth/optimizationproblems/pull/460',
  },
  {
    id: 'heilbronn-148',
    label: 'tejstead/heilbronn-site#148',
    metric: '80-значные KKT-Newton',
    summary:
      'Уточнил геометрические рекорды в задаче Хейльбронна о расстановке точек до 80 знаков и подтвердил решения формальной проверкой в Lean 4.',
    url: 'https://github.com/tejstead/heilbronn-site/pull/148',
  },
];

export const WORKFLOW_SECTIONS: readonly WorkflowBlock[] = [
  {
    title: 'Среда, модели, MCP, скиллы и моя роль',
    items: [
      'Моя роль: я не пишу продакшн-код руками с нуля; отвечаю за концепт, жёсткие рамки контракта, ручной плейтест, ревью диффов, отбраковку AI-слопа и финальную приёмку.',
      'Модели и IDE: работал в Antigravity IDE (/grill-me, /swarm, /deep-research) с двумя моделями — Gemini 4 для параллельной сборки и изолированных воркеров /swarm, и Claude Opus 5.5 (High) для независимого финального аудита v4 -> v5.',
      'MCP и инструменты среды: встроенный webview_browser для живого QA в Chromium (1440×900 и 375×812) и agent-memory для переноса инвариантов между сессиями; внешние коммерческие MCP-коннекторы намеренно не подключал, чтобы проект оставался 100% статикой без секретов.',
      'Скиллы и субагенты: via-negativa-architect (вычитание лишнего стека), modern-web-guidance и impeccable (дизайн и вёрстка), auteur-director (режиссура сцены), blind-critic и work-auditor (независимая приёмка без доступа к редактированию).',
    ],
  },
  {
    title: 'Ключевые промпты (промпт → ответ AI → что я исправил)',
    items: [
      'Концепт и типажи: попросил отойти от скучного корпоративного дашборда SHIP GATE и сделать переговорку 4 моделей 2026 года → AI сперва выдал устаревшие штампы и однообразную истерику Gemini → я перекалибровал характеры, убрал спойлерные бейджи и развёл правильные выборы по разным агентам.',
      'Вычитание стека: задал через via-negativa-architect правило «один types.ts, ноль Three.js/Redux/Framer Motion» → AI собрал чистый редьюсер и Canvas2D, но на ручном плейтесте я поймал подтормаживания анимации → перевёл рендер на батчинг и запечённые спрайты.',
      'Ручной плейтест v2: описал живые ощущения («сцена не реагирует на сюжет, Canvas подлагивает, сообщения летят слишком быстро») → AI добавил темп 1×/2× и кнопку «Далее», поактовую сборку и переделал абстрактные точки в физический логотип с вводом любого слова.',
      'Перекрёстный аудит Claude Opus 5.5 (v4 -> v5): отдал сборку независимой модели на разбор кода и UX → аудит вскрыл расхождения доки↔код, отсутствие кириллицы у Space Grotesk, тик сюжета в фоне при deep-link и шаблонность выборов «→ GPT» → все пункты закрыл в v5.',
    ],
  },
  {
    title: 'Реальные ошибки ИИ и что я изменил сам',
    items: [
      'Раунд 1 QA (e0802ca): поймал 404 на /favicon.ico, обрезку кнопки звука на 375px, вложенные карточки и ранний рендер концовки до финальной реплики — исправил и перепроверил в Chromium.',
      'Плейтест v2 (3f126f4): убрал тормоза Canvas2D за счёт батчинга рёбер в 2 stroke() и ядер в 3 fill() плюс запечённые 32×32 glow-спрайты без shadowBlur; добавил темп 1×/2× и «Далее».',
      'Баг математики концовок (v4, 38ab35e): чистый проход 5× Gemini сваливался в chaos_rebel вместо purple_slop, а ранние stageCue протекали в финалы — перекалибровал дельты (Option B), изолировал activeCue и проверил все 243 траектории плюс 4 канонических пути (CANONICAL_ENDING_PATHS).',
      'Аудит Claude Opus 5.5 (v5): заменил Space Grotesk на кириллический Onest, переписал SVG-экспорт для Figma на честные векторные <path> по буквам и чистый 1600×900 PNG, свёл акценты к единому мятному #80E3D7, поставил сюжет на паузу в deep-link и вычистил ложные метрики из документации.',
    ],
  },
  {
    title: 'Таймлайн, коммиты и статистика токенов',
    items: [
      '10:35–12:25 MSK (1 ч 50 мин, e0802ca): разбор брифа, отказ от SHIP GATE, интервью /grill-me, параллельная сборка v1 в /swarm и 2 раунда живого QA в Chromium.',
      '12:52–13:18 MSK (26 мин, 3f126f4): итерация v2 после ручного плейтеста и разбора ощущений (между фазами тестировал стенд руками как пользователь).',
      '14:49–15:18 MSK (29 мин, 007b7c3): режиссёрская пересборка v3 (auteur-director), переход на физический логотип MOX/своё слово и живые DOM stageCue.',
      '15:36–16:08 MSK (32 мин, 38ab35e): глубокий аудит v4 (/deep-research), перебалансировка 243 траекторий, изоляция glyphIds, экспорт и галерея концовок.',
      '19:41–21:55 MSK (~45 мин активной работы, v5): независимый аудит Claude Opus 5.5 (High) и финальная доводка — кириллица Onest, векторный <path> Figma SVG, PNG α, пересборка драматургии и закрытие требований брифа.',
      '22:25–23:25 MSK + v8–v9 (~2 ч, v5.1–v9): плавный LLM-стриминг чата без layout shift + кино-оптика 3D-астролябии Фурье (8-бакетная Z-сортировка, Dual-Buffer HDR-bloom без shadowBlur, фазово-выровненный 3D-морфинг, Porsche 911 GT3 CAR, 2с full-bleed интро N: 1→144, чистый UI 33/67%, 12-FPS гэг Акта 2) + живая студия v9 (Ctrl+V / drop любого SVG из Figma, свободное рисование в 3D по холсту и экспорт 6с 60 FPS видео-рила MP4/WebM со звуком D-Lydian).',
      'Итого активной работы: ~6 ч 00 мин. Статистика токенов: суммарный счётчик по всем параллельным воркерам /swarm не экспортируется единой цифрой в UI Antigravity (видны процент квоты и пошаговые логи); всего выполнил 9 итераций с изолированными воркерами.',
    ],
  },
];

export const STACK_ITEMS: readonly StackItem[] = [
  {
    category: 'Frontend (UI и типизация)',
    tech: 'React 19 + TypeScript (strict, noUncheckedIndexedAccess, noUnusedLocals)',
    rationale:
      'Строгий контракт на этапе компиляции удерживает связь между сценарием, stageCue-редьюсером, физическим движком и компонентами интерфейса.',
    rejected:
      'Redux Toolkit / Zustand — избыточны для одного детерминированного автомата; чистый simReducer проверяется в Vitest за миллисекунды без провайдеров.',
  },
  {
    category: 'Backend и база данных',
    tech: 'Нет (100% статика; localStorage только для открытых концовок)',
    rationale:
      'Публичный стенд открывается мгновенно без холодного старта сервера, утечки API-ключей и сетевых сбоев во время просмотра.',
    rejected:
      'Серверный прокси к LLM API и внешняя БД — добавляют секреты, квоты и латентность там, где нужен воспроизводимый клиентский сценарий.',
  },
  {
    category: 'Сборка, стили и шрифты',
    tech: 'Vite (base: "./") + Tailwind CSS v4 + @fontsource/onest / Inter / JetBrains Mono + Prettier',
    rationale:
      'Относительные пути для GitHub Pages, локальный кириллический Onest без подмены шрифта, единый мятный акцент #80E3D7 и автоматическое форматирование.',
    rejected:
      'MUI, Framer Motion, Space Grotesk и Google Fonts CDN — раздувают бандл, тянут внешние запросы и ломают кириллические заголовки фолбэком.',
  },
  {
    category: '3D-астролябия Фурье и кино-оптика',
    tech: 'Unified 3D Circular Fourier Astrolabe на 2D Canvas (SoA + 8-бакетный Z-Sort + Dual-Buffer HDR-bloom) + Figma SVG (<path>) и 3D PNG 1600×900',
    rationale:
      'Разложение 3D-кривой на истинные контрвращающиеся 3D-круги в R³ с фазово-выровненным морфингом (MOX ↔ CIRCLE ↔ 404 ↔ GT3 CAR ↔ любое слово), C¹ Hermite-мостами, Dual-Buffer билинейным HDR-bloom без shadowBlur, 3D-пружиной от курсора, ползунком N = 1..512 в реальном времени и чистым экспортом PNG/PNG α/SVG.',
    rejected:
      'Three.js / WebGL и shadowBlur — WebGL избыточен и конфликтует с драматургией Акта 2, а собственный SoA + рекуррентный DFT/eval укладываются в ~2.4 ms на десктопе без тяжёлых зависимостей.',
  },
  {
    category: 'AI-модели и среда разработки',
    tech: 'Antigravity IDE · Gemini 4 (сборка и /swarm) · Claude Opus 5.5 (High) (финальный аудит)',
    rationale:
      'Разделение ролей между генерацией в параллельном /swarm и независимым кросс-модельным аудитом вскрывает ошибки, которые одна модель не замечает за собой.',
    rejected:
      'Один длинный чат с одной моделью без смены контекста — быстро накапливает дрейф и пропускает расхождения между кодом и документацией.',
  },
  {
    category: 'MCP, плагины и скиллы',
    tech: 'webview_browser (QA 1440×900 / 375×812), agent-memory, скиллы via-negativa-architect, modern-web-guidance, impeccable, blind-critic, work-auditor, auteur-director',
    rationale:
      'Живая проверка реального DOM и вёрстки в Chromium плюс специализированные роли для вычитания лишнего, режиссуры и независимой приёмки.',
    rejected:
      'Внешние коммерческие MCP-коннекторы — не требовались для автономного статического стенда и только усложнили бы воспроизводимость.',
  },
  {
    category: 'Звук и доп. сервисы',
    tech: 'Procedural Web Audio API (выключен по умолчанию, без аудиофайлов и сторонних CDN/аналитики)',
    rationale:
      'Короткие процедурные сигналы с раздельными голосами 4 моделей синтезируются на клиенте без сетевых запросов и сторонних трекеров.',
    rejected:
      'Howler.js, внешние MP3/WAV и сторонние скрипты аналитики — лишний вес сети и зависимость от внешних доменов.',
  },
  {
    category: 'Тестирование и хостинг',
    tech: 'Vitest (полный обход 243 путей + инварианты физики и SVG) + GitHub Actions → GitHub Pages',
    rationale:
      'CI-гейт публикует сборку только после прохождения tsc --noEmit, eslint, полного обхода 243 веток, тестов физики/SVG и vite build.',
    rejected:
      'Выборочное ручное прокликивание и ручной деплой — именно они пропускают редкие ветки баланса и утечки stageCue.',
  },
];

export const MOX_BRIDGE_ITEMS: readonly string[] = [
  'Telegram Bot API за 2–3 дня: тот же чистый редьюсер состояний и строгий types.ts-контракт переносятся на бота с идемпотентной обработкой update_id, защитой от повторных кликов и детерминированными тестами диалоговых веток.',
  'Webhooks и CRM без тихих сбоев: контрактные тесты и запрет пустых catch {} адаптируются под приём вебхуков и синхронизацию с CRM — с валидацией payload, таймаутами, экспоненциальным retry и прозрачным dead-letter логом.',
  'Structured LLM outputs в проде: разделение на оркестрацию, жёсткую схему ответа и независимую приёмку переносится на коммерческие LLM-пайплайны со strict JSON-валидацией, автоматическим fallback-провайдером и PII/NDA-фильтром до выдачи.',
];
