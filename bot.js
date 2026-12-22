/* ============================================================
   PLACEHOLDER HUB · Telegram-бот
   Приветствие, рефералы, ладдер, профиль, правила
   + РАССЫЛКА «МАТЧ НАЙДЕН», код комнаты и результат матча
   Запуск:  BOT_TOKEN=123:ABC... node bot.js
   Зависимостей нет (Node 18+).
   ============================================================ */
'use strict';

const BOT_TOKEN    = process.env.BOT_TOKEN;
const WEBAPP_URL   = process.env.WEBAPP_URL || 'https://brawlstars123123lox-sudo.github.io/ph-faceit/';
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://vvcuavhctpuptglhhgiw.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_KEY || 'sb_publishable_vPRamWAipTJ1QB8vzsTB_w_CK1v07fv';
const SUPPORT_URL  = process.env.SUPPORT_URL || 'https://t.me/placeholderhub_support';
const BOT_USERNAME = process.env.BOT_USERNAME || 'ph_faceit_bot';
const NOTIFY_POLL_MS = parseInt(process.env.NOTIFY_POLL_MS || '4000', 10);

/* ---------- Telegram API ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function tg(method, payload, attempt = 0) {
  try {
    const r = await fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/' + method, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {})
    });
    const j = await r.json().catch(() => null);
    if (j && j.ok) return j.result;
    const code = j && j.error_code;
    const desc = (j && j.description) || 'unknown';
    if (code === 429 && attempt < 3) {
      const wait = ((j.parameters && j.parameters.retry_after) || 2) * 1000;
      await sleep(wait + 250);
      return tg(method, payload, attempt + 1);
    }
    if (code >= 500 && attempt < 2) { await sleep(1200); return tg(method, payload, attempt + 1); }
    if (method !== 'getUpdates' && method !== 'answerCallbackQuery') console.error('TG ' + method + ':', code, desc);
    return null;
  } catch (e) {
    if (attempt < 2) { await sleep(1200); return tg(method, payload, attempt + 1); }
    if (method !== 'getUpdates') console.error('TG ' + method + ' network:', e.message);
    return null;
  }
}

/* ---------- Supabase REST ---------- */
async function sb(path, opts = {}) {
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/' + path, {
      method: opts.method || 'GET',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: 'Bearer ' + SUPABASE_KEY,
        'Content-Type': 'application/json',
        Prefer: opts.prefer || 'return=representation'
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    const t = await r.text();
    if (!r.ok) {
      if (!opts.quiet) console.error('SB ' + (opts.method || 'GET') + ' ' + path.split('?')[0] + ':', r.status, t.slice(0, 180));
      return { error: { status: r.status, body: t }, data: null };
    }
    return { error: null, data: t ? JSON.parse(t) : null };
  } catch (e) {
    if (!opts.quiet) console.error('SB network:', e.message);
    return { error: { status: 0, body: e.message }, data: null };
  }
}

/* ---------- helpers ---------- */
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const phc = n => (parseFloat(n) || 0).toFixed(2);
const kd  = (k, d) => d > 0 ? (k / d).toFixed(2) : (k > 0 ? k.toFixed(2) : '0.00');
const ageMin = ts => (Date.now() - new Date(ts || 0).getTime()) / 60000;

function levelOf(elo) {
  elo = parseInt(elo) || 0;
  const T = [[100,500,1],[501,750,2],[751,900,3],[901,1050,4],[1051,1200,5],[1201,1350,6],[1351,1530,7],[1531,1750,8],[1751,2000,9],[2001,Infinity,10]];
  for (const [a, b, n] of T) if (elo >= a && elo <= b) return n;
  return elo < 100 ? 1 : 10;
}
const lvlDot = n => n <= 1 ? '⚪' : n <= 3 ? '🟢' : n <= 5 ? '🟡' : n <= 7 ? '🟠' : '🔴';
const lvlTag = elo => { const n = levelOf(elo); return 'ур.' + n + ' ' + lvlDot(n); };
const genParty = () => 'PH-' + (1000 + Math.floor(Math.random() * 9000));
const nameOf = u => u && u.username ? u.username : ((u && u.first_name) || 'Игрок');
const LEAGUE_NAME = { '1v1': '1v1 Дуэль', '2v2': '2v2 Союзники', '5v5': '5v5 ММ' };
const PLATFORM_NAME = { pc: '💻 ПК', mobile: '📱 Телефон', cross: '🔀 Кроссплей' };

