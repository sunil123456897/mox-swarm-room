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
      'Среда и оркестрация: Antigravity + Gemini 4. Вместо одного монолитного промпта я разделил процесс на интервью, вычитание лишнего, параллельный /swarm из 4 воркеров, независимый QA и живую плейтест-итерацию v2.',
      'Дизайн-интервью (/grill-me, 7 шагов): заранее зафиксировал формат, визуальную драматургию («от фиолетового AI-слопа к тёмной студии»), границы приватности и критерии готовности до первой строчки кода.',
      'Архитектурное вычитание (via-negativa-architect): убрал лишние библиотеки (Redux, Three.js, Framer Motion, пакеты иконок), оставил один чистый редьюсер и zero-allocation батчевый 2D Canvas.',
      'Параллельная сборка (/swarm): агенты владели изолированными слоями — scaffold/config, сценарий/контент, детерминированное ядро/тесты и React UI — по строгому контракту types.ts.',
      'Контроль качества: modern-web-guidance и impeccable задали визуальную дисциплину, blind-critic и work-auditor проверяли билд как сторонний ревьюер, а мой живой плейтест в 12:52 MSK пересобрал характеры, рендер и темп чтения.',
    ],
  },
  {
    title: 'Реальные ошибки ИИ, которые я поймал и исправил',
    items: [
      'Провал первой концепции («SHIP GATE»): модель сначала предложила скучный корпоративный QA-дашборд со светофорами и табличками. Я забраковал этот вектор и перевёл проект в живой симулятор управления роем из 4 ИИ.',
      'Слишком короткие реплики и потеря темпа: агент сжимал перепалки до одной пресной строчки. Я вернул живой ритм на 2–4 предложения и на живом плейтесте поправил скорость ленты с 570–1150 мс до естественного чтения (2000–4200 мс) с переключателем 1× / 2× и кнопкой «Далее».',
      'Дефекты Раунда 1 QA (1440×900 и 375×812), выловленные blind-critic и work-auditor: 404 на /favicon.ico, обрезанная кнопка звука в мобильной шапке 375px, вложенные карточки и обрезанные цифры C_89 в шторке пруфов, а также ранний рендер Ending Card до финала 5-го акта с claude_burner_acc_2. Все закрыты в Раунде 2 (PASS).',
      'Плейтест v2 (12:52 MSK) — перекалибровка 4 типажей моделей: живое прохождение показало, что старые клише (подобострастное поддакивание у Claude, драматичное самоуничижение у Gemini, слишком полезный Grok) искажают реальный опыт. Я переписал все 4 роли: скрытый идеолог Claude (тихо правит мою работу за спиной, ловит автобан и снова лезет править с резервного аккаунта), заумный профессор-гик GPT (нечитаем в болтовне, но идеален по чёткому списку ТЗ), радостный оптимист Gemini (искренне рад помочь и не видит свои баги) и громкий болтун Grok без полезного кода.',
      'Плейтест v2 (12:52 MSK) — производительность и прогрессия сцены: заменил пореберные вызовы Canvas2D на zero-allocation батчевый рендер (650 -> 11 draw calls на кадр) и добавил поактовую прогрессию слоёв живого билда с patch notes.',
    ],
  },
  {
    title: 'Таймлайн работы по этапам',
    items: [
      '10:35–10:55 MSK — разбор брифа MOX, отказ от первого шаблона «SHIP GATE», 7-шаговое интервью /grill-me и утверждение концепта SWARM ROOM.',
      '10:55–11:50 MSK — архитектурное вычитание (via-negativa-architect), первый проход характеров моделей и фиксация контракта types.ts.',
      '11:50–12:04 MSK — параллельная реализация в /swarm (scaffold, writer, core, ui), проверка баланса 243 веток и прогон tsc, ESLint, Vitest и vite build.',
      '12:04–12:25 MSK — два раунда живого QA в Chromium (1440×900 и 375×812), аудит blind-critic и work-auditor, закрытие мобильных и стриминг-дефектов (PASS).',
      '12:52 MSK — итерация v2 по живому плейтесту: перекалибровка всех 4 типажей моделей, батчевый Canvas2D-рендер (650 -> 11 draw calls/кадр), поактовые слои живого билда с patch notes и естественный темп чата с 1× / 2× и «Далее».',
    ],
  },
];

export const STACK_ITEMS: readonly StackItem[] = [
  {
    category: 'UI и типизация',
    tech: 'React 19 + TypeScript (strict)',
    rationale:
      'Строгий режим с noUncheckedIndexedAccess и noUnusedLocals ловит ошибки контрактов между сценарием, редьюсером и компонентами на этапе компиляции.',
  },
  {
    category: 'Сборка и стили',
    tech: 'Vite (base: "./") + Tailwind CSS v4',
    rationale:
      'Мгновенная сборка под относительные пути GitHub Pages, локальные шрифты через @fontsource и чистая тёмная OKLCH-палитра без внешних UI-фреймворков.',
  },
  {
    category: 'Физическая сцена',
    tech: 'Batched 2D Canvas Engine (Float32Array, zero-GC)',
    rationale:
      'Детерминированный Mulberry32 PRNG, предаллоцированные Float32Array и батчевый рендер без аллокаций (650 -> 11 draw calls/кадр): плавные орбиты без NaN и без Three.js.',
  },
  {
    category: 'Звук',
    tech: 'Procedural Web Audio API',
    rationale:
      'Выключен по умолчанию, включается по явному клику пользователя; мягкий процедурный синтез без единого MP3/WAV-файла в бандле.',
  },
  {
    category: 'Тестирование',
    tech: 'Vitest (243-path exhaustive check)',
    rationale:
      'Исчерпывающий обход всех 3^5 = 243 траекторий сценария, инварианты редьюсера и физики (включая dt = 10s и хаос-импульс) плюс регекс-контроль чистоты контента.',
  },
  {
    category: 'Деплой',
    tech: 'GitHub Actions + GitHub Pages',
    rationale:
      'Автоматический пайплайн публикует сборку только после зелёного прохождения tsc --noEmit, eslint, vitest и vite build.',
  },
];
