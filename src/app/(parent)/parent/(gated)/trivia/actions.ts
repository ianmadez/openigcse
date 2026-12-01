"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireGuardianSession } from "@/lib/auth/guardian-session";
import { deleteTriviaModule, saveTriviaModule } from "@/lib/data/trivia";
import { triviaModuleInputSchema, youtubeIdFrom, youtubeStartFrom } from "@/lib/trivia/module";

/** Step 4.2: a parent authors a documentary module and its timestamped checkpoints. */

function revalidateTrivia() {
  revalidatePath("/parent/trivia");
  revalidatePath("/parent/marking-desk");
  revalidatePath("/trivia");
}

export async function saveTriviaModuleAction(
  input: unknown,
): Promise<{ ok: true; id: string; message: string } | { ok: false; error: string }> {
  const guard = await requireGuardianSession();
  if (!guard.ok) return guard;

  const parsed = triviaModuleInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the module." };

  const saved = await saveTriviaModule(guard.session.householdId, guard.session.profileId, parsed.data);
  if (!saved.ok) return saved;

  revalidateTrivia();
  return { ok: true, id: saved.id, message: "Module saved." };
}

export async function deleteTriviaModuleAction(id: string): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const guard = await requireGuardianSession();
  if (!guard.ok) return guard;

  const parsed = z.string().uuid().safeParse(id);
  if (!parsed.success) return { ok: false, error: "That is not a module id." };

  const deleted = await deleteTriviaModule(parsed.data);
  if (!deleted.ok) return deleted;

  revalidateTrivia();
  return { ok: true, message: "Module deleted." };
}

export type VideoDetails = {
  videoId: string;
  title: string;
  provider: string;
  description: string;
  durationMinutes: number | null;
  startSeconds: number | null;
};

const BROWSER_HEADERS = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  "accept-language": "en-GB,en;q=0.9",
};

function decodeJsonString(value: string) {
  try {
    return JSON.parse(`"${value}"`) as string;
  } catch {
    return value;
  }
}

/**
 * Reads a pasted YouTube link and fills in what YouTube says about the video: title and channel
 * from the public oEmbed endpoint, length and description from the watch page. Either source can
 * fail (a private video, a consent wall); whatever arrived is returned and the parent fills the rest.
 */
export async function lookupYoutubeAction(
  link: string,
): Promise<{ ok: true; details: VideoDetails; partial: boolean } | { ok: false; error: string }> {
  const guard = await requireGuardianSession();
  if (!guard.ok) return guard;

  const videoId = youtubeIdFrom(String(link ?? ""));
  if (!videoId) return { ok: false, error: "That does not look like a YouTube link." };

  const watch = `https://www.youtube.com/watch?v=${videoId}`;
  const details: VideoDetails = {
    videoId,
    title: "",
    provider: "",
    description: "",
    durationMinutes: null,
    startSeconds: youtubeStartFrom(String(link)),
  };

  const [oembed, page] = await Promise.allSettled([
    fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watch)}`, {
      headers: BROWSER_HEADERS,
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    }),
    fetch(`${watch}&hl=en`, {
      headers: { ...BROWSER_HEADERS, cookie: "CONSENT=YES+1; SOCS=CAI" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    }),
  ]);

  if (oembed.status === "fulfilled" && oembed.value.ok) {
    const data = (await oembed.value.json().catch(() => null)) as { title?: string; author_name?: string } | null;
    details.title = data?.title?.trim() ?? "";
    details.provider = data?.author_name?.trim() ?? "";
  } else if (oembed.status === "fulfilled" && (oembed.value.status === 401 || oembed.value.status === 403)) {
    return { ok: false, error: "YouTube says that video cannot be embedded, so it would not play here. Pick another." };
  } else if (oembed.status === "fulfilled" && (oembed.value.status === 404 || oembed.value.status === 400)) {
    return { ok: false, error: "YouTube has no public video at that link. Check it is not private or removed." };
  }

  if (page.status === "fulfilled" && page.value.ok) {
    const html = await page.value.text().catch(() => "");
    const length = /"lengthSeconds":"(\d+)"/.exec(html)?.[1];
    if (length) details.durationMinutes = Math.max(1, Math.round(Number(length) / 60));
    const description = /"shortDescription":"((?:[^"\\]|\\.)*)"/.exec(html)?.[1];
    if (description) {
      const text = decodeJsonString(description).split(/\n\s*\n/)[0]!.replace(/\s+/g, " ").trim();
      details.description = text.length > 600 ? `${text.slice(0, 597)}...` : text;
    }
    if (!details.title) {
      const title = /<meta name="title" content="([^"]*)"/.exec(html)?.[1];
      if (title) details.title = title.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"');
    }
  }

  if (!details.title && details.durationMinutes === null) {
    return { ok: false, error: "YouTube could not be reached just now. The id is filled in; add the title by hand or try again." };
  }

  return { ok: true, details, partial: !details.title || details.durationMinutes === null };
}
