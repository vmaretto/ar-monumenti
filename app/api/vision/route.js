import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req) {
  try {
    const form = await req.formData();
    const file = form.get("image");

    if (!file) {
      return NextResponse.json({ error: "No image received" }, { status: 400 });
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Missing OPENAI_API_KEY env var" },
        { status: 500 }
      );
    }

    // file -> base64 data URL
    const bytes = await file.arrayBuffer();
    const base64 = Buffer.from(bytes).toString("base64");
    const dataUrl = `data:${file.type || "image/jpeg"};base64,${base64}`;

    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Riconosci monumenti e punti di interesse da immagini. Se non sei sicuro, dillo. Rispondi in italiano e in modo sintetico per overlay AR.",
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text:
                  "Restituisci SOLO JSON con questo schema:\n" +
                  "{\n" +
                  '  "monument": {"name": string|null, "city": string|null, "country": string|null, "confidence": number},\n' +
                  '  "summary": string,\n' +
                  '  "callouts": [{"title": string, "text": string, "screenHint": "top-right"|"top-left"|"bottom-left"|"bottom-right"}]\n' +
                  "}\n" +
                  "Regole:\n" +
                  "- confidence tra 0 e 1\n" +
                  "- se NON è un monumento/POI reale: name=null e spiega in summary\n" +
                  "- max 2 callouts\n",
              },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
      }),
    });

    const raw = await r.json();

    if (!r.ok) {
      return NextResponse.json(
        { error: "OpenAI error", status: r.status, raw },
        { status: 500 }
      );
    }

    const content = raw?.choices?.[0]?.message?.content || "{}";
    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      parsed = {
        monument: { name: null, city: null, country: null, confidence: 0 },
        summary: content,
        callouts: [{ title: "Vision", text: content, screenHint: "top-right" }],
      };
    }

    return NextResponse.json(parsed);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}