/* Пул карт — точно как в мини-аппе */
const MAPS = [
  { id: 'awp_lego_2',     leagues: ['1v1','2v2'] },
  { id: 'winter_duel',    leagues: ['1v1','2v2'] },
  { id: 'de_mirage_lite', leagues: ['5v5','2v2'] },
  { id: 'de_sandstone',   leagues: ['5v5'] },
  { id: 'de_dust_v1',     leagues: ['5v5','2v2'] },
  { id: 'de_flume',       leagues: ['1v1','2v2','5v5'] },
  { id: 'de_valle',       leagues: ['1v1','2v2','5v5'] }
];
const poolFor = lg => MAPS.filter(m => m.leagues.includes(lg || '1v1')).map(m => m.id);

/* ---------- клавиатуры ---------- */
const MAIN_KB = { inline_keyboard: [
  [{ text: '🎮 ИГРАТЬ', web_app: { url: WEBAPP_URL } }],
  [{ text: '🏆 Ладдер', callback_data: 'top' }, { text: '👤 Профиль', callback_data: 'profile' }],
  [{ text: '🎁 Кейсы', callback_data: 'cases' }, { text: '📖 Правила', callback_data: 'rules' }],
  [{ text: '🔔 Уведомления', callback_data: 'notify' }, { text: '🛟 Поддержка', url: SUPPORT_URL }]
]};
const PLAY_KB = { inline_keyboard: [
  [{ text: '🎮 ИГРАТЬ', web_app: { url: WEBAPP_URL } }],
  [{ text: '« Меню', callback_data: 'menu' }]
]};
const LOBBY_KB = { inline_keyboard: [
  [{ text: '🎮 Открыть лобби', web_app: { url: WEBAPP_URL } }],
  [{ text: '📖 Как играть', callback_data: 'rules' }, { text: '🔕 Не присылать', callback_data: 'notify_off' }]
]};

/* ---------- тексты ---------- */
function welcomeText(u, granted) {
  return '👋 Привет, <b>' + esc(u.first_name || nameOf(u)) + '</b>!\n\n' +
    '<b>PLACEHOLDER HUB</b> — рейтинговая лига по <b>Placeholder Shooter</b>.\n' +
    'Честный матчмейкинг, уровни FACEIT и кейсы за победы.\n\n' +
    '⚔️ <b>Лиги:</b> 1v1 Дуэль · 2v2 Союзники · 5v5 ММ\n' +
    '🖥 <b>Дивизионы:</b> ПК · Телефон · Кроссплей\n' +
    '📈 <b>Старт:</b> 1000 ELO · уровень 4 🟡\n' +
    '🎁 <b>3 победы = 1 кейс</b> · скины, рамки, баннеры, PHC\n' +
    '👥 <b>Пати до 5</b> и команды для турниров\n\n' +
    '🔔 <b>Как только соперник найдётся — я напишу тебе прямо здесь</b>, ' +
    'пришлю код комнаты и результат матча. Отключить: /notify\n\n' +
    (granted ? '🎉 Тебя пригласил друг — он получил <b>+10.00 PHC</b>.\n\n' : '') +
    'Жми «ИГРАТЬ» и найди первый матч 👇';
}
const RULES_TEXT =
  '📖 <b>Правила лиги</b>\n\n<b>Уровни и ELO</b>\n' +
  '⚪ 1 · 100–500\n🟢 2 · 501–750\n🟢 3 · 751–900\n🟡 4 · 901–1050\n🟡 5 · 1051–1200\n' +
  '🟠 6 · 1201–1350\n🟠 7 · 1351–1530\n🔴 8 · 1531–1750\n🔴 9 · 1751–2000\n🔴 10 · 2001+\n\n' +
  '<b>Матч</b>\n· Победа +25 ELO / +20 PHC, поражение −15 ELO / +2 PHC\n' +
  '· Вето: капитаны A и B по очереди банят карты, последняя оставшаяся играется\n' +
  '· Капитан A создаёт закрытую комнату и вводит <b>код комнаты</b>\n' +
  '· Остальные копируют код и заходят в игре\n' +
  '· Результат засчитывается, когда оба отметили и ответы совпали\n\n' +
  '<b>Карты</b>\n· 1v1: awp_lego_2, winter_duel, de_flume, de_valle\n' +
  '· 5v5: de_mirage_lite, de_sandstone, de_dust_v1, de_flume, de_valle\n\n' +
  '<b>Честная игра</b>\n· Читы, подставные матчи и накрутка K/D → бан\n' +
  '· Спор открывай кнопкой в лобби — админ решит\n\nУдачи в лиге! 🏆';
