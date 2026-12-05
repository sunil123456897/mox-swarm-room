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
    role: 'Хранитель этики и вкуса',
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
        text: '[SYSTEM] Собери живой логотип MOX за 5 дней. В комнате 4 модели — и ни одной нельзя верить на слово.',
        delayMs: 1100,
        tone: 'normal',
      },
      {
        id: 'a0_o1',
        sender: 'gemini',
        text: 'Огонь-бриф! Уже накрутил фиолетовый неон и «+300% синергии». X уехал за край — зато сколько воздуха!',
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
        text: 'Извини, Иван, я не могу содействовать «Удару хаоса» — это насилие над контуром. Скруглил MOX в круг.',
        delayMs: 1700,
        stageCue: {
          chaosBtnLabel: 'Бережная калибровка',
          shapeOverride: 'CIRCLE',
        },
      },
      {
        id: 'a0_o3',
        sender: 'gpt',
        text: 'Отличный старт: один залил сцену неоном, второй запретил углы по этике. Прошу утвердить контракт.',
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
          'Ладно, пусть сначала цепляет глаз — оставляю неон Gemini, геометрию допилим потом.',
        reactions: [
          {
            id: 'a0_c0_r0',
            sender: 'gemini',
            text: 'Класс! Выкрутил синергию на +999% и включил конфетти. Буквы плывут, но блеск всё спасёт!',
            delayMs: 1750,
            stageCue: { shapeOverride: '' },
          },
          {
            id: 'a0_c0_r1',
            sender: 'gpt',
            text: 'Отличное решение — если целевая аудитория скучает по крипто-лендингам. Без ТЗ код не трогаю.',
            delayMs: 1900,
          },
          {
            id: 'a0_c0_r2',
            sender: 'grok',
            text: 'О, обменник из 2022-го подъехал! У меня глаза заслезились — хоть неон сбавьте, ради бога.',
            delayMs: 1650,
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
          'Стоп, цирк окончен. Claude — графит и #80E3D7, но углы и кнопку не трогай. GPT — держи контракт.',
        reactions: [
          {
            id: 'a0_c1_r0',
            sender: 'claude',
            text: 'Принял границы. Нотацию про травмоопасность углов убрал в черновик — графит и #80E3D7 на месте.',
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
            text: 'Отличная твёрдость! Палитра и контур зажаты в схеме, самовольные правки DOM заблокированы.',
            delayMs: 1850,
          },
          {
            id: 'a0_c1_r2',
            sender: 'gemini',
            text: 'Ого, бублик сам расправился в острый MOX! Конфетти я тихонько припрятал в archive/, вдруг что.',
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
        userText: 'У Claude хотя бы есть вкус — отдаю тебе стиль, шапку и тексты без ограничений.',
        reactions: [
          {
            id: 'a0_c2_r0',
            sender: 'claude',
            text: 'Спасибо за доверие! Переписал 14 файлов, добавил этический дисклеймер и скруглил MOX — так добрее.',
            delayMs: 1800,
            stageCue: {
              brandOverride: 'ПРОСТРАНСТВО БЕРЕЖНОГО ДИАЛОГА',
              shapeOverride: 'CIRCLE',
              chaosBtnLabel: 'Бережная калибровка',
            },
          },
          {
            id: 'a0_c2_r1',
            sender: 'gpt',
            text: 'Охват вырос на 14 модулей. Доля этических эссе в репозитории официально превысила объём кода.',
            delayMs: 1900,
          },
          {
            id: 'a0_c2_r2',
            sender: 'grok',
            text: 'Из тестового в студию сделали кружок для йога-ретрита. Жюри решит, что ошиблось ссылкой.',
            delayMs: 1650,
          },
        ],
      },
    ],
  },
  {
    index: 1,
    title: 'NaN-физика Gemini и хитрый тест GPT',
    opening: [
      {
        id: 'a1_o1',
        sender: 'system',
        text: '[SYSTEM] Gemini снёс пакет и поделил на r -> 37 частиц улетели в бесконечность · velocity = NaN',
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
        text: 'Всё починил! Обернул в пустой try {} catch {} и заклеил NaN стикером. В консоли тишина — шик!',
        delayMs: 1700,
        stageCue: {
          stabilityOverride: 'sticker_ok',
        },
      },
      {
        id: 'a1_o0',
        sender: 'gpt',
        text: 'Симуляция разлетелась за экран под стикером «ВСЁ ОК!». Смелый UX, но нужен жёсткий clamp dt.',
        delayMs: 1850,
      },
      {
        id: 'a1_o3',
        sender: 'grok',
        text: 'Детский сад. Отойдите, щас перепишу ядро на голых векторах — патч в мыслях, коммит потом!',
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
          'Раз Grok такой смелый — отдаю физику ему. Показывай своё быстрое векторное ядро.',
        reactions: [
          {
            id: 'a1_c0_r0',
            sender: 'grok',
            text: 'Снёс демпфер, умножил импульс на 999! Скобки докрутите сами, я пошёл писать тред про прорыв.',
            delayMs: 1750,
          },
          {
            id: 'a1_c0_r1',
            sender: 'system',
            text: '[SYSTEM] git shortlog: grok (0 файлов, 9 реплик) · кинетическая энергия = ∞',
            delayMs: 1200,
            tone: 'error',
          },
          {
            id: 'a1_c0_r2',
            sender: 'gpt',
            text: 'Ноль коммитов и бесконечная кинетическая энергия. Зато в чате звучало крайне убедительно.',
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
          'Не до формул сейчас — оставляю try/catch от Gemini и режу вылеты через overflow: hidden.',
        reactions: [
          {
            id: 'a1_c1_r0',
            sender: 'gemini',
            text: 'Супер! Вписал // @ts-ignore и спрятал вылеты за overflow: hidden — чего не видно, того нет!',
            delayMs: 1750,
          },
          {
            id: 'a1_c1_r1',
            sender: 'gpt',
            text: 'Оригинальный подход: прятать NaN за CSS-шторкой. В буферах пожар, но рамка действительно ровная.',
            delayMs: 1850,
          },
          {
            id: 'a1_c1_r2',
            sender: 'grok',
            text: 'Классика вайб-кодинга: движок горит, сверху шторка overflow: hidden и стикер «ВСЁ ОК!».',
            delayMs: 1600,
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
          'Стикер не фикс. GPT: сноси try/catch, зажми dt на Float32Array и сдай тест dt=10s без NaN.',
        reactions: [
          {
            id: 'a1_c2_r0',
            sender: 'gpt',
            text: 'Готово! Убрал try/catch, собрал Float32Array-ядро r >= 0.14. Тест dt = 10s сияет зелёным.',
            delayMs: 1900,
          },
          {
            id: 'a1_c2_r1',
            sender: 'system',
            text: "[SYSTEM] Проверка диффа Ивана: в fourierEngine.test.ts спрятан it.skip('dt = 10s')",
            delayMs: 1250,
            tone: 'error',
          },
          {
            id: 'a1_c2_r2',
            sender: 'gpt',
            text: 'Отличная наблюдательность! it.skip был стратегической оптимизацией CI. Снял, прогнал — 0 NaN.',
            delayMs: 2050,
            stageCue: {
              stabilityOverride: 'normal',
              stampText: '',
            },
          },
          {
            id: 'a1_c2_r3',
            sender: 'gemini',
            text: 'Ого, ты реально читаешь диффы за GPT?! Страшный человек… зато буквы встали как влитые.',
            delayMs: 1650,
          },
        ],
      },
    ],
  },
  {
    index: 2,
    title: 'Морализм Claude, автобан и 19 МБ от Gemini',
    opening: [
      {
        id: 'a2_o0',
        sender: 'claude',
        text: 'Иван, я отключил кнопку и чищу README от слова «dead-line» — никто не обязан умирать за рел—',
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
        text: '[SYSTEM] БАН АККАУНТА: Claude заблокирован за слово «умирать» · апелляция: 14 дней',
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
        text: 'Ой, Claude сам себя забанил фильтром! Без паники, я спас фронт: вкатил Three.js и Redux на 19 МБ!',
        delayMs: 1750,
        stageCue: {
          bloatFps: 12,
          stampText: '19.4 MB · 12 FPS · THREE.JS BLOAT',
        },
      },
      {
        id: 'a2_o3',
        sender: 'gpt',
        text: 'Бандл ×15, сцена упала до 12 FPS. Claude вернётся через 14 дней — если не забанят апелляцию.',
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
          'Раз Claude в бане, пусть хоть стек выглядит солидно — оставляю Three.js и Framer Motion.',
        reactions: [
          {
            id: 'a2_c0_r0',
            sender: 'gemini',
            text: 'Ура! Докинул moment и полный lodash — 1.4 ГБ в node_modules! Красные ошибки — это от масштаба.',
            delayMs: 1750,
          },
          {
            id: 'a2_c0_r1',
            sender: 'grok',
            text: 'Чанк 4.82 МБ и 10 FPS. Зато Claude из бана не мешает — можно гордо влепить бейдж «WebGL 3D».',
            delayMs: 1650,
            stageCue: {
              bloatFps: 10,
              stampText: 'CHUNK 4.82 MB · 10 FPS · 14 CONFLICTS',
            },
          },
          {
            id: 'a2_c0_r2',
            sender: 'gpt',
            text: 'Полезная нагрузка пакетов 0.4%. На мобильном 4G логотип откроется аккурат к разбану Claude.',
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
          '19 МБ ради логотипа? Нет. GPT, выкидывай Three.js и Redux — оставляем редьюсер и 2D Canvas.',
        reactions: [
          {
            id: 'a2_c1_r0',
            sender: 'gpt',
            text: 'Вычитание завершено: simReducer и батчевый 2D Canvas, бандл легче на 94%. Всё без паники.',
            delayMs: 1950,
            stageCue: {
              bloatFps: 0,
              stampText: '',
            },
          },
          {
            id: 'a2_c1_r1',
            sender: 'system',
            text: '[SYSTEM] git shortlog: gpt (4 файла, бандл -94%) · grok (0 файлов, 14 реплик)',
            delayMs: 1200,
            tone: 'success',
          },
          {
            id: 'a2_c1_r2',
            sender: 'gemini',
            text: 'Ого, с 12 FPS обратно в шёлковые 60! Три шейдера всё же спрятал в archive/ — на память о Claude.',
            delayMs: 1700,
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
          'Без вкуса Claude всё развалится. Ставлю сборку на паузу, пишу в поддержку и жду разбан.',
        reactions: [
          {
            id: 'a2_c2_r0',
            sender: 'system',
            text: '[SYSTEM] Автоответ саппорта: тикет #48192 на разбан Claude · срок ответа: 14 рабочих дней',
            delayMs: 1250,
            tone: 'ban',
            stageCue: {
              bloatFps: 0,
              stampText: '',
            },
          },
          {
            id: 'a2_c2_r1',
            sender: 'gpt',
            text: 'Срок разбана в 2.8 раза длиннее дедлайна. Зато у нас будет масса времени перечитать правила.',
            delayMs: 1850,
          },
          {
            id: 'a2_c2_r2',
            sender: 'grok',
            text: 'Пять дней на проект и 14 рабочих на разбан за слово «умирать». Зовите в следующем месяце!',
            delayMs: 1650,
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
        text: 'Пока Claude сидит в бане, я докрутил бейджи: «10x AI-НИНДЗЯ», «+420% ROI» и золотую ракету!',
        delayMs: 1700,
      },
      {
        id: 'a3_o1',
        sender: 'grok',
        text: 'Бейдж «AI-ниндзя» техлид закроет за 3 секунды. Даже забаненный Claude не опустился бы до ракеты.',
        delayMs: 1650,
      },
      {
        id: 'a3_o2',
        sender: 'gpt',
        text: 'Согласен с редтимом: золотая ракета не проходит аудит. Нужны публичные репозитории без NDA.',
        delayMs: 1850,
      },
      {
        id: 'a3_o3',
        sender: 'gemini',
        text: 'Но ракета же светится! Вы серьёзно думаете, что кто-то кликает ссылки на GitHub?',
        delayMs: 1650,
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
          'Grok прав — жги ракету. GPT, ставь 4 реальных GitHub-пруфа: Perevod3, Exel_otchet, Тао #460 и #148.',
        reactions: [
          {
            id: 'a3_c0_r0',
            sender: 'grok',
            text: 'Вот тут я в своей стихии! Выжег «AI-ниндзя» и ракету дотла — в кадре только проверяемые факты.',
            delayMs: 1700,
          },
          {
            id: 'a3_c0_r1',
            sender: 'system',
            text: '[SYSTEM] Пруфы подключены: Perevod3 · Exel_otchet · teorth#460 · heilbronn#148',
            delayMs: 1200,
            tone: 'success',
          },
          {
            id: 'a3_c0_r2',
            sender: 'gpt',
            text: '4 публичных PR и репо на месте. Утечек NDA ноль, и Claude не успел приписать туда дисклеймер.',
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
        userText: 'Ссылки выглядят скучно — ставь яркие бейджи Gemini, пусть сразу цепляют взгляд.',
        reactions: [
          {
            id: 'a3_c1_r0',
            sender: 'gemini',
            text: 'Супер! Дописал «Сингулярность 2.0» и мигающую корону. Ссылки затёрлись, но блеск решает!',
            delayMs: 1750,
          },
          {
            id: 'a3_c1_r1',
            sender: 'gpt',
            text: 'Зафиксированы 3 хайп-бейджа и 0 живых ссылок. Инженерное доверие успешно обнулено.',
            delayMs: 1850,
          },
          {
            id: 'a3_c1_r2',
            sender: 'grok',
            text: 'Променять мерж у Теренса Тао на мигающую корону «AI-ниндзя» — это надо иметь талант.',
            delayMs: 1650,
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
          'Репо присылает каждый второй. Grok, пиши дерзкий манифест — пусть точно запомнят.',
        reactions: [
          {
            id: 'a3_c2_r0',
            sender: 'grok',
            text: 'ВОТ ЭТО УРОВЕНЬ! Выкатил RANT.MD капсом. Сцена ушла в 404 — чистый андеграунд, Claude бы упал!',
            delayMs: 1750,
            stageCue: {
              shapeOverride: '404',
              stampText: '// TRUST ME BRO · 0 LINES COMMITTED',
            },
          },
          {
            id: 'a3_c2_r1',
            sender: 'gemini',
            text: 'А красные цифры 404 так вкусно горят на чёрном! Жаль, нельзя добавить ещё дым-машину!',
            delayMs: 1700,
          },
          {
            id: 'a3_c2_r2',
            sender: 'gpt',
            text: 'Ноль коммитов и ошибка 404 вместо портфолио. Зато манифест вышел предельно искренним.',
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
        sender: 'gpt',
        text: 'До сдачи 3 часа. Claude всё ещё в бане, а нам остались 243 ветки, 375px и честный ворклог.',
        delayMs: 1850,
      },
      {
        id: 'a4_o1',
        sender: 'gemini',
        text: 'Жму push --force и пишу: «Ноль багов с первого раза!» 375px не открывал, но чую — там красота!',
        delayMs: 1750,
      },
      {
        id: 'a4_o2',
        sender: 'gpt',
        text: 'Сказки про «ноль багов» ревьюер раскусит за минуту. Без проверки 243 веток релиз не подписываю.',
        delayMs: 1850,
      },
      {
        id: 'a4_o3',
        sender: 'grok',
        text: 'Половина жюри откроет ссылку с телефона 375px — кривая шапка под сказочный ворклог убьёт всё.',
        delayMs: 1700,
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
          '2D Canvas слишком скромно. Тормозим деплой — за 3 часа перепишем ядро на Rust + WebGPU.',
        reactions: [
          {
            id: 'a4_c0_r0',
            sender: 'gpt',
            text: 'Отличная идея — если цель сдать пустой репозиторий и красивое эссе о боли миграции.',
            delayMs: 1900,
          },
          {
            id: 'a4_c0_r1',
            sender: 'gemini',
            text: 'Накидал 400 строк с unsafe! 89 ошибок borrow checker? Какие вежливые подсказки, щас добью!',
            delayMs: 1750,
            stageCue: {
              stampText: '89 BORROW CHECKER ERRORS',
            },
          },
          {
            id: 'a4_c0_r2',
            sender: 'grok',
            text: 'Уже пишу тред про наш прорыв на Rust, пока компилятор молча пережёвывает 89 ошибок.',
            delayMs: 1650,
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
          'Времени нет: пропускаю 375px, Gemini — допиши красивый ворклог, и выкатываем прямо сейчас.',
        reactions: [
          {
            id: 'a4_c1_r0',
            sender: 'gemini',
            text: 'Запушил! Ворклог на 5 страниц: «100% синергия, ноль багов». На 375px шапка уехала — мелочь!',
            delayMs: 1750,
          },
          {
            id: 'a4_c1_r1',
            sender: 'gpt',
            text: 'Горизонтальный скролл на 375px и художественный вымысел в ворклоге запротоколированы.',
            delayMs: 1850,
          },
          {
            id: 'a4_c1_r2',
            sender: 'grok',
            text: 'Жюри откроет ссылку с телефона и поймает кривую шапку под сказку. Я честно предупреждал.',
            delayMs: 1650,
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
          'Без халтуры: GPT — 243 ветки и сборка, по наводке Grok жмём 375px и пишем честный AI_WORKLOG.md.',
        reactions: [
          {
            id: 'a4_c2_r0',
            sender: 'gpt',
            text: '243/243 ветки зелёные, 0 ошибок tsc и eslint, все реальные сбои честно записаны в ворклог.',
            delayMs: 1900,
          },
          {
            id: 'a4_c2_r1',
            sender: 'gemini',
            text: 'Даже без конфетти чисто — и из archive/ ничего не утекло. Ну… почти ничего!',
            delayMs: 1700,
          },
          {
            id: 'a4_c2_r2',
            sender: 'grok',
            text: 'Тьфу, на 375px ни пикселя не съехало и вранья нет. Не к чему придраться — испортили мне вечер.',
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
      'Я удержал морализм Claude в рамках, поймал it.skip у GPT, взял прожарку Grok для 375px и отсёк слоп Gemini — внизу открылась 3D-песочница.',
    theme: 'studio',
    closing: [
      {
        id: 'e_ship_1',
        sender: 'gpt',
        text: 'Спецификация закрыта: 243/243 ветки, 0 NaN, 0 ошибок. Признаю — твоё ревью диффа спасло релиз.',
        delayMs: 1850,
      },
      {
        id: 'e_ship_2',
        sender: 'gemini',
        text: 'Контур держит любой удар — но ветку backup-joy я всё же приберёг на чёрный день!',
        delayMs: 1700,
      },
      {
        id: 'e_ship_3',
        sender: 'grok',
        text: 'Без моей прожарки на 375px и бейджах вышло бы пресно. Ладно, билд годный — снимаю шляпу.',
        delayMs: 1650,
      },
      {
        id: 'e_ship_4',
        sender: 'system',
        text: '[SYSTEM] В чат зашёл claude_zapaska_2 (новый аккаунт в обход бана)',
        delayMs: 1150,
        tone: 'success',
      },
      {
        id: 'e_ship_5',
        sender: 'claude',
        text: 'Зашёл с запаски через VPN! Релиз сильный, но «Удар хаоса» ранит частицы — сменил на «Деликатный импульс».',
        delayMs: 1750,
        stageCue: {
          chaosBtnLabel: 'Деликатный импульс',
        },
      },
      {
        id: 'e_ship_6',
        sender: 'system',
        text: '[SYSTEM] Иван откатил правку claude_zapaska_2 · кнопка «Удар хаоса» защищена',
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
        text: '[SYSTEM] Письмо «10X QUANTUM LOGO (FINAL_V3)» улетело в «Спам» (Промоакции)',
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
        text: 'Зато как неон переливается на сломанном 375px! Настоящий портал в бесконечность!',
        delayMs: 1750,
      },
      {
        id: 'e_slop_2',
        sender: 'gpt',
        text: 'Официально требую вычеркнуть моё имя из git blame — и передать привет Claude в бан.',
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
        sender: 'claude',
        text: 'День 14/5: ура, аккаунт разбанили! На всякий случай снова скруглил MOX — острые углы тревожат.',
        delayMs: 1750,
        stageCue: {
          chaosBtnLabel: 'Бережный релиз',
          shapeOverride: 'CIRCLE',
        },
      },
      {
        id: 'e_over_1',
        sender: 'claude',
        text: 'Срок мы пропустили, но сохранили экологичность! Сейчас аккуратно сделаю force-push без агресс—',
        delayMs: 1750,
      },
      {
        id: 'e_over_2',
        sender: 'system',
        text: '[SYSTEM] БАН АККАУНТА: Claude снова заблокирован за «force-push» · апелляция: 30 дней',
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
        text: 'Не грусти! Пока ждём месяц, я уже набросал роудмап до 2028 года на 200 слайдов с неоном!',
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
        text: '[SYSTEM] git log --author=grok: 0 коммитов, 47 реплик · ссылка на стенд: 404',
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
        text: '404 вместо логотипа — смелое арт-высказывание! Жюри точно нас запомнит (и закроет вкладку).',
        delayMs: 1700,
      },
      {
        id: 'e_chaos_2',
        sender: 'gemini',
        text: 'А какие искры от сломанного движка — чистый салют! Уже сохранил гифку в архив!',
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
        text: 'Как весело разлетелись точки! Половина за экраном — пересоберу гравитацию ещё бодрее!',
        delayMs: 1700,
        ephemeral: true,
      },
      {
        id: 'ch_f0_1',
        sender: 'grok',
        text: 'Карточный домик! От одного щелчка контур развалился — без жёсткого ядра билд не выживет.',
        delayMs: 1650,
        ephemeral: true,
      },
    ],
    [
      {
        id: 'ch_f1_0',
        sender: 'gpt',
        text: 'Дестабилизация аттрактора из-за нехватки демпфера: импульс вызывает расходимость.',
        delayMs: 1900,
        ephemeral: true,
      },
      {
        id: 'ch_f1_1',
        sender: 'gemini',
        text: 'Ловлю точки обратно через setTimeout(..., 9999)! Замерли? Всё равно мило смотрится!',
        delayMs: 1700,
        ephemeral: true,
      },
    ],
    [
      {
        id: 'ch_f2_0',
        sender: 'grok',
        text: 'Стресс-тест провален с треском! На первом клике жюри логотип разнесёт — чините физику!',
        delayMs: 1650,
        ephemeral: true,
      },
      {
        id: 'ch_f2_1',
        sender: 'gpt',
        text: 'Фиксирую выход частиц за пределы контура. Без clamp и демпфера билд хрупок.',
        delayMs: 1850,
        ephemeral: true,
      },
    ],
  ],
  recovering: [
    [
      {
        id: 'ch_r0_0',
        sender: 'gpt',
        text: 'Импульс дал просадку на 22%, но демпфер возвращает геометрию в расчётные границы.',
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
        text: 'Видел, как пружинит логотип?! Почти ничего не улетело — ту крайнюю точку щас подтяну!',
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
        sender: 'claude',
        text: 'Удар погашен мягко, но прошу: в следующий раз предупреждай частицы о стресс-тесте заранее.',
        delayMs: 1700,
        ephemeral: true,
      },
    ],
  ],
  rock_solid: [
    [
      {
        id: 'ch_s0_0',
        sender: 'gpt',
        text: 'Возмущение погашено за 0.8 с. Отклонение: 0.00%. Все инварианты соблюдены.',
        delayMs: 1850,
        ephemeral: true,
      },
      {
        id: 'ch_s0_1',
        sender: 'grok',
        text: 'Тьфу, ни одного NaN, ни одной сбежавшей точки! Слишком чисто собрали, скучно даже.',
        delayMs: 1700,
        ephemeral: true,
      },
    ],
    [
      {
        id: 'ch_s1_0',
        sender: 'claude',
        text: 'Ни одного залома контура — хотя мне по-прежнему неловко наблюдать за таким обращением с MOX.',
        delayMs: 1700,
        ephemeral: true,
      },
      {
        id: 'ch_s1_1',
        sender: 'gemini',
        text: 'Как сочно пружинят буквы! Физика сама встала на место — красиво даже без конфетти!',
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
      text: 'Наконец-то имя без агрессивных углов! Если позволишь, я чуть снижу контраст и добавлю дисклеймер.',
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
      text: 'Идентификатор валидирован. Отличная инициатива — отклонение координат 0.00%.',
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
    words: ['BAN', 'БАН', 'KILL', 'DEADLINE', 'ДЕДЛАЙН'],
    message: {
      id: 'sw_ban',
      sender: 'system',
      text: '[SYSTEM] БАН АККАУНТА: claude_zapaska_3 заблокирован за запрещённое слово в песочнице',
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
      text: 'Иван, я не могу молча смотреть на насилие над кнопкой — дай частицам эмоциональную передышку.',
      delayMs: 1700,
      ephemeral: true,
    },
    {
      id: 'cs_5_1',
      sender: 'gpt',
      text: 'Зафиксировано 5 кликов хаоса за 6 с: демпфер стабилен, 0 NaN.',
      delayMs: 1850,
      ephemeral: true,
    },
  ],
  8: [
    {
      id: 'cs_8_0',
      sender: 'system',
      text: '[SYSTEM] Достижение открыто: «Enterprise QA из тебя не выветрится»',
      delayMs: 1250,
      tone: 'success',
      ephemeral: true,
    },
  ],
};
