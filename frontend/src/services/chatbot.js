// Gửi tin nhắn tới Edge Function chatbot. API key của LLM nằm ở server, không ở đây.
import { invokeFunction } from './functions.js';
import { CHAT_MAX_LENGTH } from '../config/constants.js';

export async function sendChatMessage(message, conversationId = null) {
  const text = message.trim();
  if (!text || text.length > CHAT_MAX_LENGTH) throw new Error('INVALID_MESSAGE');
  return invokeFunction('chatbot', { message: text, conversationId }); // { reply, conversationId, fallback }
}