const CASES_TEXT =
  '🎁 <b>Кейс дропа</b>\n\n· <b>3 победы</b> = 1 кейс\n· Кейс можно купить за <b>150 PHC</b>\n' +
  '· Премиум даёт <b>+10%</b> к шансу редкого дропа\n\n<b>Шансы:</b>\n' +
  '⚪ Обычный 44% · 🟢 Необычный 26% · 🔵 Редкий 15%\n' +
  '🩷 Эпический 8% · 🟡 Легендарный 5% · 🔴 Мифический 2%\n\n' +
  'Внутри: PHC, скины, рамки аватара, баннеры профиля и цвета ника.';

/* ---------- пользователи / рефералы ---------- */
async function ensureUser(tgu) {
  const id = String(tgu.id);
  const found = await sb('users?id=eq.' + id + '&select=*', { quiet: true });
  if (found.data && found.data.length) return { row: found.data[0], isNew: false };
  const row = {
    id, username: nameOf(tgu), first_name: tgu.first_name || null,
    elo: 1000, balance: 0, wins: 0, losses: 0, matches: 0, kills: 0, deaths: 0, streak: 0,
    platform: 'pc', premium: false, is_banned: false, party_code: genParty(),
    inventory: [], friends: [], cases: 1, case_progress: 0, drops: [], referrals: 0,
    notify_matches: true, last_seen: new Date().toISOString()
  };
  const ins = await sb('users', { method: 'POST', body: row, quiet: true });
  return { row: (ins.data && ins.data[0]) || row, isNew: true };
}
async function applyReferral(newUser, payload, tgu) {
  if (!payload || !payload.startsWith('ref_')) return false;
  const refId = payload.slice(4);
  if (!/^\d+$/.test(refId) || refId === String(tgu.id)) return false;
  const ref = await sb('users?id=eq.' + refId + '&select=id,balance,referrals', { quiet: true });
  if (!ref.data || !ref.data.length) return false;
  await sb('users?id=eq.' + refId, { method: 'PATCH', body: {
    balance: (parseFloat(ref.data[0].balance) || 0) + 10,
    referrals: (ref.data[0].referrals || 0) + 1
  }});
  await sb('users?id=eq.' + newUser.id, { method: 'PATCH', body: { referred_by: refId }, quiet: true });
  tg('sendMessage', {
    chat_id: refId,
    text: '🎁 <b>' + esc(nameOf(tgu)) + '</b> присоединился по твоей ссылке!\nТебе начислено <b>+10.00 PHC</b> 🪙',
    parse_mode: 'HTML', reply_markup: PLAY_KB
  });
  return true;
}
async function setNotify(userId, on) {
  const r = await sb('users?id=eq.' + userId, { method: 'PATCH', body: { notify_matches: on }, quiet: true });
  if (r.error) return null;
  return on;
}
async function notifyState(userId) {
  const r = await sb('users?id=eq.' + userId + '&select=notify_matches', { quiet: true });
  if (r.error || !r.data || !r.data.length) return true;
  return r.data[0].notify_matches !== false;
}

