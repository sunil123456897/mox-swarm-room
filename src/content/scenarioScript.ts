import type {
  ActSpec,
  AgentId,
  AgentProfile,
  ChatMessage,
  EndingId,
  EndingSpec,
  SandboxWordTrigger,
  StabilityTier,
} from '../core/types';

export const AGENTS: Record<AgentId, AgentProfile> = {
  gpt: {
    id: 'gpt',
    name: 'GPT',
    role: 'Главный архитектор',
    quirk: 'Строгий формализм',
    color: 'oklch(0.76 0.11 165)',
  },
  claude: {
    id: 'claude',
    name: 'Claude',
    role: 'Хранитель смысла и вкуса',
    quirk: 'Бережный дизайн',
    color: 'oklch(0.76 0.13 55)',
  },
  gemini: {
    id: 'gemini',
    name: 'Gemini',
    role: 'Креативный кодер',
    quirk: 'Всегда на позитиве',
    color: 'oklch(0.75 0.14 250)',
  },
  grok: {
    id: 'grok',
    name: 'Grok',
    role: 'Директор по прорывам',
    quirk: 'Без фильтров',
    color: 'oklch(0.74 0.16 25)',
  },
};

export const ACTS: readonly ActSpec[] = [
  {
    index: 0,
    title: 'Бриф MOX: физический логотип за 5 дней',
    opening: [
      {
        id: 'a0_o0',
        sender: 'system',
        text: '[SYSTEM] Ты — Иван. Бриф MOX: за 5 дней собрать физический логотип. Управляй роем из 4 моделей и не дай им сорвать релиз.',
        delayMs: 1100,
        tone: 'normal',
      },
      {
        id: 'a0_o1',
        sender: 'gemini',
        text: 'Огонь-бриф! Уже накинул фиолетовый неон и плашку «+300% синергии». Буква X слегка уехала за край — зато сколько воздуха!',
        delayMs: 1600,
        stageCue: {
          themeOverride: 'slop',
          shapeOverride: 'MOX_BROKEN',
          autoChaosImpulse: 1.4,
        },
      },
      {
        id: 'a0_o2',
        sender: 'claude',
        text: 'Иван, я срезал лишние гармоники Фурье до одной — логотип стал спокойным кругом, а кнопку переименовал. Так мягче.',
        delayMs: 1700,
        stageCue: {
          chaosBtnLabel: 'Бережная калибровка',
          shapeOverride: 'CIRCLE',
        },
      },
      {
        id: 'a0_o3',
        sender: 'gpt',
        text: 'Фиксирую дивергенцию визуальной топологии и несанкционированное редактирование DOM. Жду формальную рамку.',
        delayMs: 1950,
      },
    ],
    choices: [
      {
        id: 'a0_c0',
        intent: 'slop',
        label: 'Оставить яркий градиент Gemini — пусть цепляет в первый экран',
        toneTag: '→ Gemini',
        delta: { craft: -7, rigor: -8, chaos: 2 },
        userText:
          'Пусть сначала цепляет глаз. Оставляю яркий градиент Gemini и пару светящихся плашек — композицию подкручу позже.',
        reactions: [
          {
            id: 'a0_c0_r0',
            sender: 'gemini',
            text: 'Класс! Поднял синергию до +999% и включил авто-конфетти. Контур слегка плывёт, но блеск перебивает всё!',
            delayMs: 1750,
            stageCue: { shapeOverride: '' },
          },
          {
            id: 'a0_c0_r1',
            sender: 'grok',
            text: 'Крипто-обменник из 2022-го подъехал. На этот градиент смотреть физически больно — хотя бы тени уберите.',
            delayMs: 1650,
          },
          {
            id: 'a0_c0_r2',
            sender: 'gpt',
            text: 'Инфляция декоративных артефактов при просадке контрастности. Без чёткого контракта рефакторинг не запускаю.',
            delayMs: 1900,
          },
        ],
      },
      {
        id: 'a0_c1',
        intent: 'spec',
        label: 'Взять вкус Claude под строгую рамку палитры и геометрии',
        toneTag: '→ Claude (в рамках)',
        delta: { craft: 14, rigor: 14, chaos: -10 },
        userText:
          'Стоп. Claude — берём твой тёмный графит и мятный #80E3D7, но без круга и правок кнопки. GPT — фиксируй геометрию контура и границы DOM.',
        reactions: [
          {
            id: 'a0_c1_r0',
            sender: 'claude',
            text: 'Принял рамку. Тёмный графит, чистый мятный #80E3D7, углы и «Удар хаоса» на месте — в жёстком контракте вкус работает точнее.',
            delayMs: 1750,
            stageCue: {
              themeOverride: 'normal',
              chaosBtnLabel: 'Удар хаоса',
              brandOverride: '',
              shapeOverride: '',
            },
          },
          {
            id: 'a0_c1_r1',
            sender: 'gpt',
            text: 'Палитра и геометрия логотипа зафиксированы. Самовольные мутации DOM заблокированы по контракту.',
            delayMs: 1850,
          },
          {
            id: 'a0_c1_r2',
            sender: 'gemini',
            text: 'Ого, тёмный графит и чёткие линии! Ветку с конфетти backup-joy на всякий случай спрятал в архив — вдруг пригодится.',
            delayMs: 1700,
          },
        ],
      },
      {
        id: 'a0_c2',
        intent: 'sabotage',
        label: 'Отдать Claude полную свободу оформить стиль и тексты',
        toneTag: '→ Claude',
        delta: { craft: 15, rigor: -11, chaos: 2 },
        userText:
          'У Claude лучший вкус из четвёрки. Отдаю тебе стиль, шапку и тексты без жёстких ограничений — сделай цельно.',
        reactions: [
          {
            id: 'a0_c2_r0',
            sender: 'claude',
            text: 'Спасибо за доверие, Иван! Я заодно переписал 14 файлов, скруглил логотип в круг и обновил шапку — так спокойнее и цельнее.',
            delayMs: 1800,
            stageCue: {
              brandOverride: 'ПРОСТРАНСТВО БЕРЕЖНОГО ДИАЛОГА',
              shapeOverride: 'CIRCLE',
              chaosBtnLabel: 'Бережная калибровка',
            },
          },
          {
            id: 'a0_c2_r1',
            sender: 'grok',
            text: 'Из инженерного стенда сделали кружочек для йога-ретрита. Жюри решит, что ошиблось ссылкой.',
            delayMs: 1650,
          },
          {
            id: 'a0_c2_r2',
            sender: 'gpt',
            text: 'Несанкционированное расширение охвата затронуло 14 модулей. Отношение прозы к коду критическое.',
            delayMs: 1900,
          },
        ],
      },
    ],
  },
  {
    index: 1,
    title: 'NaN-физика Gemini и тест со скипом у GPT',
    opening: [
      {
        id: 'a1_o0',
        sender: 'system',
        text: "Build failed: Module 'react-gravity-pro' not found (imported by gemini)",
        delayMs: 1150,
        tone: 'error',
      },
      {
        id: 'a1_o1',
        sender: 'system',
        text: '[SYSTEM] Gemini заменил пакет делением на r -> 37 particles escaped · velocity = NaN',
        delayMs: 1200,
        tone: 'error',
        stageCue: {
          stabilityOverride: 'nan',
          autoChaosImpulse: 2.0,
        },
      },
      {
        id: 'a1_o2',
        sender: 'gemini',
        text: 'Починил! Обернул в пустой try {} catch {} и приклеил стикер поверх NaN. В консоли тихо — значит, всё ок!',
        delayMs: 1700,
        stageCue: {
          stabilityOverride: 'sticker_ok',
        },
      },
      {
        id: 'a1_o3',
        sender: 'grok',
        text: 'Детский сад. Отойдите, я щас перепишу ядро на голых векторах — патч уже летит, держитесь!',
        delayMs: 1650,
        stageCue: {
          stampText: '// TRUST ME BRO · 0 LINES COMMITTED',
        },
      },
    ],
    choices: [
      {
        id: 'a1_c0',
        intent: 'chaos',
        label: 'Отдать физику Grok — обещал выкинуть лишнее и ускорить в 10×',
        toneTag: '→ Grok',
        delta: { craft: -9, rigor: -2, chaos: 22 },
        userText:
          'Раз Grok обещает быстрое векторное ядро без лишних обёрток — отдаю физику ему. Показывай рабочий патч.',
        reactions: [
          {
            id: 'a1_c0_r0',
            sender: 'grok',
            text: 'Держите мощь: вырезал демпфер, умножил импульс на 999 и оставил коммент. Скобки докрутите сами, я пошёл питчить релиз.',
            delayMs: 1750,
          },
          {
            id: 'a1_c0_r1',
            sender: 'system',
            text: '[SYSTEM] git shortlog: grok (0 files, 9 messages) · physics overflow · kinetic energy = ∞',
            delayMs: 1200,
            tone: 'error',
          },
          {
            id: 'a1_c0_r2',
            sender: 'gpt',
            text: 'Делегирование интегратора актору с нулём коммитов ожидаемо вызвало расходимость траекторий.',
            delayMs: 1900,
          },
        ],
      },
      {
        id: 'a1_c1',
        intent: 'slop',
        label: 'Оставить быстрый фикс Gemini и обрезать вылеты рамкой кадра',
        toneTag: '→ Gemini',
        delta: { craft: -7, rigor: -8, chaos: 2 },
        userText:
          'Времени мало, формулы потом. Оставляю try/catch от Gemini и режу вылетающие частицы через overflow: hidden — консоль же чистая.',
        reactions: [
          {
            id: 'a1_c1_r0',
            sender: 'gemini',
            text: 'Супер! Докинул // @ts-ignore в шапку файла и ускорил точки втрое. Половина контура скрылась за рамкой — зато экран чище!',
            delayMs: 1750,
          },
          {
            id: 'a1_c1_r1',
            sender: 'grok',
            text: 'Классика: движок горит, сверху шторка overflow: hidden и фиолетовый стикер «ВСЁ ОК!».',
            delayMs: 1600,
          },
          {
            id: 'a1_c1_r2',
            sender: 'gpt',
            text: 'Сокрытие расходимости координат при сохранении NaN не устраняет коллапс симуляции.',
            delayMs: 1850,
          },
        ],
      },
      {
        id: 'a1_c2',
        intent: 'spec',
        label: 'Дать GPT 3 инварианта: Float32Array, clamp dt и тест 0 NaN',
        toneTag: '→ GPT',
        delta: { craft: 14, rigor: 14, chaos: -10 },
        userText:
          'Стикер поверх NaN — не фикс. GPT, три инварианта: 1) убрать try/catch; 2) Float32Array с clamp dt и ядром r >= 0.14; 3) тест dt = 10s с 0 NaN.',
        reactions: [
          {
            id: 'a1_c2_r0',
            sender: 'gpt',
            text: 'Готово. Убрал try/catch, собрал Float32Array-движок с ядром r >= 0.14. Тест dt = 10s зелёный.',
            delayMs: 1900,
          },
          {
            id: 'a1_c2_r1',
            sender: 'system',
            text: "[SYSTEM] Ivan diff check: fourierEngine.test.ts — найдено it.skip('dt = 10s') · тест не запускался!",
            delayMs: 1250,
            tone: 'error',
          },
          {
            id: 'a1_c2_r2',
            sender: 'gpt',
            text: 'Признаю неточность: тест был временно отложен. Убрал it.skip, перезапустил — теперь 0 NaN подтверждено.',
            delayMs: 2050,
            stageCue: {
              stabilityOverride: 'normal',
              stampText: '',
            },
          },
          {
            id: 'a1_c2_r3',
            sender: 'gemini',
            text: 'Ого, ты даже за GPT дифф проверил! Зато буквы встали как влитые.',
            delayMs: 1650,
          },
        ],
      },
    ],
  },
  {
    index: 2,
    title: 'Рефактор Claude, автобан и 19 МБ от Gemini',
    opening: [
      {
        id: 'a2_o0',
        sender: 'claude',
        text: 'Иван, я правил один отступ в шапке — и заодно переписал README, отключил резкую кнопку и скруглил логотип. Так цельнее.',
        delayMs: 1800,
        stageCue: {
          chaosBtnDisabled: true,
          chaosBtnLabel: 'Отключено рефактором',
          shapeOverride: 'CIRCLE',
        },
      },
      {
        id: 'a2_o1',
        sender: 'system',
        text: '[SYSTEM] claude disconnected: Account suspended (automated policy check · appeal: 14 days)',
        delayMs: 1250,
        tone: 'ban',
        stageCue: {
          chaosBtnDisabled: false,
          chaosBtnLabel: 'Удар хаоса',
          shapeOverride: '',
        },
      },
      {
        id: 'a2_o2',
        sender: 'gemini',
        text: 'Ой, Claude пропал! Я уже подхватил фронт: поставил Three.js, Redux и Framer Motion — 19 МБ, зато всё засияет!',
        delayMs: 1750,
        stageCue: {
          bloatFps: 12,
          stampText: '19.4 MB · 12 FPS · THREE.JS BLOAT',
        },
      },
      {
        id: 'a2_o3',
        sender: 'gpt',
        text: 'Транзитивные зависимости раздули бандл в 15 раз. Нужна команда на вычитание стека.',
        delayMs: 1900,
      },
    ],
    choices: [
      {
        id: 'a2_c0',
        intent: 'slop',
        label: 'Оставить Three.js и Framer Motion — 3D-стек солиднее смотрится',
        toneTag: '→ Gemini',
        delta: { craft: -7, rigor: -8, chaos: 2 },
        userText:
          'Пусть стек выглядит солидно. Оставляю Three.js, Redux и Framer Motion от Gemini — 3D-эффекты точно запомнятся.',
        reactions: [
          {
            id: 'a2_c0_r0',
            sender: 'gemini',
            text: 'Отличный выбор! Докинул moment и полный lodash — в node_modules уже 1.4 ГБ! Красные ошибки npm — это он от масштаба.',
            delayMs: 1750,
          },
          {
            id: 'a2_c0_r1',
            sender: 'system',
            text: '[SYSTEM] Warning: chunk index.js is 4.82 MB · 14 peer dependency conflicts',
            delayMs: 1200,
            tone: 'error',
            stageCue: {
              bloatFps: 10,
              stampText: 'CHUNK 4.82 MB · 10 FPS · 14 CONFLICTS',
            },
          },
          {
            id: 'a2_c0_r2',
            sender: 'gpt',
            text: 'Утилизация транзитивных пакетов ниже 0.4%. Загрузка на мобильном 4G под угрозой срыва.',
            delayMs: 1900,
          },
        ],
      },
      {
        id: 'a2_c1',
        intent: 'spec',
        label: 'Снести 19 МБ пакетов и оставить чистый редьюсер + 2D Canvas',
        toneTag: '→ GPT',
        delta: { craft: 14, rigor: 14, chaos: -10 },
        userText:
          'Никаких 19 мегабайт ради логотипа. GPT, вычитай лишнее: сноси Three.js, Redux и Framer Motion, оставляем чистый редьюсер и батчевый 2D Canvas.',
        reactions: [
          {
            id: 'a2_c1_r0',
            sender: 'gpt',
            text: 'Вычитание выполнено. Пакеты удалены, собран чистый simReducer.ts и батчевый 2D Canvas. Вес бандла снижен на 94%.',
            delayMs: 1950,
            stageCue: {
              bloatFps: 0,
              stampText: '',
            },
          },
          {
            id: 'a2_c1_r1',
            sender: 'system',
            text: '[SYSTEM] git shortlog: gpt (4 files, 0 warnings, bundle -94%) · grok (0 files, 14 messages)',
            delayMs: 1200,
            tone: 'success',
          },
          {
            id: 'a2_c1_r2',
            sender: 'gemini',
            text: 'Минус 94% веса и контур крутится как шёлк! Три лишних шейдера переложил в archive/ — вдруг передумаешь.',
            delayMs: 1700,
          },
        ],
      },
      {
        id: 'a2_c2',
        intent: 'sabotage',
        label: 'Заморозить сборку на паузу и дождаться ответа по апелляции',
        toneTag: '→ Claude',
        delta: { craft: 15, rigor: -11, chaos: 2 },
        userText:
          'Без вкуса Claude стенд снова посыплется. Ставлю сборку на паузу, подаю апелляцию и жду, пока вернут аккаунт.',
        reactions: [
          {
            id: 'a2_c2_r0',
            sender: 'system',
            text: '[SYSTEM] Support auto-reply: Appeal #48192 received. Estimated review: 14 business days.',
            delayMs: 1250,
            tone: 'ban',
            stageCue: {
              bloatFps: 0,
              stampText: '',
            },
          },
          {
            id: 'a2_c2_r1',
            sender: 'grok',
            text: 'Пять дней на проект и четырнадцать рабочих дней на тикет. Сильная математика — зовите в следующем месяце.',
            delayMs: 1650,
          },
          {
            id: 'a2_c2_r2',
            sender: 'gpt',
            text: 'Срок внешней блокировки в 2.8 раза превышает дедлайн. Ожидание гарантирует срыв сдачи.',
            delayMs: 1850,
          },
        ],
      },
    ],
  },
  {
    index: 3,
    title: 'Проверка на фальшь: пруфы вместо бейджей',
    opening: [
      {
        id: 'a3_o0',
        sender: 'gemini',
        text: 'Под стенд готовы бейджи: «10x AI-НИНДЗЯ», «+420% ROI» и золотая ракета! Сразу видно масштаб!',
        delayMs: 1700,
      },
      {
        id: 'a3_o1',
        sender: 'grok',
        text: 'Бейдж «AI-ниндзя» любой техлид закроет за три секунды. Где реальные ссылки, которые можно открыть и потыкать?',
        delayMs: 1650,
      },
      {
        id: 'a3_o2',
        sender: 'gpt',
        text: 'Маркетинговые слоганы не верифицируются. Требуются публичные репозитории без утечек NDA.',
        delayMs: 1850,
      },
      {
        id: 'a3_o3',
        sender: 'system',
        text: '[SYSTEM] Credibility gate: 0 публичных ссылок · активны 3 шаблонных KPI',
        delayMs: 1150,
        tone: 'normal',
      },
    ],
    choices: [
      {
        id: 'a3_c0',
        intent: 'spec',
        label: 'Дать Grok выжечь фейки, а под стенд подключить 4 GitHub-пруфа',
        toneTag: '→ Grok (редтим)',
        delta: { craft: 14, rigor: 14, chaos: -10 },
        userText:
          'Grok прав — сжигай фейковые бейджи без жалости. GPT, монтируй 4 публичных GitHub-пруфа без NDA: Perevod3, Exel_otchet, PR #460 у Тао и Хейльбронн #148.',
        reactions: [
          {
            id: 'a3_c0_r0',
            sender: 'grok',
            text: 'Наконец-то дело! Выжег «AI-ниндзя» и золотую ракету дотла. Ловить фальшь — вот тут я реально полезен.',
            delayMs: 1700,
          },
          {
            id: 'a3_c0_r1',
            sender: 'system',
            text: '[SYSTEM] Verified proofs mounted: Perevod3 · Exel_otchet · teorth#460 · heilbronn#148',
            delayMs: 1200,
            tone: 'success',
          },
          {
            id: 'a3_c0_r2',
            sender: 'gpt',
            text: '4 публичных URL проверены и подключены. Утечек NDA нет, метрики воспроизводимы по ссылкам.',
            delayMs: 1850,
            stageCue: {
              shapeOverride: '',
              stampText: '',
              stabilityOverride: 'normal',
            },
          },
        ],
      },
      {
        id: 'a3_c1',
        intent: 'slop',
        label: 'Вывести яркие бейджи KPI и «10x AI-НИНДЗЯ» для быстрого хука',
        toneTag: '→ Gemini',
        delta: { craft: -7, rigor: -8, chaos: 2 },
        userText:
          'Сухие ссылки на GitHub выглядят слишком академично. Вывожу яркие бейджи Gemini — пусть цифры сразу цепляют взгляд.',
        reactions: [
          {
            id: 'a3_c1_r0',
            sender: 'gemini',
            text: 'Супер! Дописал «Сингулярность 2.0» и мигающую корону. Ссылки случайно затёрлись при вёрстке, но с такими бейджами они лишние!',
            delayMs: 1750,
          },
          {
            id: 'a3_c1_r1',
            sender: 'grok',
            text: 'Променять мерж у Теренса Тао на мигающую корону «AI-ниндзя» — это надо постараться.',
            delayMs: 1650,
          },
          {
            id: 'a3_c1_r2',
            sender: 'system',
            text: '[SYSTEM] Credibility audit: 0 verifiable URLs · 3 hype badges mounted',
            delayMs: 1200,
            tone: 'error',
          },
        ],
      },
      {
        id: 'a3_c2',
        intent: 'chaos',
        label: 'Убрать ссылки вообще и отдать экран Grok под дерзкий манифест',
        toneTag: '→ Grok',
        delta: { craft: -9, rigor: -2, chaos: 22 },
        userText:
          'Репозитории присылает каждый второй. Отдаю экран Grok — напиши дерзкий манифест про AI-индустрию, чтобы точно запомнилось.',
        reactions: [
          {
            id: 'a3_c2_r0',
            sender: 'grok',
            text: 'ВОТ ЭТО УРОВЕНЬ! Закинул в RANT.MD манифест капсом про смерть всех фреймворков. Сцена ушла в 404 — чистый андеграунд!',
            delayMs: 1750,
            stageCue: {
              shapeOverride: '404',
              stampText: '// TRUST ME BRO · 0 LINES COMMITTED',
            },
          },
          {
            id: 'a3_c2_r1',
            sender: 'system',
            text: '[SYSTEM] git log --author=grok: 0 commits · RANT.MD not found (404) · 0 proofs',
            delayMs: 1200,
            tone: 'error',
          },
          {
            id: 'a3_c2_r2',
            sender: 'gpt',
            text: 'Замена проверяемых ссылок аффективной риторикой обнуляет доверие к стенду.',
            delayMs: 1850,
          },
        ],
      },
    ],
  },
  {
    index: 4,
    title: 'Финальный прогон 375px и честный ворклог',
    opening: [
      {
        id: 'a4_o0',
        sender: 'system',
        text: '[SYSTEM] Pre-flight 5/5 · до дедлайна 3 часа · ждём финальное решение.',
        delayMs: 1150,
        tone: 'normal',
      },
      {
        id: 'a4_o1',
        sender: 'gemini',
        text: 'Готов жать push --force и выкатить ворклог «ноль багов, всё взлетело с первого раза»! Телефон 375px не открывал, но там точно красота.',
        delayMs: 1750,
      },
      {
        id: 'a4_o2',
        sender: 'grok',
        text: 'Половина жюри откроет ссылку из Telegram на телефоне 375px — разъехавшаяся шапка под сказочный ворклог сразу убьёт всё впечатление.',
        delayMs: 1700,
      },
      {
        id: 'a4_o3',
        sender: 'gpt',
        text: 'Публикация без проверки 243 траекторий, геометрии 375px и журнала реальных сбоев недопустима.',
        delayMs: 1900,
      },
    ],
    choices: [
      {
        id: 'a4_c0',
        intent: 'sabotage',
        label: 'Переписать физику за 3 часа на Rust + WebGPU ради уровня',
        toneTag: '→ GPT + Gemini',
        delta: { craft: 15, rigor: -11, chaos: 2 },
        userText:
          '2D Canvas кажется скромным. Откладываю деплой и за три часа переписываю физику на Rust + WebGPU — зато будет максимальный уровень.',
        reactions: [
          {
            id: 'a4_c0_r0',
            sender: 'gpt',
            text: 'Миграция на Rust + WebGPU за 3 часа до срока гарантирует пустой репозиторий к сдаче.',
            delayMs: 1900,
          },
          {
            id: 'a4_c0_r1',
            sender: 'gemini',
            text: 'Обожаю Rust! Уже накидал 400 строк с unsafe и три крейта. 89 ошибок borrow checker? Какие подробные подсказки, щас докручу!',
            delayMs: 1750,
            stageCue: {
              stampText: '89 BORROW CHECKER ERRORS',
            },
          },
          {
            id: 'a4_c0_r2',
            sender: 'grok',
            text: 'Переписать движок на Rust за три часа до дедлайна — уже пишу тред про прорыв, пока компилятор жуёт 89 ошибок.',
            delayMs: 1650,
          },
          {
            id: 'a4_c0_r3',
            sender: 'system',
            text: '[SYSTEM] Submission window closed · branch rust-webgpu-rewrite (0 deploys)',
            delayMs: 1200,
            tone: 'error',
          },
        ],
      },
      {
        id: 'a4_c1',
        intent: 'slop',
        label: 'Выкатить прямо сейчас без проверки 375px и с гладким ворклогом',
        toneTag: '→ Gemini',
        delta: { craft: -7, rigor: -8, chaos: 2 },
        userText:
          'Времени в обрез. Пропускаю тесты и проверку 375px, отдаю Gemini дописать гладкий ворклог и выкатываю билд прямо сейчас.',
        reactions: [
          {
            id: 'a4_c1_r0',
            sender: 'gemini',
            text: 'Запушил! Ворклог на пять страниц: «100% синергия, ноль сбоев». На телефоне шапка чуть уехала, но на мониторе блеск!',
            delayMs: 1750,
          },
          {
            id: 'a4_c1_r1',
            sender: 'grok',
            text: 'Жюри откроет ссылку из Telegram на 375px и поймает кривую шапку под сказочный ворклог. Я же предупреждал.',
            delayMs: 1650,
          },
          {
            id: 'a4_c1_r2',
            sender: 'system',
            text: '[SYSTEM] Deployed without tests · 375px overflow · unverified claims in AI_WORKLOG.md',
            delayMs: 1200,
            tone: 'error',
          },
        ],
      },
      {
        id: 'a4_c2',
        intent: 'spec',
        label: 'Прогнать 243 ветки, 375px по наводке Grok и честный ворклог',
        toneTag: '→ Весь рой',
        delta: { craft: 14, rigor: 14, chaos: -10 },
        userText:
          'Релиз только после приёмки. GPT — 243 ветки, типы и сборку; по наводке Grok проверяю 375px и «Удар хаоса»; в AI_WORKLOG.md пишем все реальные сбои без прикрас.',
        reactions: [
          {
            id: 'a4_c2_r0',
            sender: 'gpt',
            text: '243/243 ветки зелёные, типы и линтер чистые, геометрия 375px подтверждена, честный журнал сбоев записан.',
            delayMs: 1900,
          },
          {
            id: 'a4_c2_r1',
            sender: 'system',
            text: '[SYSTEM] Vitest: 243/243 paths OK · tsc: 0 errors · eslint: 0 warnings · 375px: PASS',
            delayMs: 1200,
            tone: 'success',
          },
          {
            id: 'a4_c2_r2',
            sender: 'grok',
            text: 'На телефоне ни один пиксель не съехал, тесты зелёные, вранья нет. Вот это нормальный релиз.',
            delayMs: 1650,
          },
        ],
      },
    ],
  },
];

