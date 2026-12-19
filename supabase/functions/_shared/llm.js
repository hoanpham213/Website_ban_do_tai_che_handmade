// Lớp trung gian gọi mô hình ngôn ngữ (LLM). Hiện hỗ trợ Google Gemini (REST generateContent).
// Đổi nhà cung cấp chỉ cần sửa file này, giữ nguyên hợp đồng của chat().
//
// Biến môi trường (đặt ở Supabase Dashboard > Edge Functions > Secrets, KHÔNG đưa vào frontend):
//   LLM_PROVIDER  – 'gemini'
//   LLM_API_KEY   – khóa API lấy từ Google AI Studio
//   LLM_MODEL     – tên model, bỏ trống thì dùng DEFAULT_MODEL
//
// Hợp đồng của chat():
//   input:  { system, messages, tools }
//     messages: { role: 'user' | 'assistant', content }
//             | { role: 'assistant', toolCall }            (lượt AI yêu cầu gọi hàm, lấy nguyên từ kết quả chat())
//             | { role: 'tool', toolName, toolCallId, content }
//   output: { type: 'text', text }
//         | { type: 'tool_call', calls: [{ id, name, args }], raw }

export class LlmNotConfiguredError extends Error {}

// gemini-2.5-flash không còn cấp cho tài khoản mới (Google trả 404) -> dùng model Google đề xuất
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const TIMEOUT_MS = 15000;
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

export async function chat({ system, messages, tools }) {
  const provider = (Deno.env.get('LLM_PROVIDER') ?? '').trim().toLowerCase();
  const apiKey = Deno.env.get('LLM_API_KEY');
  if (!provider || !apiKey) throw new LlmNotConfiguredError('LLM_NOT_CONFIGURED');
  if (provider !== 'gemini') throw new LlmNotConfiguredError(`LLM_PROVIDER_NOT_SUPPORTED:${provider}`);

  const model = Deno.env.get('LLM_MODEL')?.trim() || DEFAULT_MODEL;
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: toGeminiContents(messages),
    tools: [{ functionDeclarations: tools.map(toGeminiFunction) }],
    // Model 2.5 / 3 có bước "suy nghĩ" tính chung vào maxOutputTokens -> để dư, tránh câu trả lời bị cắt rỗng
    generationConfig: { temperature: 0.3, maxOutputTokens: 2048 },
  };

  // Khóa gửi qua header (không nằm trong URL nên không lọt vào log truy cập)
  const response = await fetch(`${GEMINI_URL}/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    // Chỉ ghi mã lỗi + thông báo ngắn của Google, không ghi khóa hay nội dung chat
    const detail = await response.json().catch(() => null);
    throw new Error(`GEMINI_${response.status}: ${detail?.error?.status ?? ''} ${detail?.error?.message?.slice(0, 200) ?? ''}`);
  }

  const data = await response.json();
  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  const calls = parts
    .filter((part) => part.functionCall)
    .map((part) => ({ id: part.functionCall.id ?? null, name: part.functionCall.name, args: part.functionCall.args ?? {} }));
  if (calls.length > 0) return { type: 'tool_call', calls, raw: parts };

  const text = parts.filter((part) => part.text && !part.thought).map((part) => part.text).join('').trim();
  if (!text) throw new Error(`GEMINI_EMPTY_REPLY: ${data?.candidates?.[0]?.finishReason ?? data?.promptFeedback?.blockReason ?? 'UNKNOWN'}`);
  return { type: 'text', text };
}

// Gemini cần: lượt AI gọi hàm (gửi lại NGUYÊN các part, kể cả thoughtSignature)
// rồi đến lượt 'user' chứa functionResponse. Các functionResponse liền nhau gộp vào một lượt.
function toGeminiContents(messages) {
  const contents = [];
  for (const message of messages) {
    if (message.toolCall) {
      contents.push({ role: 'model', parts: message.toolCall.raw });
    } else if (message.role === 'tool') {
      const part = {
        functionResponse: {
          name: message.toolName,
          response: { result: parseJson(message.content) },
          ...(message.toolCallId ? { id: message.toolCallId } : {}),
        },
      };
      const last = contents[contents.length - 1];
      if (last?.role === 'user' && last.parts.every((p) => p.functionResponse)) last.parts.push(part);
      else contents.push({ role: 'user', parts: [part] });
    } else {
      contents.push({ role: message.role === 'assistant' ? 'model' : 'user', parts: [{ text: message.content }] });
    }
  }
  return contents;
}

// Gemini không nhận object có properties rỗng -> hàm không có tham số thì bỏ hẳn `parameters`
function toGeminiFunction({ name, description, parameters }) {
  const hasParams = parameters && Object.keys(parameters.properties ?? {}).length > 0;
  return hasParams ? { name, description, parameters } : { name, description };
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