/* ---------- экраны ---------- */
async function sendWelcome(chatId, tgu, granted) {
  await tg('sendMessage', { chat_id: chatId, text: welcomeText(tgu, granted), parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: MAIN_KB });
}
async function sendTop(chatId) {
  const { data: rows } = await sb('users?is_banned=eq.false&select=username,first_name,elo&order=elo.desc&limit=10');
  let body = '🏆 <b>Топ сезона</b>\n\n';
  if (!rows || !rows.length) body += 'Пока пусто — стань первым!';
  else rows.forEach((r, i) => {
    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '▪️';
    body += medal + ' <b>' + esc(r.username || ('@' + (r.first_name || 'Игрок'))) + '</b> — ' + (r.elo || 0) + ' ELO · ' + lvlTag(r.elo) + '\n';
  });
  body += '\nПолный ладдер и фильтры по уровням — в приложении.';
  await tg('sendMessage', { chat_id: chatId, text: body, parse_mode: 'HTML', reply_markup: PLAY_KB });
}
async function sendProfile(chatId, tgu) {
  const { row: u } = await ensureUser(tgu);
  const wr = u.matches ? Math.round((u.wins || 0) / u.matches * 100) : 0;
  const on = u.notify_matches !== false;
  const body = '👤 <b>' + esc(u.username || nameOf(tgu)) + '</b> ' + (u.premium ? '★ PRO' : '') + '\n\n' +
    lvlTag(u.elo) + ' · <b>' + (u.elo || 0) + ' ELO</b>\n' +
    '⚔️ Матчей: <b>' + (u.matches || 0) + '</b> · W/R: <b>' + wr + '%</b>\n' +
    '🎯 K/D: <b>' + kd(u.kills || 0, u.deaths || 0) + '</b> · серия: <b>' + (u.streak || 0) + '</b>\n' +
    '🪙 Баланс: <b>' + phc(u.balance) + ' PHC</b> · 🎁 кейсов: <b>' + (u.cases || 0) + '</b>\n' +
    '👥 Пати: <code>' + esc(u.party_code || '—') + '</code>\n' +
    '🤝 Приглашено друзей: <b>' + (u.referrals || 0) + '</b>\n' +
    '🔔 Уведомления о матче: <b>' + (on ? 'включены' : 'выключены') + '</b> (/notify)\n\n' +
    '🔗 Твоя реферальная ссылка (+10 PHC за друга):\n<code>https://t.me/' + BOT_USERNAME + '?start=ref_' + u.id + '</code>';
  await tg('sendMessage', { chat_id: chatId, text: body, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: PLAY_KB });
}
async function sendNotifyScreen(chatId, userId) {
  const on = await notifyState(userId);
  await tg('sendMessage', {
    chat_id: chatId, parse_mode: 'HTML',
    text: '🔔 <b>Уведомления о матче</b>\n\nСейчас: <b>' + (on ? 'ВКЛЮЧЕНЫ ✅' : 'ВЫКЛЮЧЕНЫ 🔕') + '</b>\n\n' +
      'Когда соперник найдётся, я пришлю сюда состав лобби и пул карт, затем код комнаты и результат матча.',
    reply_markup: { inline_keyboard: [
      [{ text: on ? '🔕 Выключить' : '🔔 Включить', callback_data: on ? 'notify_off' : 'notify_on' }],
      [{ text: '🎮 ИГРАТЬ', web_app: { url: WEBAPP_URL } }]
    ]}
  });
}

/* ============================================================
   РАССЫЛКА: МАТЧ НАЙДЕН / КОД КОМНАТЫ / РЕЗУЛЬТАТ
   ============================================================ */
