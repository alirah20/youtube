import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ConfirmForm } from "@/components/ConfirmForm";
import { formatDuration } from "@/lib/format";
import {
  deleteVideoAction,
  syncChannelAction,
  toggleVideoVisibleAction,
} from "../../channel-actions";

export const dynamic = "force-dynamic";

export default async function AdminChannelPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const channel = await prisma.channel.findUnique({
    where: { id },
    include: { videos: { orderBy: { publishedAt: "desc" } } },
  });

  if (!channel) notFound();

  return (
    <div className="space-y-6">
      <Link href="/admin" className="text-sm text-sky-600 hover:underline">
        ← رجوع إلى القنوات
      </Link>

      <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-white p-5 shadow-sm">
        {channel.thumbnailUrl ? (
          <Image
            src={channel.thumbnailUrl}
            alt={channel.title}
            width={64}
            height={64}
            className="h-16 w-16 rounded-full object-cover"
          />
        ) : (
          <div className="h-16 w-16 rounded-full bg-slate-200" />
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold text-slate-800">
            {channel.title}
          </h1>
          <p className="text-sm text-slate-500">
            {channel.videos.length} فيديو ·{" "}
            {channel.active ? "مفعّلة" : "معطّلة"}
          </p>
        </div>
        <form action={syncChannelAction.bind(null, channel.id)}>
          <button className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700">
            مزامنة أحدث الفيديوهات
          </button>
        </form>
      </div>

      <section className="space-y-3">
        <h2 className="font-bold text-slate-800">الفيديوهات</h2>
        {channel.videos.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 shadow-sm">
            لا توجد فيديوهات بعد. اضغط &quot;مزامنة أحدث الفيديوهات&quot;.
          </p>
        )}
        <div className="grid gap-3">
          {channel.videos.map((video) => (
            <div
              key={video.id}
              className="flex flex-wrap items-center gap-4 rounded-2xl bg-white p-3 shadow-sm"
            >
              {video.thumbnailUrl ? (
                <Image
                  src={video.thumbnailUrl}
                  alt={video.title}
                  width={112}
                  height={64}
                  className="h-16 w-28 flex-shrink-0 rounded-lg object-cover"
                />
              ) : (
                <div className="h-16 w-28 flex-shrink-0 rounded-lg bg-slate-200" />
              )}

              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-medium text-slate-800">
                  {video.title}
                </p>
                <p className="text-xs text-slate-500">
                  {formatDuration(video.durationSeconds)} ·{" "}
                  {video.visible ? "ظاهر" : "مخفي"}
                </p>
              </div>

              <div className="flex flex-shrink-0 items-center gap-2">
                <form
                  action={toggleVideoVisibleAction.bind(
                    null,
                    video.id,
                    !video.visible
                  )}
                >
                  <button className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-100">
                    {video.visible ? "إخفاء" : "إظهار"}
                  </button>
                </form>
                <ConfirmForm
                  action={deleteVideoAction.bind(null, video.id)}
                  confirmText={`حذف فيديو "${video.title}"؟`}
                >
                  <button className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100">
                    حذف
                  </button>
                </ConfirmForm>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
