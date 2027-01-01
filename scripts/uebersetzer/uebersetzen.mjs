// Übersetzt Artikel mit einem freien Modell direkt auf dem GitHub-Rechner: kein Schlüssel, keine Kosten, kein fremder Dienst.
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

// Feste Fassung mit Prüfsumme, damit nie unbemerkt ein anderes Modell läuft.
const MODELL = 'https://huggingface.co/mradermacher/translategemma-4b-it-GGUF/resolve/d37868f759d2f817a43d28dd80cf9f982ffa62fd/translategemma-4b-it.Q4_K_M.gguf';
const SUMME = '81200d03e843d2ec1ece6eeafe7d13cb6e5211e1fcd336ade55790b683a08330';

const ladeModell = async () => {
  const datei = process.env.UEBERSETZER_MODELL ?? join(tmpdir(), 'translategemma-4b.gguf');
  if (!existsSync(datei)) {
    const a = await fetch(MODELL, { signal: AbortSignal.timeout(600_000) });
    if (!a.ok) throw new Error(`Modell nicht ladbar: HTTP ${a.status}`);
    await pipeline(Readable.fromWeb(a.body), createWriteStream(datei));
  }
  const h = createHash('sha256');
  await pipeline(createReadStream(datei), h);
  if (h.digest('hex') !== SUMME) throw new Error('Die Prüfsumme des Modells stimmt nicht.');
  return datei;
};

export const starteUebersetzer = async () => {
  const modelPath = await ladeModell();
  const { getLlama, LlamaCompletion, LlamaText, SpecialTokensText } = await import('node-llama-cpp');
  const llama = await getLlama({ gpu: false, build: 'never', progressLogs: false });
  const modell = await llama.loadModel({ modelPath });
  const kontext = await modell.createContext({ contextSize: 1024 });
  const k = new LlamaCompletion({ contextSequence: kontext.getSequence() });
  return {
    uebersetze: async (text) => {
      if (!text) return '';
      const [name, kurz] = /[\u3040-\u30ff]/.test(text) ? ['Japanese', 'ja'] : /[\u4e00-\u9fff]/.test(text) ? ['Chinese', 'zh'] : ['English', 'en'];
      // Der fremde Text wird ohne Steuerzeichen eingelesen und kann den Auftrag deshalb nicht umschreiben.
      const auftrag = LlamaText([new SpecialTokensText('<start_of_turn>user\n'),
        `You are a professional ${name} (${kurz}) to German (de) translator. Your goal is to accurately convey the meaning and nuances of the original ${name} text while adhering to German grammar, vocabulary, and cultural sensitivities.\nProduce only the German translation, without any additional explanations or commentary. Please translate the following ${name} text into German:\n\n\n${text}`,
        new SpecialTokensText('<end_of_turn>\n<start_of_turn>model\n')]);
      const de = (await k.generateCompletion(auftrag, { temperature: 0, maxTokens: 260, customStopTriggers: ['<end_of_turn>'] })).replace(/\s+/g, ' ').trim();
      if (!de || de.length > text.length * 3 + 60) throw new Error('unbrauchbare Übersetzung');
      return de;
    },
    ende: () => llama.dispose(),
  };
};
