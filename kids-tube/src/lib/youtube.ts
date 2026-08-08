const API_BASE = "https://www.googleapis.com/youtube/v3";

export class YouTubeApiError extends Error {}

function apiKey(): string {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) {
    throw new YouTubeApiError(
      "YOUTUBE_API_KEY is not configured. Add it to your .env file."
    );
  }
  return key;
}

async function youtubeFetch<T>(
  path: string,
  params: Record<string, string>
): Promise<T> {
  const url = new URL(`${API_BASE}/${path}`);
  url.searchParams.set("key", apiKey());
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const body = await res.text();
    throw new YouTubeApiError(
      `YouTube API request failed (${res.status}): ${body.slice(0, 300)}`
    );
  }
  return res.json() as Promise<T>;
}

/** Parses an ISO-8601 duration (e.g. "PT4M13S") into whole seconds. */
export function parseIsoDuration(iso: string): number {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!match) return 0;
  const [, h, m, s] = match;
  return (Number(h) || 0) * 3600 + (Number(m) || 0) * 60 + (Number(s) || 0);
}

const CHANNEL_ID_RE = /^UC[\w-]{22}$/;

/** Best-effort extraction of a channel identifier from a pasted URL or handle. */
export function extractChannelLookup(
  input: string
): { type: "id"; value: string } | { type: "handle"; value: string } {
  const trimmed = input.trim();

  try {
    const url = new URL(trimmed);
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] === "channel" && parts[1]) {
      return { type: "id", value: parts[1] };
    }
    if (parts[0]?.startsWith("@")) {
      return { type: "handle", value: parts[0] };
    }
    if ((parts[0] === "c" || parts[0] === "user") && parts[1]) {
      return { type: "handle", value: `@${parts[1]}` };
    }
    // Fallback: last path segment.
    const last = parts.at(-1);
    if (last) {
      return CHANNEL_ID_RE.test(last)
        ? { type: "id", value: last }
        : { type: "handle", value: last.startsWith("@") ? last : `@${last}` };
    }
  } catch {
    // Not a URL — fall through to plain handle/id handling.
  }

  if (CHANNEL_ID_RE.test(trimmed)) {
    return { type: "id", value: trimmed };
  }
  return { type: "handle", value: trimmed.startsWith("@") ? trimmed : `@${trimmed}` };
}

export interface YouTubeChannelSummary {
  youtubeChannelId: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  handle: string | null;
  uploadsPlaylistId: string;
}

interface ChannelsListResponse {
  items: Array<{
    id: string;
    snippet: {
      title: string;
      description: string;
      thumbnails: Record<string, { url: string }>;
      customUrl?: string;
    };
    contentDetails: { relatedPlaylists: { uploads: string } };
  }>;
}

export async function fetchChannelSummary(
  input: string
): Promise<YouTubeChannelSummary | null> {
  const lookup = extractChannelLookup(input);
  const params: Record<string, string> = {
    part: "snippet,contentDetails",
  };
  if (lookup.type === "id") {
    params.id = lookup.value;
  } else {
    params.forHandle = lookup.value;
  }

  const data = await youtubeFetch<ChannelsListResponse>("channels", params);
  const item = data.items?.[0];
  if (!item) return null;

  return {
    youtubeChannelId: item.id,
    title: item.snippet.title,
    description: item.snippet.description ?? "",
    thumbnailUrl:
      item.snippet.thumbnails?.high?.url ??
      item.snippet.thumbnails?.medium?.url ??
      item.snippet.thumbnails?.default?.url ??
      "",
    handle: item.snippet.customUrl ?? null,
    uploadsPlaylistId: item.contentDetails.relatedPlaylists.uploads,
  };
}

export interface YouTubeVideoSummary {
  youtubeVideoId: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  publishedAt: string | null;
  durationSeconds: number;
}

interface PlaylistItemsResponse {
  items: Array<{
    contentDetails: { videoId: string; videoPublishedAt?: string };
  }>;
  nextPageToken?: string;
}

