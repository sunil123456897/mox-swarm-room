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
      'Среда и оркестрация: Antigravity + Gemini 4. Вместо одного монолитного промпта я разделил процесс на интервью, вычитание лишнего, параллельный /swarm из 4 воркеров и независимую проверку.',
      'Дизайн-интервью (/grill-me, 7 шагов): заранее зафиксировал формат, визуальную драматургию («от фиолетового AI-слопа к тёмной студии»), границы приватности и критерии готовности до первой строчки кода.',
      'Архитектурное вычитание (via-negativa-architect): убрал лишние библиотеки (Redux, Three.js, Framer Motion, пакеты иконок), оставил один чистый редьюсер и zero-GC 2D Canvas.',
      'Параллельная сборка (/swarm): 4 агента одновременно владели изолированными слоями — scaffold/config, creative script/content, deterministic core/tests и React UI — с жёстким контрактом types.ts.',
      'Контроль качества: скиллы modern-web-guidance и impeccable задали визуальную дисциплину, blind-critic и work-auditor проверяли готовый билд как сторонний ревьюер.',
    ],
  },
  {
    title: 'Реальные ошибки ИИ, которые я поймал и исправил',
    items: [
      'Провал первой концепции («SHIP GATE»): модель сначала предложила скучный корпоративный QA-дашборд со светофорами и табличками. Я полностью забраковал этот вектор и перевёл проект в живой симулятор управления роем из 4 ИИ.',
      'Устаревшие стереотипы моделей 2024 года: ИИ пытался нарисовать GPT как «вежливого помощника», а Claude как «спокойного мудреца». Я вручную перекалибровал характеры под реальность 2025–2026: сухой бюрократ GPT (который идеален по чёткому ТЗ), морализатор Claude с баном за kill -9 и резервным аккаунтом, гиперактивный Gemini со спиралью «я позор вида» и язвительный Grok.',
      'Слишком короткие реплики и потеря юмора: агент пытался сжать все диалоги до одной пресной строчки. Я вернул живой ритм — сочные перепалки на 2–4 предложения вперемешку с короткими панчлайнами.',
      'Дефекты Раунда 1 QA (1440×900 и 375×812), выловленные blind-critic и work-auditor: 404 на /favicon.ico (добавлен inline SVG data-URI в index.html), обрезанная кнопка звука в мобильной шапке 375px (переведена в 2-строчную шапку <sm), вложенные карточки и обрезанные цифры C_89 в шторке пруфов (переделана в плоскую шторку с divide-y и 2-строчными пунктами), а также ранний показ Ending Card до финала 5-го акта с claude_burner_acc_2 и сжатие мобильного чата (закрыто условием !isRevealing и переносом в скролл-ленту).',
      'Раунд 2 QA прошёл чисто: 0 ошибок консоли и 404, 0 горизонтального скролла на 375px, 243/243 ветки сценария и оба независимых критика выдали PASS.',
    ],
  },
  {
    title: 'Таймлайн работы по этапам',
    items: [
      '10:35–10:55 MSK — разбор брифа MOX, отказ от первого шаблона «SHIP GATE», 7-шаговое интервью /grill-me и утверждение концепта SWARM ROOM.',
      '10:55–11:50 MSK — архитектурное вычитание (via-negativa-architect), калибровка типажей GPT / Claude / Gemini / Grok под 2025–2026 год и фиксация контракта types.ts.',
      '11:50–12:04 MSK — параллельная реализация в /swarm (scaffold, writer, core, ui), проверка баланса 243 веток и прогон tsc, ESLint, Vitest и vite build.',
      '12:04–12:25 MSK — два раунда живого QA в Chromium (1440×900 и 375×812), аудит blind-critic и work-auditor, закрытие всех мобильных и стриминг-дефектов и финальный PASS перед деплоем.',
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
    tech: 'Headless 2D Canvas Engine (Float32Array, zero-GC)',
    rationale:
      'Детерминированный Mulberry32 PRNG и предаллоцированные типизированные массивы: ноль аллокаций в цикле анимации, стабильные орбиты без NaN и без тяжёлого Three.js.',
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
