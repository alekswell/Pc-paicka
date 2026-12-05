/* Пайка — логика игры (без графики). Работает и в браузере, и в Node для тестов. */
(function (root) {
  'use strict';

  function mulberry(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function shuffle(rng, arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  var DEVICES = {
    pc:      { name: 'Системный блок ПК',    icon: '🖥️', base: 45 },
    laptop:  { name: 'Ноутбук MSI',          icon: '💻', base: 50 },
    console: { name: 'Приставка PS4',        icon: '🎮', base: 45 },
    cam:     { name: 'Камера Fujifilm X100', icon: '📷', base: 40 },
    film:    { name: 'Плёночная Praktica',   icon: '🎞️', base: 40 },
    radio:   { name: 'Радиоприёмник Perfeo', icon: '📻', base: 30 }
  };

  /* ---------- шаблоны устройств: какие снимаемые модули в них есть ---------- */
  function M(id, name, kind, fast, o) {
    o = o || {};
    return { id: id, name: name, kind: kind, fast: fast, fixed: !!o.fixed, blocked: o.blocked || [] };
  }
  var TPL = {
    pc: { cover: 4, coverName: 'Стеклянная боковая крышка', top: 6, bottom: 3, mods: [
      M('gpu', 'Видеокарта', 'module', 2),
      M('ram', 'Планки ОЗУ', 'module', 2),
      M('cooler', 'Кулер процессора', 'fan', 4),
      M('cpu', 'Процессор', 'chip', 0, { fixed: true, blocked: ['cooler'] }),
      M('hdd', 'Жёсткий диск', 'module', 4),
      M('psu', 'Блок питания', 'module', 4),
      M('jack', 'Разъём питания', 'conn', 2),
      M('cmos', 'Батарейка CMOS', 'cell', 0, { fixed: true }),
      M('board', 'Материнская плата', 'board', 6, { blocked: ['gpu', 'ram', 'cooler'] })
    ] },
    laptop: { cover: 8, coverName: 'Нижняя крышка', top: 6, bottom: 3, mods: [
      M('bat', 'Аккумулятор', 'cell', 3),
      M('hdd', 'Накопитель SSD', 'module', 1),
      M('ram', 'Планки ОЗУ', 'module', 2),
      M('cooler', 'Система охлаждения', 'fan', 6),
      M('cpu', 'Процессор', 'chip', 0, { fixed: true, blocked: ['cooler'] }),
      M('gpu', 'Видеочип', 'module', 0, { fixed: true, blocked: ['cooler'] }),
      M('spk', 'Динамики', 'spk', 2),
      M('flex', 'Шлейф экрана', 'cable', 1),
      M('ribbon', 'Шлейф клавиатуры', 'cable', 1),
      M('jack', 'Разъём питания', 'conn', 2),
      M('cmos', 'Батарейка CMOS', 'cell', 0, { fixed: true }),
      M('board', 'Материнская плата', 'board', 8, { blocked: ['bat', 'ram', 'hdd', 'cooler', 'spk', 'flex', 'ribbon', 'jack'] })
    ] },
    console: { cover: 3, coverName: 'Верхняя крышка', top: 6, bottom: 3, mods: [
      M('hdd', 'Жёсткий диск 2.5"', 'module', 2),
      M('drive', 'Привод Blu-ray', 'module', 3),
      M('psu', 'Блок питания', 'module', 3),
      M('cooler', 'Вентилятор с радиатором', 'fan', 4),
      M('cpu', 'Процессор APU', 'chip', 0, { fixed: true, blocked: ['cooler'] }),
      M('ram', 'Память GDDR5', 'module', 0, { fixed: true }),
      M('jack', 'Разъём питания', 'conn', 2),
      M('cmos', 'Батарейка', 'cell', 0, { fixed: true }),
      M('spk', 'Динамик', 'spk', 1),
      M('ribbon', 'Шлейф передней панели', 'cable', 1),
      M('board', 'Материнская плата', 'board', 7, { blocked: ['hdd', 'drive', 'psu', 'cooler', 'jack', 'spk', 'ribbon'] })
    ] },
    cam: { cover: 4, coverName: 'Задняя панель с экраном', top: 5, bottom: 2, mods: [
      M('batt', 'Отсек батареи', 'conn', 2),
      M('sensor', 'Матрица', 'sensor', 4),
      M('lens', 'Объектив', 'lens', 3, { blocked: ['sensor'] }),
      M('shutter', 'Кнопка спуска', 'btn', 1),
      M('spk', 'Динамик и микрофон', 'spk', 1),
      M('flex', 'Шлейф экрана', 'cable', 1),
      M('ribbon', 'Шлейф кнопок', 'cable', 1),
      M('board', 'Основная плата', 'board', 5, { blocked: ['batt', 'flex', 'ribbon', 'spk'] })
    ] },
    film: { cover: 3, coverName: 'Нижняя крышка', top: 3, bottom: 2, mods: [
      M('lens', 'Объектив Tessar', 'lens', 2),
      M('shutter', 'Кнопка спуска', 'btn', 1),
      M('filmjam', 'Механизм протяжки плёнки', 'module', 3),
      M('ribbon', 'Проводка экспонометра', 'cable', 1),
      M('board', 'Плата экспонометра', 'board', 3, { blocked: ['ribbon'] })
    ] },
    radio: { cover: 4, coverName: 'Задняя панель', top: 5, bottom: 3, mods: [
      M('batt', 'Отсек батареи', 'conn', 2),
      M('spk', 'Динамик', 'spk', 4),
      M('jack', 'Разъём USB', 'conn', 2),
      M('psu', 'Модуль питания', 'module', 2),
      M('ribbon', 'Шлейф дисплея', 'cable', 1),
      M('board', 'Плата радио', 'board', 4, { blocked: ['batt', 'spk', 'jack', 'psu', 'ribbon'] })
    ] }
  };

  var KIND_OK = {
    cap: 'Ёмкость 470 мкФ — норма',
    res: 'Сопротивление 10 кОм — норма',
    trans: 'Переход 0.62 В — норма',
    chip: 'Питание 3.3 В — норма',
    conn: 'Контакт 0.1 Ом — норма',
    fuse: 'Целостность 0.2 Ом — норма',
    module: 'Отклик устройства — норма',
    fan: 'Вращение свободное — норма',
    cell: 'Напряжение 3.0 В — норма',
    lens: 'Ход плавный — норма',
    cable: 'Прозвонка 0.3 Ом — норма',
    spk: 'Сопротивление 8 Ом — норма',
    btn: 'Замыкание при нажатии — норма',
    sensor: 'Сигнал матрицы — норма',
    board: 'Дорожки целы — норма'
  };

  var KIND_PRICE = {
    cap: 8, res: 2, trans: 5, chip: 25, conn: 10, fuse: 3, module: 40, fan: 15,
    cell: 3, lens: 40, cable: 12, spk: 10, btn: 6, sensor: 60, board: 70
  };

  var VISUAL_NOTE = {
    burnt: 'Почернела, пахнет гарью.',
    bloat: 'Корпус вздулся.',
    dust: 'Покрыта толстым слоем пыли.',
    corrode: 'Зелёно-белый налёт на контактах.',
    mold: 'Покрыта плесенью.',
    none: 'Внешне выглядит нормально.'
  };

  var ALL = ['pc', 'laptop', 'console', 'cam', 'film', 'radio'];
  var ELEC = ['pc', 'laptop', 'console', 'cam', 'radio'];
  var PCL = ['pc', 'laptop', 'console'];

  /* buy — цена новой детали; solder — можно ли чинить пайкой (базовый шанс 30%);
     clean — цена чистки/промывки (null — чисткой не лечится) */
  function F(id, name, label, kind, dev, visual, symptom, buy, solder, clean, bad, value, bonus) {
    return { id: id, name: name, label: label, kind: kind, dev: dev, visual: visual, symptom: symptom,
      buy: buy, solder: solder, clean: clean, bad: bad, value: value, bonus: bonus || 0 };
  }

  var FAULTS = [
    F('psu', 'Сгоревший блок питания', 'Блок питания', 'module', ['pc', 'console', 'radio'], 'burnt', 'Не включается, пахнет гарью', 40, true, null, '0 В на выходе (ожидалось 12 В)', 50),
    F('caps', 'Вздувшиеся конденсаторы', 'Конденсатор', 'cap', ELEC, 'bloat', 'Включается и сразу гаснет', 8, true, null, 'Ёмкость 12 мкФ (ожидалось 470)', 20),
    F('fuse', 'Перегоревший предохранитель', 'Предохранитель', 'fuse', ELEC, 'burnt', 'Полностью мёртвый, ни огонька', 3, true, null, 'Обрыв (∞ Ом)', 12, 0.1),
    F('battc', 'Окислившиеся контакты батареи', 'Контакты батареи', 'conn', ['cam', 'radio'], 'corrode', 'Не держит заряд, то включается, то нет', 12, false, 2, 'Сопротивление 48 Ом (норма 0.1)', 10),
    F('jack', 'Сломанный разъём питания', 'Разъём питания', 'conn', ['pc', 'laptop', 'console', 'radio'], 'none', 'Шнур болтается, питание пропадает', 12, true, null, 'Нет контакта (обрыв)', 18, 0.1),
    F('trans', 'Сгоревший транзистор', 'Транзистор', 'trans', ELEC, 'burnt', 'Сильно греется, запах гари', 5, true, null, 'Короткое замыкание (0 Ом)', 18),
    F('res', 'Сгоревший резистор', 'Резистор', 'res', ELEC, 'burnt', 'Не включается', 2, true, null, 'Сопротивление ∞ (норма 10 кОм)', 12, 0.05),
    F('track', 'Оторванная дорожка', 'Дорожка платы', 'board', ALL, 'none', 'Нет контакта в одной из цепей', 70, true, null, 'Прозвонка: обрыв на участке платы', 28, 0.1),
    F('cold', 'Холодная пайка', 'Пайка контактов', 'conn', ALL, 'none', 'Работает нестабильно, глючит при тряске', 60, true, null, 'Плавающий контакт 0–5 Ом', 14, 0.3),
    F('liquid', 'Коррозия после жидкости', 'Участок платы', 'board', ALL, 'corrode', 'Залили чаем, не включается', 70, false, 6, 'Утечка между дорожками, налёт', 22),
    F('ram', 'Мёртвая оперативная память', 'Планка ОЗУ', 'module', PCL, 'none', 'Не запускается, писк при включении', 35, false, null, 'Ошибки чтения ячеек памяти', 30),
    F('paste', 'Засохшая термопаста', 'Процессор', 'chip', PCL, 'dust', 'Выключается через минуту работы', 45, false, 6, 'Температура 98°C (норма 55°C)', 20),
    F('fan', 'Забитый пылью кулер', 'Кулер', 'fan', PCL, 'dust', 'Страшно шумит и перегревается', 15, false, 0, 'Вращение заблокировано пылью', 10),
    F('hdd', 'Сломанный жёсткий диск', 'Жёсткий диск', 'module', PCL, 'none', 'Стучит и не загружается', 50, false, null, 'Не отвечает, слышны щелчки', 38),
    F('gpu', 'Сгоревшая видеокарта', 'Видеокарта', 'module', ['pc', 'laptop'], 'burnt', 'Нет картинки на экране', 90, true, null, 'Нет сигнала, короткое на питании', 55),
    F('cmos', 'Севшая батарейка CMOS', 'Батарейка CMOS', 'cell', PCL, 'none', 'Сбивается время, не сохраняет настройки', 2, false, null, 'Напряжение 0.4 В (норма 3.0)', 8),
    F('lens', 'Заклинивший объектив', 'Объектив', 'lens', ['cam', 'film'], 'dust', 'Объектив не выдвигается', 45, false, 4, 'Механизм заклинило, мотор гудит', 24),
    F('sensor', 'Грязная матрица', 'Матрица', 'sensor', ['cam'], 'dust', 'Пятна на снимках или чёрный кадр', 80, false, 5, 'Сигнал матрицы искажён', 40),
    F('shutter', 'Сломанная кнопка спуска', 'Кнопка спуска', 'btn', ['cam', 'film'], 'none', 'Не делает снимок', 6, true, null, 'Нет замыкания при нажатии', 12),
    F('leak', 'Утечка из батарейного отсека', 'Батарейный отсек', 'conn', ['cam', 'radio'], 'corrode', 'Белый налёт у батареек', 14, false, 3, 'Налёт, сопротивление 200 Ом', 14),
    F('filmjam', 'Застрявшая плёнка', 'Механизм плёнки', 'module', ['film'], 'none', 'Кадр не прокручивается', 30, false, 0, 'Механизм заклинило', 16),
    F('spk', 'Перегоревший динамик', 'Динамик', 'spk', ['radio', 'cam', 'console', 'laptop'], 'none', 'Нет звука', 10, true, null, 'Обрыв катушки', 12),
    F('flex', 'Трещина в шлейфе экрана', 'Шлейф экрана', 'cable', ['laptop', 'cam'], 'none', 'Полосы на экране или нет изображения', 25, false, null, 'Обрыв линий данных', 22),
    F('ribbon', 'Окислившиеся шлейфы', 'Шлейф', 'cable', ALL, 'corrode', 'Глючит, сигнал пропадает', 15, false, 3, 'Сопротивление растёт, нестабильно', 12),
    F('mold', 'Грязь и плесень внутри', 'Плата в плесени', 'board', ALL, 'mold', 'Внутри всё в плесени, не включается', 70, false, 8, 'Утечка по плесени между дорожками', 16)
  ];
  /* где находится неисправная деталь: id модуля или сторона платы */
  var AT = {
    psu: 'psu', caps: 'board:top', fuse: 'board:top', battc: 'batt', jack: 'jack', trans: 'board:top',
    res: 'board:top', track: 'board:bottom', cold: 'board:bottom', liquid: 'board:top', ram: 'ram',
    paste: 'cpu', fan: 'cooler', hdd: 'hdd', gpu: 'gpu', cmos: 'cmos', lens: 'lens', sensor: 'sensor',
    shutter: 'shutter', leak: 'batt', filmjam: 'filmjam', spk: 'spk', flex: 'flex', ribbon: 'ribbon', mold: 'board:top'
  };
  var FAULT_BY_ID = {};
  FAULTS.forEach(function (f) {
    var a = AT[f.id].split(':');
    f.at = a[0]; f.face = a[1] || null;
    FAULT_BY_ID[f.id] = f;
  });

  var FILLERS = [
    { n: 'Конденсатор', k: 'cap', p: 'C' }, { n: 'Резистор', k: 'res', p: 'R' },
    { n: 'Транзистор', k: 'trans', p: 'Q' }, { n: 'Микросхема', k: 'chip', p: 'U' },
    { n: 'Разъём', k: 'conn', p: 'J' }, { n: 'Предохранитель', k: 'fuse', p: 'F' },
    { n: 'Диод', k: 'trans', p: 'D' }, { n: 'Дроссель', k: 'res', p: 'L' },
    { n: 'Контроллер', k: 'chip', p: 'U' }, { n: 'Кварц', k: 'cell', p: 'X' }
  ];

  var FINDS = [
    { name: 'Старая монета', value: 35 }, { name: 'Позолоченный разъём', value: 60 },
    { name: 'Редкая микросхема', value: 140 }, { name: 'Карта памяти со старыми фото', value: 45 },
    { name: 'Винтажный кристалл', value: 90 }, { name: 'Забытая купюра', value: 25 }
  ];

  var UPGRADES = {
    iron: { name: 'Паяльник', desc: 'Шанс пайки +5% за уровень', prices: [120, 300, 700] },
    meter: { name: 'Мультиметр Pro', desc: 'Подсвечивает исправные и неисправные детали', prices: [200] }
  };

  function newState() {
    return { money: 60, day: 1, upg: { iron: 0, meter: 0 }, inv: [], done: 0, offers: [], job: null, seq: 1, ver: 2 };
  }

  function faultAvailable(f, devKey) {
    if (f.dev.indexOf(devKey) < 0) return false;
    if (f.at === 'board') return true;
    return TPL[devKey].mods.some(function (m) { return m.id === f.at; });
  }

  function partName(rng, f) {
    var nm = f.label;
    if (f.kind === 'cap' || f.kind === 'res' || f.kind === 'trans' || f.kind === 'fuse') {
      nm += ' ' + (f.kind === 'cap' ? 'C' : f.kind === 'res' ? 'R' : f.kind === 'fuse' ? 'F' : 'Q') + (10 + Math.floor(rng() * 80));
    }
    return nm;
  }

  function genJob(rng, day, id) {
    var devKey = pick(rng, Object.keys(DEVICES));
    var tpl = TPL[devKey];
    var pool = FAULTS.filter(function (f) { return faultAvailable(f, devKey); });
    var n = rng() < Math.min(0.12 + day * 0.03, 0.45) ? 2 : 1;
    var faults = [], used = {}, tries = 0;
    while (faults.length < n && tries++ < 80) {
      var f = pick(rng, pool);
      var key = f.at === 'board' ? 'b:' + f.id : f.at;
      if (used[key]) continue;
      used[key] = 1;
      faults.push(f);
    }
    var parts = [];
    tpl.mods.forEach(function (m) {
      var p = { id: m.id, name: m.name, kind: m.kind, faultId: null, status: 'ok', mod: true, slot: m.id,
        face: null, fast: m.fast, gone: [], removed: false, fixed: m.fixed, blocked: m.blocked.slice() };
      var ff = faults.filter(function (x) { return x.at === m.id && !x.face; })[0];
      if (ff) { p.faultId = ff.id; p.status = 'broken'; }
      parts.push(p);
    });
    var cnt = 1, topN = tpl.top, botN = tpl.bottom;
    faults.filter(function (x) { return x.at === 'board'; }).forEach(function (x) {
      parts.push({ id: 'c' + (cnt++), name: partName(rng, x), kind: x.kind, faultId: x.id, status: 'broken', mod: false, slot: 'board', face: x.face });
      if (x.face === 'top') topN--; else botN--;
    });
    var fillers = shuffle(rng, FILLERS);
    var i;
    for (i = 0; i < topN; i++) {
      var fl = fillers[i % fillers.length];
      parts.push({ id: 'c' + (cnt++), name: fl.n + ' ' + fl.p + (1 + Math.floor(rng() * 40)), kind: fl.k, faultId: null, status: 'ok', mod: false, slot: 'board', face: 'top' });
    }
    for (i = 0; i < botN; i++) {
      parts.push({ id: 'c' + (cnt++), name: 'Контакты пайки ' + (1 + Math.floor(rng() * 40)), kind: 'conn', faultId: null, status: 'ok', mod: false, slot: 'board', face: 'bottom' });
    }
    var value = 0;
    faults.forEach(function (x) { value += x.value; });
    var reward = Math.round((DEVICES[devKey].base + value * 2.1) * (0.9 + rng() * 0.25));
    return {
      id: id, dev: devKey, devName: DEVICES[devKey].name, icon: DEVICES[devKey].icon,
      note: faults.map(function (x) { return x.symptom; }).join('. Ещё: '),
      parts: parts, reward: reward, nFaults: faults.length, dirt: 1, stage: 'clean', spent: 0, find: null,
      coverFast: tpl.cover, coverName: tpl.coverName, coverGone: [], coverOff: false, flip: false
    };
  }

  function refillOffers(S, rng) {
    S.offers = [];
    for (var i = 0; i < 3; i++) S.offers.push(genJob(rng, S.day, S.seq++));
  }
  function nextDay(S, rng) { S.day++; refillOffers(S, rng); }

  function startJob(S, id) {
    var idx = -1;
    S.offers.forEach(function (o, i) { if (o.id === id) idx = i; });
    if (idx < 0) return false;
    S.job = S.offers.splice(idx, 1)[0];
    return true;
  }

  /* ---------- разборка ---------- */
  function modById(job, id) {
    for (var i = 0; i < job.parts.length; i++) if (job.parts[i].mod && job.parts[i].id === id) return job.parts[i];
    return null;
  }
  function blockers(job, part) {
    return (part.blocked || []).filter(function (id) { var m = modById(job, id); return m && !m.removed; });
  }
  function names(job, ids) { return ids.map(function (id) { return modById(job, id).name; }).join(', '); }

  /* можно ли крутить крепления этого модуля */
  function canUnscrew(job, part) {
    if (!job.coverOff || !part.mod || part.removed) return false;
    return blockers(job, part).length === 0;
  }
  function unscrewCover(job, idx) {
    if (job.coverGone.indexOf(idx) < 0) job.coverGone.push(idx);
    if (job.coverGone.length >= job.coverFast) { job.coverOff = true; return true; }
    return false;
  }
  function unscrewPart(job, part, idx) {
    if (part.gone.indexOf(idx) < 0) part.gone.push(idx);
    if (part.gone.length >= part.fast) { part.removed = true; return true; }
    return false;
  }
  function installPart(job, part) {
    if (part.id === 'board') job.flip = false;
    part.removed = false; part.gone = [];
  }

  /* доступ к детали: для осмотра/измерения (action=false) и для ремонта (action=true) */
  function access(job, part, action) {
    if (!job.coverOff) return { ok: false, msg: 'Сначала сними крышку корпуса.' };
    if (part.mod) {
      var b = blockers(job, part);
      if (b.length) return { ok: false, msg: 'Доступа нет. Сначала сними: ' + names(job, b) + '.' };
      if (action && !part.fixed && !part.removed) return { ok: false, msg: 'Сначала сними деталь: выкрути крепления.' };
      return { ok: true };
    }
    var board = modById(job, 'board');
    if (!board.removed) {
      if (part.face === 'bottom') return { ok: false, msg: 'Эта деталь на нижней стороне платы. Сними плату и переверни её.' };
      return { ok: true };
    }
    if (job.flip) return part.face === 'bottom' ? { ok: true } : { ok: false, msg: 'Плата перевёрнута. Эта деталь на другой стороне.' };
    return part.face === 'top' ? { ok: true } : { ok: false, msg: 'Переверни плату: эта деталь снизу.' };
  }

  function solderChance(S, part) {
    var f = part.faultId ? FAULT_BY_ID[part.faultId] : null;
    var c = 0.3 + 0.05 * S.upg.iron + (f ? f.bonus : 0);
    return Math.min(c, 0.9);
  }

  function buyPrice(part) {
    var f = part.faultId ? FAULT_BY_ID[part.faultId] : null;
    return f ? f.buy : (KIND_PRICE[part.kind] || 5);
  }

  function visualOf(part) {
    if (part.status === 'ruined') return 'burnt';
    if (part.status === 'broken') return FAULT_BY_ID[part.faultId].visual;
    return 'none';
  }
  function inspectNote(part) { return VISUAL_NOTE[visualOf(part)]; }

  function measure(S, part) {
    var a = access(S.job, part, false);
    if (!a.ok) return { text: a.msg, flag: null, blocked: true };
    var text, bad = false;
    if (part.status === 'ruined') { text = 'Обрыв цепи — деталь испорчена'; bad = true; }
    else if (part.status === 'broken') { text = FAULT_BY_ID[part.faultId].bad; bad = true; }
    else { text = KIND_OK[part.kind] || 'Норма'; }
    return { text: text, flag: S.upg.meter >= 1 ? (bad ? 'bad' : 'ok') : null };
  }

  function guard(S, part) {
    if (part.mod && part.id === 'board') return { ok: false, msg: 'Плату чинят по отдельным деталям. Осмотри её детали.' };
    var a = access(S.job, part, true);
    return a.ok ? null : { ok: false, msg: a.msg };
  }

  function doSolder(S, part, rng) {
    var g = guard(S, part); if (g) return g;
    var f = part.faultId ? FAULT_BY_ID[part.faultId] : null;
    if (part.status === 'ruined') return { ok: false, spark: false, msg: 'Деталь испорчена. Паять уже бесполезно — нужна замена.' };
    if (part.status === 'ok' || part.status === 'fixed') {
      if (rng() < 0.2) { part.status = 'ruined'; return { ok: false, spark: true, msg: 'Ой! Перегрел исправную деталь, теперь её нужно менять.' }; }
      return { ok: true, spark: true, msg: 'Деталь исправна, паять тут нечего.' };
    }
    if (!f.solder) return { ok: false, spark: false, msg: 'Эту поломку пайкой не исправить. Нужна замена или другой способ.' };
    var chance = solderChance(S, part);
    if (rng() < chance) { part.status = 'fixed'; return { ok: true, spark: true, fixed: true, msg: 'Пайка удалась! Деталь работает.' }; }
    if (rng() < 0.4) { part.status = 'ruined'; return { ok: false, spark: true, msg: 'Неудача: деталь испорчена. Придётся покупать новую.' }; }
    return { ok: false, spark: true, msg: 'Не вышло. Можно попробовать ещё раз.' };
  }

  function doBuy(S, part) {
    var g = guard(S, part); if (g) return g;
    if (part.status === 'fixed') return { ok: false, msg: 'Эта деталь уже исправна.' };
    var price = buyPrice(part);
    if (S.money < price) return { ok: false, msg: 'Не хватает денег: нужно $' + price + '.' };
    S.money -= price;
    if (S.job) S.job.spent += price;
    if (part.status === 'ok') return { ok: true, price: price, msg: 'Зря: деталь была исправна (−$' + price + ').' };
    part.status = 'fixed';
    return { ok: true, fixed: true, price: price, msg: 'Новая деталь установлена (−$' + price + ').' };
  }

  function doClean(S, part) {
    var g = guard(S, part); if (g) return g;
    var f = part.faultId ? FAULT_BY_ID[part.faultId] : null;
    if (part.status !== 'broken' || f.clean === null) return { ok: false, msg: 'Чисткой тут ничего не исправить.' };
    if (S.money < f.clean) return { ok: false, msg: 'Не хватает денег на материалы: $' + f.clean + '.' };
    S.money -= f.clean;
    if (S.job) S.job.spent += f.clean;
    part.status = 'fixed';
    return { ok: true, fixed: true, msg: 'Почистил, и стало лучше!' + (f.clean ? ' (−$' + f.clean + ')' : '') };
  }

  function remaining(job) {
    return job.parts.filter(function (p) { return p.status === 'broken' || p.status === 'ruined'; }).length;
  }

  function payout(job) {
    var k = 1 - 0.25 * Math.max(0, job.dirt - 0.15);
    return Math.max(10, Math.round(job.reward * k));
  }

  function rollFind(S, rng) {
    if (S.job.find === null && rng() < 0.18) {
      var it = pick(rng, FINDS);
      S.job.find = { name: it.name, value: it.value };
      S.inv.push({ name: it.name, value: it.value });
      return S.job.find;
    }
    return null;
  }

  function finishJob(S, rng) {
    var pay = payout(S.job);
    S.money += pay;
    S.done++;
    S.job = null;
    if (S.offers.length === 0) nextDay(S, rng);
    return pay;
  }

  function abandonJob(S, rng) {
    S.job = null;
    if (S.offers.length === 0) nextDay(S, rng);
  }

  function upgradePrice(S, key) {
    var u = UPGRADES[key];
    var lvl = S.upg[key];
    return lvl >= u.prices.length ? null : u.prices[lvl];
  }
  function buyUpgrade(S, key) {
    var price = upgradePrice(S, key);
    if (price === null) return { ok: false, msg: 'Максимальный уровень.' };
    if (S.money < price) return { ok: false, msg: 'Не хватает денег: нужно $' + price + '.' };
    S.money -= price;
    S.upg[key]++;
    return { ok: true, msg: UPGRADES[key].name + ': уровень ' + S.upg[key] + '.' };
  }

  function sellAll(S) {
    var sum = 0;
    S.inv.forEach(function (i) { sum += i.value; });
    S.money += sum;
    S.inv = [];
    return sum;
  }

  var KEY = 'pcpaicka_save_v2';
  function save(S, storage) {
    try { storage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
  }
  function load(storage) {
    try {
      var raw = storage.getItem(KEY);
      if (!raw) return null;
      var S = JSON.parse(raw);
      if (!S || typeof S.money !== 'number' || !S.upg || S.ver !== 2) return null;
      return S;
    } catch (e) { return null; }
  }
  function reset(storage) { try { storage.removeItem(KEY); } catch (e) { /* ignore */ } }

  root.Core = {
    mulberry: mulberry, DEVICES: DEVICES, TPL: TPL, FAULTS: FAULTS, FAULT_BY_ID: FAULT_BY_ID, KIND_OK: KIND_OK,
    KIND_PRICE: KIND_PRICE, UPGRADES: UPGRADES, FINDS: FINDS,
    newState: newState, genJob: genJob, refillOffers: refillOffers, nextDay: nextDay, startJob: startJob,
    modById: modById, blockers: blockers, canUnscrew: canUnscrew, unscrewCover: unscrewCover, unscrewPart: unscrewPart,
    installPart: installPart, access: access,
    solderChance: solderChance, buyPrice: buyPrice, inspectNote: inspectNote, visualOf: visualOf, measure: measure,
    doSolder: doSolder, doBuy: doBuy, doClean: doClean, remaining: remaining, payout: payout,
    rollFind: rollFind, finishJob: finishJob, abandonJob: abandonJob,
    upgradePrice: upgradePrice, buyUpgrade: buyUpgrade, sellAll: sellAll,
    save: save, load: load, reset: reset
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Core;
})(typeof window !== 'undefined' ? window : globalThis);
