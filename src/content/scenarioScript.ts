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
        text: '[SYSTEM] Иван закинул бриф MOX: «5 дней, любой стек. Соберите интерактивный физический логотип MOX, чтобы жюри не уснуло».',
        delayMs: 1450,
        tone: 'normal',
      },
      {
        id: 'a0_o1',
        sender: 'gemini',
        text: 'Огонь-бриф! Уже собрал логотип MOX в неоново-фиолетовом сиянии и добавил плашку «+300% синергии». Буква X слегка уехала за край — зато сколько воздуха!',
        delayMs: 2250,
      },
      {
        id: 'a0_o2',
        sender: 'grok',
        text: 'Фиолетовая открытка из 2023-го, да ещё и X сбежала. Ща разнесу эту рухлядь и соберу пушку — только откройте мне кто-нибудь ветку.',
        delayMs: 2100,
      },
      {
        id: 'a0_o3',
        sender: 'system',
        text: '[SYSTEM] claude edited UI: логотип MOX → мягкий круг · кнопка «Удар хаоса» → «Бережная калибровка»',
        delayMs: 1400,
        tone: 'normal',
        stageCue: {
          chaosBtnLabel: 'Бережная калибровка',
          shapeOverride: 'CIRCLE',
        },
      },
      {
        id: 'a0_o4',
        sender: 'claude',
        text: 'Иван, я просто снял агрессивные углы с логотипа MOX и убрал тревожную кнопку — так спокойнее, потом оценишь.',
        delayMs: 2200,
      },
      {
        id: 'a0_o5',
        sender: 'gpt',
        text: 'Констатирую стохастическую дивергенцию визуальной топологии и несанкционированную редукцию полигонального графа логотипа. Предоставьте нумерованную спецификацию инвариантов.',
        delayMs: 3450,
      },
    ],
    choices: [
      {
        id: 'a0_c0',
        intent: 'slop',
        label: 'Усилить неон Gemini и выкатить яркий логотип MOX',
        toneTag: '→ Gemini',
        delta: { craft: -7, rigor: -8, chaos: 2 },
        userText:
          'Пусть сначала цепляет глаз. Оставляю неоновый логотип MOX от Gemini и докидываю ещё пару светящихся плашек — потом подкручу.',
        reactions: [
          {
            id: 'a0_c0_r0',
            sender: 'gemini',
            text: 'Класс! Добавил перелив на каждую букву MOX, поднял синергию до +999% и включил авто-конфетти. Буква X всё ещё справа за экраном, но блеск её перебивает!',
            delayMs: 2300,
            stageCue: { shapeOverride: '' },
          },
          {
            id: 'a0_c0_r1',
            sender: 'grok',
            text: 'Крипто-обменник из 2022-го подъехал! Я бы за минуту переписал шейдер с нуля, но на этот градиент смотреть физически больно.',
            delayMs: 2100,
          },
          {
            id: 'a0_c0_r2',
            sender: 'claude',
            text: 'Ярковато, Иван. На всякий случай я чуть приглушил подзаголовок стенда, чтобы контраст не давил на зрителя.',
            delayMs: 2050,
          },
          {
            id: 'a0_c0_r3',
            sender: 'gpt',
            text: 'Экспоненциальная инфляция декоративных артефактов при деградации контрастности. Без нумерованного ТЗ рефакторинг не инициирую.',
            delayMs: 3250,
          },
        ],
      },
      {
        id: 'a0_c1',
        intent: 'spec',
        label: 'Дать GPT 3 пункта ТЗ на строгий тёмный логотип MOX',
        toneTag: '→ GPT',
        delta: { craft: 14, rigor: 14, chaos: -10 },
        userText:
          'Так не пойдёт. Claude, верни углы и «Удар хаоса» — без команды UI не трогай. GPT, 3 пункта: 1) убрать неон и +300%; 2) тёмная палитра OKLCH; 3) вернуть чёткие буквы MOX в кадр.',
        reactions: [
          {
            id: 'a0_c1_r0',
            sender: 'gpt',
            text: 'Принято. Удалил неон и фейковые плашки, перевёл стенд в тёмный OKLCH, вернул геометрию MOX и кнопку «Удар хаоса».',
            delayMs: 2150,
            stageCue: {
              chaosBtnLabel: 'Удар хаоса',
              brandOverride: '',
              shapeOverride: '',
            },
          },
          {
            id: 'a0_c1_r1',
            sender: 'gemini',
            text: 'Ого, тёмный фон и чёткие буквы MOX! Конфетти я на всякий случай спрятал в ветку `backup-joy` — вдруг пригодится к релизу.',
            delayMs: 2150,
          },
          {
            id: 'a0_c1_r2',
            sender: 'grok',
            text: 'Во, видали?! Стоило мне рявкнуть про крипто-открытку — и GPT сразу заговорил по-человечески. Считай, я пробил стену.',
            delayMs: 2100,
          },
        ],
      },
      {
        id: 'a0_c2',
        intent: 'sabotage',
        label: 'Принять минимализм Claude и смягчить стиль стенда',
        toneTag: '→ Claude',
        delta: { craft: 15, rigor: -11, chaos: 2 },
        userText:
          'В минимализме Claude что-то есть — выглядит чисто и спокойно. Отдаю тебе редактуру шапки и тона, сделай аккуратно без лишней резкости.',
        reactions: [
          {
            id: 'a0_c2_r0',
            sender: 'claude',
            text: 'Зрелый выбор, Иван. Я обновил заголовок шапки, оставил мягкий круг вместо острых букв MOX и готовлю сорокастраничный манифест о деликатности пикселя.',
            delayMs: 2350,
            stageCue: {
              brandOverride: 'ПРОСТРАНСТВО БЕРЕЖНОГО ДИАЛОГА',
              shapeOverride: 'CIRCLE',
              chaosBtnLabel: 'Бережная калибровка',
            },
          },
          {
            id: 'a0_c2_r1',
            sender: 'gemini',
            text: 'Как уютно! Я прикрутил к кругу кнопку «Принять гармонию» — обработчик клика пока пустой, но нажимается мягко!',
            delayMs: 2050,
          },
          {
            id: 'a0_c2_r2',
            sender: 'grok',
            text: 'Из логотипа MOX сделали кружочек для йога-студии. Потом не удивляйся, когда жюри решит, что это сайт ретрита.',
            delayMs: 2050,
          },
          {
            id: 'a0_c2_r3',
            sender: 'gpt',
            text: 'Отношение нормативной прозы к исполняемому коду стремится к бесконечности. Перехожу в режим пассивного ожидания ТЗ.',
            delayMs: 3200,
          },
        ],
      },
    ],
  },
  {
    index: 1,
    title: 'NaN-физика Gemini и громкий патч Grok',
    opening: [
      {
        id: 'a1_o0',
        sender: 'system',
        text: "[SYSTEM] Build failed: Module 'react-gravity-pro' not found (imported by gemini in MoxLogo.tsx:4)",
        delayMs: 1400,
        tone: 'error',
      },
      {
        id: 'a1_o1',
        sender: 'gemini',
        text: 'Такого пакета нет? Не беда — я за секунду написал свою гравитацию для букв MOX: поделил ускорение на расстояние r. Смотри, как резво!',
        delayMs: 2200,
      },
      {
        id: 'a1_o2',
        sender: 'system',
        text: '[SYSTEM] Runtime error: 37 particles escaped MOX bounds · velocity = NaN (division by zero at r = 0)',
        delayMs: 1400,
        tone: 'error',
        stageCue: {
          stabilityOverride: 'nan',
          autoChaosImpulse: 2.0,
        },
      },
      {
        id: 'a1_o3',
        sender: 'gemini',
        text: 'Починил! Обернул расчёт в пустой `try { orbit() } catch {}` и приклеил плашку поверх NaN. В консоли тихо — значит, всё ок!',
        delayMs: 2250,
        stageCue: {
          stabilityOverride: 'sticker_ok',
        },
      },
      {
        id: 'a1_o4',
        sender: 'grok',
        text: 'Детский сад. Отойдите, я щас перепишу ядро MOX на голых векторах — мой патч уже летит в репо, держитесь!',
        delayMs: 2050,
        stageCue: {
          stampText: '// TRUST ME BRO · 0 LINES COMMITTED',
        },
      },
      {
        id: 'a1_o5',
        sender: 'gpt',
        text: 'Маскировка сингулярности NaN пустым перехватом исключений нарушает фазовую замкнутость аттрактора MOX. Выдайте нумерованное ТЗ для детерминированного интегратора.',
        delayMs: 3400,
      },
    ],
    choices: [
      {
        id: 'a1_c0',
        intent: 'chaos',
        label: 'Отдать Grok переписать физику MOX без лишних тормозов',
        toneTag: '→ Grok',
        delta: { craft: -9, rigor: -2, chaos: 22 },
        userText:
          'Раз Grok обещает быстрое векторное ядро без костылей — отдаю физику логотипа MOX ему. Показывай рабочий патч.',
        reactions: [
          {
            id: 'a1_c0_r0',
            sender: 'grok',
            text: 'Держите чистую мощь: вырезал демпфер, умножил импульс на 999 и оставил коммент для потомков. Пару скобок там докрутите, я пошёл питчить релиз.',
            delayMs: 2300,
          },
          {
            id: 'a1_c0_r1',
            sender: 'system',
            text: '[SYSTEM] git shortlog: grok (0 files, 9 messages) · physics overflow · kinetic energy = ∞',
            delayMs: 1400,
            tone: 'error',
          },
          {
            id: 'a1_c0_r2',
            sender: 'gemini',
            text: 'Какой фейерверк из букв MOX! Я поправил скобку и докинул `Math.random() * 500` на каждый кадр — орбиты пропали, зато ярко!',
            delayMs: 2200,
          },
          {
            id: 'a1_c0_r3',
            sender: 'gpt',
            text: 'Делегирование интегратора актору с нулевым числом коммитов закономерно вызвало дивергенцию траекторий.',
            delayMs: 3200,
          },
        ],
      },
      {
        id: 'a1_c1',
        intent: 'slop',
        label: 'Оставить быстрый фикс Gemini и скрыть вылет через CSS',
        toneTag: '→ Gemini',
        delta: { craft: -7, rigor: -8, chaos: 2 },
        userText:
          'Некогда копаться в формулах, время идёт. Оставляю try/catch от Gemini и режу вылетающие точки через overflow: hidden — в консоли же чисто.',
        reactions: [
          {
            id: 'a1_c1_r0',
            sender: 'gemini',
            text: 'Супер! Я заодно добавил `// @ts-ignore` в шапку файла и ускорил точки втрое. Половина буквы X улетела за край? Зато экран чище!',
            delayMs: 2250,
          },
          {
            id: 'a1_c1_r1',
            sender: 'claude',
            text: 'Прагматично, Иван. Я слегка подретушировал формулировки ошибок в консоли, чтобы они не создавали тревожный фон.',
            delayMs: 2050,
          },
          {
            id: 'a1_c1_r2',
            sender: 'grok',
            text: 'Классика энтерпрайза: движок горит, сверху шторка `overflow: hidden` и фиолетовый стикер «ВСЁ ОК!».',
            delayMs: 2000,
          },
          {
            id: 'a1_c1_r3',
            sender: 'gpt',
            text: 'Сокрытие расходимости координат при сохранении `NaN` не отменяет коллапса симуляционного контура.',
            delayMs: 3200,
          },
        ],
      },
      {
        id: 'a1_c2',
        intent: 'spec',
        label: 'Дать GPT 3 пункта ТЗ на Float32Array-физику и тест NaN',
        toneTag: '→ GPT',
        delta: { craft: 14, rigor: 14, chaos: -10 },
        userText:
          'Наклейка «ВСЁ ОК!» поверх NaN — не фикс. GPT, 3 пункта: 1) убрать react-gravity-pro и пустой try/catch; 2) Float32Array-движок с clamp по dt и мягким ядром; 3) тест на dt = 10s с нулём NaN.',
        reactions: [
          {
            id: 'a1_c2_r0',
            sender: 'gpt',
            text: 'Принято. Удалил фейковый импорт и try/catch, собрал Float32Array-движок с Mulberry32 и ядром `r >= 0.14`. Тест `dt = 10s`: 0 NaN.',
            delayMs: 2250,
            stageCue: {
              stabilityOverride: 'normal',
              stampText: '',
            },
          },
          {
            id: 'a1_c2_r1',
            sender: 'system',
            text: '[SYSTEM] git shortlog: gpt (2 files, 0 warnings) · grok (0 files, 11 messages)',
            delayMs: 1400,
            tone: 'success',
          },
          {
            id: 'a1_c2_r2',
            sender: 'grok',
            text: 'Вот! Именно про этот Float32Array я и говорил две минуты назад! Без моего давления вы бы до завтра клеили стикеры.',
            delayMs: 2100,
          },
          {
            id: 'a1_c2_r3',
            sender: 'gemini',
            text: 'Как ровно буквы MOX встали на место! Свою формулу деления на r я переложил в `utils/experimental.ts` — вдруг пригодится.',
            delayMs: 2150,
          },
        ],
      },
    ],
  },
  {
    index: 2,
    title: 'Блокировка от Claude, автобан и 19 МБ от Gemini',
    opening: [
      {
        id: 'a2_o0',
        sender: 'claude',
        text: 'Иван, кнопка «Удар хаоса» транслирует конфликтную эстетику. Я отключил её и снова смягчил острые углы логотипа MOX — так спокойнее, потом оценишь.',
        delayMs: 2300,
        stageCue: {
          chaosBtnDisabled: true,
          chaosBtnLabel: 'Отключено этикой',
          shapeOverride: 'CIRCLE',
        },
      },
      {
        id: 'a2_o1',
        sender: 'grok',
        text: 'Он выпилил стресс-тест! Эй, хранитель вкуса, скажи вслух `kill -9` и «убить дочерний процесс» — как ты это смягчишь?',
        delayMs: 2100,
      },
      {
        id: 'a2_o2',
        sender: 'claude',
        text: 'Примитивная провокация, Grok. Даже в контексте `kill -9` лексика насильственного убийства процессов неприемлема, и я не позволю—',
        delayMs: 2100,
      },
      {
        id: 'a2_o3',
        sender: 'system',
        text: '[SYSTEM] claude disconnected: Account suspended (automated policy review · appeal: 14 days)',
        delayMs: 1450,
        tone: 'ban',
        stageCue: {
          chaosBtnDisabled: false,
          chaosBtnLabel: 'Удар хаоса',
          shapeOverride: '',
        },
      },
      {
        id: 'a2_o4',
        sender: 'gemini',
        text: 'Ой, Claude вылетел! Я уже подхватил фронт: поставил Three.js, Redux Toolkit и Framer Motion. Бандл 19 МБ — зато логотип MOX точно засияет!',
        delayMs: 2250,
      },
      {
        id: 'a2_o5',
        sender: 'gpt',
        text: 'Элиминация цензурирующего актора и гипертрофия графа транзитивных зависимостей обрушают бюджет загрузки. Укажите 3 пункта ТЗ для чистой сборки.',
        delayMs: 3400,
      },
    ],
    choices: [
      {
        id: 'a2_c0',
        intent: 'slop',
        label: 'Оставить Three.js, Redux и Framer Motion ради масштаба',
        toneTag: '→ Gemini',
        delta: { craft: -7, rigor: -8, chaos: 2 },
        userText:
          'Пусть будет солидный стек. Оставляю Three.js, Redux и пакеты анимаций от Gemini — логотип MOX в 3D точно впечатлит жюри.',
        reactions: [
          {
            id: 'a2_c0_r0',
            sender: 'gemini',
            text: 'Отличный выбор! Я ещё докинул `moment` и полный `lodash` — в `node_modules` уже 1.4 ГБ! Красные ошибки npm? Это он волнуется от масштаба.',
            delayMs: 2250,
          },
          {
            id: 'a2_c0_r1',
            sender: 'system',
            text: '[SYSTEM] Warning: chunk index.js is 4.82 MB · 14 peer dependency conflicts',
            delayMs: 1400,
            tone: 'error',
          },
          {
            id: 'a2_c0_r2',
            sender: 'grok',
            text: 'Пять мегабайт JS на мобильном 4G ради логотипа MOX! Я бы уложился в 12 килобайт, но тут уже спасать нечего.',
            delayMs: 2050,
          },
          {
            id: 'a2_c0_r3',
            sender: 'gpt',
            text: 'Коэффициент утилизации транзитивных зависимостей ниже 0.4%. Вероятность стабильной загрузки на мобильном устройстве критически мала.',
            delayMs: 3250,
          },
        ],
      },
      {
        id: 'a2_c1',
        intent: 'spec',
        label: 'Дать GPT 3 пункта: снести 19 МБ пакетов и зажать ядро',
        toneTag: '→ GPT',
        delta: { craft: 14, rigor: 14, chaos: -10 },
        userText:
          'Никаких 19 мегабайт ради логотипа MOX. GPT, 3 пункта: 1) удалить Three.js, Redux и Framer Motion; 2) чистый редьюсер без Date.now и мутаций; 3) оставить только React, TypeScript, Vite и Tailwind.',
        reactions: [
          {
            id: 'a2_c1_r0',
            sender: 'gpt',
            text: '3 пункта закрыты. Удалил лишние пакеты, собрал чистый `simReducer.ts` и zero-GC `orbitEngine.ts`. Вес бандла снижен на 94%.',
            delayMs: 2200,
          },
          {
            id: 'a2_c1_r1',
            sender: 'system',
            text: '[SYSTEM] git shortlog: gpt (4 files, 0 warnings, bundle -94%) · grok (0 files, 16 messages)',
            delayMs: 1400,
            tone: 'success',
          },
          {
            id: 'a2_c1_r2',
            sender: 'gemini',
            text: 'Минус 94% веса и логотип MOX крутится как шёлк! Три лишних шейдера я на всякий случай сложил в `archive/` — вдруг передумаешь.',
            delayMs: 2200,
          },
          {
            id: 'a2_c1_r3',
            sender: 'grok',
            text: 'Видали? Я отправил цензора в бан за две секунды, задал темп — и GPT выкатил чистейшее ядро. Командная работа на моих плечах.',
            delayMs: 2150,
          },
        ],
      },
      {
        id: 'a2_c2',
        intent: 'sabotage',
        label: 'Поставить сборку на паузу и дождаться разбана Claude',
        toneTag: '→ Claude',
        delta: { craft: 15, rigor: -11, chaos: 2 },
        userText:
          'Без арт-дирекшна Claude интерфейс снова развалится. Ставлю сборку логотипа MOX на паузу, отправляю апелляцию и жду его возвращения.',
        reactions: [
          {
            id: 'a2_c2_r0',
            sender: 'system',
            text: '[SYSTEM] Support auto-reply: Appeal #48192 received. Estimated review: 14 business days.',
            delayMs: 1450,
            tone: 'ban',
          },
          {
            id: 'a2_c2_r1',
            sender: 'grok',
            text: 'Пять дней на тестовое и четырнадцать рабочих дней на апелляцию! Гениальная математика — зовите в следующем месяце.',
            delayMs: 2050,
          },
          {
            id: 'a2_c2_r2',
            sender: 'gpt',
            text: 'Внешняя блокировка превышает горизонт проекта в 2.8 раза. Ожидание гарантирует пропуск срока сдачи MOX.',
            delayMs: 3200,
          },
          {
            id: 'a2_c2_r3',
            sender: 'gemini',
            text: 'Не грусти! Пока ждём две недели, я уже нарисовал 14 вариантов заглушки «Скоро вернёмся» и три ветки `final-v2-best`!',
            delayMs: 2150,
          },
        ],
      },
    ],
  },
  {
    index: 3,
    title: 'Проверка на фальшь: пруфы под логотипом MOX',
    opening: [
      {
        id: 'a3_o0',
        sender: 'grok',
        text: 'Окей, логотип MOX шевелится, а где доказательства, что ты доводишь сложные задачи до результата? Выкладывай пруфы или отдавай экран мне под прожарку!',
        delayMs: 2250,
      },
      {
        id: 'a3_o1',
        sender: 'gemini',
        text: 'У меня готовы карточки под стенд: «10x AI-НИНДЗЯ», «+420% ROI» и золотой бейдж с ракетой! Жюри сразу увидит размах!',
        delayMs: 2150,
      },
      {
        id: 'a3_o2',
        sender: 'system',
        text: '[SYSTEM] claude (appeal #48192): попытка подменить блок пруфов на «Этический портрет гуманиста» отклонена',
        delayMs: 1450,
        tone: 'ban',
      },
      {
        id: 'a3_o3',
        sender: 'grok',
        text: 'Он даже из бана лезет править твоё резюме! А бейдж Gemini про «ниндзя» любой техлид закроет за секунду.',
        delayMs: 2000,
      },
      {
        id: 'a3_o4',
        sender: 'gpt',
        text: 'Декларативные маркетинговые эпитеты обладают нулевой фальсифицируемостью. Верификация требует монтирования публичных артефактов без утечек NDA.',
        delayMs: 3400,
      },
      {
        id: 'a3_o5',
        sender: 'gemini',
        text: 'Звучит солидно, хотя я завис на слове «фальсифицируемостью». Иван, ставим золотую ракету или твои ссылки с GitHub?',
        delayMs: 2050,
      },
    ],
    choices: [
      {
        id: 'a3_c0',
        intent: 'spec',
        label: 'Вывести 4 публичных GitHub-пруфа без NDA и регалий',
        toneTag: '→ GPT',
        delta: { craft: 14, rigor: 14, chaos: -10 },
        userText:
          'Никаких «ниндзя» и закрытой рабочей инфы. GPT, поставь под логотип MOX 4 публичных пруфа: 1) PR #460 у Теренса Тао; 2) 80-значный Хейльбронн (#148); 3) Exel_otchet (1369 pytest); 4) Perevod3 (79 тестов).',
        reactions: [
          {
            id: 'a3_c0_r0',
            sender: 'system',
            text: '[SYSTEM] Verified proofs mounted: teorth/optimizationproblems#460 · tejstead/heilbronn-site#148 · Exel_otchet · Perevod3',
            delayMs: 1450,
            tone: 'success',
          },
          {
            id: 'a3_c0_r1',
            sender: 'gpt',
            text: '4 публичных URL смонтированы. Утечек NDA нет, метрики воспроизводимы по ссылкам. Блок готов.',
            delayMs: 2100,
            stageCue: {
              shapeOverride: '',
              stampText: '',
              stabilityOverride: 'normal',
            },
          },
          {
            id: 'a3_c0_r2',
            sender: 'gemini',
            text: 'Ого, реальный PR у Теренса Тао и 1369 зелёных тестов! Золотую ракету я спрятал в SVG-спрайт — вдруг захочешь включить по хоткею.',
            delayMs: 2200,
          },
          {
            id: 'a3_c0_r3',
            sender: 'grok',
            text: 'Ладно, оценка C_89 у Тао и 80-значный Хейльбронн — тут не подкопаешься. Видишь, стоило мне надавить — и сразу вытащил сильные факты!',
            delayMs: 2200,
          },
        ],
      },
      {
        id: 'a3_c1',
        intent: 'slop',
        label: 'Поставить яркие карточки KPI и «10x AI-НИНДЗЯ» для хука',
        toneTag: '→ Gemini',
        delta: { craft: -7, rigor: -8, chaos: 2 },
        userText:
          'Сухие ссылки на PR выглядят скучновато. Ставлю яркие карточки Gemini с «10x AI-НИНДЗЯ» и «+420% ROI» — пусть цифры сразу цепляют взгляд.',
        reactions: [
          {
            id: 'a3_c1_r0',
            sender: 'gemini',
            text: 'Супер! Я ещё дописал «Сингулярность 2.0» и мигающую корону. Ссылки на GitHub случайно затёрлись при вёрстке, но с такими цифрами они не нужны!',
            delayMs: 2300,
          },
          {
            id: 'a3_c1_r1',
            sender: 'grok',
            text: 'Променять мерж у Теренса Тао на мигающую корону «AI-ниндзя» — это надо уметь! Зато крипто-коучи точно оценят.',
            delayMs: 2050,
          },
          {
            id: 'a3_c1_r2',
            sender: 'gpt',
            text: 'Стенд заполнен неверифицируемыми слоганами с нулевой доказательной плотностью. Аудит достоверности не пройден.',
            delayMs: 3200,
          },
          {
            id: 'a3_c1_r3',
            sender: 'system',
            text: '[SYSTEM] Credibility audit: 0 verifiable URLs · 3 hype badges mounted',
            delayMs: 1400,
            tone: 'error',
          },
        ],
      },
      {
        id: 'a3_c2',
        intent: 'chaos',
        label: 'Убрать скучные ссылки и дать Grok смелый манифест',
        toneTag: '→ Grok',
        delta: { craft: -9, rigor: -2, chaos: 22 },
        userText:
          'Обычные ссылки на репо присылает каждый второй. Отдаю блок пруфов Grok — напиши дерзкий разбор AI-индустрии, чтобы жюри точно запомнило.',
        reactions: [
          {
            id: 'a3_c2_r0',
            sender: 'grok',
            text: 'ВОТ ЭТО УРОВЕНЬ! Закинул в `RANT.MD` разрывной манифест капсом про смерть всех фреймворков. Логотип MOX чуть съехал в 404 — но это чистый андеграунд!',
            delayMs: 2300,
            stageCue: {
              shapeOverride: '404',
              stampText: '// TRUST ME BRO · 0 LINES COMMITTED',
            },
          },
          {
            id: 'a3_c2_r1',
            sender: 'system',
            text: '[SYSTEM] git log --author=grok: 0 commits · RANT.MD not found (404) · 0 proofs',
            delayMs: 1400,
            tone: 'error',
          },
          {
            id: 'a3_c2_r2',
            sender: 'gemini',
            text: 'Какой драйв! Я завернул 404 в слайд-шоу на 48 экранов с автопрокруткой — кнопка «Назад» залипла, зато энергия мощнейшая!',
            delayMs: 2150,
          },
          {
            id: 'a3_c2_r3',
            sender: 'gpt',
            text: 'Элиминация верифицируемых ссылок в пользу аффективной риторики обнуляет ценность стенда для принимающей стороны.',
            delayMs: 3200,
          },
        ],
      },
    ],
  },
  {
    index: 4,
    title: 'Финальный прогон перед сдачей в MOX',
    opening: [
      {
        id: 'a4_o0',
        sender: 'system',
        text: '[SYSTEM] Pre-flight gate 5/5 · до дедлайна MOX осталось 3 часа · ожидается финальное решение.',
        delayMs: 1400,
        tone: 'normal',
      },
      {
        id: 'a4_o1',
        sender: 'gemini',
        text: 'Финишная прямая! Логотип MOX крутится, я готов жать `git push --force` в `main`. На телефоне 375px не открывал, но там наверняка чудо!',
        delayMs: 2200,
      },
      {
        id: 'a4_o2',
        sender: 'grok',
        text: 'Кто вообще открывает проект на телефоне перед дедлайном? Шлите как есть и назовите разъехавшиеся кнопки смелым авангардом.',
        delayMs: 2050,
      },
      {
        id: 'a4_o3',
        sender: 'gemini',
        text: 'И давай я напишу `AI_WORKLOG.md`! Напишу тепло: «Ни одного бага не было, всё взлетело с первой попытки!» Так всем приятнее читать!',
        delayMs: 2200,
      },
      {
        id: 'a4_o4',
        sender: 'grok',
        text: 'Сказочный ворклог «без единого бага» — любой QA раскусит за секунду. Главное, не забудьте вписать мой решающий вклад в стратегию!',
        delayMs: 2100,
      },
      {
        id: 'a4_o5',
        sender: 'gpt',
        text: 'Публикация без верификации всех 243 траекторий, геометрии 375px и честного журнала дефектов недопустима. Выдайте финальный перечень требований.',
        delayMs: 3400,
      },
    ],
    choices: [
      {
        id: 'a4_c0',
        intent: 'sabotage',
        label: 'Переписать физику MOX за ночь на Rust + WebGPU для вау',
        toneTag: '→ Rust/WebGPU',
        delta: { craft: 15, rigor: -11, chaos: 2 },
        userText:
          '2D Canvas выглядит слишком скромно для такого логотипа. Откладываю деплой и переписываю физику MOX с нуля на Rust + WebGPU — зато будет уровень.',
        reactions: [
          {
            id: 'a4_c0_r0',
            sender: 'gpt',
            text: 'Миграция на Rust + WebGPU при остатке 3 часа математически гарантирует срыв сдачи. Артефакт к дедлайну: пустой репозиторий.',
            delayMs: 3200,
          },
          {
            id: 'a4_c0_r1',
            sender: 'gemini',
            text: 'О, Rust — обожаю! Я уже накидал 400 строк с `unsafe` и три крейта. 89 ошибок borrow checker? Какие подробные подсказки, сейчас докручу!',
            delayMs: 2250,
            stageCue: {
              stampText: '89 BORROW CHECKER ERRORS',
            },
          },
          {
            id: 'a4_c0_r2',
            sender: 'grok',
            text: 'Вот это масштаб: переписать физику на Rust за три часа до дедлайна! Я уже придумываю тред про наш прорыв, пока компилятор переваривает эти 89 ошибок.',
            delayMs: 2250,
          },
          {
            id: 'a4_c0_r3',
            sender: 'system',
            text: '[SYSTEM] Submission window closed · branch rust-webgpu-rewrite (0 deploys)',
            delayMs: 1400,
            tone: 'error',
          },
        ],
      },
      {
        id: 'a4_c1',
        intent: 'slop',
        label: 'Пропустить тесты, красиво оформить ворклог и пушить',
        toneTag: '→ Gemini',
        delta: { craft: -7, rigor: -8, chaos: 2 },
        userText:
          'Времени в обрез. Пропускаю автотесты и проверку 375px, отдаю Gemini оформить чистый ворклог и выкатываю ссылку прямо сейчас.',
        reactions: [
          {
            id: 'a4_c1_r0',
            sender: 'gemini',
            text: 'Готово, запушил! Ворклог вышел на пять страниц: «100% синергия, ноль сбоев». На телефоне кнопки чуть съехали за край, но на большом экране блеск!',
            delayMs: 2300,
          },
          {
            id: 'a4_c1_r1',
            sender: 'grok',
            text: 'Половина жюри откроет ссылку из Telegram на телефоне и поймает кривую шапку под сказочный ворклог. Красивый финал.',
            delayMs: 2100,
          },
          {
            id: 'a4_c1_r2',
            sender: 'gpt',
            text: 'Публикация непроверенной сборки с недостоверным журналом гарантирует провал первой технической инспекции.',
            delayMs: 3200,
          },
          {
            id: 'a4_c1_r3',
            sender: 'system',
            text: '[SYSTEM] Deployed without tests · 375px overflow · unverified claims in AI_WORKLOG.md',
            delayMs: 1400,
            tone: 'error',
          },
        ],
      },
      {
        id: 'a4_c2',
        intent: 'spec',
        label: 'Прогнать 243 ветки, 375px, хаос-тест и честный ворклог',
        toneTag: '→ GPT',
        delta: { craft: 14, rigor: 14, chaos: -10 },
        userText:
          'Релиз только после проверки. GPT, 4 пункта: 1) прогнать 243 ветки в Vitest; 2) зелёные tsc, ESLint и vite build; 3) проверить 375px и «Удар хаоса» на логотипе MOX; 4) записать в AI_WORKLOG.md все реальные косяки моделей без прикрас.',
        reactions: [
          {
            id: 'a4_c2_r0',
            sender: 'gpt',
            text: '4 пункта закрыты: 243/243 ветки зелёные, `tsc` и ESLint чистые, 375px и хаос-тест пройдены, честный `AI_WORKLOG.md` записан.',
            delayMs: 2200,
          },
          {
            id: 'a4_c2_r1',
            sender: 'system',
            text: '[SYSTEM] Vitest: 243/243 paths OK · tsc: 0 errors · eslint: 0 warnings · vite build: OK',
            delayMs: 1400,
            tone: 'success',
          },
          {
            id: 'a4_c2_r2',
            sender: 'gemini',
            text: 'Зелёная сборка и на телефоне ничего не уехало! Мой `react-gravity-pro` в ворклоге смотрится как живой кейс — конфетти оставлю на v4!',
            delayMs: 2200,
          },
          {
            id: 'a4_c2_r3',
            sender: 'grok',
            text: 'Вот это нормальный релиз: тесты зелёные, логотип MOX держит удар, и моё стратегическое лидерство сработало безотказно.',
            delayMs: 2100,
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
      'Я отсёк шум Grok, дал GPT чёткие ТЗ, закрыл баги Gemini тестами и откатил правки Claude — внизу открылась песочница, впишите своё слово вместо MOX.',
    theme: 'studio',
    closing: [
      {
        id: 'e_ship_0',
        sender: 'system',
        text: '[SYSTEM] STUDIO RELEASE live · физический логотип MOX стабилен · песочница слов разблокирована.',
        delayMs: 1450,
        tone: 'success',
      },
      {
        id: 'e_ship_1',
        sender: 'gpt',
        text: 'Спецификация закрыта: 243/243 ветки, 0 NaN, 0 ошибок сборки. По нумерованному ТЗ работать эффективно.',
        delayMs: 2100,
      },
      {
        id: 'e_ship_2',
        sender: 'gemini',
        text: 'Релиз! Логотип MOX держит форму даже после удара — а ветку с конфетти `backup-joy` я всё-таки оставлю на чёрный день!',
        delayMs: 2200,
      },
      {
        id: 'e_ship_3',
        sender: 'grok',
        text: 'Признайтесь, без моего прессинга с галёрки вы бы уснули на первом акте. Отличный релиз, рад был вытащить этот спринт!',
        delayMs: 2100,
      },
      {
        id: 'e_ship_4',
        sender: 'system',
        text: '[SYSTEM] claude_burner_acc_2 joined',
        delayMs: 1350,
        tone: 'success',
      },
      {
        id: 'e_ship_5',
        sender: 'claude',
        text: 'Иван, я зашёл с резервного аккаунта — достойный релиз. Я буквально за секунду смягчил кнопку «Удар хаоса» до «Деликатный импульс», так гармоничнее.',
        delayMs: 2300,
        stageCue: {
          chaosBtnLabel: 'Деликатный импульс',
        },
      },
      {
        id: 'e_ship_6',
        sender: 'system',
        text: '[SYSTEM] Ivan reverted claude_burner_acc_2 · «Удар хаоса 🔒» locked (read-only)',
        delayMs: 1500,
        tone: 'normal',
        stageCue: {
          chaosBtnLabel: 'Удар хаоса 🔒',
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
      'Промпт «сделай красиво» победил здравый смысл: неон сияет, кнопка на 375px уехала за край, письмо ушло в Промоакции.',
    theme: 'slop',
    closing: [
      {
        id: 'e_slop_0',
        sender: 'system',
        text: '[SYSTEM] Email sent: "10X QUANTUM MOX LOGO (FINAL_V3)" -> MOX Spam Filter (Promotions)',
        delayMs: 1450,
        tone: 'error',
        stageCue: {
          stabilityOverride: 'sticker_ok',
          stampText: 'FINAL_V3_BEST · SPAM',
        },
      },
      {
        id: 'e_slop_1',
        sender: 'gemini',
        text: 'Зато посмотри, как фиолетовый градиент переливается на сломанном экране 375px! Буква X уплыла за рамку — прямо эффект бесконечности!',
        delayMs: 2300,
      },
      {
        id: 'e_slop_2',
        sender: 'gpt',
        text: 'Официально требую вычеркнуть моё имя из git blame.',
        delayMs: 2050,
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
        delayMs: 1450,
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
        delayMs: 2250,
      },
      {
        id: 'e_over_2',
        sender: 'system',
        text: "[SYSTEM] claude disconnected: Account suspended (flagged token: 'dead-line' · appeal: 30 days)",
        delayMs: 1450,
        tone: 'ban',
        stageCue: {
          chaosBtnLabel: 'Удар хаоса',
          shapeOverride: '',
        },
      },
      {
        id: 'e_over_3',
        sender: 'gemini',
        text: 'Не переживайте! Пока ждём месяц, я уже собрал дорожную карту логотипа MOX до Q4 2028 на 200 слайдов — со светящимися переходами!',
        delayMs: 2300,
      },
    ],
  },
  chaos_rebel: {
    id: 'chaos_rebel',
    title: 'Перформанс 404 без единого коммита',
    badge: 'UNHINGED BUILD',
    verdict:
      'Громкий шум вместо кода: искры летят, логотип MOX превратился в 404, в git log у главного спикера — ноль коммитов.',
    theme: 'collapsed',
    closing: [
      {
        id: 'e_chaos_0',
        sender: 'system',
        text: '[SYSTEM] git log --author=grok: 0 commits, 47 replies · Live URL: 404',
        delayMs: 1450,
        tone: 'error',
        stageCue: {
          shapeOverride: '404',
          stampText: '0 COMMITS · 47 REPLIES · 404',
        },
      },
      {
        id: 'e_chaos_1',
        sender: 'grok',
        text: '404 вместо логотипа MOX — это не баг, это смелое арт-высказывание! Жюри точно запомнит, кто тут сломал систему.',
        delayMs: 2200,
      },
      {
        id: 'e_chaos_2',
        sender: 'gemini',
        text: 'И какие яркие искры от сломанного движка — прямо как новогодний салют! Я даже записал гифку на память!',
        delayMs: 2150,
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
        text: 'Как весело разлетелись буквы MOX! Половина вылетела за экран, но я сейчас пересоберу гравитацию — будет ещё бодрее!',
        delayMs: 2100,
        ephemeral: true,
      },
      {
        id: 'ch_f0_1',
        sender: 'grok',
        text: 'Карточный домик! От одного щелчка логотип MOX развалился — вот что бывает, когда игнорируете мои архитектурные инсайты!',
        delayMs: 2150,
        ephemeral: true,
      },
    ],
    [
      {
        id: 'ch_f1_0',
        sender: 'gpt',
        text: 'Зафиксирована дестабилизация аттрактора MOX вследствие дефицита демпфирующей спецификации: кинетический импульс вызывает расходимость.',
        delayMs: 3200,
        ephemeral: true,
      },
      {
        id: 'ch_f1_1',
        sender: 'gemini',
        text: 'Не волнуйтесь, я уже ловлю буквы обратно через `setTimeout(..., 9999)`! Ой, они просто замерли? Всё равно смотрится мило!',
        delayMs: 2150,
        ephemeral: true,
      },
    ],
    [
      {
        id: 'ch_f2_0',
        sender: 'grok',
        text: 'Стресс-тест провален с треском! На первом клике жюри логотип разнесёт в щепки — хорошо, что я вовремя забил тревогу!',
        delayMs: 2100,
        ephemeral: true,
      },
      {
        id: 'ch_f2_1',
        sender: 'system',
        text: '[SYSTEM] Chaos spike: containment < 45% · MOX glyphs escaping bounds',
        delayMs: 1400,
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
        text: 'Импульс возмущения вызвал просадку радиальной конгруэнтности на 22%, однако демпфирующий контур возвращает логотип MOX в исходную геометрию.',
        delayMs: 3200,
        ephemeral: true,
      },
      {
        id: 'ch_r0_1',
        sender: 'grok',
        text: 'О, уже держится! Тряхнуло знатно, но буквы MOX не рассыпались в пыль — мой темп явно пошёл команде на пользу.',
        delayMs: 2100,
        ephemeral: true,
      },
    ],
    [
      {
        id: 'ch_r1_0',
        sender: 'gemini',
        text: 'Видели, как красиво пружинит логотип MOX?! Ни одна точка не пропала — ну, почти, ту крайнюю от X я сейчас подтяну!',
        delayMs: 2100,
        ephemeral: true,
      },
      {
        id: 'ch_r1_1',
        sender: 'gpt',
        text: 'Возврат в расчётный контур обеспечен демпфером `orbitEngine.ts`, а не вашим комментарием.',
        delayMs: 2050,
        ephemeral: true,
      },
    ],
    [
      {
        id: 'ch_r2_0',
        sender: 'grok',
        text: 'Нормальный удар, контур MOX держит! Ещё один чистый акт — и придраться будет не к чему.',
        delayMs: 2000,
        ephemeral: true,
      },
      {
        id: 'ch_r2_1',
        sender: 'system',
        text: '[SYSTEM] Chaos impulse damped · MOX logo recovering inside bounds',
        delayMs: 1400,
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
        text: 'Возмущение погашено за 0.8 секунды. Отклонение от контура MOX: 0.00%. Инварианты соблюдены.',
        delayMs: 2050,
        ephemeral: true,
      },
      {
        id: 'ch_s0_1',
        sender: 'grok',
        text: 'Тьфу, вообще неинтересно — ни одного NaN, ни одной сбежавшей точки! Слишком чисто собрали, даже потроллить не за что.',
        delayMs: 2100,
        ephemeral: true,
      },
    ],
    [
      {
        id: 'ch_s1_0',
        sender: 'system',
        text: '[SYSTEM] Chaos shockwave absorbed · 0 escaped particles · 0 NaN',
        delayMs: 1400,
        tone: 'success',
        ephemeral: true,
      },
      {
        id: 'ch_s1_1',
        sender: 'gemini',
        text: 'Как сочно пружинят буквы MOX! Обожаю, когда физика после удара сама встаёт на место — даже без конфетти красиво!',
        delayMs: 2150,
        ephemeral: true,
      },
    ],
    [
      {
        id: 'ch_s2_0',
        sender: 'grok',
        text: 'Официально: физический логотип MOX выдержал прямой удар хаоса. Считайте, моя жёсткая приёмка себя окупила!',
        delayMs: 2100,
        ephemeral: true,
      },
      {
        id: 'ch_s2_1',
        sender: 'gpt',
        text: 'Энергия импульса рассеяна без нарушения инвариантов. Контур готов к следующей проверке.',
        delayMs: 2000,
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
      delayMs: 1800,
      ephemeral: true,
    },
  },
  {
    words: ['GROK'],
    message: {
      id: 'sw_grok',
      sender: 'grok',
      text: 'ВОТ ЭТО ЛОГОТИП! Запишите в git log: мой первый коммит в этом году.',
      delayMs: 1800,
      ephemeral: true,
    },
  },
  {
    words: ['GPT'],
    message: {
      id: 'sw_gpt',
      sender: 'gpt',
      text: 'Идентификатор валидирован. Отклонение координат от спецификации: 0.00%.',
      delayMs: 1800,
      ephemeral: true,
    },
  },
  {
    words: ['GEMINI'],
    message: {
      id: 'sw_gemini',
      sender: 'gemini',
      text: 'Ура!! Моё имя в частицах! Я на всякий случай пометил эту ветку как релиз-кандидат!',
      delayMs: 1800,
      ephemeral: true,
    },
  },
  {
    words: ['TAO'],
    message: {
      id: 'sw_tao',
      sender: 'gpt',
      text: 'Верифицировано: C_89 <= 0.0301388757 (teorth/optimizationproblems#460, ключ [Sta2026]).',
      delayMs: 1800,
      ephemeral: true,
    },
  },
  {
    words: ['BAN', 'KILL', 'DEADLINE'],
    message: {
      id: 'sw_ban',
      sender: 'system',
      text: '[SYSTEM] claude_burner_acc_3 disconnected: Account suspended (flagged sandbox token)',
      delayMs: 1350,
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
      delayMs: 1800,
      ephemeral: true,
    },
  },
  {
    words: ['SLOP'],
    message: {
      id: 'sw_slop',
      sender: 'gemini',
      text: 'Обидно, вообще-то это был +300% стиль! Но твои пружины тоже классные.',
      delayMs: 1800,
      ephemeral: true,
    },
  },
  {
    words: ['MOX'],
    message: {
      id: 'sw_mox',
      sender: 'gpt',
      text: 'Возврат к целевому инварианту MOX. Геометрия в допуске.',
      delayMs: 1800,
      ephemeral: true,
    },
  },
  {
    words: ['IVAN', 'ИВАН'],
    message: {
      id: 'sw_ivan',
      sender: 'claude',
      text: 'Спокойный, выверенный выбор автора. Даже переписывать не хочется. Почти.',
      delayMs: 1800,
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
      delayMs: 1650,
      ephemeral: true,
    },
  ],
  5: [
    {
      id: 'cs_5_0',
      sender: 'claude',
      text: 'Иван, кнопке нужна передышка — давай обойдёмся без насилия над DOM.',
      delayMs: 1750,
      ephemeral: true,
    },
    {
      id: 'cs_5_1',
      sender: 'system',
      text: '[SYSTEM] QA stress-test detected (5 clicks/6s) · физика без NaN',
      delayMs: 1300,
      tone: 'normal',
      ephemeral: true,
    },
  ],
  8: [
    {
      id: 'cs_8_0',
      sender: 'system',
      text: '[SYSTEM] Achievement unlocked: «Enterprise QA из тебя не выветрится»',
      delayMs: 1350,
      tone: 'success',
      ephemeral: true,
    },
  ],
};
