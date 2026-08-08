"use client";

import { useActionState } from "react";
import { addVideoAction } from "./channel-actions";

export function AddVideoForm() {
  const [error, formAction, pending] = useActionState(
    addVideoAction,
    undefined
  );

  return (
    <form action={formAction} className="flex flex-col gap-2 sm:flex-row">
      <input
        name="videoInput"
        placeholder="رابط فيديو معيّن من يوتيوب"
        required
        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
      >
        {pending ? "جارٍ الإضافة..." : "إضافة فيديو"}
      </button>
      {error && (
        <p className="text-sm text-red-600 sm:basis-full">{error}</p>
      )}
    </form>
  );
}
