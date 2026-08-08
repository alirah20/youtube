import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { VideoCard } from "@/components/VideoCard";

// Always reflect the admin's current channel/video whitelist, and never
// query the database during `next build` (it isn't reachable there).
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [channels, videos] = await Promise.all([
    prisma.channel.findMany({
      where: { active: true },
      orderBy: { title: "asc" },
    }),
    prisma.video.findMany({
      where: { visible: true, channel: { active: true } },
      include: { channel: true },
      orderBy: { publishedAt: "desc" },
      take: 60,
    }),
  ]);

  return (
    <div className="space-y-6">
      {channels.length > 0 && (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {channels.map((channel) => (
            <Link
              key={channel.id}
              href={`/channels/${channel.id}`}
              className="flex flex-shrink-0 flex-col items-center gap-1"
            >
              {channel.thumbnailUrl ? (
                <Image
                  src={channel.thumbnailUrl}
                  alt={channel.title}
                  width={64}
                  height={64}
                  className="h-16 w-16 rounded-full border-2 border-sky-200 object-cover"
                />
              ) : (
                <div className="h-16 w-16 rounded-full bg-slate-200" />
              )}
              <span className="max-w-[72px] truncate text-xs font-medium text-slate-600">
                {channel.title}
              </span>
            </Link>
          ))}
        </div>
      )}

      {videos.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
          <p className="text-lg font-bold text-slate-700">
            لا توجد فيديوهات بعد 🌈
          </p>
          <p className="mt-1 text-sm text-slate-500">
            اطلب من أهلك إضافة قنواتك المفضلة من لوحة التحكم.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {videos.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      )}
    </div>
  );
}