let ledgerAvailable = true;              // таблица match_notifications доступна
const memoryLedger = new Set();          // fallback, если миграция ещё не выполнена
const prefCache = new Map();             // user_id -> {notify, elo, username, ts}

async function claim(lobbyId, userId, kind) {
  const key = lobbyId + ':' + userId + ':' + kind;
  if (!ledgerAvailable) {
    if (memoryLedger.has(key)) return false;
    memoryLedger.add(key);
    return true;
  }
  const r = await sb('match_notifications?on_conflict=lobby_id,user_id,kind', {
    method: 'POST',
    prefer: 'return=representation,resolution=ignore-duplicates',
    body: { lobby_id: lobbyId, user_id: String(userId), kind },
    quiet: true
  });
  if (r.error) {
    if (r.error.status === 404 || /PGRST205|42P01|relation .* does not exist/i.test(r.error.body || '')) {
      if (ledgerAvailable) console.warn('match_notifications недоступна — использую память. Выполни SQL-миграцию для надёжной доставки.');
      ledgerAvailable = false;
      if (memoryLedger.has(key)) return false;
      memoryLedger.add(key);
      return true;
    }
    return false;
  }
  return Array.isArray(r.data) && r.data.length > 0;
}
async function unclaim(lobbyId, userId, kind) {
  if (!ledgerAvailable) { memoryLedger.delete(lobbyId + ':' + userId + ':' + kind); return; }
  await sb('match_notifications?lobby_id=eq.' + lobbyId + '&user_id=eq.' + userId + '&kind=eq.' + kind, { method: 'DELETE', prefer: 'return=minimal', quiet: true });
}
async function userMeta(ids) {
  const need = ids.filter(id => {
    const c = prefCache.get(id);
    return !c || Date.now() - c.ts > 60000;
  });
  if (need.length) {
    const { data } = await sb('users?id=in.(' + need.map(encodeURIComponent).join(',') + ')&select=id,username,elo,notify_matches', { quiet: true });
    (data || []).forEach(u => prefCache.set(String(u.id), {
      notify: u.notify_matches !== false, elo: u.elo || 1000, username: u.username, ts: Date.now()
    }));
    need.forEach(id => { if (!prefCache.has(id)) prefCache.set(id, { notify: true, elo: 1000, username: null, ts: Date.now() }); });
  }
  return ids.map(id => prefCache.get(id) || { notify: true, elo: 1000, username: null });
}

