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

export const THREE_REASONS: readonly string[] = [
  'Управляю разными ИИ как командой под жёсткие рамки, а не «прошу сделать красиво».',
  '2+ года в enterprise QA и аллергия на фальшь: не верю модели на слово, пока тест и визуал не прошли проверку.',
  'Довожу нестандартные задачи до публичного проверяемого результата — даже без ручного написания кода с нуля.',
];

export const VERIFIED_PROOFS: readonly VerifiedProof[] = [
  {
    id: 'tao-460',
    label: 'teorth/optimizationproblems#460',
    metric: 'C_89 <= 0.0301388757',
    summary:
      'Лучшая независимо перепроверенная (без *) верхняя оценка на main в репозитории Теренса Тао ([Sta2026] / PR #380).',
    url: 'https://github.com/teorth/optimizationproblems/pull/460',
  },
  {
    id: 'heilbronn-148',
    label: 'tejstead/heilbronn-site#148',
    metric: '80-значные KKT-Newton',
    summary:
      'Смерженные 80-значные KKT-Newton уточнения задачи Хейльбронна (n = 13, 16, усечённые из 500-значных сертификатов) + Lean 4 (n = 13, 14) в lean-dag-rsi.',
    url: 'https://github.com/tejstead/heilbronn-site/pull/148',
  },
  {
    id: 'exel-otchet',
    label: 'Exel_otchet',
    metric: '1369 pytest · mypy --strict',
    summary:
      'Инструмент обработки отчётов с жёсткой проверкой контрактов: 1369 автотестов pytest, строгий mypy --strict и чистый ruff.',
    url: 'https://github.com/sunil123456897/Exel_otchet',
  },
  {
    id: 'perevod3',
    label: 'Perevod3',
    metric: '79 тестов · strict TS',
    summary:
      'Веб-студия перевода новелл с чистым ESLint, строгим TypeScript и 79 автотестами критических сценариев.',
    url: 'https://github.com/sunil123456897/Perevod3',
  },
];

export const WORKFLOW_SECTIONS: readonly WorkflowBlock[] = [
  {
    title: 'Как я проектировал и собирал SWARM ROOM',
    items: [
      'Среда и оркестрация: Antigravity + Gemini 4. Вместо одного промпта я разбил работу на интервью, вычитание лишнего, параллельный /swarm из изолированных воркеров, независимый QA и три живые итерации пересборки (v2, v3 и v4).',
      'Дизайн-интервью (/grill-me, 7 шагов): до кода зафиксировал концепт («от сломанного фиолетового логотипа к строгой студии»), границы приватности и критерии готовности.',
      'Архитектурное вычитание (via-negativa-architect): отказался от Redux, Three.js, Framer Motion и пакетов иконок в пользу одного чистого редьюсера и батчевого 2D Canvas.',
      'Параллельная сборка (/swarm): воркеры владели непересекающимися слоями — физика/редьюсер/тесты, сценарий/stageCues, React UI и экспорт логотипа — по общему контракту types.ts.',
      'Независимый контроль качества: blind-critic, work-auditor, auteur-director и глубокий аудит v4 (/deep-research) проверяли код, математику 243 веток и UX без поблажек.',
    ],
  },
  {
    title: 'Реальные ошибки ИИ, которые я поймал и исправил (Catch Log)',
    items: [
      'До кода (e0802ca): забраковал скучный шаблон «SHIP GATE» (корпоративный дашборд со светофорами) и пересобрал идею в живой симулятор роя. В Раунде 1 QA выловил 404 на /favicon.ico, обрезку кнопки звука на 375px, вложенные карточки и ранний Ending Card — закрыл в Раунде 2 (PASS).',
      'Плейтест v2 (3f126f4): убрал устаревшие штампы у 4 моделей, перевёл Canvas2D на батчевый рендер (650 -> 11 draw calls) и добавил управление темпом 1× / 2× + «Далее».',
      'Режиссёрский разбор v3 (007b7c3): заменил абстрактные точки на физический логотип MOX со своей песочницей слов, добавил live DOM stageCue-гэги (CIRCLE от Claude, стикер «ВСЁ ОК!» поверх NaN% от Gemini, штамп 0 коммитов от Grok) и перемешал intent-выборы [1, 2, 1, 0, 2].',
      'Глубокий аудит v4 (/deep-research) — скрытый баг математики концовок и пустыня stageCue: нашёл, что 5× выборов Gemini проваливались в chaos_rebel из-за chaos: +7 на слопе, а ранние stageCue протекали в несвязанные концовки. Перекалибровал дельты (Option B), изолировал activeCue на финалах и закрыл 2-ю половину актов живыми stageCue.',
      'Утилитарный апгрейд v4: добавил изоляцию glyphIds (без межбуквенных «мостиков» в 8-символьных словах), экспорт логотипа в SVG для Figma и 2× PNG, шаринг через ?word= deep-link, галерею 4 концовок и browser 4th-wall (динамический favicon, visibilitychange-гэг вкладки, window.__swarm.matrix()).',
    ],
  },
  {
    title: 'Таймлайн работы и коммиты',
    items: [
      '10:35–12:25 MSK (e0802ca) — бриф MOX, отказ от SHIP GATE, /grill-me, параллельная сборка v1 в /swarm и два раунда QA в Chromium (1440×900 и 375×812).',
      '12:52–13:18 MSK (3f126f4) — итерация v2 по живому плейтесту: перекалибровка 4 характеров, батчевый 60 FPS Canvas2D, поактовые слои и темп чата.',
      '14:49–15:18 MSK (007b7c3) — итерация v3 по разбору auteur-director: физический логотип MOX/своё слово, живые DOM stageCue, перемешанные выборы и блок THREE_REASONS.',
      'v4 (/deep-research) — исправление баланса 243 путей (Option B), изоляция glyphIds, экспорт SVG/PNG для Figma, ?word= deep-link, галерея концовок, пасхалки слов и browser 4th-wall.',
    ],
  },
];