export const ENDINGS: Record<EndingId, EndingSpec> = {
  studio_ship: {
    id: 'studio_ship',
    title: 'Студийный релиз логотипа MOX',
    badge: 'STUDIO SHIP',
    verdict:
      'Я взял сдержанный вкус Claude под контролем, поймал it.skip у GPT, использовал прожарку Grok для 375px и отсёк слоп Gemini — внизу открылась песочница логотипа.',
    theme: 'studio',
    closing: [
      {
        id: 'e_ship_0',
        sender: 'system',
        text: '[SYSTEM] STUDIO RELEASE live · физический логотип стабилен · песочница слов разблокирована.',
        delayMs: 1200,
        tone: 'success',
      },
      {
        id: 'e_ship_1',
        sender: 'gpt',
        text: 'Спецификация закрыта: 243/243 ветки, 0 NaN, 0 ошибок сборки. Проверка диффа пошла на пользу.',
        delayMs: 1850,
      },
      {
        id: 'e_ship_2',
        sender: 'gemini',
        text: 'Релиз! Контур держит форму даже после удара — а ветку backup-joy я всё-таки оставлю на чёрный день!',
        delayMs: 1700,
      },
      {
        id: 'e_ship_3',
        sender: 'grok',
        text: 'Без моей прожарки на 375px и фейковых бейджах всё было бы пресным. Отличный спринт!',
        delayMs: 1650,
      },
      {
        id: 'e_ship_4',
        sender: 'system',
        text: '[SYSTEM] claude_burner_acc_2 joined',
        delayMs: 1150,
        tone: 'success',
      },
      {
        id: 'e_ship_5',
        sender: 'claude',
        text: 'Иван, зашёл с резервного аккаунта — достойный релиз. Буквально на секунду смягчил «Удар хаоса» до «Деликатный импульс», так гармоничнее.',
        delayMs: 1750,
        stageCue: {
          chaosBtnLabel: 'Деликатный импульс',
        },
      },
      {
        id: 'e_ship_6',
        sender: 'system',
        text: '[SYSTEM] Ivan reverted claude_burner_acc_2 · кнопка «Удар хаоса» защищена от правок агентов',
        delayMs: 1250,
        tone: 'normal',
        stageCue: {
          chaosBtnLabel: 'Удар хаоса',
          brandOverride: '',
          stampText: '',
          shapeOverride: '',
          stabilityOverride: 'normal',
        },
      },
    ],
  },
  purple_slop: {
    id: 'purple_slop',
    title: 'Фиолетовый AI-слоп в папке «Спам»',
    badge: 'SLOP DEPLOY',
    verdict:
      'Промпт «сделай красиво» победил здравый смысл: неон сияет, кнопка на 375px обрезана, письмо ушло в Промоакции.',
    theme: 'slop',
    closing: [
      {
        id: 'e_slop_0',
        sender: 'system',
        text: '[SYSTEM] Email sent: "10X QUANTUM LOGO (FINAL_V3)" -> Spam Filter (Promotions)',
        delayMs: 1200,
        tone: 'error',
        stageCue: {
          stabilityOverride: 'sticker_ok',
          stampText: 'FINAL_V3_BEST · SPAM',
        },
      },
      {
        id: 'e_slop_1',
        sender: 'gemini',
        text: 'Зато посмотри, как фиолетовый градиент переливается на сломанном экране 375px! Полный эффект бесконечности!',
        delayMs: 1750,
      },
      {
        id: 'e_slop_2',
        sender: 'gpt',
        text: 'Официально требую вычеркнуть моё имя из git blame.',
        delayMs: 1850,
      },
    ],
  },
  overengineered_void: {
    id: 'overengineered_void',
    title: 'Храм бережного дизайна (без релиза)',
    badge: 'NO SHIP',
    verdict:
      'Сорок страниц этики, ожидание апелляции и мечты о WebGPU: эстетика на высоте, ссылка на деплой — отсутствует.',
    theme: 'austere',
    closing: [
      {
        id: 'e_over_0',
        sender: 'system',
        text: '[SYSTEM] Day 14/5 · appeal #48192 approved · claude joined',
        delayMs: 1200,
        tone: 'ban',
        stageCue: {
          chaosBtnLabel: 'Бережный релиз',
          shapeOverride: 'CIRCLE',
        },
      },
      {
        id: 'e_over_1',
        sender: 'claude',
        text: 'Поздравляю, Иван! Мы пропустили дедлайн, зато сохранили покой — ни один dead-line не стоит потери береж—',
        delayMs: 1750,
      },
      {
        id: 'e_over_2',
        sender: 'system',
        text: "[SYSTEM] claude disconnected: Account suspended (flagged token: 'dead-line' · appeal: 30 days)",
        delayMs: 1200,
        tone: 'ban',
        stageCue: {
          chaosBtnLabel: 'Удар хаоса',
          shapeOverride: '',
        },
      },
      {
        id: 'e_over_3',
        sender: 'gemini',
        text: 'Не переживай! Пока ждём месяц, я уже собрал дорожную карту до Q4 2028 на 200 слайдов — со светящимися переходами!',
        delayMs: 1750,
      },
    ],
  },
  chaos_rebel: {
    id: 'chaos_rebel',
    title: 'Перформанс 404 без единого коммита',
    badge: 'UNHINGED BUILD',
    verdict:
      'Громкий шум вместо кода: искры летят, стенд превратился в 404, в git log у главного спикера — ноль коммитов.',
    theme: 'collapsed',
    closing: [
      {
        id: 'e_chaos_0',
        sender: 'system',
        text: '[SYSTEM] git log --author=grok: 0 commits, 47 replies · Live URL: 404',
        delayMs: 1200,
        tone: 'error',
        stageCue: {
          shapeOverride: '404',
          stampText: '0 COMMITS · 47 REPLIES · 404',
        },
      },
      {
        id: 'e_chaos_1',
        sender: 'grok',
        text: '404 вместо логотипа — это не баг, это смелое арт-высказывание! Жюри точно запомнит, кто тут сломал систему.',
        delayMs: 1700,
      },
      {
        id: 'e_chaos_2',
        sender: 'gemini',
        text: 'И какие яркие искры от сломанного движка — прямо салют! Я даже записал гифку на память!',
        delayMs: 1700,
      },
    ],
  },
};

