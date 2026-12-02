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
      'Среда и оркестрация: Antigravity + Gemini 4. Вместо одного монолитного промпта я разбил процесс на интервью, вычитание лишнего, параллельный /swarm из изолированных воркеров, независимый QA и две итерации живой пересборки (v2 и v3).',
      'Дизайн-интервью (/grill-me, 7 шагов): заранее зафиксировал концепт, драматургию («от сломанного фиолетового логотипа к строгой студии»), границы приватности и критерии готовности до первой строчки кода.',
      'Архитектурное вычитание (via-negativa-architect): убрал лишние библиотеки (Redux, Three.js, Framer Motion, пакеты иконок), оставил один чистый редьюсер и zero-allocation батчевый 2D Canvas.',
      'Параллельная сборка (/swarm): воркеры владели непересекающимися слоями — физика/редьюсер/тесты, сценарий/stageCues, React UI и песочница слов — по строгому контракту types.ts.',
      'Контроль качества: modern-web-guidance и impeccable задали визуальную дисциплину, blind-critic и work-auditor проверяли билд со стороны, а режиссёрский разбор v3 (auteur-director) довёл диегезис, комедию и мини-продукт до цельной формы.',
    ],
  },
  {
    title: 'Реальные ошибки ИИ, которые я поймал и исправил',
    items: [
      'Провал первой концепции («SHIP GATE»): модель сначала предложила скучный корпоративный QA-дашборд со светофорами. Я забраковал этот вектор и перевёл проект в живой симулятор управления роем из 4 ИИ.',
      'Дефекты Раунда 1 QA (1440×900 и 375×812), выловленные blind-critic и work-auditor: 404 на /favicon.ico, обрезанная кнопка звука в мобильной шапке 375px, вложенные карточки пруфов и ранний рендер Ending Card до появления claude_burner_acc_2. Все закрыты в Раунде 2 (PASS).',
      'Плейтест v2 — перекалибровка 4 типажей и рендера: убрал устаревшие штампы, пересобрал характеры (скрытый идеолог Claude, профессор-гик GPT, bug-blind оптимист Gemini, шумный Grok), перевёл Canvas2D на батчевый рендер (650 -> 11 draw calls) и добавил 1× / 2× + «Далее».',
      'Режиссёрский разбор v3 (auteur-director) — диегезис, темп и честная игра: выявил 5 системных слабостей — спойлерные бейджи агентов, «правильный» выбор всегда под индексом 0, длинные пересказы вместо живого действия в DOM, абстрактные точки вместо осязаемого продукта и нравоучительные плохие концовки.',
      'Исправление в v3: добавил векторную физику генеративного логотипа MOX (в финале можно вписать любое слово), живые DOM-реакции stageCue (Claude скругляет MOX в круг и блокирует кнопку хаоса, Gemini клеит фиолетовый стикер «ВСЁ ОК!» поверх NaN%, Grok вешает штамп 0 коммитов), перемешал intent-выборы с реальными компромиссами и вынес «3 причины работать со мной» на верх вкладки AI Workflow.',
    ],
  },
  {
    title: 'Таймлайн работы по этапам',
    items: [
      '10:35–10:55 MSK — разбор брифа MOX, отказ от шаблона «SHIP GATE», 7-шаговое интервью /grill-me и утверждение концепта SWARM ROOM.',
      '10:55–12:04 MSK — архитектурное вычитание (via-negativa-architect), контракт types.ts и параллельная сборка v1 в /swarm с проверкой 243 веток.',
      '12:04–12:25 MSK — два раунда живого QA в Chromium (1440×900 и 375×812), аудит blind-critic и work-auditor, закрытие мобильных и стриминг-дефектов (PASS).',
      '12:52–13:20 MSK — итерация v2 по живому плейтесту: перекалибровка 4 моделей, батчевый Canvas2D-рендер, поактовые слои билда и темп чата.',
      '14:49 MSK — итерация v3 по режиссёрскому разбору (auteur-director): физический генеративный логотип MOX с вводом своего слова, живые DOM stageCue-гэги, перемешанные intent-выборы с нейтральными тегами, хлесткие панчлайны плохих концовок и блок THREE_REASONS в AI Workflow.',
    ],
  },
];

export const STACK_ITEMS: readonly StackItem[] = [
  {
    category: 'UI и типизация',
    tech: 'React 19 + TypeScript (strict)',
    rationale:
      'Строгий режим с noUncheckedIndexedAccess и noUnusedLocals держит контракт между сценарием, stageCue-редьюсером, физикой и компонентами на этапе компиляции.',
  },
  {
    category: 'Сборка и стили',
    tech: 'Vite (base: "./") + Tailwind CSS v4',
    rationale:
      'Мгновенная сборка под относительные пути GitHub Pages, локальные шрифты через @fontsource и чистая тёмная OKLCH-палитра без внешних UI-фреймворков.',
  },
  {
    category: 'Физический логотип',
    tech: 'Batched 2D Canvas + Headless Glyph Engine (Float32Array)',
    rationale:
      'Векторный сэмплер контуров (латиница, кириллица, MOX, CIRCLE, 404), пружинная физика на Float32Array и zero-GC батчевый рендер без Three.js.',
  },
  {
    category: 'Звук',
    tech: 'Procedural Web Audio API',
    rationale:
      'Выключен по умолчанию, включается по явному клику пользователя; мягкий процедурный синтез без единого MP3/WAV-файла в бандле.',
  },
  {
    category: 'Тестирование',
    tech: 'Vitest (243-path exhaustive check + glyph invariants)',
    rationale:
      'Исчерпывающий обход всех 3^5 = 243 траекторий по choice.intent, проверка stageCue-мутаций, сходимости логотипа MOX и регекс-контроль чистоты контента.',
  },
  {
    category: 'Деплой',
    tech: 'GitHub Actions + GitHub Pages',
    rationale:
      'Автоматический пайплайн публикует сборку только после зелёного прохождения tsc --noEmit, eslint, vitest и vite build.',
  },
];