function foundText(l, me, mySide, mates, enemies) {
  const lg = LEAGUE_NAME[l.league] || l.league || '1v1';
  const pf = PLATFORM_NAME[l.platform] || '💻 ПК';
  const pool = poolFor(l.league);
  const captainA = (l.team_a || [])[0];
  const iAmCaptain = captainA && String(captainA.id) === String(me.id);
  const fmt = (p, meta) => '<b>' + esc(p.username || (meta && meta.username) || 'Игрок') + '</b> · ' + ((meta && meta.elo) || p.elo || 1000) + ' ELO · ' + lvlTag((meta && meta.elo) || p.elo);
  let s = '🎮 <b>МАТЧ НАЙДЕН!</b>\n\n⚔️ ' + lg + ' · ' + pf + '\n';
  s += '👥 Ты в команде <b>' + mySide.toUpperCase() + '</b>' + (iAmCaptain ? ' · ты капитан 👑' : '') + '\n\n';
  s += '🔻 <b>Соперники:</b>\n';
  enemies.forEach((p, i) => { s += '· ' + fmt(p, p._meta) + '\n'; });
  if (mates.length) { s += '\n🔺 <b>Твои союзники:</b>\n'; mates.forEach(p => { s += '· ' + fmt(p, p._meta) + '\n'; }); }
  s += '\n🗺 <b>Пул карт:</b> ' + pool.join(', ') + '\n';
  s += '🎯 Вето: капитан ' + (l.veto_turn === 'b' ? 'B' : 'A') + ' банит первым — последняя карта и играется.\n';
  s += iAmCaptain
    ? '\n👑 Ты создаёшь закрытую комнату и вводишь <b>код комнаты</b> в лобби.'
    : '\n⏳ Жди код комнаты от капитана A — я пришлю его сюда же.';
  s += '\n\n<b>Открывай лобби — соперник уже ждёт.</b>';
  return s;
}
function roomText(l, code) {
  return '🔑 <b>Код комнаты готов</b>\n\n' +
    '🗺 Карта: <b>' + esc(l.selected_map || '—') + '</b>\n' +
    '🔑 Код: <code>' + esc(code) + '</code>\n\n' +
    'Скопируй код и вставь его в Placeholder Shooter, чтобы зайти в комнату.';
}
function resultText(l, m, meta) {
  const win = m.result === 'win';
  const d = parseInt(m.elo_change) || 0;
  return (win ? '🏆 <b>ПОБЕДА!</b>' : '💀 <b>Поражение</b>') + '\n\n' +
    '⚔️ ' + (LEAGUE_NAME[m.league] || m.league || '1v1') + ' · 🗺 ' + esc(m.map || l.selected_map || '—') + '\n' +
    '👤 vs <b>' + esc(m.opponent || '—') + '</b>\n' +
    '📈 ELO: <b>' + (d > 0 ? '+' : '') + d + '</b> · 🪙 PHC: <b>+' + (win ? 20 : 2) + '</b>\n' +
    '🎯 K/D отчёт: ' + (m.stats_status === 'pending' ? 'не заполнен — открой профиль' : m.kills + '/' + m.deaths) + '\n\n' +
    'Сейчас: <b>' + ((meta && meta.elo) || '—') + ' ELO</b> · ' + lvlTag(meta && meta.elo) + '\n' +
    (win ? 'Так держать — следующий соперник уже ищется.' : 'Реванш? Жми «Играть» и найди нового.');
}

async function deliver(userId, text, kb, lobbyId, kind) {
  const res = await tg('sendMessage', { chat_id: String(userId), text, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: kb });
  if (!res) { await unclaim(lobbyId, userId, kind); return false; }
  await sleep(70);
  return true;
}

let notifyBusy = false;
async function notifierTick() {
  if (notifyBusy) return;
  notifyBusy = true;
  try {
    const since = new Date(Date.now() - 3 * 3600 * 1000).toISOString();
    const { data: lobbies, error } = await sb(
      'lobbies?select=*&or=(created_at.gte.' + since + ',updated_at.gte.' + since + ')&order=updated_at.desc.nullslast&limit=40',
      { quiet: true }
    );
    if (error || !lobbies || !lobbies.length) { notifyBusy = false; return; }

    for (const l of lobbies) {
      if (l.status === 'cancelled') continue;
      const A = l.team_a || [], B = l.team_b || [];
      const all = A.map(p => ({ ...p, side: 'a' })).concat(B.map(p => ({ ...p, side: 'b' })));
      if (!all.length) continue;
      const ids = all.map(p => String(p.id));
      const metas = await userMeta(ids);
      all.forEach((p, i) => { p._meta = metas[i]; });

      /* 1) МАТЧ НАЙДЕН */
      if ((l.status === 'veto' || l.status === 'playing' || l.status === 'completed') && ageMin(l.created_at) <= 20) {
        for (const p of all) {
          if (p._meta.notify === false) continue;
          if (!(await claim(l.id, p.id, 'found'))) continue;
          const mates   = all.filter(x => x.side === p.side && String(x.id) !== String(p.id));
          const enemies = all.filter(x => x.side !== p.side);
          await deliver(p.id, foundText(l, p, p.side, mates, enemies), LOBBY_KB, l.id, 'found');
        }
      }

      /* 2) КОД КОМНАТЫ */
      const code = (l.server_data || '').trim();
      if (l.status === 'playing' && code && ageMin(l.updated_at || l.created_at) <= 60) {
        const capA = A[0] ? String(A[0].id) : null;
        for (const p of all) {
          if (String(p.id) === capA) continue;
          if (p._meta.notify === false) continue;
          if (!(await claim(l.id, p.id, 'room'))) continue;
          await deliver(p.id, roomText(l, code), { inline_keyboard: [
            [{ text: '📋 Открыть лобби', web_app: { url: WEBAPP_URL } }],
            [{ text: '🔕 Не присылать', callback_data: 'notify_off' }]
          ]}, l.id, 'room');
        }
      }

      /* 3) РЕЗУЛЬТАТ */
      if (l.status === 'completed' && ageMin(l.updated_at || l.created_at) <= 120) {
        const { data: ms } = await sb('matches?lobby_id=eq.' + l.id + '&select=*', { quiet: true });
        for (const m of (ms || [])) {
          const p = all.find(x => String(x.id) === String(m.user_id));
          if (!p || p._meta.notify === false) continue;
          if (!(await claim(l.id, m.user_id, 'result'))) continue;
          await deliver(m.user_id, resultText(l, m, p._meta), { inline_keyboard: [
            [{ text: '🎮 Играть снова', web_app: { url: WEBAPP_URL } }],
            [{ text: '🏆 Ладдер', callback_data: 'top' }, { text: '👤 Профиль', callback_data: 'profile' }]
          ]}, l.id, 'result');
        }
      }
    }
  } catch (e) {
    console.error('notifier:', e.message);
  }
  notifyBusy = false;
}