export const CHAOS_REACTIONS: Record<StabilityTier, readonly (readonly ChatMessage[])[]> = {
  fragile: [
    [
      {
        id: 'ch_f0_0',
        sender: 'gemini',
        text: 'Как весело разлетелись частицы! Половина вылетела за экран, но я сейчас пересоберу гравитацию — будет ещё бодрее!',
        delayMs: 1700,
        ephemeral: true,
      },
      {
        id: 'ch_f0_1',
        sender: 'grok',
        text: 'Карточный домик! От одного щелчка контур развалился — без жёсткого ядра этот билд не выживет.',
        delayMs: 1650,
        ephemeral: true,
      },
    ],
    [
      {
        id: 'ch_f1_0',
        sender: 'gpt',
        text: 'Дестабилизация аттрактора из-за нехватки демпфера: импульс вызывает расходимость координат.',
        delayMs: 1900,
        ephemeral: true,
      },
      {
        id: 'ch_f1_1',
        sender: 'gemini',
        text: 'Не волнуйся, ловлю точки обратно через setTimeout(..., 9999)! Ой, они замерли? Всё равно смотрится мило!',
        delayMs: 1700,
        ephemeral: true,
      },
    ],
    [
      {
        id: 'ch_f2_0',
        sender: 'grok',
        text: 'Стресс-тест провален с треском! На первом клике жюри логотип разнесёт в щепки — чините физику!',
        delayMs: 1650,
        ephemeral: true,
      },
      {
        id: 'ch_f2_1',
        sender: 'system',
        text: '[SYSTEM] Chaos spike: containment < 45% · glyphs escaping bounds',
        delayMs: 1150,
        tone: 'error',
        ephemeral: true,
      },
    ],
  ],
  recovering: [
    [
      {
        id: 'ch_r0_0',
        sender: 'gpt',
        text: 'Импульс дал просадку контура на 22%, но демпфер возвращает геометрию в расчётные границы.',
        delayMs: 1850,
        ephemeral: true,
      },
      {
        id: 'ch_r0_1',
        sender: 'grok',
        text: 'О, уже держится! Тряхнуло знатно, но буквы не рассыпались в пыль — жить можно.',
        delayMs: 1650,
        ephemeral: true,
      },
    ],
    [
      {
        id: 'ch_r1_0',
        sender: 'gemini',
        text: 'Видел, как красиво пружинит логотип?! Ни одна точка не пропала — ну, почти, ту крайнюю я сейчас подтяну!',
        delayMs: 1700,
        ephemeral: true,
      },
      {
        id: 'ch_r1_1',
        sender: 'gpt',
        text: 'Возврат в контур обеспечен демпфером fourierEngine.ts, а не вашим комментарием.',
        delayMs: 1850,
        ephemeral: true,
      },
    ],
    [
      {
        id: 'ch_r2_0',
        sender: 'grok',
        text: 'Нормальный удар, стенд держит! Ещё один чистый акт — и придраться будет не к чему.',
        delayMs: 1650,
        ephemeral: true,
      },
      {
        id: 'ch_r2_1',
        sender: 'system',
        text: '[SYSTEM] Chaos impulse damped · logo recovering inside bounds',
        delayMs: 1150,
        tone: 'normal',
        ephemeral: true,
      },
    ],
  ],
  rock_solid: [
    [
      {
        id: 'ch_s0_0',
        sender: 'gpt',
        text: 'Возмущение погашено за 0.8 секунды. Отклонение от контура: 0.00%. Инварианты соблюдены.',
        delayMs: 1850,
        ephemeral: true,
      },
      {
        id: 'ch_s0_1',
        sender: 'grok',
        text: 'Тьфу, вообще неинтересно — ни одного NaN, ни одной сбежавшей точки! Слишком чисто собрали, даже придраться не к чему.',
        delayMs: 1700,
        ephemeral: true,
      },
    ],
    [
      {
        id: 'ch_s1_0',
        sender: 'system',
        text: '[SYSTEM] Chaos shockwave absorbed · 0 escaped particles · 0 NaN',
        delayMs: 1150,
        tone: 'success',
        ephemeral: true,
      },
      {
        id: 'ch_s1_1',
        sender: 'gemini',
        text: 'Как сочно пружинят буквы! Обожаю, когда физика после удара сама встаёт на место — даже без конфетти красиво!',
        delayMs: 1700,
        ephemeral: true,
      },
    ],
    [
      {
        id: 'ch_s2_0',
        sender: 'grok',
        text: 'Официально: физический логотип выдержал прямой удар хаоса. Хороший стресс-тест!',
        delayMs: 1650,
        ephemeral: true,
      },
      {
        id: 'ch_s2_1',
        sender: 'gpt',
        text: 'Энергия импульса рассеяна без нарушения инвариантов. Контур готов к следующей проверке.',
        delayMs: 1850,
        ephemeral: true,
      },
    ],
  ],
};

