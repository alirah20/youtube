import Image from "next/image";
import Link from "next/link";
import { formatDuration } from "@/lib/format";

export function VideoCard({
  video,
}: {
  video: {
    id: string;
    title: string;
    thumbnailUrl: string | null;
    durationSeconds: number | null;
    channel: { title: string; thumbnailUrl: string | null };
  };
}) {
  return (
    <Link
      href={`/watch/${video.id}`}
      className="group block overflow-hidden rounded-2xl bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-slate-200">
        {video.thumbnailUrl && (
          <Image
            src={video.thumbnailUrl}
            alt={video.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition group-hover:scale-105"
          />
        )}
        {video.durationSeconds ? (
          <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-xs font-semibold text-white">
            {formatDuration(video.durationSeconds)}
          </span>
        ) : null}
      </div>
      <div className="flex gap-2 p-3">
        {video.channel.thumbnailUrl ? (
          <Image
            src={video.channel.thumbnailUrl}
            alt={video.channel.title}
            width={32}
            height={32}
            className="h-8 w-8 flex-shrink-0 rounded-full object-cover"
          />
        ) : (
          <div className="h-8 w-8 flex-shrink-0 rounded-full bg-slate-200" />
        )}
        <div className="min-w-0">
          <p className="line-clamp-2 text-sm font-bold text-slate-800">
            {video.title}
          </p>
          <p className="truncate text-xs text-slate-500">
            {video.channel.title}
          </p>
        </div>
      </div>
    </Link>
  );
}
