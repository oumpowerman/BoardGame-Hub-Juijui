// server/createServerlessApiApp.ts
import express3 from "express";
import fs5 from "fs";
import os5 from "os";
import path5 from "path";
import { GoogleGenAI, Type } from "@google/genai";

// server/enterprise/enterpriseRouter.ts
import express2 from "express";

// server/enterprise/supabaseClient.ts
import { createClient } from "@supabase/supabase-js";
var cachedClient = null;
var initialized = false;
var pendingBroadcasts = /* @__PURE__ */ new Set();
function isSupabaseConfigured() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  return url.length > 0 && serviceKey.length > 0 && /^https?:\/\//i.test(url) && !url.includes("MY_SUPABASE");
}
function getSupabasePublicConfig() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "").trim();
  const validUrl = url.length > 0 && /^https?:\/\//i.test(url) && !url.includes("MY_SUPABASE");
  const validAnon = anonKey.length > 20 && !anonKey.includes("MY_SUPABASE");
  const ready = validUrl && validAnon;
  return {
    url: ready ? url : "",
    anonKey: ready ? anonKey : "",
    authEnabled: ready,
    realtimeEnabled: ready && isSupabaseConfigured()
  };
}
function getSupabaseAdmin() {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!initialized) {
    const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY.trim();
    cachedClient = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });
    initialized = true;
  }
  return cachedClient;
}
function publishSupabaseRealtimeBroadcast(topic, event, payload) {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!supabaseUrl || !serviceKey) return;
  const task = (async () => {
    const ch = sb.channel(topic);
    try {
      await ch.httpSend(event, payload, {
        timeout: 3500
      });
    } catch {
      try {
        await fetch(`${supabaseUrl}/realtime/v1/api/broadcast`, {
          method: "POST",
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            messages: [
              {
                topic,
                event,
                payload
              }
            ]
          }),
          signal: AbortSignal.timeout(3500)
        });
      } catch {
      }
    } finally {
      try {
        await sb.removeChannel(ch);
      } catch {
      }
    }
  })();
  pendingBroadcasts.add(task);
  void task.finally(() => {
    pendingBroadcasts.delete(task);
  });
}
async function flushPendingSupabaseBroadcasts(timeoutMs = 500) {
  if (pendingBroadcasts.size === 0) return;
  const snapshot = Array.from(pendingBroadcasts);
  await Promise.race([
    Promise.allSettled(snapshot).then(() => void 0),
    new Promise((resolve) => setTimeout(resolve, timeoutMs))
  ]);
}

// server/enterprise/authGuard.ts
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";

// src/config/gameSlugs.ts
var PLAYABLE_GAME_SLUGS = [
  "cheese-thief",
  "insider",
  "undercover",
  "detective-club",
  "avalon",
  "hues-cues",
  "dying-message",
  "doraemon",
  "saboteur",
  "dead-last",
  "werewolf-night",
  "catan-frontier"
];
var COMING_SOON_GAME_SLUGS = [];
var ALL_CATALOG_GAME_SLUGS = [
  ...PLAYABLE_GAME_SLUGS,
  ...COMING_SOON_GAME_SLUGS
];

// src/utils/howToPlayMedia.ts
var DEFAULT_HOW_TO_PLAY_CARDS = [
  {
    id: "htp-step-1-choose-game",
    stepLabel: "\u0E02\u0E31\u0E49\u0E19\u0E15\u0E2D\u0E19\u0E17\u0E35\u0E48 01",
    title: `\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E08\u0E32\u0E01 ${PLAYABLE_GAME_SLUGS.length} \u0E1A\u0E2D\u0E23\u0E4C\u0E14\u0E40\u0E01\u0E21\u0E20\u0E32\u0E29\u0E32\u0E44\u0E17\u0E22`,
    caption: "\u0E01\u0E14\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E2B\u0E49\u0E2D\u0E07\u0E40\u0E01\u0E21\u0E17\u0E35\u0E48\u0E0A\u0E2D\u0E1A \u0E15\u0E31\u0E49\u0E07\u0E0A\u0E37\u0E48\u0E2D\u0E42\u0E15\u0E4A\u0E30\u0E41\u0E25\u0E30\u0E08\u0E33\u0E19\u0E27\u0E19\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19 \u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E40\u0E23\u0E34\u0E48\u0E21\u0E44\u0E14\u0E49\u0E17\u0E31\u0E19\u0E17\u0E35\u0E44\u0E21\u0E48\u0E15\u0E49\u0E2D\u0E07\u0E40\u0E0B\u0E47\u0E15\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E08\u0E23\u0E34\u0E07",
    mediaType: "image",
    mediaUrl: "/images/game_cheese_thief_1794065328864.jpg"
  },
  {
    id: "htp-step-2-share-code",
    stepLabel: "\u0E02\u0E31\u0E49\u0E19\u0E15\u0E2D\u0E19\u0E17\u0E35\u0E48 02",
    title: "\u0E41\u0E0A\u0E23\u0E4C\u0E23\u0E2B\u0E31\u0E2A\u0E2B\u0E49\u0E2D\u0E07 4 \u0E2B\u0E25\u0E31\u0E01\u0E2B\u0E23\u0E37\u0E2D\u0E2A\u0E41\u0E01\u0E19 QR",
    caption: "\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E40\u0E1B\u0E34\u0E14\u0E40\u0E1A\u0E23\u0E32\u0E27\u0E4C\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E1A\u0E19\u0E21\u0E37\u0E2D\u0E16\u0E37\u0E2D\u0E41\u0E25\u0E49\u0E27\u0E01\u0E23\u0E2D\u0E01\u0E23\u0E2B\u0E31\u0E2A\u0E40\u0E02\u0E49\u0E32\u0E42\u0E15\u0E4A\u0E30\u0E44\u0E14\u0E49\u0E43\u0E19 10 \u0E27\u0E34\u0E19\u0E32\u0E17\u0E35 \u0E44\u0E21\u0E48\u0E15\u0E49\u0E2D\u0E07\u0E14\u0E32\u0E27\u0E19\u0E4C\u0E42\u0E2B\u0E25\u0E14\u0E41\u0E2D\u0E1B",
    mediaType: "image",
    mediaUrl: "/images/game_detective_club.jpg"
  },
  {
    id: "htp-step-3-ipad-center",
    stepLabel: "\u0E42\u0E2B\u0E21\u0E14 iPad \u0E01\u0E25\u0E32\u0E07\u0E42\u0E15\u0E4A\u0E30",
    title: "\u0E27\u0E32\u0E07 iPad \u0E01\u0E25\u0E32\u0E07\u0E27\u0E07\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E1E\u0E32\u0E01\u0E22\u0E4C GM",
    caption: "\u0E43\u0E0A\u0E49 iPad \u0E41\u0E2A\u0E14\u0E07\u0E01\u0E23\u0E30\u0E14\u0E32\u0E19\u0E01\u0E25\u0E32\u0E07\u0E41\u0E25\u0E30\u0E08\u0E31\u0E1A\u0E40\u0E27\u0E25\u0E32 \u0E2A\u0E48\u0E27\u0E19\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E41\u0E15\u0E48\u0E25\u0E30\u0E04\u0E19\u0E41\u0E2D\u0E1A\u0E14\u0E39\u0E1A\u0E17\u0E1A\u0E32\u0E17\u0E25\u0E31\u0E1A\u0E1A\u0E19\u0E21\u0E37\u0E2D\u0E16\u0E37\u0E2D\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07",
    mediaType: "image",
    mediaUrl: "/images/game_avalon_knights_1794065329379.jpg"
  },
  {
    id: "htp-step-4-host-shares",
    stepLabel: "\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E42\u0E2E\u0E2A\u0E15\u0E4C\u0E41\u0E0A\u0E23\u0E4C\u0E17\u0E31\u0E49\u0E07\u0E27\u0E07",
    title: "\u0E42\u0E2E\u0E2A\u0E15\u0E4C\u0E1B\u0E25\u0E14\u0E25\u0E47\u0E2D\u0E01\u0E04\u0E19\u0E40\u0E14\u0E35\u0E22\u0E27 \u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E40\u0E25\u0E48\u0E19\u0E1F\u0E23\u0E35\u0E17\u0E38\u0E01\u0E04\u0E19",
    caption: "\u0E40\u0E1E\u0E35\u0E22\u0E07\u0E04\u0E19\u0E40\u0E1B\u0E34\u0E14\u0E2B\u0E49\u0E2D\u0E07\u0E21\u0E35\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 Pro, Ultra \u0E2B\u0E23\u0E37\u0E2D Enterprise \u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E23\u0E48\u0E27\u0E21\u0E42\u0E15\u0E4A\u0E30\u0E17\u0E38\u0E01\u0E04\u0E19\u0E40\u0E02\u0E49\u0E32\u0E40\u0E25\u0E48\u0E19\u0E14\u0E49\u0E27\u0E22\u0E44\u0E14\u0E49\u0E1F\u0E23\u0E35\u0E17\u0E31\u0E19\u0E17\u0E35",
    mediaType: "image",
    mediaUrl: "/images/game_werewolf_village_1794065330493.jpg"
  }
];
function isSafeMediaUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed || trimmed.length > 600) return false;
  if (trimmed.startsWith("/images/") || trimmed.startsWith("/assets/")) {
    return !trimmed.includes("..") && !/[\r\n<>"]/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}
function sanitizeHowToPlayCards(raw, options) {
  const fallbackToDefault = options?.fallbackToDefault ?? true;
  if (!Array.isArray(raw)) {
    return fallbackToDefault ? DEFAULT_HOW_TO_PLAY_CARDS.map((c) => ({ ...c })) : [];
  }
  const cleaned = [];
  const seenIds = /* @__PURE__ */ new Set();
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const mediaUrl = String(item.mediaUrl || "").trim().slice(0, 600);
    if (!isSafeMediaUrl(mediaUrl)) continue;
    const mediaType = item.mediaType === "video" ? "video" : "image";
    const rawId = String(item.id || `htp-card-${i + 1}`).trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60);
    const uniqueId = rawId && !seenIds.has(rawId) ? rawId : `htp-card-${cleaned.length + 1}-${i + 1}`;
    seenIds.add(uniqueId);
    const fallbackStepLabel = `\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E17\u0E35\u0E48 ${String(cleaned.length + 1).padStart(
      2,
      "0"
    )}`;
    const stepLabel = String(item.stepLabel || fallbackStepLabel).trim().slice(0, 40);
    const title = String(item.title || "\u0E15\u0E31\u0E27\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E01\u0E32\u0E23\u0E40\u0E25\u0E48\u0E19 TabletopNexus").trim().slice(0, 100);
    const caption = String(item.caption || "").trim().slice(0, 240);
    cleaned.push({
      id: uniqueId,
      stepLabel: stepLabel || fallbackStepLabel,
      title: title || "\u0E15\u0E31\u0E27\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E01\u0E32\u0E23\u0E40\u0E25\u0E48\u0E19 TabletopNexus",
      caption,
      mediaType,
      mediaUrl
    });
  }
  if (cleaned.length === 0 && fallbackToDefault) {
    return DEFAULT_HOW_TO_PLAY_CARDS.map((c) => ({ ...c }));
  }
  return cleaned;
}

// server/enterprise/types.ts
var PRIMARY_SUPER_ADMIN_EMAIL = "jengwaachanel@gmail.com";
var COMMERCIAL_CONFIG_ID = "commercial_config";
var LANDING_MEDIA_CONFIG_ID = "landing_how_to_play_media";
var ALL_PLAYABLE_GAME_IDS = [...PLAYABLE_GAME_SLUGS];
var VALID_GAME_SLUG_SET = new Set(ALL_PLAYABLE_GAME_IDS);
var PLUS_DEFAULT_GAMES = [
  "cheese-thief",
  "insider",
  "undercover",
  "hues-cues",
  "doraemon"
];
var PRO_DEFAULT_GAMES = [
  ...PLUS_DEFAULT_GAMES,
  "detective-club",
  "dying-message",
  "saboteur",
  "dead-last"
];
var DEFAULT_PACKAGE_TIERS = [
  {
    id: "plus",
    name: "Plus",
    maxSeats: 4,
    priceLabel: "\u0E40\u0E23\u0E34\u0E48\u0E21\u0E15\u0E49\u0E19 / \u0E1F\u0E23\u0E35",
    badgeText: "4 \u0E04\u0E19 \xB7 \u0E40\u0E01\u0E21\u0E1B\u0E32\u0E23\u0E4C\u0E15\u0E35\u0E49\u0E1E\u0E37\u0E49\u0E19\u0E10\u0E32\u0E19",
    description: "\u0E40\u0E2B\u0E21\u0E32\u0E30\u0E01\u0E31\u0E1A\u0E01\u0E25\u0E38\u0E48\u0E21\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E02\u0E19\u0E32\u0E14\u0E40\u0E25\u0E47\u0E01 \u0E40\u0E25\u0E48\u0E19\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E01\u0E31\u0E19\u0E44\u0E14\u0E49\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14 4 \u0E04\u0E19 \u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E40\u0E01\u0E21\u0E1B\u0E32\u0E23\u0E4C\u0E15\u0E35\u0E49\u0E22\u0E2D\u0E14\u0E19\u0E34\u0E22\u0E21\u0E41\u0E25\u0E30\u0E08\u0E2D iPad \u0E01\u0E25\u0E32\u0E07\u0E42\u0E15\u0E4A\u0E30",
    allowedGames: [...PLUS_DEFAULT_GAMES],
    allowAllGames: false
  },
  {
    id: "pro",
    name: "Pro",
    maxSeats: 6,
    priceLabel: "199 \u0E3F / \u0E40\u0E14\u0E37\u0E2D\u0E19",
    badgeText: "6 \u0E04\u0E19 \xB7 \u0E1B\u0E25\u0E14\u0E25\u0E47\u0E2D\u0E01\u0E40\u0E01\u0E21\u0E40\u0E1E\u0E34\u0E48\u0E21",
    description: "\u0E2D\u0E31\u0E1B\u0E40\u0E01\u0E23\u0E14\u0E27\u0E07\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14 6 \u0E04\u0E19 \u0E1B\u0E25\u0E14\u0E25\u0E47\u0E2D\u0E01\u0E40\u0E01\u0E21\u0E1A\u0E25\u0E31\u0E1F\u0E41\u0E25\u0E30\u0E40\u0E01\u0E21\u0E2A\u0E37\u0E1A\u0E2A\u0E27\u0E19\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E04\u0E23\u0E1A\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07 \u0E42\u0E2E\u0E2A\u0E15\u0E4C\u0E40\u0E1B\u0E34\u0E14\u0E2B\u0E49\u0E2D\u0E07\u0E43\u0E2B\u0E49\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E23\u0E48\u0E27\u0E21\u0E27\u0E07\u0E40\u0E25\u0E48\u0E19\u0E44\u0E14\u0E49\u0E17\u0E31\u0E19\u0E17\u0E35",
    allowedGames: [...PRO_DEFAULT_GAMES],
    allowAllGames: false,
    highlight: true
  },
  {
    id: "ultra",
    name: "Ultra",
    maxSeats: 10,
    priceLabel: "399 \u0E3F / \u0E40\u0E14\u0E37\u0E2D\u0E19",
    badgeText: "10 \u0E04\u0E19 \xB7 \u0E1B\u0E25\u0E14\u0E25\u0E47\u0E2D\u0E01\u0E04\u0E23\u0E1A\u0E17\u0E38\u0E01\u0E40\u0E01\u0E21",
    description: `\u0E08\u0E31\u0E14\u0E40\u0E15\u0E47\u0E21\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E27\u0E07\u0E1B\u0E32\u0E23\u0E4C\u0E15\u0E35\u0E49\u0E43\u0E2B\u0E0D\u0E48\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14 10 \u0E04\u0E19 \u0E1B\u0E25\u0E14\u0E25\u0E47\u0E2D\u0E01\u0E04\u0E23\u0E1A\u0E17\u0E38\u0E01 ${ALL_PLAYABLE_GAME_IDS.length} \u0E1A\u0E2D\u0E23\u0E4C\u0E14\u0E40\u0E01\u0E21\u0E43\u0E19\u0E04\u0E25\u0E31\u0E07\u0E04\u0E23\u0E1A\u0E17\u0E38\u0E01\u0E41\u0E19\u0E27`,
    allowedGames: [...ALL_PLAYABLE_GAME_IDS],
    allowAllGames: true
  },
  {
    id: "enterprise",
    name: "Enterprise",
    maxSeats: 20,
    priceLabel: "790 \u0E3F / \u0E40\u0E14\u0E37\u0E2D\u0E19",
    badgeText: "20 \u0E04\u0E19 \xB7 \u0E23\u0E49\u0E32\u0E19\u0E1A\u0E2D\u0E23\u0E4C\u0E14\u0E40\u0E01\u0E21 & \u0E2D\u0E35\u0E40\u0E27\u0E19\u0E15\u0E4C",
    description: "\u0E23\u0E2D\u0E07\u0E23\u0E31\u0E1A\u0E42\u0E15\u0E4A\u0E30\u0E43\u0E2B\u0E0D\u0E48\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E23\u0E49\u0E32\u0E19\u0E1A\u0E2D\u0E23\u0E4C\u0E14\u0E40\u0E01\u0E21 \u0E04\u0E32\u0E40\u0E1F\u0E48 \u0E2D\u0E2D\u0E1F\u0E1F\u0E34\u0E28 \u0E41\u0E25\u0E30\u0E07\u0E32\u0E19\u0E2D\u0E35\u0E40\u0E27\u0E19\u0E15\u0E4C\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14 20 \u0E04\u0E19\u0E02\u0E36\u0E49\u0E19\u0E44\u0E1B \u0E1B\u0E25\u0E14\u0E25\u0E47\u0E2D\u0E01\u0E04\u0E23\u0E1A\u0E17\u0E38\u0E01\u0E40\u0E01\u0E21\u0E43\u0E19\u0E23\u0E30\u0E1A\u0E1A",
    allowedGames: [...ALL_PLAYABLE_GAME_IDS],
    allowAllGames: true
  }
];
function normalizeCorePackageTier(raw) {
  const val = String(raw || "").trim().toLowerCase();
  if (val === "enterprise") return "enterprise";
  if (val === "ultra" || val === "vip_12" || val === "cafe_12") return "ultra";
  if (val === "pro" || val === "party_8") return "pro";
  return "plus";
}
function sanitizePackageTiers(rawTiers) {
  const incomingList = Array.isArray(rawTiers) ? rawTiers : [];
  const byId = /* @__PURE__ */ new Map();
  for (const item of incomingList) {
    if (!item || typeof item !== "object") continue;
    const rawId = String(item.id || "").trim().toLowerCase();
    if (!rawId) continue;
    if (rawId === "plus" || rawId === "pro" || rawId === "ultra" || rawId === "enterprise") {
      byId.set(rawId, item);
    }
  }
  return DEFAULT_PACKAGE_TIERS.map((def) => {
    const src = byId.get(def.id);
    if (!src) {
      return { ...def, allowedGames: [...def.allowedGames] };
    }
    const allowAllGames = typeof src.allowAllGames === "boolean" ? src.allowAllGames : Boolean(def.allowAllGames);
    const sanitizedGames = allowAllGames ? [...ALL_PLAYABLE_GAME_IDS] : Array.isArray(src.allowedGames) ? Array.from(
      new Set(
        src.allowedGames.map((g) => String(g).trim()).filter((g) => VALID_GAME_SLUG_SET.has(g))
      )
    ) : [...def.allowedGames];
    const parsedSeats = Number(src.maxSeats);
    const maxSeats = Number.isFinite(parsedSeats) ? Math.max(1, Math.min(1e5, Math.round(parsedSeats))) : def.maxSeats;
    return {
      id: def.id,
      name: String(src.name || def.name).trim().slice(0, 60) || def.name,
      maxSeats,
      priceLabel: String(src.priceLabel ?? def.priceLabel).trim().slice(0, 80),
      badgeText: String(src.badgeText ?? def.badgeText ?? "").trim().slice(0, 80),
      description: String(src.description ?? def.description).trim().slice(0, 280),
      allowedGames: sanitizedGames,
      allowAllGames,
      highlight: typeof src.highlight === "boolean" ? src.highlight : Boolean(def.highlight)
    };
  });
}
function isGameAllowedInTier(tier, gameId) {
  if (tier.allowAllGames) return true;
  return tier.allowedGames.includes(gameId);
}
function buildDefaultCommercialConfig() {
  return {
    id: COMMERCIAL_CONFIG_ID,
    baseMaxSeats: 4,
    enforceGlobalQuota: true,
    excludeIpadFromQuota: true,
    activeSeatUids: [],
    activeSeatNames: {},
    leaderUid: "",
    adminEmails: [PRIMARY_SUPER_ADMIN_EMAIL],
    gateHeadline: "\u0E42\u0E04\u0E27\u0E15\u0E32\u0E17\u0E35\u0E48\u0E19\u0E31\u0E48\u0E07\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08\u0E40\u0E15\u0E47\u0E21\u0E41\u0E25\u0E49\u0E27",
    announcement: "\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 Plus \u0E23\u0E2D\u0E07\u0E23\u0E31\u0E1A 4 \u0E04\u0E19\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E01\u0E31\u0E19 \u0E2B\u0E32\u0E01\u0E15\u0E49\u0E2D\u0E07\u0E01\u0E32\u0E23\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E17\u0E35\u0E48\u0E19\u0E31\u0E48\u0E07\u0E40\u0E1B\u0E47\u0E19 6\u201320 \u0E04\u0E19\u0E41\u0E25\u0E30\u0E1B\u0E25\u0E14\u0E25\u0E47\u0E2D\u0E01\u0E40\u0E01\u0E21\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E40\u0E15\u0E34\u0E21 \u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E01\u0E23\u0E2D\u0E01\u0E23\u0E2B\u0E31\u0E2A\u0E04\u0E39\u0E1B\u0E2D\u0E07\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 Pro / Ultra / Enterprise \u0E44\u0E14\u0E49\u0E17\u0E31\u0E19\u0E17\u0E35",
    contactLine: "@tabletopnexus",
    contactUrl: "https://line.me",
    promptPayInfo: "\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E40\u0E1E\u0E22\u0E4C 08X-XXX-XXXX (\u0E41\u0E08\u0E49\u0E07\u0E2A\u0E25\u0E34\u0E1B\u0E17\u0E32\u0E07 LINE \u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E23\u0E31\u0E1A\u0E23\u0E2B\u0E31\u0E2A License Key \u0E17\u0E31\u0E19\u0E17\u0E35)",
    promptPayTarget: "",
    promptPayAccountName: "",
    slipOkEnabled: false,
    packageTiers: DEFAULT_PACKAGE_TIERS.map((t) => ({
      ...t,
      allowedGames: [...t.allowedGames]
    })),
    howToPlayCards: DEFAULT_HOW_TO_PLAY_CARDS.map((c) => ({ ...c })),
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function normalizeEmail(email) {
  return (email || "").trim().toLowerCase();
}
function normalizeLicenseCode(raw) {
  return (raw || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
}

// server/enterprise/authGuard.ts
function readLegacyFirebaseApiKey() {
  if (String(process.env.DISABLE_LEGACY_FIREBASE || "").toLowerCase() === "true") {
    return null;
  }
  try {
    const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, "utf8"));
    return typeof raw.apiKey === "string" && raw.apiKey.trim() ? raw.apiKey.trim() : null;
  } catch {
    return null;
  }
}
function resolveSessionSigningSecret() {
  const envSecret = (process.env.ADMIN_SESSION_SECRET || process.env.ENTERPRISE_SESSION_SECRET || "").trim();
  if (envSecret.length >= 16) {
    return envSecret;
  }
  const isServerless = process.env.VERCEL === "1" || Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
  const secretFile = isServerless ? path.join(os.tmpdir(), "tabletop-nexus-session.secret") : path.resolve(process.cwd(), ".enterprise-session.secret");
  try {
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, "utf8").trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(secretFile, generated, { encoding: "utf8", mode: 384 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString("hex");
  }
}
var SESSION_SIGNING_SECRET = resolveSessionSigningSecret();
var TOKEN_TTL_MS = 12 * 60 * 60 * 1e3;
function hashPinScrypt(pin) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin, salt, 32).toString("hex");
  return `scrypt:${salt}:${derived}`;
}
function verifyPinScrypt(pin, storedHash) {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hexHash] = parts;
  const derived = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(hexHash, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}
function verifyEnvPin(inputPin) {
  const envPin = (process.env.SUPER_ADMIN_PIN || "").trim();
  if (!envPin) return false;
  const a = Buffer.from(inputPin.trim(), "utf8");
  const b = Buffer.from(envPin, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
function isEnvPinConfigured() {
  return (process.env.SUPER_ADMIN_PIN || "").trim().length > 0;
}
function signEnterpriseSessionToken(actor) {
  const payload = {
    uid: actor.uid,
    email: normalizeEmail(actor.email),
    isSuperAdmin: Boolean(actor.isSuperAdmin),
    exp: Date.now() + TOKEN_TTL_MS
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SIGNING_SECRET).update(body).digest("base64url");
  return `ent.${body}.${sig}`;
}
function verifyEnterpriseSessionToken(token) {
  if (!token.startsWith("ent.")) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [, body, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", SESSION_SIGNING_SECRET).update(body).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    );
    if (!payload.uid || typeof payload.exp !== "number" || payload.exp < Date.now()) {
      return null;
    }
    return {
      uid: payload.uid,
      email: normalizeEmail(payload.email),
      isSuperAdmin: Boolean(payload.isSuperAdmin)
    };
  } catch {
    return null;
  }
}
var verifiedExternalTokenCache = /* @__PURE__ */ new Map();
async function verifySupabaseAccessTokenServerSide(accessToken) {
  const clean = accessToken.trim();
  if (!clean || clean.length < 40) return null;
  const cacheKey = `sb:${clean}`;
  const cached = verifiedExternalTokenCache.get(cacheKey);
  if (cached && cached.expMs > Date.now()) {
    return cached.identity;
  }
  const sb = getSupabaseAdmin();
  if (!sb) return null;
  try {
    const { data, error } = await sb.auth.getUser(clean);
    if (error || !data?.user?.id) return null;
    const meta = data.user.user_metadata || {};
    const identity = {
      uid: data.user.id,
      email: normalizeEmail(data.user.email),
      displayName: typeof meta.full_name === "string" ? meta.full_name : typeof meta.name === "string" ? meta.name : void 0,
      avatarUrl: typeof meta.avatar_url === "string" ? meta.avatar_url : typeof meta.picture === "string" ? meta.picture : void 0,
      provider: "supabase"
    };
    if (verifiedExternalTokenCache.size > 500) {
      verifiedExternalTokenCache.clear();
    }
    verifiedExternalTokenCache.set(cacheKey, {
      identity,
      expMs: Date.now() + 2 * 60 * 1e3
    });
    return identity;
  } catch {
    return null;
  }
}
async function verifyFirebaseIdTokenServerSide(idToken) {
  const clean = idToken.trim();
  if (!clean || clean.length < 40) return null;
  const cacheKey = `fb:${clean}`;
  const cached = verifiedExternalTokenCache.get(cacheKey);
  if (cached && cached.expMs > Date.now()) {
    return cached.identity;
  }
  const apiKey = readLegacyFirebaseApiKey();
  if (!apiKey) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: clean })
      }
    );
    if (!resp.ok) return null;
    const data = await resp.json();
    const user = data.users?.[0];
    if (!user?.localId) return null;
    const identity = {
      uid: user.localId,
      email: normalizeEmail(user.email),
      provider: "legacy-firebase"
    };
    if (verifiedExternalTokenCache.size > 500) {
      verifiedExternalTokenCache.clear();
    }
    verifiedExternalTokenCache.set(cacheKey, {
      identity,
      expMs: Date.now() + 5 * 60 * 1e3
    });
    return identity;
  } catch {
    return null;
  }
}
function isSuperAdminEmailAllowed(email, allowedEmails) {
  const norm = normalizeEmail(email);
  if (!norm) return false;
  if (norm === PRIMARY_SUPER_ADMIN_EMAIL) return true;
  return allowedEmails.some((e) => normalizeEmail(e) === norm);
}
function createAuthMiddlewares(getAdminEmails) {
  async function resolveActorFromRequest(req) {
    const authHeader = req.headers.authorization || "";
    if (authHeader.startsWith("Bearer ")) {
      const token = authHeader.slice("Bearer ".length).trim();
      const signed = verifyEnterpriseSessionToken(token);
      if (signed) {
        if (!signed.isSuperAdmin && signed.email) {
          const allowed = await getAdminEmails();
          if (isSuperAdminEmailAllowed(signed.email, allowed)) {
            signed.isSuperAdmin = true;
          }
        }
        return signed;
      }
      const supabaseId = await verifySupabaseAccessTokenServerSide(token);
      if (supabaseId) {
        const allowed = await getAdminEmails();
        return {
          uid: supabaseId.uid,
          email: supabaseId.email,
          isSuperAdmin: isSuperAdminEmailAllowed(supabaseId.email, allowed)
        };
      }
      const firebaseId = await verifyFirebaseIdTokenServerSide(token);
      if (firebaseId) {
        const allowed = await getAdminEmails();
        return {
          uid: firebaseId.uid,
          email: firebaseId.email,
          isSuperAdmin: isSuperAdminEmailAllowed(firebaseId.email, allowed)
        };
      }
    }
    return null;
  }
  const optionalAuth = async (req, _res, next) => {
    req.actor = await resolveActorFromRequest(req) || void 0;
    next();
  };
  const requireAuth = async (req, res, next) => {
    const actor = await resolveActorFromRequest(req);
    if (!actor) {
      res.status(401).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E23\u0E30\u0E1A\u0E1A\u0E01\u0E48\u0E2D\u0E19\u0E14\u0E33\u0E40\u0E19\u0E34\u0E19\u0E01\u0E32\u0E23" });
      return;
    }
    req.actor = actor;
    next();
  };
  const requireSuperAdmin = async (req, res, next) => {
    const actor = await resolveActorFromRequest(req);
    if (!actor) {
      res.status(401).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E15\u0E31\u0E27\u0E15\u0E19 Super Admin \u0E01\u0E48\u0E2D\u0E19\u0E40\u0E02\u0E49\u0E32\u0E16\u0E36\u0E07\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E19\u0E35\u0E49" });
      return;
    }
    const allowed = await getAdminEmails();
    const isAdmin = actor.isSuperAdmin || isSuperAdminEmailAllowed(actor.email, allowed);
    if (!isAdmin) {
      res.status(403).json({ error: "\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E44\u0E21\u0E48\u0E40\u0E1E\u0E35\u0E22\u0E07\u0E1E\u0E2D: \u0E40\u0E09\u0E1E\u0E32\u0E30 Super Admin \u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19" });
      return;
    }
    req.actor = { ...actor, isSuperAdmin: true };
    next();
  };
  return { optionalAuth, requireAuth, requireSuperAdmin, resolveActorFromRequest };
}

// server/enterprise/commercialRepository.ts
import fs3 from "fs";
import os3 from "os";
import path3 from "path";
import { fileURLToPath as fileURLToPath2 } from "url";

// server/enterprise/slipRepository.ts
import crypto2 from "crypto";
import fs2 from "fs";
import os2 from "os";
import path2 from "path";
import { fileURLToPath } from "url";

// src/utils/promptpayQr.ts
function sanitizePromptPayTarget(input) {
  return String(input || "").replace(/[^0-9]/g, "");
}
function parsePromptPayTarget(input) {
  const raw = String(input || "").trim();
  const digits = sanitizePromptPayTarget(raw);
  if (!digits) return null;
  if (/^0[689]\d{8}$/.test(digits)) {
    return {
      raw,
      normalized: digits,
      type: "mobile",
      subTag: "01",
      emvValue: `0066${digits.slice(1)}`,
      displayText: `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
    };
  }
  if (/^66[689]\d{8}$/.test(digits)) {
    const local = `0${digits.slice(2)}`;
    return {
      raw,
      normalized: local,
      type: "mobile",
      subTag: "01",
      emvValue: `00${digits}`,
      displayText: `${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}`
    };
  }
  if (/^0066[689]\d{8}$/.test(digits)) {
    const local = `0${digits.slice(4)}`;
    return {
      raw,
      normalized: local,
      type: "mobile",
      subTag: "01",
      emvValue: digits,
      displayText: `${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}`
    };
  }
  if (/^\d{13}$/.test(digits)) {
    return {
      raw,
      normalized: digits,
      type: "national_id",
      subTag: "02",
      emvValue: digits,
      displayText: `${digits.slice(0, 1)}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-${digits.slice(10, 12)}-${digits.slice(12)}`
    };
  }
  if (/^\d{15}$/.test(digits)) {
    return {
      raw,
      normalized: digits,
      type: "ewallet",
      subTag: "03",
      emvValue: digits,
      displayText: digits
    };
  }
  return null;
}
function parsePriceAmountFromLabel(priceLabel) {
  const text = String(priceLabel || "").replace(/,/g, "");
  const match = text.match(/(\d+(?:\.\d{1,2})?)/);
  if (!match) return 0;
  const val = Number(match[1]);
  return Number.isFinite(val) && val > 0 ? val : 0;
}

// server/enterprise/slipRepository.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path2.dirname(__filename);
function resolveSlipStorePath() {
  const explicitDir = (process.env.ENTERPRISE_DATA_DIR || "").trim();
  if (explicitDir) {
    try {
      fs2.mkdirSync(explicitDir, { recursive: true });
      return path2.resolve(explicitDir, ".enterprise-slips.json");
    } catch {
    }
  }
  const isNodeTest = Boolean(process.env.NODE_TEST_CONTEXT) || process.execArgv.includes("--test") || process.argv.includes("--test");
  if (isNodeTest) {
    const tmpDir = path2.join(os2.tmpdir(), `tabletop-nexus-test-${process.pid}`);
    fs2.mkdirSync(tmpDir, { recursive: true });
    return path2.join(tmpDir, ".enterprise-slips.json");
  }
  if (process.env.VERCEL === "1" || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path2.join(os2.tmpdir(), "tabletop-nexus-slips.json");
  }
  return path2.resolve(__dirname, "../../.enterprise-slips.json");
}
var SLIP_STORE_FILE = resolveSlipStorePath();
function createEmptyStore() {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  return {
    promptPay: {
      target: "",
      accountName: "",
      updatedAt: nowIso
    },
    slipOk: {
      enabled: null,
      branchId: "",
      apiKey: "",
      updatedAt: nowIso
    },
    slips: []
  };
}
function loadSlipStore() {
  try {
    if (fs2.existsSync(SLIP_STORE_FILE)) {
      const parsed = JSON.parse(
        fs2.readFileSync(SLIP_STORE_FILE, "utf8")
      );
      const base = createEmptyStore();
      return {
        promptPay: {
          ...base.promptPay,
          ...parsed.promptPay || {}
        },
        slipOk: {
          ...base.slipOk,
          ...parsed.slipOk || {},
          enabled: typeof parsed.slipOk?.enabled === "boolean" ? parsed.slipOk.enabled : null
        },
        slips: Array.isArray(parsed.slips) ? parsed.slips : []
      };
    }
  } catch {
  }
  return createEmptyStore();
}
var slipStore = loadSlipStore();
var slipVerifyMutex = Promise.resolve();
function persistSlipStore() {
  try {
    const dir = path2.dirname(SLIP_STORE_FILE);
    fs2.mkdirSync(dir, { recursive: true });
    const tmpFile = `${SLIP_STORE_FILE}.tmp`;
    fs2.writeFileSync(tmpFile, JSON.stringify(slipStore, null, 2), "utf8");
    fs2.renameSync(tmpFile, SLIP_STORE_FILE);
  } catch {
  }
}
async function withSlipVerifyLock(fn) {
  const previous = slipVerifyMutex;
  let release;
  slipVerifyMutex = new Promise((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await fn();
  } finally {
    release();
  }
}
function maskSecretKey(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) return "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022";
  return `${trimmed.slice(0, 4)}\u2022\u2022\u2022\u2022${trimmed.slice(-4)}`;
}
function sanitizeIlikeTerm(raw) {
  return raw.trim().replace(/[%,()*]/g, "").slice(0, 80);
}
function isMissingV3SchemaError(err) {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || "");
  return code === "42703" || code === "42P01" || code === "PGRST204" || code === "PGRST205" || msg.includes("verified_slips") || msg.includes("promptpay_target") || msg.includes("slipok_");
}
var cachedV3Ready = null;
async function checkSupabaseV3SlipSchemaReady(force = false) {
  const sb = getSupabaseAdmin();
  if (!sb) return false;
  if (!force && cachedV3Ready && Date.now() - cachedV3Ready.checkedAt < 2e4) {
    return cachedV3Ready.ready;
  }
  const [cfgRes, slipsRes] = await Promise.all([
    sb.from("commercial_config").select("id, promptpay_target, slipok_enabled").eq("id", COMMERCIAL_CONFIG_ID).limit(1),
    sb.from("verified_slips").select("id").limit(1)
  ]);
  const ready = !cfgRes.error && !slipsRes.error;
  cachedV3Ready = { ready, checkedAt: Date.now() };
  return ready;
}
async function getPromptPayServerSettings() {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb.from("commercial_config").select("promptpay_target, promptpay_account_name, updated_at").eq("id", COMMERCIAL_CONFIG_ID).maybeSingle();
    if (!error && data) {
      return {
        target: String(data.promptpay_target || ""),
        accountName: String(data.promptpay_account_name || ""),
        updatedAt: String(data.updated_at || slipStore.promptPay.updatedAt)
      };
    }
    if (error && !isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }
  return { ...slipStore.promptPay };
}
async function updatePromptPayServerSettings(patch) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const current = await getPromptPayServerSettings();
  let nextTarget = current.target;
  let nextAccountName = current.accountName;
  if (patch.target !== void 0) {
    const trimmed = String(patch.target || "").trim();
    if (!trimmed) {
      nextTarget = "";
    } else {
      const parsed = parsePromptPayTarget(trimmed);
      if (!parsed) {
        throw new Error(
          "\u0E40\u0E25\u0E02\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E40\u0E1E\u0E22\u0E4C\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E01\u0E23\u0E2D\u0E01\u0E40\u0E1A\u0E2D\u0E23\u0E4C\u0E21\u0E37\u0E2D\u0E16\u0E37\u0E2D 10 \u0E2B\u0E25\u0E31\u0E01, \u0E40\u0E25\u0E02\u0E1A\u0E31\u0E15\u0E23 13 \u0E2B\u0E25\u0E31\u0E01 \u0E2B\u0E23\u0E37\u0E2D e-Wallet 15 \u0E2B\u0E25\u0E31\u0E01"
        );
      }
      nextTarget = parsed.normalized;
    }
  }
  if (patch.accountName !== void 0) {
    nextAccountName = String(patch.accountName || "").trim().slice(0, 80);
  }
  slipStore.promptPay = {
    target: nextTarget,
    accountName: nextAccountName,
    updatedAt: nowIso
  };
  persistSlipStore();
  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from("commercial_config").upsert({
      id: COMMERCIAL_CONFIG_ID,
      promptpay_target: nextTarget,
      promptpay_account_name: nextAccountName,
      updated_at: nowIso
    });
    if (error && !isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }
  return { ...slipStore.promptPay };
}
async function getEffectiveSlipOkCredentials() {
  const envBranch = (process.env.SLIPOK_BRANCH_ID || "").trim();
  const envKey = (process.env.SLIPOK_API_KEY || "").trim();
  const hasEnvCreds = Boolean(envBranch && envKey);
  let storedEnabled = slipStore.slipOk.enabled;
  let storedBranch = slipStore.slipOk.branchId.trim();
  let storedApiKey = slipStore.slipOk.apiKey.trim();
  let updatedAt = slipStore.slipOk.updatedAt;
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb.from("commercial_config").select("slipok_enabled, slipok_branch_id, slipok_api_key, updated_at").eq("id", COMMERCIAL_CONFIG_ID).maybeSingle();
    if (!error && data) {
      storedEnabled = typeof data.slipok_enabled === "boolean" ? data.slipok_enabled : null;
      storedBranch = String(data.slipok_branch_id || "").trim();
      storedApiKey = String(data.slipok_api_key || "").trim();
      updatedAt = String(data.updated_at || updatedAt);
    } else if (error && !isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }
  if (hasEnvCreds) {
    const envDisabledExplicitly = String(process.env.SLIPOK_ENABLED || "").toLowerCase() === "false";
    const enabled = storedEnabled !== null ? storedEnabled : !envDisabledExplicitly;
    return {
      enabled,
      branchId: envBranch,
      apiKey: envKey,
      managedByEnv: true,
      isConfigured: true,
      updatedAt
    };
  }
  const isConfigured = Boolean(storedBranch && storedApiKey);
  return {
    enabled: Boolean(storedEnabled === true && isConfigured),
    branchId: storedBranch,
    apiKey: storedApiKey,
    managedByEnv: false,
    isConfigured,
    updatedAt
  };
}
async function getPublicSlipOkAdminView() {
  const effective = await getEffectiveSlipOkCredentials();
  return {
    enabled: effective.enabled,
    branchId: effective.branchId,
    hasApiKey: Boolean(effective.apiKey),
    maskedApiKey: maskSecretKey(effective.apiKey),
    managedByEnv: effective.managedByEnv,
    isConfigured: effective.isConfigured,
    updatedAt: effective.updatedAt
  };
}
async function updateSlipOkServerSettings(patch) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const envBranch = (process.env.SLIPOK_BRANCH_ID || "").trim();
  const envKey = (process.env.SLIPOK_API_KEY || "").trim();
  const managedByEnv = Boolean(envBranch && envKey);
  const current = await getEffectiveSlipOkCredentials();
  let nextBranchId = managedByEnv ? current.branchId : current.branchId;
  let nextApiKey = managedByEnv ? current.apiKey : current.apiKey;
  let nextEnabled = typeof patch.enabled === "boolean" ? patch.enabled : current.enabled;
  if (!managedByEnv && patch.branchId !== void 0) {
    nextBranchId = String(patch.branchId || "").trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
  }
  if (!managedByEnv && patch.apiKey !== void 0) {
    const cleanKey = String(patch.apiKey || "").trim().slice(0, 256);
    if (cleanKey.length > 0) {
      nextApiKey = cleanKey;
      if (patch.enabled === void 0) {
        nextEnabled = true;
      }
    }
  }
  slipStore.slipOk = {
    enabled: nextEnabled,
    branchId: managedByEnv ? slipStore.slipOk.branchId : nextBranchId,
    apiKey: managedByEnv ? slipStore.slipOk.apiKey : nextApiKey,
    updatedAt: nowIso
  };
  persistSlipStore();
  const sb = getSupabaseAdmin();
  if (sb) {
    const dbPatch = {
      id: COMMERCIAL_CONFIG_ID,
      slipok_enabled: nextEnabled,
      updated_at: nowIso
    };
    if (!managedByEnv) {
      dbPatch.slipok_branch_id = nextBranchId;
      dbPatch.slipok_api_key = nextApiKey;
    }
    const { error } = await sb.from("commercial_config").upsert(dbPatch);
    if (error && !isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }
  return getPublicSlipOkAdminView();
}
async function isSlipOkReadyForPublicPayments() {
  const effective = await getEffectiveSlipOkCredentials();
  return Boolean(effective.enabled && effective.branchId && effective.apiKey);
}
function normalizeTransRef(raw) {
  return String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
}
function mapDbSlipRow(row) {
  return {
    id: String(row.id),
    transRef: String(row.trans_ref),
    tierId: String(row.tier_id) || "pro",
    tierName: String(row.tier_name || ""),
    expectedAmount: Number(row.expected_amount || 0),
    verifiedAmount: Number(row.verified_amount || 0),
    sendingBank: String(row.sending_bank || ""),
    receivingBank: String(row.receiving_bank || ""),
    senderName: String(row.sender_name || ""),
    receiverName: String(row.receiver_name || ""),
    transDate: String(row.trans_date || ""),
    transTime: String(row.trans_time || ""),
    issuedLicenseCode: String(row.issued_license_code || ""),
    status: "verified",
    createdAt: String(row.created_at || (/* @__PURE__ */ new Date()).toISOString())
  };
}
async function isTransRefAlreadyUsed(rawTransRef) {
  const clean = normalizeTransRef(rawTransRef);
  if (!clean) return false;
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb.from("verified_slips").select("id").eq("trans_ref", clean).limit(1);
    if (!error) {
      return Array.isArray(data) && data.length > 0;
    }
    if (!isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }
  return slipStore.slips.some((s) => normalizeTransRef(s.transRef) === clean);
}
async function recordVerifiedSlip(input) {
  const cleanRef = normalizeTransRef(input.transRef);
  if (!cleanRef) {
    throw new Error("\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E40\u0E25\u0E02\u0E2D\u0E49\u0E32\u0E07\u0E2D\u0E34\u0E07\u0E18\u0E38\u0E23\u0E01\u0E23\u0E23\u0E21 (transRef) \u0E43\u0E19\u0E2A\u0E25\u0E34\u0E1B");
  }
  if (await isTransRefAlreadyUsed(cleanRef)) {
    throw new Error("\u0E2A\u0E25\u0E34\u0E1B\u0E19\u0E35\u0E49\u0E16\u0E39\u0E01\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19\u0E40\u0E1B\u0E34\u0E14\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08\u0E44\u0E1B\u0E41\u0E25\u0E49\u0E27");
  }
  const entry = {
    ...input,
    id: `slip_${Date.now()}_${crypto2.randomBytes(3).toString("hex")}`,
    transRef: cleanRef,
    status: "verified",
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb.from("verified_slips").insert({
      id: entry.id,
      trans_ref: entry.transRef,
      tier_id: entry.tierId,
      tier_name: entry.tierName,
      expected_amount: entry.expectedAmount,
      verified_amount: entry.verifiedAmount,
      sending_bank: entry.sendingBank,
      receiving_bank: entry.receivingBank,
      sender_name: entry.senderName,
      receiver_name: entry.receiverName,
      trans_date: entry.transDate,
      trans_time: entry.transTime,
      issued_license_code: entry.issuedLicenseCode,
      status: "verified",
      created_at: entry.createdAt
    }).select("*").maybeSingle();
    if (!error && data) {
      return mapDbSlipRow(data);
    }
    if (error?.code === "23505") {
      throw new Error("\u0E2A\u0E25\u0E34\u0E1B\u0E19\u0E35\u0E49\u0E16\u0E39\u0E01\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19\u0E40\u0E1B\u0E34\u0E14\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08\u0E44\u0E1B\u0E41\u0E25\u0E49\u0E27");
    }
    if (error && !isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }
  slipStore.slips = [entry, ...slipStore.slips];
  persistSlipStore();
  return entry;
}
async function listVerifiedSlipsPaginated(params) {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.max(5, Math.min(50, Number(params.pageSize) || 15));
  const rawSearch = sanitizeIlikeTerm(params.search || "");
  const sb = getSupabaseAdmin();
  if (sb) {
    let q = sb.from("verified_slips").select("*", { count: "exact" });
    if (rawSearch) {
      q = q.or(
        `trans_ref.ilike.%${rawSearch}%,issued_license_code.ilike.%${rawSearch}%,sender_name.ilike.%${rawSearch}%,tier_name.ilike.%${rawSearch}%`
      );
    }
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await q.order("created_at", { ascending: false }).range(from, to);
    if (!error) {
      const totalCount2 = Number(count || 0);
      return {
        items: (data || []).map((r) => mapDbSlipRow(r)),
        totalCount: totalCount2,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(totalCount2 / pageSize))
      };
    }
    if (!isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }
  const search = rawSearch.toLowerCase();
  const filtered = slipStore.slips.filter((item) => {
    if (!search) return true;
    return item.transRef.toLowerCase().includes(search) || item.issuedLicenseCode.toLowerCase().includes(search) || item.senderName.toLowerCase().includes(search) || item.tierName.toLowerCase().includes(search);
  });
  const totalCount = filtered.length;
  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    totalCount,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / pageSize))
  };
}
function generateAutoCouponCode(tierId) {
  const prefix = tierId === "enterprise" ? "ENT" : tierId === "ultra" ? "ULTRA" : "PRO";
  const suffix = crypto2.randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${suffix}`;
}
var ALLOWED_SLIP_MIMES = /* @__PURE__ */ new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp"
]);
function parseSlipDataUrl(rawDataUrl, declaredMime) {
  const trimmed = String(rawDataUrl || "").trim();
  if (!trimmed) {
    throw new Error("\u0E01\u0E23\u0E38\u0E13\u0E32\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E23\u0E39\u0E1B\u0E20\u0E32\u0E1E\u0E2A\u0E25\u0E34\u0E1B\u0E42\u0E2D\u0E19\u0E40\u0E07\u0E34\u0E19");
  }
  let base64Part = trimmed;
  let mime = String(declaredMime || "image/jpeg").trim().toLowerCase();
  const dataUrlMatch = trimmed.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
  if (dataUrlMatch) {
    mime = dataUrlMatch[1].toLowerCase();
    base64Part = dataUrlMatch[2];
  }
  if (mime === "image/jpg") mime = "image/jpeg";
  if (!ALLOWED_SLIP_MIMES.has(mime)) {
    throw new Error("\u0E23\u0E2D\u0E07\u0E23\u0E31\u0E1A\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E44\u0E1F\u0E25\u0E4C\u0E23\u0E39\u0E1B\u0E2A\u0E25\u0E34\u0E1B JPG, PNG \u0E2B\u0E23\u0E37\u0E2D WEBP \u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19");
  }
  const buffer = Buffer.from(base64Part, "base64");
  if (buffer.byteLength < 128) {
    throw new Error("\u0E44\u0E1F\u0E25\u0E4C\u0E23\u0E39\u0E1B\u0E2A\u0E25\u0E34\u0E1B\u0E44\u0E21\u0E48\u0E2A\u0E21\u0E1A\u0E39\u0E23\u0E13\u0E4C \u0E01\u0E23\u0E38\u0E13\u0E32\u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07");
  }
  if (buffer.byteLength > 5 * 1024 * 1024) {
    throw new Error("\u0E44\u0E1F\u0E25\u0E4C\u0E23\u0E39\u0E1B\u0E2A\u0E25\u0E34\u0E1B\u0E15\u0E49\u0E2D\u0E07\u0E21\u0E35\u0E02\u0E19\u0E32\u0E14\u0E44\u0E21\u0E48\u0E40\u0E01\u0E34\u0E19 5 MB");
  }
  const extension = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  return { buffer, mimeType: mime, extension };
}
function mapSlipOkErrorCodeToThai(code, fallback) {
  switch (String(code || "")) {
    case "1002":
      return "\u0E01\u0E32\u0E23\u0E40\u0E0A\u0E37\u0E48\u0E2D\u0E21\u0E15\u0E48\u0E2D SlipOK API Key \u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E41\u0E08\u0E49\u0E07\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A";
    case "1007":
      return "\u0E44\u0E21\u0E48\u0E1E\u0E1A QR Code \u0E43\u0E19\u0E23\u0E39\u0E1B\u0E2A\u0E25\u0E34\u0E1B \u0E2B\u0E23\u0E37\u0E2D QR \u0E2B\u0E21\u0E14\u0E2D\u0E32\u0E22\u0E38 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E43\u0E0A\u0E49\u0E23\u0E39\u0E1B\u0E2A\u0E25\u0E34\u0E1B\u0E08\u0E32\u0E01\u0E41\u0E2D\u0E1B\u0E18\u0E19\u0E32\u0E04\u0E32\u0E23\u0E17\u0E35\u0E48\u0E04\u0E21\u0E0A\u0E31\u0E14";
    case "1012":
      return "\u0E2A\u0E25\u0E34\u0E1B\u0E19\u0E35\u0E49\u0E16\u0E39\u0E01\u0E15\u0E23\u0E27\u0E08\u0E2A\u0E2D\u0E1A\u0E0B\u0E49\u0E33\u0E41\u0E25\u0E49\u0E27\u0E43\u0E19\u0E23\u0E30\u0E1A\u0E1A \u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E43\u0E0A\u0E49\u0E0B\u0E49\u0E33\u0E44\u0E14\u0E49";
    case "1013":
      return "\u0E22\u0E2D\u0E14\u0E40\u0E07\u0E34\u0E19\u0E43\u0E19\u0E2A\u0E25\u0E34\u0E1B\u0E44\u0E21\u0E48\u0E15\u0E23\u0E07\u0E01\u0E31\u0E1A\u0E23\u0E32\u0E04\u0E32\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08\u0E17\u0E35\u0E48\u0E40\u0E25\u0E37\u0E2D\u0E01";
    case "1014":
      return "\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E1B\u0E25\u0E32\u0E22\u0E17\u0E32\u0E07\u0E43\u0E19\u0E2A\u0E25\u0E34\u0E1B\u0E44\u0E21\u0E48\u0E15\u0E23\u0E07\u0E01\u0E31\u0E1A\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E23\u0E31\u0E1A\u0E40\u0E07\u0E34\u0E19\u0E02\u0E2D\u0E07\u0E23\u0E49\u0E32\u0E19";
    default:
      return fallback || "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E15\u0E23\u0E27\u0E08\u0E2A\u0E2D\u0E1A\u0E2A\u0E25\u0E34\u0E1B\u0E44\u0E14\u0E49 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E15\u0E23\u0E27\u0E08\u0E2A\u0E2D\u0E1A\u0E23\u0E39\u0E1B\u0E20\u0E32\u0E1E\u0E41\u0E25\u0E30\u0E25\u0E2D\u0E07\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07";
  }
}
async function verifySlipImageWithSlipOk(params) {
  const creds = await getEffectiveSlipOkCredentials();
  if (!creds.enabled || !creds.branchId || !creds.apiKey) {
    return {
      ok: false,
      errorCode: "SLIPOK_NOT_CONFIGURED",
      message: "\u0E23\u0E30\u0E1A\u0E1A\u0E15\u0E23\u0E27\u0E08\u0E2A\u0E25\u0E34\u0E1B\u0E2D\u0E31\u0E15\u0E42\u0E19\u0E21\u0E31\u0E15\u0E34\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E40\u0E1B\u0E34\u0E14\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E2A\u0E48\u0E07\u0E2A\u0E25\u0E34\u0E1B\u0E17\u0E32\u0E07 LINE \u0E41\u0E17\u0E19"
    };
  }
  const formData = new FormData();
  const blob = new Blob([new Uint8Array(params.imageBuffer)], {
    type: params.mimeType
  });
  formData.append("files", blob, `slip.${params.extension}`);
  formData.append("log", "true");
  if (params.expectedAmount > 0) {
    formData.append("amount", params.expectedAmount.toFixed(2));
  }
  const endpoint = `https://api.slipok.com/api/line/apikey/${encodeURIComponent(
    creds.branchId
  )}`;
  const doFetch = params.fetcher || fetch;
  let response;
  try {
    response = await doFetch(endpoint, {
      method: "POST",
      headers: {
        "x-authorization": creds.apiKey
      },
      body: formData,
      signal: AbortSignal.timeout(15e3)
    });
  } catch {
    return {
      ok: false,
      errorCode: "NETWORK_ERROR",
      message: "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E40\u0E0A\u0E37\u0E48\u0E2D\u0E21\u0E15\u0E48\u0E2D\u0E23\u0E30\u0E1A\u0E1A\u0E15\u0E23\u0E27\u0E08\u0E2A\u0E25\u0E34\u0E1B SlipOK \u0E44\u0E14\u0E49\u0E43\u0E19\u0E02\u0E13\u0E30\u0E19\u0E35\u0E49 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07"
    };
  }
  let body = {};
  try {
    body = await response.json();
  } catch {
    return {
      ok: false,
      errorCode: "INVALID_RESPONSE",
      message: "\u0E44\u0E14\u0E49\u0E23\u0E31\u0E1A\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E15\u0E2D\u0E1A\u0E01\u0E25\u0E31\u0E1A\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07\u0E08\u0E32\u0E01 SlipOK"
    };
  }
  const rawCode = body.code !== void 0 ? String(body.code) : void 0;
  const dataObj = body.data && typeof body.data === "object" ? body.data : null;
  if (!response.ok || body.success === false || !dataObj || dataObj.success === false) {
    return {
      ok: false,
      errorCode: rawCode,
      message: mapSlipOkErrorCodeToThai(
        rawCode,
        typeof body.message === "string" ? body.message : void 0
      )
    };
  }
  const transRef = normalizeTransRef(String(dataObj.transRef || ""));
  const verifiedAmount = Number(dataObj.amount || 0);
  if (!transRef) {
    return {
      ok: false,
      errorCode: "MISSING_TRANS_REF",
      message: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E40\u0E25\u0E02\u0E2D\u0E49\u0E32\u0E07\u0E2D\u0E34\u0E07\u0E18\u0E38\u0E23\u0E01\u0E23\u0E23\u0E21\u0E43\u0E19\u0E1C\u0E25\u0E15\u0E23\u0E27\u0E08\u0E2A\u0E25\u0E34\u0E1B"
    };
  }
  if (params.expectedAmount > 0 && verifiedAmount + 0.01 < params.expectedAmount) {
    return {
      ok: false,
      errorCode: "1013",
      message: `\u0E22\u0E2D\u0E14\u0E42\u0E2D\u0E19\u0E43\u0E19\u0E2A\u0E25\u0E34\u0E1B (${verifiedAmount.toLocaleString()} \u0E1A\u0E32\u0E17) \u0E19\u0E49\u0E2D\u0E22\u0E01\u0E27\u0E48\u0E32\u0E23\u0E32\u0E04\u0E32\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 (${params.expectedAmount.toLocaleString()} \u0E1A\u0E32\u0E17)`
    };
  }
  if (await isTransRefAlreadyUsed(transRef)) {
    return {
      ok: false,
      errorCode: "1012",
      message: "\u0E2A\u0E25\u0E34\u0E1B\u0E19\u0E35\u0E49\u0E16\u0E39\u0E01\u0E43\u0E0A\u0E49\u0E40\u0E1B\u0E34\u0E14\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08\u0E44\u0E1B\u0E41\u0E25\u0E49\u0E27 \u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E43\u0E0A\u0E49\u0E0B\u0E49\u0E33\u0E44\u0E14\u0E49"
    };
  }
  const senderObj = dataObj.sender && typeof dataObj.sender === "object" ? dataObj.sender : {};
  const receiverObj = dataObj.receiver && typeof dataObj.receiver === "object" ? dataObj.receiver : {};
  return {
    ok: true,
    transRef,
    verifiedAmount,
    sendingBank: String(dataObj.sendingBank || ""),
    receivingBank: String(dataObj.receivingBank || ""),
    senderName: String(senderObj.displayName || ""),
    receiverName: String(receiverObj.displayName || ""),
    transDate: String(dataObj.transDate || ""),
    transTime: String(dataObj.transTime || "")
  };
}

// server/enterprise/commercialRepository.ts
var __filename2 = fileURLToPath2(import.meta.url);
var __dirname2 = path3.dirname(__filename2);
function resolveCommercialFallbackFile() {
  const explicitDir = (process.env.ENTERPRISE_DATA_DIR || "").trim();
  if (explicitDir) {
    fs3.mkdirSync(explicitDir, { recursive: true });
    return path3.resolve(explicitDir, ".enterprise-commercial.json");
  }
  const isNodeTest = Boolean(process.env.NODE_TEST_CONTEXT) || process.execArgv.includes("--test") || process.argv.includes("--test");
  if (isNodeTest) {
    const tmpDir = path3.join(os3.tmpdir(), `tabletop-nexus-test-${process.pid}`);
    fs3.mkdirSync(tmpDir, { recursive: true });
    return path3.join(tmpDir, ".enterprise-commercial.json");
  }
  if (process.env.VERCEL === "1" || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path3.join(os3.tmpdir(), "tabletop-nexus-commercial.json");
  }
  return path3.resolve(__dirname2, "../../.enterprise-commercial.json");
}
var FALLBACK_FILE = resolveCommercialFallbackFile();
function createInitialFallbackState() {
  return {
    config: buildDefaultCommercialConfig(),
    adminPinHash: "",
    users: {},
    licenses: {},
    seatClaims: [],
    auditLogs: []
  };
}
var fallbackState = loadFallbackState();
function loadFallbackState() {
  try {
    if (fs3.existsSync(FALLBACK_FILE)) {
      const parsed = JSON.parse(
        fs3.readFileSync(FALLBACK_FILE, "utf8")
      );
      const base = createInitialFallbackState();
      return {
        config: {
          ...base.config,
          ...parsed.config || {},
          packageTiers: sanitizePackageTiers(parsed.config?.packageTiers),
          howToPlayCards: sanitizeHowToPlayCards(parsed.config?.howToPlayCards),
          adminEmails: Array.from(
            /* @__PURE__ */ new Set([
              PRIMARY_SUPER_ADMIN_EMAIL,
              ...(parsed.config?.adminEmails || []).map(normalizeEmail).filter(Boolean)
            ])
          )
        },
        adminPinHash: typeof parsed.adminPinHash === "string" ? parsed.adminPinHash : "",
        users: parsed.users || {},
        licenses: parsed.licenses || {},
        seatClaims: Array.isArray(parsed.seatClaims) ? parsed.seatClaims : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : []
      };
    }
  } catch {
  }
  return createInitialFallbackState();
}
function persistFallbackState() {
  try {
    fs3.writeFileSync(FALLBACK_FILE, JSON.stringify(fallbackState, null, 2), "utf8");
  } catch {
  }
}
var scopeLocks = /* @__PURE__ */ new Map();
async function withScopeLock(key, fn) {
  const prev = scopeLocks.get(key) || Promise.resolve();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => gate);
  scopeLocks.set(key, chained);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (scopeLocks.get(key) === chained) {
      scopeLocks.delete(key);
    }
  }
}
function sanitizeIlikeTerm2(raw) {
  return raw.trim().replace(/[%,()*]/g, "").slice(0, 80);
}
function mapSeatClaimsToConfigFields(claims, leaderUid) {
  const ordered = [...claims].sort((a, b) => a.claimedAt.localeCompare(b.claimedAt));
  const uids = [];
  const names = {};
  for (const c of ordered) {
    if (!uids.includes(c.userUid)) {
      uids.push(c.userUid);
      names[c.userUid] = c.accountName || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19";
    }
  }
  const effectiveLeader = leaderUid && uids.includes(leaderUid) ? leaderUid : uids[0] || "";
  return { uids, names, effectiveLeader };
}
async function appendAuditLog(params) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const entry = {
    id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    actorUid: params.actor?.uid || "system",
    actorEmail: normalizeEmail(params.actor?.email) || "system",
    actionType: params.actionType,
    targetType: params.targetType,
    targetId: params.targetId,
    summaryTh: params.summaryTh,
    metadata: params.metadata || {},
    createdAt: nowIso
  };
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb.from("admin_audit_logs").insert({
      actor_uid: entry.actorUid,
      actor_email: entry.actorEmail,
      action_type: entry.actionType,
      target_type: entry.targetType,
      target_id: entry.targetId,
      summary_th: entry.summaryTh,
      metadata: entry.metadata,
      created_at: entry.createdAt
    }).select("id, created_at").maybeSingle();
    if (data?.id) {
      entry.id = String(data.id);
      entry.createdAt = String(data.created_at || nowIso);
    }
    return entry;
  }
  fallbackState.auditLogs.unshift(entry);
  if (fallbackState.auditLogs.length > 5e3) {
    fallbackState.auditLogs.length = 5e3;
  }
  persistFallbackState();
  return entry;
}
async function getCommercialConfig() {
  const sb = getSupabaseAdmin();
  if (sb) {
    const [
      { data: cfgRow },
      { data: mediaRow },
      { data: claimRows, count: totalSeatCount }
    ] = await Promise.all([
      sb.from("commercial_config").select("*").eq("id", COMMERCIAL_CONFIG_ID).maybeSingle(),
      sb.from("commercial_config").select("package_tiers").eq("id", LANDING_MEDIA_CONFIG_ID).maybeSingle(),
      sb.from("active_seat_claims").select("user_uid, account_name, is_leader, claimed_at", { count: "exact" }).eq("scope_type", "global").eq("scope_id", COMMERCIAL_CONFIG_ID).order("claimed_at", { ascending: true }).limit(500)
    ]);
    const defaults = buildDefaultCommercialConfig();
    const claims = (claimRows || []).map((r) => ({
      scopeType: "global",
      scopeId: COMMERCIAL_CONFIG_ID,
      userUid: String(r.user_uid),
      accountName: String(r.account_name || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19"),
      isLeader: Boolean(r.is_leader),
      claimedAt: String(r.claimed_at || (/* @__PURE__ */ new Date()).toISOString())
    }));
    const { uids: uids2, names: names2, effectiveLeader: effectiveLeader2 } = mapSeatClaimsToConfigFields(
      claims,
      String(cfgRow?.leader_uid || "")
    );
    const tiers = sanitizePackageTiers(cfgRow?.package_tiers || DEFAULT_PACKAGE_TIERS);
    const [ppSettings2, slipOkReady2] = await Promise.all([
      getPromptPayServerSettings(),
      isSlipOkReadyForPublicPayments()
    ]);
    return {
      id: COMMERCIAL_CONFIG_ID,
      baseMaxSeats: Number(cfgRow?.base_max_seats) || defaults.baseMaxSeats,
      enforceGlobalQuota: typeof cfgRow?.enforce_global_quota === "boolean" ? cfgRow.enforce_global_quota : defaults.enforceGlobalQuota,
      excludeIpadFromQuota: typeof cfgRow?.exclude_ipad_from_quota === "boolean" ? cfgRow.exclude_ipad_from_quota : defaults.excludeIpadFromQuota,
      activeSeatUids: uids2,
      activeSeatNames: names2,
      activeSeatCount: typeof totalSeatCount === "number" ? totalSeatCount : uids2.length,
      leaderUid: effectiveLeader2,
      adminEmails: Array.from(
        /* @__PURE__ */ new Set([
          PRIMARY_SUPER_ADMIN_EMAIL,
          ...(Array.isArray(cfgRow?.admin_emails) ? cfgRow.admin_emails : []).map((e) => normalizeEmail(String(e))).filter(Boolean)
        ])
      ),
      gateHeadline: String(cfgRow?.gate_headline || defaults.gateHeadline),
      announcement: String(cfgRow?.announcement || defaults.announcement),
      contactLine: String(cfgRow?.contact_line || defaults.contactLine),
      promptPayInfo: String(cfgRow?.promptpay_info || defaults.promptPayInfo),
      promptPayTarget: ppSettings2.target,
      promptPayAccountName: ppSettings2.accountName,
      slipOkEnabled: slipOkReady2,
      packageTiers: tiers,
      howToPlayCards: sanitizeHowToPlayCards(mediaRow?.package_tiers),
      updatedAt: String(cfgRow?.updated_at || defaults.updatedAt),
      hasPinConfigured: isEnvPinConfigured() || Boolean(fallbackState.adminPinHash),
      pinManagedByEnv: isEnvPinConfigured()
    };
  }
  const globalClaims = fallbackState.seatClaims.filter(
    (c) => c.scopeType === "global" && c.scopeId === COMMERCIAL_CONFIG_ID
  );
  const { uids, names, effectiveLeader } = mapSeatClaimsToConfigFields(
    globalClaims,
    fallbackState.config.leaderUid
  );
  fallbackState.config.activeSeatUids = uids.slice(0, 500);
  fallbackState.config.activeSeatNames = names;
  fallbackState.config.leaderUid = effectiveLeader;
  const [ppSettings, slipOkReady] = await Promise.all([
    getPromptPayServerSettings(),
    isSlipOkReadyForPublicPayments()
  ]);
  return {
    ...fallbackState.config,
    promptPayTarget: ppSettings.target || fallbackState.config.promptPayTarget || "",
    promptPayAccountName: ppSettings.accountName || fallbackState.config.promptPayAccountName || "",
    slipOkEnabled: slipOkReady,
    packageTiers: sanitizePackageTiers(fallbackState.config.packageTiers),
    howToPlayCards: sanitizeHowToPlayCards(fallbackState.config.howToPlayCards),
    activeSeatCount: uids.length,
    hasPinConfigured: isEnvPinConfigured() || Boolean(fallbackState.adminPinHash),
    pinManagedByEnv: isEnvPinConfigured()
  };
}
async function evaluateHostRoomEntitlement(params) {
  const cfg = await getCommercialConfig();
  const tiers = sanitizePackageTiers(cfg.packageTiers);
  const hostUid = (params.actor?.uid || params.hostUid || "").trim();
  const userProfile = hostUid ? await getUserByUid(hostUid) : null;
  const isAdmin = Boolean(params.actor?.isSuperAdmin) || Boolean(userProfile?.isSuperAdmin) || userProfile?.packageTier === "super_admin" || (userProfile?.email ? cfg.adminEmails.includes(normalizeEmail(userProfile.email)) : false);
  if (isAdmin) {
    const highest = tiers[tiers.length - 1] || DEFAULT_PACKAGE_TIERS[3];
    return {
      allowed: true,
      isSuperAdmin: true,
      tierId: "super_admin",
      tierName: "Super Admin",
      maxSeats: Math.max(20, highest.maxSeats)
    };
  }
  const coreTierId = normalizeCorePackageTier(userProfile?.packageTier);
  const tier = tiers.find((t) => t.id === coreTierId) || tiers[0];
  const gameId = String(params.gameId || "").trim();
  if (gameId && !isGameAllowedInTier(tier, gameId)) {
    const minUnlockTier = tiers.find((t) => isGameAllowedInTier(t, gameId));
    const unlockHint = minUnlockTier ? `\u0E1B\u0E25\u0E14\u0E25\u0E47\u0E2D\u0E01\u0E15\u0E31\u0E49\u0E07\u0E41\u0E15\u0E48\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 ${minUnlockTier.name}` : "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E15\u0E34\u0E14\u0E15\u0E48\u0E2D\u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E1B\u0E25\u0E14\u0E25\u0E47\u0E2D\u0E01\u0E40\u0E01\u0E21\u0E19\u0E35\u0E49";
    return {
      allowed: false,
      isSuperAdmin: false,
      tierId: tier.id,
      tierName: tier.name,
      maxSeats: tier.maxSeats,
      reason: `\u0E40\u0E01\u0E21\u0E19\u0E35\u0E49\u0E16\u0E39\u0E01\u0E25\u0E47\u0E2D\u0E01\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 ${tier.name} (${unlockHint})`
    };
  }
  return {
    allowed: true,
    isSuperAdmin: false,
    tierId: tier.id,
    tierName: tier.name,
    maxSeats: tier.maxSeats
  };
}
async function listActiveSeatsPaginated(params) {
  const scopeType = params.scopeType || "global";
  const scopeId = scopeType === "license" ? normalizeLicenseCode(params.scopeId) : COMMERCIAL_CONFIG_ID;
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.max(5, Math.min(100, Number(params.pageSize) || 20));
  const search = sanitizeIlikeTerm2(params.search || "");
  const cfg = await getCommercialConfig();
  const effectiveLeader = scopeType === "global" ? cfg.leaderUid : "";
  const sb = getSupabaseAdmin();
  if (sb) {
    let q = sb.from("active_seat_claims").select("user_uid, account_name, is_leader, claimed_at", { count: "exact" }).eq("scope_type", scopeType).eq("scope_id", scopeId);
    if (search) {
      q = q.or(`account_name.ilike.%${search}%,user_uid.ilike.%${search}%`);
    }
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await q.order("claimed_at", { ascending: true }).range(from, to);
    if (error) throw new Error(error.message);
    const totalCount2 = Number(count || 0);
    const items = (data || []).map((row, idx) => {
      const uid = String(row.user_uid);
      return {
        seatNumber: from + idx + 1,
        uid,
        accountName: String(row.account_name || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19"),
        isLeader: Boolean(row.is_leader) || Boolean(effectiveLeader) && effectiveLeader === uid,
        claimedAt: String(row.claimed_at || (/* @__PURE__ */ new Date()).toISOString())
      };
    });
    return {
      items,
      totalCount: totalCount2,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount2 / pageSize))
    };
  }
  const ordered = fallbackState.seatClaims.filter((c) => c.scopeType === scopeType && c.scopeId === scopeId).sort((a, b) => a.claimedAt.localeCompare(b.claimedAt));
  const ranked = ordered.map((c, idx) => ({
    seatNumber: idx + 1,
    uid: c.userUid,
    accountName: c.accountName || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19",
    isLeader: c.isLeader || (effectiveLeader ? effectiveLeader === c.userUid : idx === 0),
    claimedAt: c.claimedAt
  }));
  const needle = search.toLowerCase();
  const filtered = needle ? ranked.filter(
    (r) => r.accountName.toLowerCase().includes(needle) || r.uid.toLowerCase().includes(needle)
  ) : ranked;
  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    totalCount,
    page: safePage,
    pageSize,
    totalPages
  };
}
async function getAllowedAdminEmails() {
  const cfg = await getCommercialConfig();
  return cfg.adminEmails;
}
async function getPinAuthStatus() {
  const pinManagedByEnv = isEnvPinConfigured();
  const hasPinConfigured = pinManagedByEnv || Boolean(fallbackState.adminPinHash);
  return {
    pinManagedByEnv,
    hasPinConfigured,
    requiresInitialClaim: !hasPinConfigured
  };
}
async function claimInitialAdminPin(email, newPin) {
  if (isEnvPinConfigured()) {
    return { ok: false, error: "\u0E23\u0E2B\u0E31\u0E2A PIN \u0E16\u0E39\u0E01\u0E01\u0E33\u0E2B\u0E19\u0E14\u0E1C\u0E48\u0E32\u0E19 Environment Variable \u0E41\u0E25\u0E49\u0E27" };
  }
  if (fallbackState.adminPinHash) {
    return { ok: false, error: "\u0E23\u0E30\u0E1A\u0E1A\u0E21\u0E35\u0E01\u0E32\u0E23\u0E15\u0E31\u0E49\u0E07\u0E23\u0E2B\u0E31\u0E2A PIN \u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19\u0E40\u0E23\u0E35\u0E22\u0E1A\u0E23\u0E49\u0E2D\u0E22\u0E41\u0E25\u0E49\u0E27" };
  }
  const cleanPin = newPin.trim();
  if (cleanPin.length < 4 || cleanPin.length > 32) {
    return { ok: false, error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E01\u0E33\u0E2B\u0E19\u0E14\u0E23\u0E2B\u0E31\u0E2A PIN \u0E2D\u0E22\u0E48\u0E32\u0E07\u0E19\u0E49\u0E2D\u0E22 4 \u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23" };
  }
  fallbackState.adminPinHash = hashPinScrypt(cleanPin);
  persistFallbackState();
  await appendAuditLog({
    actor: { uid: `admin_${normalizeEmail(email)}`, email },
    actionType: "ADMIN_AUTH",
    targetType: "commercial_config",
    targetId: COMMERCIAL_CONFIG_ID,
    summaryTh: `\u0E15\u0E31\u0E49\u0E07\u0E04\u0E48\u0E32\u0E23\u0E2B\u0E31\u0E2A PIN \u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19\u0E04\u0E23\u0E31\u0E49\u0E07\u0E41\u0E23\u0E01\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08\u0E42\u0E14\u0E22 ${normalizeEmail(email)}`
  });
  return { ok: true };
}
function verifyServerAdminPin(inputPin) {
  if (isEnvPinConfigured()) {
    return verifyEnvPin(inputPin);
  }
  if (!fallbackState.adminPinHash) return false;
  return verifyPinScrypt(inputPin.trim(), fallbackState.adminPinHash);
}
async function updateServerAdminPin(newPin, actor) {
  if (isEnvPinConfigured()) {
    return {
      ok: false,
      error: "\u0E23\u0E2B\u0E31\u0E2A PIN \u0E16\u0E39\u0E01\u0E04\u0E27\u0E1A\u0E04\u0E38\u0E21\u0E42\u0E14\u0E22 SUPER_ADMIN_PIN \u0E1A\u0E19\u0E40\u0E0B\u0E34\u0E23\u0E4C\u0E1F\u0E40\u0E27\u0E2D\u0E23\u0E4C"
    };
  }
  const cleanPin = newPin.trim();
  if (cleanPin.length < 4 || cleanPin.length > 32) {
    return { ok: false, error: "\u0E23\u0E2B\u0E31\u0E2A PIN \u0E15\u0E49\u0E2D\u0E07\u0E21\u0E35 4\u201332 \u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23" };
  }
  fallbackState.adminPinHash = hashPinScrypt(cleanPin);
  persistFallbackState();
  await appendAuditLog({
    actor,
    actionType: "STOREFRONT_UPDATED",
    targetType: "commercial_config",
    targetId: COMMERCIAL_CONFIG_ID,
    summaryTh: "\u0E2D\u0E31\u0E1B\u0E40\u0E14\u0E15\u0E23\u0E2B\u0E31\u0E2A PIN \u0E2A\u0E33\u0E23\u0E2D\u0E07\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A Super Admin \u0E40\u0E23\u0E35\u0E22\u0E1A\u0E23\u0E49\u0E2D\u0E22"
  });
  return { ok: true };
}
async function updateCommercialConfig(patch, actor) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const current = await getCommercialConfig();
  const nextAdminEmails = patch.adminEmails ? Array.from(
    /* @__PURE__ */ new Set([
      PRIMARY_SUPER_ADMIN_EMAIL,
      ...patch.adminEmails.map(normalizeEmail).filter(Boolean)
    ])
  ) : current.adminEmails;
  const nextBaseSeats = patch.baseMaxSeats !== void 0 ? Math.max(1, Math.min(1e5, Math.round(Number(patch.baseMaxSeats) || 4))) : current.baseMaxSeats;
  const hasPackageTiersPatch = Array.isArray(patch.packageTiers);
  const nextPackageTiers = hasPackageTiersPatch ? sanitizePackageTiers(patch.packageTiers) : sanitizePackageTiers(current.packageTiers);
  const hasHowToPlayCardsPatch = Array.isArray(patch.howToPlayCards);
  const nextHowToPlayCards = hasHowToPlayCardsPatch ? sanitizeHowToPlayCards(patch.howToPlayCards) : sanitizeHowToPlayCards(current.howToPlayCards);
  if (patch.promptPayTarget !== void 0 || patch.promptPayAccountName !== void 0) {
    await updatePromptPayServerSettings({
      target: patch.promptPayTarget,
      accountName: patch.promptPayAccountName
    });
  }
  const sb = getSupabaseAdmin();
  if (sb) {
    const dbPatch = {
      id: COMMERCIAL_CONFIG_ID,
      base_max_seats: nextBaseSeats,
      enforce_global_quota: patch.enforceGlobalQuota !== void 0 ? Boolean(patch.enforceGlobalQuota) : current.enforceGlobalQuota,
      exclude_ipad_from_quota: patch.excludeIpadFromQuota !== void 0 ? Boolean(patch.excludeIpadFromQuota) : current.excludeIpadFromQuota,
      leader_uid: patch.resetAllSeats ? "" : patch.leaderUid !== void 0 ? patch.leaderUid : current.leaderUid,
      admin_emails: nextAdminEmails,
      gate_headline: patch.gateHeadline !== void 0 ? patch.gateHeadline : current.gateHeadline,
      announcement: patch.announcement !== void 0 ? patch.announcement : current.announcement,
      contact_line: patch.contactLine !== void 0 ? patch.contactLine : current.contactLine,
      promptpay_info: patch.promptPayInfo !== void 0 ? patch.promptPayInfo : current.promptPayInfo,
      package_tiers: nextPackageTiers,
      updated_at: nowIso
    };
    const { error } = await sb.from("commercial_config").upsert(dbPatch);
    if (error) throw new Error(error.message);
    if (hasHowToPlayCardsPatch) {
      const { error: mediaErr } = await sb.from("commercial_config").upsert({
        id: LANDING_MEDIA_CONFIG_ID,
        package_tiers: nextHowToPlayCards,
        updated_at: nowIso
      });
      if (mediaErr) throw new Error(mediaErr.message);
    }
    if (patch.resetAllSeats) {
      await sb.from("active_seat_claims").delete().eq("scope_type", "global").eq("scope_id", COMMERCIAL_CONFIG_ID);
    }
  } else {
    fallbackState.config = {
      ...fallbackState.config,
      baseMaxSeats: nextBaseSeats,
      enforceGlobalQuota: patch.enforceGlobalQuota !== void 0 ? Boolean(patch.enforceGlobalQuota) : fallbackState.config.enforceGlobalQuota,
      excludeIpadFromQuota: patch.excludeIpadFromQuota !== void 0 ? Boolean(patch.excludeIpadFromQuota) : fallbackState.config.excludeIpadFromQuota,
      leaderUid: patch.resetAllSeats ? "" : patch.leaderUid !== void 0 ? patch.leaderUid : fallbackState.config.leaderUid,
      adminEmails: nextAdminEmails,
      gateHeadline: patch.gateHeadline !== void 0 ? patch.gateHeadline : fallbackState.config.gateHeadline,
      announcement: patch.announcement !== void 0 ? patch.announcement : fallbackState.config.announcement,
      contactLine: patch.contactLine !== void 0 ? patch.contactLine : fallbackState.config.contactLine,
      contactUrl: patch.contactUrl !== void 0 ? patch.contactUrl : fallbackState.config.contactUrl,
      promptPayInfo: patch.promptPayInfo !== void 0 ? patch.promptPayInfo : fallbackState.config.promptPayInfo,
      packageTiers: nextPackageTiers,
      howToPlayCards: nextHowToPlayCards,
      updatedAt: nowIso
    };
    if (patch.resetAllSeats) {
      fallbackState.seatClaims = fallbackState.seatClaims.filter(
        (c) => !(c.scopeType === "global" && c.scopeId === COMMERCIAL_CONFIG_ID)
      );
    }
    persistFallbackState();
  }
  const isQuotaAction = patch.baseMaxSeats !== void 0 || patch.enforceGlobalQuota !== void 0 || patch.excludeIpadFromQuota !== void 0 || patch.resetAllSeats;
  const actionType = hasPackageTiersPatch ? "PACKAGES_UPDATED" : isQuotaAction ? "QUOTA_UPDATED" : "STOREFRONT_UPDATED";
  const summaryTh = patch.resetAllSeats ? "\u0E23\u0E35\u0E40\u0E0B\u0E47\u0E15\u0E17\u0E35\u0E48\u0E19\u0E31\u0E48\u0E07 Active Accounts \u0E01\u0E25\u0E32\u0E07\u0E17\u0E31\u0E49\u0E07\u0E2B\u0E21\u0E14\u0E40\u0E1B\u0E47\u0E19 0 \u0E17\u0E35\u0E48\u0E19\u0E31\u0E48\u0E07" : hasPackageTiersPatch ? `\u0E2D\u0E31\u0E1B\u0E40\u0E14\u0E15\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08\u0E41\u0E25\u0E30\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E25\u0E47\u0E2D\u0E01\u0E40\u0E01\u0E21 (${nextPackageTiers.map((t) => `${t.name}:${t.maxSeats}\u0E04\u0E19/${t.allowedGames.length}\u0E40\u0E01\u0E21`).join(" \xB7 ")})` : isQuotaAction ? `\u0E2D\u0E31\u0E1B\u0E40\u0E14\u0E15\u0E42\u0E04\u0E27\u0E15\u0E32\u0E01\u0E25\u0E32\u0E07\u0E40\u0E1B\u0E47\u0E19 ${nextBaseSeats} \u0E17\u0E35\u0E48\u0E19\u0E31\u0E48\u0E07 (\u0E1A\u0E31\u0E07\u0E04\u0E31\u0E1A\u0E43\u0E0A\u0E49: ${patch.enforceGlobalQuota ?? current.enforceGlobalQuota ? "\u0E40\u0E1B\u0E34\u0E14" : "\u0E1B\u0E34\u0E14"})` : "\u0E2D\u0E31\u0E1B\u0E40\u0E14\u0E15\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E1B\u0E23\u0E30\u0E01\u0E32\u0E28\u0E2B\u0E19\u0E49\u0E32\u0E23\u0E49\u0E32\u0E19 \u0E0A\u0E48\u0E2D\u0E07\u0E17\u0E32\u0E07\u0E15\u0E34\u0E14\u0E15\u0E48\u0E2D \u0E2B\u0E23\u0E37\u0E2D\u0E23\u0E32\u0E22\u0E0A\u0E37\u0E48\u0E2D Super Admin";
  await appendAuditLog({
    actor,
    actionType,
    targetType: "commercial_config",
    targetId: COMMERCIAL_CONFIG_ID,
    summaryTh,
    metadata: {
      baseMaxSeats: nextBaseSeats,
      resetAllSeats: Boolean(patch.resetAllSeats),
      ...hasPackageTiersPatch ? {
        tiers: nextPackageTiers.map((t) => ({
          id: t.id,
          maxSeats: t.maxSeats,
          gameCount: t.allowedGames.length,
          allowAllGames: Boolean(t.allowAllGames)
        }))
      } : {}
    }
  });
  return getCommercialConfig();
}
async function upsertUserProfile(profile) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const cfg = await getCommercialConfig();
  const normEmail = normalizeEmail(profile.email);
  const autoSuperAdmin = Boolean(profile.isSuperAdmin) || normEmail.length > 0 && cfg.adminEmails.includes(normEmail);
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: existing2 } = await sb.from("users").select("*").eq("uid", profile.uid).maybeSingle();
    const row = {
      uid: profile.uid,
      account_name: profile.accountName?.trim() || existing2?.account_name || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19",
      email: normEmail || existing2?.email || null,
      avatar_url: profile.avatarUrl !== void 0 ? profile.avatarUrl : existing2?.avatar_url || null,
      elo: Number(profile.elo ?? existing2?.elo ?? 1200),
      matches_played: Number(profile.matchesPlayed ?? existing2?.matches_played ?? 0),
      wins: Number(profile.wins ?? existing2?.wins ?? 0),
      package_tier: autoSuperAdmin ? "super_admin" : profile.packageTier || existing2?.package_tier || "free_4",
      license_code: profile.licenseCode !== void 0 ? profile.licenseCode : existing2?.license_code || null,
      is_super_admin: autoSuperAdmin || Boolean(existing2?.is_super_admin),
      is_banned: profile.isBanned !== void 0 ? Boolean(profile.isBanned) : Boolean(existing2?.is_banned),
      ban_reason: profile.banReason !== void 0 ? profile.banReason : existing2?.ban_reason || "",
      last_seen_at: nowIso,
      created_at: existing2?.created_at || profile.createdAt || nowIso,
      updated_at: nowIso
    };
    const { error } = await sb.from("users").upsert(row);
    if (error) throw new Error(error.message);
    return mapDbUserRow(row);
  }
  const existing = fallbackState.users[profile.uid];
  const merged = {
    uid: profile.uid,
    accountName: profile.accountName?.trim() || existing?.accountName || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19",
    email: normEmail || existing?.email,
    avatarUrl: profile.avatarUrl !== void 0 ? profile.avatarUrl : existing?.avatarUrl,
    elo: Number(profile.elo ?? existing?.elo ?? 1200),
    matchesPlayed: Number(profile.matchesPlayed ?? existing?.matchesPlayed ?? 0),
    wins: Number(profile.wins ?? existing?.wins ?? 0),
    packageTier: autoSuperAdmin ? "super_admin" : profile.packageTier || existing?.packageTier || "free_4",
    licenseCode: profile.licenseCode !== void 0 ? profile.licenseCode : existing?.licenseCode || null,
    isSuperAdmin: autoSuperAdmin || Boolean(existing?.isSuperAdmin),
    isBanned: profile.isBanned !== void 0 ? Boolean(profile.isBanned) : Boolean(existing?.isBanned),
    banReason: profile.banReason !== void 0 ? profile.banReason : existing?.banReason || "",
    lastSeenAt: nowIso,
    createdAt: existing?.createdAt || profile.createdAt || nowIso
  };
  fallbackState.users[profile.uid] = merged;
  persistFallbackState();
  return merged;
}
function mapDbUserRow(r) {
  return {
    uid: String(r.uid),
    accountName: String(r.account_name || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19"),
    email: r.email ? String(r.email) : void 0,
    avatarUrl: r.avatar_url ? String(r.avatar_url) : void 0,
    elo: Number(r.elo ?? 1200),
    matchesPlayed: Number(r.matches_played ?? 0),
    wins: Number(r.wins ?? 0),
    packageTier: r.package_tier || "free_4",
    licenseCode: r.license_code ? String(r.license_code) : null,
    isSuperAdmin: Boolean(r.is_super_admin),
    isBanned: Boolean(r.is_banned),
    banReason: String(r.ban_reason || ""),
    lastSeenAt: r.last_seen_at ? String(r.last_seen_at) : void 0,
    createdAt: String(r.created_at || (/* @__PURE__ */ new Date()).toISOString())
  };
}
async function getUserByUid(uid) {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb.from("users").select("*").eq("uid", uid).maybeSingle();
    return data ? mapDbUserRow(data) : null;
  }
  return fallbackState.users[uid] || null;
}
async function listUsersPaginated(params) {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.max(5, Math.min(100, Number(params.pageSize) || 20));
  const search = sanitizeIlikeTerm2(params.search || "");
  const filter = params.filter || "all";
  const cfg = await getCommercialConfig();
  const activeSet = new Set(cfg.activeSeatUids);
  const sb = getSupabaseAdmin();
  if (sb) {
    let q = sb.from("users").select("*", { count: "exact" });
    if (search) {
      q = q.or(
        `account_name.ilike.%${search}%,email.ilike.%${search}%,uid.ilike.%${search}%,license_code.ilike.%${search}%`
      );
    }
    if (filter === "banned") {
      q = q.eq("is_banned", true);
    } else if (filter === "vip_admin") {
      q = q.or(
        "is_super_admin.eq.true,package_tier.eq.vip_12,package_tier.eq.ultra,package_tier.eq.enterprise,package_tier.eq.super_admin"
      );
    } else if (filter === "active_seat") {
      if (cfg.activeSeatUids.length === 0) {
        return { items: [], totalCount: 0, page, pageSize, totalPages: 1 };
      }
      q = q.in("uid", cfg.activeSeatUids);
    } else if (filter === "unseated") {
      q = q.eq("is_super_admin", false).neq("package_tier", "vip_12").neq("package_tier", "ultra").neq("package_tier", "enterprise");
      if (cfg.activeSeatUids.length > 0) {
        q = q.not("uid", "in", `(${cfg.activeSeatUids.map((id) => `"${id.replace(/"/g, "")}"`).join(",")})`);
      }
    }
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await q.order("last_seen_at", { ascending: false }).range(from, to);
    if (error) throw new Error(error.message);
    const totalCount2 = Number(count || 0);
    return {
      items: (data || []).map((row) => mapDbUserRow(row)),
      totalCount: totalCount2,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount2 / pageSize))
    };
  }
  const lower = search.toLowerCase();
  const filtered = Object.values(fallbackState.users).filter((u) => {
    const isSeated = activeSet.has(u.uid);
    const isVipOrAdmin = Boolean(u.isSuperAdmin) || u.packageTier === "super_admin" || u.packageTier === "vip_12" || u.packageTier === "ultra" || u.packageTier === "enterprise";
    if (filter === "active_seat" && !isSeated) return false;
    if (filter === "unseated" && (isSeated || isVipOrAdmin)) return false;
    if (filter === "vip_admin" && !isVipOrAdmin) return false;
    if (filter === "banned" && !u.isBanned) return false;
    if (!lower) return true;
    return u.accountName.toLowerCase().includes(lower) || (u.email || "").toLowerCase().includes(lower) || u.uid.toLowerCase().includes(lower) || (u.licenseCode || "").toLowerCase().includes(lower);
  }).sort(
    (a, b) => (b.lastSeenAt || b.createdAt).localeCompare(a.lastSeenAt || a.createdAt)
  );
  const totalCount = filtered.length;
  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    totalCount,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / pageSize))
  };
}
async function getLicenseByCode(rawCode) {
  const code = normalizeLicenseCode(rawCode);
  if (!code) return null;
  const sb = getSupabaseAdmin();
  if (sb) {
    const [{ data: lic }, { data: claims2 }] = await Promise.all([
      sb.from("license_packages").select("*").eq("code", code).maybeSingle(),
      sb.from("active_seat_claims").select("user_uid, account_name, is_leader, claimed_at").eq("scope_type", "license").eq("scope_id", code).order("claimed_at", { ascending: true })
    ]);
    if (!lic) return null;
    const mappedClaims = (claims2 || []).map((c) => ({
      scopeType: "license",
      scopeId: code,
      userUid: String(c.user_uid),
      accountName: String(c.account_name || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19"),
      isLeader: Boolean(c.is_leader),
      claimedAt: String(c.claimed_at || (/* @__PURE__ */ new Date()).toISOString())
    }));
    const { uids: uids2, names: names2, effectiveLeader: effectiveLeader2 } = mapSeatClaimsToConfigFields(
      mappedClaims,
      String(lic.leader_uid || "")
    );
    return {
      code: String(lic.code),
      label: String(lic.label || code),
      tier: lic.tier || "party_8",
      maxSeats: Number(lic.max_seats) || 8,
      isActive: Boolean(lic.is_active),
      activeMemberUids: uids2,
      activeMemberNames: names2,
      leaderUid: effectiveLeader2,
      expiresAt: lic.expires_at ? String(lic.expires_at) : null,
      notes: String(lic.notes || ""),
      createdBy: String(lic.created_by || "system"),
      createdAt: String(lic.created_at || (/* @__PURE__ */ new Date()).toISOString()),
      updatedAt: String(lic.updated_at || (/* @__PURE__ */ new Date()).toISOString())
    };
  }
  const existing = fallbackState.licenses[code];
  if (!existing) return null;
  const claims = fallbackState.seatClaims.filter(
    (c) => c.scopeType === "license" && c.scopeId === code
  );
  const { uids, names, effectiveLeader } = mapSeatClaimsToConfigFields(
    claims,
    existing.leaderUid
  );
  return {
    ...existing,
    activeMemberUids: uids,
    activeMemberNames: names,
    leaderUid: effectiveLeader
  };
}
async function listLicensesPaginated(params) {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.max(5, Math.min(100, Number(params.pageSize) || 20));
  const search = sanitizeIlikeTerm2(params.search || "");
  const statusFilter = params.statusFilter || "all";
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const sb = getSupabaseAdmin();
  if (sb) {
    let q = sb.from("license_packages").select("*", { count: "exact" });
    if (search) {
      q = q.or(`code.ilike.%${search}%,label.ilike.%${search}%,notes.ilike.%${search}%`);
    }
    if (statusFilter === "active") {
      q = q.eq("is_active", true);
    } else if (statusFilter === "inactive") {
      q = q.eq("is_active", false);
    } else if (statusFilter === "expired") {
      q = q.lt("expires_at", nowIso);
    }
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await q.order("created_at", { ascending: false }).range(from, to);
    if (error) throw new Error(error.message);
    const codes = (data || []).map((r) => String(r.code));
    const claimMap = /* @__PURE__ */ new Map();
    if (codes.length > 0) {
      const { data: claimRows } = await sb.from("active_seat_claims").select("scope_id, user_uid, account_name, is_leader, claimed_at").eq("scope_type", "license").in("scope_id", codes).order("claimed_at", { ascending: true });
      for (const c of claimRows || []) {
        const sid = String(c.scope_id);
        const list = claimMap.get(sid) || [];
        list.push({
          scopeType: "license",
          scopeId: sid,
          userUid: String(c.user_uid),
          accountName: String(c.account_name || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19"),
          isLeader: Boolean(c.is_leader),
          claimedAt: String(c.claimed_at || nowIso)
        });
        claimMap.set(sid, list);
      }
    }
    const items = (data || []).map((lic) => {
      const code = String(lic.code);
      const { uids, names, effectiveLeader } = mapSeatClaimsToConfigFields(
        claimMap.get(code) || [],
        String(lic.leader_uid || "")
      );
      return {
        code,
        label: String(lic.label || code),
        tier: lic.tier || "party_8",
        maxSeats: Number(lic.max_seats) || 8,
        isActive: Boolean(lic.is_active),
        activeMemberUids: uids,
        activeMemberNames: names,
        leaderUid: effectiveLeader,
        expiresAt: lic.expires_at ? String(lic.expires_at) : null,
        notes: String(lic.notes || ""),
        createdBy: String(lic.created_by || "system"),
        createdAt: String(lic.created_at || nowIso),
        updatedAt: String(lic.updated_at || nowIso)
      };
    });
    const totalCount2 = Number(count || 0);
    return {
      items,
      totalCount: totalCount2,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount2 / pageSize))
    };
  }
  const lower = search.toLowerCase();
  const all = await Promise.all(
    Object.keys(fallbackState.licenses).map((code) => getLicenseByCode(code))
  );
  const filtered = all.filter((item) => Boolean(item)).filter((lic) => {
    const isExpired = Boolean(lic.expiresAt && lic.expiresAt < nowIso);
    if (statusFilter === "active" && (!lic.isActive || isExpired)) return false;
    if (statusFilter === "inactive" && lic.isActive) return false;
    if (statusFilter === "expired" && !isExpired) return false;
    if (!lower) return true;
    return lic.code.toLowerCase().includes(lower) || lic.label.toLowerCase().includes(lower) || (lic.notes || "").toLowerCase().includes(lower);
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const totalCount = filtered.length;
  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    totalCount,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / pageSize))
  };
}
async function claimActiveSeatAtomic(params) {
  const scopeId = params.scopeType === "license" ? normalizeLicenseCode(params.scopeId) : COMMERCIAL_CONFIG_ID;
  const lockKey = `${params.scopeType}:${scopeId}`;
  return withScopeLock(lockKey, async () => {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb.rpc("claim_active_seat_tx", {
        p_scope_type: params.scopeType,
        p_scope_id: scopeId,
        p_user_uid: params.userUid,
        p_account_name: params.accountName || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19"
      });
      if (error) throw new Error(error.message);
      const res = data || {};
      const seats = Array.isArray(res.seats) ? res.seats : [];
      const activeSeatUids = seats.map((s) => s.uid);
      const activeSeatNames = {};
      for (const s of seats) activeSeatNames[s.uid] = s.accountName;
      if (res.allowed) {
        await appendAuditLog({
          actor: { uid: params.userUid, email: "" },
          actionType: "SEAT_CLAIMED",
          targetType: params.scopeType,
          targetId: scopeId,
          summaryTh: `${params.accountName || params.userUid} \u0E04\u0E23\u0E2D\u0E07\u0E17\u0E35\u0E48\u0E19\u0E31\u0E48\u0E07\u0E43\u0E19 ${params.scopeType === "license" ? `\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 ${scopeId}` : "\u0E42\u0E04\u0E27\u0E15\u0E32\u0E01\u0E25\u0E32\u0E07"} (${activeSeatUids.length}/${res.max_seats || 4})`
        });
      }
      return {
        allowed: Boolean(res.allowed),
        reason: String(res.reason || "quota_full"),
        maxSeats: Number(res.max_seats || 4),
        usedSeats: activeSeatUids.length,
        leaderUid: String(res.leader_uid || ""),
        activeSeatUids,
        activeSeatNames
      };
    }
    let maxSeats = fallbackState.config.baseMaxSeats;
    let leaderUid = fallbackState.config.leaderUid;
    if (params.scopeType === "license") {
      const lic = fallbackState.licenses[scopeId];
      if (!lic) {
        return {
          allowed: false,
          reason: "license_not_found",
          maxSeats: 0,
          usedSeats: 0,
          leaderUid: "",
          activeSeatUids: [],
          activeSeatNames: {}
        };
      }
      if (!lic.isActive) {
        return {
          allowed: false,
          reason: "license_inactive",
          maxSeats: lic.maxSeats,
          usedSeats: 0,
          leaderUid: lic.leaderUid,
          activeSeatUids: [],
          activeSeatNames: {}
        };
      }
      if (lic.expiresAt && lic.expiresAt < (/* @__PURE__ */ new Date()).toISOString()) {
        return {
          allowed: false,
          reason: "license_expired",
          maxSeats: lic.maxSeats,
          usedSeats: 0,
          leaderUid: lic.leaderUid,
          activeSeatUids: [],
          activeSeatNames: {}
        };
      }
      maxSeats = lic.maxSeats;
      leaderUid = lic.leaderUid;
    } else if (!fallbackState.config.enforceGlobalQuota) {
      const claims = fallbackState.seatClaims.filter(
        (c) => c.scopeType === "global" && c.scopeId === scopeId
      );
      const mapped2 = mapSeatClaimsToConfigFields(claims, leaderUid);
      return {
        allowed: true,
        reason: "quota_disabled",
        maxSeats,
        usedSeats: mapped2.uids.length,
        leaderUid: mapped2.effectiveLeader,
        activeSeatUids: mapped2.uids,
        activeSeatNames: mapped2.names
      };
    }
    const scopeClaims = fallbackState.seatClaims.filter(
      (c) => c.scopeType === params.scopeType && c.scopeId === scopeId
    );
    const existing = scopeClaims.find((c) => c.userUid === params.userUid);
    let allowed = false;
    if (existing) {
      existing.accountName = params.accountName?.trim() || existing.accountName;
      allowed = true;
    } else if (scopeClaims.length < maxSeats) {
      const isFirst = scopeClaims.length === 0 || !leaderUid;
      const newClaim = {
        scopeType: params.scopeType,
        scopeId,
        userUid: params.userUid,
        accountName: params.accountName?.trim() || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19",
        isLeader: isFirst,
        claimedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      fallbackState.seatClaims.push(newClaim);
      if (isFirst) {
        leaderUid = params.userUid;
        if (params.scopeType === "license") {
          fallbackState.licenses[scopeId].leaderUid = params.userUid;
        } else {
          fallbackState.config.leaderUid = params.userUid;
        }
      }
      allowed = true;
    }
    const updatedClaims = fallbackState.seatClaims.filter(
      (c) => c.scopeType === params.scopeType && c.scopeId === scopeId
    );
    const mapped = mapSeatClaimsToConfigFields(updatedClaims, leaderUid);
    persistFallbackState();
    if (allowed && !existing) {
      await appendAuditLog({
        actor: { uid: params.userUid, email: "" },
        actionType: "SEAT_CLAIMED",
        targetType: params.scopeType,
        targetId: scopeId,
        summaryTh: `${params.accountName || params.userUid} \u0E04\u0E23\u0E2D\u0E07\u0E17\u0E35\u0E48\u0E19\u0E31\u0E48\u0E07\u0E43\u0E19 ${params.scopeType === "license" ? `\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 ${scopeId}` : "\u0E42\u0E04\u0E27\u0E15\u0E32\u0E01\u0E25\u0E32\u0E07"} (${mapped.uids.length}/${maxSeats})`
      });
    }
    return {
      allowed,
      reason: allowed ? "seated" : "quota_full",
      maxSeats,
      usedSeats: mapped.uids.length,
      leaderUid: mapped.effectiveLeader,
      activeSeatUids: mapped.uids,
      activeSeatNames: mapped.names
    };
  });
}
async function releaseActiveSeatAtomic(params) {
  const scopeId = params.scopeType === "license" ? normalizeLicenseCode(params.scopeId) : COMMERCIAL_CONFIG_ID;
  const lockKey = `${params.scopeType}:${scopeId}`;
  return withScopeLock(lockKey, async () => {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.rpc("release_active_seat_tx", {
        p_scope_type: params.scopeType,
        p_scope_id: scopeId,
        p_target_uid: params.targetUid
      });
      if (error) throw new Error(error.message);
    } else {
      fallbackState.seatClaims = fallbackState.seatClaims.filter(
        (c) => !(c.scopeType === params.scopeType && c.scopeId === scopeId && c.userUid === params.targetUid)
      );
      const remaining = fallbackState.seatClaims.filter(
        (c) => c.scopeType === params.scopeType && c.scopeId === scopeId
      );
      const nextLeader = remaining[0]?.userUid || "";
      if (params.scopeType === "license" && fallbackState.licenses[scopeId]) {
        fallbackState.licenses[scopeId].leaderUid = nextLeader;
      } else if (params.scopeType === "global") {
        fallbackState.config.leaderUid = nextLeader;
      }
      persistFallbackState();
    }
    await appendAuditLog({
      actor: params.actor,
      actionType: "SEAT_RELEASED",
      targetType: params.scopeType,
      targetId: params.targetUid,
      summaryTh: `\u0E1B\u0E25\u0E14\u0E17\u0E35\u0E48\u0E19\u0E31\u0E48\u0E07\u0E02\u0E2D\u0E07 ${params.targetUid} \u0E2D\u0E2D\u0E01\u0E08\u0E32\u0E01 ${params.scopeType === "license" ? `\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 ${scopeId}` : "\u0E42\u0E04\u0E27\u0E15\u0E32\u0E01\u0E25\u0E32\u0E07"}`,
      metadata: { scopeType: params.scopeType, scopeId }
    });
    return { ok: true };
  });
}
async function setQuotaGroupLeader(params) {
  const scopeId = params.scopeType === "license" ? normalizeLicenseCode(params.scopeId) : COMMERCIAL_CONFIG_ID;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const sb = getSupabaseAdmin();
  if (sb) {
    if (params.scopeType === "license") {
      await sb.from("license_packages").update({ leader_uid: params.newLeaderUid, updated_at: nowIso }).eq("code", scopeId);
    } else {
      await sb.from("commercial_config").update({ leader_uid: params.newLeaderUid, updated_at: nowIso }).eq("id", COMMERCIAL_CONFIG_ID);
    }
  } else {
    if (params.scopeType === "license" && fallbackState.licenses[scopeId]) {
      fallbackState.licenses[scopeId].leaderUid = params.newLeaderUid;
    } else {
      fallbackState.config.leaderUid = params.newLeaderUid;
    }
    persistFallbackState();
  }
  await appendAuditLog({
    actor: params.actor,
    actionType: "LEADER_CHANGED",
    targetType: params.scopeType,
    targetId: scopeId,
    summaryTh: `\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E2B\u0E31\u0E27\u0E2B\u0E19\u0E49\u0E32\u0E01\u0E25\u0E38\u0E48\u0E21 (${scopeId}) \u0E40\u0E1B\u0E47\u0E19 ${params.newLeaderUid}`
  });
}
async function redeemLicenseKeyAtomic(params) {
  const code = normalizeLicenseCode(params.rawCode);
  if (!code) return { ok: false, message: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E01\u0E23\u0E2D\u0E01\u0E23\u0E2B\u0E31\u0E2A License Key" };
  const lic = await getLicenseByCode(code);
  if (!lic) return { ok: false, message: `\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E23\u0E2B\u0E31\u0E2A\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 "${code}" \u0E43\u0E19\u0E23\u0E30\u0E1A\u0E1A` };
  if (!lic.isActive) return { ok: false, message: `\u0E23\u0E2B\u0E31\u0E2A "${code}" \u0E16\u0E39\u0E01\u0E1B\u0E34\u0E14\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19\u0E41\u0E25\u0E49\u0E27` };
  if (lic.expiresAt && lic.expiresAt < (/* @__PURE__ */ new Date()).toISOString()) {
    return { ok: false, message: `\u0E23\u0E2B\u0E31\u0E2A\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 "${code}" \u0E2B\u0E21\u0E14\u0E2D\u0E32\u0E22\u0E38\u0E41\u0E25\u0E49\u0E27` };
  }
  const claim = await claimActiveSeatAtomic({
    scopeType: "license",
    scopeId: code,
    userUid: params.userUid,
    accountName: params.accountName
  });
  if (!claim.allowed) {
    return {
      ok: false,
      message: `\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 "${lic.label}" \u0E40\u0E15\u0E47\u0E21\u0E41\u0E25\u0E49\u0E27 (${claim.usedSeats}/${claim.maxSeats} \u0E17\u0E35\u0E48\u0E19\u0E31\u0E48\u0E07)`
    };
  }
  await upsertUserProfile({
    uid: params.userUid,
    accountName: params.accountName,
    licenseCode: code,
    packageTier: lic.tier
  });
  await appendAuditLog({
    actor: { uid: params.userUid, email: "" },
    actionType: "LICENSE_REDEEMED",
    targetType: "license",
    targetId: code,
    summaryTh: `${params.accountName} \u0E41\u0E25\u0E01\u0E23\u0E2B\u0E31\u0E2A\u0E04\u0E39\u0E1B\u0E2D\u0E07 ${code} (${lic.label}) \u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08`
  });
  const refreshed = await getLicenseByCode(code);
  return {
    ok: true,
    message: `\u0E40\u0E1B\u0E34\u0E14\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 "${lic.label}" (${lic.maxSeats} \u0E17\u0E35\u0E48\u0E19\u0E31\u0E48\u0E07) \u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08!`,
    license: refreshed || lic
  };
}
async function upsertLicensePackageByAdmin(payload, actor) {
  const code = normalizeLicenseCode(payload.code);
  if (!code || code.length < 3) {
    throw new Error("\u0E23\u0E2B\u0E31\u0E2A License Key \u0E15\u0E49\u0E2D\u0E07\u0E21\u0E35\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E19\u0E49\u0E2D\u0E22 3 \u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23 (A-Z, 0-9, -)");
  }
  const maxSeats = Math.max(1, Math.min(1e5, Math.round(Number(payload.maxSeats) || 4)));
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const sb = getSupabaseAdmin();
  if (sb) {
    const existing = await getLicenseByCode(code);
    const { error } = await sb.from("license_packages").upsert({
      code,
      label: payload.label.trim() || `\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 ${maxSeats} \u0E17\u0E35\u0E48\u0E19\u0E31\u0E48\u0E07`,
      tier: payload.tier || "party_8",
      max_seats: maxSeats,
      is_active: Boolean(payload.isActive),
      leader_uid: existing?.leaderUid || "",
      expires_at: payload.expiresAt || null,
      notes: payload.notes?.trim() || "",
      created_by: existing?.createdBy || actor.email || actor.uid,
      created_at: existing?.createdAt || nowIso,
      updated_at: nowIso
    });
    if (error) throw new Error(error.message);
  } else {
    const existing = fallbackState.licenses[code];
    fallbackState.licenses[code] = {
      code,
      label: payload.label.trim() || `\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 ${maxSeats} \u0E17\u0E35\u0E48\u0E19\u0E31\u0E48\u0E07`,
      tier: payload.tier || "party_8",
      maxSeats,
      isActive: Boolean(payload.isActive),
      activeMemberUids: existing?.activeMemberUids || [],
      activeMemberNames: existing?.activeMemberNames || {},
      leaderUid: existing?.leaderUid || "",
      expiresAt: payload.expiresAt || null,
      notes: payload.notes?.trim() || "",
      createdBy: existing?.createdBy || actor.email || actor.uid,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso
    };
    persistFallbackState();
  }
  await appendAuditLog({
    actor,
    actionType: "LICENSE_UPSERTED",
    targetType: "license",
    targetId: code,
    summaryTh: `\u0E2A\u0E23\u0E49\u0E32\u0E07/\u0E2D\u0E31\u0E1B\u0E40\u0E14\u0E15\u0E04\u0E39\u0E1B\u0E2D\u0E07 ${code} (${maxSeats} \u0E17\u0E35\u0E48\u0E19\u0E31\u0E48\u0E07, \u0E2A\u0E16\u0E32\u0E19\u0E30: ${payload.isActive ? "\u0E40\u0E1B\u0E34\u0E14\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19" : "\u0E1B\u0E34\u0E14\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19"})`,
    metadata: { maxSeats, tier: payload.tier, expiresAt: payload.expiresAt }
  });
  return await getLicenseByCode(code);
}
async function deleteLicensePackageByAdmin(rawCode, actor) {
  const code = normalizeLicenseCode(rawCode);
  if (!code) return;
  const sb = getSupabaseAdmin();
  if (sb) {
    await sb.from("active_seat_claims").delete().eq("scope_type", "license").eq("scope_id", code);
    await sb.from("license_packages").delete().eq("code", code);
  } else {
    delete fallbackState.licenses[code];
    fallbackState.seatClaims = fallbackState.seatClaims.filter(
      (c) => !(c.scopeType === "license" && c.scopeId === code)
    );
    persistFallbackState();
  }
  await appendAuditLog({
    actor,
    actionType: "LICENSE_DELETED",
    targetType: "license",
    targetId: code,
    summaryTh: `\u0E25\u0E1A\u0E23\u0E2B\u0E31\u0E2A\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 ${code} \u0E2D\u0E2D\u0E01\u0E08\u0E32\u0E01\u0E23\u0E30\u0E1A\u0E1A`
  });
}
async function adminUpdateUserCommercialStatus(targetUid, updates, actor) {
  const updated = await upsertUserProfile({
    uid: targetUid,
    ...updates
  });
  if (updates.isBanned) {
    await releaseActiveSeatAtomic({
      scopeType: "global",
      scopeId: COMMERCIAL_CONFIG_ID,
      targetUid,
      actor
    });
  }
  const actionType = updates.isBanned === true ? "USER_BANNED" : updates.isBanned === false ? "USER_UNBANNED" : "USER_UPDATED";
  await appendAuditLog({
    actor,
    actionType,
    targetType: "user",
    targetId: targetUid,
    summaryTh: actionType === "USER_BANNED" ? `\u0E23\u0E30\u0E07\u0E31\u0E1A\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C (Ban) \u0E1C\u0E39\u0E49\u0E43\u0E0A\u0E49 ${updated.accountName} (${targetUid})` : actionType === "USER_UNBANNED" ? `\u0E1B\u0E25\u0E14\u0E41\u0E1A\u0E19\u0E1C\u0E39\u0E49\u0E43\u0E0A\u0E49 ${updated.accountName} (${targetUid})` : `\u0E2D\u0E31\u0E1B\u0E40\u0E14\u0E15\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E1C\u0E39\u0E49\u0E43\u0E0A\u0E49 ${updated.accountName} (Tier: ${updated.packageTier})`,
    metadata: updates
  });
  return updated;
}
async function listAuditLogsPaginated(params) {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.max(5, Math.min(100, Number(params.pageSize) || 25));
  const search = sanitizeIlikeTerm2(params.search || "");
  const actionType = (params.actionType || "all").trim();
  const sb = getSupabaseAdmin();
  if (sb) {
    let q = sb.from("admin_audit_logs").select("*", { count: "exact" });
    if (actionType && actionType !== "all") {
      q = q.eq("action_type", actionType);
    }
    if (search) {
      q = q.or(
        `summary_th.ilike.%${search}%,actor_email.ilike.%${search}%,target_id.ilike.%${search}%,action_type.ilike.%${search}%`
      );
    }
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await q.order("created_at", { ascending: false }).range(from, to);
    if (error) throw new Error(error.message);
    const totalCount2 = Number(count || 0);
    return {
      items: (data || []).map((r) => ({
        id: String(r.id),
        actorUid: String(r.actor_uid || "system"),
        actorEmail: String(r.actor_email || "system"),
        actionType: r.action_type || "USER_UPDATED",
        targetType: String(r.target_type || "system"),
        targetId: String(r.target_id || ""),
        summaryTh: String(r.summary_th || ""),
        metadata: r.metadata || {},
        createdAt: String(r.created_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      totalCount: totalCount2,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount2 / pageSize))
    };
  }
  const lower = search.toLowerCase();
  const filtered = fallbackState.auditLogs.filter((entry) => {
    if (actionType && actionType !== "all" && entry.actionType !== actionType) {
      return false;
    }
    if (!lower) return true;
    return entry.summaryTh.toLowerCase().includes(lower) || entry.actorEmail.toLowerCase().includes(lower) || entry.targetId.toLowerCase().includes(lower) || entry.actionType.toLowerCase().includes(lower);
  });
  const totalCount = filtered.length;
  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    totalCount,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / pageSize))
  };
}

// server/enterprise/roomRepository.ts
var ROOM_TTL_MS = 24 * 60 * 60 * 1e3;
var hotRooms = /* @__PURE__ */ new Map();
var HEADER_KEYS = /* @__PURE__ */ new Set([
  "id",
  "roomCode",
  "roomName",
  "gameId",
  "hostId",
  "hostName",
  "status",
  "playerCount",
  "maxPlayers",
  "ipadConnected",
  "speakerMode",
  "lastActivityAt",
  "expiresAt",
  "createdAt",
  "updatedAt"
]);
function extractLobbyHeader(roomId, room) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const createdAt = String(room.createdAt || nowIso);
  const lastActivityAt = String(room.lastActivityAt || room.updatedAt || createdAt);
  const defaultExpiry = new Date(
    new Date(lastActivityAt).getTime() + ROOM_TTL_MS
  ).toISOString();
  return {
    id: roomId,
    roomCode: String(room.roomCode || "0000"),
    roomName: String(room.roomName || "\u0E42\u0E15\u0E4A\u0E30\u0E40\u0E01\u0E21"),
    gameId: String(room.gameId || "cheese-thief"),
    hostId: String(room.hostId || ""),
    hostName: String(room.hostName || "\u0E42\u0E2E\u0E2A\u0E15\u0E4C"),
    status: String(room.status || "lobby"),
    playerCount: Number(room.playerCount ?? 1),
    maxPlayers: Number(room.maxPlayers ?? 8),
    ipadConnected: Boolean(
      room.ipadConnected || room.ctIpadConnected || room.dmIpadConnected || room.sabIpadConnected || room.dlIpadConnected || room.hcIpadConnected
    ),
    speakerMode: room.speakerMode === "host" ? "host" : "ipad",
    lastActivityAt,
    expiresAt: String(room.expiresAt || defaultExpiry),
    createdAt,
    updatedAt: String(room.updatedAt || nowIso)
  };
}
function splitRoomPayload(roomId, room) {
  const header = extractLobbyHeader(roomId, room);
  const envelopeFields = {};
  let gameState = null;
  for (const [k, v] of Object.entries(room)) {
    if (k === "gameState") {
      gameState = v;
    } else if (!HEADER_KEYS.has(k) && v !== void 0) {
      envelopeFields[k] = v;
    }
  }
  return { header, envelopeFields, gameState };
}
function mergeRoomFromSplit(header, envelopeFields, gameState) {
  const merged = {
    ...envelopeFields,
    id: header.id,
    roomCode: header.roomCode,
    roomName: header.roomName,
    gameId: header.gameId,
    hostId: header.hostId,
    hostName: header.hostName,
    status: header.status,
    playerCount: header.playerCount,
    maxPlayers: header.maxPlayers,
    ipadConnected: header.ipadConnected,
    speakerMode: header.speakerMode,
    lastActivityAt: header.lastActivityAt,
    expiresAt: header.expiresAt,
    createdAt: header.createdAt,
    updatedAt: header.updatedAt
  };
  if (gameState !== null && gameState !== void 0) {
    merged.gameState = gameState;
  }
  return merged;
}
function applyDotPatch(target, patch) {
  const clone = structuredClone(target);
  for (const [rawKey, value] of Object.entries(patch)) {
    if (value === void 0) continue;
    if (!rawKey.includes(".")) {
      clone[rawKey] = value;
      continue;
    }
    const parts = rawKey.split(".");
    let cursor = clone;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      const next = cursor[part];
      if (!next || typeof next !== "object" || Array.isArray(next)) {
        cursor[part] = {};
      }
      cursor = cursor[part];
    }
    cursor[parts[parts.length - 1]] = value;
  }
  return clone;
}
function isHeaderExpired(header, nowMs = Date.now()) {
  const expMs = new Date(header.expiresAt).getTime();
  return Number.isFinite(expMs) && expMs < nowMs;
}
async function persistRoomToSupabase(entry) {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  const { header, envelopeFields, gameState } = splitRoomPayload(
    entry.doc.id,
    entry.doc.room
  );
  await sb.from("lobby_rooms").upsert({
    id: header.id,
    room_code: header.roomCode,
    room_name: header.roomName,
    game_id: header.gameId,
    host_id: header.hostId,
    host_name: header.hostName,
    status: header.status,
    player_count: header.playerCount,
    max_players: header.maxPlayers,
    ipad_connected: header.ipadConnected,
    speaker_mode: header.speakerMode,
    last_activity_at: header.lastActivityAt,
    expires_at: header.expiresAt,
    created_at: header.createdAt,
    updated_at: header.updatedAt
  });
  await sb.from("room_board_states").upsert({
    room_id: header.id,
    version: entry.doc.version,
    envelope_fields: envelopeFields,
    game_state: gameState,
    updated_at: header.updatedAt
  });
}
async function persistPlayerToSupabase(roomId, playerId, playerData) {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const { id: _id, name, avatarUrl, isHost, isReady, isFriendSeat, joinedAt, ...rest } = playerData;
  await sb.from("room_players").upsert({
    room_id: roomId,
    player_id: playerId,
    name: String(name || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19"),
    avatar_url: avatarUrl ? String(avatarUrl) : null,
    is_host: Boolean(isHost),
    is_ready: isReady !== void 0 ? Boolean(isReady) : true,
    is_friend_seat: Boolean(isFriendSeat),
    player_state: rest,
    joined_at: String(joinedAt || nowIso),
    updated_at: nowIso
  });
}
function mapSupabaseLobbyRow(r) {
  return {
    id: String(r.id),
    roomCode: String(r.room_code),
    roomName: String(r.room_name),
    gameId: String(r.game_id),
    hostId: String(r.host_id),
    hostName: String(r.host_name),
    status: String(r.status || "lobby"),
    playerCount: Number(r.player_count ?? 1),
    maxPlayers: Number(r.max_players ?? 8),
    ipadConnected: Boolean(r.ipad_connected),
    speakerMode: r.speaker_mode === "host" ? "host" : "ipad",
    lastActivityAt: String(r.last_activity_at || r.updated_at || (/* @__PURE__ */ new Date()).toISOString()),
    expiresAt: String(r.expires_at || new Date(Date.now() + ROOM_TTL_MS).toISOString()),
    createdAt: String(r.created_at || (/* @__PURE__ */ new Date()).toISOString()),
    updatedAt: String(r.updated_at || (/* @__PURE__ */ new Date()).toISOString())
  };
}
async function listLobbyRoomsPaginated(params) {
  const page = Math.max(1, Number(params?.page) || 1);
  const pageSize = Math.max(5, Math.min(100, Number(params?.pageSize) || 30));
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const sb = getSupabaseAdmin();
  if (sb) {
    let q = sb.from("lobby_rooms").select("*", { count: "exact" }).gt("expires_at", nowIso);
    if (params?.gameId && params.gameId !== "all") {
      q = q.eq("game_id", params.gameId);
    }
    if (params?.hostId) {
      q = q.eq("host_id", params.hostId);
    }
    if (params?.search?.trim()) {
      const term = params.search.trim().replace(/[%_,()]/g, "").slice(0, 60);
      q = q.or(`room_name.ilike.%${term}%,room_code.ilike.%${term}%,host_name.ilike.%${term}%`);
    }
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await q.order("created_at", { ascending: false }).range(from, to);
    if (error) throw new Error(error.message);
    const totalCount2 = Number(count || 0);
    return {
      items: (data || []).map((r) => mapSupabaseLobbyRow(r)),
      totalCount: totalCount2,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount2 / pageSize))
    };
  }
  const nowMs = Date.now();
  const lower = (params?.search || "").trim().toLowerCase();
  const active = [];
  for (const [id, entry] of hotRooms.entries()) {
    if (isHeaderExpired(entry.header, nowMs)) {
      hotRooms.delete(id);
      continue;
    }
    if (params?.gameId && params.gameId !== "all" && entry.header.gameId !== params.gameId) {
      continue;
    }
    if (params?.hostId && entry.header.hostId !== params.hostId) {
      continue;
    }
    if (lower && !entry.header.roomName.toLowerCase().includes(lower) && !entry.header.roomCode.toLowerCase().includes(lower) && !entry.header.hostName.toLowerCase().includes(lower)) {
      continue;
    }
    active.push(entry.header);
  }
  active.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const totalCount = active.length;
  const start = (page - 1) * pageSize;
  return {
    items: active.slice(start, start + pageSize),
    totalCount,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / pageSize))
  };
}
async function findRoomByCode(code) {
  const clean = code.trim();
  if (!clean) return null;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb.from("lobby_rooms").select("*").eq("room_code", clean).gt("expires_at", nowIso).order("created_at", { ascending: false }).limit(1).maybeSingle();
    return data ? mapSupabaseLobbyRow(data) : null;
  }
  const nowMs = Date.now();
  for (const entry of hotRooms.values()) {
    if (entry.header.roomCode === clean && !isHeaderExpired(entry.header, nowMs)) {
      return entry.header;
    }
  }
  return null;
}
async function getRoomFull(roomId) {
  const cached = hotRooms.get(roomId);
  if (cached) {
    if (isHeaderExpired(cached.header)) {
      await deleteRoom(roomId);
      return null;
    }
    cached.lastAccessedMs = Date.now();
    return structuredClone(cached.doc);
  }
  const sb = getSupabaseAdmin();
  if (!sb) return null;
  const [{ data: lobbyRow }, { data: boardRow }, { data: playerRows }] = await Promise.all([
    sb.from("lobby_rooms").select("*").eq("id", roomId).maybeSingle(),
    sb.from("room_board_states").select("*").eq("room_id", roomId).maybeSingle(),
    sb.from("room_players").select("*").eq("room_id", roomId).order("joined_at", { ascending: true })
  ]);
  if (!lobbyRow) return null;
  const header = mapSupabaseLobbyRow(lobbyRow);
  if (isHeaderExpired(header)) {
    await deleteRoom(roomId);
    return null;
  }
  const fullRoom = mergeRoomFromSplit(
    header,
    boardRow?.envelope_fields || {},
    boardRow?.game_state ?? null
  );
  const players = {};
  for (const pr of playerRows || []) {
    const pid = String(pr.player_id);
    players[pid] = {
      ...pr.player_state || {},
      id: pid,
      name: String(pr.name || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19"),
      ...pr.avatar_url ? { avatarUrl: String(pr.avatar_url) } : {},
      isHost: Boolean(pr.is_host),
      isReady: Boolean(pr.is_ready),
      isFriendSeat: Boolean(pr.is_friend_seat),
      joinedAt: String(pr.joined_at || (/* @__PURE__ */ new Date()).toISOString())
    };
  }
  const doc = {
    id: roomId,
    version: Number(boardRow?.version ?? 1),
    room: fullRoom,
    players
  };
  hotRooms.set(roomId, { doc, header, lastAccessedMs: Date.now() });
  return structuredClone(doc);
}
async function createOrReplaceRoom(roomId, roomData) {
  const existing = await getRoomFull(roomId);
  const fullRoom = {
    ...roomData,
    id: roomId
  };
  const header = extractLobbyHeader(roomId, fullRoom);
  const doc = {
    id: roomId,
    version: (existing?.version ?? 0) + 1,
    room: fullRoom,
    players: existing?.players || {}
  };
  const entry = { doc, header, lastAccessedMs: Date.now() };
  hotRooms.set(roomId, entry);
  await persistRoomToSupabase(entry);
  return { doc: structuredClone(doc), header };
}
async function patchRoom(roomId, updates, expectedVersion) {
  const existing = await getRoomFull(roomId);
  if (!existing) return null;
  if (expectedVersion !== void 0 && existing.version !== expectedVersion) {
    return {
      doc: existing,
      header: extractLobbyHeader(roomId, existing.room),
      conflict: true
    };
  }
  const nextRoom = applyDotPatch(existing.room, {
    ...updates,
    id: roomId,
    updatedAt: updates.updatedAt || (/* @__PURE__ */ new Date()).toISOString()
  });
  const header = extractLobbyHeader(roomId, nextRoom);
  const doc = {
    id: roomId,
    version: existing.version + 1,
    room: nextRoom,
    players: existing.players
  };
  const entry = { doc, header, lastAccessedMs: Date.now() };
  hotRooms.set(roomId, entry);
  await persistRoomToSupabase(entry);
  return { doc: structuredClone(doc), header };
}
async function upsertRoomPlayer(roomId, playerId, data, merge) {
  const existing = await getRoomFull(roomId);
  if (!existing) return null;
  const prevPlayer = existing.players[playerId] || {};
  const nextPlayer = merge ? applyDotPatch(prevPlayer, { ...data, id: playerId }) : { ...data, id: playerId };
  existing.players[playerId] = nextPlayer;
  existing.version += 1;
  const header = extractLobbyHeader(roomId, existing.room);
  hotRooms.set(roomId, {
    doc: existing,
    header,
    lastAccessedMs: Date.now()
  });
  await persistPlayerToSupabase(roomId, playerId, nextPlayer);
  return { doc: structuredClone(existing), header };
}
async function deleteRoomPlayer(roomId, playerId) {
  const existing = await getRoomFull(roomId);
  if (!existing) return null;
  delete existing.players[playerId];
  existing.version += 1;
  const header = extractLobbyHeader(roomId, existing.room);
  hotRooms.set(roomId, {
    doc: existing,
    header,
    lastAccessedMs: Date.now()
  });
  const sb = getSupabaseAdmin();
  if (sb) {
    await sb.from("room_players").delete().eq("room_id", roomId).eq("player_id", playerId);
  }
  return { doc: structuredClone(existing), header };
}
async function deleteRoom(roomId) {
  hotRooms.delete(roomId);
  const sb = getSupabaseAdmin();
  if (sb) {
    await sb.from("lobby_rooms").delete().eq("id", roomId);
  }
}
async function commitRoomBatch(ops) {
  const touched = /* @__PURE__ */ new Set();
  const deleted = /* @__PURE__ */ new Set();
  for (const op of ops) {
    if (op.target === "room") {
      if (op.type === "delete") {
        await deleteRoom(op.roomId);
        deleted.add(op.roomId);
        touched.delete(op.roomId);
      } else if (op.type === "set") {
        await createOrReplaceRoom(op.roomId, op.data || {});
        touched.add(op.roomId);
      } else if (op.type === "update") {
        await patchRoom(op.roomId, op.data || {});
        touched.add(op.roomId);
      }
    } else if (op.target === "player" && op.playerId) {
      if (op.type === "delete") {
        await deleteRoomPlayer(op.roomId, op.playerId);
        touched.add(op.roomId);
      } else {
        await upsertRoomPlayer(
          op.roomId,
          op.playerId,
          op.data || {},
          op.type === "update"
        );
        touched.add(op.roomId);
      }
    }
  }
  return {
    touchedRoomIds: Array.from(touched),
    deletedRoomIds: Array.from(deleted)
  };
}

// server/enterprise/wsHub.ts
import { WebSocket } from "ws";
var EnterpriseWsHub = class {
  constructor() {
    this.channels = /* @__PURE__ */ new Map();
    this.socketChannels = /* @__PURE__ */ new Map();
  }
  attach(wss) {
    wss.on("connection", (ws) => {
      this.socketChannels.set(ws, /* @__PURE__ */ new Set());
      ws.on("message", async (raw) => {
        try {
          const parsed = JSON.parse(String(raw));
          if (!parsed || typeof parsed.channel !== "string") return;
          const channel = parsed.channel.trim();
          if (!channel || channel.length > 120) return;
          if (parsed.type === "enterprise:subscribe") {
            this.subscribe(ws, channel);
            await this.sendInitialChannelSnapshot(ws, channel);
          } else if (parsed.type === "enterprise:unsubscribe") {
            this.unsubscribe(ws, channel);
          } else if (parsed.type === "enterprise:ping") {
            this.sendSafe(ws, { type: "enterprise:pong", ts: Date.now() });
          }
        } catch {
        }
      });
      ws.on("close", () => {
        this.cleanupSocket(ws);
      });
      ws.on("error", () => {
        this.cleanupSocket(ws);
      });
    });
  }
  subscribe(ws, channel) {
    let subs = this.channels.get(channel);
    if (!subs) {
      subs = /* @__PURE__ */ new Set();
      this.channels.set(channel, subs);
    }
    subs.add(ws);
    this.socketChannels.get(ws)?.add(channel);
  }
  unsubscribe(ws, channel) {
    const subs = this.channels.get(channel);
    if (subs) {
      subs.delete(ws);
      if (subs.size === 0) this.channels.delete(channel);
    }
    this.socketChannels.get(ws)?.delete(channel);
  }
  cleanupSocket(ws) {
    const joined = this.socketChannels.get(ws);
    if (joined) {
      for (const ch of joined) {
        const subs = this.channels.get(ch);
        if (subs) {
          subs.delete(ws);
          if (subs.size === 0) this.channels.delete(ch);
        }
      }
      this.socketChannels.delete(ws);
    }
  }
  sendSafe(ws, payload) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }
  publish(channel, payload) {
    publishSupabaseRealtimeBroadcast(`tn:${channel}`, "enterprise", payload);
    const subs = this.channels.get(channel);
    if (!subs || subs.size === 0) return;
    const serialized = JSON.stringify(payload);
    for (const ws of subs) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(serialized);
      }
    }
  }
  async sendInitialChannelSnapshot(ws, channel) {
    if (channel === "lobby:updates") {
      const res = await listLobbyRoomsPaginated({ page: 1, pageSize: 50 });
      this.sendSafe(ws, {
        type: "enterprise:lobby_snapshot",
        channel,
        payload: res.items
      });
    } else if (channel.startsWith("room:")) {
      const roomId = channel.slice("room:".length);
      const full = await getRoomFull(roomId);
      this.sendSafe(ws, {
        type: "enterprise:room_snapshot",
        channel,
        roomId,
        payload: full
      });
    } else if (channel === "commercial:config") {
      const cfg = await getCommercialConfig();
      this.sendSafe(ws, {
        type: "enterprise:commercial_config",
        channel,
        payload: cfg
      });
    } else if (channel.startsWith("license:")) {
      const code = channel.slice("license:".length);
      const lic = await getLicenseByCode(code);
      this.sendSafe(ws, {
        type: "enterprise:license_updated",
        channel,
        code,
        payload: lic
      });
    }
  }
  broadcastLobbyUpsert(header) {
    this.publish("lobby:updates", {
      type: "enterprise:lobby_upsert",
      channel: "lobby:updates",
      payload: header
    });
  }
  broadcastLobbyRemoved(roomId) {
    this.publish("lobby:updates", {
      type: "enterprise:lobby_removed",
      channel: "lobby:updates",
      roomId
    });
  }
  broadcastRoomUpdate(full) {
    const channel = `room:${full.id}`;
    this.publish(channel, {
      type: "enterprise:room_snapshot",
      channel,
      roomId: full.id,
      payload: full
    });
  }
  broadcastRoomDeleted(roomId) {
    const channel = `room:${roomId}`;
    this.publish(channel, {
      type: "enterprise:room_deleted",
      channel,
      roomId
    });
  }
  broadcastCommercialConfig(config) {
    this.publish("commercial:config", {
      type: "enterprise:commercial_config",
      channel: "commercial:config",
      payload: config
    });
  }
  broadcastLicenseUpdate(code, license) {
    const channel = `license:${code}`;
    this.publish(channel, {
      type: "enterprise:license_updated",
      channel,
      code,
      payload: license
    });
  }
  broadcastAuditEntry(entry) {
    this.publish("admin:audit", {
      type: "enterprise:audit_created",
      channel: "admin:audit",
      payload: entry
    });
  }
  broadcastSocialUpdated(uids) {
    const unique = Array.from(new Set(uids.filter(Boolean)));
    for (const uid of unique) {
      const channel = `user:${uid}`;
      this.publish(channel, {
        type: "enterprise:social_updated",
        channel,
        payload: { uid, ts: Date.now() }
      });
    }
  }
  broadcastLeaderboardUpdated() {
    this.publish("leaderboard:updates", {
      type: "enterprise:leaderboard_updated",
      channel: "leaderboard:updates",
      payload: { ts: Date.now() }
    });
  }
};
var enterpriseWsHub = new EnterpriseWsHub();

// server/enterprise/socialStore.ts
import crypto3 from "crypto";
import fs4 from "fs";
import os4 from "os";
import path4 from "path";
function resolveSocialFallbackFile() {
  const explicitDir = (process.env.ENTERPRISE_DATA_DIR || "").trim();
  if (explicitDir) {
    fs4.mkdirSync(explicitDir, { recursive: true });
    return path4.resolve(explicitDir, ".enterprise-social.json");
  }
  const isNodeTest = Boolean(process.env.NODE_TEST_CONTEXT) || process.execArgv.includes("--test") || process.argv.includes("--test");
  if (isNodeTest) {
    const tmpDir = path4.join(os4.tmpdir(), `tabletop-nexus-test-${process.pid}`);
    fs4.mkdirSync(tmpDir, { recursive: true });
    return path4.join(tmpDir, ".enterprise-social.json");
  }
  if (process.env.VERCEL === "1" || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path4.join(os4.tmpdir(), "tabletop-nexus-social.json");
  }
  return path4.resolve(process.cwd(), ".enterprise-social.json");
}
var FALLBACK_FILE2 = resolveSocialFallbackFile();
function loadFallbackSocialState() {
  try {
    if (fs4.existsSync(FALLBACK_FILE2)) {
      const raw = fs4.readFileSync(FALLBACK_FILE2, "utf8");
      const parsed = JSON.parse(raw);
      return {
        users: parsed.users || {},
        friendRequests: parsed.friendRequests || {},
        roomInvites: parsed.roomInvites || {}
      };
    }
  } catch {
  }
  return { users: {}, friendRequests: {}, roomInvites: {} };
}
var socialState = loadFallbackSocialState();
function persistSocialState() {
  try {
    fs4.writeFileSync(FALLBACK_FILE2, JSON.stringify(socialState, null, 2), "utf8");
  } catch {
  }
}
function isValidFourDigitPin(pin) {
  return /^\d{4}$/.test(pin.trim());
}
function generateFriendCode(uid) {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const suffix = clean.slice(-4).padStart(4, "8");
  const randomDigits = Math.floor(10 + Math.random() * 90);
  return `CT${randomDigits}${suffix}`;
}
function computeLegacySha256Pin(pin) {
  return crypto3.createHash("sha256").update(`tabletop_nexus_pin_v1:${pin.trim()}`).digest("hex");
}
function computeLegacyFallbackPin(pin) {
  const salted = `tabletop_nexus_pin_v1:${pin.trim()}`;
  let h1 = 2166136261;
  let h2 = 2654435769;
  for (let i = 0; i < salted.length; i++) {
    const c = salted.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 16777619);
    h2 ^= c + i;
    h2 = Math.imul(h2, 2246822507);
  }
  return `fb_${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}
function timingSafeStringEqual(a, b) {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto3.timingSafeEqual(bufA, bufB);
}
function verifyUserPinHash(pin, storedHash) {
  if (!storedHash) return { matched: false, needsScryptUpgrade: false };
  const clean = pin.trim();
  if (storedHash.startsWith("scrypt:")) {
    return {
      matched: verifyPinScrypt(clean, storedHash),
      needsScryptUpgrade: false
    };
  }
  const legacySha = computeLegacySha256Pin(clean);
  if (timingSafeStringEqual(storedHash, legacySha)) {
    return { matched: true, needsScryptUpgrade: true };
  }
  const legacyFb = computeLegacyFallbackPin(clean);
  if (timingSafeStringEqual(storedHash, legacyFb)) {
    return { matched: true, needsScryptUpgrade: true };
  }
  return { matched: false, needsScryptUpgrade: false };
}
function sanitizePublicProfile(rec) {
  const { pinHash, ...pub } = rec;
  return {
    ...pub,
    accountNameLower: pub.accountNameLower || pub.accountName.trim().toLowerCase(),
    friendCode: pub.friendCode || generateFriendCode(pub.uid),
    friends: Array.isArray(pub.friends) ? pub.friends : [],
    favoriteGame: pub.favoriteGame || "\u0E42\u0E08\u0E23\u0E02\u0E42\u0E21\u0E22\u0E0A\u0E35\u0E2A",
    hasPin: Boolean(pinHash || pub.hasPin),
    updatedAt: pub.updatedAt || pub.lastSeenAt || pub.createdAt
  };
}
function mapSupabaseSocialRow(row) {
  const uid = String(row.uid);
  const accountName = String(row.account_name || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19");
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  return {
    uid,
    accountName,
    accountNameLower: row.account_name_lower ? String(row.account_name_lower) : accountName.trim().toLowerCase(),
    friendCode: row.friend_code ? String(row.friend_code) : generateFriendCode(uid),
    friends: Array.isArray(row.friends) ? row.friends.map((x) => String(x)).filter(Boolean) : [],
    pinHash: row.pin_hash ? String(row.pin_hash) : void 0,
    hasPin: Boolean(row.pin_hash),
    email: row.email ? String(row.email) : void 0,
    avatarUrl: row.avatar_url ? String(row.avatar_url) : void 0,
    elo: Number(row.elo ?? 1200),
    matchesPlayed: Number(row.matches_played ?? 0),
    wins: Number(row.wins ?? 0),
    favoriteGame: row.favorite_game ? String(row.favorite_game) : "\u0E42\u0E08\u0E23\u0E02\u0E42\u0E21\u0E22\u0E0A\u0E35\u0E2A",
    packageTier: row.package_tier || "plus",
    licenseCode: row.license_code ? String(row.license_code) : null,
    isSuperAdmin: Boolean(row.is_super_admin),
    isBanned: Boolean(row.is_banned),
    banReason: String(row.ban_reason || ""),
    lastSeenAt: row.last_seen_at ? String(row.last_seen_at) : nowIso,
    createdAt: row.created_at ? String(row.created_at) : nowIso,
    updatedAt: row.updated_at ? String(row.updated_at) : nowIso
  };
}
function isMissingSchemaError(err) {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || "");
  return code === "42703" || code === "42P01" || code === "PGRST204" || code === "PGRST205" || msg.includes("friend_code") || msg.includes("friend_requests") || msg.includes("room_invites") || msg.includes("pin_hash");
}
var cachedV2Ready = null;
async function checkSupabaseSocialSchemaReady(force = false) {
  const sb = getSupabaseAdmin();
  if (!sb) return false;
  if (!force && cachedV2Ready && Date.now() - cachedV2Ready.checkedAt < 2e4) {
    return cachedV2Ready.ready;
  }
  const [uRes, frRes, riRes] = await Promise.all([
    sb.from("users").select("uid, friend_code, pin_hash, friends, favorite_game").limit(1),
    sb.from("friend_requests").select("id").limit(1),
    sb.from("room_invites").select("id").limit(1)
  ]);
  const ready = !uRes.error && !frRes.error && !riRes.error;
  cachedV2Ready = { ready, checkedAt: Date.now() };
  return ready;
}
async function getSupabaseIfV2Ready() {
  const sb = getSupabaseAdmin();
  if (!sb) return null;
  const ready = await checkSupabaseSocialSchemaReady();
  return ready ? sb : null;
}
async function mirrorUserToCommercialFallback(rec) {
  if (getSupabaseAdmin()) return;
  await upsertUserProfile({
    uid: rec.uid,
    accountName: rec.accountName,
    email: rec.email,
    avatarUrl: rec.avatarUrl,
    elo: rec.elo,
    matchesPlayed: rec.matchesPlayed,
    wins: rec.wins,
    packageTier: rec.packageTier,
    licenseCode: rec.licenseCode,
    isSuperAdmin: rec.isSuperAdmin,
    isBanned: rec.isBanned,
    banReason: rec.banReason,
    createdAt: rec.createdAt
  });
}

// server/enterprise/socialEloRouter.ts
import express from "express";

// server/enterprise/socialAuthRepository.ts
async function isAccountNameTakenServer(accountName, excludeUid) {
  const clean = accountName.trim();
  if (!clean) return false;
  const lower = clean.toLowerCase();
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const [exactLower, ilikeRes] = await Promise.all([
      sb.from("users").select("uid, account_name").eq("account_name_lower", lower).limit(10),
      sb.from("users").select("uid, account_name").ilike("account_name", clean).limit(10)
    ]);
    const rows = [...exactLower.data || [], ...ilikeRes.data || []];
    return rows.some(
      (r) => String(r.uid) !== excludeUid && String(r.account_name || "").trim().toLowerCase() === lower
    );
  }
  return Object.values(socialState.users).some(
    (u) => u.uid !== excludeUid && u.accountName.trim().toLowerCase() === lower
  );
}
async function getSocialUserProfileServer(uid) {
  const cleanUid = uid.trim();
  if (!cleanUid) return null;
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data, error } = await sb.from("users").select("*").eq("uid", cleanUid).maybeSingle();
    if (!error && data) {
      return sanitizePublicProfile(mapSupabaseSocialRow(data));
    }
    if (error && !isMissingSchemaError(error)) {
      throw new Error(error.message);
    }
  }
  const local = socialState.users[cleanUid];
  return local ? sanitizePublicProfile(local) : null;
}
async function getSocialUserProfilesBatchServer(uids) {
  const unique = Array.from(
    new Set(uids.map((u) => u.trim()).filter(Boolean))
  ).slice(0, 150);
  if (unique.length === 0) return [];
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data, error } = await sb.from("users").select("*").in("uid", unique);
    if (!error && data) {
      return data.map((row) => sanitizePublicProfile(mapSupabaseSocialRow(row)));
    }
  }
  return unique.map((id) => socialState.users[id]).filter((u) => Boolean(u)).map(sanitizePublicProfile);
}
async function registerOrUpdateAccountServer(params) {
  const uid = params.uid.trim();
  if (!uid) throw new Error("\u0E15\u0E49\u0E2D\u0E07\u0E23\u0E30\u0E1A\u0E38\u0E23\u0E2B\u0E31\u0E2A\u0E1C\u0E39\u0E49\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19 (uid)");
  let cleanName = params.accountName.trim().slice(0, 50);
  if (cleanName.length < 2) {
    throw new Error("\u0E01\u0E23\u0E38\u0E13\u0E32\u0E15\u0E31\u0E49\u0E07\u0E0A\u0E37\u0E48\u0E2D Account \u0E2D\u0E22\u0E48\u0E32\u0E07\u0E19\u0E49\u0E2D\u0E22 2 \u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23");
  }
  let hashedPin;
  if (params.pin !== void 0 && params.pin.trim() !== "") {
    if (!isValidFourDigitPin(params.pin)) {
      throw new Error("\u0E23\u0E2B\u0E31\u0E2A PIN \u0E15\u0E49\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E15\u0E31\u0E27\u0E40\u0E25\u0E02 4 \u0E2B\u0E25\u0E31\u0E01\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19 (\u0E40\u0E0A\u0E48\u0E19 1234)");
    }
    hashedPin = hashPinScrypt(params.pin.trim());
  }
  const taken = await isAccountNameTakenServer(cleanName, uid);
  if (taken) {
    if (params.allowAutoSuffix) {
      const suffix = uid.replace(/[^a-zA-Z0-9]/g, "").slice(0, 4) || "99";
      cleanName = `${cleanName.slice(0, 42)}_${suffix}`;
      if (await isAccountNameTakenServer(cleanName, uid)) {
        cleanName = `${cleanName.slice(0, 38)}_${Date.now().toString().slice(-4)}`;
      }
    } else {
      throw new Error(
        `\u0E0A\u0E37\u0E48\u0E2D\u0E1A\u0E31\u0E0D\u0E0A\u0E35 "${cleanName}" \u0E21\u0E35\u0E1C\u0E39\u0E49\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19\u0E41\u0E25\u0E49\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E43\u0E0A\u0E49\u0E0A\u0E37\u0E48\u0E2D\u0E2D\u0E37\u0E48\u0E19 \u0E2B\u0E23\u0E37\u0E2D\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E23\u0E30\u0E1A\u0E1A\u0E14\u0E49\u0E27\u0E22\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E40\u0E14\u0E34\u0E21\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E23\u0E2B\u0E31\u0E2A PIN`
      );
    }
  }
  const cfg = await getCommercialConfig();
  const cleanEmail = normalizeEmail(params.email);
  const autoSuperAdmin = Boolean(params.verifiedSuperAdmin) && (cleanEmail === PRIMARY_SUPER_ADMIN_EMAIL || cleanEmail.length > 0 && cfg.adminEmails.includes(cleanEmail));
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const lower = cleanName.toLowerCase();
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data: existingRaw } = await sb.from("users").select("*").eq("uid", uid).maybeSingle();
    const existing2 = existingRaw ? mapSupabaseSocialRow(existingRaw) : null;
    const nextRow = {
      uid,
      account_name: cleanName,
      account_name_lower: lower,
      friend_code: existing2?.friendCode || params.friendCode && params.friendCode.trim().slice(0, 16) || generateFriendCode(uid),
      friends: existing2?.friends && existing2.friends.length > 0 ? existing2.friends : Array.isArray(params.friends) ? Array.from(new Set(params.friends.slice(0, 200))) : [],
      email: cleanEmail || existing2?.email || null,
      avatar_url: params.avatarUrl !== void 0 ? params.avatarUrl : existing2?.avatarUrl || null,
      elo: existing2?.elo ?? 1200,
      matches_played: existing2?.matchesPlayed ?? 0,
      wins: existing2?.wins ?? 0,
      favorite_game: existing2?.favoriteGame || "\u0E42\u0E08\u0E23\u0E02\u0E42\u0E21\u0E22\u0E0A\u0E35\u0E2A",
      package_tier: autoSuperAdmin ? "super_admin" : existing2?.packageTier || "plus",
      license_code: existing2?.licenseCode || null,
      is_super_admin: autoSuperAdmin || Boolean(existing2?.isSuperAdmin),
      is_banned: Boolean(existing2?.isBanned),
      ban_reason: existing2?.banReason || "",
      last_seen_at: nowIso,
      created_at: existing2?.createdAt || nowIso,
      updated_at: nowIso
    };
    if (hashedPin) {
      nextRow.pin_hash = hashedPin;
    } else if (existing2?.pinHash) {
      nextRow.pin_hash = existing2.pinHash;
    }
    const { error } = await sb.from("users").upsert(nextRow);
    if (error) throw new Error(error.message);
    return sanitizePublicProfile(mapSupabaseSocialRow(nextRow));
  }
  const existing = socialState.users[uid];
  const nextRec = {
    uid,
    accountName: cleanName,
    accountNameLower: lower,
    friendCode: existing?.friendCode || params.friendCode && params.friendCode.trim().slice(0, 16) || generateFriendCode(uid),
    friends: existing?.friends && existing.friends.length > 0 ? existing.friends : Array.isArray(params.friends) ? Array.from(new Set(params.friends.slice(0, 200))) : [],
    pinHash: hashedPin || existing?.pinHash,
    email: cleanEmail || existing?.email,
    avatarUrl: params.avatarUrl !== void 0 ? params.avatarUrl || void 0 : existing?.avatarUrl,
    elo: existing?.elo ?? 1200,
    matchesPlayed: existing?.matchesPlayed ?? 0,
    wins: existing?.wins ?? 0,
    favoriteGame: existing?.favoriteGame || "\u0E42\u0E08\u0E23\u0E02\u0E42\u0E21\u0E22\u0E0A\u0E35\u0E2A",
    packageTier: autoSuperAdmin ? "super_admin" : existing?.packageTier || "plus",
    licenseCode: existing?.licenseCode || null,
    isSuperAdmin: autoSuperAdmin || Boolean(existing?.isSuperAdmin),
    isBanned: Boolean(existing?.isBanned),
    banReason: existing?.banReason || "",
    lastSeenAt: nowIso,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso
  };
  socialState.users[uid] = nextRec;
  persistSocialState();
  await mirrorUserToCommercialFallback(nextRec);
  return sanitizePublicProfile(nextRec);
}
async function authenticateAccountByPinServer(params) {
  const cleanId = params.identifier.trim();
  if (!cleanId) {
    return { error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E01\u0E23\u0E2D\u0E01\u0E0A\u0E37\u0E48\u0E2D Account \u0E2B\u0E23\u0E37\u0E2D\u0E23\u0E2B\u0E31\u0E2A\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19 (Friend Code)" };
  }
  const cleanPin = params.pin.trim();
  if (!isValidFourDigitPin(cleanPin)) {
    return { error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E01\u0E23\u0E2D\u0E01\u0E23\u0E2B\u0E31\u0E2A PIN 4 \u0E2B\u0E25\u0E31\u0E01 (\u0E15\u0E31\u0E27\u0E40\u0E25\u0E02 0\u20139)" };
  }
  const qLower = cleanId.toLowerCase();
  const qUpper = cleanId.toUpperCase();
  let candidates = [];
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const [byNameLower, byCode, byUid, byNameIlike, byEmail] = await Promise.all([
      sb.from("users").select("*").eq("account_name_lower", qLower).limit(10),
      sb.from("users").select("*").ilike("friend_code", qUpper).limit(10),
      sb.from("users").select("*").eq("uid", cleanId).limit(5),
      sb.from("users").select("*").ilike("account_name", cleanId).limit(10),
      cleanId.includes("@") ? sb.from("users").select("*").ilike("email", qLower).limit(10) : Promise.resolve({ data: [] })
    ]);
    const dedup = /* @__PURE__ */ new Map();
    for (const r of [
      ...byNameLower.data || [],
      ...byCode.data || [],
      ...byUid.data || [],
      ...byNameIlike.data || [],
      ...byEmail.data || []
    ]) {
      const mapped = mapSupabaseSocialRow(r);
      dedup.set(mapped.uid, mapped);
    }
    candidates = Array.from(dedup.values());
  } else {
    candidates = Object.values(socialState.users).filter(
      (u) => u.accountName.trim().toLowerCase() === qLower || (u.friendCode || "").trim().toUpperCase() === qUpper || u.uid.trim().toLowerCase() === qLower || (u.email || "").trim().toLowerCase() === qLower
    );
  }
  if (candidates.length === 0) {
    return {
      notFound: true,
      error: `\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1A\u0E31\u0E0D\u0E0A\u0E35 "${cleanId}" \u0E43\u0E19\u0E23\u0E30\u0E1A\u0E1A \u0E01\u0E23\u0E38\u0E13\u0E32\u0E15\u0E23\u0E27\u0E08\u0E2A\u0E2D\u0E1A\u0E0A\u0E37\u0E48\u0E2D\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E2B\u0E23\u0E37\u0E2D\u0E2A\u0E21\u0E31\u0E04\u0E23\u0E15\u0E31\u0E49\u0E07\u0E0A\u0E37\u0E48\u0E2D\u0E43\u0E2B\u0E21\u0E48`
    };
  }
  for (const cand of candidates) {
    if (!cand.pinHash) continue;
    const check = verifyUserPinHash(cleanPin, cand.pinHash);
    if (check.matched) {
      if (check.needsScryptUpgrade) {
        const upgradedHash = hashPinScrypt(cleanPin);
        const nowIso2 = (/* @__PURE__ */ new Date()).toISOString();
        if (sb) {
          await sb.from("users").update({
            pin_hash: upgradedHash,
            account_name_lower: cand.accountName.trim().toLowerCase(),
            last_seen_at: nowIso2,
            updated_at: nowIso2
          }).eq("uid", cand.uid);
        } else {
          cand.pinHash = upgradedHash;
          cand.lastSeenAt = nowIso2;
          cand.updatedAt = nowIso2;
          socialState.users[cand.uid] = cand;
          persistSocialState();
        }
      }
      return { profile: sanitizePublicProfile(cand) };
    }
  }
  const legacyTarget = candidates.find((c) => !c.pinHash);
  if (!legacyTarget) {
    return { error: "\u0E23\u0E2B\u0E31\u0E2A PIN 4 \u0E2B\u0E25\u0E31\u0E01\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07" };
  }
  const cleanVerifyCode = (params.legacyFriendCode || "").trim().toLowerCase();
  const isIdentifierCode = (legacyTarget.friendCode || "").trim().toLowerCase() === qLower || legacyTarget.uid.trim().toLowerCase() === qLower;
  if (!isIdentifierCode && cleanVerifyCode !== (legacyTarget.friendCode || "").trim().toLowerCase()) {
    return {
      requiresLegacyFriendCode: true,
      error: "\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E19\u0E35\u0E49\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E44\u0E27\u0E49\u0E01\u0E48\u0E2D\u0E19\u0E23\u0E30\u0E1A\u0E1A PIN 4 \u0E2B\u0E25\u0E31\u0E01 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E01\u0E23\u0E2D\u0E01\u0E23\u0E2B\u0E31\u0E2A\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19 (Friend Code \u0E40\u0E0A\u0E48\u0E19 CT...) \u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E15\u0E31\u0E27\u0E15\u0E19\u0E41\u0E25\u0E30\u0E15\u0E31\u0E49\u0E07\u0E23\u0E2B\u0E31\u0E2A PIN 4 \u0E2B\u0E25\u0E31\u0E01\u0E19\u0E35\u0E49\u0E40\u0E1B\u0E47\u0E19 PIN \u0E1B\u0E23\u0E30\u0E08\u0E33\u0E1A\u0E31\u0E0D\u0E0A\u0E35"
    };
  }
  const newScryptHash = hashPinScrypt(cleanPin);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  if (sb) {
    await sb.from("users").update({
      pin_hash: newScryptHash,
      account_name_lower: legacyTarget.accountName.trim().toLowerCase(),
      last_seen_at: nowIso,
      updated_at: nowIso
    }).eq("uid", legacyTarget.uid);
  } else {
    legacyTarget.pinHash = newScryptHash;
    legacyTarget.lastSeenAt = nowIso;
    legacyTarget.updatedAt = nowIso;
    socialState.users[legacyTarget.uid] = legacyTarget;
    persistSocialState();
  }
  return {
    profile: sanitizePublicProfile({ ...legacyTarget, pinHash: newScryptHash })
  };
}
async function updateAccountPinServer(uid, newPin) {
  if (!isValidFourDigitPin(newPin)) {
    throw new Error("\u0E23\u0E2B\u0E31\u0E2A PIN \u0E15\u0E49\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E15\u0E31\u0E27\u0E40\u0E25\u0E02 4 \u0E2B\u0E25\u0E31\u0E01\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19 (\u0E40\u0E0A\u0E48\u0E19 1234)");
  }
  const hashed = hashPinScrypt(newPin.trim());
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data, error } = await sb.from("users").update({ pin_hash: hashed, updated_at: nowIso }).eq("uid", uid).select("*").maybeSingle();
    if (error) throw new Error(error.message);
    return data ? sanitizePublicProfile(mapSupabaseSocialRow(data)) : null;
  }
  const existing = socialState.users[uid];
  if (!existing) return null;
  existing.pinHash = hashed;
  existing.updatedAt = nowIso;
  persistSocialState();
  return sanitizePublicProfile(existing);
}
async function updateAccountAvatarServer(uid, avatarUrl) {
  const cleanUrl = avatarUrl.trim().slice(0, 600);
  if (cleanUrl && !/^https?:\/\//i.test(cleanUrl) && !cleanUrl.startsWith("/")) {
    throw new Error("\u0E25\u0E34\u0E07\u0E01\u0E4C\u0E23\u0E39\u0E1B\u0E42\u0E1B\u0E23\u0E44\u0E1F\u0E25\u0E4C\u0E15\u0E49\u0E2D\u0E07\u0E02\u0E36\u0E49\u0E19\u0E15\u0E49\u0E19\u0E14\u0E49\u0E27\u0E22 http:// \u0E2B\u0E23\u0E37\u0E2D https://");
  }
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data, error } = await sb.from("users").update({ avatar_url: cleanUrl || null, updated_at: nowIso }).eq("uid", uid).select("*").maybeSingle();
    if (error) throw new Error(error.message);
    return data ? sanitizePublicProfile(mapSupabaseSocialRow(data)) : null;
  }
  const existing = socialState.users[uid];
  if (!existing) return null;
  existing.avatarUrl = cleanUrl || void 0;
  existing.updatedAt = nowIso;
  persistSocialState();
  await mirrorUserToCommercialFallback(existing);
  return sanitizePublicProfile(existing);
}

// server/enterprise/socialEloRepository.ts
async function searchSocialUsersServer(searchText, excludeUid) {
  const trimmed = searchText.trim();
  if (!trimmed) return [];
  const escaped = trimmed.replace(/[%_\\]/g, "");
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const [byName, byCode, byUid] = await Promise.all([
      sb.from("users").select("*").ilike("account_name", `%${escaped}%`).limit(20),
      sb.from("users").select("*").ilike("friend_code", `%${escaped}%`).limit(15),
      sb.from("users").select("*").eq("uid", trimmed).limit(5)
    ]);
    const dedup = /* @__PURE__ */ new Map();
    for (const r of [
      ...byName.data || [],
      ...byCode.data || [],
      ...byUid.data || []
    ]) {
      const pub = sanitizePublicProfile(mapSupabaseSocialRow(r));
      if (!excludeUid || pub.uid !== excludeUid) {
        dedup.set(pub.uid, pub);
      }
    }
    return Array.from(dedup.values()).slice(0, 25);
  }
  const lower = trimmed.toLowerCase();
  return Object.values(socialState.users).filter((u) => {
    if (excludeUid && u.uid === excludeUid) return false;
    return u.accountName.toLowerCase().includes(lower) || (u.friendCode || "").toLowerCase().includes(lower) || u.uid.toLowerCase() === lower;
  }).slice(0, 25).map(sanitizePublicProfile);
}
function mapFriendRequestRow(r) {
  return {
    id: String(r.id),
    fromUid: String(r.from_uid),
    fromName: String(r.from_name || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19"),
    fromFriendCode: String(r.from_friend_code || ""),
    toUid: String(r.to_uid),
    toName: String(r.to_name || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19"),
    status: r.status || "pending",
    createdAt: String(r.created_at || (/* @__PURE__ */ new Date()).toISOString())
  };
}
function mapRoomInviteRow(r) {
  return {
    id: String(r.id),
    roomId: String(r.room_id),
    roomCode: String(r.room_code),
    roomName: String(r.room_name),
    fromUid: String(r.from_uid),
    fromName: String(r.from_name),
    toUid: String(r.to_uid),
    createdAt: String(r.created_at || (/* @__PURE__ */ new Date()).toISOString())
  };
}
async function getUserSocialStateServer(uid) {
  const cleanUid = uid.trim();
  if (!cleanUid) {
    return {
      profile: null,
      incomingRequests: [],
      outgoingRequests: [],
      roomInvites: []
    };
  }
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const [uRes, inRes, outRes, invRes] = await Promise.all([
      sb.from("users").select("*").eq("uid", cleanUid).maybeSingle(),
      sb.from("friend_requests").select("*").eq("to_uid", cleanUid).eq("status", "pending").order("created_at", { ascending: false }).limit(50),
      sb.from("friend_requests").select("*").eq("from_uid", cleanUid).eq("status", "pending").order("created_at", { ascending: false }).limit(50),
      sb.from("room_invites").select("*").eq("to_uid", cleanUid).order("created_at", { ascending: false }).limit(30)
    ]);
    return {
      profile: uRes.data ? sanitizePublicProfile(mapSupabaseSocialRow(uRes.data)) : null,
      incomingRequests: (inRes.data || []).map(mapFriendRequestRow),
      outgoingRequests: (outRes.data || []).map(mapFriendRequestRow),
      roomInvites: (invRes.data || []).map(mapRoomInviteRow)
    };
  }
  const profile = socialState.users[cleanUid] ? sanitizePublicProfile(socialState.users[cleanUid]) : null;
  const incomingRequests = Object.values(socialState.friendRequests).filter((r) => r.toUid === cleanUid && r.status === "pending").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const outgoingRequests = Object.values(socialState.friendRequests).filter((r) => r.fromUid === cleanUid && r.status === "pending").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const roomInvites = Object.values(socialState.roomInvites).filter((i) => i.toUid === cleanUid).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { profile, incomingRequests, outgoingRequests, roomInvites };
}
async function addMutualFriendship(uidA, uidB) {
  if (!uidA || !uidB || uidA === uidB) return;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data } = await sb.from("users").select("uid, friends").in("uid", [uidA, uidB]);
    for (const row of data || []) {
      const uid = String(row.uid);
      const other = uid === uidA ? uidB : uidA;
      const existing = Array.isArray(row.friends) ? row.friends.map((x) => String(x)) : [];
      if (!existing.includes(other)) {
        await sb.from("users").update({ friends: [...existing, other], updated_at: nowIso }).eq("uid", uid);
      }
    }
    return;
  }
  for (const [selfId, otherId] of [
    [uidA, uidB],
    [uidB, uidA]
  ]) {
    const rec = socialState.users[selfId];
    if (rec) {
      const cur = Array.isArray(rec.friends) ? rec.friends : [];
      if (!cur.includes(otherId)) {
        rec.friends = [...cur, otherId];
        rec.updatedAt = nowIso;
      }
    }
  }
  persistSocialState();
}
async function sendFriendRequestServer(params) {
  if (params.fromUid === params.toUid) {
    throw new Error("\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E2A\u0E48\u0E07\u0E04\u0E33\u0E02\u0E2D\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E2B\u0E32\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07\u0E44\u0E14\u0E49");
  }
  const [fromUser, toUser] = await Promise.all([
    getSocialUserProfileServer(params.fromUid),
    getSocialUserProfileServer(params.toUid)
  ]);
  if (!fromUser || !toUser) {
    throw new Error("\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19");
  }
  const reqId = `${fromUser.uid}_${toUser.uid}`;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const payload = {
    id: reqId,
    fromUid: fromUser.uid,
    fromName: fromUser.accountName,
    fromFriendCode: fromUser.friendCode || "",
    toUid: toUser.uid,
    toName: toUser.accountName,
    status: "pending",
    createdAt: nowIso
  };
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { error } = await sb.from("friend_requests").upsert({
      id: payload.id,
      from_uid: payload.fromUid,
      from_name: payload.fromName,
      from_friend_code: payload.fromFriendCode,
      to_uid: payload.toUid,
      to_name: payload.toName,
      status: "pending",
      created_at: nowIso,
      updated_at: nowIso
    });
    if (error) throw new Error(error.message);
    return payload;
  }
  socialState.friendRequests[reqId] = payload;
  persistSocialState();
  return payload;
}
async function respondFriendRequestServer(params) {
  const status = params.accept ? "accepted" : "declined";
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data: reqRow } = await sb.from("friend_requests").select("*").eq("id", params.requestId).maybeSingle();
    if (!reqRow) throw new Error("\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E04\u0E33\u0E02\u0E2D\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E19\u0E35\u0E49");
    if (String(reqRow.to_uid) !== params.actorUid) {
      throw new Error("\u0E44\u0E21\u0E48\u0E21\u0E35\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E15\u0E2D\u0E1A\u0E23\u0E31\u0E1A\u0E04\u0E33\u0E02\u0E2D\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E19\u0E35\u0E49");
    }
    const { error } = await sb.from("friend_requests").update({ status, updated_at: nowIso }).eq("id", params.requestId);
    if (error) throw new Error(error.message);
    const fromUid = String(reqRow.from_uid);
    const toUid = String(reqRow.to_uid);
    if (params.accept) {
      await addMutualFriendship(fromUid, toUid);
    }
    return { fromUid, toUid, status };
  }
  const existing = socialState.friendRequests[params.requestId];
  if (!existing) throw new Error("\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E04\u0E33\u0E02\u0E2D\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E19\u0E35\u0E49");
  if (existing.toUid !== params.actorUid) {
    throw new Error("\u0E44\u0E21\u0E48\u0E21\u0E35\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E15\u0E2D\u0E1A\u0E23\u0E31\u0E1A\u0E04\u0E33\u0E02\u0E2D\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E19\u0E35\u0E49");
  }
  existing.status = status;
  if (params.accept) {
    await addMutualFriendship(existing.fromUid, existing.toUid);
  }
  persistSocialState();
  return { fromUid: existing.fromUid, toUid: existing.toUid, status };
}
async function addInstantMutualFriendServer(params) {
  const clean = params.targetCodeOrUid.trim();
  if (!clean) throw new Error("\u0E23\u0E2B\u0E31\u0E2A\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07");
  let target = await getSocialUserProfileServer(clean);
  if (!target) {
    const found = await searchSocialUsersServer(clean, params.myUid);
    const upper = clean.toUpperCase();
    target = found.find(
      (u) => (u.friendCode || "").toUpperCase() === upper || u.uid === clean || u.accountName.toLowerCase() === clean.toLowerCase()
    ) || found[0] || null;
  }
  if (!target && params.fallbackAccountName) {
    target = await registerOrUpdateAccountServer({
      uid: clean,
      accountName: params.fallbackAccountName.slice(0, 50) || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19",
      avatarUrl: params.fallbackAvatarUrl,
      allowAutoSuffix: true
    });
  }
  if (!target) throw new Error(`\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E08\u0E32\u0E01\u0E23\u0E2B\u0E31\u0E2A "${clean}"`);
  if (target.uid === params.myUid) {
    throw new Error("\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E44\u0E14\u0E49");
  }
  await addMutualFriendship(params.myUid, target.uid);
  return await getSocialUserProfileServer(target.uid) || target;
}
async function sendRoomInviteServer(params) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const id = `inv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const invite = {
    id,
    roomId: params.roomId,
    roomCode: params.roomCode,
    roomName: params.roomName,
    fromUid: params.fromUid,
    fromName: params.fromName,
    toUid: params.toUid,
    createdAt: nowIso
  };
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { error } = await sb.from("room_invites").insert({
      id: invite.id,
      room_id: invite.roomId,
      room_code: invite.roomCode,
      room_name: invite.roomName,
      from_uid: invite.fromUid,
      from_name: invite.fromName,
      to_uid: invite.toUid,
      created_at: nowIso
    });
    if (error) throw new Error(error.message);
    return invite;
  }
  socialState.roomInvites[id] = invite;
  persistSocialState();
  return invite;
}
async function dismissRoomInviteServer(inviteId, actorUid) {
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data: existing2 } = await sb.from("room_invites").select("to_uid").eq("id", inviteId).maybeSingle();
    if (!existing2) return null;
    if (actorUid && String(existing2.to_uid) !== actorUid) {
      throw new Error("\u0E44\u0E21\u0E48\u0E21\u0E35\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E25\u0E1A\u0E04\u0E33\u0E40\u0E0A\u0E34\u0E0D\u0E2B\u0E49\u0E2D\u0E07\u0E19\u0E35\u0E49");
    }
    await sb.from("room_invites").delete().eq("id", inviteId);
    return String(existing2.to_uid);
  }
  const existing = socialState.roomInvites[inviteId];
  if (!existing) return null;
  if (actorUid && existing.toUid !== actorUid) {
    throw new Error("\u0E44\u0E21\u0E48\u0E21\u0E35\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E25\u0E1A\u0E04\u0E33\u0E40\u0E0A\u0E34\u0E0D\u0E2B\u0E49\u0E2D\u0E07\u0E19\u0E35\u0E49");
  }
  delete socialState.roomInvites[inviteId];
  persistSocialState();
  return existing.toUid;
}
function toLeaderboardEntry(u) {
  const matches = Math.max(0, Number(u.matchesPlayed || 0));
  const wins = Math.max(0, Number(u.wins || 0));
  return {
    id: u.uid,
    playerName: u.accountName,
    overallElo: Number(u.elo || 1200),
    matchesPlayed: matches,
    wins,
    winRate: matches > 0 ? Math.round(wins / matches * 100) : 0,
    favoriteGame: u.favoriteGame || "\u0E42\u0E08\u0E23\u0E02\u0E42\u0E21\u0E22\u0E0A\u0E35\u0E2A",
    updatedAt: u.updatedAt || u.lastSeenAt || u.createdAt
  };
}
async function listLeaderboardServer(limitCount = 100) {
  const safeLimit = Math.max(1, Math.min(200, Math.round(limitCount)));
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data, error } = await sb.from("users").select(
      "uid, account_name, elo, matches_played, wins, favorite_game, updated_at, created_at"
    ).gt("matches_played", 0).order("elo", { ascending: false }).limit(safeLimit);
    if (!error && data) {
      return data.map((r) => toLeaderboardEntry(mapSupabaseSocialRow(r)));
    }
  }
  return Object.values(socialState.users).filter((u) => Number(u.matchesPlayed || 0) > 0).sort((a, b) => Number(b.elo || 1200) - Number(a.elo || 1200)).slice(0, safeLimit).map((u) => toLeaderboardEntry(sanitizePublicProfile(u)));
}
async function recordGameEloUpdatesServer(params) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const favGame = params.favoriteGameTitle.trim().slice(0, 80) || "\u0E42\u0E08\u0E23\u0E02\u0E42\u0E21\u0E22\u0E0A\u0E35\u0E2A";
  const validEntries = params.entries.filter((e) => e.uid && !e.uid.startsWith("bot_")).slice(0, 30);
  const sb = await getSupabaseIfV2Ready();
  for (const item of validEntries) {
    const delta = item.won ? 25 : -15;
    if (sb) {
      const { data: existing } = await sb.from("users").select("*").eq("uid", item.uid).maybeSingle();
      if (existing) {
        const prevElo = Number(existing.elo ?? 1500);
        const prevMatches = Number(existing.matches_played ?? 0);
        const prevWins = Number(existing.wins ?? 0);
        const baseElo = prevMatches === 0 && prevElo === 1200 ? 1500 : prevElo;
        await sb.from("users").update({
          account_name: item.name.trim().slice(0, 50) || existing.account_name,
          elo: Math.max(1e3, baseElo + delta),
          matches_played: prevMatches + 1,
          wins: prevWins + (item.won ? 1 : 0),
          favorite_game: favGame,
          updated_at: nowIso
        }).eq("uid", item.uid);
      } else {
        const cleanName = item.name.trim().slice(0, 50) || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19";
        await sb.from("users").upsert({
          uid: item.uid,
          account_name: cleanName,
          account_name_lower: cleanName.toLowerCase(),
          friend_code: generateFriendCode(item.uid),
          friends: [],
          elo: 1500 + delta,
          matches_played: 1,
          wins: item.won ? 1 : 0,
          favorite_game: favGame,
          package_tier: "plus",
          created_at: nowIso,
          updated_at: nowIso,
          last_seen_at: nowIso
        });
      }
    } else {
      const existing = socialState.users[item.uid];
      if (existing) {
        const prevMatches = Number(existing.matchesPlayed || 0);
        const baseElo = prevMatches === 0 && existing.elo === 1200 ? 1500 : existing.elo;
        existing.elo = Math.max(1e3, baseElo + delta);
        existing.matchesPlayed = prevMatches + 1;
        existing.wins = Number(existing.wins || 0) + (item.won ? 1 : 0);
        existing.favoriteGame = favGame;
        existing.updatedAt = nowIso;
        await mirrorUserToCommercialFallback(existing);
      } else {
        const cleanName = item.name.trim().slice(0, 50) || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19";
        const created = {
          uid: item.uid,
          accountName: cleanName,
          accountNameLower: cleanName.toLowerCase(),
          friendCode: generateFriendCode(item.uid),
          friends: [],
          elo: 1500 + delta,
          matchesPlayed: 1,
          wins: item.won ? 1 : 0,
          favoriteGame: favGame,
          packageTier: "plus",
          createdAt: nowIso,
          updatedAt: nowIso,
          lastSeenAt: nowIso
        };
        socialState.users[item.uid] = created;
        await mirrorUserToCommercialFallback(created);
      }
    }
  }
  if (!sb) persistSocialState();
}

// server/enterprise/firestoreMigrationService.ts
async function migrateFirestoreBatchServer(payload, actor) {
  const sbRaw = getSupabaseAdmin();
  const sb = await getSupabaseIfV2Ready();
  if (sbRaw && !sb) {
    throw new Error(
      "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49\u0E23\u0E31\u0E19\u0E2A\u0E04\u0E23\u0E34\u0E1B\u0E15\u0E4C SQL \u0E2A\u0E48\u0E27\u0E19\u0E40\u0E2A\u0E23\u0E34\u0E21 (v2) \u0E43\u0E19 Supabase SQL Editor \u0E01\u0E23\u0E38\u0E13\u0E32\u0E04\u0E31\u0E14\u0E25\u0E2D\u0E01\u0E2A\u0E04\u0E23\u0E34\u0E1B\u0E15\u0E4C\u0E41\u0E25\u0E30\u0E23\u0E31\u0E19\u0E43\u0E19 Supabase \u0E01\u0E48\u0E2D\u0E19\u0E40\u0E23\u0E34\u0E48\u0E21\u0E22\u0E49\u0E32\u0E22\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25"
    );
  }
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const incomingUsers = Array.isArray(payload.users) ? payload.users.slice(0, 150) : [];
  const incomingLb = Array.isArray(payload.leaderboard) ? payload.leaderboard.slice(0, 150) : [];
  const incomingReqs = Array.isArray(payload.friendRequests) ? payload.friendRequests.slice(0, 150) : [];
  const incomingInvites = Array.isArray(payload.roomInvites) ? payload.roomInvites.slice(0, 150) : [];
  const lbByUid = /* @__PURE__ */ new Map();
  for (const l of incomingLb) {
    if (l?.uid) lbByUid.set(l.uid.trim(), l);
  }
  const allUserUids = Array.from(
    /* @__PURE__ */ new Set([
      ...incomingUsers.map((u) => u.uid?.trim()).filter(Boolean),
      ...incomingLb.map((l) => l.uid?.trim()).filter(Boolean)
    ])
  );
  const existingMap = /* @__PURE__ */ new Map();
  if (sb && allUserUids.length > 0) {
    const { data } = await sb.from("users").select("*").in("uid", allUserUids);
    for (const row of data || []) {
      const mapped = mapSupabaseSocialRow(row);
      existingMap.set(mapped.uid, mapped);
    }
  } else {
    for (const id of allUserUids) {
      if (socialState.users[id]) existingMap.set(id, socialState.users[id]);
    }
  }
  let usersCreated = 0;
  let usersMerged = 0;
  let eloMerged = 0;
  const rowsToUpsert = [];
  const processedUids = /* @__PURE__ */ new Set();
  for (const u of incomingUsers) {
    const uid = String(u.uid || "").trim();
    if (!uid || processedUids.has(uid)) continue;
    processedUids.add(uid);
    const existing = existingMap.get(uid);
    const lb = lbByUid.get(uid);
    const mergedFriends = Array.from(
      /* @__PURE__ */ new Set([
        ...existing?.friends || [],
        ...Array.isArray(u.friends) ? u.friends.map(String).filter(Boolean) : []
      ])
    );
    const fsMatches = Number(lb?.matchesPlayed ?? 0);
    const fsWins = Number(lb?.wins ?? 0);
    const fsElo = Number(lb?.overallElo ?? 0);
    const curMatches = existing?.matchesPlayed ?? 0;
    const curWins = existing?.wins ?? 0;
    const curElo = existing?.elo ?? 1200;
    let finalMatches = curMatches;
    let finalWins = curWins;
    let finalElo = curElo;
    let finalFav = existing?.favoriteGame || "\u0E42\u0E08\u0E23\u0E02\u0E42\u0E21\u0E22\u0E0A\u0E35\u0E2A";
    if (lb && (fsMatches > curMatches || fsMatches === curMatches && fsElo > curElo)) {
      finalMatches = Math.max(curMatches, fsMatches);
      finalWins = Math.max(curWins, fsWins);
      finalElo = fsElo > 0 ? fsElo : curElo;
      if (lb.favoriteGame) finalFav = lb.favoriteGame.slice(0, 80);
      eloMerged++;
    }
    const accountName = existing?.accountName || String(u.accountName || lb?.playerName || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19").trim().slice(0, 50);
    const email = existing?.email || normalizeEmail(u.email) || void 0;
    const isAdmin = Boolean(existing?.isSuperAdmin) || Boolean(u.isSuperAdmin) || email === PRIMARY_SUPER_ADMIN_EMAIL;
    const packageTier = existing?.packageTier ? existing.packageTier : isAdmin ? "super_admin" : u.packageTier || "plus";
    const record = {
      uid,
      accountName,
      accountNameLower: accountName.toLowerCase(),
      friendCode: existing?.friendCode || u.friendCode || generateFriendCode(uid),
      friends: mergedFriends,
      pinHash: existing?.pinHash || u.pinHash || void 0,
      email,
      avatarUrl: existing?.avatarUrl || u.avatarUrl || void 0,
      elo: finalElo,
      matchesPlayed: finalMatches,
      wins: finalWins,
      favoriteGame: finalFav,
      packageTier,
      licenseCode: existing?.licenseCode ?? u.licenseKey ?? null,
      isSuperAdmin: isAdmin,
      isBanned: existing?.isBanned !== void 0 ? existing.isBanned : Boolean(u.isBanned),
      banReason: existing?.banReason || "",
      createdAt: existing?.createdAt || u.createdAt || nowIso,
      updatedAt: nowIso,
      lastSeenAt: existing?.lastSeenAt || u.updatedAt || nowIso
    };
    if (existing) usersMerged++;
    else usersCreated++;
    if (sb) {
      rowsToUpsert.push({
        uid: record.uid,
        account_name: record.accountName,
        account_name_lower: record.accountNameLower,
        friend_code: record.friendCode,
        friends: record.friends,
        pin_hash: record.pinHash || null,
        email: record.email || null,
        avatar_url: record.avatarUrl || null,
        elo: record.elo,
        matches_played: record.matchesPlayed,
        wins: record.wins,
        favorite_game: record.favoriteGame,
        package_tier: record.packageTier,
        license_code: record.licenseCode,
        is_super_admin: record.isSuperAdmin,
        is_banned: record.isBanned,
        ban_reason: record.banReason,
        created_at: record.createdAt,
        updated_at: record.updatedAt,
        last_seen_at: record.lastSeenAt
      });
    } else {
      socialState.users[uid] = record;
      await mirrorUserToCommercialFallback(record);
    }
  }
  for (const lb of incomingLb) {
    const uid = String(lb.uid || "").trim();
    if (!uid || processedUids.has(uid)) continue;
    processedUids.add(uid);
    const existing = existingMap.get(uid);
    const fsMatches = Number(lb.matchesPlayed ?? 0);
    const fsWins = Number(lb.wins ?? 0);
    const fsElo = Number(lb.overallElo ?? 1500);
    if (existing) {
      if (fsMatches > existing.matchesPlayed || fsMatches === existing.matchesPlayed && fsElo > existing.elo) {
        const nextElo = Math.max(1e3, fsElo);
        const nextMatches = Math.max(existing.matchesPlayed, fsMatches);
        const nextWins = Math.max(existing.wins, fsWins);
        const nextFav = lb.favoriteGame?.slice(0, 80) || existing.favoriteGame || "\u0E42\u0E08\u0E23\u0E02\u0E42\u0E21\u0E22\u0E0A\u0E35\u0E2A";
        eloMerged++;
        if (sb) {
          rowsToUpsert.push({
            uid: existing.uid,
            account_name: existing.accountName,
            account_name_lower: existing.accountNameLower,
            friend_code: existing.friendCode,
            friends: existing.friends,
            pin_hash: existing.pinHash || null,
            email: existing.email || null,
            avatar_url: existing.avatarUrl || null,
            elo: nextElo,
            matches_played: nextMatches,
            wins: nextWins,
            favorite_game: nextFav,
            package_tier: existing.packageTier,
            license_code: existing.licenseCode,
            is_super_admin: existing.isSuperAdmin,
            is_banned: existing.isBanned,
            ban_reason: existing.banReason,
            created_at: existing.createdAt,
            updated_at: nowIso,
            last_seen_at: existing.lastSeenAt || nowIso
          });
        } else {
          existing.elo = nextElo;
          existing.matchesPlayed = nextMatches;
          existing.wins = nextWins;
          existing.favoriteGame = nextFav;
          existing.updatedAt = nowIso;
          await mirrorUserToCommercialFallback(existing);
        }
      }
    } else if (fsMatches > 0) {
      const cleanName = String(lb.playerName || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19").trim().slice(0, 50);
      const created = {
        uid,
        accountName: cleanName,
        accountNameLower: cleanName.toLowerCase(),
        friendCode: generateFriendCode(uid),
        friends: [],
        elo: Math.max(1e3, fsElo),
        matchesPlayed: fsMatches,
        wins: fsWins,
        favoriteGame: lb.favoriteGame?.slice(0, 80) || "\u0E42\u0E08\u0E23\u0E02\u0E42\u0E21\u0E22\u0E0A\u0E35\u0E2A",
        packageTier: "plus",
        createdAt: lb.updatedAt || nowIso,
        updatedAt: nowIso,
        lastSeenAt: lb.updatedAt || nowIso
      };
      usersCreated++;
      eloMerged++;
      if (sb) {
        rowsToUpsert.push({
          uid: created.uid,
          account_name: created.accountName,
          account_name_lower: created.accountNameLower,
          friend_code: created.friendCode,
          friends: [],
          elo: created.elo,
          matches_played: created.matchesPlayed,
          wins: created.wins,
          favorite_game: created.favoriteGame,
          package_tier: "plus",
          created_at: created.createdAt,
          updated_at: nowIso,
          last_seen_at: created.lastSeenAt
        });
      } else {
        socialState.users[uid] = created;
        await mirrorUserToCommercialFallback(created);
      }
    }
  }
  if (sb && rowsToUpsert.length > 0) {
    const { error } = await sb.from("users").upsert(rowsToUpsert);
    if (error) throw new Error(error.message);
  }
  let friendRequestsImported = 0;
  if (incomingReqs.length > 0) {
    if (sb) {
      const reqRows = incomingReqs.filter((r) => r.id && r.fromUid && r.toUid).map((r) => ({
        id: String(r.id).slice(0, 120),
        from_uid: String(r.fromUid).slice(0, 100),
        from_name: String(r.fromName || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19").slice(0, 60),
        from_friend_code: String(r.fromFriendCode || "").slice(0, 30),
        to_uid: String(r.toUid).slice(0, 100),
        to_name: String(r.toName || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19").slice(0, 60),
        status: r.status === "accepted" || r.status === "declined" ? r.status : "pending",
        created_at: r.createdAt || nowIso,
        updated_at: nowIso
      }));
      if (reqRows.length > 0) {
        const { error } = await sb.from("friend_requests").upsert(reqRows, { onConflict: "id", ignoreDuplicates: true });
        if (error) throw new Error(error.message);
        friendRequestsImported = reqRows.length;
      }
    } else {
      for (const r of incomingReqs) {
        if (!r.id || socialState.friendRequests[r.id]) continue;
        socialState.friendRequests[r.id] = r;
        friendRequestsImported++;
      }
    }
  }
  let roomInvitesImported = 0;
  if (incomingInvites.length > 0) {
    if (sb) {
      const invRows = incomingInvites.filter((i) => i.id && i.roomId && i.toUid).map((i) => ({
        id: String(i.id).slice(0, 120),
        room_id: String(i.roomId).slice(0, 100),
        room_code: String(i.roomCode || "").slice(0, 20),
        room_name: String(i.roomName || "\u0E2B\u0E49\u0E2D\u0E07\u0E40\u0E01\u0E21").slice(0, 100),
        from_uid: String(i.fromUid || "").slice(0, 100),
        from_name: String(i.fromName || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19").slice(0, 60),
        to_uid: String(i.toUid).slice(0, 100),
        created_at: i.createdAt || nowIso
      }));
      if (invRows.length > 0) {
        const { error } = await sb.from("room_invites").upsert(invRows, { onConflict: "id", ignoreDuplicates: true });
        if (error) throw new Error(error.message);
        roomInvitesImported = invRows.length;
      }
    } else {
      for (const i of incomingInvites) {
        if (!i.id || socialState.roomInvites[i.id]) continue;
        socialState.roomInvites[i.id] = i;
        roomInvitesImported++;
      }
    }
  }
  if (!sb) persistSocialState();
  if (payload.recordAuditSummary) {
    const totals = payload.summaryTotals || {
      usersCreated,
      usersMerged,
      eloMerged,
      friendRequestsImported,
      roomInvitesImported
    };
    const log = await appendAuditLog({
      actor,
      actionType: "FIRESTORE_MIGRATED",
      targetType: "database",
      targetId: sb ? "supabase-postgres" : "hybrid-local",
      summaryTh: `\u0E22\u0E49\u0E32\u0E22\u0E41\u0E25\u0E30\u0E1C\u0E2A\u0E32\u0E19\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E08\u0E32\u0E01 Firestore \u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08 (\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E43\u0E2B\u0E21\u0E48 ${totals.usersCreated} \xB7 \u0E1C\u0E2A\u0E32\u0E19 ${totals.usersMerged} \xB7 ELO ${totals.eloMerged} \xB7 \u0E04\u0E33\u0E02\u0E2D\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19 ${totals.friendRequestsImported})`,
      metadata: totals
    });
    enterpriseWsHub.broadcastAuditEntry(log);
  }
  return {
    usersCreated,
    usersMerged,
    eloMerged,
    friendRequestsImported,
    roomInvitesImported,
    databaseMode: sb ? "supabase-postgres" : "hybrid-local"
  };
}

// server/enterprise/socialEloRouter.ts
function createSocialEloRouter(mw) {
  const router = express.Router();
  router.get("/users/check-name", async (req, res) => {
    try {
      const name = String(req.query.name || "").trim();
      const excludeUid = req.query.excludeUid ? String(req.query.excludeUid).trim() : void 0;
      const taken = await isAccountNameTakenServer(name, excludeUid);
      res.json({ taken });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Check name failed" });
    }
  });
  router.post("/users/register", mw.optionalAuth, async (req, res) => {
    try {
      const body = req.body || {};
      let resolvedUid = typeof body.uid === "string" ? body.uid.trim() : "";
      let resolvedEmail = typeof body.email === "string" ? body.email.trim() : void 0;
      let verifiedSuperAdmin = Boolean(req.actor?.isSuperAdmin);
      if (typeof body.supabaseAccessToken === "string" && body.supabaseAccessToken.length > 30) {
        const verified = await verifySupabaseAccessTokenServerSide(body.supabaseAccessToken);
        if (verified) {
          if (!req.actor?.isSuperAdmin && !resolvedUid) {
            resolvedUid = verified.uid;
          }
          resolvedEmail = verified.email || resolvedEmail;
          const allowedAdmins = await getAllowedAdminEmails();
          verifiedSuperAdmin = verifiedSuperAdmin || isSuperAdminEmailAllowed(verified.email, allowedAdmins);
        }
      } else if (typeof body.firebaseIdToken === "string" && body.firebaseIdToken.length > 30) {
        const verified = await verifyFirebaseIdTokenServerSide(body.firebaseIdToken);
        if (verified) {
          if (!req.actor?.isSuperAdmin) {
            resolvedUid = verified.uid;
          }
          resolvedEmail = verified.email || resolvedEmail;
          const allowedAdmins = await getAllowedAdminEmails();
          verifiedSuperAdmin = verifiedSuperAdmin || isSuperAdminEmailAllowed(verified.email, allowedAdmins);
        }
      }
      if (!resolvedUid) {
        res.status(400).json({ error: "\u0E15\u0E49\u0E2D\u0E07\u0E23\u0E30\u0E1A\u0E38\u0E23\u0E2B\u0E31\u0E2A\u0E1C\u0E39\u0E49\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19 (uid)" });
        return;
      }
      const profile = await registerOrUpdateAccountServer({
        uid: resolvedUid,
        accountName: String(body.accountName || ""),
        pin: typeof body.pin === "string" ? body.pin : void 0,
        allowAutoSuffix: Boolean(body.allowAutoSuffix),
        email: resolvedEmail,
        avatarUrl: typeof body.avatarUrl === "string" ? body.avatarUrl : void 0,
        friendCode: typeof body.friendCode === "string" ? body.friendCode : void 0,
        friends: Array.isArray(body.friends) ? body.friends.map((x) => String(x)).filter(Boolean) : void 0,
        verifiedSuperAdmin
      });
      const token = signEnterpriseSessionToken({
        uid: profile.uid,
        email: profile.email || "",
        isSuperAdmin: verifiedSuperAdmin
      });
      enterpriseWsHub.broadcastSocialUpdated([profile.uid]);
      res.json({ token, profile });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "\u0E2A\u0E21\u0E31\u0E04\u0E23\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08" });
    }
  });
  router.post("/users/login-pin", async (req, res) => {
    try {
      const body = req.body || {};
      const result = await authenticateAccountByPinServer({
        identifier: String(body.identifier || ""),
        pin: String(body.pin || ""),
        legacyFriendCode: typeof body.legacyFriendCode === "string" ? body.legacyFriendCode : void 0
      });
      if (result.requiresLegacyFriendCode) {
        res.status(409).json({
          requiresLegacyFriendCode: true,
          error: result.error
        });
        return;
      }
      if (!result.profile) {
        res.status(401).json({
          notFound: Boolean(result.notFound),
          error: result.error || "\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E23\u0E30\u0E1A\u0E1A\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08"
        });
        return;
      }
      const token = signEnterpriseSessionToken({
        uid: result.profile.uid,
        email: result.profile.email || "",
        // Plain 4-digit player PIN never grants Super Admin privileges
        isSuperAdmin: false
      });
      res.json({ token, profile: result.profile });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E23\u0E30\u0E1A\u0E1A\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08" });
    }
  });
  router.get("/users/search", async (req, res) => {
    try {
      const q = String(req.query.q || "");
      const excludeUid = req.query.excludeUid ? String(req.query.excludeUid) : void 0;
      const items = await searchSocialUsersServer(q, excludeUid);
      res.json({ items });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Search failed" });
    }
  });
  router.post("/users/batch", async (req, res) => {
    try {
      const uids = Array.isArray(req.body?.uids) ? req.body.uids.map((x) => String(x)) : [];
      const items = await getSocialUserProfilesBatchServer(uids);
      res.json({ items });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Batch lookup failed" });
    }
  });
  router.get("/users/:uid", async (req, res) => {
    try {
      const profile = await getSocialUserProfileServer(req.params.uid);
      if (!profile) {
        res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19" });
        return;
      }
      res.json({ profile });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Profile fetch failed" });
    }
  });
  router.patch("/users/:uid/pin", mw.requireAuth, async (req, res) => {
    try {
      const targetUid = req.params.uid;
      if (req.actor.uid !== targetUid && !req.actor.isSuperAdmin) {
        res.status(403).json({ error: "\u0E44\u0E21\u0E48\u0E21\u0E35\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E23\u0E2B\u0E31\u0E2A PIN \u0E02\u0E2D\u0E07\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E2D\u0E37\u0E48\u0E19" });
        return;
      }
      const updated = await updateAccountPinServer(
        targetUid,
        String(req.body?.newPin || "")
      );
      if (!updated) {
        res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19" });
        return;
      }
      enterpriseWsHub.broadcastSocialUpdated([targetUid]);
      res.json({ profile: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E23\u0E2B\u0E31\u0E2A PIN \u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08" });
    }
  });
  router.patch("/users/:uid/avatar", mw.requireAuth, async (req, res) => {
    try {
      const targetUid = req.params.uid;
      if (req.actor.uid !== targetUid && !req.actor.isSuperAdmin) {
        res.status(403).json({ error: "\u0E44\u0E21\u0E48\u0E21\u0E35\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E23\u0E39\u0E1B\u0E42\u0E1B\u0E23\u0E44\u0E1F\u0E25\u0E4C\u0E02\u0E2D\u0E07\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E2D\u0E37\u0E48\u0E19" });
        return;
      }
      const updated = await updateAccountAvatarServer(
        targetUid,
        String(req.body?.avatarUrl || "")
      );
      if (!updated) {
        res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19" });
        return;
      }
      enterpriseWsHub.broadcastSocialUpdated([targetUid]);
      res.json({ profile: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "\u0E2D\u0E31\u0E1B\u0E40\u0E14\u0E15\u0E23\u0E39\u0E1B\u0E42\u0E1B\u0E23\u0E44\u0E1F\u0E25\u0E4C\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08" });
    }
  });
  router.get("/friends/state/:uid", async (req, res) => {
    try {
      const state = await getUserSocialStateServer(req.params.uid);
      res.json(state);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Social state failed" });
    }
  });
  router.post("/friends/request", mw.requireAuth, async (req, res) => {
    try {
      const fromUid = req.actor.uid;
      const toUid = String(req.body?.toUid || "").trim();
      const request = await sendFriendRequestServer({ fromUid, toUid });
      enterpriseWsHub.broadcastSocialUpdated([fromUid, toUid]);
      res.json({ request });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "\u0E2A\u0E48\u0E07\u0E04\u0E33\u0E02\u0E2D\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08" });
    }
  });
  router.post("/friends/respond", mw.requireAuth, async (req, res) => {
    try {
      const requestId = String(req.body?.requestId || "").trim();
      const accept = Boolean(req.body?.accept);
      const result = await respondFriendRequestServer({
        requestId,
        actorUid: req.actor.uid,
        accept
      });
      enterpriseWsHub.broadcastSocialUpdated([result.fromUid, result.toUid]);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "\u0E15\u0E2D\u0E1A\u0E23\u0E31\u0E1A\u0E04\u0E33\u0E02\u0E2D\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08" });
    }
  });
  router.post("/friends/instant", mw.requireAuth, async (req, res) => {
    try {
      const targetCodeOrUid = String(req.body?.targetCodeOrUid || "").trim();
      const friend = await addInstantMutualFriendServer({
        myUid: req.actor.uid,
        targetCodeOrUid,
        fallbackAccountName: typeof req.body?.fallbackAccountName === "string" ? req.body.fallbackAccountName : void 0,
        fallbackAvatarUrl: typeof req.body?.fallbackAvatarUrl === "string" ? req.body.fallbackAvatarUrl : void 0
      });
      enterpriseWsHub.broadcastSocialUpdated([req.actor.uid, friend.uid]);
      res.json({ friend });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08" });
    }
  });
  router.post("/invites", mw.requireAuth, async (req, res) => {
    try {
      const body = req.body || {};
      const fromUid = req.actor.uid;
      const toUid = String(body.toUid || "").trim();
      if (!toUid || !body.roomId) {
        res.status(400).json({ error: "\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E04\u0E33\u0E40\u0E0A\u0E34\u0E0D\u0E2B\u0E49\u0E2D\u0E07\u0E44\u0E21\u0E48\u0E04\u0E23\u0E1A\u0E16\u0E49\u0E27\u0E19" });
        return;
      }
      const invite = await sendRoomInviteServer({
        roomId: String(body.roomId),
        roomCode: String(body.roomCode || ""),
        roomName: String(body.roomName || "\u0E2B\u0E49\u0E2D\u0E07\u0E40\u0E01\u0E21"),
        fromUid,
        fromName: String(body.fromName || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19"),
        toUid
      });
      enterpriseWsHub.broadcastSocialUpdated([toUid]);
      res.json({ invite });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "\u0E2A\u0E48\u0E07\u0E04\u0E33\u0E40\u0E0A\u0E34\u0E0D\u0E2B\u0E49\u0E2D\u0E07\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08" });
    }
  });
  router.delete("/invites/:id", mw.requireAuth, async (req, res) => {
    try {
      const toUid = await dismissRoomInviteServer(req.params.id, req.actor.uid);
      if (toUid) {
        enterpriseWsHub.broadcastSocialUpdated([toUid]);
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "\u0E25\u0E1A\u0E04\u0E33\u0E40\u0E0A\u0E34\u0E0D\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08" });
    }
  });
  router.get("/leaderboard", async (req, res) => {
    try {
      const limit = Number(req.query.limit) || 100;
      const items = await listLeaderboardServer(limit);
      res.json({ items });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Leaderboard error" });
    }
  });
  router.post("/leaderboard/record", mw.optionalAuth, async (req, res) => {
    try {
      const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
      const favoriteGameTitle = String(req.body?.favoriteGameTitle || "\u0E42\u0E08\u0E23\u0E02\u0E42\u0E21\u0E22\u0E0A\u0E35\u0E2A");
      await recordGameEloUpdatesServer({ entries, favoriteGameTitle });
      enterpriseWsHub.broadcastLeaderboardUpdated();
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Record ELO failed" });
    }
  });
  router.post(
    "/admin/migrate-firestore",
    mw.requireSuperAdmin,
    async (req, res) => {
      try {
        const result = await migrateFirestoreBatchServer(
          req.body || {},
          req.actor
        );
        enterpriseWsHub.broadcastLeaderboardUpdated();
        res.json(result);
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : "\u0E22\u0E49\u0E32\u0E22\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E08\u0E32\u0E01 Firestore \u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08"
        });
      }
    }
  );
  return router;
}

// server/enterprise/enterpriseRouter.ts
function createEnterpriseRouter() {
  const router = express2.Router();
  const { optionalAuth, requireAuth, requireSuperAdmin } = createAuthMiddlewares(
    getAllowedAdminEmails
  );
  router.get("/status", async (req, res) => {
    try {
      const force = req.query.force === "1";
      const [pinAuth, schemaV2Ready, schemaV3Ready] = await Promise.all([
        getPinAuthStatus(),
        checkSupabaseSocialSchemaReady(force),
        checkSupabaseV3SlipSchemaReady(force)
      ]);
      const isServerless = Boolean(
        process.env.VERCEL === "1" || process.env.AWS_LAMBDA_FUNCTION_NAME
      );
      const supabasePublic = getSupabasePublicConfig();
      const realtimeMode = supabasePublic.realtimeEnabled ? "supabase-realtime" : !isServerless ? "local-ws" : "polling";
      const legacyFirebaseEnabled = String(process.env.DISABLE_LEGACY_FIREBASE || "").toLowerCase() !== "true";
      res.json({
        databaseMode: isSupabaseConfigured() ? "supabase-postgres" : "hybrid-local",
        schemaV2Ready,
        schemaV3Ready,
        wsEnabled: !isServerless,
        realtimeMode,
        legacyFirebaseEnabled,
        supabase: supabasePublic,
        pinAuth
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Status error" });
    }
  });
  router.use(createSocialEloRouter({ optionalAuth, requireAuth, requireSuperAdmin }));
  router.post("/auth/session", optionalAuth, async (req, res) => {
    try {
      const {
        supabaseAccessToken,
        firebaseIdToken,
        uid,
        accountName,
        email,
        avatarUrl
      } = req.body || {};
      const allowedAdmins = await getAllowedAdminEmails();
      let resolvedUid = typeof uid === "string" ? uid.trim() : "";
      let resolvedEmail = normalizeEmail(email);
      let resolvedName = typeof accountName === "string" ? accountName.trim() : "";
      let resolvedAvatar = typeof avatarUrl === "string" ? avatarUrl : void 0;
      let verifiedSuperAdmin = Boolean(req.actor?.isSuperAdmin);
      let verifiedByExternalProvider = false;
      if (verifiedSuperAdmin && !resolvedEmail && req.actor?.email) {
        resolvedEmail = normalizeEmail(req.actor.email);
      }
      if (typeof supabaseAccessToken === "string" && supabaseAccessToken.length > 30) {
        const verified = await verifySupabaseAccessTokenServerSide(supabaseAccessToken);
        if (verified) {
          verifiedByExternalProvider = true;
          resolvedUid = verified.uid;
          if (verified.email) resolvedEmail = verified.email;
          if (!resolvedName && verified.displayName) resolvedName = verified.displayName;
          if (!resolvedAvatar && verified.avatarUrl) resolvedAvatar = verified.avatarUrl;
          if (isSuperAdminEmailAllowed(verified.email, allowedAdmins)) {
            verifiedSuperAdmin = true;
          }
        }
      } else if (typeof firebaseIdToken === "string" && firebaseIdToken.length > 30) {
        const verified = await verifyFirebaseIdTokenServerSide(firebaseIdToken);
        if (verified) {
          verifiedByExternalProvider = true;
          resolvedUid = verified.uid;
          if (verified.email) resolvedEmail = verified.email;
          if (isSuperAdminEmailAllowed(verified.email, allowedAdmins)) {
            verifiedSuperAdmin = true;
          }
        }
      }
      if (verifiedByExternalProvider && resolvedEmail) {
        const sb = getSupabaseAdmin();
        if (sb) {
          const { data: existingByEmail } = await sb.from("users").select("uid, account_name").eq("email", resolvedEmail).limit(1).maybeSingle();
          if (existingByEmail?.uid) {
            resolvedUid = String(existingByEmail.uid);
            if (!resolvedName && existingByEmail.account_name) {
              resolvedName = String(existingByEmail.account_name);
            }
          }
        }
      }
      if (!resolvedUid) {
        res.status(400).json({ error: "\u0E15\u0E49\u0E2D\u0E07\u0E23\u0E30\u0E1A\u0E38\u0E23\u0E2B\u0E31\u0E2A\u0E1C\u0E39\u0E49\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19 (uid)" });
        return;
      }
      const profile = await upsertUserProfile({
        uid: resolvedUid,
        accountName: resolvedName || void 0,
        email: resolvedEmail || void 0,
        avatarUrl: resolvedAvatar,
        isSuperAdmin: verifiedSuperAdmin || void 0
      });
      const token = signEnterpriseSessionToken({
        uid: profile.uid,
        email: profile.email || resolvedEmail || "",
        isSuperAdmin: verifiedSuperAdmin
      });
      res.json({ token, profile, isSuperAdmin: verifiedSuperAdmin });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E0B\u0E2A\u0E0A\u0E31\u0E19\u0E44\u0E14\u0E49"
      });
    }
  });
  router.post("/auth/admin-pin/claim", async (req, res) => {
    try {
      const email = normalizeEmail(req.body?.email);
      const pin = String(req.body?.pin || "").trim();
      const allowed = await getAllowedAdminEmails();
      if (!isSuperAdminEmailAllowed(email, allowed)) {
        res.status(403).json({ error: "\u0E2D\u0E35\u0E40\u0E21\u0E25\u0E19\u0E35\u0E49\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49\u0E23\u0E31\u0E1A\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C Super Admin" });
        return;
      }
      const result = await claimInitialAdminPin(email, pin);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      const adminUid = `admin_${email.replace(/[^a-z0-9]/g, "_")}`;
      const profile = await upsertUserProfile({
        uid: adminUid,
        accountName: "Super Admin",
        email,
        isSuperAdmin: true,
        packageTier: "super_admin"
      });
      const token = signEnterpriseSessionToken({
        uid: profile.uid,
        email,
        isSuperAdmin: true
      });
      res.json({ ok: true, token, profile });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Claim failed" });
    }
  });
  router.post("/auth/admin-pin", async (req, res) => {
    try {
      const email = normalizeEmail(req.body?.email);
      const pin = String(req.body?.pin || "").trim();
      const allowed = await getAllowedAdminEmails();
      if (!isSuperAdminEmailAllowed(email, allowed)) {
        res.status(403).json({ error: "\u0E2D\u0E35\u0E40\u0E21\u0E25\u0E19\u0E35\u0E49\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49\u0E2D\u0E22\u0E39\u0E48\u0E43\u0E19\u0E23\u0E32\u0E22\u0E0A\u0E37\u0E48\u0E2D\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C Super Admin" });
        return;
      }
      const pinStatus = await getPinAuthStatus();
      if (pinStatus.requiresInitialClaim) {
        res.status(409).json({
          requiresInitialClaim: true,
          error: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49\u0E15\u0E31\u0E49\u0E07\u0E04\u0E48\u0E32\u0E23\u0E2B\u0E31\u0E2A PIN \u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19\u0E04\u0E23\u0E31\u0E49\u0E07\u0E41\u0E23\u0E01 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E01\u0E33\u0E2B\u0E19\u0E14\u0E23\u0E2B\u0E31\u0E2A PIN \u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E40\u0E1B\u0E34\u0E14\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19"
        });
        return;
      }
      if (!verifyServerAdminPin(pin)) {
        res.status(401).json({ error: "\u0E23\u0E2B\u0E31\u0E2A PIN \u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07" });
        return;
      }
      const adminUid = `admin_${email.replace(/[^a-z0-9]/g, "_")}`;
      const profile = await upsertUserProfile({
        uid: adminUid,
        accountName: "Super Admin",
        email,
        isSuperAdmin: true,
        packageTier: "super_admin"
      });
      const token = signEnterpriseSessionToken({
        uid: profile.uid,
        email,
        isSuperAdmin: true
      });
      const log = await appendAuditLog({
        actor: { uid: profile.uid, email, isSuperAdmin: true },
        actionType: "ADMIN_AUTH",
        targetType: "session",
        targetId: profile.uid,
        summaryTh: `Super Admin (${email}) \u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E23\u0E30\u0E1A\u0E1A\u0E1C\u0E48\u0E32\u0E19\u0E42\u0E2B\u0E21\u0E14\u0E2D\u0E35\u0E40\u0E21\u0E25 + PIN \u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08`
      });
      enterpriseWsHub.broadcastAuditEntry(log);
      res.json({ ok: true, token, profile });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Auth failed" });
    }
  });
  router.get("/commercial/config", async (_req, res) => {
    try {
      const config = await getCommercialConfig();
      res.json(config);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Config error" });
    }
  });
  router.get("/commercial/license/:code", async (req, res) => {
    try {
      const lic = await getLicenseByCode(req.params.code);
      if (!lic) {
        res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E23\u0E2B\u0E31\u0E2A\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08" });
        return;
      }
      res.json(lic);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "License error" });
    }
  });
  router.post("/commercial/claim-seat", optionalAuth, async (req, res) => {
    try {
      const uid = req.actor?.uid || String(req.body?.uid || "").trim();
      const accountName = String(req.body?.accountName || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19").trim();
      const licenseCode = normalizeLicenseCode(req.body?.licenseCode);
      if (!uid) {
        res.status(400).json({ error: "\u0E15\u0E49\u0E2D\u0E07\u0E23\u0E30\u0E1A\u0E38\u0E23\u0E2B\u0E31\u0E2A\u0E1C\u0E39\u0E49\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19" });
        return;
      }
      const existingUser = await getUserByUid(uid);
      if (existingUser?.isBanned) {
        res.json({ allowed: false, reason: "banned", usedSeats: 0, maxSeats: 0 });
        return;
      }
      if (req.actor?.isSuperAdmin || existingUser?.isSuperAdmin || existingUser?.packageTier === "super_admin" || existingUser?.packageTier === "vip_12") {
        res.json({ allowed: true, reason: "exempt", usedSeats: 0, maxSeats: 999 });
        return;
      }
      const scopeType = licenseCode ? "license" : "global";
      const scopeId = licenseCode || COMMERCIAL_CONFIG_ID;
      const result = await claimActiveSeatAtomic({
        scopeType,
        scopeId,
        userUid: uid,
        accountName
      });
      if (scopeType === "global") {
        enterpriseWsHub.broadcastCommercialConfig(await getCommercialConfig());
      } else {
        enterpriseWsHub.broadcastLicenseUpdate(scopeId, await getLicenseByCode(scopeId));
      }
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Claim seat failed" });
    }
  });
  router.post("/commercial/release-seat", optionalAuth, async (req, res) => {
    try {
      const targetUid = String(req.body?.targetUid || "").trim();
      const licenseCode = normalizeLicenseCode(req.body?.licenseCode);
      const callerUid = req.actor?.uid || String(req.body?.callerUid || "").trim();
      if (!targetUid) {
        res.status(400).json({ error: "\u0E15\u0E49\u0E2D\u0E07\u0E23\u0E30\u0E1A\u0E38\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E17\u0E35\u0E48\u0E15\u0E49\u0E2D\u0E07\u0E01\u0E32\u0E23\u0E1B\u0E25\u0E14\u0E17\u0E35\u0E48\u0E19\u0E31\u0E48\u0E07" });
        return;
      }
      const scopeType = licenseCode ? "license" : "global";
      const scopeId = licenseCode || COMMERCIAL_CONFIG_ID;
      let isAuthorized = Boolean(req.actor?.isSuperAdmin) || callerUid === targetUid;
      if (!isAuthorized) {
        if (scopeType === "license") {
          const lic = await getLicenseByCode(scopeId);
          isAuthorized = Boolean(lic && lic.leaderUid && lic.leaderUid === callerUid);
        } else {
          const cfg = await getCommercialConfig();
          isAuthorized = Boolean(cfg.leaderUid && cfg.leaderUid === callerUid);
        }
      }
      if (!isAuthorized) {
        res.status(403).json({
          error: "\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E2B\u0E31\u0E27\u0E2B\u0E19\u0E49\u0E32\u0E01\u0E25\u0E38\u0E48\u0E21\u0E2B\u0E23\u0E37\u0E2D Super Admin \u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19\u0E17\u0E35\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E1B\u0E25\u0E14\u0E17\u0E35\u0E48\u0E19\u0E31\u0E48\u0E07\u0E1C\u0E39\u0E49\u0E2D\u0E37\u0E48\u0E19\u0E44\u0E14\u0E49"
        });
        return;
      }
      await releaseActiveSeatAtomic({
        scopeType,
        scopeId,
        targetUid,
        actor: req.actor || { uid: callerUid || "user", email: "", isSuperAdmin: false }
      });
      if (scopeType === "global") {
        enterpriseWsHub.broadcastCommercialConfig(await getCommercialConfig());
      } else {
        enterpriseWsHub.broadcastLicenseUpdate(scopeId, await getLicenseByCode(scopeId));
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Release seat failed" });
    }
  });
  router.post("/commercial/redeem-license", optionalAuth, async (req, res) => {
    try {
      const uid = req.actor?.uid || String(req.body?.uid || "").trim();
      const accountName = String(req.body?.accountName || "\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19").trim();
      const rawCode = String(req.body?.code || "").trim();
      if (!uid || !rawCode) {
        res.status(400).json({ ok: false, message: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E30\u0E1A\u0E38\u0E1C\u0E39\u0E49\u0E43\u0E0A\u0E49\u0E41\u0E25\u0E30\u0E23\u0E2B\u0E31\u0E2A\u0E04\u0E39\u0E1B\u0E2D\u0E07" });
        return;
      }
      const result = await redeemLicenseKeyAtomic({
        userUid: uid,
        accountName,
        rawCode
      });
      if (result.ok && result.license) {
        enterpriseWsHub.broadcastLicenseUpdate(result.license.code, result.license);
      }
      res.json(result);
    } catch (err) {
      res.status(500).json({
        ok: false,
        message: err instanceof Error ? err.message : "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E41\u0E25\u0E01\u0E04\u0E39\u0E1B\u0E2D\u0E07\u0E44\u0E14\u0E49"
      });
    }
  });
  router.post("/payments/verify-slip", optionalAuth, async (req, res) => {
    try {
      const rawTier = String(req.body?.tierId || "").trim().toLowerCase();
      if (rawTier !== "pro" && rawTier !== "ultra" && rawTier !== "enterprise") {
        res.status(400).json({ ok: false, message: "\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08\u0E17\u0E35\u0E48\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07" });
        return;
      }
      const tierId = rawTier;
      const parsedImage = parseSlipDataUrl(
        String(req.body?.imageDataUrl || ""),
        typeof req.body?.mimeType === "string" ? req.body.mimeType : void 0
      );
      const cfg = await getCommercialConfig();
      const tierOption = (cfg.packageTiers || []).find(
        (t) => String(t.id).toLowerCase() === tierId
      );
      if (!tierOption) {
        res.status(404).json({ ok: false, message: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08\u0E43\u0E19\u0E23\u0E30\u0E1A\u0E1A" });
        return;
      }
      const expectedAmount = parsePriceAmountFromLabel(tierOption.priceLabel);
      if (expectedAmount <= 0) {
        res.status(400).json({
          ok: false,
          message: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E23\u0E32\u0E04\u0E32\u0E15\u0E31\u0E27\u0E40\u0E25\u0E02\u0E02\u0E2D\u0E07\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E15\u0E34\u0E14\u0E15\u0E48\u0E2D\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A"
        });
        return;
      }
      const outcome = await withSlipVerifyLock(async () => {
        const verifyRes = await verifySlipImageWithSlipOk({
          imageBuffer: parsedImage.buffer,
          mimeType: parsedImage.mimeType,
          extension: parsedImage.extension,
          expectedAmount
        });
        if (!verifyRes.ok || !verifyRes.transRef) {
          return {
            status: 400,
            payload: {
              ok: false,
              errorCode: verifyRes.errorCode || "VERIFY_FAILED",
              message: verifyRes.message || "\u0E15\u0E23\u0E27\u0E08\u0E2A\u0E2D\u0E1A\u0E2A\u0E25\u0E34\u0E1B\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08"
            }
          };
        }
        const licenseCode = generateAutoCouponCode(tierId);
        const expiresAt = new Date(
          Date.now() + 31 * 24 * 60 * 60 * 1e3
        ).toISOString();
        const createdLicense = await upsertLicensePackageByAdmin(
          {
            code: licenseCode,
            label: `${tierOption.name} (SlipOK Auto)`,
            tier: tierId,
            maxSeats: tierOption.maxSeats,
            isActive: true,
            expiresAt,
            notes: `SlipOK ${verifyRes.transRef} \xB7 ${verifyRes.verifiedAmount} THB${verifyRes.senderName ? ` \xB7 ${verifyRes.senderName}` : ""}`
          },
          {
            uid: req.actor?.uid || "slipok-auto",
            email: req.actor?.email || "slipok-auto@tabletopnexus.local",
            isSuperAdmin: true
          }
        );
        const slipRecord = await recordVerifiedSlip({
          transRef: verifyRes.transRef,
          tierId,
          tierName: tierOption.name,
          expectedAmount,
          verifiedAmount: verifyRes.verifiedAmount || expectedAmount,
          sendingBank: verifyRes.sendingBank || "",
          receivingBank: verifyRes.receivingBank || "",
          senderName: verifyRes.senderName || "",
          receiverName: verifyRes.receiverName || "",
          transDate: verifyRes.transDate || "",
          transTime: verifyRes.transTime || "",
          issuedLicenseCode: createdLicense.code
        });
        await appendAuditLog({
          actor: req.actor || {
            uid: "slipok-auto",
            email: "slipok-auto",
            isSuperAdmin: false
          },
          actionType: "SLIP_VERIFIED",
          targetType: "license",
          targetId: createdLicense.code,
          summaryTh: `\u0E15\u0E23\u0E27\u0E08\u0E2A\u0E25\u0E34\u0E1B ${slipRecord.transRef} (${slipRecord.verifiedAmount.toLocaleString()} \u0E1A\u0E32\u0E17) \u0E2D\u0E2D\u0E01\u0E04\u0E39\u0E1B\u0E2D\u0E07 ${createdLicense.code} (${tierOption.name})`,
          metadata: {
            transRef: slipRecord.transRef,
            tierId,
            verifiedAmount: slipRecord.verifiedAmount
          }
        });
        enterpriseWsHub.broadcastLicenseUpdate(createdLicense.code, createdLicense);
        return {
          status: 200,
          payload: {
            ok: true,
            licenseCode: createdLicense.code,
            tierId,
            tierName: tierOption.name,
            amount: slipRecord.verifiedAmount,
            transRef: slipRecord.transRef,
            verifiedAt: slipRecord.createdAt
          }
        };
      });
      res.status(outcome.status).json(outcome.payload);
    } catch (err) {
      res.status(400).json({
        ok: false,
        message: err instanceof Error ? err.message : "\u0E40\u0E01\u0E34\u0E14\u0E02\u0E49\u0E2D\u0E1C\u0E34\u0E14\u0E1E\u0E25\u0E32\u0E14\u0E23\u0E30\u0E2B\u0E27\u0E48\u0E32\u0E07\u0E15\u0E23\u0E27\u0E08\u0E2A\u0E2D\u0E1A\u0E2A\u0E25\u0E34\u0E1B"
      });
    }
  });
  router.patch("/admin/config", requireSuperAdmin, async (req, res) => {
    try {
      const updated = await updateCommercialConfig(req.body || {}, req.actor);
      enterpriseWsHub.broadcastCommercialConfig(updated);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Update config failed" });
    }
  });
  router.post("/admin/pin", requireSuperAdmin, async (req, res) => {
    try {
      const result = await updateServerAdminPin(String(req.body?.pin || ""), req.actor);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "PIN update failed" });
    }
  });
  router.post("/admin/leader", requireSuperAdmin, async (req, res) => {
    try {
      const scopeType = req.body?.licenseCode ? "license" : "global";
      const scopeId = req.body?.licenseCode ? normalizeLicenseCode(req.body.licenseCode) : COMMERCIAL_CONFIG_ID;
      const newLeaderUid = String(req.body?.newLeaderUid || "").trim();
      if (!newLeaderUid) {
        res.status(400).json({ error: "\u0E15\u0E49\u0E2D\u0E07\u0E23\u0E30\u0E1A\u0E38\u0E2B\u0E31\u0E27\u0E2B\u0E19\u0E49\u0E32\u0E01\u0E25\u0E38\u0E48\u0E21\u0E04\u0E19\u0E43\u0E2B\u0E21\u0E48" });
        return;
      }
      await setQuotaGroupLeader({
        scopeType,
        scopeId,
        newLeaderUid,
        actor: req.actor
      });
      if (scopeType === "global") {
        enterpriseWsHub.broadcastCommercialConfig(await getCommercialConfig());
      } else {
        enterpriseWsHub.broadcastLicenseUpdate(scopeId, await getLicenseByCode(scopeId));
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Set leader failed" });
    }
  });
  router.get("/admin/seats", requireSuperAdmin, async (req, res) => {
    try {
      const result = await listActiveSeatsPaginated({
        scopeType: req.query.licenseCode ? "license" : "global",
        scopeId: req.query.licenseCode ? String(req.query.licenseCode) : void 0,
        search: String(req.query.search || ""),
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 20
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "List active seats failed" });
    }
  });
  router.get("/admin/users", requireSuperAdmin, async (req, res) => {
    try {
      const result = await listUsersPaginated({
        search: String(req.query.search || ""),
        filter: req.query.filter || "all",
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 20
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "List users failed" });
    }
  });
  router.patch("/admin/users/:uid", requireSuperAdmin, async (req, res) => {
    try {
      const targetUid = req.params.uid;
      const body = req.body || {};
      const updated = await adminUpdateUserCommercialStatus(
        targetUid,
        {
          packageTier: body.packageTier,
          licenseCode: body.licenseCode,
          isSuperAdmin: body.isSuperAdmin,
          isBanned: body.isBanned,
          banReason: body.banReason
        },
        req.actor
      );
      enterpriseWsHub.broadcastCommercialConfig(await getCommercialConfig());
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Update user failed" });
    }
  });
  router.get("/admin/licenses", requireSuperAdmin, async (req, res) => {
    try {
      const result = await listLicensesPaginated({
        search: String(req.query.search || ""),
        statusFilter: req.query.status || "all",
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 20
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "List licenses failed" });
    }
  });
  router.put("/admin/licenses/:code", requireSuperAdmin, async (req, res) => {
    try {
      const body = req.body || {};
      const saved = await upsertLicensePackageByAdmin(
        {
          code: req.params.code,
          label: String(body.label || req.params.code),
          tier: body.tier || "party_8",
          maxSeats: Number(body.maxSeats) || 8,
          isActive: body.isActive !== void 0 ? Boolean(body.isActive) : true,
          expiresAt: body.expiresAt || null,
          notes: body.notes
        },
        req.actor
      );
      enterpriseWsHub.broadcastLicenseUpdate(saved.code, saved);
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Upsert license failed" });
    }
  });
  router.delete("/admin/licenses/:code", requireSuperAdmin, async (req, res) => {
    try {
      const code = normalizeLicenseCode(req.params.code);
      await deleteLicensePackageByAdmin(code, req.actor);
      enterpriseWsHub.broadcastLicenseUpdate(code, null);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Delete license failed" });
    }
  });
  router.get("/admin/audit-logs", requireSuperAdmin, async (req, res) => {
    try {
      const result = await listAuditLogsPaginated({
        search: String(req.query.search || ""),
        actionType: String(req.query.actionType || "all"),
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 25
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Audit log error" });
    }
  });
  router.get("/admin/slipok", requireSuperAdmin, async (_req, res) => {
    try {
      res.json(await getPublicSlipOkAdminView());
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "\u0E42\u0E2B\u0E25\u0E14\u0E01\u0E32\u0E23\u0E15\u0E31\u0E49\u0E07\u0E04\u0E48\u0E32 SlipOK \u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08"
      });
    }
  });
  router.patch("/admin/slipok", requireSuperAdmin, async (req, res) => {
    try {
      const updated = await updateSlipOkServerSettings({
        enabled: typeof req.body?.enabled === "boolean" ? req.body.enabled : void 0,
        branchId: typeof req.body?.branchId === "string" ? req.body.branchId : void 0,
        apiKey: typeof req.body?.apiKey === "string" ? req.body.apiKey : void 0
      });
      await appendAuditLog({
        actor: req.actor,
        actionType: "STOREFRONT_UPDATED",
        targetType: "slipok_settings",
        targetId: "slipok",
        summaryTh: `\u0E2D\u0E31\u0E1B\u0E40\u0E14\u0E15\u0E01\u0E32\u0E23\u0E15\u0E31\u0E49\u0E07\u0E04\u0E48\u0E32 SlipOK (${updated.enabled ? "\u0E40\u0E1B\u0E34\u0E14\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19" : "\u0E1B\u0E34\u0E14\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19"}, Branch: ${updated.branchId || "-"})`
      });
      enterpriseWsHub.broadcastCommercialConfig(await getCommercialConfig());
      res.json(updated);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "\u0E2D\u0E31\u0E1B\u0E40\u0E14\u0E15\u0E01\u0E32\u0E23\u0E15\u0E31\u0E49\u0E07\u0E04\u0E48\u0E32 SlipOK \u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08"
      });
    }
  });
  router.get("/admin/slips", requireSuperAdmin, async (req, res) => {
    try {
      const result = await listVerifiedSlipsPaginated({
        search: String(req.query.search || ""),
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 15
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E42\u0E2B\u0E25\u0E14\u0E1B\u0E23\u0E30\u0E27\u0E31\u0E15\u0E34\u0E2A\u0E25\u0E34\u0E1B\u0E44\u0E14\u0E49"
      });
    }
  });
  router.get("/lobby/rooms", async (req, res) => {
    try {
      const result = await listLobbyRoomsPaginated({
        gameId: req.query.gameId ? String(req.query.gameId) : void 0,
        hostId: req.query.hostId ? String(req.query.hostId) : void 0,
        search: req.query.search ? String(req.query.search) : void 0,
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 30
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Lobby list failed" });
    }
  });
  router.get("/lobby/rooms/by-code/:code", async (req, res) => {
    try {
      const header = await findRoomByCode(req.params.code);
      if (!header) {
        res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E2B\u0E49\u0E2D\u0E07\u0E17\u0E35\u0E48\u0E23\u0E30\u0E1A\u0E38" });
        return;
      }
      const full = await getRoomFull(header.id);
      res.json(full ? full.room : header);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Lookup failed" });
    }
  });
  router.get("/rooms/:roomId", async (req, res) => {
    try {
      const full = await getRoomFull(req.params.roomId);
      if (!full) {
        res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E2B\u0E49\u0E2D\u0E07" });
        return;
      }
      res.json(full);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Room fetch failed" });
    }
  });
  router.put("/rooms/:roomId", optionalAuth, async (req, res) => {
    try {
      const payload = { ...req.body || {} };
      const existing = await getRoomFull(req.params.roomId);
      if (!existing && payload.gameId) {
        const entitlement = await evaluateHostRoomEntitlement({
          hostUid: typeof payload.hostId === "string" ? payload.hostId : void 0,
          gameId: String(payload.gameId),
          actor: req.actor
        });
        if (!entitlement.allowed) {
          res.status(403).json({
            error: entitlement.reason || "\u0E40\u0E01\u0E21\u0E19\u0E35\u0E49\u0E16\u0E39\u0E01\u0E25\u0E47\u0E2D\u0E01\u0E43\u0E19\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08\u0E1B\u0E31\u0E08\u0E08\u0E38\u0E1A\u0E31\u0E19",
            code: "GAME_LOCKED_FOR_TIER",
            tierId: entitlement.tierId
          });
          return;
        }
        if (!entitlement.isSuperAdmin && typeof payload.maxPlayers === "number") {
          payload.maxPlayers = Math.min(
            payload.maxPlayers,
            Math.max(2, entitlement.maxSeats)
          );
        }
      }
      const { doc, header } = await createOrReplaceRoom(
        req.params.roomId,
        payload
      );
      enterpriseWsHub.broadcastLobbyUpsert(header);
      enterpriseWsHub.broadcastRoomUpdate(doc);
      res.json(doc);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Room create failed" });
    }
  });
  router.patch("/rooms/:roomId", async (req, res) => {
    try {
      const { expectedVersion, ...updates } = req.body || {};
      const result = await patchRoom(
        req.params.roomId,
        updates,
        typeof expectedVersion === "number" ? expectedVersion : void 0
      );
      if (!result) {
        res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E2B\u0E49\u0E2D\u0E07" });
        return;
      }
      if (result.conflict) {
        res.status(409).json({ conflict: true, current: result.doc });
        return;
      }
      enterpriseWsHub.broadcastLobbyUpsert(result.header);
      enterpriseWsHub.broadcastRoomUpdate(result.doc);
      res.json(result.doc);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Room patch failed" });
    }
  });
  router.delete("/rooms/:roomId", async (req, res) => {
    try {
      await deleteRoom(req.params.roomId);
      enterpriseWsHub.broadcastLobbyRemoved(req.params.roomId);
      enterpriseWsHub.broadcastRoomDeleted(req.params.roomId);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Room delete failed" });
    }
  });
  router.put("/rooms/:roomId/players/:playerId", async (req, res) => {
    try {
      const merge = req.query.merge === "true";
      const result = await upsertRoomPlayer(
        req.params.roomId,
        req.params.playerId,
        req.body || {},
        merge
      );
      if (!result) {
        res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E2B\u0E49\u0E2D\u0E07" });
        return;
      }
      enterpriseWsHub.broadcastRoomUpdate(result.doc);
      res.json(result.doc);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Player upsert failed" });
    }
  });
  router.delete("/rooms/:roomId/players/:playerId", async (req, res) => {
    try {
      const result = await deleteRoomPlayer(
        req.params.roomId,
        req.params.playerId
      );
      if (result) {
        enterpriseWsHub.broadcastRoomUpdate(result.doc);
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Player delete failed" });
    }
  });
  router.post("/rooms/batch", async (req, res) => {
    try {
      const ops = Array.isArray(req.body?.ops) ? req.body.ops : [];
      const { touchedRoomIds, deletedRoomIds } = await commitRoomBatch(ops);
      for (const id of deletedRoomIds) {
        enterpriseWsHub.broadcastLobbyRemoved(id);
        enterpriseWsHub.broadcastRoomDeleted(id);
      }
      for (const id of touchedRoomIds) {
        const full = await getRoomFull(id);
        if (full) {
          const headerList = await listLobbyRoomsPaginated({ page: 1, pageSize: 100 });
          const header = headerList.items.find((h) => h.id === id);
          if (header) enterpriseWsHub.broadcastLobbyUpsert(header);
          enterpriseWsHub.broadcastRoomUpdate(full);
        }
      }
      res.json({ ok: true, touchedRoomIds, deletedRoomIds });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Batch commit failed" });
    }
  });
  return router;
}

// src/data/undercoverWords.ts
var UNDERCOVER_WORD_PAIRS = [
  // หมวดอาหาร & เครื่องดื่ม
  {
    id: "food-1",
    civilianWord: "\u0E0A\u0E32\u0E19\u0E21\u0E44\u0E02\u0E48\u0E21\u0E38\u0E01",
    undercoverWord: "\u0E01\u0E32\u0E41\u0E1F\u0E40\u0E22\u0E47\u0E19",
    category: "food",
    categoryLabel: "\u0E2D\u0E32\u0E2B\u0E32\u0E23 & \u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E14\u0E37\u0E48\u0E21",
    hint: "\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E14\u0E37\u0E48\u0E21\u0E2B\u0E27\u0E32\u0E19\u0E40\u0E22\u0E47\u0E19\u0E43\u0E2A\u0E48\u0E41\u0E01\u0E49\u0E27 \u0E21\u0E35\u0E2B\u0E25\u0E2D\u0E14\u0E14\u0E39\u0E14"
  },
  {
    id: "food-2",
    civilianWord: "\u0E2B\u0E21\u0E39\u0E01\u0E23\u0E30\u0E17\u0E30",
    undercoverWord: "\u0E0A\u0E32\u0E1A\u0E39",
    category: "food",
    categoryLabel: "\u0E2D\u0E32\u0E2B\u0E32\u0E23 & \u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E14\u0E37\u0E48\u0E21",
    hint: "\u0E21\u0E37\u0E49\u0E2D\u0E1B\u0E32\u0E23\u0E4C\u0E15\u0E35\u0E49\u0E25\u0E49\u0E2D\u0E21\u0E27\u0E07 \u0E21\u0E35\u0E40\u0E19\u0E37\u0E49\u0E2D\u0E2A\u0E31\u0E15\u0E27\u0E4C\u0E41\u0E25\u0E30\u0E19\u0E49\u0E33\u0E0B\u0E38\u0E1B"
  },
  {
    id: "food-3",
    civilianWord: "\u0E02\u0E49\u0E32\u0E27\u0E21\u0E31\u0E19\u0E44\u0E01\u0E48",
    undercoverWord: "\u0E02\u0E49\u0E32\u0E27\u0E2B\u0E21\u0E39\u0E01\u0E23\u0E2D\u0E1A",
    category: "food",
    categoryLabel: "\u0E2D\u0E32\u0E2B\u0E32\u0E23 & \u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E14\u0E37\u0E48\u0E21",
    hint: "\u0E2D\u0E32\u0E2B\u0E32\u0E23\u0E08\u0E32\u0E19\u0E40\u0E14\u0E35\u0E22\u0E27\u0E23\u0E32\u0E14\u0E19\u0E49\u0E33\u0E08\u0E34\u0E49\u0E21 \u0E21\u0E35\u0E19\u0E49\u0E33\u0E0B\u0E38\u0E1B\u0E16\u0E49\u0E27\u0E22\u0E40\u0E25\u0E47\u0E01"
  },
  {
    id: "food-4",
    civilianWord: "\u0E2A\u0E49\u0E21\u0E15\u0E33",
    undercoverWord: "\u0E22\u0E33\u0E27\u0E38\u0E49\u0E19\u0E40\u0E2A\u0E49\u0E19",
    category: "food",
    categoryLabel: "\u0E2D\u0E32\u0E2B\u0E32\u0E23 & \u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E14\u0E37\u0E48\u0E21",
    hint: "\u0E2D\u0E32\u0E2B\u0E32\u0E23\u0E23\u0E2A\u0E41\u0E0B\u0E48\u0E1A \u0E40\u0E1C\u0E47\u0E14\u0E40\u0E1B\u0E23\u0E35\u0E49\u0E22\u0E27 \u0E01\u0E34\u0E19\u0E04\u0E39\u0E48\u0E01\u0E31\u0E1A\u0E02\u0E49\u0E32\u0E27\u0E40\u0E2B\u0E19\u0E35\u0E22\u0E27\u0E2B\u0E23\u0E37\u0E2D\u0E44\u0E01\u0E48\u0E22\u0E48\u0E32\u0E07"
  },
  {
    id: "food-5",
    civilianWord: "\u0E1E\u0E34\u0E0B\u0E0B\u0E48\u0E32",
    undercoverWord: "\u0E41\u0E2E\u0E21\u0E40\u0E1A\u0E2D\u0E23\u0E4C\u0E40\u0E01\u0E2D\u0E23\u0E4C",
    category: "food",
    categoryLabel: "\u0E2D\u0E32\u0E2B\u0E32\u0E23 & \u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E14\u0E37\u0E48\u0E21",
    hint: "\u0E1F\u0E32\u0E2A\u0E15\u0E4C\u0E1F\u0E39\u0E49\u0E14\u0E2A\u0E44\u0E15\u0E25\u0E4C\u0E15\u0E30\u0E27\u0E31\u0E19\u0E15\u0E01 \u0E21\u0E35\u0E41\u0E1B\u0E49\u0E07 \u0E0A\u0E35\u0E2A \u0E41\u0E25\u0E30\u0E40\u0E19\u0E37\u0E49\u0E2D\u0E2A\u0E31\u0E15\u0E27\u0E4C"
  },
  {
    id: "food-6",
    civilianWord: "\u0E44\u0E2D\u0E28\u0E01\u0E23\u0E35\u0E21",
    undercoverWord: "\u0E1A\u0E34\u0E07\u0E0B\u0E39",
    category: "food",
    categoryLabel: "\u0E2D\u0E32\u0E2B\u0E32\u0E23 & \u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E14\u0E37\u0E48\u0E21",
    hint: "\u0E02\u0E2D\u0E07\u0E2B\u0E27\u0E32\u0E19\u0E40\u0E22\u0E47\u0E19\u0E09\u0E48\u0E33 \u0E25\u0E30\u0E25\u0E32\u0E22\u0E43\u0E19\u0E1B\u0E32\u0E01 \u0E23\u0E32\u0E14\u0E17\u0E47\u0E2D\u0E1B\u0E1B\u0E34\u0E49\u0E07"
  },
  {
    id: "food-7",
    civilianWord: "\u0E01\u0E30\u0E40\u0E1E\u0E23\u0E32\u0E2B\u0E21\u0E39\u0E01\u0E23\u0E2D\u0E1A",
    undercoverWord: "\u0E02\u0E49\u0E32\u0E27\u0E1C\u0E31\u0E14\u0E2B\u0E21\u0E39",
    category: "food",
    categoryLabel: "\u0E2D\u0E32\u0E2B\u0E32\u0E23 & \u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E14\u0E37\u0E48\u0E21",
    hint: "\u0E40\u0E21\u0E19\u0E39\u0E15\u0E32\u0E21\u0E2A\u0E31\u0E48\u0E07\u0E22\u0E2D\u0E14\u0E2E\u0E34\u0E15 \u0E2A\u0E31\u0E48\u0E07\u0E07\u0E48\u0E32\u0E22\u0E44\u0E14\u0E49\u0E44\u0E27\u0E40\u0E27\u0E25\u0E32\u0E19\u0E36\u0E01\u0E44\u0E21\u0E48\u0E2D\u0E2D\u0E01"
  },
  {
    id: "food-8",
    civilianWord: "\u0E42\u0E23\u0E15\u0E35",
    undercoverWord: "\u0E40\u0E04\u0E23\u0E1B",
    category: "food",
    categoryLabel: "\u0E2D\u0E32\u0E2B\u0E32\u0E23 & \u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E14\u0E37\u0E48\u0E21",
    hint: "\u0E02\u0E19\u0E21\u0E41\u0E1B\u0E49\u0E07\u0E41\u0E1C\u0E48\u0E19\u0E17\u0E2D\u0E14\u0E1A\u0E19\u0E40\u0E15\u0E32 \u0E23\u0E32\u0E14\u0E19\u0E21\u0E02\u0E49\u0E19\u0E2B\u0E23\u0E37\u0E2D\u0E43\u0E2A\u0E48\u0E44\u0E2A\u0E49"
  },
  // หมวดของใช้ & ชีวิตประจำวัน
  {
    id: "daily-1",
    civilianWord: "\u0E41\u0E27\u0E48\u0E19\u0E15\u0E32",
    undercoverWord: "\u0E41\u0E27\u0E48\u0E19\u0E01\u0E31\u0E19\u0E41\u0E14\u0E14",
    category: "daily",
    categoryLabel: "\u0E2A\u0E34\u0E48\u0E07\u0E02\u0E2D\u0E07 & \u0E02\u0E2D\u0E07\u0E43\u0E0A\u0E49\u0E1B\u0E23\u0E30\u0E08\u0E33\u0E27\u0E31\u0E19",
    hint: "\u0E2D\u0E38\u0E1B\u0E01\u0E23\u0E13\u0E4C\u0E2A\u0E27\u0E21\u0E43\u0E2A\u0E48\u0E1A\u0E19\u0E43\u0E1A\u0E2B\u0E19\u0E49\u0E32 \u0E21\u0E35\u0E40\u0E25\u0E19\u0E2A\u0E4C\u0E41\u0E25\u0E30\u0E02\u0E32\u0E41\u0E27\u0E48\u0E19"
  },
  {
    id: "daily-2",
    civilianWord: "\u0E41\u0E1B\u0E23\u0E07\u0E2A\u0E35\u0E1F\u0E31\u0E19",
    undercoverWord: "\u0E22\u0E32\u0E2A\u0E35\u0E1F\u0E31\u0E19",
    category: "daily",
    categoryLabel: "\u0E2A\u0E34\u0E48\u0E07\u0E02\u0E2D\u0E07 & \u0E02\u0E2D\u0E07\u0E43\u0E0A\u0E49\u0E1B\u0E23\u0E30\u0E08\u0E33\u0E27\u0E31\u0E19",
    hint: "\u0E02\u0E2D\u0E07\u0E43\u0E0A\u0E49\u0E43\u0E19\u0E2B\u0E49\u0E2D\u0E07\u0E19\u0E49\u0E33 \u0E43\u0E0A\u0E49\u0E17\u0E33\u0E04\u0E27\u0E32\u0E21\u0E2A\u0E30\u0E2D\u0E32\u0E14\u0E0A\u0E48\u0E2D\u0E07\u0E1B\u0E32\u0E01\u0E17\u0E38\u0E01\u0E40\u0E0A\u0E49\u0E32"
  },
  {
    id: "daily-3",
    civilianWord: "\u0E2B\u0E39\u0E1F\u0E31\u0E07\u0E1A\u0E25\u0E39\u0E17\u0E39\u0E18",
    undercoverWord: "\u0E25\u0E33\u0E42\u0E1E\u0E07\u0E1E\u0E01\u0E1E\u0E32",
    category: "daily",
    categoryLabel: "\u0E2A\u0E34\u0E48\u0E07\u0E02\u0E2D\u0E07 & \u0E02\u0E2D\u0E07\u0E43\u0E0A\u0E49\u0E1B\u0E23\u0E30\u0E08\u0E33\u0E27\u0E31\u0E19",
    hint: "\u0E2D\u0E38\u0E1B\u0E01\u0E23\u0E13\u0E4C\u0E40\u0E1B\u0E34\u0E14\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E1E\u0E25\u0E07 \u0E40\u0E0A\u0E37\u0E48\u0E2D\u0E21\u0E15\u0E48\u0E2D\u0E01\u0E31\u0E1A\u0E2A\u0E21\u0E32\u0E23\u0E4C\u0E17\u0E42\u0E1F\u0E19\u0E41\u0E1A\u0E1A\u0E44\u0E23\u0E49\u0E2A\u0E32\u0E22"
  },
  {
    id: "daily-4",
    civilianWord: "\u0E1E\u0E31\u0E14\u0E25\u0E21",
    undercoverWord: "\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E1B\u0E23\u0E31\u0E1A\u0E2D\u0E32\u0E01\u0E32\u0E28 (\u0E41\u0E2D\u0E23\u0E4C)",
    category: "daily",
    categoryLabel: "\u0E2A\u0E34\u0E48\u0E07\u0E02\u0E2D\u0E07 & \u0E02\u0E2D\u0E07\u0E43\u0E0A\u0E49\u0E1B\u0E23\u0E30\u0E08\u0E33\u0E27\u0E31\u0E19",
    hint: "\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E43\u0E0A\u0E49\u0E44\u0E1F\u0E1F\u0E49\u0E32\u0E0A\u0E48\u0E27\u0E22\u0E04\u0E25\u0E32\u0E22\u0E23\u0E49\u0E2D\u0E19\u0E43\u0E19\u0E2B\u0E49\u0E2D\u0E07\u0E40\u0E27\u0E25\u0E32\u0E2D\u0E32\u0E01\u0E32\u0E28\u0E2D\u0E1A\u0E2D\u0E49\u0E32\u0E27"
  },
  {
    id: "daily-5",
    civilianWord: "\u0E21\u0E2D\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E44\u0E0B\u0E04\u0E4C",
    undercoverWord: "\u0E08\u0E31\u0E01\u0E23\u0E22\u0E32\u0E19",
    category: "daily",
    categoryLabel: "\u0E2A\u0E34\u0E48\u0E07\u0E02\u0E2D\u0E07 & \u0E02\u0E2D\u0E07\u0E43\u0E0A\u0E49\u0E1B\u0E23\u0E30\u0E08\u0E33\u0E27\u0E31\u0E19",
    hint: "\u0E22\u0E32\u0E19\u0E1E\u0E32\u0E2B\u0E19\u0E30\u0E2A\u0E2D\u0E07\u0E25\u0E49\u0E2D \u0E43\u0E0A\u0E49\u0E41\u0E2E\u0E19\u0E14\u0E4C\u0E1A\u0E31\u0E07\u0E04\u0E31\u0E1A\u0E41\u0E25\u0E30\u0E02\u0E31\u0E1A\u0E02\u0E35\u0E48\u0E1A\u0E19\u0E16\u0E19\u0E19"
  },
  {
    id: "daily-6",
    civilianWord: "\u0E2A\u0E21\u0E32\u0E23\u0E4C\u0E17\u0E27\u0E2D\u0E17\u0E0A\u0E4C",
    undercoverWord: "\u0E19\u0E32\u0E2C\u0E34\u0E01\u0E32\u0E02\u0E49\u0E2D\u0E21\u0E37\u0E2D\u0E40\u0E02\u0E47\u0E21",
    category: "daily",
    categoryLabel: "\u0E2A\u0E34\u0E48\u0E07\u0E02\u0E2D\u0E07 & \u0E02\u0E2D\u0E07\u0E43\u0E0A\u0E49\u0E1B\u0E23\u0E30\u0E08\u0E33\u0E27\u0E31\u0E19",
    hint: "\u0E44\u0E2D\u0E40\u0E17\u0E21\u0E2A\u0E27\u0E21\u0E43\u0E2A\u0E48\u0E17\u0E35\u0E48\u0E02\u0E49\u0E2D\u0E21\u0E37\u0E2D\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E1A\u0E2D\u0E01\u0E40\u0E27\u0E25\u0E32"
  },
  {
    id: "daily-7",
    civilianWord: "\u0E1E\u0E32\u0E27\u0E40\u0E27\u0E2D\u0E23\u0E4C\u0E41\u0E1A\u0E07\u0E01\u0E4C",
    undercoverWord: "\u0E2A\u0E32\u0E22\u0E0A\u0E32\u0E23\u0E4C\u0E08\u0E41\u0E1A\u0E15",
    category: "daily",
    categoryLabel: "\u0E2A\u0E34\u0E48\u0E07\u0E02\u0E2D\u0E07 & \u0E02\u0E2D\u0E07\u0E43\u0E0A\u0E49\u0E1B\u0E23\u0E30\u0E08\u0E33\u0E27\u0E31\u0E19",
    hint: "\u0E2D\u0E38\u0E1B\u0E01\u0E23\u0E13\u0E4C\u0E1E\u0E01\u0E1E\u0E32\u0E15\u0E34\u0E14\u0E15\u0E31\u0E27\u0E44\u0E27\u0E49\u0E40\u0E15\u0E34\u0E21\u0E1E\u0E25\u0E31\u0E07\u0E07\u0E32\u0E19\u0E43\u0E2B\u0E49\u0E21\u0E37\u0E2D\u0E16\u0E37\u0E2D"
  },
  {
    id: "daily-8",
    civilianWord: "\u0E23\u0E48\u0E21\u0E1E\u0E31\u0E1A",
    undercoverWord: "\u0E40\u0E2A\u0E37\u0E49\u0E2D\u0E01\u0E31\u0E19\u0E1D\u0E19",
    category: "daily",
    categoryLabel: "\u0E2A\u0E34\u0E48\u0E07\u0E02\u0E2D\u0E07 & \u0E02\u0E2D\u0E07\u0E43\u0E0A\u0E49\u0E1B\u0E23\u0E30\u0E08\u0E33\u0E27\u0E31\u0E19",
    hint: "\u0E02\u0E2D\u0E07\u0E08\u0E33\u0E40\u0E1B\u0E47\u0E19\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E2B\u0E19\u0E49\u0E32\u0E1D\u0E19 \u0E1B\u0E49\u0E2D\u0E07\u0E01\u0E31\u0E19\u0E44\u0E21\u0E48\u0E43\u0E2B\u0E49\u0E15\u0E31\u0E27\u0E40\u0E1B\u0E35\u0E22\u0E01"
  },
  // หมวดสัตว์ & ธรรมชาติ
  {
    id: "anim-1",
    civilianWord: "\u0E2A\u0E38\u0E19\u0E31\u0E02",
    undercoverWord: "\u0E41\u0E21\u0E27",
    category: "animals",
    categoryLabel: "\u0E2A\u0E31\u0E15\u0E27\u0E4C & \u0E18\u0E23\u0E23\u0E21\u0E0A\u0E32\u0E15\u0E34",
    hint: "\u0E2A\u0E31\u0E15\u0E27\u0E4C\u0E40\u0E25\u0E35\u0E49\u0E22\u0E07\u0E2A\u0E35\u0E48\u0E02\u0E32\u0E2A\u0E38\u0E14\u0E19\u0E48\u0E32\u0E23\u0E31\u0E01\u0E22\u0E2D\u0E14\u0E19\u0E34\u0E22\u0E21\u0E1B\u0E23\u0E30\u0E08\u0E33\u0E1A\u0E49\u0E32\u0E19"
  },
  {
    id: "anim-2",
    civilianWord: "\u0E40\u0E2A\u0E37\u0E2D",
    undercoverWord: "\u0E2A\u0E34\u0E07\u0E42\u0E15",
    category: "animals",
    categoryLabel: "\u0E2A\u0E31\u0E15\u0E27\u0E4C & \u0E18\u0E23\u0E23\u0E21\u0E0A\u0E32\u0E15\u0E34",
    hint: "\u0E2A\u0E31\u0E15\u0E27\u0E4C\u0E19\u0E31\u0E01\u0E25\u0E48\u0E32\u0E15\u0E23\u0E30\u0E01\u0E39\u0E25\u0E41\u0E21\u0E27\u0E15\u0E31\u0E27\u0E43\u0E2B\u0E0D\u0E48 \u0E17\u0E23\u0E07\u0E1E\u0E25\u0E31\u0E07\u0E41\u0E25\u0E30\u0E14\u0E38\u0E23\u0E49\u0E32\u0E22"
  },
  {
    id: "anim-3",
    civilianWord: "\u0E42\u0E25\u0E21\u0E32",
    undercoverWord: "\u0E27\u0E32\u0E2C",
    category: "animals",
    categoryLabel: "\u0E2A\u0E31\u0E15\u0E27\u0E4C & \u0E18\u0E23\u0E23\u0E21\u0E0A\u0E32\u0E15\u0E34",
    hint: "\u0E2A\u0E31\u0E15\u0E27\u0E4C\u0E40\u0E25\u0E35\u0E49\u0E22\u0E07\u0E25\u0E39\u0E01\u0E14\u0E49\u0E27\u0E22\u0E19\u0E21\u0E2D\u0E32\u0E28\u0E31\u0E22\u0E2D\u0E22\u0E39\u0E48\u0E43\u0E19\u0E21\u0E2B\u0E32\u0E2A\u0E21\u0E38\u0E17\u0E23 \u0E09\u0E25\u0E32\u0E14\u0E41\u0E25\u0E30\u0E40\u0E1B\u0E47\u0E19\u0E21\u0E34\u0E15\u0E23"
  },
  {
    id: "anim-4",
    civilianWord: "\u0E01\u0E23\u0E30\u0E15\u0E48\u0E32\u0E22",
    undercoverWord: "\u0E2B\u0E19\u0E39\u0E41\u0E2E\u0E21\u0E2A\u0E40\u0E15\u0E2D\u0E23\u0E4C",
    category: "animals",
    categoryLabel: "\u0E2A\u0E31\u0E15\u0E27\u0E4C & \u0E18\u0E23\u0E23\u0E21\u0E0A\u0E32\u0E15\u0E34",
    hint: "\u0E2A\u0E31\u0E15\u0E27\u0E4C\u0E1F\u0E31\u0E19\u0E41\u0E17\u0E30\u0E02\u0E19\u0E1B\u0E38\u0E22 \u0E21\u0E35\u0E1F\u0E31\u0E19\u0E04\u0E39\u0E48\u0E2B\u0E19\u0E49\u0E32 \u0E0A\u0E2D\u0E1A\u0E41\u0E17\u0E30\u0E1E\u0E37\u0E0A\u0E1C\u0E31\u0E01"
  },
  {
    id: "anim-5",
    civilianWord: "\u0E1C\u0E36\u0E49\u0E07",
    undercoverWord: "\u0E15\u0E31\u0E27\u0E15\u0E48\u0E2D",
    category: "animals",
    categoryLabel: "\u0E2A\u0E31\u0E15\u0E27\u0E4C & \u0E18\u0E23\u0E23\u0E21\u0E0A\u0E32\u0E15\u0E34",
    hint: "\u0E41\u0E21\u0E25\u0E07\u0E1A\u0E34\u0E19\u0E44\u0E14\u0E49 \u0E21\u0E35\u0E40\u0E2B\u0E25\u0E47\u0E01\u0E43\u0E19\u0E1B\u0E49\u0E2D\u0E07\u0E01\u0E31\u0E19\u0E15\u0E31\u0E27 \u0E1A\u0E34\u0E19\u0E15\u0E2D\u0E21\u0E40\u0E01\u0E2A\u0E23\u0E14\u0E2D\u0E01\u0E44\u0E21\u0E49"
  },
  {
    id: "anim-6",
    civilianWord: "\u0E17\u0E30\u0E40\u0E25",
    undercoverWord: "\u0E19\u0E49\u0E33\u0E15\u0E01",
    category: "animals",
    categoryLabel: "\u0E2A\u0E31\u0E15\u0E27\u0E4C & \u0E18\u0E23\u0E23\u0E21\u0E0A\u0E32\u0E15\u0E34",
    hint: "\u0E41\u0E2B\u0E25\u0E48\u0E07\u0E19\u0E49\u0E33\u0E18\u0E23\u0E23\u0E21\u0E0A\u0E32\u0E15\u0E34\u0E22\u0E2D\u0E14\u0E2E\u0E34\u0E15\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E04\u0E25\u0E32\u0E22\u0E23\u0E49\u0E2D\u0E19\u0E0A\u0E48\u0E27\u0E07\u0E27\u0E31\u0E19\u0E2B\u0E22\u0E38\u0E14"
  },
  // หมวดสถานที่ & ท่องเที่ยว
  {
    id: "place-1",
    civilianWord: "\u0E2B\u0E49\u0E32\u0E07\u0E2A\u0E23\u0E23\u0E1E\u0E2A\u0E34\u0E19\u0E04\u0E49\u0E32",
    undercoverWord: "\u0E15\u0E25\u0E32\u0E14\u0E19\u0E31\u0E14\u0E01\u0E25\u0E32\u0E07\u0E04\u0E37\u0E19",
    category: "places",
    categoryLabel: "\u0E2A\u0E16\u0E32\u0E19\u0E17\u0E35\u0E48 & \u0E17\u0E48\u0E2D\u0E07\u0E40\u0E17\u0E35\u0E48\u0E22\u0E27",
    hint: "\u0E41\u0E2B\u0E25\u0E48\u0E07\u0E23\u0E27\u0E21\u0E02\u0E2D\u0E07\u0E01\u0E34\u0E19 \u0E41\u0E1F\u0E0A\u0E31\u0E48\u0E19 \u0E40\u0E14\u0E34\u0E19\u0E0A\u0E49\u0E2D\u0E1B\u0E1B\u0E34\u0E49\u0E07\u0E02\u0E2D\u0E07\u0E04\u0E19\u0E40\u0E21\u0E37\u0E2D\u0E07"
  },
  {
    id: "place-2",
    civilianWord: "\u0E2A\u0E27\u0E19\u0E2A\u0E19\u0E38\u0E01",
    undercoverWord: "\u0E2A\u0E27\u0E19\u0E2A\u0E31\u0E15\u0E27\u0E4C",
    category: "places",
    categoryLabel: "\u0E2A\u0E16\u0E32\u0E19\u0E17\u0E35\u0E48 & \u0E17\u0E48\u0E2D\u0E07\u0E40\u0E17\u0E35\u0E48\u0E22\u0E27",
    hint: "\u0E2A\u0E16\u0E32\u0E19\u0E17\u0E35\u0E48\u0E1E\u0E31\u0E01\u0E1C\u0E48\u0E2D\u0E19\u0E27\u0E31\u0E19\u0E2B\u0E22\u0E38\u0E14\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E04\u0E23\u0E2D\u0E1A\u0E04\u0E23\u0E31\u0E27\u0E41\u0E25\u0E30\u0E01\u0E25\u0E38\u0E48\u0E21\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19"
  },
  {
    id: "place-3",
    civilianWord: "\u0E2A\u0E19\u0E32\u0E21\u0E1A\u0E34\u0E19",
    undercoverWord: "\u0E2A\u0E16\u0E32\u0E19\u0E35\u0E23\u0E16\u0E44\u0E1F",
    category: "places",
    categoryLabel: "\u0E2A\u0E16\u0E32\u0E19\u0E17\u0E35\u0E48 & \u0E17\u0E48\u0E2D\u0E07\u0E40\u0E17\u0E35\u0E48\u0E22\u0E27",
    hint: "\u0E08\u0E38\u0E14\u0E28\u0E39\u0E19\u0E22\u0E4C\u0E01\u0E25\u0E32\u0E07\u0E01\u0E32\u0E23\u0E04\u0E21\u0E19\u0E32\u0E04\u0E21\u0E02\u0E19\u0E2A\u0E48\u0E07\u0E1C\u0E39\u0E49\u0E42\u0E14\u0E22\u0E2A\u0E32\u0E23\u0E17\u0E32\u0E07\u0E44\u0E01\u0E25 \u0E21\u0E35\u0E15\u0E32\u0E23\u0E32\u0E07\u0E40\u0E27\u0E25\u0E32\u0E40\u0E14\u0E34\u0E19\u0E17\u0E32\u0E07"
  },
  {
    id: "place-4",
    civilianWord: "\u0E42\u0E23\u0E07\u0E20\u0E32\u0E1E\u0E22\u0E19\u0E15\u0E23\u0E4C",
    undercoverWord: "\u0E42\u0E23\u0E07\u0E25\u0E30\u0E04\u0E23\u0E40\u0E27\u0E17\u0E35",
    category: "places",
    categoryLabel: "\u0E2A\u0E16\u0E32\u0E19\u0E17\u0E35\u0E48 & \u0E17\u0E48\u0E2D\u0E07\u0E40\u0E17\u0E35\u0E48\u0E22\u0E27",
    hint: "\u0E2B\u0E49\u0E2D\u0E07\u0E08\u0E31\u0E14\u0E41\u0E2A\u0E14\u0E07\u0E04\u0E27\u0E32\u0E21\u0E1A\u0E31\u0E19\u0E40\u0E17\u0E34\u0E07 \u0E1B\u0E34\u0E14\u0E44\u0E1F\u0E21\u0E37\u0E14 \u0E21\u0E35\u0E40\u0E01\u0E49\u0E32\u0E2D\u0E35\u0E49\u0E40\u0E23\u0E35\u0E22\u0E07\u0E41\u0E16\u0E27\u0E41\u0E25\u0E30\u0E08\u0E2D/\u0E40\u0E27\u0E17\u0E35\u0E43\u0E2B\u0E0D\u0E48"
  },
  {
    id: "place-5",
    civilianWord: "\u0E2B\u0E49\u0E2D\u0E07\u0E2A\u0E21\u0E38\u0E14",
    undercoverWord: "\u0E23\u0E49\u0E32\u0E19\u0E2B\u0E19\u0E31\u0E07\u0E2A\u0E37\u0E2D",
    category: "places",
    categoryLabel: "\u0E2A\u0E16\u0E32\u0E19\u0E17\u0E35\u0E48 & \u0E17\u0E48\u0E2D\u0E07\u0E40\u0E17\u0E35\u0E48\u0E22\u0E27",
    hint: "\u0E2A\u0E16\u0E32\u0E19\u0E17\u0E35\u0E48\u0E40\u0E07\u0E35\u0E22\u0E1A\u0E2A\u0E07\u0E1A \u0E40\u0E15\u0E47\u0E21\u0E44\u0E1B\u0E14\u0E49\u0E27\u0E22\u0E0A\u0E31\u0E49\u0E19\u0E27\u0E32\u0E07\u0E2B\u0E19\u0E31\u0E07\u0E2A\u0E37\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E23\u0E39\u0E49\u0E41\u0E25\u0E30\u0E27\u0E23\u0E23\u0E13\u0E01\u0E23\u0E23\u0E21"
  },
  // หมวดป๊อปคัลเจอร์ & กิจกรรม
  {
    id: "pop-1",
    civilianWord: "TikTok",
    undercoverWord: "YouTube",
    category: "pop_culture",
    categoryLabel: "\u0E1B\u0E4A\u0E2D\u0E1B\u0E04\u0E31\u0E25\u0E40\u0E08\u0E2D\u0E23\u0E4C & \u0E01\u0E34\u0E08\u0E01\u0E23\u0E23\u0E21",
    hint: "\u0E41\u0E1E\u0E25\u0E15\u0E1F\u0E2D\u0E23\u0E4C\u0E21\u0E23\u0E31\u0E1A\u0E0A\u0E21\u0E27\u0E34\u0E14\u0E35\u0E42\u0E2D\u0E22\u0E2D\u0E14\u0E19\u0E34\u0E22\u0E21 \u0E21\u0E35\u0E04\u0E23\u0E35\u0E40\u0E2D\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E41\u0E25\u0E30\u0E22\u0E2D\u0E14\u0E27\u0E34\u0E27\u0E2B\u0E25\u0E31\u0E01\u0E25\u0E49\u0E32\u0E19"
  },
  {
    id: "pop-2",
    civilianWord: "Shopee",
    undercoverWord: "Lazada",
    category: "pop_culture",
    categoryLabel: "\u0E1B\u0E4A\u0E2D\u0E1B\u0E04\u0E31\u0E25\u0E40\u0E08\u0E2D\u0E23\u0E4C & \u0E01\u0E34\u0E08\u0E01\u0E23\u0E23\u0E21",
    hint: "\u0E41\u0E2D\u0E1B\u0E0A\u0E49\u0E2D\u0E1B\u0E1B\u0E34\u0E49\u0E07\u0E2D\u0E2D\u0E19\u0E44\u0E25\u0E19\u0E4C \u0E41\u0E08\u0E01\u0E42\u0E04\u0E49\u0E14\u0E2A\u0E48\u0E07\u0E1F\u0E23\u0E35\u0E41\u0E25\u0E30\u0E42\u0E1B\u0E23\u0E42\u0E21\u0E0A\u0E31\u0E19\u0E27\u0E31\u0E19\u0E14\u0E31\u0E1A\u0E40\u0E1A\u0E34\u0E49\u0E25\u0E40\u0E14\u0E22\u0E4C"
  },
  {
    id: "pop-3",
    civilianWord: "\u0E0B\u0E35\u0E23\u0E35\u0E2A\u0E4C\u0E40\u0E01\u0E32\u0E2B\u0E25\u0E35",
    undercoverWord: "\u0E2D\u0E19\u0E34\u0E40\u0E21\u0E30\u0E0D\u0E35\u0E48\u0E1B\u0E38\u0E48\u0E19",
    category: "pop_culture",
    categoryLabel: "\u0E1B\u0E4A\u0E2D\u0E1B\u0E04\u0E31\u0E25\u0E40\u0E08\u0E2D\u0E23\u0E4C & \u0E01\u0E34\u0E08\u0E01\u0E23\u0E23\u0E21",
    hint: "\u0E2A\u0E37\u0E48\u0E2D\u0E1A\u0E31\u0E19\u0E40\u0E17\u0E34\u0E07\u0E08\u0E32\u0E01\u0E40\u0E2D\u0E40\u0E0A\u0E35\u0E22\u0E17\u0E35\u0E48\u0E21\u0E35\u0E41\u0E1F\u0E19\u0E04\u0E25\u0E31\u0E1A\u0E17\u0E31\u0E48\u0E27\u0E42\u0E25\u0E01 \u0E21\u0E35\u0E0B\u0E31\u0E1A\u0E44\u0E17\u0E22\u0E43\u0E2B\u0E49\u0E15\u0E34\u0E14\u0E15\u0E32\u0E21"
  },
  {
    id: "pop-4",
    civilianWord: "\u0E04\u0E2D\u0E19\u0E40\u0E2A\u0E34\u0E23\u0E4C\u0E15",
    undercoverWord: "\u0E07\u0E32\u0E19\u0E40\u0E17\u0E28\u0E01\u0E32\u0E25\u0E14\u0E19\u0E15\u0E23\u0E35",
    category: "pop_culture",
    categoryLabel: "\u0E1B\u0E4A\u0E2D\u0E1B\u0E04\u0E31\u0E25\u0E40\u0E08\u0E2D\u0E23\u0E4C & \u0E01\u0E34\u0E08\u0E01\u0E23\u0E23\u0E21",
    hint: "\u0E2D\u0E35\u0E40\u0E27\u0E19\u0E15\u0E4C\u0E14\u0E19\u0E15\u0E23\u0E35\u0E2A\u0E14\u0E17\u0E35\u0E48\u0E21\u0E35\u0E28\u0E34\u0E25\u0E1B\u0E34\u0E19\u0E02\u0E36\u0E49\u0E19\u0E40\u0E27\u0E17\u0E35 \u0E04\u0E19\u0E14\u0E39\u0E2A\u0E48\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E0A\u0E35\u0E22\u0E23\u0E4C\u0E41\u0E25\u0E30\u0E42\u0E1A\u0E01\u0E41\u0E17\u0E48\u0E07\u0E44\u0E1F"
  },
  {
    id: "pop-5",
    civilianWord: "\u0E1F\u0E38\u0E15\u0E1A\u0E2D\u0E25",
    undercoverWord: "\u0E1A\u0E32\u0E2A\u0E40\u0E01\u0E15\u0E1A\u0E2D\u0E25",
    category: "pop_culture",
    categoryLabel: "\u0E1B\u0E4A\u0E2D\u0E1B\u0E04\u0E31\u0E25\u0E40\u0E08\u0E2D\u0E23\u0E4C & \u0E01\u0E34\u0E08\u0E01\u0E23\u0E23\u0E21",
    hint: "\u0E01\u0E35\u0E2C\u0E32\u0E25\u0E39\u0E01\u0E01\u0E25\u0E21\u0E46 \u0E41\u0E02\u0E48\u0E07\u0E02\u0E31\u0E19\u0E40\u0E1B\u0E47\u0E19\u0E17\u0E35\u0E21 \u0E21\u0E35\u0E01\u0E23\u0E23\u0E21\u0E01\u0E32\u0E23\u0E40\u0E1B\u0E48\u0E32\u0E19\u0E01\u0E2B\u0E27\u0E35\u0E14\u0E41\u0E25\u0E30\u0E22\u0E34\u0E07\u0E17\u0E33\u0E41\u0E15\u0E49\u0E21"
  }
];
function getRandomUndercoverWordPair(category = "all") {
  const pool = category === "all" ? UNDERCOVER_WORD_PAIRS : UNDERCOVER_WORD_PAIRS.filter((p) => p.category === category);
  const selectedPool = pool.length > 0 ? pool : UNDERCOVER_WORD_PAIRS;
  const picked = selectedPool[Math.floor(Math.random() * selectedPool.length)];
  if (Math.random() > 0.5) {
    return {
      ...picked,
      civilianWord: picked.undercoverWord,
      undercoverWord: picked.civilianWord
    };
  }
  return picked;
}

// src/data/insider/foodWords.ts
var INSIDER_FOOD_WORDS = [
  "\u0E02\u0E49\u0E32\u0E27\u0E40\u0E2B\u0E19\u0E35\u0E22\u0E27\u0E21\u0E30\u0E21\u0E48\u0E27\u0E07",
  "\u0E2A\u0E49\u0E21\u0E15\u0E33\u0E1B\u0E39\u0E1B\u0E25\u0E32\u0E23\u0E49\u0E32",
  "\u0E0A\u0E32\u0E44\u0E02\u0E48\u0E21\u0E38\u0E01",
  "\u0E2B\u0E21\u0E39\u0E01\u0E23\u0E30\u0E17\u0E30",
  "\u0E15\u0E49\u0E21\u0E22\u0E33\u0E01\u0E38\u0E49\u0E07",
  "\u0E1C\u0E31\u0E14\u0E44\u0E17\u0E22\u0E01\u0E38\u0E49\u0E07\u0E2A\u0E14",
  "\u0E17\u0E38\u0E40\u0E23\u0E35\u0E22\u0E19\u0E2B\u0E21\u0E2D\u0E19\u0E17\u0E2D\u0E07",
  "\u0E02\u0E49\u0E32\u0E27\u0E21\u0E31\u0E19\u0E44\u0E01\u0E48",
  "\u0E1A\u0E34\u0E07\u0E0B\u0E39\u0E2A\u0E32\u0E22\u0E44\u0E2B\u0E21",
  "\u0E01\u0E4B\u0E27\u0E22\u0E40\u0E15\u0E35\u0E4B\u0E22\u0E27\u0E40\u0E23\u0E37\u0E2D",
  "\u0E25\u0E39\u0E01\u0E0A\u0E34\u0E49\u0E19\u0E1B\u0E34\u0E49\u0E07",
  "\u0E02\u0E19\u0E21\u0E04\u0E23\u0E01",
  "\u0E0B\u0E39\u0E0A\u0E34\u0E41\u0E0B\u0E25\u0E21\u0E2D\u0E19",
  "\u0E1E\u0E34\u0E0B\u0E0B\u0E48\u0E32\u0E2E\u0E32\u0E27\u0E32\u0E22\u0E40\u0E2D\u0E35\u0E49\u0E22\u0E19",
  "\u0E01\u0E32\u0E41\u0E1F\u0E40\u0E2D\u0E2A\u0E40\u0E1B\u0E23\u0E2A\u0E42\u0E0B",
  "\u0E19\u0E49\u0E33\u0E21\u0E30\u0E1E\u0E23\u0E49\u0E32\u0E27\u0E1B\u0E31\u0E48\u0E19",
  "\u0E1B\u0E32\u0E17\u0E48\u0E2D\u0E07\u0E42\u0E01\u0E4B\u0E2A\u0E31\u0E07\u0E02\u0E22\u0E32",
  "\u0E44\u0E02\u0E48\u0E40\u0E08\u0E35\u0E22\u0E27\u0E2B\u0E21\u0E39\u0E2A\u0E31\u0E1A",
  "\u0E42\u0E23\u0E15\u0E35\u0E2A\u0E32\u0E22\u0E44\u0E2B\u0E21",
  "\u0E44\u0E2D\u0E28\u0E01\u0E23\u0E35\u0E21\u0E01\u0E30\u0E17\u0E34",
  "\u0E02\u0E49\u0E32\u0E27\u0E0B\u0E2D\u0E22\u0E44\u0E01\u0E48",
  "\u0E25\u0E32\u0E1A\u0E2B\u0E21\u0E39",
  "\u0E44\u0E01\u0E48\u0E22\u0E48\u0E32\u0E07\u0E40\u0E02\u0E32\u0E2A\u0E27\u0E19\u0E01\u0E27\u0E32\u0E07",
  "\u0E02\u0E19\u0E21\u0E08\u0E35\u0E19\u0E19\u0E49\u0E33\u0E22\u0E32\u0E1B\u0E39",
  "\u0E01\u0E30\u0E40\u0E1E\u0E23\u0E32\u0E2B\u0E21\u0E39\u0E01\u0E23\u0E2D\u0E1A",
  "\u0E41\u0E2E\u0E21\u0E40\u0E1A\u0E2D\u0E23\u0E4C\u0E40\u0E01\u0E2D\u0E23\u0E4C",
  "\u0E2A\u0E40\u0E15\u0E4A\u0E01\u0E40\u0E19\u0E37\u0E49\u0E2D\u0E23\u0E34\u0E1A\u0E2D\u0E32\u0E22",
  "\u0E2A\u0E1B\u0E32\u0E40\u0E01\u0E15\u0E15\u0E35\u0E04\u0E32\u0E42\u0E1A\u0E19\u0E32\u0E23\u0E32",
  "\u0E40\u0E1F\u0E23\u0E19\u0E0A\u0E4C\u0E1F\u0E23\u0E32\u0E22\u0E2A\u0E4C\u0E0A\u0E35\u0E2A",
  "\u0E04\u0E23\u0E31\u0E27\u0E0B\u0E2D\u0E07\u0E15\u0E4C\u0E40\u0E19\u0E22\u0E2A\u0E14",
  "\u0E40\u0E04\u0E49\u0E01\u0E0A\u0E47\u0E2D\u0E01\u0E42\u0E01\u0E41\u0E25\u0E15\u0E2B\u0E19\u0E49\u0E32\u0E19\u0E34\u0E48\u0E21",
  "\u0E0A\u0E32\u0E40\u0E02\u0E35\u0E22\u0E27\u0E21\u0E31\u0E17\u0E09\u0E30\u0E25\u0E32\u0E40\u0E15\u0E49",
  "\u0E0A\u0E32\u0E21\u0E30\u0E19\u0E32\u0E27\u0E40\u0E22\u0E47\u0E19",
  "\u0E19\u0E49\u0E33\u0E40\u0E01\u0E4A\u0E01\u0E2E\u0E27\u0E22",
  "\u0E0A\u0E32\u0E19\u0E21\u0E40\u0E22\u0E47\u0E19\u0E42\u0E1A\u0E23\u0E32\u0E13",
  "\u0E19\u0E49\u0E33\u0E40\u0E15\u0E49\u0E32\u0E2B\u0E39\u0E49\u0E17\u0E23\u0E07\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07",
  "\u0E2A\u0E32\u0E04\u0E39\u0E44\u0E2A\u0E49\u0E2B\u0E21\u0E39",
  "\u0E02\u0E49\u0E32\u0E27\u0E15\u0E49\u0E21\u0E1B\u0E25\u0E32",
  "\u0E40\u0E1B\u0E47\u0E14\u0E22\u0E48\u0E32\u0E07\u0E42\u0E1F\u0E23\u0E4C\u0E0B\u0E35\u0E0B\u0E31\u0E48\u0E19",
  "\u0E2B\u0E2D\u0E22\u0E17\u0E2D\u0E14\u0E01\u0E23\u0E30\u0E17\u0E30\u0E23\u0E49\u0E2D\u0E19",
  "\u0E17\u0E32\u0E42\u0E01\u0E30\u0E22\u0E32\u0E01\u0E34",
  "\u0E23\u0E32\u0E40\u0E21\u0E19\u0E17\u0E07\u0E04\u0E15\u0E2A\u0E36",
  "\u0E15\u0E34\u0E48\u0E21\u0E0B\u0E33\u0E2E\u0E30\u0E40\u0E01\u0E4B\u0E32",
  "\u0E1A\u0E31\u0E27\u0E25\u0E2D\u0E22\u0E44\u0E02\u0E48\u0E2B\u0E27\u0E32\u0E19",
  "\u0E01\u0E25\u0E49\u0E27\u0E22\u0E41\u0E02\u0E01\u0E17\u0E2D\u0E14",
  "\u0E02\u0E49\u0E32\u0E27\u0E2B\u0E25\u0E32\u0E21\u0E2B\u0E19\u0E2D\u0E07\u0E21\u0E19",
  "\u0E2B\u0E21\u0E39\u0E1B\u0E34\u0E49\u0E07\u0E19\u0E21\u0E2A\u0E14",
  "\u0E42\u0E14\u0E19\u0E31\u0E17\u0E40\u0E04\u0E25\u0E37\u0E2D\u0E1A\u0E19\u0E49\u0E33\u0E15\u0E32\u0E25",
  "\u0E0A\u0E35\u0E2A\u0E40\u0E04\u0E49\u0E01\u0E2B\u0E19\u0E49\u0E32\u0E44\u0E2B\u0E21\u0E49",
  "\u0E42\u0E08\u0E4A\u0E01\u0E2B\u0E21\u0E39\u0E43\u0E2A\u0E48\u0E44\u0E02\u0E48"
];

// src/data/insider/animalWords.ts
var INSIDER_ANIMAL_WORDS = [
  "\u0E2E\u0E34\u0E1B\u0E42\u0E1B\u0E41\u0E04\u0E23\u0E30 (\u0E2B\u0E21\u0E39\u0E40\u0E14\u0E49\u0E07)",
  "\u0E41\u0E1E\u0E19\u0E14\u0E49\u0E32\u0E22\u0E31\u0E01\u0E29\u0E4C",
  "\u0E40\u0E1E\u0E19\u0E01\u0E27\u0E34\u0E19\u0E08\u0E31\u0E01\u0E23\u0E1E\u0E23\u0E23\u0E14\u0E34",
  "\u0E2A\u0E25\u0E2D\u0E18\u0E2A\u0E32\u0E21\u0E19\u0E34\u0E49\u0E27",
  "\u0E01\u0E34\u0E49\u0E07\u0E01\u0E48\u0E32\u0E04\u0E32\u0E40\u0E21\u0E40\u0E25\u0E35\u0E48\u0E22\u0E19",
  "\u0E1B\u0E25\u0E32\u0E42\u0E25\u0E21\u0E32\u0E1B\u0E32\u0E01\u0E02\u0E27\u0E14",
  "\u0E19\u0E01\u0E1F\u0E25\u0E32\u0E21\u0E34\u0E07\u0E42\u0E01",
  "\u0E08\u0E34\u0E07\u0E42\u0E08\u0E49\u0E41\u0E14\u0E07",
  "\u0E2B\u0E21\u0E35\u0E02\u0E31\u0E49\u0E27\u0E42\u0E25\u0E01",
  "\u0E41\u0E21\u0E27\u0E19\u0E49\u0E33\u0E2D\u0E38\u0E4B\u0E07\u0E46",
  "\u0E15\u0E38\u0E48\u0E19\u0E1B\u0E32\u0E01\u0E40\u0E1B\u0E47\u0E14",
  "\u0E04\u0E32\u0E1B\u0E34\u0E1A\u0E32\u0E23\u0E32",
  "\u0E19\u0E01\u0E2E\u0E39\u0E01\u0E2B\u0E34\u0E21\u0E30",
  "\u0E1B\u0E25\u0E32\u0E2B\u0E21\u0E36\u0E01\u0E22\u0E31\u0E01\u0E29\u0E4C",
  "\u0E40\u0E15\u0E48\u0E32\u0E21\u0E30\u0E40\u0E1F\u0E37\u0E2D\u0E07",
  "\u0E15\u0E49\u0E19\u0E01\u0E23\u0E30\u0E1A\u0E2D\u0E07\u0E40\u0E1E\u0E0A\u0E23",
  "\u0E14\u0E2D\u0E01\u0E17\u0E32\u0E19\u0E15\u0E30\u0E27\u0E31\u0E19",
  "\u0E20\u0E39\u0E40\u0E02\u0E32\u0E44\u0E1F\u0E1F\u0E39\u0E08\u0E34",
  "\u0E41\u0E2A\u0E07\u0E40\u0E2B\u0E19\u0E37\u0E2D (\u0E2D\u0E2D\u0E42\u0E23\u0E23\u0E32)",
  "\u0E23\u0E38\u0E49\u0E07\u0E01\u0E34\u0E19\u0E19\u0E49\u0E33",
  "\u0E0A\u0E49\u0E32\u0E07\u0E40\u0E2D\u0E40\u0E0A\u0E35\u0E22",
  "\u0E22\u0E35\u0E23\u0E32\u0E1F\u0E04\u0E2D\u0E22\u0E32\u0E27",
  "\u0E2A\u0E34\u0E07\u0E42\u0E15\u0E40\u0E08\u0E49\u0E32\u0E1B\u0E48\u0E32",
  "\u0E21\u0E49\u0E32\u0E25\u0E32\u0E22\u0E41\u0E2D\u0E1F\u0E23\u0E34\u0E01\u0E32",
  "\u0E2B\u0E21\u0E35\u0E42\u0E04\u0E2D\u0E32\u0E25\u0E32",
  "\u0E08\u0E23\u0E30\u0E40\u0E02\u0E49\u0E19\u0E49\u0E33\u0E40\u0E04\u0E47\u0E21",
  "\u0E19\u0E01\u0E22\u0E39\u0E07\u0E23\u0E33\u0E41\u0E1E\u0E19",
  "\u0E19\u0E01\u0E01\u0E23\u0E30\u0E08\u0E2D\u0E01\u0E40\u0E17\u0E28",
  "\u0E19\u0E01\u0E40\u0E1E\u0E19\u0E01\u0E27\u0E34\u0E19",
  "\u0E09\u0E25\u0E32\u0E21\u0E02\u0E32\u0E27",
  "\u0E27\u0E32\u0E2C\u0E2A\u0E35\u0E19\u0E49\u0E33\u0E40\u0E07\u0E34\u0E19",
  "\u0E21\u0E49\u0E32\u0E19\u0E49\u0E33\u0E25\u0E32\u0E22\u0E08\u0E38\u0E14",
  "\u0E15\u0E31\u0E27\u0E01\u0E34\u0E19\u0E21\u0E14\u0E2B\u0E19\u0E32\u0E21",
  "\u0E01\u0E34\u0E49\u0E07\u0E01\u0E37\u0E2D\u0E22\u0E31\u0E01\u0E29\u0E4C",
  "\u0E2B\u0E34\u0E48\u0E07\u0E2B\u0E49\u0E2D\u0E22\u0E2A\u0E48\u0E2D\u0E07\u0E41\u0E2A\u0E07",
  "\u0E1C\u0E35\u0E40\u0E2A\u0E37\u0E49\u0E2D\u0E2B\u0E19\u0E2D\u0E19\u0E0A\u0E32\u0E40\u0E02\u0E35\u0E22\u0E27",
  "\u0E41\u0E21\u0E07\u0E01\u0E30\u0E1E\u0E23\u0E38\u0E19\u0E44\u0E1F",
  "\u0E19\u0E01\u0E2D\u0E34\u0E19\u0E17\u0E23\u0E35\u0E17\u0E2D\u0E07",
  "\u0E40\u0E2A\u0E37\u0E2D\u0E42\u0E04\u0E23\u0E48\u0E07\u0E40\u0E1A\u0E07\u0E01\u0E2D\u0E25",
  "\u0E25\u0E34\u0E07\u0E0A\u0E34\u0E21\u0E41\u0E1B\u0E19\u0E0B\u0E35",
  "\u0E1A\u0E48\u0E32\u0E07\u0E1E\u0E0D\u0E32\u0E01\u0E23\u0E30\u0E23\u0E2D\u0E01",
  "\u0E14\u0E2D\u0E01\u0E1A\u0E31\u0E27\u0E2B\u0E25\u0E27\u0E07",
  "\u0E1B\u0E30\u0E01\u0E32\u0E23\u0E31\u0E07\u0E40\u0E02\u0E32\u0E01\u0E27\u0E32\u0E07",
  "\u0E19\u0E49\u0E33\u0E15\u0E01\u0E40\u0E2D\u0E23\u0E32\u0E27\u0E31\u0E13",
  "\u0E14\u0E32\u0E27\u0E2B\u0E32\u0E07\u0E2E\u0E31\u0E25\u0E40\u0E25\u0E22\u0E4C",
  "\u0E16\u0E49\u0E33\u0E2B\u0E34\u0E19\u0E07\u0E2D\u0E01\u0E2B\u0E34\u0E19\u0E22\u0E49\u0E2D\u0E22",
  "\u0E1B\u0E48\u0E32\u0E14\u0E07\u0E14\u0E34\u0E1A\u0E41\u0E2D\u0E21\u0E30\u0E0B\u0E2D\u0E19",
  "\u0E17\u0E30\u0E40\u0E25\u0E2A\u0E32\u0E1A\u0E19\u0E49\u0E33\u0E41\u0E02\u0E47\u0E07",
  "\u0E04\u0E25\u0E37\u0E48\u0E19\u0E2A\u0E36\u0E19\u0E32\u0E21\u0E34",
  "\u0E41\u0E1A\u0E25\u0E47\u0E01\u0E42\u0E2E\u0E25 (\u0E2B\u0E25\u0E38\u0E21\u0E14\u0E33)"
];

// src/data/insider/placeWords.ts
var INSIDER_PLACE_WORDS = [
  "\u0E15\u0E25\u0E32\u0E14\u0E19\u0E31\u0E14\u0E08\u0E15\u0E38\u0E08\u0E31\u0E01\u0E23",
  "\u0E2B\u0E2D\u0E44\u0E2D\u0E40\u0E1F\u0E25",
  "\u0E42\u0E23\u0E07\u0E20\u0E32\u0E1E\u0E22\u0E19\u0E15\u0E23\u0E4C",
  "\u0E2A\u0E27\u0E19\u0E2A\u0E19\u0E38\u0E01\u0E14\u0E34\u0E2A\u0E19\u0E35\u0E22\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C",
  "\u0E2A\u0E16\u0E32\u0E19\u0E35\u0E23\u0E16\u0E44\u0E1F\u0E43\u0E15\u0E49\u0E14\u0E34\u0E19",
  "\u0E2A\u0E19\u0E32\u0E21\u0E1A\u0E34\u0E19\u0E2A\u0E38\u0E27\u0E23\u0E23\u0E13\u0E20\u0E39\u0E21\u0E34",
  "\u0E2B\u0E2D\u0E14\u0E39\u0E14\u0E32\u0E27",
  "\u0E1E\u0E34\u0E1E\u0E34\u0E18\u0E20\u0E31\u0E13\u0E11\u0E4C\u0E2A\u0E31\u0E15\u0E27\u0E4C\u0E19\u0E49\u0E33",
  "\u0E27\u0E31\u0E14\u0E1E\u0E23\u0E30\u0E41\u0E01\u0E49\u0E27",
  "\u0E01\u0E33\u0E41\u0E1E\u0E07\u0E40\u0E21\u0E37\u0E2D\u0E07\u0E08\u0E35\u0E19",
  "\u0E1E\u0E35\u0E23\u0E30\u0E21\u0E34\u0E14\u0E2D\u0E35\u0E22\u0E34\u0E1B\u0E15\u0E4C",
  "\u0E23\u0E49\u0E32\u0E19\u0E2A\u0E30\u0E14\u0E27\u0E01\u0E0B\u0E37\u0E49\u0E2D 24 \u0E0A\u0E31\u0E48\u0E27\u0E42\u0E21\u0E07",
  "\u0E2B\u0E49\u0E2D\u0E07\u0E2A\u0E21\u0E38\u0E14\u0E1B\u0E23\u0E30\u0E0A\u0E32\u0E0A\u0E19",
  "\u0E0A\u0E32\u0E22\u0E2B\u0E32\u0E14\u0E1E\u0E31\u0E17\u0E22\u0E32",
  "\u0E1A\u0E49\u0E32\u0E19\u0E1C\u0E35\u0E2A\u0E34\u0E07",
  "\u0E23\u0E49\u0E32\u0E19\u0E15\u0E31\u0E14\u0E1C\u0E21\u0E27\u0E34\u0E19\u0E40\u0E17\u0E08",
  "\u0E04\u0E48\u0E32\u0E22\u0E25\u0E39\u0E01\u0E40\u0E2A\u0E37\u0E2D",
  "\u0E15\u0E25\u0E32\u0E14\u0E19\u0E49\u0E33\u0E2D\u0E31\u0E21\u0E1E\u0E27\u0E32",
  "\u0E2A\u0E16\u0E32\u0E19\u0E35\u0E2D\u0E27\u0E01\u0E32\u0E28",
  "\u0E40\u0E23\u0E37\u0E2D\u0E2A\u0E33\u0E23\u0E32\u0E0D",
  "\u0E17\u0E31\u0E0A\u0E21\u0E32\u0E2E\u0E32\u0E25",
  "\u0E2B\u0E2D\u0E19\u0E32\u0E2C\u0E34\u0E01\u0E32\u0E1A\u0E34\u0E4A\u0E01\u0E40\u0E1A\u0E19",
  "\u0E2A\u0E30\u0E1E\u0E32\u0E19\u0E42\u0E01\u0E25\u0E40\u0E14\u0E19\u0E40\u0E01\u0E15",
  "\u0E20\u0E39\u0E40\u0E02\u0E32\u0E40\u0E2D\u0E40\u0E27\u0E2D\u0E40\u0E23\u0E2A\u0E15\u0E4C",
  "\u0E40\u0E01\u0E32\u0E30\u0E21\u0E31\u0E25\u0E14\u0E35\u0E1F\u0E2A\u0E4C",
  "\u0E0B\u0E2D\u0E22\u0E04\u0E32\u0E27\u0E1A\u0E2D\u0E22",
  "\u0E16\u0E19\u0E19\u0E02\u0E49\u0E32\u0E27\u0E2A\u0E32\u0E23",
  "\u0E2A\u0E30\u0E1E\u0E32\u0E19\u0E02\u0E49\u0E32\u0E21\u0E41\u0E21\u0E48\u0E19\u0E49\u0E33\u0E41\u0E04\u0E27",
  "\u0E15\u0E36\u0E01\u0E21\u0E2B\u0E32\u0E19\u0E04\u0E23 (\u0E2A\u0E01\u0E32\u0E22\u0E27\u0E2D\u0E25\u0E4C\u0E04)",
  "\u0E2B\u0E49\u0E32\u0E07\u0E2A\u0E23\u0E23\u0E1E\u0E2A\u0E34\u0E19\u0E04\u0E49\u0E32\u0E2A\u0E22\u0E32\u0E21\u0E1E\u0E32\u0E23\u0E32\u0E01\u0E2D\u0E19",
  "\u0E2A\u0E27\u0E19\u0E2A\u0E31\u0E15\u0E27\u0E4C\u0E40\u0E1B\u0E34\u0E14\u0E40\u0E02\u0E32\u0E40\u0E02\u0E35\u0E22\u0E27",
  "\u0E2A\u0E16\u0E32\u0E19\u0E35\u0E15\u0E33\u0E23\u0E27\u0E08",
  "\u0E42\u0E23\u0E07\u0E1E\u0E22\u0E32\u0E1A\u0E32\u0E25\u0E28\u0E34\u0E23\u0E34\u0E23\u0E32\u0E0A",
  "\u0E42\u0E23\u0E07\u0E41\u0E23\u0E21\u0E2B\u0E49\u0E32\u0E14\u0E32\u0E27",
  "\u0E23\u0E49\u0E32\u0E19\u0E0B\u0E32\u0E25\u0E2D\u0E19\u0E17\u0E33\u0E40\u0E25\u0E47\u0E1A",
  "\u0E1F\u0E34\u0E15\u0E40\u0E19\u0E2A 24 \u0E0A\u0E21.",
  "\u0E2A\u0E19\u0E32\u0E21\u0E1F\u0E38\u0E15\u0E1A\u0E2D\u0E25\u0E40\u0E27\u0E21\u0E1A\u0E25\u0E35\u0E22\u0E4C",
  "\u0E04\u0E32\u0E2A\u0E34\u0E42\u0E19\u0E25\u0E32\u0E2A\u0E40\u0E27\u0E01\u0E31\u0E2A",
  "\u0E1B\u0E31\u0E4A\u0E21\u0E19\u0E49\u0E33\u0E21\u0E31\u0E19 \u0E1B\u0E15\u0E17.",
  "\u0E1B\u0E23\u0E30\u0E20\u0E32\u0E04\u0E32\u0E23\u0E23\u0E34\u0E21\u0E17\u0E30\u0E40\u0E25",
  "\u0E2A\u0E38\u0E2A\u0E32\u0E19\u0E42\u0E1A\u0E23\u0E32\u0E13",
  "\u0E2D\u0E04\u0E27\u0E32\u0E40\u0E23\u0E35\u0E22\u0E21\u0E1A\u0E32\u0E07\u0E41\u0E2A\u0E19",
  "\u0E2A\u0E27\u0E19\u0E19\u0E49\u0E33\u0E27\u0E32\u0E19\u0E32\u0E19\u0E32\u0E27\u0E32",
  "\u0E25\u0E32\u0E19\u0E01\u0E32\u0E07\u0E40\u0E15\u0E47\u0E19\u0E17\u0E4C\u0E40\u0E02\u0E32\u0E43\u0E2B\u0E0D\u0E48",
  "\u0E22\u0E2D\u0E14\u0E14\u0E2D\u0E22\u0E2D\u0E34\u0E19\u0E17\u0E19\u0E19\u0E17\u0E4C",
  "\u0E16\u0E49\u0E33\u0E19\u0E32\u0E04\u0E32",
  "\u0E1E\u0E34\u0E1E\u0E34\u0E18\u0E20\u0E31\u0E13\u0E11\u0E4C\u0E25\u0E39\u0E1F\u0E27\u0E23\u0E4C",
  "\u0E15\u0E36\u0E01\u0E23\u0E30\u0E1F\u0E49\u0E32\u0E40\u0E1A\u0E34\u0E23\u0E4C\u0E08\u0E04\u0E32\u0E25\u0E34\u0E1F\u0E32",
  "\u0E2A\u0E16\u0E32\u0E19\u0E35\u0E23\u0E16\u0E44\u0E1F\u0E2B\u0E31\u0E27\u0E25\u0E33\u0E42\u0E1E\u0E07",
  "\u0E23\u0E49\u0E32\u0E19\u0E2B\u0E21\u0E39\u0E01\u0E23\u0E30\u0E17\u0E30\u0E23\u0E34\u0E21\u0E19\u0E49\u0E33"
];

// src/data/insider/objectWords.ts
var INSIDER_OBJECT_WORDS = [
  "\u0E19\u0E32\u0E2C\u0E34\u0E01\u0E32\u0E17\u0E23\u0E32\u0E22",
  "\u0E23\u0E48\u0E21\u0E1E\u0E31\u0E1A\u0E01\u0E31\u0E19\u0E1D\u0E19",
  "\u0E2B\u0E39\u0E1F\u0E31\u0E07\u0E44\u0E23\u0E49\u0E2A\u0E32\u0E22",
  "\u0E15\u0E39\u0E49\u0E04\u0E35\u0E1A\u0E15\u0E38\u0E4A\u0E01\u0E15\u0E32",
  "\u0E2B\u0E21\u0E49\u0E2D\u0E17\u0E2D\u0E14\u0E44\u0E23\u0E49\u0E19\u0E49\u0E33\u0E21\u0E31\u0E19",
  "\u0E1E\u0E32\u0E27\u0E40\u0E27\u0E2D\u0E23\u0E4C\u0E41\u0E1A\u0E07\u0E04\u0E4C",
  "\u0E41\u0E27\u0E48\u0E19\u0E02\u0E22\u0E32\u0E22",
  "\u0E44\u0E1F\u0E09\u0E32\u0E22\u0E04\u0E32\u0E14\u0E2B\u0E31\u0E27",
  "\u0E25\u0E39\u0E01\u0E40\u0E15\u0E4B\u0E32\u0E2B\u0E01\u0E2B\u0E19\u0E49\u0E32",
  "\u0E01\u0E23\u0E30\u0E1B\u0E38\u0E01\u0E2D\u0E2D\u0E21\u0E2A\u0E34\u0E19\u0E2B\u0E21\u0E39",
  "\u0E1E\u0E31\u0E14\u0E25\u0E21\u0E21\u0E37\u0E2D\u0E16\u0E37\u0E2D",
  "\u0E01\u0E25\u0E49\u0E2D\u0E07\u0E42\u0E1E\u0E25\u0E32\u0E25\u0E2D\u0E22\u0E14\u0E4C",
  "\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E0B\u0E31\u0E01\u0E1C\u0E49\u0E32\u0E2B\u0E22\u0E2D\u0E14\u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D",
  "\u0E44\u0E21\u0E49\u0E40\u0E0B\u0E25\u0E1F\u0E35\u0E48",
  "\u0E01\u0E38\u0E0D\u0E41\u0E08\u0E19\u0E34\u0E23\u0E20\u0E31\u0E22",
  "\u0E40\u0E15\u0E32\u0E23\u0E35\u0E14\u0E44\u0E2D\u0E19\u0E49\u0E33",
  "\u0E40\u0E02\u0E47\u0E21\u0E17\u0E34\u0E28\u0E40\u0E14\u0E34\u0E19\u0E1B\u0E48\u0E32",
  "\u0E01\u0E23\u0E30\u0E15\u0E34\u0E01\u0E19\u0E49\u0E33\u0E40\u0E01\u0E47\u0E1A\u0E04\u0E27\u0E32\u0E21\u0E40\u0E22\u0E47\u0E19",
  "\u0E44\u0E21\u0E42\u0E04\u0E23\u0E42\u0E1F\u0E19\u0E04\u0E32\u0E23\u0E32\u0E42\u0E2D\u0E40\u0E01\u0E30",
  "\u0E40\u0E01\u0E49\u0E32\u0E2D\u0E35\u0E49\u0E40\u0E01\u0E21\u0E21\u0E34\u0E48\u0E07",
  "\u0E42\u0E14\u0E23\u0E19\u0E15\u0E34\u0E14\u0E01\u0E25\u0E49\u0E2D\u0E07",
  "\u0E41\u0E27\u0E48\u0E19\u0E15\u0E32 VR (Virtual Reality)",
  "\u0E04\u0E35\u0E22\u0E4C\u0E1A\u0E2D\u0E23\u0E4C\u0E14\u0E41\u0E21\u0E04\u0E04\u0E32\u0E19\u0E34\u0E04\u0E2D\u0E25",
  "\u0E2A\u0E21\u0E32\u0E23\u0E4C\u0E17\u0E27\u0E2D\u0E17\u0E0A\u0E4C",
  "\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E14\u0E39\u0E14\u0E1D\u0E38\u0E48\u0E19\u0E2B\u0E38\u0E48\u0E19\u0E22\u0E19\u0E15\u0E4C",
  "\u0E44\u0E14\u0E23\u0E4C\u0E40\u0E1B\u0E48\u0E32\u0E1C\u0E21\u0E44\u0E2D\u0E2D\u0E2D\u0E19\u0E34\u0E01",
  "\u0E25\u0E33\u0E42\u0E1E\u0E07\u0E1A\u0E25\u0E39\u0E17\u0E39\u0E18\u0E01\u0E31\u0E19\u0E19\u0E49\u0E33",
  "\u0E2B\u0E21\u0E49\u0E2D\u0E2B\u0E38\u0E07\u0E02\u0E49\u0E32\u0E27\u0E14\u0E34\u0E08\u0E34\u0E17\u0E31\u0E25",
  "\u0E15\u0E39\u0E49\u0E40\u0E22\u0E47\u0E19\u0E2A\u0E2D\u0E07\u0E1B\u0E23\u0E30\u0E15\u0E39",
  "\u0E40\u0E15\u0E32\u0E2D\u0E1A\u0E44\u0E21\u0E42\u0E04\u0E23\u0E40\u0E27\u0E1F",
  "\u0E01\u0E32\u0E19\u0E49\u0E33\u0E23\u0E49\u0E2D\u0E19\u0E44\u0E1F\u0E1F\u0E49\u0E32",
  "\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E0A\u0E07\u0E01\u0E32\u0E41\u0E1F\u0E41\u0E04\u0E1B\u0E0B\u0E39\u0E25",
  "\u0E01\u0E23\u0E30\u0E17\u0E30\u0E40\u0E17\u0E1F\u0E25\u0E2D\u0E19",
  "\u0E41\u0E1B\u0E23\u0E07\u0E2A\u0E35\u0E1F\u0E31\u0E19\u0E44\u0E1F\u0E1F\u0E49\u0E32",
  "\u0E23\u0E2D\u0E07\u0E40\u0E17\u0E49\u0E32\u0E27\u0E34\u0E48\u0E07\u0E04\u0E32\u0E23\u0E4C\u0E1A\u0E2D\u0E19",
  "\u0E40\u0E1B\u0E49\u0E2A\u0E30\u0E1E\u0E32\u0E22\u0E2B\u0E25\u0E31\u0E07\u0E01\u0E31\u0E19\u0E19\u0E49\u0E33",
  "\u0E2B\u0E21\u0E27\u0E01\u0E01\u0E31\u0E19\u0E19\u0E47\u0E2D\u0E01\u0E21\u0E2D\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E44\u0E0B\u0E04\u0E4C",
  "\u0E41\u0E27\u0E48\u0E19\u0E01\u0E31\u0E19\u0E41\u0E14\u0E14\u0E40\u0E23\u0E22\u0E4C\u0E41\u0E1A\u0E19",
  "\u0E19\u0E32\u0E2C\u0E34\u0E01\u0E32\u0E02\u0E49\u0E2D\u0E21\u0E37\u0E2D\u0E42\u0E23\u0E40\u0E25\u0E47\u0E01\u0E0B\u0E4C",
  "\u0E01\u0E23\u0E30\u0E40\u0E1B\u0E4B\u0E32\u0E2A\u0E15\u0E32\u0E07\u0E04\u0E4C\u0E2B\u0E19\u0E31\u0E07\u0E41\u0E17\u0E49",
  "\u0E44\u0E1F\u0E41\u0E0A\u0E47\u0E01\u0E0B\u0E34\u0E1B\u0E42\u0E1B\u0E49",
  "\u0E15\u0E39\u0E49\u0E40\u0E0B\u0E1F\u0E23\u0E2B\u0E31\u0E2A\u0E14\u0E34\u0E08\u0E34\u0E17\u0E31\u0E25",
  "\u0E2A\u0E40\u0E01\u0E47\u0E15\u0E1A\u0E2D\u0E23\u0E4C\u0E14",
  "\u0E08\u0E31\u0E01\u0E23\u0E22\u0E32\u0E19\u0E40\u0E2A\u0E37\u0E2D\u0E20\u0E39\u0E40\u0E02\u0E32",
  "\u0E01\u0E25\u0E49\u0E2D\u0E07\u0E2A\u0E48\u0E2D\u0E07\u0E17\u0E32\u0E07\u0E44\u0E01\u0E25",
  "\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E27\u0E31\u0E14\u0E44\u0E02\u0E49\u0E14\u0E34\u0E08\u0E34\u0E17\u0E31\u0E25",
  "\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E15\u0E23\u0E27\u0E08\u0E08\u0E31\u0E1A\u0E04\u0E27\u0E31\u0E19",
  "\u0E01\u0E23\u0E23\u0E44\u0E01\u0E23\u0E15\u0E31\u0E14\u0E40\u0E25\u0E47\u0E1A",
  "\u0E1B\u0E25\u0E31\u0E4A\u0E01\u0E1E\u0E48\u0E27\u0E07\u0E2A\u0E32\u0E22\u0E22\u0E32\u0E27",
  "\u0E40\u0E15\u0E32\u0E2B\u0E21\u0E39\u0E01\u0E23\u0E30\u0E17\u0E30\u0E44\u0E1F\u0E1F\u0E49\u0E32"
];

// src/data/insider/jobWords.ts
var INSIDER_JOB_WORDS = [
  "\u0E19\u0E31\u0E01\u0E2A\u0E37\u0E1A\u0E40\u0E2D\u0E01\u0E0A\u0E19",
  "\u0E19\u0E31\u0E01\u0E1A\u0E34\u0E19\u0E2D\u0E27\u0E01\u0E32\u0E28",
  "\u0E40\u0E0A\u0E1F\u0E01\u0E23\u0E30\u0E17\u0E30\u0E40\u0E2B\u0E25\u0E47\u0E01",
  "\u0E19\u0E31\u0E01\u0E1E\u0E32\u0E01\u0E22\u0E4C\u0E01\u0E32\u0E23\u0E4C\u0E15\u0E39\u0E19",
  "\u0E2B\u0E21\u0E2D\u0E14\u0E39\u0E44\u0E1E\u0E48\u0E22\u0E34\u0E1B\u0E0B\u0E35",
  "\u0E19\u0E31\u0E01\u0E21\u0E32\u0E22\u0E32\u0E01\u0E25",
  "\u0E14\u0E35\u0E40\u0E08\u0E40\u0E1B\u0E34\u0E14\u0E41\u0E1C\u0E48\u0E19",
  "\u0E2A\u0E31\u0E15\u0E27\u0E41\u0E1E\u0E17\u0E22\u0E4C",
  "\u0E19\u0E31\u0E01\u0E14\u0E31\u0E1A\u0E40\u0E1E\u0E25\u0E34\u0E07",
  "\u0E1A\u0E32\u0E23\u0E34\u0E2A\u0E15\u0E49\u0E32\u0E0A\u0E07\u0E01\u0E32\u0E41\u0E1F",
  "\u0E1C\u0E39\u0E49\u0E01\u0E33\u0E01\u0E31\u0E1A\u0E20\u0E32\u0E1E\u0E22\u0E19\u0E15\u0E23\u0E4C",
  "\u0E19\u0E31\u0E01\u0E42\u0E1A\u0E23\u0E32\u0E13\u0E04\u0E14\u0E35",
  "\u0E40\u0E17\u0E23\u0E19\u0E40\u0E19\u0E2D\u0E23\u0E4C\u0E1F\u0E34\u0E15\u0E40\u0E19\u0E2A",
  "\u0E44\u0E23\u0E40\u0E14\u0E2D\u0E23\u0E4C\u0E2A\u0E48\u0E07\u0E2D\u0E32\u0E2B\u0E32\u0E23",
  "\u0E41\u0E04\u0E2A\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E40\u0E01\u0E21",
  "\u0E19\u0E31\u0E01\u0E1B\u0E23\u0E30\u0E14\u0E32\u0E19\u0E49\u0E33",
  "\u0E0A\u0E48\u0E32\u0E07\u0E20\u0E32\u0E1E\u0E07\u0E32\u0E19\u0E41\u0E15\u0E48\u0E07",
  "\u0E41\u0E2D\u0E23\u0E4C\u0E42\u0E2E\u0E2A\u0E40\u0E15\u0E2A",
  "\u0E01\u0E31\u0E1B\u0E15\u0E31\u0E19\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E1A\u0E34\u0E19\u0E42\u0E1A\u0E2D\u0E34\u0E49\u0E07",
  "\u0E17\u0E31\u0E19\u0E15\u0E41\u0E1E\u0E17\u0E22\u0E4C\u0E08\u0E31\u0E14\u0E1F\u0E31\u0E19",
  "\u0E28\u0E31\u0E25\u0E22\u0E41\u0E1E\u0E17\u0E22\u0E4C\u0E2B\u0E31\u0E27\u0E43\u0E08",
  "\u0E1E\u0E22\u0E32\u0E1A\u0E32\u0E25\u0E27\u0E34\u0E0A\u0E32\u0E0A\u0E35\u0E1E",
  "\u0E40\u0E20\u0E2A\u0E31\u0E0A\u0E01\u0E23\u0E0A\u0E38\u0E21\u0E0A\u0E19",
  "\u0E17\u0E19\u0E32\u0E22\u0E04\u0E27\u0E32\u0E21\u0E27\u0E48\u0E32\u0E04\u0E27\u0E32\u0E21",
  "\u0E1C\u0E39\u0E49\u0E1E\u0E34\u0E1E\u0E32\u0E01\u0E29\u0E32\u0E28\u0E32\u0E25",
  "\u0E2A\u0E32\u0E22\u0E25\u0E31\u0E1A 007",
  "\u0E19\u0E34\u0E19\u0E08\u0E32\u0E40\u0E07\u0E32",
  "\u0E0B\u0E32\u0E21\u0E39\u0E44\u0E23\u0E1E\u0E40\u0E19\u0E08\u0E23",
  "\u0E42\u0E08\u0E23\u0E2A\u0E25\u0E31\u0E14\u0E2B\u0E21\u0E27\u0E01\u0E1F\u0E32\u0E07",
  "\u0E2D\u0E31\u0E28\u0E27\u0E34\u0E19\u0E42\u0E15\u0E4A\u0E30\u0E01\u0E25\u0E21",
  "\u0E41\u0E0A\u0E21\u0E1B\u0E4C\u0E21\u0E27\u0E22\u0E42\u0E25\u0E01",
  "\u0E19\u0E31\u0E01\u0E41\u0E02\u0E48\u0E07\u0E23\u0E16\u0E1F\u0E2D\u0E23\u0E4C\u0E21\u0E39\u0E25\u0E48\u0E32\u0E27\u0E31\u0E19",
  "\u0E19\u0E31\u0E01\u0E1F\u0E38\u0E15\u0E1A\u0E2D\u0E25\u0E2D\u0E32\u0E0A\u0E35\u0E1E",
  "\u0E04\u0E23\u0E39\u0E2A\u0E2D\u0E19\u0E14\u0E33\u0E19\u0E49\u0E33",
  "\u0E19\u0E31\u0E01\u0E1A\u0E34\u0E19\u0E02\u0E31\u0E1A\u0E44\u0E25\u0E48",
  "\u0E0A\u0E48\u0E32\u0E07\u0E0B\u0E48\u0E2D\u0E21\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E1A\u0E34\u0E19",
  "\u0E2A\u0E16\u0E32\u0E1B\u0E19\u0E34\u0E01\u0E2D\u0E2D\u0E01\u0E41\u0E1A\u0E1A\u0E15\u0E36\u0E01",
  "\u0E0A\u0E48\u0E32\u0E07\u0E2A\u0E31\u0E01\u0E25\u0E32\u0E22\u0E21\u0E34\u0E19\u0E34\u0E21\u0E2D\u0E25",
  "\u0E22\u0E39\u0E17\u0E39\u0E1A\u0E40\u0E1A\u0E2D\u0E23\u0E4C\u0E2A\u0E32\u0E22\u0E01\u0E34\u0E19",
  "\u0E1A\u0E34\u0E27\u0E15\u0E35\u0E49\u0E1A\u0E25\u0E47\u0E2D\u0E01\u0E40\u0E01\u0E2D\u0E23\u0E4C",
  "\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E04\u0E25\u0E31\u0E1A\u0E1C\u0E31\u0E1A",
  "\u0E1E\u0E48\u0E2D\u0E04\u0E49\u0E32\u0E15\u0E25\u0E32\u0E14\u0E19\u0E31\u0E14",
  "\u0E04\u0E19\u0E02\u0E31\u0E1A\u0E23\u0E16\u0E1A\u0E23\u0E23\u0E17\u0E38\u0E01\u0E2A\u0E34\u0E1A\u0E25\u0E49\u0E2D",
  "\u0E40\u0E08\u0E49\u0E32\u0E02\u0E2D\u0E07\u0E04\u0E32\u0E40\u0E1F\u0E48\u0E41\u0E21\u0E27",
  "\u0E19\u0E31\u0E01\u0E1A\u0E34\u0E19\u0E42\u0E14\u0E23\u0E19\u0E2A\u0E33\u0E23\u0E27\u0E08",
  "\u0E1C\u0E39\u0E49\u0E40\u0E0A\u0E35\u0E48\u0E22\u0E27\u0E0A\u0E32\u0E0D\u0E19\u0E34\u0E15\u0E34\u0E27\u0E34\u0E17\u0E22\u0E32\u0E28\u0E32\u0E2A\u0E15\u0E23\u0E4C",
  "\u0E19\u0E31\u0E01\u0E14\u0E32\u0E23\u0E32\u0E28\u0E32\u0E2A\u0E15\u0E23\u0E4C",
  "\u0E27\u0E32\u0E17\u0E22\u0E01\u0E23\u0E04\u0E38\u0E21\u0E27\u0E07\u0E2D\u0E2D\u0E23\u0E4C\u0E40\u0E04\u0E2A\u0E15\u0E23\u0E32",
  "\u0E19\u0E31\u0E01\u0E1A\u0E31\u0E25\u0E40\u0E25\u0E15\u0E4C",
  "\u0E2A\u0E32\u0E22\u0E2A\u0E37\u0E1A\u0E19\u0E2D\u0E01\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E41\u0E1A\u0E1A"
];

// src/data/insider/popCultureWords.ts
var INSIDER_POPCULTURE_WORDS = [
  "\u0E27\u0E31\u0E19\u0E2A\u0E07\u0E01\u0E23\u0E32\u0E19\u0E15\u0E4C",
  "\u0E27\u0E31\u0E19\u0E25\u0E2D\u0E22\u0E01\u0E23\u0E30\u0E17\u0E07",
  "\u0E04\u0E2D\u0E19\u0E40\u0E2A\u0E34\u0E23\u0E4C\u0E15\u0E40\u0E04\u0E1B\u0E4A\u0E2D\u0E1B",
  "\u0E0B\u0E39\u0E40\u0E1B\u0E2D\u0E23\u0E4C\u0E2E\u0E35\u0E42\u0E23\u0E48",
  "\u0E41\u0E27\u0E21\u0E44\u0E1E\u0E23\u0E4C\u0E41\u0E14\u0E23\u0E01\u0E04\u0E34\u0E27\u0E25\u0E32",
  "\u0E0B\u0E2D\u0E21\u0E1A\u0E35\u0E49\u0E1A\u0E38\u0E01\u0E40\u0E21\u0E37\u0E2D\u0E07",
  "\u0E2B\u0E38\u0E48\u0E19\u0E22\u0E19\u0E15\u0E4C\u0E41\u0E1B\u0E25\u0E07\u0E23\u0E48\u0E32\u0E07",
  "\u0E44\u0E17\u0E17\u0E32\u0E19\u0E34\u0E04",
  "\u0E41\u0E2E\u0E23\u0E4C\u0E23\u0E35\u0E48 \u0E1E\u0E2D\u0E15\u0E40\u0E15\u0E2D\u0E23\u0E4C",
  "\u0E42\u0E14\u0E23\u0E32\u0E40\u0E2D\u0E21\u0E2D\u0E19",
  "\u0E42\u0E04\u0E19\u0E31\u0E19\u0E22\u0E2D\u0E14\u0E19\u0E31\u0E01\u0E2A\u0E37\u0E1A",
  "\u0E07\u0E32\u0E19\u0E27\u0E31\u0E14\u0E1B\u0E32\u0E42\u0E1B\u0E48\u0E07",
  "\u0E2B\u0E21\u0E2D\u0E25\u0E33\u0E0B\u0E34\u0E48\u0E07",
  "\u0E23\u0E16\u0E15\u0E38\u0E4A\u0E01\u0E15\u0E38\u0E4A\u0E01\u0E44\u0E17\u0E22\u0E41\u0E25\u0E19\u0E14\u0E4C",
  "\u0E21\u0E27\u0E22\u0E44\u0E17\u0E22\u0E04\u0E32\u0E14\u0E40\u0E0A\u0E37\u0E2D\u0E01",
  "\u0E1A\u0E2D\u0E23\u0E4C\u0E14\u0E40\u0E01\u0E21\u0E04\u0E32\u0E40\u0E1F\u0E48",
  "\u0E1A\u0E38\u0E1F\u0E40\u0E1F\u0E15\u0E4C\u0E0A\u0E32\u0E1A\u0E39",
  "\u0E1B\u0E32\u0E23\u0E4C\u0E15\u0E35\u0E49\u0E0A\u0E38\u0E14\u0E19\u0E2D\u0E19",
  "\u0E27\u0E31\u0E19\u0E2E\u0E32\u0E42\u0E25\u0E27\u0E35\u0E19",
  "\u0E40\u0E17\u0E28\u0E01\u0E32\u0E25\u0E04\u0E23\u0E34\u0E2A\u0E15\u0E4C\u0E21\u0E32\u0E2A",
  "\u0E27\u0E31\u0E19\u0E02\u0E36\u0E49\u0E19\u0E1B\u0E35\u0E43\u0E2B\u0E21\u0E48\u0E40\u0E04\u0E32\u0E19\u0E15\u0E4C\u0E14\u0E32\u0E27\u0E19\u0E4C",
  "\u0E40\u0E17\u0E28\u0E01\u0E32\u0E25\u0E01\u0E34\u0E19\u0E40\u0E08",
  "\u0E04\u0E2D\u0E2A\u0E40\u0E1E\u0E25\u0E22\u0E4C\u0E2D\u0E19\u0E34\u0E40\u0E21\u0E30",
  "\u0E2A\u0E15\u0E32\u0E23\u0E4C\u0E27\u0E2D\u0E23\u0E4C\u0E2A (\u0E14\u0E32\u0E1A\u0E40\u0E25\u0E40\u0E0B\u0E2D\u0E23\u0E4C)",
  "\u0E44\u0E2D\u0E23\u0E2D\u0E19\u0E41\u0E21\u0E19",
  "\u0E2A\u0E44\u0E1B\u0E40\u0E14\u0E2D\u0E23\u0E4C\u0E41\u0E21\u0E19",
  "\u0E01\u0E47\u0E2D\u0E14\u0E0B\u0E34\u0E25\u0E25\u0E48\u0E32\u0E16\u0E25\u0E48\u0E21\u0E40\u0E21\u0E37\u0E2D\u0E07",
  "\u0E01\u0E31\u0E1B\u0E15\u0E31\u0E19\u0E41\u0E08\u0E47\u0E04\u0E2A\u0E41\u0E1B\u0E23\u0E4C\u0E42\u0E23\u0E27\u0E4C",
  "\u0E2D\u0E27\u0E15\u0E32\u0E23\u0E0A\u0E32\u0E27\u0E19\u0E32\u0E27\u0E35",
  "\u0E0B\u0E35\u0E23\u0E35\u0E2A\u0E4C\u0E40\u0E01\u0E32\u0E2B\u0E25\u0E35\u0E23\u0E31\u0E01\u0E42\u0E23\u0E41\u0E21\u0E19\u0E15\u0E34\u0E01",
  "\u0E2B\u0E19\u0E31\u0E07\u0E1C\u0E35\u0E44\u0E17\u0E22\u0E0A\u0E31\u0E15\u0E40\u0E15\u0E2D\u0E23\u0E4C",
  "\u0E25\u0E30\u0E04\u0E23\u0E1A\u0E38\u0E1E\u0E40\u0E1E\u0E2A\u0E31\u0E19\u0E19\u0E34\u0E27\u0E32\u0E2A",
  "\u0E23\u0E49\u0E2D\u0E07\u0E40\u0E1E\u0E25\u0E07\u0E04\u0E32\u0E23\u0E32\u0E42\u0E2D\u0E40\u0E01\u0E30",
  "\u0E07\u0E32\u0E19\u0E41\u0E15\u0E48\u0E07\u0E07\u0E32\u0E19\u0E23\u0E34\u0E21\u0E2B\u0E32\u0E14",
  "\u0E07\u0E32\u0E19\u0E27\u0E31\u0E19\u0E40\u0E01\u0E34\u0E14\u0E40\u0E1B\u0E48\u0E32\u0E40\u0E04\u0E49\u0E01",
  "\u0E07\u0E32\u0E19\u0E27\u0E34\u0E48\u0E07\u0E21\u0E32\u0E23\u0E32\u0E18\u0E2D\u0E19\u0E41\u0E1F\u0E19\u0E0B\u0E35",
  "\u0E41\u0E14\u0E19\u0E0B\u0E4C\u0E41\u0E2D\u0E42\u0E23\u0E1A\u0E34\u0E01\u0E2B\u0E19\u0E49\u0E32\u0E42\u0E25\u0E15\u0E31\u0E2A",
  "\u0E40\u0E25\u0E48\u0E19\u0E42\u0E22\u0E04\u0E30\u0E1E\u0E23\u0E30\u0E2D\u0E32\u0E17\u0E34\u0E15\u0E22\u0E4C\u0E02\u0E36\u0E49\u0E19",
  "\u0E14\u0E33\u0E19\u0E49\u0E33\u0E0A\u0E21\u0E09\u0E25\u0E32\u0E21\u0E27\u0E32\u0E2C",
  "\u0E42\u0E14\u0E14\u0E23\u0E48\u0E21\u0E2A\u0E01\u0E32\u0E22\u0E44\u0E14\u0E1F\u0E4C",
  "\u0E01\u0E35\u0E2C\u0E32\u0E1A\u0E31\u0E19\u0E08\u0E35\u0E49\u0E08\u0E31\u0E21\u0E1B\u0E4C",
  "\u0E01\u0E32\u0E23\u0E41\u0E2A\u0E14\u0E07\u0E21\u0E32\u0E22\u0E32\u0E01\u0E25\u0E40\u0E2A\u0E01\u0E19\u0E01",
  "\u0E40\u0E25\u0E48\u0E19\u0E40\u0E25\u0E42\u0E01\u0E49\u0E15\u0E31\u0E27\u0E15\u0E48\u0E2D",
  "\u0E23\u0E39\u0E1A\u0E34\u0E04\u0E2A\u0E32\u0E21\u0E04\u0E39\u0E13\u0E2A\u0E32\u0E21",
  "\u0E40\u0E01\u0E21\u0E40\u0E28\u0E23\u0E29\u0E10\u0E35",
  "\u0E40\u0E01\u0E21\u0E15\u0E36\u0E01\u0E16\u0E25\u0E48\u0E21\u0E40\u0E08\u0E07\u0E01\u0E49\u0E32",
  "\u0E40\u0E01\u0E21\u0E44\u0E1E\u0E48 UNO",
  "\u0E42\u0E1B\u0E40\u0E01\u0E21\u0E2D\u0E19\u0E42\u0E01",
  "\u0E44\u0E25\u0E1F\u0E4C\u0E2A\u0E14\u0E02\u0E32\u0E22\u0E02\u0E2D\u0E07",
  "\u0E41\u0E1F\u0E25\u0E0A\u0E21\u0E47\u0E2D\u0E1A\u0E40\u0E15\u0E49\u0E19\u0E01\u0E25\u0E32\u0E07\u0E2A\u0E22\u0E32\u0E21"
];

// src/data/insider/index.ts
var INSIDER_WORD_CATEGORIES = [
  {
    id: "food",
    labelTh: "\u0E2D\u0E32\u0E2B\u0E32\u0E23 & \u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E14\u0E37\u0E48\u0E21",
    emoji: "\u{1F35C}",
    words: INSIDER_FOOD_WORDS
  },
  {
    id: "animals",
    labelTh: "\u0E2A\u0E31\u0E15\u0E27\u0E4C & \u0E18\u0E23\u0E23\u0E21\u0E0A\u0E32\u0E15\u0E34",
    emoji: "\u{1F99B}",
    words: INSIDER_ANIMAL_WORDS
  },
  {
    id: "places",
    labelTh: "\u0E2A\u0E16\u0E32\u0E19\u0E17\u0E35\u0E48 & \u0E41\u0E25\u0E19\u0E14\u0E4C\u0E21\u0E32\u0E23\u0E4C\u0E01",
    emoji: "\u{1F3A1}",
    words: INSIDER_PLACE_WORDS
  },
  {
    id: "objects",
    labelTh: "\u0E2A\u0E34\u0E48\u0E07\u0E02\u0E2D\u0E07\u0E23\u0E2D\u0E1A\u0E15\u0E31\u0E27",
    emoji: "\u23F3",
    words: INSIDER_OBJECT_WORDS
  },
  {
    id: "jobs",
    labelTh: "\u0E2D\u0E32\u0E0A\u0E35\u0E1E & \u0E1A\u0E17\u0E1A\u0E32\u0E17",
    emoji: "\u{1F575}\uFE0F",
    words: INSIDER_JOB_WORDS
  },
  {
    id: "popculture",
    labelTh: "\u0E27\u0E31\u0E12\u0E19\u0E18\u0E23\u0E23\u0E21 & \u0E1B\u0E32\u0E23\u0E4C\u0E15\u0E35\u0E49",
    emoji: "\u{1F3AD}",
    words: INSIDER_POPCULTURE_WORDS
  }
];
var TOTAL_INSIDER_WORDS_COUNT = INSIDER_WORD_CATEGORIES.reduce(
  (sum, cat) => sum + cat.words.length,
  0
);
var ALL_INSIDER_CATEGORY_OPTIONS = [
  {
    id: "all",
    labelTh: `\u0E2A\u0E38\u0E48\u0E21\u0E17\u0E38\u0E01\u0E2B\u0E21\u0E27\u0E14\u0E2B\u0E21\u0E39\u0E48 (${TOTAL_INSIDER_WORDS_COUNT} \u0E04\u0E33)`,
    emoji: "\u{1F3B2}",
    count: TOTAL_INSIDER_WORDS_COUNT
  },
  ...INSIDER_WORD_CATEGORIES.map((c) => ({
    id: c.id,
    labelTh: `${c.labelTh} (${c.words.length} \u0E04\u0E33)`,
    emoji: c.emoji,
    count: c.words.length
  }))
];
var RECENT_WORDS_BUFFER_SIZE = 30;
var recentPickedWords = [];
function secureRandomIndex(max) {
  if (max <= 1) return 0;
  if (typeof globalThis !== "undefined" && globalThis.crypto && typeof globalThis.crypto.getRandomValues === "function") {
    const array = new Uint32Array(1);
    globalThis.crypto.getRandomValues(array);
    return array[0] % max;
  }
  return Math.floor(Math.random() * max);
}
function getAllInsiderWords() {
  const items = [];
  INSIDER_WORD_CATEGORIES.forEach((cat) => {
    cat.words.forEach((w) => {
      items.push({
        word: w,
        categoryLabel: cat.labelTh,
        categoryId: cat.id
      });
    });
  });
  return items;
}
function getRandomInsiderWord(categoryId = "all", excludeWord) {
  let pool = [];
  if (categoryId === "all") {
    pool = getAllInsiderWords();
  } else {
    const foundCat = INSIDER_WORD_CATEGORIES.find((c) => c.id === categoryId) || INSIDER_WORD_CATEGORIES[0];
    pool = foundCat.words.map((w) => ({
      word: w,
      categoryLabel: foundCat.labelTh,
      categoryId: foundCat.id
    }));
  }
  let candidates = pool;
  if (excludeWord && candidates.length > 1) {
    const filtered = candidates.filter((item) => item.word !== excludeWord);
    if (filtered.length > 0) {
      candidates = filtered;
    }
  }
  const nonRecent = candidates.filter(
    (item) => !recentPickedWords.includes(item.word)
  );
  const activePool = nonRecent.length >= 5 ? nonRecent : candidates;
  const pickIndex = secureRandomIndex(activePool.length);
  const chosen = activePool[pickIndex] || pool[0] || {
    word: "\u0E19\u0E32\u0E2C\u0E34\u0E01\u0E32\u0E17\u0E23\u0E32\u0E22",
    categoryLabel: "\u0E2A\u0E34\u0E48\u0E07\u0E02\u0E2D\u0E07\u0E23\u0E2D\u0E1A\u0E15\u0E31\u0E27",
    categoryId: "objects"
  };
  recentPickedWords.push(chosen.word);
  if (recentPickedWords.length > RECENT_WORDS_BUFFER_SIZE) {
    recentPickedWords.shift();
  }
  return chosen;
}

// src/data/gmVoiceManifest.ts
var GM_VOICE_NAME = "Kore";
var GM_VOICE_STYLE_DEFAULT = "Warm, clear, engaging, natural Thai female board game master narrator with crisp pronunciation and pleasant tabletop pacing";
var GM_VOICE_MANIFEST = [
  // ============================================================================
  // 1. DYING MESSAGE (เบาะแสมรณะ) — 11 Clips
  // ============================================================================
  {
    clipId: "dm_test",
    gameId: "dying-message",
    text: "\u0E17\u0E14\u0E2A\u0E2D\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07 Game Master \u0E40\u0E01\u0E21\u0E40\u0E1A\u0E32\u0E30\u0E41\u0E2A\u0E21\u0E23\u0E13\u0E30... \u0E17\u0E38\u0E01\u0E04\u0E19\u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32 \u0E40\u0E15\u0E23\u0E35\u0E22\u0E21\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E04\u0E48\u0E33\u0E04\u0E37\u0E19\u0E41\u0E2B\u0E48\u0E07\u0E01\u0E32\u0E23\u0E2A\u0E37\u0E1A\u0E2A\u0E27\u0E19"
  },
  {
    clipId: "dm_role_deal",
    gameId: "dying-message",
    text: "\u0E41\u0E08\u0E01\u0E1A\u0E17\u0E1A\u0E32\u0E17\u0E25\u0E31\u0E1A\u0E40\u0E23\u0E35\u0E22\u0E1A\u0E23\u0E49\u0E2D\u0E22 \u0E01\u0E14\u0E04\u0E49\u0E32\u0E07\u0E17\u0E35\u0E48\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E43\u0E19\u0E21\u0E37\u0E2D\u0E16\u0E37\u0E2D\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E14\u0E39\u0E1A\u0E17\u0E1A\u0E32\u0E17\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07 \u0E41\u0E25\u0E49\u0E27\u0E27\u0E32\u0E07\u0E21\u0E37\u0E2D\u0E16\u0E37\u0E2D\u0E25\u0E07\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E40\u0E15\u0E23\u0E35\u0E22\u0E21\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E22\u0E32\u0E21\u0E04\u0E48\u0E33\u0E04\u0E37\u0E19"
  },
  {
    clipId: "dm_night_kill",
    gameId: "dying-message",
    text: "\u0E04\u0E48\u0E33\u0E04\u0E37\u0E19\u0E41\u0E2B\u0E48\u0E07\u0E04\u0E14\u0E35\u0E06\u0E32\u0E15\u0E01\u0E23\u0E23\u0E21\u0E40\u0E23\u0E34\u0E48\u0E21\u0E15\u0E49\u0E19\u0E02\u0E36\u0E49\u0E19 \u0E02\u0E2D\u0E43\u0E2B\u0E49\u0E17\u0E38\u0E01\u0E04\u0E19\u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32 \u0E06\u0E32\u0E15\u0E01\u0E23\u0E40\u0E07\u0E32\u0E21\u0E37\u0E14\u0E42\u0E1B\u0E23\u0E14\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E40\u0E2B\u0E22\u0E37\u0E48\u0E2D\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E04\u0E19\u0E1A\u0E19\u0E2B\u0E19\u0E49\u0E32\u0E08\u0E2D"
  },
  {
    clipId: "dm_victim_clue",
    gameId: "dying-message",
    text: "\u0E1C\u0E39\u0E49\u0E15\u0E32\u0E22\u0E42\u0E1B\u0E23\u0E14\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E40\u0E1A\u0E32\u0E30\u0E41\u0E2A\u0E21\u0E23\u0E13\u0E30\u0E08\u0E23\u0E34\u0E07\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E43\u0E1A\u0E17\u0E35\u0E48\u0E2A\u0E37\u0E48\u0E2D\u0E16\u0E36\u0E07\u0E15\u0E31\u0E27\u0E06\u0E32\u0E15\u0E01\u0E23 \u0E41\u0E25\u0E30\u0E06\u0E32\u0E15\u0E01\u0E23\u0E42\u0E1B\u0E23\u0E14\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E40\u0E1A\u0E32\u0E30\u0E41\u0E2A\u0E1B\u0E25\u0E2D\u0E21\u0E2A\u0E2D\u0E07\u0E43\u0E1A\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E15\u0E1A\u0E15\u0E32\u0E0A\u0E32\u0E27\u0E1A\u0E49\u0E32\u0E19"
  },
  {
    clipId: "dm_special_roles",
    gameId: "dying-message",
    text: "\u0E16\u0E36\u0E07\u0E40\u0E27\u0E25\u0E32\u0E02\u0E2D\u0E07\u0E15\u0E33\u0E23\u0E27\u0E08\u0E2A\u0E32\u0E22\u0E2A\u0E37\u0E1A \u0E42\u0E1B\u0E23\u0E14\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E2A\u0E48\u0E2D\u0E07\u0E1C\u0E39\u0E49\u0E15\u0E49\u0E2D\u0E07\u0E2A\u0E07\u0E2A\u0E31\u0E22\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E04\u0E19\u0E1A\u0E19\u0E2B\u0E19\u0E49\u0E32\u0E08\u0E2D\u0E21\u0E37\u0E2D\u0E16\u0E37\u0E2D"
  },
  {
    clipId: "dm_day_doctor_skill",
    gameId: "dying-message",
    text: "\u0E2B\u0E21\u0E2D\u0E0A\u0E31\u0E19\u0E2A\u0E39\u0E15\u0E23\u0E44\u0E14\u0E49\u0E43\u0E0A\u0E49\u0E04\u0E27\u0E32\u0E21\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E1E\u0E34\u0E40\u0E28\u0E29 \u0E15\u0E31\u0E14\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E40\u0E1A\u0E32\u0E30\u0E41\u0E2A\u0E1B\u0E25\u0E2D\u0E21\u0E1A\u0E19\u0E01\u0E23\u0E30\u0E14\u0E32\u0E19\u0E2D\u0E2D\u0E01\u0E44\u0E1B\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E43\u0E1A\u0E41\u0E25\u0E49\u0E27!"
  },
  {
    clipId: "dm_day_discussion",
    gameId: "dying-message",
    text: "\u0E40\u0E0A\u0E49\u0E32\u0E27\u0E31\u0E19\u0E43\u0E2B\u0E21\u0E48\u0E21\u0E32\u0E16\u0E36\u0E07\u0E41\u0E25\u0E49\u0E27 \u0E17\u0E38\u0E01\u0E04\u0E19\u0E25\u0E37\u0E21\u0E15\u0E32\u0E41\u0E25\u0E30\u0E40\u0E07\u0E22\u0E2B\u0E19\u0E49\u0E32\u0E14\u0E39\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E40\u0E1A\u0E32\u0E30\u0E41\u0E2A\u0E21\u0E23\u0E13\u0E30\u0E17\u0E31\u0E49\u0E07\u0E2A\u0E32\u0E21\u0E43\u0E1A\u0E1A\u0E19\u0E01\u0E23\u0E30\u0E14\u0E32\u0E19\u0E01\u0E25\u0E32\u0E07 \u0E2B\u0E49\u0E32\u0E21\u0E1C\u0E39\u0E49\u0E15\u0E32\u0E22\u0E1E\u0E39\u0E14\u0E43\u0E1A\u0E49\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E40\u0E15\u0E34\u0E21 \u0E40\u0E23\u0E34\u0E48\u0E21\u0E01\u0E32\u0E23\u0E2A\u0E37\u0E1A\u0E2A\u0E27\u0E19\u0E44\u0E14\u0E49!"
  },
  {
    clipId: "dm_voting",
    gameId: "dying-message",
    text: "\u0E2B\u0E21\u0E14\u0E40\u0E27\u0E25\u0E32\u0E2A\u0E37\u0E1A\u0E2A\u0E27\u0E19 \u0E16\u0E36\u0E07\u0E40\u0E27\u0E25\u0E32\u0E0A\u0E35\u0E49\u0E15\u0E31\u0E27\u0E06\u0E32\u0E15\u0E01\u0E23! \u0E19\u0E31\u0E1A\u0E2A\u0E32\u0E21 \u0E2A\u0E2D\u0E07 \u0E2B\u0E19\u0E36\u0E48\u0E07 \u0E0A\u0E35\u0E49\u0E15\u0E31\u0E27\u0E1C\u0E39\u0E49\u0E15\u0E49\u0E2D\u0E07\u0E2A\u0E07\u0E2A\u0E31\u0E22\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E01\u0E31\u0E19 \u0E2B\u0E23\u0E37\u0E2D\u0E01\u0E14\u0E42\u0E2B\u0E27\u0E15\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E44\u0E14\u0E49\u0E40\u0E25\u0E22"
  },
  {
    clipId: "dm_round_verdict",
    gameId: "dying-message",
    text: "\u0E41\u0E15\u0E48\u0E19\u0E48\u0E32\u0E40\u0E2A\u0E35\u0E22\u0E14\u0E32\u0E22\u0E17\u0E35\u0E48\u0E1C\u0E39\u0E49\u0E16\u0E39\u0E01\u0E42\u0E2B\u0E27\u0E15\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48\u0E06\u0E32\u0E15\u0E01\u0E23\u0E15\u0E31\u0E27\u0E08\u0E23\u0E34\u0E07! \u0E04\u0E14\u0E35\u0E08\u0E36\u0E07\u0E15\u0E49\u0E2D\u0E07\u0E14\u0E33\u0E40\u0E19\u0E34\u0E19\u0E15\u0E48\u0E2D\u0E44\u0E1B\u0E43\u0E19\u0E04\u0E37\u0E19\u0E16\u0E31\u0E14\u0E44\u0E1B"
  },
  {
    clipId: "dm_gameover_good",
    gameId: "dying-message",
    text: "\u0E02\u0E2D\u0E41\u0E2A\u0E14\u0E07\u0E04\u0E27\u0E32\u0E21\u0E22\u0E34\u0E19\u0E14\u0E35\u0E14\u0E49\u0E27\u0E22! \u0E0A\u0E32\u0E27\u0E1A\u0E49\u0E32\u0E19\u0E41\u0E25\u0E30\u0E2A\u0E32\u0E22\u0E2A\u0E37\u0E1A\u0E08\u0E31\u0E1A\u0E15\u0E31\u0E27\u0E06\u0E32\u0E15\u0E01\u0E23\u0E44\u0E14\u0E49\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08 \u0E1D\u0E48\u0E32\u0E22\u0E04\u0E19\u0E14\u0E35\u0E40\u0E1B\u0E47\u0E19\u0E1D\u0E48\u0E32\u0E22\u0E0A\u0E19\u0E30!"
  },
  {
    clipId: "dm_gameover_evil",
    gameId: "dying-message",
    text: "\u0E04\u0E14\u0E35\u0E1B\u0E34\u0E14\u0E44\u0E21\u0E48\u0E25\u0E07! \u0E06\u0E32\u0E15\u0E01\u0E23\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E15\u0E1A\u0E15\u0E32\u0E0A\u0E32\u0E27\u0E1A\u0E49\u0E32\u0E19\u0E44\u0E14\u0E49\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08 \u0E1D\u0E48\u0E32\u0E22\u0E06\u0E32\u0E15\u0E01\u0E23\u0E40\u0E1B\u0E47\u0E19\u0E1D\u0E48\u0E32\u0E22\u0E0A\u0E19\u0E30!"
  },
  // ============================================================================
  // 2. CHEESE THIEF (หนูขโมยชีส) — 17 Clips
  // ============================================================================
  {
    clipId: "ct_test",
    gameId: "cheese-thief",
    text: "\u0E17\u0E14\u0E2A\u0E2D\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07 Game Master... \u0E2B\u0E19\u0E39\u0E15\u0E35\u0E2B\u0E19\u0E36\u0E48\u0E07 \u0E25\u0E37\u0E21\u0E15\u0E32... \u0E2B\u0E19\u0E39\u0E15\u0E35\u0E2B\u0E19\u0E36\u0E48\u0E07 \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32"
  },
  {
    clipId: "ct_night_begins",
    gameId: "cheese-thief",
    text: "\u0E17\u0E38\u0E01\u0E04\u0E19\u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32 \u0E41\u0E25\u0E30\u0E40\u0E2D\u0E32\u0E21\u0E37\u0E2D\u0E27\u0E32\u0E07\u0E1A\u0E19\u0E42\u0E15\u0E4A\u0E30... \u0E04\u0E37\u0E19\u0E19\u0E35\u0E49\u0E0A\u0E35\u0E2A\u0E08\u0E30\u0E16\u0E39\u0E01\u0E02\u0E42\u0E21\u0E22\u0E2B\u0E23\u0E37\u0E2D\u0E44\u0E21\u0E48"
  },
  {
    clipId: "ct_wake_1",
    gameId: "cheese-thief",
    text: "\u0E2B\u0E19\u0E39\u0E15\u0E35\u0E2B\u0E19\u0E36\u0E48\u0E07 \u0E25\u0E37\u0E21\u0E15\u0E32... \u0E15\u0E23\u0E27\u0E08\u0E14\u0E39\u0E23\u0E2D\u0E1A\u0E15\u0E31\u0E27\u0E2B\u0E23\u0E37\u0E2D\u0E2A\u0E48\u0E2D\u0E07\u0E16\u0E49\u0E27\u0E22\u0E40\u0E15\u0E4B\u0E32"
  },
  {
    clipId: "ct_wake_2",
    gameId: "cheese-thief",
    text: "\u0E2B\u0E19\u0E39\u0E15\u0E35\u0E2A\u0E2D\u0E07 \u0E25\u0E37\u0E21\u0E15\u0E32... \u0E15\u0E23\u0E27\u0E08\u0E14\u0E39\u0E23\u0E2D\u0E1A\u0E15\u0E31\u0E27\u0E2B\u0E23\u0E37\u0E2D\u0E2A\u0E48\u0E2D\u0E07\u0E16\u0E49\u0E27\u0E22\u0E40\u0E15\u0E4B\u0E32"
  },
  {
    clipId: "ct_wake_3",
    gameId: "cheese-thief",
    text: "\u0E2B\u0E19\u0E39\u0E15\u0E35\u0E2A\u0E32\u0E21 \u0E25\u0E37\u0E21\u0E15\u0E32... \u0E15\u0E23\u0E27\u0E08\u0E14\u0E39\u0E23\u0E2D\u0E1A\u0E15\u0E31\u0E27\u0E2B\u0E23\u0E37\u0E2D\u0E2A\u0E48\u0E2D\u0E07\u0E16\u0E49\u0E27\u0E22\u0E40\u0E15\u0E4B\u0E32"
  },
  {
    clipId: "ct_wake_4",
    gameId: "cheese-thief",
    text: "\u0E2B\u0E19\u0E39\u0E15\u0E35\u0E2A\u0E35\u0E48 \u0E25\u0E37\u0E21\u0E15\u0E32... \u0E15\u0E23\u0E27\u0E08\u0E14\u0E39\u0E23\u0E2D\u0E1A\u0E15\u0E31\u0E27\u0E2B\u0E23\u0E37\u0E2D\u0E2A\u0E48\u0E2D\u0E07\u0E16\u0E49\u0E27\u0E22\u0E40\u0E15\u0E4B\u0E32"
  },
  {
    clipId: "ct_wake_5",
    gameId: "cheese-thief",
    text: "\u0E2B\u0E19\u0E39\u0E15\u0E35\u0E2B\u0E49\u0E32 \u0E25\u0E37\u0E21\u0E15\u0E32... \u0E15\u0E23\u0E27\u0E08\u0E14\u0E39\u0E23\u0E2D\u0E1A\u0E15\u0E31\u0E27\u0E2B\u0E23\u0E37\u0E2D\u0E2A\u0E48\u0E2D\u0E07\u0E16\u0E49\u0E27\u0E22\u0E40\u0E15\u0E4B\u0E32"
  },
  {
    clipId: "ct_wake_6",
    gameId: "cheese-thief",
    text: "\u0E2B\u0E19\u0E39\u0E15\u0E35\u0E2B\u0E01 \u0E25\u0E37\u0E21\u0E15\u0E32... \u0E15\u0E23\u0E27\u0E08\u0E14\u0E39\u0E23\u0E2D\u0E1A\u0E15\u0E31\u0E27\u0E2B\u0E23\u0E37\u0E2D\u0E2A\u0E48\u0E2D\u0E07\u0E16\u0E49\u0E27\u0E22\u0E40\u0E15\u0E4B\u0E32"
  },
  {
    clipId: "ct_sleep_1",
    gameId: "cheese-thief",
    text: "\u0E2B\u0E19\u0E39\u0E15\u0E35\u0E2B\u0E19\u0E36\u0E48\u0E07 \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32"
  },
  {
    clipId: "ct_sleep_2",
    gameId: "cheese-thief",
    text: "\u0E2B\u0E19\u0E39\u0E15\u0E35\u0E2A\u0E2D\u0E07 \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32"
  },
  {
    clipId: "ct_sleep_3",
    gameId: "cheese-thief",
    text: "\u0E2B\u0E19\u0E39\u0E15\u0E35\u0E2A\u0E32\u0E21 \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32"
  },
  {
    clipId: "ct_sleep_4",
    gameId: "cheese-thief",
    text: "\u0E2B\u0E19\u0E39\u0E15\u0E35\u0E2A\u0E35\u0E48 \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32"
  },
  {
    clipId: "ct_sleep_5",
    gameId: "cheese-thief",
    text: "\u0E2B\u0E19\u0E39\u0E15\u0E35\u0E2B\u0E49\u0E32 \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32"
  },
  {
    clipId: "ct_sleep_6",
    gameId: "cheese-thief",
    text: "\u0E2B\u0E19\u0E39\u0E15\u0E35\u0E2B\u0E01 \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32"
  },
  {
    clipId: "ct_follower_select",
    gameId: "cheese-thief",
    text: "\u0E08\u0E2D\u0E21\u0E42\u0E08\u0E23\u0E0A\u0E35\u0E2A \u0E25\u0E37\u0E21\u0E15\u0E32\u0E02\u0E36\u0E49\u0E19\u0E21\u0E32\u0E41\u0E15\u0E30\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E25\u0E39\u0E01\u0E19\u0E49\u0E2D\u0E07... \u0E08\u0E2D\u0E21\u0E42\u0E08\u0E23\u0E0A\u0E35\u0E2A \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32"
  },
  {
    clipId: "ct_followers_meet",
    gameId: "cheese-thief",
    text: "\u0E25\u0E39\u0E01\u0E19\u0E49\u0E2D\u0E07\u0E17\u0E31\u0E49\u0E07\u0E2A\u0E2D\u0E07\u0E04\u0E19 \u0E25\u0E37\u0E21\u0E15\u0E32\u0E02\u0E36\u0E49\u0E19\u0E21\u0E32\u0E23\u0E39\u0E49\u0E08\u0E31\u0E01\u0E01\u0E31\u0E19... \u0E25\u0E39\u0E01\u0E19\u0E49\u0E2D\u0E07 \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32"
  },
  {
    clipId: "ct_morning_wake",
    gameId: "cheese-thief",
    text: "\u0E17\u0E38\u0E01\u0E04\u0E19\u0E25\u0E37\u0E21\u0E15\u0E32 \u0E15\u0E2D\u0E19\u0E19\u0E35\u0E49\u0E40\u0E0A\u0E49\u0E32\u0E41\u0E25\u0E49\u0E27! \u0E0A\u0E35\u0E2A\u0E01\u0E49\u0E2D\u0E19\u0E17\u0E2D\u0E07\u0E01\u0E25\u0E32\u0E07\u0E42\u0E15\u0E4A\u0E30\u0E2B\u0E32\u0E22\u0E44\u0E1B\u0E41\u0E25\u0E49\u0E27! \u0E40\u0E23\u0E34\u0E48\u0E21\u0E01\u0E32\u0E23\u0E16\u0E01\u0E40\u0E16\u0E35\u0E22\u0E07\u0E41\u0E25\u0E30\u0E08\u0E31\u0E1A\u0E15\u0E31\u0E27\u0E04\u0E19\u0E23\u0E49\u0E32\u0E22\u0E44\u0E14\u0E49"
  },
  // ============================================================================
  // 3. INSIDER (จอมบงการคำใบ้) — 9 Clips
  // ============================================================================
  {
    clipId: "ins_test",
    gameId: "insider",
    text: "\u0E17\u0E14\u0E2A\u0E2D\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07 Game Master \u0E40\u0E01\u0E21\u0E2D\u0E34\u0E19\u0E44\u0E0B\u0E40\u0E14\u0E2D\u0E23\u0E4C... \u0E08\u0E2D\u0E21\u0E1A\u0E07\u0E01\u0E32\u0E23 \u0E2D\u0E34\u0E19\u0E44\u0E0B\u0E40\u0E14\u0E2D\u0E23\u0E4C \u0E25\u0E37\u0E21\u0E15\u0E32\u0E14\u0E39\u0E04\u0E33\u0E28\u0E31\u0E1E\u0E17\u0E4C\u0E25\u0E31\u0E1A... \u0E2D\u0E34\u0E19\u0E44\u0E0B\u0E40\u0E14\u0E2D\u0E23\u0E4C \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32"
  },
  {
    clipId: "ins_master_check",
    gameId: "insider",
    text: "\u0E17\u0E38\u0E01\u0E04\u0E19\u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32... \u0E21\u0E32\u0E2A\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E25\u0E37\u0E21\u0E15\u0E32\u0E15\u0E23\u0E27\u0E08\u0E2A\u0E2D\u0E1A\u0E04\u0E33\u0E28\u0E31\u0E1E\u0E17\u0E4C\u0E25\u0E31\u0E1A\u0E1A\u0E19\u0E2B\u0E19\u0E49\u0E32\u0E08\u0E2D \u0E41\u0E25\u0E49\u0E27\u0E01\u0E14\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E40\u0E21\u0E37\u0E48\u0E2D\u0E1E\u0E23\u0E49\u0E2D\u0E21"
  },
  {
    clipId: "ins_master_close",
    gameId: "insider",
    text: "\u0E21\u0E32\u0E2A\u0E40\u0E15\u0E2D\u0E23\u0E4C \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32"
  },
  {
    clipId: "ins_insider_wake",
    gameId: "insider",
    text: "\u0E08\u0E2D\u0E21\u0E1A\u0E07\u0E01\u0E32\u0E23 \u0E2D\u0E34\u0E19\u0E44\u0E0B\u0E40\u0E14\u0E2D\u0E23\u0E4C \u0E25\u0E37\u0E21\u0E15\u0E32\u0E02\u0E36\u0E49\u0E19\u0E21\u0E32\u0E14\u0E39\u0E04\u0E33\u0E28\u0E31\u0E1E\u0E17\u0E4C\u0E25\u0E31\u0E1A\u0E1A\u0E19\u0E2B\u0E19\u0E49\u0E32\u0E08\u0E2D"
  },
  {
    clipId: "ins_insider_close",
    gameId: "insider",
    text: "\u0E2D\u0E34\u0E19\u0E44\u0E0B\u0E40\u0E14\u0E2D\u0E23\u0E4C \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32"
  },
  {
    clipId: "ins_quiz_start",
    gameId: "insider",
    text: "\u0E17\u0E38\u0E01\u0E04\u0E19\u0E25\u0E37\u0E21\u0E15\u0E32! \u0E40\u0E23\u0E34\u0E48\u0E21\u0E15\u0E31\u0E49\u0E07\u0E04\u0E33\u0E16\u0E32\u0E21 \u0E43\u0E0A\u0E48 \u0E2B\u0E23\u0E37\u0E2D \u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48 \u0E01\u0E31\u0E1A\u0E21\u0E32\u0E2A\u0E40\u0E15\u0E2D\u0E23\u0E4C \u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E17\u0E32\u0E22\u0E04\u0E33\u0E28\u0E31\u0E1E\u0E17\u0E4C\u0E25\u0E31\u0E1A\u0E43\u0E2B\u0E49\u0E17\u0E31\u0E19\u0E40\u0E27\u0E25\u0E32\u0E44\u0E14\u0E49\u0E40\u0E25\u0E22"
  },
  {
    clipId: "ins_word_guessed",
    gameId: "insider",
    text: "\u0E21\u0E35\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E17\u0E32\u0E22\u0E04\u0E33\u0E28\u0E31\u0E1E\u0E17\u0E4C\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07\u0E41\u0E25\u0E49\u0E27! \u0E1E\u0E25\u0E34\u0E01\u0E01\u0E25\u0E31\u0E1A\u0E19\u0E32\u0E2C\u0E34\u0E01\u0E32\u0E17\u0E23\u0E32\u0E22 \u0E40\u0E23\u0E34\u0E48\u0E21\u0E16\u0E01\u0E40\u0E16\u0E35\u0E22\u0E07\u0E41\u0E25\u0E30\u0E42\u0E2B\u0E27\u0E15\u0E02\u0E31\u0E49\u0E19\u0E17\u0E35\u0E48\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E27\u0E48\u0E32 \u0E1C\u0E39\u0E49\u0E17\u0E35\u0E48\u0E17\u0E32\u0E22\u0E04\u0E33\u0E16\u0E39\u0E01 \u0E43\u0E0A\u0E48 \u0E2D\u0E34\u0E19\u0E44\u0E0B\u0E40\u0E14\u0E2D\u0E23\u0E4C \u0E2B\u0E23\u0E37\u0E2D\u0E44\u0E21\u0E48"
  },
  {
    clipId: "ins_general_vote",
    gameId: "insider",
    text: "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E02\u0E49\u0E32\u0E07\u0E21\u0E32\u0E01\u0E40\u0E0A\u0E37\u0E48\u0E2D\u0E27\u0E48\u0E32\u0E04\u0E19\u0E17\u0E32\u0E22\u0E16\u0E39\u0E01\u0E40\u0E1B\u0E47\u0E19\u0E1E\u0E25\u0E40\u0E21\u0E37\u0E2D\u0E07\u0E14\u0E35! \u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E01\u0E32\u0E23\u0E42\u0E2B\u0E27\u0E15\u0E02\u0E31\u0E49\u0E19\u0E17\u0E35\u0E48\u0E2A\u0E2D\u0E07 \u0E0A\u0E35\u0E49\u0E15\u0E31\u0E27\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E17\u0E35\u0E48\u0E04\u0E38\u0E13\u0E2A\u0E07\u0E2A\u0E31\u0E22\u0E27\u0E48\u0E32\u0E40\u0E1B\u0E47\u0E19 \u0E2D\u0E34\u0E19\u0E44\u0E0B\u0E40\u0E14\u0E2D\u0E23\u0E4C \u0E15\u0E31\u0E27\u0E08\u0E23\u0E34\u0E07"
  },
  {
    clipId: "ins_timeout_loss",
    gameId: "insider",
    text: "\u0E2B\u0E21\u0E14\u0E40\u0E27\u0E25\u0E32\u0E17\u0E32\u0E22\u0E04\u0E33\u0E28\u0E31\u0E1E\u0E17\u0E4C! \u0E44\u0E21\u0E48\u0E21\u0E35\u0E43\u0E04\u0E23\u0E17\u0E32\u0E22\u0E04\u0E33\u0E25\u0E31\u0E1A\u0E17\u0E31\u0E19\u0E40\u0E27\u0E25\u0E32 \u0E17\u0E38\u0E01\u0E04\u0E19\u0E1E\u0E48\u0E32\u0E22\u0E41\u0E1E\u0E49\u0E23\u0E48\u0E27\u0E21\u0E01\u0E31\u0E19\u0E43\u0E19\u0E23\u0E2D\u0E1A\u0E19\u0E35\u0E49"
  },
  // ============================================================================
  // 4. AVALON (ศึกอัศวินโต๊ะกลม) — 12 Clips
  // ============================================================================
  {
    clipId: "av_test",
    gameId: "avalon",
    text: "\u0E17\u0E14\u0E2A\u0E2D\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E1C\u0E39\u0E49\u0E14\u0E33\u0E40\u0E19\u0E34\u0E19\u0E40\u0E01\u0E21 \u0E28\u0E36\u0E01\u0E2D\u0E31\u0E28\u0E27\u0E34\u0E19\u0E42\u0E15\u0E4A\u0E30\u0E01\u0E25\u0E21 \u0E2D\u0E27\u0E32\u0E25\u0E2D\u0E19... \u0E40\u0E21\u0E2D\u0E23\u0E4C\u0E25\u0E34\u0E19 \u0E25\u0E37\u0E21\u0E15\u0E32\u0E14\u0E39\u0E04\u0E19\u0E23\u0E49\u0E32\u0E22... \u0E40\u0E21\u0E2D\u0E23\u0E4C\u0E25\u0E34\u0E19 \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32"
  },
  {
    clipId: "av_role_deal",
    gameId: "avalon",
    text: "\u0E41\u0E08\u0E01\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E1A\u0E17\u0E1A\u0E32\u0E17\u0E2D\u0E31\u0E28\u0E27\u0E34\u0E19\u0E42\u0E15\u0E4A\u0E30\u0E01\u0E25\u0E21\u0E40\u0E23\u0E35\u0E22\u0E1A\u0E23\u0E49\u0E2D\u0E22\u0E41\u0E25\u0E49\u0E27... \u0E01\u0E23\u0E38\u0E13\u0E32\u0E41\u0E15\u0E30\u0E40\u0E1B\u0E34\u0E14\u0E14\u0E39\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E1A\u0E17\u0E1A\u0E32\u0E17\u0E41\u0E25\u0E30\u0E19\u0E34\u0E21\u0E34\u0E15\u0E04\u0E27\u0E32\u0E21\u0E25\u0E31\u0E1A\u0E1A\u0E19\u0E2B\u0E19\u0E49\u0E32\u0E08\u0E2D\u0E02\u0E2D\u0E07\u0E17\u0E48\u0E32\u0E19"
  },
  {
    clipId: "av_night_script",
    gameId: "avalon",
    text: "\u0E17\u0E38\u0E01\u0E04\u0E19\u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32 \u0E41\u0E25\u0E30\u0E01\u0E33\u0E21\u0E37\u0E2D\u0E27\u0E32\u0E07\u0E44\u0E27\u0E49\u0E02\u0E49\u0E32\u0E07\u0E2B\u0E19\u0E49\u0E32... \u0E2A\u0E21\u0E38\u0E19\u0E02\u0E2D\u0E07\u0E21\u0E2D\u0E23\u0E4C\u0E40\u0E14\u0E23\u0E14 \u0E25\u0E37\u0E21\u0E15\u0E32\u0E02\u0E36\u0E49\u0E19\u0E21\u0E32\u0E21\u0E2D\u0E07\u0E2B\u0E19\u0E49\u0E32\u0E1E\u0E27\u0E01\u0E40\u0E14\u0E35\u0E22\u0E27\u0E01\u0E31\u0E19... \u0E2A\u0E21\u0E38\u0E19\u0E21\u0E2D\u0E23\u0E4C\u0E40\u0E14\u0E23\u0E14 \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32 \u0E41\u0E25\u0E30\u0E0A\u0E39\u0E19\u0E34\u0E49\u0E27\u0E42\u0E1B\u0E49\u0E07\u0E02\u0E36\u0E49\u0E19... \u0E40\u0E21\u0E2D\u0E23\u0E4C\u0E25\u0E34\u0E19 \u0E25\u0E37\u0E21\u0E15\u0E32\u0E14\u0E39\u0E04\u0E19\u0E23\u0E49\u0E32\u0E22\u0E17\u0E35\u0E48\u0E0A\u0E39\u0E19\u0E34\u0E49\u0E27\u0E42\u0E1B\u0E49\u0E07\u0E2D\u0E22\u0E39\u0E48... \u0E40\u0E21\u0E2D\u0E23\u0E4C\u0E25\u0E34\u0E19 \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32 \u0E41\u0E25\u0E30\u0E17\u0E38\u0E01\u0E04\u0E19\u0E40\u0E01\u0E47\u0E1A\u0E19\u0E34\u0E49\u0E27\u0E42\u0E1B\u0E49\u0E07\u0E25\u0E07... \u0E40\u0E1E\u0E2D\u0E23\u0E4C\u0E0B\u0E34\u0E27\u0E32\u0E25 \u0E25\u0E37\u0E21\u0E15\u0E32\u0E14\u0E39\u0E40\u0E21\u0E2D\u0E23\u0E4C\u0E25\u0E34\u0E19\u0E41\u0E25\u0E30\u0E21\u0E2D\u0E23\u0E4C\u0E01\u0E32\u0E19\u0E48\u0E32... \u0E40\u0E1E\u0E2D\u0E23\u0E4C\u0E0B\u0E34\u0E27\u0E32\u0E25 \u0E2B\u0E25\u0E31\u0E1A\u0E15\u0E32... \u0E17\u0E38\u0E01\u0E04\u0E19\u0E25\u0E37\u0E21\u0E15\u0E32\u0E44\u0E14\u0E49 \u0E40\u0E23\u0E34\u0E48\u0E21\u0E20\u0E32\u0E23\u0E01\u0E34\u0E08\u0E2D\u0E31\u0E28\u0E27\u0E34\u0E19\u0E42\u0E15\u0E4A\u0E30\u0E01\u0E25\u0E21!"
  },
  {
    clipId: "av_team_select",
    gameId: "avalon",
    text: "\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E02\u0E31\u0E49\u0E19\u0E15\u0E2D\u0E19\u0E08\u0E31\u0E14\u0E17\u0E35\u0E21\u0E20\u0E32\u0E23\u0E01\u0E34\u0E08 \u0E02\u0E2D\u0E43\u0E2B\u0E49\u0E2B\u0E31\u0E27\u0E2B\u0E19\u0E49\u0E32\u0E17\u0E35\u0E21\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E2D\u0E31\u0E28\u0E27\u0E34\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E2D\u0E2D\u0E01\u0E17\u0E33\u0E20\u0E32\u0E23\u0E01\u0E34\u0E08"
  },
  {
    clipId: "av_team_vote",
    gameId: "avalon",
    text: "\u0E2B\u0E31\u0E27\u0E2B\u0E19\u0E49\u0E32\u0E17\u0E35\u0E21\u0E40\u0E2A\u0E19\u0E2D\u0E23\u0E32\u0E22\u0E0A\u0E37\u0E48\u0E2D\u0E04\u0E23\u0E1A\u0E41\u0E25\u0E49\u0E27... \u0E02\u0E2D\u0E43\u0E2B\u0E49\u0E2D\u0E31\u0E28\u0E27\u0E34\u0E19\u0E17\u0E38\u0E01\u0E04\u0E19\u0E25\u0E07\u0E21\u0E15\u0E34\u0E27\u0E48\u0E32 \u0E2D\u0E19\u0E38\u0E21\u0E31\u0E15\u0E34 \u0E2B\u0E23\u0E37\u0E2D \u0E04\u0E31\u0E14\u0E04\u0E49\u0E32\u0E19 \u0E17\u0E35\u0E21\u0E20\u0E32\u0E23\u0E01\u0E34\u0E08\u0E19\u0E35\u0E49"
  },
  {
    clipId: "av_quest_vote",
    gameId: "avalon",
    text: "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E02\u0E49\u0E32\u0E07\u0E21\u0E32\u0E01\u0E2D\u0E19\u0E38\u0E21\u0E31\u0E15\u0E34\u0E17\u0E35\u0E21! \u0E02\u0E2D\u0E43\u0E2B\u0E49\u0E2D\u0E31\u0E28\u0E27\u0E34\u0E19\u0E43\u0E19\u0E17\u0E35\u0E21\u0E20\u0E32\u0E23\u0E01\u0E34\u0E08 \u0E01\u0E14\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E2A\u0E48\u0E07\u0E1C\u0E25\u0E20\u0E32\u0E23\u0E01\u0E34\u0E08 \u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08 \u0E2B\u0E23\u0E37\u0E2D \u0E25\u0E49\u0E21\u0E40\u0E2B\u0E25\u0E27 \u0E2D\u0E22\u0E48\u0E32\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E04\u0E27\u0E32\u0E21\u0E25\u0E31\u0E1A"
  },
  {
    clipId: "av_quest_pass",
    gameId: "avalon",
    text: "\u0E1C\u0E25\u0E01\u0E32\u0E23\u0E15\u0E31\u0E14\u0E2A\u0E34\u0E19\u0E20\u0E32\u0E23\u0E01\u0E34\u0E08... \u0E20\u0E32\u0E23\u0E01\u0E34\u0E08\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08! \u0E1D\u0E48\u0E32\u0E22\u0E04\u0E27\u0E32\u0E21\u0E14\u0E35\u0E44\u0E14\u0E49\u0E04\u0E30\u0E41\u0E19\u0E19\u0E20\u0E32\u0E23\u0E01\u0E34\u0E08\u0E19\u0E35\u0E49"
  },
  {
    clipId: "av_quest_fail",
    gameId: "avalon",
    text: "\u0E1C\u0E25\u0E01\u0E32\u0E23\u0E15\u0E31\u0E14\u0E2A\u0E34\u0E19\u0E20\u0E32\u0E23\u0E01\u0E34\u0E08... \u0E20\u0E32\u0E23\u0E01\u0E34\u0E08\u0E25\u0E49\u0E21\u0E40\u0E2B\u0E25\u0E27! \u0E1D\u0E48\u0E32\u0E22\u0E04\u0E27\u0E32\u0E21\u0E0A\u0E31\u0E48\u0E27\u0E44\u0E14\u0E49\u0E04\u0E30\u0E41\u0E19\u0E19\u0E20\u0E32\u0E23\u0E01\u0E34\u0E08\u0E19\u0E35\u0E49"
  },
  {
    clipId: "av_assassination",
    gameId: "avalon",
    text: "\u0E1D\u0E48\u0E32\u0E22\u0E2D\u0E31\u0E28\u0E27\u0E34\u0E19\u0E17\u0E33\u0E20\u0E32\u0E23\u0E01\u0E34\u0E08\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08\u0E04\u0E23\u0E1A\u0E2A\u0E32\u0E21\u0E04\u0E23\u0E31\u0E49\u0E07! \u0E41\u0E15\u0E48\u0E21\u0E37\u0E2D\u0E2A\u0E31\u0E07\u0E2B\u0E32\u0E23\u0E44\u0E14\u0E49\u0E23\u0E31\u0E1A\u0E42\u0E2D\u0E01\u0E32\u0E2A\u0E2A\u0E38\u0E14\u0E17\u0E49\u0E32\u0E22\u0E43\u0E19\u0E01\u0E32\u0E23\u0E40\u0E1B\u0E34\u0E14\u0E40\u0E1C\u0E22\u0E15\u0E31\u0E27\u0E41\u0E25\u0E30\u0E0A\u0E35\u0E49\u0E40\u0E1B\u0E49\u0E32\u0E2A\u0E31\u0E07\u0E2B\u0E32\u0E23 \u0E40\u0E21\u0E2D\u0E23\u0E4C\u0E25\u0E34\u0E19"
  },
  {
    clipId: "av_gameover_good",
    gameId: "avalon",
    text: "\u0E08\u0E1A\u0E40\u0E01\u0E21! \u0E21\u0E37\u0E2D\u0E2A\u0E31\u0E07\u0E2B\u0E32\u0E23\u0E17\u0E32\u0E22\u0E15\u0E31\u0E27\u0E40\u0E21\u0E2D\u0E23\u0E4C\u0E25\u0E34\u0E19\u0E1C\u0E34\u0E14 \u0E1D\u0E48\u0E32\u0E22\u0E2D\u0E31\u0E28\u0E27\u0E34\u0E19\u0E41\u0E2B\u0E48\u0E07\u0E04\u0E27\u0E32\u0E21\u0E14\u0E35\u0E44\u0E14\u0E49\u0E23\u0E31\u0E1A\u0E0A\u0E31\u0E22\u0E0A\u0E19\u0E30\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E2A\u0E21\u0E1A\u0E39\u0E23\u0E13\u0E4C!"
  },
  {
    clipId: "av_gameover_evil_assassin",
    gameId: "avalon",
    text: "\u0E08\u0E1A\u0E40\u0E01\u0E21! \u0E21\u0E37\u0E2D\u0E2A\u0E31\u0E07\u0E2B\u0E32\u0E23\u0E25\u0E2D\u0E1A\u0E2A\u0E31\u0E07\u0E2B\u0E32\u0E23\u0E40\u0E21\u0E2D\u0E23\u0E4C\u0E25\u0E34\u0E19\u0E44\u0E14\u0E49\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07 \u0E1D\u0E48\u0E32\u0E22\u0E2A\u0E21\u0E38\u0E19\u0E21\u0E2D\u0E23\u0E4C\u0E40\u0E14\u0E23\u0E14\u0E1E\u0E25\u0E34\u0E01\u0E01\u0E25\u0E31\u0E1A\u0E21\u0E32\u0E0A\u0E19\u0E30!"
  },
  {
    clipId: "av_gameover_evil_quests",
    gameId: "avalon",
    text: "\u0E08\u0E1A\u0E40\u0E01\u0E21! \u0E20\u0E32\u0E23\u0E01\u0E34\u0E08\u0E25\u0E49\u0E21\u0E40\u0E2B\u0E25\u0E27\u0E04\u0E23\u0E1A\u0E2A\u0E32\u0E21\u0E04\u0E23\u0E31\u0E49\u0E07 \u0E1D\u0E48\u0E32\u0E22\u0E2A\u0E21\u0E38\u0E19\u0E21\u0E2D\u0E23\u0E4C\u0E40\u0E14\u0E23\u0E14\u0E41\u0E2B\u0E48\u0E07\u0E04\u0E27\u0E32\u0E21\u0E21\u0E37\u0E14\u0E40\u0E1B\u0E47\u0E19\u0E1D\u0E48\u0E32\u0E22\u0E0A\u0E19\u0E30!"
  },
  // ============================================================================
  // 5. UNDERCOVER (สายลับสลับคำ) — 9 Clips
  // ============================================================================
  {
    clipId: "uc_test",
    gameId: "undercover",
    text: "\u0E17\u0E14\u0E2A\u0E2D\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07 Game Master \u0E40\u0E01\u0E21\u0E2A\u0E32\u0E22\u0E25\u0E31\u0E1A\u0E2A\u0E25\u0E31\u0E1A\u0E04\u0E33... \u0E16\u0E36\u0E07\u0E15\u0E32\u0E04\u0E38\u0E13\u0E1E\u0E39\u0E14\u0E1A\u0E2D\u0E01\u0E04\u0E33\u0E43\u0E1A\u0E49\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E1B\u0E23\u0E30\u0E42\u0E22\u0E04 \u0E41\u0E25\u0E49\u0E27\u0E23\u0E48\u0E27\u0E21\u0E01\u0E31\u0E19\u0E42\u0E2B\u0E27\u0E15\u0E2B\u0E32\u0E15\u0E31\u0E27\u0E2A\u0E32\u0E22\u0E25\u0E31\u0E1A"
  },
  {
    clipId: "uc_deal",
    gameId: "undercover",
    text: "\u0E40\u0E23\u0E34\u0E48\u0E21\u0E40\u0E01\u0E21\u0E2A\u0E32\u0E22\u0E25\u0E31\u0E1A\u0E2A\u0E25\u0E31\u0E1A\u0E04\u0E33... \u0E01\u0E23\u0E38\u0E13\u0E32\u0E41\u0E15\u0E30\u0E40\u0E1B\u0E34\u0E14\u0E14\u0E39\u0E04\u0E33\u0E25\u0E31\u0E1A\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07 \u0E41\u0E25\u0E49\u0E27\u0E01\u0E14\u0E0B\u0E48\u0E2D\u0E19\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E40\u0E21\u0E37\u0E48\u0E2D\u0E08\u0E33\u0E44\u0E14\u0E49\u0E41\u0E25\u0E49\u0E27"
  },
  {
    clipId: "uc_speaker_turn",
    gameId: "undercover",
    text: "\u0E16\u0E36\u0E07\u0E15\u0E32\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E04\u0E19\u0E15\u0E48\u0E2D\u0E44\u0E1B \u0E1E\u0E39\u0E14\u0E1A\u0E2D\u0E01\u0E04\u0E33\u0E43\u0E1A\u0E49\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E1B\u0E23\u0E30\u0E42\u0E22\u0E04"
  },
  {
    clipId: "uc_vote_phase",
    gameId: "undercover",
    text: "\u0E17\u0E38\u0E01\u0E04\u0E19\u0E1A\u0E2D\u0E01\u0E04\u0E33\u0E43\u0E1A\u0E49\u0E04\u0E23\u0E1A\u0E23\u0E2D\u0E1A\u0E41\u0E25\u0E49\u0E27! \u0E40\u0E23\u0E34\u0E48\u0E21\u0E16\u0E01\u0E40\u0E16\u0E35\u0E22\u0E07\u0E41\u0E25\u0E30\u0E01\u0E14\u0E42\u0E2B\u0E27\u0E15\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E17\u0E35\u0E48\u0E04\u0E38\u0E13\u0E2A\u0E07\u0E2A\u0E31\u0E22\u0E27\u0E48\u0E32\u0E40\u0E1B\u0E47\u0E19\u0E2A\u0E32\u0E22\u0E25\u0E31\u0E1A \u0E2B\u0E23\u0E37\u0E2D \u0E21\u0E34\u0E2A\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E44\u0E27\u0E17\u0E4C"
  },
  {
    clipId: "uc_round_verdict",
    gameId: "undercover",
    text: "\u0E1B\u0E23\u0E30\u0E01\u0E32\u0E28\u0E1C\u0E25\u0E01\u0E32\u0E23\u0E42\u0E2B\u0E27\u0E15\u0E1B\u0E23\u0E30\u0E08\u0E33\u0E23\u0E2D\u0E1A... \u0E41\u0E15\u0E48\u0E40\u0E01\u0E21\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E08\u0E1A \u0E40\u0E15\u0E23\u0E35\u0E22\u0E21\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E01\u0E32\u0E23\u0E43\u0E1A\u0E49\u0E04\u0E33\u0E23\u0E2D\u0E1A\u0E16\u0E31\u0E14\u0E44\u0E1B"
  },
  {
    clipId: "uc_mrwhite_chance",
    gameId: "undercover",
    text: "\u0E1C\u0E39\u0E49\u0E17\u0E35\u0E48\u0E16\u0E39\u0E01\u0E42\u0E2B\u0E27\u0E15\u0E2D\u0E2D\u0E01\u0E04\u0E37\u0E2D \u0E21\u0E34\u0E2A\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E44\u0E27\u0E17\u0E4C! \u0E21\u0E34\u0E2A\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E44\u0E27\u0E17\u0E4C\u0E44\u0E14\u0E49\u0E23\u0E31\u0E1A\u0E42\u0E2D\u0E01\u0E32\u0E2A\u0E2A\u0E38\u0E14\u0E17\u0E49\u0E32\u0E22\u0E43\u0E19\u0E01\u0E32\u0E23\u0E1E\u0E34\u0E21\u0E1E\u0E4C\u0E17\u0E32\u0E22\u0E04\u0E33\u0E25\u0E31\u0E1A\u0E02\u0E2D\u0E07\u0E1E\u0E25\u0E40\u0E21\u0E37\u0E2D\u0E07\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E02\u0E42\u0E21\u0E22\u0E0A\u0E31\u0E22\u0E0A\u0E19\u0E30"
  },
  {
    clipId: "uc_gameover_civilians",
    gameId: "undercover",
    text: "\u0E08\u0E1A\u0E40\u0E01\u0E21! \u0E1D\u0E48\u0E32\u0E22\u0E1E\u0E25\u0E40\u0E21\u0E37\u0E2D\u0E07\u0E14\u0E35\u0E40\u0E1B\u0E47\u0E19\u0E1D\u0E48\u0E32\u0E22\u0E0A\u0E19\u0E30!"
  },
  {
    clipId: "uc_gameover_mrwhite",
    gameId: "undercover",
    text: "\u0E08\u0E1A\u0E40\u0E01\u0E21! \u0E21\u0E34\u0E2A\u0E40\u0E15\u0E2D\u0E23\u0E4C\u0E44\u0E27\u0E17\u0E4C\u0E17\u0E32\u0E22\u0E04\u0E33\u0E25\u0E31\u0E1A\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07 \u0E41\u0E25\u0E30\u0E02\u0E42\u0E21\u0E22\u0E0A\u0E31\u0E22\u0E0A\u0E19\u0E30\u0E44\u0E1B\u0E04\u0E23\u0E2D\u0E07!"
  },
  {
    clipId: "uc_gameover_spy",
    gameId: "undercover",
    text: "\u0E08\u0E1A\u0E40\u0E01\u0E21! \u0E1D\u0E48\u0E32\u0E22\u0E2A\u0E32\u0E22\u0E25\u0E31\u0E1A\u0E41\u0E1D\u0E07\u0E15\u0E31\u0E27\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08\u0E41\u0E25\u0E30\u0E40\u0E1B\u0E47\u0E19\u0E1D\u0E48\u0E32\u0E22\u0E0A\u0E19\u0E30!"
  },
  // ============================================================================
  // 6. DETECTIVE CLUB (ชมรมนักสืบ) — 10 Clips
  // ============================================================================
  {
    clipId: "dc_test",
    gameId: "detective-club",
    text: "\u0E17\u0E14\u0E2A\u0E2D\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07 Game Master \u0E0A\u0E21\u0E23\u0E21\u0E19\u0E31\u0E01\u0E2A\u0E37\u0E1A... \u0E41\u0E2D\u0E1A\u0E14\u0E39\u0E2A\u0E21\u0E38\u0E14\u0E42\u0E19\u0E49\u0E15\u0E43\u0E19\u0E21\u0E37\u0E2D\u0E16\u0E37\u0E2D \u0E41\u0E25\u0E49\u0E27\u0E27\u0E32\u0E07\u0E44\u0E1E\u0E48\u0E23\u0E39\u0E1B\u0E20\u0E32\u0E1E\u0E08\u0E23\u0E34\u0E07\u0E2B\u0E07\u0E32\u0E22\u0E1A\u0E19\u0E42\u0E15\u0E4A\u0E30\u0E2B\u0E19\u0E49\u0E32\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07"
  },
  {
    clipId: "dc_word_entry",
    gameId: "detective-club",
    text: "\u0E40\u0E23\u0E34\u0E48\u0E21\u0E23\u0E2D\u0E1A\u0E2A\u0E37\u0E1A\u0E2A\u0E27\u0E19... \u0E02\u0E2D\u0E43\u0E2B\u0E49\u0E1C\u0E39\u0E49\u0E15\u0E31\u0E49\u0E07\u0E42\u0E08\u0E17\u0E22\u0E4C\u0E14\u0E39\u0E44\u0E1E\u0E48\u0E23\u0E39\u0E1B\u0E20\u0E32\u0E1E\u0E08\u0E23\u0E34\u0E07\u0E43\u0E19\u0E21\u0E37\u0E2D \u0E27\u0E32\u0E07\u0E44\u0E1E\u0E48\u0E43\u0E1A\u0E41\u0E23\u0E01\u0E2B\u0E07\u0E32\u0E22\u0E44\u0E27\u0E49\u0E01\u0E25\u0E32\u0E07\u0E42\u0E15\u0E4A\u0E30 \u0E41\u0E25\u0E49\u0E27\u0E1E\u0E34\u0E21\u0E1E\u0E4C\u0E04\u0E33\u0E28\u0E31\u0E1E\u0E17\u0E4C\u0E25\u0E31\u0E1A\u0E25\u0E07\u0E43\u0E19\u0E2A\u0E21\u0E38\u0E14\u0E42\u0E19\u0E49\u0E15\u0E1A\u0E19\u0E2B\u0E19\u0E49\u0E32\u0E08\u0E2D"
  },
  {
    clipId: "dc_card_round_1",
    gameId: "detective-club",
    text: "\u0E41\u0E08\u0E01\u0E2A\u0E21\u0E38\u0E14\u0E42\u0E19\u0E49\u0E15\u0E14\u0E34\u0E08\u0E34\u0E17\u0E31\u0E25\u0E40\u0E23\u0E35\u0E22\u0E1A\u0E23\u0E49\u0E2D\u0E22! \u0E01\u0E23\u0E38\u0E13\u0E32\u0E41\u0E2D\u0E1A\u0E40\u0E1B\u0E34\u0E14\u0E14\u0E39\u0E2A\u0E21\u0E38\u0E14\u0E42\u0E19\u0E49\u0E15\u0E1A\u0E19\u0E21\u0E37\u0E2D\u0E16\u0E37\u0E2D\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07 \u0E41\u0E25\u0E49\u0E27\u0E40\u0E23\u0E34\u0E48\u0E21\u0E27\u0E32\u0E07\u0E44\u0E1E\u0E48\u0E23\u0E39\u0E1B\u0E20\u0E32\u0E1E\u0E08\u0E23\u0E34\u0E07\u0E43\u0E1A\u0E17\u0E35\u0E48\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E2B\u0E07\u0E32\u0E22\u0E1A\u0E19\u0E42\u0E15\u0E4A\u0E30\u0E2B\u0E19\u0E49\u0E32\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07"
  },
  {
    clipId: "dc_card_round_2",
    gameId: "detective-club",
    text: "\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E23\u0E2D\u0E1A\u0E27\u0E32\u0E07\u0E44\u0E1E\u0E48\u0E23\u0E39\u0E1B\u0E20\u0E32\u0E1E\u0E08\u0E23\u0E34\u0E07\u0E43\u0E1A\u0E17\u0E35\u0E48\u0E2A\u0E2D\u0E07\u0E1A\u0E19\u0E42\u0E15\u0E4A\u0E30... \u0E40\u0E23\u0E34\u0E48\u0E21\u0E08\u0E32\u0E01\u0E1C\u0E39\u0E49\u0E15\u0E31\u0E49\u0E07\u0E42\u0E08\u0E17\u0E22\u0E4C \u0E40\u0E25\u0E37\u0E2D\u0E01\u0E27\u0E32\u0E07\u0E44\u0E1E\u0E48\u0E43\u0E1A\u0E17\u0E35\u0E48\u0E2A\u0E2D\u0E07\u0E2B\u0E07\u0E32\u0E22\u0E44\u0E27\u0E49\u0E04\u0E39\u0E48\u0E01\u0E31\u0E1A\u0E43\u0E1A\u0E41\u0E23\u0E01\u0E1A\u0E19\u0E42\u0E15\u0E4A\u0E30"
  },
  {
    clipId: "dc_player_card_turn",
    gameId: "detective-club",
    text: "\u0E15\u0E32\u0E15\u0E48\u0E2D\u0E44\u0E1B \u0E40\u0E0A\u0E34\u0E0D\u0E27\u0E32\u0E07\u0E44\u0E1E\u0E48\u0E23\u0E39\u0E1B\u0E20\u0E32\u0E1E\u0E08\u0E23\u0E34\u0E07\u0E2B\u0E07\u0E32\u0E22\u0E1A\u0E19\u0E42\u0E15\u0E4A\u0E30\u0E2B\u0E19\u0E49\u0E32\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07 \u0E41\u0E25\u0E49\u0E27\u0E01\u0E14\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E43\u0E19\u0E21\u0E37\u0E2D\u0E16\u0E37\u0E2D"
  },
  {
    clipId: "dc_discussion",
    gameId: "detective-club",
    text: "\u0E17\u0E38\u0E01\u0E04\u0E19\u0E27\u0E32\u0E07\u0E44\u0E1E\u0E48\u0E1A\u0E19\u0E42\u0E15\u0E4A\u0E30\u0E04\u0E23\u0E1A\u0E2A\u0E2D\u0E07\u0E43\u0E1A\u0E41\u0E25\u0E49\u0E27! \u0E02\u0E2D\u0E40\u0E0A\u0E34\u0E0D\u0E1C\u0E39\u0E49\u0E15\u0E31\u0E49\u0E07\u0E42\u0E08\u0E17\u0E22\u0E4C\u0E0A\u0E35\u0E49\u0E44\u0E1E\u0E48\u0E08\u0E23\u0E34\u0E07\u0E2A\u0E2D\u0E07\u0E43\u0E1A\u0E1A\u0E19\u0E42\u0E15\u0E4A\u0E30\u0E41\u0E25\u0E49\u0E27\u0E40\u0E25\u0E48\u0E32\u0E40\u0E2B\u0E15\u0E38\u0E1C\u0E25\u0E40\u0E1B\u0E47\u0E19\u0E04\u0E19\u0E41\u0E23\u0E01"
  },
  {
    clipId: "dc_speaker_turn",
    gameId: "detective-club",
    text: "\u0E40\u0E0A\u0E34\u0E0D\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E04\u0E19\u0E16\u0E31\u0E14\u0E44\u0E1B \u0E0A\u0E35\u0E49\u0E44\u0E1E\u0E48\u0E23\u0E39\u0E1B\u0E20\u0E32\u0E1E\u0E08\u0E23\u0E34\u0E07\u0E2A\u0E2D\u0E07\u0E43\u0E1A\u0E2B\u0E19\u0E49\u0E32\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07 \u0E41\u0E25\u0E49\u0E27\u0E2D\u0E18\u0E34\u0E1A\u0E32\u0E22\u0E27\u0E48\u0E32\u0E40\u0E0A\u0E37\u0E48\u0E2D\u0E21\u0E42\u0E22\u0E07\u0E01\u0E31\u0E1A\u0E04\u0E33\u0E28\u0E31\u0E1E\u0E17\u0E4C\u0E25\u0E31\u0E1A\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E44\u0E23"
  },
  {
    clipId: "dc_voting",
    gameId: "detective-club",
    text: "\u0E04\u0E23\u0E1A\u0E17\u0E38\u0E01\u0E04\u0E19\u0E41\u0E25\u0E49\u0E27! \u0E14\u0E39\u0E44\u0E1E\u0E48\u0E08\u0E23\u0E34\u0E07\u0E1A\u0E19\u0E42\u0E15\u0E4A\u0E30\u0E1B\u0E23\u0E30\u0E01\u0E2D\u0E1A\u0E01\u0E32\u0E23\u0E15\u0E31\u0E14\u0E2A\u0E34\u0E19\u0E43\u0E08 \u0E41\u0E25\u0E49\u0E27\u0E01\u0E14\u0E42\u0E2B\u0E27\u0E15\u0E43\u0E19\u0E21\u0E37\u0E2D\u0E16\u0E37\u0E2D\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13\u0E27\u0E48\u0E32 \u0E43\u0E04\u0E23\u0E04\u0E37\u0E2D\u0E1C\u0E39\u0E49\u0E2A\u0E21\u0E23\u0E39\u0E49\u0E23\u0E48\u0E27\u0E21\u0E04\u0E34\u0E14\u0E17\u0E35\u0E48\u0E41\u0E2D\u0E1A\u0E40\u0E19\u0E35\u0E22\u0E19\u0E27\u0E32\u0E07\u0E44\u0E1E\u0E48\u0E42\u0E14\u0E22\u0E44\u0E21\u0E48\u0E23\u0E39\u0E49\u0E04\u0E33\u0E25\u0E31\u0E1A"
  },
  {
    clipId: "dc_scoring_caught",
    gameId: "detective-club",
    text: "\u0E2A\u0E23\u0E38\u0E1B\u0E1C\u0E25\u0E01\u0E32\u0E23\u0E42\u0E2B\u0E27\u0E15! \u0E40\u0E2B\u0E25\u0E48\u0E32\u0E19\u0E31\u0E01\u0E2A\u0E37\u0E1A\u0E08\u0E31\u0E1A\u0E15\u0E31\u0E27\u0E1C\u0E39\u0E49\u0E2A\u0E21\u0E23\u0E39\u0E49\u0E23\u0E48\u0E27\u0E21\u0E04\u0E34\u0E14\u0E44\u0E14\u0E49\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08! \u0E01\u0E48\u0E2D\u0E19\u0E40\u0E23\u0E34\u0E48\u0E21\u0E23\u0E2D\u0E1A\u0E15\u0E48\u0E2D\u0E44\u0E1B \u0E2D\u0E22\u0E48\u0E32\u0E25\u0E37\u0E21\u0E40\u0E01\u0E47\u0E1A\u0E44\u0E1E\u0E48\u0E2A\u0E2D\u0E07\u0E43\u0E1A\u0E1A\u0E19\u0E42\u0E15\u0E4A\u0E30\u0E17\u0E34\u0E49\u0E07 \u0E41\u0E25\u0E30\u0E08\u0E31\u0E48\u0E27\u0E44\u0E1E\u0E48\u0E08\u0E23\u0E34\u0E07\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E43\u0E2B\u0E49\u0E04\u0E23\u0E1A\u0E2B\u0E01\u0E43\u0E1A\u0E43\u0E19\u0E21\u0E37\u0E2D"
  },
  {
    clipId: "dc_scoring_escaped",
    gameId: "detective-club",
    text: "\u0E2A\u0E23\u0E38\u0E1B\u0E1C\u0E25\u0E01\u0E32\u0E23\u0E42\u0E2B\u0E27\u0E15! \u0E1C\u0E39\u0E49\u0E2A\u0E21\u0E23\u0E39\u0E49\u0E23\u0E48\u0E27\u0E21\u0E04\u0E34\u0E14\u0E15\u0E1A\u0E15\u0E32\u0E40\u0E2B\u0E25\u0E48\u0E32\u0E19\u0E31\u0E01\u0E2A\u0E37\u0E1A\u0E41\u0E25\u0E30\u0E23\u0E2D\u0E14\u0E1E\u0E49\u0E19\u0E44\u0E1B\u0E44\u0E14\u0E49! \u0E01\u0E48\u0E2D\u0E19\u0E40\u0E23\u0E34\u0E48\u0E21\u0E23\u0E2D\u0E1A\u0E15\u0E48\u0E2D\u0E44\u0E1B \u0E2D\u0E22\u0E48\u0E32\u0E25\u0E37\u0E21\u0E40\u0E01\u0E47\u0E1A\u0E44\u0E1E\u0E48\u0E2A\u0E2D\u0E07\u0E43\u0E1A\u0E1A\u0E19\u0E42\u0E15\u0E4A\u0E30\u0E17\u0E34\u0E49\u0E07 \u0E41\u0E25\u0E30\u0E08\u0E31\u0E48\u0E27\u0E44\u0E1E\u0E48\u0E08\u0E23\u0E34\u0E07\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E43\u0E2B\u0E49\u0E04\u0E23\u0E1A\u0E2B\u0E01\u0E43\u0E1A\u0E43\u0E19\u0E21\u0E37\u0E2D"
  },
  // ============================================================================
  // 7. SABOTEUR 2 (ซาโบทัว ภาคเสริม) — 10 Clips
  // ============================================================================
  {
    clipId: "sab_test",
    gameId: "saboteur",
    text: "\u0E17\u0E14\u0E2A\u0E2D\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07 Game Master \u0E40\u0E01\u0E21\u0E0B\u0E32\u0E42\u0E1A\u0E17\u0E31\u0E27\u0E2A\u0E2D\u0E07! \u0E40\u0E15\u0E23\u0E35\u0E22\u0E21\u0E2D\u0E35\u0E40\u0E15\u0E49\u0E2D\u0E41\u0E25\u0E30\u0E15\u0E30\u0E40\u0E01\u0E35\u0E22\u0E07\u0E43\u0E2B\u0E49\u0E1E\u0E23\u0E49\u0E2D\u0E21 \u0E20\u0E32\u0E23\u0E01\u0E34\u0E08\u0E02\u0E38\u0E14\u0E17\u0E2D\u0E07\u0E43\u0E15\u0E49\u0E40\u0E2B\u0E21\u0E37\u0E2D\u0E07\u0E01\u0E33\u0E25\u0E31\u0E07\u0E08\u0E30\u0E40\u0E23\u0E34\u0E48\u0E21\u0E02\u0E36\u0E49\u0E19"
  },
  {
    clipId: "sab_role_deal",
    gameId: "saboteur",
    text: "\u0E41\u0E08\u0E01\u0E1A\u0E17\u0E1A\u0E32\u0E17\u0E25\u0E31\u0E1A\u0E41\u0E25\u0E30\u0E44\u0E1E\u0E48\u0E40\u0E23\u0E34\u0E48\u0E21\u0E15\u0E49\u0E19\u0E40\u0E23\u0E35\u0E22\u0E1A\u0E23\u0E49\u0E2D\u0E22 \u0E01\u0E14\u0E04\u0E49\u0E32\u0E07\u0E17\u0E35\u0E48\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E1A\u0E17\u0E1A\u0E32\u0E17\u0E1A\u0E19\u0E21\u0E37\u0E2D\u0E16\u0E37\u0E2D\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E41\u0E2D\u0E1A\u0E14\u0E39\u0E1D\u0E48\u0E32\u0E22\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13 \u0E41\u0E25\u0E49\u0E27\u0E01\u0E14\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E40\u0E23\u0E34\u0E48\u0E21\u0E02\u0E38\u0E14\u0E40\u0E2B\u0E21\u0E37\u0E2D\u0E07"
  },
  {
    clipId: "sab_playing_start",
    gameId: "saboteur",
    text: "\u0E40\u0E1B\u0E34\u0E14\u0E40\u0E2B\u0E21\u0E37\u0E2D\u0E07\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E41\u0E25\u0E49\u0E27! \u0E1C\u0E25\u0E31\u0E14\u0E01\u0E31\u0E19\u0E27\u0E32\u0E07\u0E2D\u0E38\u0E42\u0E21\u0E07\u0E04\u0E4C\u0E2B\u0E23\u0E37\u0E2D\u0E43\u0E0A\u0E49\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E41\u0E2D\u0E47\u0E01\u0E0A\u0E31\u0E19 \u0E23\u0E30\u0E27\u0E31\u0E07\u0E1C\u0E39\u0E49\u0E01\u0E48\u0E2D\u0E27\u0E34\u0E19\u0E32\u0E28\u0E01\u0E23\u0E23\u0E21\u0E41\u0E25\u0E30\u0E1B\u0E23\u0E30\u0E15\u0E39\u0E15\u0E48\u0E32\u0E07\u0E2A\u0E35\u0E43\u0E2B\u0E49\u0E14\u0E35!"
  },
  {
    clipId: "sab_goal_stone",
    gameId: "saboteur",
    text: "\u0E40\u0E1B\u0E34\u0E14\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E40\u0E1B\u0E49\u0E32\u0E2B\u0E21\u0E32\u0E22\u0E41\u0E25\u0E49\u0E27... \u0E41\u0E15\u0E48\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E35\u0E22\u0E07\u0E01\u0E49\u0E2D\u0E19\u0E2B\u0E34\u0E19\u0E40\u0E1B\u0E25\u0E48\u0E32! \u0E02\u0E38\u0E21\u0E17\u0E2D\u0E07\u0E22\u0E31\u0E07\u0E0B\u0E48\u0E2D\u0E19\u0E2D\u0E22\u0E39\u0E48\u0E17\u0E35\u0E48\u0E2D\u0E37\u0E48\u0E19 \u0E02\u0E38\u0E14\u0E15\u0E48\u0E2D\u0E44\u0E1B!"
  },
  {
    clipId: "sab_goal_gold",
    gameId: "saboteur",
    text: "\u0E02\u0E38\u0E14\u0E1E\u0E1A\u0E02\u0E38\u0E21\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E41\u0E25\u0E49\u0E27! \u0E08\u0E1A\u0E23\u0E2D\u0E1A\u0E01\u0E32\u0E23\u0E02\u0E38\u0E14\u0E40\u0E2B\u0E21\u0E37\u0E2D\u0E07 \u0E21\u0E32\u0E40\u0E1B\u0E34\u0E14\u0E40\u0E1C\u0E22\u0E1A\u0E17\u0E1A\u0E32\u0E17\u0E17\u0E38\u0E01\u0E04\u0E19\u0E41\u0E25\u0E30\u0E41\u0E1A\u0E48\u0E07\u0E01\u0E49\u0E2D\u0E19\u0E17\u0E2D\u0E07\u0E01\u0E31\u0E19\u0E40\u0E25\u0E22!"
  },
  {
    clipId: "sab_rockfall",
    gameId: "saboteur",
    text: "\u0E23\u0E30\u0E27\u0E31\u0E07\u0E2B\u0E34\u0E19\u0E16\u0E25\u0E48\u0E21! \u0E21\u0E35\u0E04\u0E19\u0E23\u0E30\u0E40\u0E1A\u0E34\u0E14\u0E17\u0E33\u0E25\u0E32\u0E22\u0E2D\u0E38\u0E42\u0E21\u0E07\u0E04\u0E4C\u0E1A\u0E19\u0E01\u0E23\u0E30\u0E14\u0E32\u0E19\u0E40\u0E2B\u0E21\u0E37\u0E2D\u0E07\u0E41\u0E25\u0E49\u0E27!"
  },
  {
    clipId: "sab_sabotage",
    gameId: "saboteur",
    text: "\u0E2D\u0E38\u0E1B\u0E01\u0E23\u0E13\u0E4C\u0E02\u0E38\u0E14\u0E40\u0E2B\u0E21\u0E37\u0E2D\u0E07\u0E16\u0E39\u0E01\u0E17\u0E33\u0E25\u0E32\u0E22! \u0E1C\u0E39\u0E49\u0E17\u0E35\u0E48\u0E2D\u0E38\u0E1B\u0E01\u0E23\u0E13\u0E4C\u0E1E\u0E31\u0E07\u0E08\u0E30\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E27\u0E32\u0E07\u0E2D\u0E38\u0E42\u0E21\u0E07\u0E04\u0E4C\u0E44\u0E14\u0E49\u0E08\u0E19\u0E01\u0E27\u0E48\u0E32\u0E08\u0E30\u0E0B\u0E48\u0E2D\u0E21\u0E41\u0E0B\u0E21"
  },
  {
    clipId: "sab_jail",
    gameId: "saboteur",
    text: "\u0E15\u0E34\u0E14\u0E01\u0E31\u0E1A\u0E14\u0E31\u0E01\u0E40\u0E02\u0E49\u0E32\u0E01\u0E23\u0E07\u0E02\u0E31\u0E07! \u0E2B\u0E32\u0E01\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E1B\u0E25\u0E14\u0E1B\u0E25\u0E48\u0E2D\u0E22\u0E01\u0E48\u0E2D\u0E19\u0E08\u0E1A\u0E23\u0E2D\u0E1A\u0E08\u0E30\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49\u0E23\u0E31\u0E1A\u0E2A\u0E48\u0E27\u0E19\u0E41\u0E1A\u0E48\u0E07\u0E01\u0E49\u0E2D\u0E19\u0E17\u0E2D\u0E07!"
  },
  {
    clipId: "sab_round_saboteurs_win",
    gameId: "saboteur",
    text: "\u0E44\u0E1E\u0E48\u0E2B\u0E21\u0E14\u0E01\u0E2D\u0E07\u0E01\u0E48\u0E2D\u0E19\u0E02\u0E38\u0E14\u0E16\u0E36\u0E07\u0E02\u0E38\u0E21\u0E17\u0E2D\u0E07! \u0E1D\u0E48\u0E32\u0E22\u0E1C\u0E39\u0E49\u0E01\u0E48\u0E2D\u0E27\u0E34\u0E19\u0E32\u0E28\u0E01\u0E23\u0E23\u0E21\u0E02\u0E31\u0E14\u0E02\u0E27\u0E32\u0E07\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08 \u0E40\u0E1B\u0E47\u0E19\u0E1D\u0E48\u0E32\u0E22\u0E0A\u0E19\u0E30\u0E43\u0E19\u0E23\u0E2D\u0E1A\u0E19\u0E35\u0E49!"
  },
  {
    clipId: "sab_game_over",
    gameId: "saboteur",
    text: "\u0E08\u0E1A\u0E01\u0E32\u0E23\u0E41\u0E02\u0E48\u0E07\u0E02\u0E31\u0E19\u0E02\u0E38\u0E14\u0E17\u0E2D\u0E07\u0E04\u0E23\u0E1A\u0E17\u0E38\u0E01\u0E23\u0E2D\u0E1A\u0E41\u0E25\u0E49\u0E27! \u0E02\u0E2D\u0E41\u0E2A\u0E14\u0E07\u0E04\u0E27\u0E32\u0E21\u0E22\u0E34\u0E19\u0E14\u0E35\u0E01\u0E31\u0E1A\u0E40\u0E08\u0E49\u0E32\u0E41\u0E2B\u0E48\u0E07\u0E40\u0E2B\u0E21\u0E37\u0E2D\u0E07\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E17\u0E35\u0E48\u0E2A\u0E30\u0E2A\u0E21\u0E01\u0E49\u0E2D\u0E19\u0E17\u0E2D\u0E07\u0E44\u0E14\u0E49\u0E21\u0E32\u0E01\u0E17\u0E35\u0E48\u0E2A\u0E38\u0E14!"
  },
  // ============================================================================
  // 8. DEAD LAST (แผนปล้นหักหลัง) — 9 Clips
  // ============================================================================
  {
    clipId: "dl_test",
    gameId: "dead-last",
    text: "\u0E17\u0E14\u0E2A\u0E2D\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07 Game Master \u0E40\u0E01\u0E21 Dead Last \u0E41\u0E1C\u0E19\u0E1B\u0E25\u0E49\u0E19\u0E2B\u0E31\u0E01\u0E2B\u0E25\u0E31\u0E07! \u0E2A\u0E48\u0E07\u0E2A\u0E32\u0E22\u0E15\u0E32 \u0E2A\u0E21\u0E04\u0E1A\u0E04\u0E34\u0E14 \u0E41\u0E25\u0E30\u0E23\u0E30\u0E27\u0E31\u0E07\u0E2D\u0E22\u0E48\u0E32\u0E42\u0E14\u0E19\u0E0B\u0E38\u0E48\u0E21\u0E42\u0E08\u0E21\u0E15\u0E35!"
  },
  {
    clipId: "dl_round_start",
    gameId: "dead-last",
    text: "\u0E27\u0E32\u0E07\u0E41\u0E17\u0E48\u0E07\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E01\u0E25\u0E32\u0E07\u0E42\u0E15\u0E4A\u0E30\u0E40\u0E23\u0E35\u0E22\u0E1A\u0E23\u0E49\u0E2D\u0E22! \u0E40\u0E23\u0E34\u0E48\u0E21\u0E0A\u0E48\u0E27\u0E07\u0E2A\u0E21\u0E04\u0E1A\u0E04\u0E34\u0E14\u0E41\u0E25\u0E30\u0E2A\u0E48\u0E07\u0E2A\u0E32\u0E22\u0E15\u0E32 \u0E40\u0E25\u0E37\u0E2D\u0E01\u0E40\u0E1B\u0E49\u0E32\u0E2B\u0E21\u0E32\u0E22\u0E17\u0E35\u0E48\u0E08\u0E30\u0E01\u0E33\u0E08\u0E31\u0E14 \u0E2B\u0E23\u0E37\u0E2D\u0E08\u0E30\u0E40\u0E2A\u0E35\u0E48\u0E22\u0E07\u0E0B\u0E38\u0E48\u0E21\u0E42\u0E08\u0E21\u0E15\u0E35\u0E01\u0E47\u0E15\u0E31\u0E14\u0E2A\u0E34\u0E19\u0E43\u0E08\u0E43\u0E2B\u0E49\u0E14\u0E35"
  },
  {
    clipId: "dl_collusion_30s",
    gameId: "dead-last",
    text: "\u0E40\u0E2B\u0E25\u0E37\u0E2D\u0E40\u0E27\u0E25\u0E32\u0E2A\u0E21\u0E04\u0E1A\u0E04\u0E34\u0E14\u0E2D\u0E35\u0E01\u0E2A\u0E32\u0E21\u0E2A\u0E34\u0E1A\u0E27\u0E34\u0E19\u0E32\u0E17\u0E35! \u0E23\u0E35\u0E1A\u0E15\u0E01\u0E25\u0E07\u0E1E\u0E31\u0E19\u0E18\u0E21\u0E34\u0E15\u0E23\u0E41\u0E25\u0E49\u0E27\u0E25\u0E47\u0E2D\u0E01\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E2A\u0E35\u0E1A\u0E19\u0E2B\u0E19\u0E49\u0E32\u0E08\u0E2D\u0E21\u0E37\u0E2D\u0E16\u0E37\u0E2D\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13\u0E44\u0E14\u0E49\u0E40\u0E25\u0E22"
  },
  {
    clipId: "dl_vote_reveal",
    gameId: "dead-last",
    text: "\u0E2B\u0E21\u0E14\u0E40\u0E27\u0E25\u0E32\u0E2A\u0E21\u0E04\u0E1A\u0E04\u0E34\u0E14! \u0E19\u0E31\u0E1A\u0E2A\u0E32\u0E21 \u0E2A\u0E2D\u0E07 \u0E2B\u0E19\u0E36\u0E48\u0E07 \u0E40\u0E1B\u0E34\u0E14\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E42\u0E2B\u0E27\u0E15\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E01\u0E31\u0E19! \u0E21\u0E32\u0E14\u0E39\u0E01\u0E31\u0E19\u0E27\u0E48\u0E32\u0E43\u0E04\u0E23\u0E15\u0E01\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1B\u0E49\u0E32\u0E41\u0E25\u0E30\u0E43\u0E04\u0E23\u0E42\u0E14\u0E19\u0E2B\u0E31\u0E01\u0E2B\u0E25\u0E31\u0E07"
  },
  {
    clipId: "dl_ambush_success",
    gameId: "dead-last",
    text: "\u0E0B\u0E38\u0E48\u0E21\u0E42\u0E08\u0E21\u0E15\u0E35\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08! \u0E40\u0E1B\u0E49\u0E32\u0E2B\u0E21\u0E32\u0E22\u0E44\u0E2B\u0E27\u0E15\u0E31\u0E27\u0E17\u0E31\u0E19\u0E41\u0E25\u0E30\u0E23\u0E2D\u0E14\u0E0A\u0E35\u0E27\u0E34\u0E15! \u0E44\u0E14\u0E49\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E01\u0E33\u0E08\u0E31\u0E14\u0E04\u0E19\u0E17\u0E35\u0E48\u0E42\u0E2B\u0E27\u0E15\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07\u0E2D\u0E2D\u0E01\u0E44\u0E1B\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E04\u0E19\u0E17\u0E31\u0E19\u0E17\u0E35!"
  },
  {
    clipId: "dl_showdown_start",
    gameId: "dead-last",
    text: "\u0E40\u0E2B\u0E25\u0E37\u0E2D\u0E1C\u0E39\u0E49\u0E23\u0E2D\u0E14\u0E0A\u0E35\u0E27\u0E34\u0E15\u0E2A\u0E2D\u0E07\u0E04\u0E19\u0E2A\u0E38\u0E14\u0E17\u0E49\u0E32\u0E22! \u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E28\u0E36\u0E01\u0E27\u0E31\u0E14\u0E43\u0E08 Final Showdown \u0E40\u0E25\u0E37\u0E2D\u0E01\u0E40\u0E25\u0E22\u0E27\u0E48\u0E32\u0E08\u0E30 \u0E41\u0E1A\u0E48\u0E07\u0E17\u0E2D\u0E07 \u0E2B\u0E31\u0E01\u0E2B\u0E25\u0E31\u0E07\u0E02\u0E42\u0E21\u0E22\u0E2B\u0E21\u0E14 \u0E2B\u0E23\u0E37\u0E2D\u0E04\u0E27\u0E49\u0E32\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E41\u0E17\u0E48\u0E07\u0E41\u0E25\u0E49\u0E27\u0E0A\u0E34\u0E48\u0E07\u0E2B\u0E19\u0E35!"
  },
  {
    clipId: "dl_double_steal",
    gameId: "dead-last",
    text: "\u0E42\u0E25\u0E20\u0E21\u0E32\u0E01\u0E25\u0E32\u0E20\u0E2B\u0E32\u0E22! \u0E17\u0E31\u0E49\u0E07\u0E2A\u0E2D\u0E07\u0E04\u0E19\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E2B\u0E31\u0E01\u0E2B\u0E25\u0E31\u0E07\u0E02\u0E42\u0E21\u0E22\u0E17\u0E2D\u0E07\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E01\u0E31\u0E19! \u0E44\u0E21\u0E48\u0E21\u0E35\u0E43\u0E04\u0E23\u0E44\u0E14\u0E49\u0E17\u0E2D\u0E07\u0E43\u0E19\u0E01\u0E2D\u0E07\u0E01\u0E25\u0E32\u0E07 \u0E41\u0E25\u0E30\u0E04\u0E19\u0E17\u0E35\u0E48\u0E15\u0E01\u0E23\u0E2D\u0E1A\u0E44\u0E1B\u0E41\u0E25\u0E49\u0E27\u0E17\u0E38\u0E01\u0E04\u0E19\u0E44\u0E14\u0E49\u0E17\u0E2D\u0E07\u0E1B\u0E25\u0E2D\u0E1A\u0E43\u0E08\u0E04\u0E19\u0E25\u0E30\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E41\u0E17\u0E48\u0E07!"
  },
  {
    clipId: "dl_no_survivors",
    gameId: "dead-last",
    text: "\u0E44\u0E21\u0E48\u0E21\u0E35\u0E43\u0E04\u0E23\u0E23\u0E2D\u0E14\u0E0A\u0E35\u0E27\u0E34\u0E15\u0E08\u0E32\u0E01\u0E23\u0E2D\u0E1A\u0E19\u0E35\u0E49\u0E40\u0E25\u0E22! \u0E17\u0E2D\u0E07\u0E04\u0E33\u0E22\u0E31\u0E07\u0E04\u0E49\u0E32\u0E07\u0E2D\u0E22\u0E39\u0E48\u0E01\u0E25\u0E32\u0E07\u0E42\u0E15\u0E4A\u0E30 \u0E41\u0E25\u0E30\u0E17\u0E38\u0E01\u0E04\u0E19\u0E17\u0E35\u0E48\u0E15\u0E01\u0E23\u0E2D\u0E1A\u0E44\u0E14\u0E49\u0E23\u0E31\u0E1A\u0E17\u0E2D\u0E07\u0E1B\u0E25\u0E2D\u0E1A\u0E43\u0E08\u0E04\u0E19\u0E25\u0E30\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E41\u0E17\u0E48\u0E07"
  },
  {
    clipId: "dl_game_over",
    gameId: "dead-last",
    text: "\u0E08\u0E1A\u0E40\u0E01\u0E21\u0E41\u0E1C\u0E19\u0E1B\u0E25\u0E49\u0E19\u0E2B\u0E31\u0E01\u0E2B\u0E25\u0E31\u0E07! \u0E21\u0E35\u0E1C\u0E39\u0E49\u0E2A\u0E30\u0E2A\u0E21\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E04\u0E23\u0E1A\u0E40\u0E1B\u0E49\u0E32\u0E2B\u0E21\u0E32\u0E22\u0E41\u0E25\u0E49\u0E27 \u0E02\u0E2D\u0E41\u0E2A\u0E14\u0E07\u0E04\u0E27\u0E32\u0E21\u0E22\u0E34\u0E19\u0E14\u0E35\u0E01\u0E31\u0E1A\u0E08\u0E2D\u0E21\u0E42\u0E08\u0E23\u0E1C\u0E39\u0E49\u0E0A\u0E19\u0E30\u0E2D\u0E31\u0E19\u0E14\u0E31\u0E1A\u0E2B\u0E19\u0E36\u0E48\u0E07!"
  }
];
var GM_VOICE_BY_CLIP_ID = Object.fromEntries(GM_VOICE_MANIFEST.map((c) => [c.clipId, c]));
var GM_VOICE_BY_EXACT_TEXT = Object.fromEntries(GM_VOICE_MANIFEST.map((c) => [c.text.trim(), c]));

// server/createServerlessApiApp.ts
function isWavBuffer(buf) {
  return buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WAVE";
}
function isMp3Buffer(buf) {
  if (buf.length < 4) return false;
  if (buf.subarray(0, 3).toString("ascii") === "ID3") return true;
  return buf[0] === 255 && (buf[1] & 224) === 224;
}
function ensureWavHeader(rawPcmOrWav) {
  if (isWavBuffer(rawPcmOrWav) || isMp3Buffer(rawPcmOrWav)) {
    return rawPcmOrWav;
  }
  const sampleRate = 24e3;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * bitsPerSample / 8;
  const blockAlign = numChannels * bitsPerSample / 8;
  const dataSize = rawPcmOrWav.length;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, rawPcmOrWav]);
}
function sendAudioBuffer(req, res, buf, cacheControl) {
  const contentType = isMp3Buffer(buf) ? "audio/mpeg" : "audio/wav";
  const total = buf.length;
  res.setHeader("Content-Type", contentType);
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Cache-Control", cacheControl);
  const rangeHeader = req.headers.range;
  if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) {
    const [startStr, endStr] = rangeHeader.replace(/^bytes=/, "").split("-");
    let start = startStr ? parseInt(startStr, 10) : 0;
    let end = endStr ? parseInt(endStr, 10) : total - 1;
    if (Number.isNaN(start) || start < 0) start = 0;
    if (Number.isNaN(end) || end >= total) end = total - 1;
    if (start > end || start >= total) {
      res.status(416);
      res.setHeader("Content-Range", `bytes */${total}`);
      return res.end();
    }
    const chunk = buf.subarray(start, end + 1);
    res.status(206);
    res.setHeader("Content-Range", `bytes ${start}-${end}/${total}`);
    res.setHeader("Content-Length", String(chunk.length));
    return res.send(chunk);
  }
  res.setHeader("Content-Length", String(total));
  return res.send(buf);
}
async function synthesizeThaiCloudFallback(text) {
  try {
    const clauses = text.split(/(?<=[!?.])\s+|\s+(?=และ|หรือ|แต่|ขอให้|โปรด|เมื่อ|ส่วน|ฝ่าย)/g).map((s) => s.trim()).filter(Boolean);
    const chunks = [];
    let current = "";
    for (const c of clauses) {
      if ((current + " " + c).trim().length <= 175) {
        current = (current + " " + c).trim();
      } else {
        if (current) chunks.push(current);
        current = c.slice(0, 175);
      }
    }
    if (current) chunks.push(current);
    if (chunks.length === 0) chunks.push(text.slice(0, 175));
    const buffers = [];
    for (const chunkText of chunks) {
      const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=th&client=tw-ob&q=${encodeURIComponent(
        chunkText
      )}`;
      const resp = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"
        }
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
function createServerlessApiApp() {
  const app2 = express3();
  app2.use(express3.json({ limit: "8mb" }));
  app2.use((_req, res, next) => {
    const origJson = res.json.bind(res);
    res.json = ((body) => {
      void flushPendingSupabaseBroadcasts(500).finally(() => {
        origJson(body);
      });
      return res;
    });
    next();
  });
  app2.get("/api/health", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({
      ok: true,
      runtime: process.env.VERCEL === "1" ? "vercel-serverless" : "node-express",
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) || null
    });
  });
  app2.use("/api/enterprise", createEnterpriseRouter());
  app2.get("/api/state", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({
      rooms: [],
      threads: [],
      leaderboard: [],
      onlineClients: 1
    });
  });
  const getGeminiKey = () => (process.env.GEMINI_API_KEY || process.env.API_KEY || "").trim();
  app2.get("/api/ai/status", (_req, res) => {
    const key = getGeminiKey();
    res.json({
      hasKey: key.length > 0,
      keyLength: key.length,
      prefix: key ? `${key.slice(0, 6)}...` : "none"
    });
  });
  app2.post("/api/undercover/generate-words", async (req, res) => {
    const { category, themePrompt } = req.body || {};
    const apiKey = getGeminiKey();
    if (!apiKey) {
      return res.json({
        ...getRandomUndercoverWordPair(),
        isAiGenerated: false
      });
    }
    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `\u0E04\u0E38\u0E13\u0E04\u0E37\u0E2D\u0E1C\u0E39\u0E49\u0E40\u0E0A\u0E35\u0E48\u0E22\u0E27\u0E0A\u0E32\u0E0D\u0E01\u0E32\u0E23\u0E04\u0E34\u0E14\u0E04\u0E33\u0E28\u0E31\u0E1E\u0E17\u0E4C\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E1B\u0E32\u0E23\u0E4C\u0E15\u0E35\u0E49\u0E1A\u0E2D\u0E23\u0E4C\u0E14\u0E40\u0E01\u0E21 Undercover (\u0E2A\u0E32\u0E22\u0E25\u0E31\u0E1A\u0E2A\u0E25\u0E31\u0E1A\u0E04\u0E33) \u0E20\u0E32\u0E29\u0E32\u0E44\u0E17\u0E22
\u0E43\u0E2B\u0E49\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E04\u0E39\u0E48\u0E04\u0E33\u0E28\u0E31\u0E1E\u0E17\u0E4C\u0E20\u0E32\u0E29\u0E32\u0E44\u0E17\u0E22 2 \u0E04\u0E33 \u0E17\u0E35\u0E48\u0E21\u0E35\u0E04\u0E27\u0E32\u0E21\u0E2B\u0E21\u0E32\u0E22\u0E43\u0E01\u0E25\u0E49\u0E40\u0E04\u0E35\u0E22\u0E07\u0E01\u0E31\u0E19\u0E21\u0E32\u0E01 \u0E41\u0E15\u0E48\u0E21\u0E35\u0E04\u0E27\u0E32\u0E21\u0E41\u0E15\u0E01\u0E15\u0E48\u0E32\u0E07\u0E01\u0E31\u0E19\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E21\u0E35\u0E0A\u0E31\u0E49\u0E19\u0E40\u0E0A\u0E34\u0E07
- \u0E04\u0E33\u0E17\u0E35\u0E48 1: \u0E04\u0E33\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E1D\u0E48\u0E32\u0E22\u0E1E\u0E25\u0E40\u0E21\u0E37\u0E2D\u0E07 (civilianWord) \u0E40\u0E1B\u0E47\u0E19\u0E04\u0E33\u0E20\u0E32\u0E29\u0E32\u0E44\u0E17\u0E22\u0E40\u0E02\u0E49\u0E32\u0E43\u0E08\u0E07\u0E48\u0E32\u0E22\u0E43\u0E19\u0E0A\u0E35\u0E27\u0E34\u0E15\u0E1B\u0E23\u0E30\u0E08\u0E33\u0E27\u0E31\u0E19
- \u0E04\u0E33\u0E17\u0E35\u0E48 2: \u0E04\u0E33\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E1D\u0E48\u0E32\u0E22\u0E2A\u0E32\u0E22\u0E25\u0E31\u0E1A Undercover (undercoverWord) \u0E21\u0E35\u0E04\u0E27\u0E32\u0E21\u0E04\u0E25\u0E49\u0E32\u0E22\u0E01\u0E31\u0E1A\u0E04\u0E33\u0E41\u0E23\u0E01\u0E21\u0E32\u0E01
- \u0E2B\u0E21\u0E27\u0E14\u0E2B\u0E21\u0E39\u0E48\u0E2B\u0E23\u0E37\u0E2D\u0E18\u0E35\u0E21\u0E17\u0E35\u0E48\u0E15\u0E49\u0E2D\u0E07\u0E01\u0E32\u0E23: ${themePrompt || category || "\u0E0A\u0E35\u0E27\u0E34\u0E15\u0E1B\u0E23\u0E30\u0E08\u0E33\u0E27\u0E31\u0E19/\u0E02\u0E2D\u0E07\u0E01\u0E34\u0E19/\u0E2A\u0E16\u0E32\u0E19\u0E17\u0E35\u0E48/\u0E2A\u0E31\u0E15\u0E27\u0E4C"}
\u0E15\u0E2D\u0E1A\u0E01\u0E25\u0E31\u0E1A\u0E40\u0E09\u0E1E\u0E32\u0E30 JSON \u0E15\u0E32\u0E21 schema: civilianWord, undercoverWord, categoryLabel, hint (\u0E04\u0E33\u0E2D\u0E18\u0E34\u0E1A\u0E32\u0E22\u0E04\u0E27\u0E32\u0E21\u0E15\u0E48\u0E32\u0E07\u0E2A\u0E31\u0E49\u0E19\u0E46 1 \u0E1B\u0E23\u0E30\u0E42\u0E22\u0E04)`;
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              civilianWord: { type: Type.STRING },
              undercoverWord: { type: Type.STRING },
              categoryLabel: { type: Type.STRING },
              hint: { type: Type.STRING }
            },
            required: ["civilianWord", "undercoverWord", "categoryLabel", "hint"]
          }
        }
      });
      const parsed = JSON.parse(response.text || "{}");
      if (parsed.civilianWord && parsed.undercoverWord) {
        return res.json({
          id: `ai-${Date.now()}`,
          civilianWord: parsed.civilianWord,
          undercoverWord: parsed.undercoverWord,
          categoryLabel: parsed.categoryLabel || "AI \u0E40\u0E08\u0E40\u0E19\u0E2D\u0E40\u0E23\u0E15 (Gemini Flash)",
          hint: parsed.hint || "\u0E04\u0E39\u0E48\u0E04\u0E33\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E2A\u0E23\u0E23\u0E04\u0E4C\u0E42\u0E14\u0E22 Gemini Flash",
          category: "all",
          isAiGenerated: true
        });
      }
      throw new Error("Incomplete JSON");
    } catch (err) {
      const fallback = getRandomUndercoverWordPair();
      return res.json({
        ...fallback,
        isAiGenerated: false,
        errorDetail: err instanceof Error ? err.message : String(err)
      });
    }
  });
  app2.post("/api/insider/generate-word", async (req, res) => {
    const { category, themePrompt } = req.body || {};
    const apiKey = getGeminiKey();
    if (!apiKey) {
      const fallback = getRandomInsiderWord(category || "all");
      return res.json({
        word: fallback.word,
        categoryLabel: fallback.categoryLabel,
        hint: "",
        isAiGenerated: false
      });
    }
    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `\u0E04\u0E38\u0E13\u0E04\u0E37\u0E2D\u0E1C\u0E39\u0E49\u0E40\u0E0A\u0E35\u0E48\u0E22\u0E27\u0E0A\u0E32\u0E0D\u0E01\u0E32\u0E23\u0E04\u0E34\u0E14\u0E04\u0E33\u0E28\u0E31\u0E1E\u0E17\u0E4C\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E1B\u0E32\u0E23\u0E4C\u0E15\u0E35\u0E49\u0E1A\u0E2D\u0E23\u0E4C\u0E14\u0E40\u0E01\u0E21 Insider (\u0E08\u0E2D\u0E21\u0E1A\u0E07\u0E01\u0E32\u0E23\u0E04\u0E33\u0E43\u0E1A\u0E49) \u0E20\u0E32\u0E29\u0E32\u0E44\u0E17\u0E22
\u0E43\u0E2B\u0E49\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E04\u0E33\u0E28\u0E31\u0E1E\u0E17\u0E4C\u0E25\u0E31\u0E1A\u0E20\u0E32\u0E29\u0E32\u0E44\u0E17\u0E22 1 \u0E04\u0E33 \u0E17\u0E35\u0E48\u0E19\u0E48\u0E32\u0E2A\u0E19\u0E43\u0E08 \u0E17\u0E49\u0E32\u0E17\u0E32\u0E22 \u0E41\u0E25\u0E30\u0E40\u0E2B\u0E21\u0E32\u0E30\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E01\u0E32\u0E23\u0E40\u0E25\u0E48\u0E19\u0E17\u0E32\u0E22\u0E04\u0E33\u0E16\u0E32\u0E21 \u0E43\u0E0A\u0E48/\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48
- \u0E2B\u0E21\u0E27\u0E14\u0E2B\u0E21\u0E39\u0E48\u0E2B\u0E23\u0E37\u0E2D\u0E18\u0E35\u0E21\u0E17\u0E35\u0E48\u0E15\u0E49\u0E2D\u0E07\u0E01\u0E32\u0E23: ${themePrompt || category || "\u0E2D\u0E32\u0E2B\u0E32\u0E23, \u0E2A\u0E34\u0E48\u0E07\u0E02\u0E2D\u0E07, \u0E2A\u0E16\u0E32\u0E19\u0E17\u0E35\u0E48, \u0E2A\u0E31\u0E15\u0E27\u0E4C, \u0E27\u0E31\u0E12\u0E19\u0E18\u0E23\u0E23\u0E21\u0E1B\u0E32\u0E23\u0E4C\u0E15\u0E35\u0E49"}
\u0E15\u0E2D\u0E1A\u0E01\u0E25\u0E31\u0E1A\u0E40\u0E09\u0E1E\u0E32\u0E30 JSON \u0E15\u0E32\u0E21 schema: word (\u0E04\u0E33\u0E28\u0E31\u0E1E\u0E17\u0E4C 1 \u0E04\u0E33), categoryLabel (\u0E0A\u0E37\u0E48\u0E2D\u0E2B\u0E21\u0E27\u0E14\u0E2B\u0E21\u0E39\u0E48), hint (\u0E04\u0E33\u0E43\u0E1A\u0E49\u0E2A\u0E31\u0E49\u0E19\u0E46 1 \u0E1B\u0E23\u0E30\u0E42\u0E22\u0E04)`;
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING },
              categoryLabel: { type: Type.STRING },
              hint: { type: Type.STRING }
            },
            required: ["word", "categoryLabel", "hint"]
          }
        }
      });
      const parsed = JSON.parse(response.text || "{}");
      if (parsed.word) {
        return res.json({
          word: parsed.word,
          categoryLabel: parsed.categoryLabel || "AI \u0E40\u0E08\u0E40\u0E19\u0E2D\u0E40\u0E23\u0E15 (Gemini Flash)",
          hint: parsed.hint || "",
          isAiGenerated: true
        });
      }
      throw new Error("Incomplete JSON");
    } catch (err) {
      const fallback = getRandomInsiderWord(category || "all");
      return res.json({
        word: fallback.word,
        categoryLabel: fallback.categoryLabel,
        hint: "",
        isAiGenerated: false,
        errorDetail: err instanceof Error ? err.message : String(err)
      });
    }
  });
  const tmpGmDir = path5.join(os5.tmpdir(), "tabletop-nexus-gm-audio");
  try {
    fs5.mkdirSync(tmpGmDir, { recursive: true });
  } catch {
  }
  const dynamicSpeakCache = /* @__PURE__ */ new Map();
  app2.get("/api/tts/gm/:clipId", async (req, res) => {
    const clipId = String(req.params.clipId || "").replace(/\.wav$/i, "");
    const clipDef = GM_VOICE_BY_CLIP_ID[clipId];
    if (!clipDef) {
      return res.status(404).json({ error: `Unknown clipId: ${clipId}` });
    }
    const tmpFile = path5.join(tmpGmDir, `${clipId}.wav`);
    try {
      if (fs5.existsSync(tmpFile) && fs5.statSync(tmpFile).size > 500) {
        return sendAudioBuffer(
          req,
          res,
          fs5.readFileSync(tmpFile),
          "public, max-age=31536000, immutable"
        );
      }
    } catch {
    }
    let audioBuf = null;
    const apiKey = getGeminiKey();
    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash-preview-tts",
          contents: [
            {
              role: "user",
              parts: [{ text: `${clipDef.stylePrompt || GM_VOICE_STYLE_DEFAULT}
${clipDef.text}` }]
            }
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: GM_VOICE_NAME }
              }
            }
          }
        });
        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (base64Audio) {
          audioBuf = ensureWavHeader(Buffer.from(base64Audio, "base64"));
        }
      } catch {
      }
    }
    if (!audioBuf) {
      audioBuf = await synthesizeThaiCloudFallback(clipDef.text);
    }
    if (!audioBuf) {
      return res.status(502).json({ error: `Failed to synthesize GM voice clip: ${clipId}` });
    }
    try {
      fs5.writeFileSync(tmpFile, audioBuf);
    } catch {
    }
    return sendAudioBuffer(req, res, audioBuf, "public, max-age=31536000, immutable");
  });
  app2.get("/api/tts/speak", async (req, res) => {
    const text = String(req.query.text || "").trim().slice(0, 200);
    if (!text) {
      return res.status(400).json({ error: "Missing text parameter" });
    }
    const cached = dynamicSpeakCache.get(text);
    if (cached) {
      return sendAudioBuffer(req, res, cached, "public, max-age=86400");
    }
    const audioBuf = await synthesizeThaiCloudFallback(text);
    if (!audioBuf) {
      return res.status(502).json({ error: "Failed to synthesize dynamic speech" });
    }
    if (dynamicSpeakCache.size >= 80) {
      const oldest = dynamicSpeakCache.keys().next().value;
      if (oldest) dynamicSpeakCache.delete(oldest);
    }
    dynamicSpeakCache.set(text, audioBuf);
    return sendAudioBuffer(req, res, audioBuf, "public, max-age=86400");
  });
  app2.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found" });
  });
  return app2;
}

// api/index.ts
var app = createServerlessApiApp();
var index_default = app;
export {
  index_default as default
};