export const STACK_ITEMS: readonly StackItem[] = [
  {
    category: 'UI и типизация',
    tech: 'React 19 + TypeScript (strict)',
    rationale:
      'Строгий режим с noUncheckedIndexedAccess и noUnusedLocals держит контракт между сценарием, stageCue-редьюсером, физикой и UI на этапе компиляции.',
    rejected:
      'Redux Toolkit / Zustand — избыточны для одного детерминированного автомата; чистый simReducer тестируется в Vitest за миллисекунды без провайдеров и моков.',
  },
  {
    category: 'Сборка и стили',
    tech: 'Vite (base: "./") + Tailwind CSS v4',
    rationale:
      'Сборка под относительные пути GitHub Pages, локальные шрифты @fontsource и контрастная тёмная OKLCH-палитра без сторонних UI-фреймворков.',
    rejected:
      'MUI / Framer Motion / пакеты иконок и CDN-шрифты — раздувают бандл, тянут внешние запросы и мешают точному контролю геометрии на 375px.',
  },
  {
    category: 'Физический логотип и экспорт',
    tech: 'Batched 2D Canvas + Headless Glyph Engine (Float32Array + SVG/PNG)',
    rationale:
      'Векторный сэмплер с изоляцией glyphIds (латиница, кириллица, MOX, CIRCLE, 404), пружины на Float32Array (< 0.5 мс/кадр) и выгрузка SVG для Figma / 2× PNG.',
    rejected:
      'Three.js / WebGL и живые ключи LLM API — WebGL избыточен для 104 точек и рискует потерей контекста на мобильных, а детерминированный сценарий исключает утечку секретов и сетевые лаги.',
  },
  {
    category: 'Звук и 4th-wall',
    tech: 'Procedural Web Audio API + Browser Chrome API',
    rationale:
      'Выключен по умолчанию, раздельные синтезированные голоса 4 моделей, динамический SVG-favicon, ?word= deep-link и консольная матрица window.__swarm.matrix().',
    rejected:
      'Howler.js и внешние MP3/WAV-файлы — лишний вес сети, риски автоплея и задержки ради 7 коротких процедурных сигналов.',
  },
  {
    category: 'Тестирование',
    tech: 'Vitest (243-path exhaustive check + glyph & cue invariants)',
    rationale:
      'Полный обход 3^5 = 243 траекторий, проверка 4 чистых ролевых путей, изоляции glyphIds, санитизации stageCue в концовках и регекс-гигиены.',
    rejected:
      'Выборочное ручное прокликивание пары веток — именно оно пропустило бы баг 5× Gemini -> chaos_rebel и утечку ранних stageCue.',
  },
  {
    category: 'Деплой',
    tech: 'GitHub Actions + GitHub Pages',
    rationale:
      'Автоматический деплой публикует артефакт только после зелёного прохождения tsc --noEmit, eslint, vitest и vite build.',
    rejected:
      'Платный серверный хостинг и ручной деплой — статическая сборка с CI-гейтом проще, дешевле и воспроизводима из любого коммита.',
  },
];

export const MOX_BRIDGE_ITEMS: readonly string[] = [
  'Telegram Bot API за 2–3 дня: тот же чистый редьюсер состояний и строгий types.ts-контракт переносятся на бота с идемпотентной обработкой update_id, защитой от повторных кликов и детерминированными тестами диалоговых веток.',
  'Webhooks и CRM без тихих сбоев: контрактные тесты и запрет пустых catch {} адаптируются под приём вебхуков и синхронизацию с CRM — с валидацией payload, таймаутами, экспоненциальным retry и прозрачным dead-letter логом.',
  'Structured LLM outputs в проде: разделение на оркестрацию, жёсткую схему ответа и независимую приёмку переносится на коммерческие LLM-пайплайны со strict JSON-валидацией, автоматическим fallback-провайдером и PII/NDA-фильтром до выдачи.',
];
