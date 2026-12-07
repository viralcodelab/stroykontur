function clean(value, maxLength) {
  return String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export default {
  async formSubmitted(event) {
    const data = event.data || {};
    const formName = clean(data['form-name'] || data.form_name || data.formName, 100);
    console.log('Verified form submission received.', {
      formName: formName || '(not included in event data)',
      fieldNames: Object.keys(data)
    });
    // Netlify may omit its hidden form-name field from verified event data.
    // This site currently has one lead form, so only skip an explicit other name.
    if (formName && formName !== 'lead') return;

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
    console.log('Sending Telegram notification.', {
      tokenConfigured: true,
      chatIdConfigured: true
    });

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
    if (!response.ok || !result.ok) {
      const errorCode = Number.isInteger(result.error_code) ? result.error_code : response.status;
      const reason = clean(result.description || `HTTP ${response.status}`, 180);
      throw new Error(`Telegram API rejected the notification (${errorCode}): ${reason}`);
    }
    console.log('Telegram accepted the lead notification.');
  }
};
