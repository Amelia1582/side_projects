// AI 整理函式：把前端組好的提示詞轉給 AI，再把結果傳回去。
//
// 為什麼不讓瀏覽器直接呼叫 AI？因為 AI 的金鑰一旦放進前端，任何訪客都看得到。
// 金鑰放在 Supabase 後台 Edge Functions > Secrets：
//   AI_API_KEY   必填
//   AI_BASE_URL  選填，預設 Groq。任何「OpenAI 相容」的服務都可以（Ollama、vLLM…）
//   AI_MODEL     選填，預設 openai/gpt-oss-120b（開源權重模型）

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

// 用呼叫者自己的登入憑證去問資料庫「我是擁有者嗎？」，不是就擋下
async function callerIsOwner(req: Request): Promise<boolean> {
  const authorization = req.headers.get("Authorization");
  const apikey = req.headers.get("apikey");
  if (!authorization || !apikey) return false;
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/is_owner`, {
    method: "POST",
    headers: { Authorization: authorization, apikey, "Content-Type": "application/json" },
    body: "{}",
  });
  return res.ok && (await res.json()) === true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "只接受 POST" });

  try {
    if (!(await callerIsOwner(req))) return reply(403, { error: "只有網站擁有者可以使用 AI 整理" });

    const { system, prompt } = await req.json().catch(() => ({}));
    if (typeof system !== "string" || typeof prompt !== "string" || !prompt.trim()) {
      return reply(400, { error: "缺少要整理的內容" });
    }
    if (system.length + prompt.length > 60000) {
      return reply(413, { error: "內容太長，請縮短期間後再試" });
    }

    const key = Deno.env.get("AI_API_KEY");
    if (!key) return reply(503, { error: "尚未設定 AI_API_KEY，請先用「基本整理」或「複製提示詞」" });

    const base = (Deno.env.get("AI_BASE_URL") ?? "https://api.groq.com/openai/v1").replace(/\/+$/, "");
    const model = Deno.env.get("AI_MODEL") ?? "openai/gpt-oss-120b";
    const ai = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: 3000,
        ...(model.includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
      }),
    });

    if (!ai.ok) {
      console.error("AI error", ai.status, (await ai.text()).slice(0, 500));
      if (ai.status === 429) return reply(429, { error: "AI 免費額度暫時用完，請等一分鐘再試，或縮短期間" });
      if (ai.status === 413) return reply(413, { error: "內容超過 AI 單次上限，請縮短期間後再試" });
      if (ai.status === 401) return reply(502, { error: "AI_API_KEY 無效，請到 Supabase 後台更新" });
      return reply(502, { error: `AI 服務回應錯誤（${ai.status}），請稍後再試` });
    }

    const data = await ai.json();
    const choice = data?.choices?.[0];
    const text = choice?.message?.content?.trim();
    if (!text) return reply(502, { error: "AI 沒有回傳內容，請再試一次" });
    return reply(200, { text, truncated: choice.finish_reason === "length" });
  } catch (err) {
    console.error(err);
    return reply(500, { error: "整理時發生錯誤，請稍後再試" });
  }
});
