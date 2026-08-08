import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ConfirmForm } from "@/components/ConfirmForm";
import { AddChannelForm } from "./AddChannelForm";
import { AddVideoForm } from "./AddVideoForm";
import {
  deleteChannelAction,
  syncChannelAction,
  toggleChannelActiveAction,
} from "./channel-actions";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  const channels = await prisma.channel.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { videos: true } } },
  });

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-bold text-slate-800">إضافة قناة جديدة</h2>
        <AddChannelForm />
        <p className="mt-2 text-xs text-slate-500">
          سيتم سحب أحدث الفيديوهات من القناة تلقائيًا وإظهارها في الموقع.
        </p>
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-bold text-slate-800">
          إضافة فيديو منفرد برابطه
        </h2>
        <AddVideoForm />
      </section>

      <section className="space-y-3">
        <h2 className="font-bold text-slate-800">
          القنوات ({channels.length})
        </h2>
        {channels.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 shadow-sm">
            لا توجد قنوات بعد. أضف أول قناة من الأعلى.
          </p>
        )}
        <div className="grid gap-3">
          {channels.map((channel) => (
            <div
              key={channel.id}
              className="flex flex-wrap items-center gap-4 rounded-2xl bg-white p-4 shadow-sm"
            >
              {channel.thumbnailUrl ? (
                <Image
                  src={channel.thumbnailUrl}
                  alt={channel.title}
                  width={56}
                  height={56}
                  className="h-14 w-14 flex-shrink-0 rounded-full object-cover"
                />
              ) : (
                <div className="h-14 w-14 flex-shrink-0 rounded-full bg-slate-200" />
              )}

              <div className="min-w-0 flex-1">
                <Link
                  href={`/admin/channels/${channel.id}`}
                  className="block truncate font-semibold text-slate-800 hover:text-sky-600"
                >
                  {channel.title}
                </Link>
                <p className="text-xs text-slate-500">
                  {channel._count.videos} فيديو ·{" "}
                  {channel.active ? "مفعّلة" : "معطّلة"}
                </p>
              </div>

              <div className="flex flex-shrink-0 flex-wrap items-center gap-2">
                <Link
                  href={`/admin/channels/${channel.id}`}
                  className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
                >
                  إدارة الفيديوهات
                </Link>

                <form action={syncChannelAction.bind(null, channel.id)}>
                  <button className="rounded-lg bg-sky-50 px-3 py-1.5 text-xs font-medium text-sky-700 hover:bg-sky-100">
                    مزامنة الآن
                  </button>
                </form>

                <form
                  action={toggleChannelActiveAction.bind(
                    null,
                    channel.id,
                    !channel.active
                  )}
                >
                  <button className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-100">
                    {channel.active ? "تعطيل" : "تفعيل"}
                  </button>
                </form>

                <ConfirmForm
                  action={deleteChannelAction.bind(null, channel.id)}
                  confirmText={`حذف قناة "${channel.title}" وكل فيديوهاتها؟`}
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
