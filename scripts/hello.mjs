// Smoke test: node --env-file=.env scripts/hello.mjs
import { SarvamAIClient } from "sarvamai";

const client = new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY });
const res = await client.chat.completions({
  model: "sarvam-105b",
  messages: [{ role: "user", content: "In one short Hindi sentence, what is maltodextrin?" }],
  max_tokens: 1000,
});
console.log(res.choices[0].message.content);
