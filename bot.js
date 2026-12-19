'use strict';
const BOT_TOKEN = process.env.BOT_TOKEN;
const WEBAPP_URL = process.env.WEBAPP_URL || 'https://brawlstars123123lox-sudo.github.io/ph-faceit/';
const SUPABASE_URL = 'https://vvcuavhctpuptglhhgiw.supabase.co';
const SUPABASE_KEY = 'sb_publishable_vPRamWAipTJ1QB8vzsTB_w_CK1v07fv';
const SUPPORT_URL = 'https://t.me/placeholderhub_support';
const BOT_USERNAME = 'ph_faceit_bot';

async function tg(method, payload) {
  const r = await fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/' + method, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {})
  });
  const j = await r.json().catch(() => null);
  if (!j || !j.ok) { console.error('TG ' + method + ':', j && j.description); return null; }
  return j.result;
}
async function sb(path, opts = {}) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/' + path, {
    method: opts.method || 'GET',
    headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json', Prefer: opts.prefer || 'return=representation' },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  if (!r.ok) { console.error('SB ' + path + ':', r.status, await r.text().catch(() => '')); return null; }
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const phc = n => (parseFloat(n) || 0).toFixed(2);
const kd = (k, d) => d > 0 ? (k / d).toFixed(2) : (k > 0 ? k.toFixed(2) : '0.00');
function levelOf(elo) {
  elo = parseInt(elo) || 0;
  const T = [[100,500,1],[501,750,2],[751,900,3],[901,1050,4],[1051,1200,5],[1201,1350,6],[1351,1530,7],[1531,1750,8],[1751,2000,9],[2001,Infinity,10]];
  for (const [a,b,n] of T) if (elo >= a && elo <= b) return n;
  return elo < 100 ? 1 : 10;
}
const lvlDot = n => n <= 1 ? '⚪' : n <= 3 ? '🟢' : n <= 5 ? '🟡' : n <= 7 ? '🟠' : '🔴';
const genParty = () => 'PH-' + (1000 + Math.floor(Math.random() * 9000));
const nameOf = u => u.username ? '@' + u.username : (u.first_name || 'Игрок');

const MAIN_KB = { inline_keyboard: [
  [{ text: '🎮 ИГРАТЬ', web_app: { url: WEBAPP_URL } }],
  [{ text: '🏆 Ладдер', callback_data: 'top' }, { text: '👤 Профиль', callback_data: 'profile' }],
  [{ text: '🎁 Кейсы', callback_data: 'cases' }, { text: '📖 Правила', callback_data: 'rules' }],
  [{ text: '🛟 Поддержка', url: SUPPORT_URL }]
]};
const PLAY_KB = { inline_keyboard: [[{ text: '🎮 ИГРАТЬ', web_app: { url: WEBAPP_URL } }], [{ text: '« Меню', callback_data: 'menu' }]] };

function welcomeText(u, granted) {
  return '👋 Привет, <b>' + esc(u.first_name || nameOf(u)) + '</b>!\n\n' +
    '<b>PLACEHOLDER HUB</b> — рейтинговая лига по <b>Placeholder Shooter</b>.\n' +
    'Честный матчмейкинг, уровни FACEIT и кейсы за победы.\n\n' +
    '⚔️ <b>Лиги:</b> 1v1 Дуэль · 2v2 Союзники · 5v5 ММ\n' +
    '🖥 <b>Дивизионы:</b> ПК · Телефон · Кроссплей\n' +
    '📈 <b>Старт:</b> 1000 ELO · уровень 4 🟡\n' +
    '🎁 <b>3 победы = 1 кейс</b> · скины, рамки, баннеры, PHC\n' +
    '🪙 <b>PHC</b> — магазин рамок и баннеров профиля\n' +
    '👥 <b>Пати до 5</b> — зови друзей по коду\n\n' +
    (granted ? '🎉 Тебя пригласил друг — он получил <b>+10.00 PHC</b>.\n\n' : '') +
    'Жми «ИГРАТЬ» и найди первый матч 👇';
}
const RULES_TEXT =
  '📖 <b>Правила лиги</b>\n\n<b>Уровни и ELO</b>\n' +
  '⚪ 1 · 100–500\n🟢 2 · 501–750\n🟢 3 · 751–900\n🟡 4 · 901–1050\n🟡 5 · 1051–1200\n' +
  '🟠 6 · 1201–1350\n🟠 7 · 1351–1530\n🔴 8 · 1531–1750\n🔴 9 · 1751–2000\n🔴 10 · 2001+\n\n' +
  '<b>Матч</b>\n· Победа +25 ELO / +20 PHC, поражение −15 ELO / +2 PHC\n' +
  '· Вето карт: капитан A банит, вторая карта играется\n' +
  '· Капитан A создаёт закрытый сервер и вставляет IP/пароль\n' +
  '· Результат засчитывается, когда оба отметили и ответы совпали\n' +
  '· После матча укажи K/D — расхождение уходит админу\n\n' +
  '<b>Честная игра</b>\n· Читы, подставные матчи и накрутка K/D → бан\n' +
  '· Спор по матчу открывай кнопкой «Спор» — админ решит\n\nУдачи в лиге! 🏆';
