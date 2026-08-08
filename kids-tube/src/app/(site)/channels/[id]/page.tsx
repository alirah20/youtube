import Image from "next/image";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { VideoCard } from "@/components/VideoCard";

// Always reflect the admin's current video visibility, and never query
// the database during `next build` (it isn't reachable there).
export const dynamic = "force-dynamic";

export default async function ChannelPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const channel = await prisma.channel.findFirst({
    where: { id, active: true },
    include: {
      videos: {
        where: { visible: true },
        orderBy: { publishedAt: "desc" },
      },
    },
  });

  if (!channel) notFound();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm">
        {channel.thumbnailUrl ? (
          <Image
            src={channel.thumbnailUrl}
            alt={channel.title}
            width={72}
            height={72}
            className="h-18 w-18 rounded-full object-cover"
          />
        ) : (
          <div className="h-18 w-18 rounded-full bg-slate-200" />
        )}
        <div>
          <h1 className="text-xl font-extrabold text-slate-800">
            {channel.title}
          </h1>
          <p className="text-sm text-slate-500">
            {channel.videos.length} فيديو
          </p>
        </div>
      </div>

      {channel.videos.length === 0 ? (
        <p className="rounded-2xl bg-white p-8 text-center text-slate-500 shadow-sm">
          لا توجد فيديوهات ظاهرة من هذه القناة حاليًا.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {channel.videos.map((video) => (
            <VideoCard
              key={video.id}
              video={{ ...video, channel: { title: channel.title, thumbnailUrl: channel.thumbnailUrl } }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
