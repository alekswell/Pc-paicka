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
    pc:      { name: 'Системный блок ПК', icon: '🖥️', base: 45 },
    laptop:  { name: 'Ноутбук',            icon: '💻', base: 50 },
    console: { name: 'Игровая приставка',  icon: '🎮', base: 45 },
    cam:     { name: 'Цифровая камера',    icon: '📷', base: 40 },
    film:    { name: 'Плёночная камера',   icon: '🎞️', base: 40 },
    radio:   { name: 'Радиоприёмник',      icon: '📻', base: 30 }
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
    F('battc', 'Окислившиеся контакты батареи', 'Контакты батареи', 'conn', ['cam', 'film', 'radio', 'console'], 'corrode', 'Не держит заряд, то включается, то нет', 12, false, 2, 'Сопротивление 48 Ом (норма 0.1)', 10),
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
    F('gpu', 'Сгоревшая видеокарта', 'Видеокарта', 'module', PCL, 'burnt', 'Нет картинки на экране', 90, true, null, 'Нет сигнала, короткое на питании', 55),
    F('cmos', 'Севшая батарейка CMOS', 'Батарейка CMOS', 'cell', PCL, 'none', 'Сбивается время, не сохраняет настройки', 2, false, null, 'Напряжение 0.4 В (норма 3.0)', 8),
    F('lens', 'Заклинивший объектив', 'Объектив', 'lens', ['cam', 'film'], 'dust', 'Объектив не выдвигается', 45, false, 4, 'Механизм заклинило, мотор гудит', 24),
    F('sensor', 'Грязная матрица', 'Матрица', 'sensor', ['cam'], 'dust', 'Пятна на снимках или чёрный кадр', 80, false, 5, 'Сигнал матрицы искажён', 40),
    F('shutter', 'Сломанная кнопка спуска', 'Кнопка спуска', 'btn', ['cam', 'film'], 'none', 'Не делает снимок', 6, true, null, 'Нет замыкания при нажатии', 12),
    F('leak', 'Утечка из батарейного отсека', 'Батарейный отсек', 'conn', ['cam', 'film', 'radio'], 'corrode', 'Белый налёт у батареек', 14, false, 3, 'Налёт, сопротивление 200 Ом', 14),
    F('filmjam', 'Застрявшая плёнка', 'Механизм плёнки', 'module', ['film'], 'none', 'Кадр не прокручивается', 30, false, 0, 'Механизм заклинило', 16),
    F('spk', 'Перегоревший динамик', 'Динамик', 'spk', ['radio', 'cam', 'console', 'laptop'], 'none', 'Нет звука', 10, true, null, 'Обрыв катушки', 12),
    F('flex', 'Трещина в шлейфе экрана', 'Шлейф экрана', 'cable', ['laptop', 'cam', 'console'], 'none', 'Полосы на экране или нет изображения', 25, false, null, 'Обрыв линий данных', 22),
    F('ribbon', 'Окислившиеся шлейфы', 'Шлейф', 'cable', ALL, 'corrode', 'Глючит, сигнал пропадает', 15, false, 3, 'Сопротивление растёт, нестабильно', 12),
    F('mold', 'Грязь и плесень внутри', 'Плата в плесени', 'board', ALL, 'mold', 'Внутри всё в плесени, не включается', 70, false, 8, 'Утечка по плесени между дорожками', 16)
  ];
  var FAULT_BY_ID = {};
  FAULTS.forEach(function (f) { FAULT_BY_ID[f.id] = f; });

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
    return { money: 60, day: 1, upg: { iron: 0, meter: 0 }, inv: [], done: 0, offers: [], job: null, seq: 1 };
  }

  function genJob(rng, day, id) {
    var dev = pick(rng, Object.keys(DEVICES));
    var pool = FAULTS.filter(function (f) { return f.dev.indexOf(dev) >= 0; });
    var n = rng() < Math.min(0.12 + day * 0.03, 0.45) ? 2 : 1;
    var faults = [];
    while (faults.length < n) {
      var f = pick(rng, pool);
      if (faults.indexOf(f) < 0) faults.push(f);
    }
    var parts = [];
    var counter = 1;
    faults.forEach(function (f) {
      var nm = f.label;
      if (f.kind === 'cap' || f.kind === 'res' || f.kind === 'trans' || f.kind === 'fuse') nm += ' ' + (f.kind === 'cap' ? 'C' : f.kind === 'res' ? 'R' : f.kind === 'fuse' ? 'F' : 'Q') + (10 + Math.floor(rng() * 80));
      parts.push({ id: 'p' + (counter++), name: nm, kind: f.kind, faultId: f.id, status: 'broken' });
    });
    var fillers = shuffle(rng, FILLERS);
    var fillCount = 9 - faults.length;
    for (var i = 0; i < fillCount; i++) {
      var fl = fillers[i % fillers.length];
      parts.push({ id: 'p' + (counter++), name: fl.n + ' ' + fl.p + (1 + Math.floor(rng() * 40)), kind: fl.k, faultId: null, status: 'ok' });
    }
    parts = shuffle(rng, parts);
    var value = 0;
    faults.forEach(function (f) { value += f.value; });
    var reward = Math.round((DEVICES[dev].base + value * 2.1) * (0.9 + rng() * 0.25));
    return {
      id: id, dev: dev, devName: DEVICES[dev].name, icon: DEVICES[dev].icon,
      note: faults.map(function (f) { return f.symptom; }).join('. Ещё: '),
      parts: parts, reward: reward, nFaults: n, dirt: 1, screws: 0, stage: 'clean', spent: 0, find: null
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
    var text, bad = false;
    if (part.status === 'ruined') { text = 'Обрыв цепи — деталь испорчена'; bad = true; }
    else if (part.status === 'broken') { text = FAULT_BY_ID[part.faultId].bad; bad = true; }
    else { text = KIND_OK[part.kind] || 'Норма'; }
    return { text: text, flag: S.upg.meter >= 1 ? (bad ? 'bad' : 'ok') : null };
  }

  function doSolder(S, part, rng) {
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
    if (rng() < 0.18) {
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

  var KEY = 'pcpaicka_save_v1';
  function save(S, storage) {
    try { storage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
  }
  function load(storage) {
    try {
      var raw = storage.getItem(KEY);
      if (!raw) return null;
      var S = JSON.parse(raw);
      if (!S || typeof S.money !== 'number' || !S.upg) return null;
      return S;
    } catch (e) { return null; }
  }
  function reset(storage) { try { storage.removeItem(KEY); } catch (e) { /* ignore */ } }

  root.Core = {
    mulberry: mulberry, DEVICES: DEVICES, FAULTS: FAULTS, FAULT_BY_ID: FAULT_BY_ID, KIND_OK: KIND_OK,
    KIND_PRICE: KIND_PRICE, UPGRADES: UPGRADES, FINDS: FINDS,
    newState: newState, genJob: genJob, refillOffers: refillOffers, nextDay: nextDay, startJob: startJob,
    solderChance: solderChance, buyPrice: buyPrice, inspectNote: inspectNote, visualOf: visualOf, measure: measure,
    doSolder: doSolder, doBuy: doBuy, doClean: doClean, remaining: remaining, payout: payout,
    rollFind: rollFind, finishJob: finishJob, abandonJob: abandonJob,
    upgradePrice: upgradePrice, buyUpgrade: buyUpgrade, sellAll: sellAll,
    save: save, load: load, reset: reset
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Core;
})(typeof window !== 'undefined' ? window : globalThis);
