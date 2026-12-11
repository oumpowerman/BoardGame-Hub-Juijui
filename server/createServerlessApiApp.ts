import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';
import { createEnterpriseRouter } from './enterprise/enterpriseRouter.ts';
import { flushPendingSupabaseBroadcasts } from './enterprise/supabaseClient.ts';
import { registerPwaRoutes } from './pwa/pwaRoutes.ts';
import { getRandomUndercoverWordPair } from '../src/data/undercoverWords.ts';
import { getRandomInsiderWord } from '../src/data/insiderWords.ts';
import {
  GM_VOICE_BY_CLIP_ID,
  GM_VOICE_NAME,
  GM_VOICE_STYLE_DEFAULT,
} from '../src/data/gmVoiceManifest.ts';

function isWavBuffer(buf: Buffer): boolean {
  return (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WAVE'
  );
}

function isMp3Buffer(buf: Buffer): boolean {
  if (buf.length < 4) return false;
  if (buf.subarray(0, 3).toString('ascii') === 'ID3') return true;
  return buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
}

function ensureWavHeader(rawPcmOrWav: Buffer): Buffer {
  if (isWavBuffer(rawPcmOrWav) || isMp3Buffer(rawPcmOrWav)) {
    return rawPcmOrWav;
  }
  const sampleRate = 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = rawPcmOrWav.length;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, rawPcmOrWav]);
}

function sendAudioBuffer(
  req: express.Request,
  res: express.Response,
  buf: Buffer,
  cacheControl: string
) {
  const contentType = isMp3Buffer(buf) ? 'audio/mpeg' : 'audio/wav';
  const total = buf.length;
  res.setHeader('Content-Type', contentType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', cacheControl);

  const rangeHeader = req.headers.range;
  if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) {
    const [startStr, endStr] = rangeHeader.replace(/^bytes=/, '').split('-');
    let start = startStr ? parseInt(startStr, 10) : 0;
    let end = endStr ? parseInt(endStr, 10) : total - 1;
    if (Number.isNaN(start) || start < 0) start = 0;
    if (Number.isNaN(end) || end >= total) end = total - 1;
    if (start > end || start >= total) {
      res.status(416);
      res.setHeader('Content-Range', `bytes */${total}`);
      return res.end();
    }
    const chunk = buf.subarray(start, end + 1);
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
    res.setHeader('Content-Length', String(chunk.length));
    return res.send(chunk);
  }

  res.setHeader('Content-Length', String(total));
  return res.send(buf);
}