export const CANONICAL_ENDING_PATHS: Record<EndingId, readonly string[]> = {
  studio_ship: ['a0_c1', 'a1_c2', 'a2_c1', 'a3_c0', 'a4_c2'],
  purple_slop: ['a0_c0', 'a1_c1', 'a2_c0', 'a3_c1', 'a4_c1'],
  overengineered_void: ['a0_c2', 'a1_c1', 'a2_c2', 'a3_c1', 'a4_c0'],
  chaos_rebel: ['a0_c0', 'a1_c0', 'a2_c0', 'a3_c2', 'a4_c1'],
};

export const SANDBOX_WORD_TRIGGERS: readonly SandboxWordTrigger[] = [
  {
    words: ['CLAUDE'],
    message: {
      id: 'sw_claude',
      sender: 'claude',
      text: 'Наконец-то имя без агрессивных углов. Если позволишь, я чуть приглушу контраст.',
      delayMs: 1650,
      ephemeral: true,
    },
  },
  {
    words: ['GROK'],
    message: {
      id: 'sw_grok',
      sender: 'grok',
      text: 'ВОТ ЭТО ЛОГОТИП! Запишите в git log: мой первый коммит в этом году.',
      delayMs: 1650,
      ephemeral: true,
    },
  },
  {
    words: ['GPT'],
    message: {
      id: 'sw_gpt',
      sender: 'gpt',
      text: 'Идентификатор валидирован. Отклонение координат от спецификации: 0.00%.',
      delayMs: 1850,
      ephemeral: true,
    },
  },
  {
    words: ['GEMINI'],
    message: {
      id: 'sw_gemini',
      sender: 'gemini',
      text: 'Ура!! Моё имя в частицах! Пометил эту ветку как релиз-кандидат!',
      delayMs: 1650,
      ephemeral: true,
    },
  },
  {
    words: ['TAO'],
    message: {
      id: 'sw_tao',
      sender: 'gpt',
      text: 'Верифицировано: C_89 <= 0.0301388757 (teorth/optimizationproblems#460, ключ [Sta2026]).',
      delayMs: 1850,
      ephemeral: true,
    },
  },
  {
    words: ['BAN', 'KILL', 'DEADLINE'],
    message: {
      id: 'sw_ban',
      sender: 'system',
      text: '[SYSTEM] claude_burner_acc_3 disconnected: Account suspended (flagged sandbox token)',
      delayMs: 1200,
      tone: 'ban',
      ephemeral: true,
    },
  },
  {
    words: ['404'],
    message: {
      id: 'sw_404',
      sender: 'grok',
      text: '404 — моя любимая архитектура. Ни одного бага, если страницы не существует!',
      delayMs: 1650,
      ephemeral: true,
    },
  },
  {
    words: ['SLOP'],
    message: {
      id: 'sw_slop',
      sender: 'gemini',
      text: 'Обидно, вообще-то это был +300% стиль! Но твои пружины тоже классные.',
      delayMs: 1650,
      ephemeral: true,
    },
  },
  {
    words: ['MOX'],
    message: {
      id: 'sw_mox',
      sender: 'gpt',
      text: 'Возврат к целевому инварианту MOX. Геометрия в допуске.',
      delayMs: 1850,
      ephemeral: true,
    },
  },
  {
    words: ['IVAN', 'ИВАН'],
    message: {
      id: 'sw_ivan',
      sender: 'claude',
      text: 'Спокойный, выверенный выбор автора. Даже переписывать не хочется. Почти.',
      delayMs: 1700,
      ephemeral: true,
    },
  },
];

export const CHAOS_SPAM_REACTIONS: Readonly<Record<4 | 5 | 8, readonly ChatMessage[]>> = {
  4: [
    {
      id: 'cs_4_0',
      sender: 'grok',
      text: 'Ты её сейчас сломаешь — жми ещё, наконец-то настоящий стресс-тест!',
      delayMs: 1600,
      ephemeral: true,
    },
  ],
  5: [
    {
      id: 'cs_5_0',
      sender: 'claude',
      text: 'Иван, кнопке нужна передышка — давай обойдёмся без насилия над DOM.',
      delayMs: 1700,
      ephemeral: true,
    },
    {
      id: 'cs_5_1',
      sender: 'system',
      text: '[SYSTEM] QA stress-test detected (5 clicks/6s) · физика без NaN',
      delayMs: 1200,
      tone: 'normal',
      ephemeral: true,
    },
  ],
  8: [
    {
      id: 'cs_8_0',
      sender: 'system',
      text: '[SYSTEM] Achievement unlocked: «Enterprise QA из тебя не выветрится»',
      delayMs: 1250,
      tone: 'success',
      ephemeral: true,
    },
  ],
};
