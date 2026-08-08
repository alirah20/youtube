import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { VideoCard } from "@/components/VideoCard";

// Always reflect the admin's current video visibility, and never query
// the database during `next build` (it isn't reachable there).
export const dynamic = "force-dynamic";

export default async function WatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const video = await prisma.video.findFirst({
    where: { id, visible: true, channel: { active: true } },
    include: { channel: true },
  });

  if (!video) notFound();

  const related = await prisma.video.findMany({
    where: {
      visible: true,
      channel: { active: true },
      id: { not: video.id },
    },
    include: { channel: true },
    orderBy: [{ channelId: "desc" }, { publishedAt: "desc" }],
    take: 12,
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black shadow-lg">
          <iframe
            key={video.id}
            src={`https://www.youtube-nocookie.com/embed/${video.youtubeVideoId}?rel=0`}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="h-full w-full"
          />
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <h1 className="text-lg font-extrabold text-slate-800">
            {video.title}
          </h1>
          <Link
            href={`/channels/${video.channelId}`}
            className="mt-2 flex items-center gap-2"
          >
            {video.channel.thumbnailUrl ? (
              <Image
                src={video.channel.thumbnailUrl}
                alt={video.channel.title}
                width={32}
                height={32}
                className="h-8 w-8 rounded-full object-cover"
              />
            ) : (
              <div className="h-8 w-8 rounded-full bg-slate-200" />
            )}
            <span className="text-sm font-semibold text-slate-600 hover:text-sky-600">
              {video.channel.title}
            </span>
          </Link>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="font-bold text-slate-800">فيديوهات أخرى</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          {related.map((item) => (
            <VideoCard key={item.id} video={item} />
          ))}
        </div>
      </div>
    </div>
  );
}