async function synthesizeThaiCloudFallback(text: string): Promise<Buffer | null> {
  try {
    const clauses = text
      .split(/(?<=[!?.])\s+|\s+(?=และ|หรือ|แต่|ขอให้|โปรด|เมื่อ|ส่วน|ฝ่าย)/g)
      .map((s) => s.trim())
      .filter(Boolean);

    const chunks: string[] = [];
    let current = '';
    for (const c of clauses) {
      if ((current + ' ' + c).trim().length <= 175) {
        current = (current + ' ' + c).trim();
      } else {
        if (current) chunks.push(current);
        current = c.slice(0, 175);
      }
    }
    if (current) chunks.push(current);
    if (chunks.length === 0) chunks.push(text.slice(0, 175));

    const buffers: Buffer[] = [];
    for (const chunkText of chunks) {
      const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=th&client=tw-ob&q=${encodeURIComponent(
        chunkText
      )}`;
      const resp = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        },
      });
      if (!resp.ok) throw new Error(`Fallback TTS HTTP ${resp.status}`);
      const arrBuf = await resp.arrayBuffer();
      buffers.push(Buffer.from(arrBuf));
    }
    const combined = Buffer.concat(buffers);
    return combined.length > 500 ? combined : null;
  } catch {
    return null;
  }
}

export function createServerlessApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // On Vercel Serverless, flush any queued Supabase Realtime HTTP broadcasts
  // before the response finishes so the invocation does not freeze mid-send.
  app.use((_req, res, next) => {
    const origJson = res.json.bind(res);
    res.json = ((body?: unknown) => {
      void flushPendingSupabaseBroadcasts(500).finally(() => {
        origJson(body);
      });
      return res;
    }) as typeof res.json;
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      runtime: process.env.VERCEL === '1' ? 'vercel-serverless' : 'node-express',
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) || null,
    });
  });

  // Enterprise REST API (Auth, Commercial Packages, Licenses, PromptPay/SlipOK, Social, Rooms, ELO)
  app.use('/api/enterprise', createEnterpriseRouter());

  // Dynamic PWA Manifest & Multi-Size PNG Icons
  registerPwaRoutes(app);

  // Legacy /api/state fallback for serverless deployments without WebSocket
  app.get('/api/state', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      rooms: [],
      threads: [],
      leaderboard: [],
      onlineClients: 1,
    });
  });

  // Gemini AI endpoints
  const getGeminiKey = () =>
    (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();

  app.get('/api/ai/status', (_req, res) => {
    const key = getGeminiKey();
    res.json({
      hasKey: key.length > 0,
      keyLength: key.length,
      prefix: key ? `${key.slice(0, 6)}...` : 'none',
    });
  });

  app.post('/api/undercover/generate-words', async (req, res) => {
    const { category, themePrompt } = req.body || {};
    const apiKey = getGeminiKey();
    if (!apiKey) {
      return res.json({
        ...getRandomUndercoverWordPair(),
        isAiGenerated: false,
      });
    }
    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `คุณคือผู้เชี่ยวชาญการคิดคำศัพท์สำหรับปาร์ตี้บอร์ดเกม Undercover (สายลับสลับคำ) ภาษาไทย
ให้สร้างคู่คำศัพท์ภาษาไทย 2 คำ ที่มีความหมายใกล้เคียงกันมาก แต่มีความแตกต่างกันอย่างมีชั้นเชิง
- คำที่ 1: คำสำหรับฝ่ายพลเมือง (civilianWord) เป็นคำภาษาไทยเข้าใจง่ายในชีวิตประจำวัน
- คำที่ 2: คำสำหรับฝ่ายสายลับ Undercover (undercoverWord) มีความคล้ายกับคำแรกมาก
- หมวดหมู่หรือธีมที่ต้องการ: ${themePrompt || category || 'ชีวิตประจำวัน/ของกิน/สถานที่/สัตว์'}
ตอบกลับเฉพาะ JSON ตาม schema: civilianWord, undercoverWord, categoryLabel, hint (คำอธิบายความต่างสั้นๆ 1 ประโยค)`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              civilianWord: { type: Type.STRING },
              undercoverWord: { type: Type.STRING },
              categoryLabel: { type: Type.STRING },
              hint: { type: Type.STRING },
            },
            required: ['civilianWord', 'undercoverWord', 'categoryLabel', 'hint'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      if (parsed.civilianWord && parsed.undercoverWord) {
        return res.json({
          id: `ai-${Date.now()}`,
          civilianWord: parsed.civilianWord,
          undercoverWord: parsed.undercoverWord,
          categoryLabel: parsed.categoryLabel || 'AI เจเนอเรต (Gemini Flash)',
          hint: parsed.hint || 'คู่คำสร้างสรรค์โดย Gemini Flash',
          category: 'all',
          isAiGenerated: true,
        });
      }
      throw new Error('Incomplete JSON');
    } catch (err) {
      const fallback = getRandomUndercoverWordPair();
      return res.json({
        ...fallback,
        isAiGenerated: false,
        errorDetail: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.post('/api/insider/generate-word', async (req, res) => {
    const { category, themePrompt } = req.body || {};
    const apiKey = getGeminiKey();
    if (!apiKey) {
      const fallback = getRandomInsiderWord(category || 'all');
      return res.json({
        word: fallback.word,
        categoryLabel: fallback.categoryLabel,
        hint: '',
        isAiGenerated: false,
      });
    }
    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `คุณคือผู้เชี่ยวชาญการคิดคำศัพท์สำหรับปาร์ตี้บอร์ดเกม Insider (จอมบงการคำใบ้) ภาษาไทย
ให้สร้างคำศัพท์ลับภาษาไทย 1 คำ ที่น่าสนใจ ท้าทาย และเหมาะสำหรับการเล่นทายคำถาม ใช่/ไม่ใช่
- หมวดหมู่หรือธีมที่ต้องการ: ${themePrompt || category || 'อาหาร, สิ่งของ, สถานที่, สัตว์, วัฒนธรรมปาร์ตี้'}
ตอบกลับเฉพาะ JSON ตาม schema: word (คำศัพท์ 1 คำ), categoryLabel (ชื่อหมวดหมู่), hint (คำใบ้สั้นๆ 1 ประโยค)`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING },
              categoryLabel: { type: Type.STRING },
              hint: { type: Type.STRING },
            },
            required: ['word', 'categoryLabel', 'hint'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      if (parsed.word) {
        return res.json({
          word: parsed.word,
          categoryLabel: parsed.categoryLabel || 'AI เจเนอเรต (Gemini Flash)',
          hint: parsed.hint || '',
          isAiGenerated: true,
        });
      }
      throw new Error('Incomplete JSON');
    } catch (err) {
      const fallback = getRandomInsiderWord(category || 'all');
      return res.json({
        word: fallback.word,
        categoryLabel: fallback.categoryLabel,
        hint: '',
        isAiGenerated: false,
        errorDetail: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // Serverless-safe GM TTS & dynamic Thai speak endpoints
  const tmpGmDir = path.join(os.tmpdir(), 'tabletop-nexus-gm-audio');
  try {
    fs.mkdirSync(tmpGmDir, { recursive: true });
  } catch {
    // Ignore
  }

  const dynamicSpeakCache = new Map<string, Buffer>();

  app.get('/api/tts/gm/:clipId', async (req, res) => {
    const clipId = String(req.params.clipId || '').replace(/\.wav$/i, '');
    const clipDef = GM_VOICE_BY_CLIP_ID[clipId];
    if (!clipDef) {
      return res.status(404).json({ error: `Unknown clipId: ${clipId}` });
    }

    const tmpFile = path.join(tmpGmDir, `${clipId}.wav`);
    try {
      if (fs.existsSync(tmpFile) && fs.statSync(tmpFile).size > 500) {
        return sendAudioBuffer(
          req,
          res,
          fs.readFileSync(tmpFile),
          'public, max-age=31536000, immutable'
        );
      }
    } catch {
      // Proceed to synthesize
    }

    let audioBuf: Buffer | null = null;
    const apiKey = getGeminiKey();
    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash-preview-tts',
          contents: [
            {
              role: 'user',
              parts: [{ text: `${clipDef.stylePrompt || GM_VOICE_STYLE_DEFAULT}\n${clipDef.text}` }],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: GM_VOICE_NAME },
              },
            },
          },
        });
        const base64Audio =
          response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (base64Audio) {
          audioBuf = ensureWavHeader(Buffer.from(base64Audio, 'base64'));
        }
      } catch {
        // Fallback to cloud Thai TTS below
      }
    }

    if (!audioBuf) {
      audioBuf = await synthesizeThaiCloudFallback(clipDef.text);
    }
    if (!audioBuf) {
      return res.status(502).json({ error: `Failed to synthesize GM voice clip: ${clipId}` });
    }

    try {
      fs.writeFileSync(tmpFile, audioBuf);
    } catch {
      // Ignore ephemeral cache write failures
    }

    return sendAudioBuffer(req, res, audioBuf, 'public, max-age=31536000, immutable');
  });

  app.get('/api/tts/speak', async (req, res) => {
    const text = String(req.query.text || '').trim().slice(0, 200);
    if (!text) {
      return res.status(400).json({ error: 'Missing text parameter' });
    }
    const cached = dynamicSpeakCache.get(text);
    if (cached) {
      return sendAudioBuffer(req, res, cached, 'public, max-age=86400');
    }
    const audioBuf = await synthesizeThaiCloudFallback(text);
    if (!audioBuf) {
      return res.status(502).json({ error: 'Failed to synthesize dynamic speech' });
    }
    if (dynamicSpeakCache.size >= 80) {
      const oldest = dynamicSpeakCache.keys().next().value;
      if (oldest) dynamicSpeakCache.delete(oldest);
    }
    dynamicSpeakCache.set(text, audioBuf);
    return sendAudioBuffer(req, res, audioBuf, 'public, max-age=86400');
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  return app;
}
