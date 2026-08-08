"use client";

import { useActionState } from "react";
import { addChannelAction } from "./channel-actions";

export function AddChannelForm() {
  const [error, formAction, pending] = useActionState(
    addChannelAction,
    undefined
  );

  return (
    <form action={formAction} className="flex flex-col gap-2 sm:flex-row">
      <input
        name="channelInput"
        placeholder="رابط القناة، مثل https://youtube.com/@ChannelName أو @ChannelName"
        required
        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
      >
        {pending ? "جارٍ الإضافة..." : "إضافة قناة"}
      </button>
      {error && (
        <p className="text-sm text-red-600 sm:basis-full">{error}</p>
      )}
    </form>
  );
}