const CASES_TEXT =
  '🎁 <b>Кейс дропа</b>\n\n· <b>3 победы</b> = 1 кейс\n· Кейс можно купить за <b>150 PHC</b>\n' +
  '· Премиум даёт <b>+10%</b> к шансу редкого дропа\n\n<b>Шансы:</b>\n' +
  '⚪ Обычный 44% · 🟢 Необычный 26% · 🔵 Редкий 15%\n' +
  '🩷 Эпический 8% · 🟡 Легендарный 5% · 🔴 Мифический 2%\n\n' +
  'Внутри: PHC, скины, рамки аватара, баннеры профиля и цвета ника.\nДропы падают в инвентарь — надевай или продавай за PHC.';

async function ensureUser(tgu) {
  const id = String(tgu.id);
  const found = await sb('users?id=eq.' + id + '&select=*');
  if (found && found.length) return { row: found[0], isNew: false };
  const row = { id, username: nameOf(tgu), first_name: tgu.first_name || null,
    elo: 1000, balance: 0, wins: 0, losses: 0, matches: 0, kills: 0, deaths: 0, streak: 0,
    platform: 'pc', premium: false, is_banned: false, party_code: genParty(),
    inventory: [], friends: [], cases: 1, case_progress: 0, drops: [], referrals: 0 };
  const ins = await sb('users', { method: 'POST', body: row });
  return { row: (ins && ins[0]) || row, isNew: true };
}
async function applyReferral(newUser, payload, tgu) {
  if (!payload || !payload.startsWith('ref_')) return false;
  const refId = payload.slice(4);
  if (!/^\d+$/.test(refId) || refId === String(tgu.id)) return false;
  const ref = await sb('users?id=eq.' + refId + '&select=id,balance,referrals');
  if (!ref || !ref.length) return false;
  await sb('users?id=eq.' + refId, { method: 'PATCH', body: { balance: (parseFloat(ref[0].balance) || 0) + 10, referrals: (ref[0].referrals || 0) + 1 } });
  await sb('users?id=eq.' + newUser.id, { method: 'PATCH', body: { referred_by: refId } });
  tg('sendMessage', { chat_id: refId,
    text: '🎁 <b>' + esc(nameOf(tgu)) + '</b> присоединился по твоей ссылке!\nТебе начислено <b>+10.00 PHC</b> 🪙',
    parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '🎮 ИГРАТЬ', web_app: { url: WEBAPP_URL } }]] } }).catch(() => {});
  return true;
}
async function sendWelcome(chatId, tgu, granted) {
  await tg('sendMessage', { chat_id: chatId, text: welcomeText(tgu, granted), parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: MAIN_KB });
}
async function sendTop(chatId) {
  const rows = await sb('users?is_banned=eq.false&select=username,first_name,elo&order=elo.desc&limit=10');
  let body = '🏆 <b>Топ сезона</b>\n\n';
  if (!rows || !rows.length) body += 'Пока пусто — стань первым!';
  else rows.forEach((r, i) => {
    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '▪️';
    const n = levelOf(r.elo);
    body += medal + ' <b>' + esc(r.username || ('@' + (r.first_name || 'Игрок'))) + '</b> — ' + (r.elo || 0) + ' ELO · ур.' + n + ' ' + lvlDot(n) + '\n';
  });
  body += '\nПолный ладдер и фильтры по уровням — в приложении.';
  await tg('sendMessage', { chat_id: chatId, text: body, parse_mode: 'HTML', reply_markup: PLAY_KB });
}
async function sendProfile(chatId, tgu) {
  const { row: u } = await ensureUser(tgu);
  const n = levelOf(u.elo);
  const wr = u.matches ? Math.round((u.wins || 0) / u.matches * 100) : 0;
  const body = '👤 <b>' + esc(u.username || nameOf(tgu)) + '</b> ' + (u.premium ? '★ PRO' : '') + '\n\n' +
    lvlDot(n) + ' Уровень <b>' + n + '</b> · <b>' + (u.elo || 0) + ' ELO</b>\n' +
    '⚔️ Матчей: <b>' + (u.matches || 0) + '</b> · W/R: <b>' + wr + '%</b>\n' +
    '🎯 K/D: <b>' + kd(u.kills || 0, u.deaths || 0) + '</b> · серия: <b>' + (u.streak || 0) + '</b>\n' +
    '🪙 Баланс: <b>' + phc(u.balance) + ' PHC</b> · 🎁 кейсов: <b>' + (u.cases || 0) + '</b>\n' +
    '👥 Пати: <code>' + esc(u.party_code || '—') + '</code>\n' +
    '🤝 Приглашено друзей: <b>' + (u.referrals || 0) + '</b>\n\n' +
    '🔗 Твоя реферальная ссылка (+10 PHC за друга):\n<code>https://t.me/' + BOT_USERNAME + '?start=ref_' + u.id + '</code>';
  await tg('sendMessage', { chat_id: chatId, text: body, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: PLAY_KB });
}
async function handleMessage(msg) {
  const text = (msg.text || '').trim();
  const tgu = msg.from || {};
  if (text.startsWith('/start')) {
    const payload = text.split(' ')[1] || '';
    const { row, isNew } = await ensureUser(tgu);
    let granted = false;
    if (isNew) granted = await applyReferral(row, payload, tgu);
    await sendWelcome(msg.chat.id, tgu, granted); return;
  }
  if (text.startsWith('/play') || text.toLowerCase() === 'играть') {
    await tg('sendMessage', { chat_id: msg.chat.id, text: '⚔️ Матчмейкинг открыт. Жми кнопку и находи соперника 👇', reply_markup: PLAY_KB }); return;
  }
  if (text.startsWith('/top')) { await sendTop(msg.chat.id); return; }
  if (text.startsWith('/profile')) { await sendProfile(msg.chat.id, tgu); return; }
  if (text.startsWith('/help') || text.startsWith('/rules')) {
    await tg('sendMessage', { chat_id: msg.chat.id, text: RULES_TEXT, parse_mode: 'HTML', reply_markup: PLAY_KB }); return;
  }
  if (text.startsWith('/')) {
    await tg('sendMessage', { chat_id: msg.chat.id, text: '👋 Я — бот лиги <b>PLACEHOLDER HUB</b>. Команды: /play /top /profile /help', parse_mode: 'HTML', reply_markup: MAIN_KB });
  }
}
async function handleCallback(cq) {
  const chatId = cq.message && cq.message.chat.id;
  const tgu = cq.from || {};
  await tg('answerCallbackQuery', { callback_query_id: cq.id });
  if (!chatId) return;
  if (cq.data === 'top') await sendTop(chatId);
  else if (cq.data === 'profile') await sendProfile(chatId, tgu);
  else if (cq.data === 'cases') await tg('sendMessage', { chat_id: chatId, text: CASES_TEXT, parse_mode: 'HTML', reply_markup: PLAY_KB });
  else if (cq.data === 'rules') await tg('sendMessage', { chat_id: chatId, text: RULES_TEXT, parse_mode: 'HTML', reply_markup: PLAY_KB });
  else if (cq.data === 'menu') await sendWelcome(chatId, tgu, false);
}
async function setupBot() {
  await tg('deleteWebhook', {});
  await tg('setMyName', { name: 'PLACEHOLDER HUB' });
  await tg('setMyShortDescription', { short_description: 'Рейтинговая лига Placeholder Shooter: ELO, кейсы, пати 5v5.' });
  await tg('setMyCommands', { commands: [
    { command: 'start', description: 'Приветствие и меню' },
    { command: 'play', description: 'Открыть матчмейкинг' },
    { command: 'top', description: 'Топ сезона' },
    { command: 'profile', description: 'Профиль и реферальная ссылка' },
    { command: 'help', description: 'Правила лиги' }
  ]});
  await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'играть', web_app: { url: WEBAPP_URL } } });
}
(async function main() {
  if (!BOT_TOKEN) { console.error('BOT_TOKEN не задан'); process.exit(1); }
  await setupBot();
  console.log('PLACEHOLDER HUB bot started · webapp: ' + WEBAPP_URL);
  let offset = 0;
  for (;;) {
    try {
      const updates = await tg('getUpdates', { offset, timeout: 25, allowed_updates: ['message', 'callback_query'] });
      if (!updates) { await new Promise(r => setTimeout(r, 2000)); continue; }
      for (const u of updates) {
        offset = u.update_id + 1;
        try {
          if (u.message) await handleMessage(u.message);
          else if (u.callback_query) await handleCallback(u.callback_query);
        } catch (e) { console.error('update error:', e.message); }
      }
    } catch (e) { console.error('poll error:', e.message); await new Promise(r => setTimeout(r, 2500)); }
  }
})();
