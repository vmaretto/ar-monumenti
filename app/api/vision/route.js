import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req) {
  try {
    const form = await req.formData();
    const file = form.get("image");

    if (!file) {
      return NextResponse.json({ error: "No image received" }, { status: 400 });
    }

    // informazioni utili sull'immagine
    const info = {
      name: file.name,
      type: file.type,
      sizeKB: Math.round(file.size / 1024),
    };

    return NextResponse.json({
      monument: {
        name: "Frame ricevuto",
        city: "",
        country: "",
        confidence: 0.9,
      },
      summary: "Il backend ha ricevuto correttamente un frame dalla fotocamera.",
      facts: [
        `Nome file: ${info.name}`,
        `Tipo MIME: ${info.type}`,
        `Dimensione: ${info.sizeKB} KB`,
      ],
      callouts: [
        {
          title: "Upload OK",
          text: "Il frame è arrivato correttamente al server.",
          screenHint: "top-right",
        },
        {
          title: "Next step",
          text: "Ora possiamo inviare l'immagine a Vision.",
          screenHint: "bottom-left",
        },
      ],
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}