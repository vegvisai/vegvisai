#!/usr/bin/env node
// VegvisAI community MCP kit: a draft of a message to the business.
//
//   node kit/letter.mjs <folder of your MCP>
//
// Writes dist/letter-to-the-business.md with a draft in English and Norwegian,
// filled in from mcp.config.json. Developers are encouraged to tell the business
// what they have made. Whether you send it is up to you; write it in your own
// words. Nothing is sent by this script.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const dir = resolve(process.argv[2] || ".");
const c = JSON.parse(await readFile(join(dir, "mcp.config.json"), "utf8"));
const signIn = Boolean(c.sign_in);
const writes = Array.isArray(c.writes) && c.writes.length > 0 && Boolean(c.can_write);
const source = /^https:\/\//.test(c.source || "") ? c.source : "[link to your repository]";
const builder = c.builder || "[your name]";
const gap = Math.round((c.min_gap_ms ?? 1000) / 1000);

const en = `Subject: From a customer who has made an AI integration for ${c.business}

Hi,

My name is ${builder} and I am a customer of yours. I am writing because I have made something you should know about, and because I would like to hear what you think.

I wanted to be able to ask my own AI assistant about ${c.business}, so I made a small integration (an MCP). ${
  signIn
    ? "It reads my own account with my own sign-in, and each person who uses it does so with their own sign-in on their own account."
    : "It reads only what is open on your website, without any sign-in."
}

${
  writes
    ? "It can also do what is described below, and only after the user has seen a summary and said yes. It can never pay. Payment always happens with you.\n\n[Say in your own words what it can do. From the settings: " + c.can_write + "]"
    : "It only reads. It cannot order, change anything or pay."
}

It uses the same interface as your own website, it waits at least ${gap} second${gap === 1 ? "" : "s"} between calls, and every answer says clearly that it is unofficial and not made by ${c.business}.

I plan to list it on vegvis.ai, in the part for unofficial integrations made by customers and developers, on [date], under my own name and with open code.

You decide over your own service. If you want it removed, ask VegvisAI or me and it is removed from vegvis.ai, without conditions. If you want something changed, tell me. And if you would rather make your own or take this one over, I would be glad.

The code: ${source}
The thinking behind it: https://vegvis.ai/direction/

If you would like a short talk, or want me to send this to someone else with you, just reply to this message.

Best regards
${builder}
[your own e-mail address]
`;

const no = `Emne: Fra en kunde som har laget en AI-kobling til ${c.business}

Hei!

Jeg heter ${builder} og er kunde hos dere. Jeg skriver fordi jeg har laget noe dere bør vite om, og fordi jeg gjerne vil høre hva dere tenker.

Jeg ville kunne spørre min egen AI-assistent om ${c.business}, så jeg laget en liten kobling (en MCP). ${
  signIn
    ? "Den leser min egen konto med min egen innlogging, og alle som bruker den, gjør det med sin egen innlogging på sin egen konto."
    : "Den leser bare det som ligger åpent på nettsiden deres, uten innlogging."
}

${
  writes
    ? "Den kan også gjøre det som står under, og bare etter at brukeren har sett et sammendrag og sagt ja. Den kan aldri betale. Betalingen skjer alltid hos dere.\n\n[Skriv med egne ord hva den kan gjøre. Fra innstillingene: " + c.can_write + "]"
    : "Den leser bare. Den kan ikke bestille, endre noe eller betale."
}

Den bruker det samme grensesnittet som nettsiden deres bruker, den venter minst ${gap} sekund mellom hvert kall, og hvert svar sier tydelig at den er uoffisiell og ikke laget av ${c.business}.

Jeg tenker å legge den ut på vegvis.ai, i delen for uoffisielle koblinger som kunder og utviklere har laget, [dato], under mitt eget navn og med åpen kode.

Dere bestemmer over deres egen tjeneste. Vil dere ha den fjernet, sier dere fra til VegvisAI eller meg, og den fjernes fra vegvis.ai uten vilkår. Vil dere ha noe endret, sier dere fra til meg. Og vil dere heller lage deres egen eller ta over denne, blir jeg glad for det.

Koden: ${source}
Tanken bak: https://vegvis.ai/no/retning/

Har dere lyst på en kort prat, eller vil dere at jeg sender dette til noen andre hos dere, er det bare å svare på denne meldingen.

Vennlig hilsen
${builder}
[din egen e-postadresse]
`;

const out = `# Draft: a message to ${c.business}

Made by \`kit/letter.mjs\` from \`mcp.config.json\` (${c.name} ${c.version}). A draft, not sent by anyone.

Developers are encouraged to tell the business what they have made, before it is listed. It is up to you whether you send it. Send it from your own address and sign with your own name: you are the developer, not VegvisAI. Write it in your own words, fill in the brackets, and check that every sentence is true for your MCP. Look for an address for customer service or, better, a named person for product or technology at ${c.domain}.

## English

${en}
## Norsk

${no}`;

await mkdir(join(dir, "dist"), { recursive: true });
const file = join(dir, "dist", "letter-to-the-business.md");
await writeFile(file, out);
console.log(`Wrote ${file}`);
