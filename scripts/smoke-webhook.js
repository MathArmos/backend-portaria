// Local smoke helper for M2-T7: signs a mocked WhatsApp webhook payload with
// META_APP_SECRET (from .env) and POSTs it to the local API at POST /webhook.
// The HMAC is computed over the EXACT bytes that are sent as the request body,
// matching the server's express.json `verify` raw-body capture.
//
// Usage:
//   node scripts/smoke-webhook.js
//   node scripts/smoke-webhook.js "554490000001" "Quero registrar a visita do João Silva amanhã"
//
// Defaults: from = 554490000001 (Matheus Ramos / Residencial Exemplo seed resident).

require("dotenv/config");
const crypto = require("crypto");

const FROM = process.argv[2] || "554490000001";
const TEXT =
  process.argv[3] ||
  "Olá, quero registrar uma visita do João Silva para amanhã às 15h";
const URL = process.env.SMOKE_WEBHOOK_URL || "http://localhost:3000/webhook";

const secret = process.env.META_APP_SECRET;
if (!secret) {
  console.error("META_APP_SECRET não está no .env — impossível assinar.");
  process.exit(1);
}

const payload = {
  object: "whatsapp_business_account",
  entry: [
    {
      id: "0",
      changes: [
        {
          value: {
            messaging_product: "whatsapp",
            metadata: {
              display_phone_number: "15550000000",
              phone_number_id: "000000000000000",
            },
            contacts: [{ profile: { name: "Matheus" }, wa_id: FROM }],
            messages: [
              {
                from: FROM,
                id: "wamid.smoke" + Date.now(),
                timestamp: String(Math.floor(Date.now() / 1000)),
                text: { body: TEXT },
                type: "text",
              },
            ],
          },
          field: "messages",
        },
      ],
    },
  ],
};

// Serialize ONCE; sign and send these exact bytes.
const raw = JSON.stringify(payload);
const signature =
  "sha256=" + crypto.createHmac("sha256", secret).update(raw).digest("hex");

(async () => {
  console.log(`POST ${URL}  from=${FROM}`);
  console.log(`text: ${TEXT}`);
  try {
    const res = await fetch(URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-hub-signature-256": signature,
      },
      body: raw,
    });
    const body = await res.text();
    console.log(`HTTP ${res.status} ${res.statusText}`);
    console.log(`response body: ${body || "(vazio)"}`);
    if (res.status === 200) {
      console.log(
        "\nOK — mensagem aceita e enfileirada. Veja o log do WORKER por '[Gemini] chat completed'."
      );
    }
  } catch (err) {
    console.error("Falha no POST (a API está rodando em :3000?):", err.message);
    process.exit(1);
  }
})();