/* ---------- обработчики ---------- */
async function handleMessage(msg) {
  const text = (msg.text || '').trim();
  const tgu = msg.from || {};
  if (!tgu.id) return;

  if (text.startsWith('/start')) {
    const payload = text.split(' ')[1] || '';
    const { row, isNew } = await ensureUser(tgu);
    let granted = false;
    if (isNew) granted = await applyReferral(row, payload, tgu);
    await sendWelcome(msg.chat.id, tgu, granted);
    return;
  }
  if (text.startsWith('/play') || text.toLowerCase() === 'играть') {
    await tg('sendMessage', { chat_id: msg.chat.id, text: '⚔️ Матчмейкинг открыт. Как только соперник найдётся — я напишу тебе здесь 👇', reply_markup: PLAY_KB });
    return;
  }
  if (text.startsWith('/notify')) {
    await ensureUser(tgu);
    const arg = text.split(' ')[1];
    if (arg === 'on' || arg === 'off') {
      const on = await setNotify(String(tgu.id), arg === 'on');
      await tg('sendMessage', { chat_id: msg.chat.id, parse_mode: 'HTML', text: on === null ? '⚠️ Не удалось сохранить. Выполни SQL-миграцию (колонка notify_matches).' : (on ? '🔔 Уведомления о матче <b>включены</b>.' : '🔕 Уведомления о матче <b>выключены</b>.'), reply_markup: PLAY_KB });
    } else {
      await sendNotifyScreen(msg.chat.id, String(tgu.id));
    }
    return;
  }
  if (text.startsWith('/top'))     { await sendTop(msg.chat.id); return; }
  if (text.startsWith('/profile')) { await sendProfile(msg.chat.id, tgu); return; }
  if (text.startsWith('/help') || text.startsWith('/rules')) {
    await tg('sendMessage', { chat_id: msg.chat.id, text: RULES_TEXT, parse_mode: 'HTML', reply_markup: PLAY_KB }); return;
  }
  if (text.startsWith('/')) {
    await tg('sendMessage', { chat_id: msg.chat.id, parse_mode: 'HTML',
      text: '👋 Я — бот лиги <b>PLACEHOLDER HUB</b>.\n\nКоманды:\n/play — матчмейкинг\n/top — топ сезона\n/profile — профиль и реферальная ссылка\n/notify — уведомления о найденном матче\n/help — правила',
      reply_markup: MAIN_KB });
  }
}
async function handleCallback(cq) {
  const chatId = cq.message && cq.message.chat.id;
  const tgu = cq.from || {};
  await tg('answerCallbackQuery', { callback_query_id: cq.id });
  if (!chatId || !tgu.id) return;
  const uid = String(tgu.id);
  switch (cq.data) {
    case 'top':     await sendTop(chatId); break;
    case 'profile': await sendProfile(chatId, tgu); break;
    case 'cases':   await tg('sendMessage', { chat_id: chatId, text: CASES_TEXT, parse_mode: 'HTML', reply_markup: PLAY_KB }); break;
    case 'rules':   await tg('sendMessage', { chat_id: chatId, text: RULES_TEXT, parse_mode: 'HTML', reply_markup: PLAY_KB }); break;
    case 'menu':    await sendWelcome(chatId, tgu, false); break;
    case 'notify':  await ensureUser(tgu); await sendNotifyScreen(chatId, uid); break;
    case 'notify_on':
    case 'notify_off': {
      await ensureUser(tgu);
      const on = await setNotify(uid, cq.data === 'notify_on');
      await tg('sendMessage', { chat_id: chatId, parse_mode: 'HTML',
        text: on === null ? '⚠️ Не удалось сохранить настройку.' : (on ? '🔔 Уведомления <b>включены</b> — напишу, как найдётся соперник.' : '🔕 Уведомления <b>выключены</b>. Включить: /notify on'),
        reply_markup: PLAY_KB });
      break;
    }
  }
}

