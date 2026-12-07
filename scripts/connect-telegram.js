import { setTimeout as delay } from 'node:timers/promises';

const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
if (!token) {
  console.error('Добавьте TELEGRAM_BOT_TOKEN в .env и запустите команду ещё раз.');
  process.exit(1);
}

const api = `https://api.telegram.org/bot${token}`;
const webhookResponse = await fetch(`${api}/getWebhookInfo`);
const webhookData = await webhookResponse.json();
if (!webhookData.ok) {
  console.error('Telegram не принял токен. Проверьте TELEGRAM_BOT_TOKEN в .env.');
  process.exit(1);
}
if (webhookData.result?.url) {
  console.error('У бота уже настроен webhook. Сначала отключите его в BotFather или настройках хостинга.');
  process.exit(1);
}

console.log('Откройте ссылку на нового бота, нажмите Start и отправьте /start. Ожидаю сообщение…');
let offset;
while (true) {
  try {
    const url = new URL(`${api}/getUpdates`);
    url.searchParams.set('timeout', '25');
    url.searchParams.set('allowed_updates', JSON.stringify(['message']));
    if (offset !== undefined) url.searchParams.set('offset', String(offset));
    const response = await fetch(url, { signal: AbortSignal.timeout(32_000) });
    const payload = await response.json();
    if (!payload.ok) throw new Error(payload.description || 'Не удалось прочитать обновления.');
    for (const update of payload.result || []) {
      offset = update.update_id + 1;
      const message = update.message;
      if (message?.text?.trim().startsWith('/start') && message.chat?.type === 'private') {
        console.log('\nПолучен chat ID для личного чата с ботом.');
        console.log(`TELEGRAM_CHAT_ID=${message.chat.id}`);
        console.log('Скопируйте строку выше в .env. Не публикуйте токен бота.');
        process.exit(0);
      }
    }
  } catch (error) {
    if (error.name !== 'TimeoutError' && error.name !== 'AbortError') {
      console.error(`Ошибка Telegram: ${error.message}`);
      await delay(3000);
    }
  }
}