interface VideosListResponse {
  items: Array<{
    id: string;
    snippet: {
      title: string;
      description: string;
      thumbnails: Record<string, { url: string }>;
      publishedAt: string;
      channelId: string;
    };
    contentDetails: { duration: string };
  }>;
}

/** Fetches the most recent uploads for a channel, newest first. */
export async function fetchChannelVideos(
  uploadsPlaylistId: string,
  maxResults = 25
): Promise<YouTubeVideoSummary[]> {
  const videoIds: string[] = [];
  let pageToken: string | undefined;

  while (videoIds.length < maxResults) {
    const data = await youtubeFetch<PlaylistItemsResponse>("playlistItems", {
      part: "contentDetails",
      playlistId: uploadsPlaylistId,
      maxResults: String(Math.min(50, maxResults - videoIds.length)),
      ...(pageToken ? { pageToken } : {}),
    });
    videoIds.push(...data.items.map((item) => item.contentDetails.videoId));
    if (!data.nextPageToken || data.items.length === 0) break;
    pageToken = data.nextPageToken;
  }

  if (videoIds.length === 0) return [];
  return fetchVideosByIds(videoIds);
}

export async function fetchVideosByIds(
  videoIds: string[]
): Promise<YouTubeVideoSummary[]> {
  const results: YouTubeVideoSummary[] = [];
  for (let i = 0; i < videoIds.length; i += 50) {
    const chunk = videoIds.slice(i, i + 50);
    const data = await youtubeFetch<VideosListResponse>("videos", {
      part: "snippet,contentDetails",
      id: chunk.join(","),
    });
    for (const item of data.items) {
      results.push({
        youtubeVideoId: item.id,
        title: item.snippet.title,
        description: item.snippet.description ?? "",
        thumbnailUrl:
          item.snippet.thumbnails?.high?.url ??
          item.snippet.thumbnails?.medium?.url ??
          item.snippet.thumbnails?.default?.url ??
          "",
        publishedAt: item.snippet.publishedAt ?? null,
        durationSeconds: parseIsoDuration(item.contentDetails.duration),
      });
    }
  }
  return results;
}

const VIDEO_ID_RE = /^[\w-]{11}$/;

/** Extracts an 11-character YouTube video ID from a pasted URL or bare ID. */
export function extractVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (VIDEO_ID_RE.test(trimmed)) return trimmed;

  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("youtu.be")) {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id && VIDEO_ID_RE.test(id) ? id : null;
    }
    const v = url.searchParams.get("v");
    if (v && VIDEO_ID_RE.test(v)) return v;
    const parts = url.pathname.split("/").filter(Boolean);
    const shortsIdx = parts.indexOf("shorts");
    if (shortsIdx !== -1 && parts[shortsIdx + 1]) {
      const id = parts[shortsIdx + 1];
      return VIDEO_ID_RE.test(id) ? id : null;
    }
    const embedIdx = parts.indexOf("embed");
    if (embedIdx !== -1 && parts[embedIdx + 1]) {
      const id = parts[embedIdx + 1];
      return VIDEO_ID_RE.test(id) ? id : null;
    }
  } catch {
    return null;
  }
  return null;
}

export interface YouTubeVideoWithChannel extends YouTubeVideoSummary {
  channelId: string;
}

export async function fetchVideoWithChannel(
  videoId: string
): Promise<YouTubeVideoWithChannel | null> {
  const data = await youtubeFetch<VideosListResponse>("videos", {
    part: "snippet,contentDetails",
    id: videoId,
  });
  const item = data.items?.[0];
  if (!item) return null;
  return {
    youtubeVideoId: item.id,
    title: item.snippet.title,
    description: item.snippet.description ?? "",
    thumbnailUrl:
      item.snippet.thumbnails?.high?.url ??
      item.snippet.thumbnails?.medium?.url ??
      item.snippet.thumbnails?.default?.url ??
      "",
    publishedAt: item.snippet.publishedAt ?? null,
    durationSeconds: parseIsoDuration(item.contentDetails.duration),
    channelId: item.snippet.channelId,
  };
}