/* ---------- профиль бота ---------- */
async function setupBot() {
  await tg('deleteWebhook', { drop_pending_updates: false });
  await tg('setMyName', { name: 'PLACEHOLDER HUB' });
  await tg('setMyShortDescription', { short_description: 'Лига Placeholder Shooter: ELO, кейсы, команды. Напишу, когда найдётся матч.' });
  await tg('setMyDescription', { description: '⚔️ PLACEHOLDER HUB — лига по Placeholder Shooter.\n\n📈 ELO и уровни FACEIT 1–10\n🔔 Бот пишет, когда тебе нашло игру, присылает код комнаты и результат\n🎁 Кейсы за победы\n👥 Пати и команды для турниров\n\nЖми «играть» и находи матч.' });
  await tg('setMyCommands', { commands: [
    { command: 'start',   description: 'Приветствие и меню' },
    { command: 'play',    description: 'Открыть матчмейкинг' },
    { command: 'notify',  description: 'Уведомления о найденном матче' },
    { command: 'top',     description: 'Топ сезона' },
    { command: 'profile', description: 'Профиль и реферальная ссылка' },
    { command: 'help',    description: 'Правила лиги' }
  ]});
  await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'играть', web_app: { url: WEBAPP_URL } } });
}

/* ---------- запуск ---------- */
(async function main() {
  if (!BOT_TOKEN) { console.error('BOT_TOKEN не задан. Railway → Variables → BOT_TOKEN'); process.exit(1); }
  await setupBot();

  const probe = await sb('match_notifications?select=lobby_id&limit=1', { quiet: true });
  ledgerAvailable = !probe.error;
  console.log('PLACEHOLDER HUB bot started');
  console.log('webapp: ' + WEBAPP_URL);
  console.log('match notifications: ' + (ledgerAvailable ? 'ON (журнал доставки активен)' : 'ON (память — выполни SQL-миграцию)') + ' · опрос каждые ' + NOTIFY_POLL_MS + ' мс');

  notifierTick();
  setInterval(notifierTick, NOTIFY_POLL_MS);

  let offset = 0;
  for (;;) {
    const updates = await tg('getUpdates', { offset, timeout: 25, allowed_updates: ['message', 'callback_query'] });
    if (!updates) { await sleep(1800); continue; }
    for (const u of updates) {
      offset = u.update_id + 1;
      try {
        if (u.message) await handleMessage(u.message);
        else if (u.callback_query) await handleCallback(u.callback_query);
      } catch (e) { console.error('update error:', e.message); }
    }
  }
})();
