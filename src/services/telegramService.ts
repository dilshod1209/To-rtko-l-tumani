import { User, Building } from '../types';

/**
 * Sends a Telegram notification to the designated tenant chat group
 * when an employee exits a geofenced building.
 */
export async function sendTelegramNotification(
  user: User,
  building: Building,
  botToken: string,
  chatId: string
) {
  if (!botToken || !chatId) {
    console.warn(`[TelegramService] Missing token or chatId. Cannot send notification for ${user.name}`);
    return;
  }

  // Escape special markdown characters just in case, though standard letters are fine
  const systemTime = new Date().toLocaleString('uz-UZ', { timeZone: 'Asia/Tashkent' });

  const message = `🚨 *Ogohlantirish! Xodim hududni tark etdi*

👤 *Xodim:* ${user.name}
🏢 *Obyekt:* ${building.name}
🕒 *Vaqt:* ${systemTime}`;

  const url = `https://api.telegram.org/bot${botToken}/sendMessage`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'Markdown',
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.warn(`[TelegramService] Telegram API warning (${response.status}): ${errText}. Please check if your Telegram Bot Token and Chat ID are valid.`);
    } else {
      console.log(`[TelegramService] Alert successfully sent for ${user.name}`);
    }
  } catch (error) {
    console.error(`[TelegramService] Network error:`, error);
  }
}
