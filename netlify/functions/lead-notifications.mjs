function clean(value, maxLength) {
  return String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export default {
  async formSubmitted(event) {
    const data = event.data || {};
    if (data['form-name'] !== 'lead') return;

    const name = clean(data.name, 100);
    const phone = clean(data.phone, 40);
    if (name.length < 2 || !/^[+\d\s().-]{7,40}$/.test(phone) || phone.replace(/\D/g, '').length < 7) {
      throw new Error('Verified lead submission had invalid name or phone fields.');
    }

    const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
    if (!token || !chatId) {
      throw new Error('Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Netlify environment variables.');
    }

    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: `Новая заявка с сайта СтройКонтур\n\nИмя: ${name}\nТелефон: ${phone}`
      }),
      signal: AbortSignal.timeout(10_000)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error('Telegram did not accept the lead notification.');
  }
};
