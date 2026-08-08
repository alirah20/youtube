"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  extractVideoId,
  fetchChannelSummary,
  fetchChannelVideos,
  fetchVideoWithChannel,
  YouTubeApiError,
} from "@/lib/youtube";

const SYNC_COUNT = 15;

function revalidatePublic() {
  revalidatePath("/", "layout");
}

export async function addChannelAction(
  _prevState: string | undefined,
  formData: FormData
): Promise<string | undefined> {
  const input = String(formData.get("channelInput") ?? "").trim();
  if (!input) return "أدخل رابط القناة أو معرّفها.";

  try {
    const summary = await fetchChannelSummary(input);
    if (!summary) return "تعذّر العثور على هذه القناة.";

    const channel = await prisma.channel.upsert({
      where: { youtubeChannelId: summary.youtubeChannelId },
      create: {
        youtubeChannelId: summary.youtubeChannelId,
        title: summary.title,
        handle: summary.handle,
        description: summary.description,
        thumbnailUrl: summary.thumbnailUrl,
      },
      update: {
        title: summary.title,
        handle: summary.handle,
        description: summary.description,
        thumbnailUrl: summary.thumbnailUrl,
      },
    });

    const videos = await fetchChannelVideos(
      summary.uploadsPlaylistId,
      SYNC_COUNT
    );
    for (const video of videos) {
      await prisma.video.upsert({
        where: { youtubeVideoId: video.youtubeVideoId },
        create: {
          youtubeVideoId: video.youtubeVideoId,
          title: video.title,
          description: video.description,
          thumbnailUrl: video.thumbnailUrl,
          durationSeconds: video.durationSeconds,
          publishedAt: video.publishedAt ? new Date(video.publishedAt) : null,
          channelId: channel.id,
        },
        update: {
          title: video.title,
          description: video.description,
          thumbnailUrl: video.thumbnailUrl,
          durationSeconds: video.durationSeconds,
          publishedAt: video.publishedAt ? new Date(video.publishedAt) : null,
        },
      });
    }
  } catch (error) {
    return error instanceof YouTubeApiError
      ? error.message
      : "حدث خطأ غير متوقع أثناء إضافة القناة.";
  }

  revalidatePublic();
  return undefined;
}

export async function syncChannelAction(channelId: string) {
  const channel = await prisma.channel.findUniqueOrThrow({
    where: { id: channelId },
  });
  const summary = await fetchChannelSummary(channel.youtubeChannelId);
  if (!summary) return;

  const videos = await fetchChannelVideos(
    summary.uploadsPlaylistId,
    SYNC_COUNT
  );
  for (const video of videos) {
    await prisma.video.upsert({
      where: { youtubeVideoId: video.youtubeVideoId },
      create: {
        youtubeVideoId: video.youtubeVideoId,
        title: video.title,
        description: video.description,
        thumbnailUrl: video.thumbnailUrl,
        durationSeconds: video.durationSeconds,
        publishedAt: video.publishedAt ? new Date(video.publishedAt) : null,
        channelId: channel.id,
      },
      update: {
        title: video.title,
        description: video.description,
        thumbnailUrl: video.thumbnailUrl,
        durationSeconds: video.durationSeconds,
        publishedAt: video.publishedAt ? new Date(video.publishedAt) : null,
      },
    });
  }

  await prisma.channel.update({
    where: { id: channel.id },
    data: {
      title: summary.title,
      thumbnailUrl: summary.thumbnailUrl,
      description: summary.description,
    },
  });

  revalidatePublic();
}

export async function toggleChannelActiveAction(
  channelId: string,
  active: boolean
) {
  await prisma.channel.update({
    where: { id: channelId },
    data: { active },
  });
  revalidatePublic();
}

export async function deleteChannelAction(channelId: string) {
  await prisma.channel.delete({ where: { id: channelId } });
  revalidatePublic();
}

export async function toggleVideoVisibleAction(
  videoId: string,
  visible: boolean
) {
  await prisma.video.update({
    where: { id: videoId },
    data: { visible },
  });
  revalidatePublic();
}

export async function deleteVideoAction(videoId: string) {
  await prisma.video.delete({ where: { id: videoId } });
  revalidatePublic();
}

export async function addVideoAction(
  _prevState: string | undefined,
  formData: FormData
): Promise<string | undefined> {
  const input = String(formData.get("videoInput") ?? "").trim();
  if (!input) return "أدخل رابط الفيديو.";

  const videoId = extractVideoId(input);
  if (!videoId) return "لم أستطع التعرف على رابط الفيديو.";

  try {
    const video = await fetchVideoWithChannel(videoId);
    if (!video) return "تعذّر العثور على هذا الفيديو.";

    let channel = await prisma.channel.findUnique({
      where: { youtubeChannelId: video.channelId },
    });
    if (!channel) {
      const summary = await fetchChannelSummary(video.channelId);
      if (!summary) return "تعذّر العثور على قناة هذا الفيديو.";
      channel = await prisma.channel.create({
        data: {
          youtubeChannelId: summary.youtubeChannelId,
          title: summary.title,
          handle: summary.handle,
          description: summary.description,
          thumbnailUrl: summary.thumbnailUrl,
        },
      });
    }

    await prisma.video.upsert({
      where: { youtubeVideoId: video.youtubeVideoId },
      create: {
        youtubeVideoId: video.youtubeVideoId,
        title: video.title,
        description: video.description,
        thumbnailUrl: video.thumbnailUrl,
        durationSeconds: video.durationSeconds,
        publishedAt: video.publishedAt ? new Date(video.publishedAt) : null,
        channelId: channel.id,
      },
      update: {
        visible: true,
        title: video.title,
        description: video.description,
        thumbnailUrl: video.thumbnailUrl,
        durationSeconds: video.durationSeconds,
        publishedAt: video.publishedAt ? new Date(video.publishedAt) : null,
      },
    });
  } catch (error) {
    return error instanceof YouTubeApiError
      ? error.message
      : "حدث خطأ غير متوقع أثناء إضافة الفيديو.";
  }

  revalidatePublic();
  return undefined;
}
