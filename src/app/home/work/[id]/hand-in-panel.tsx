"use client";

import { useRef, useState } from "react";
import { Camera, ExternalLink, FileText, X } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import type { WorkPhoto } from "@/lib/work";
import { finishWorkUploads, handInWork, removeWorkPhoto, saveTyped, startWorkUploads } from "../actions";

/** Sends one photo straight to private storage. */
function send(url: string, file: File, mime: string): Promise<boolean> {
  return fetch(url, { method: "PUT", headers: { "content-type": mime }, body: file }).then(
    (response) => response.ok,
    () => false,
  );
}

const step = "inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-pen text-[0.95rem] font-bold text-white";

/** Handing a worksheet back: do it on paper, photograph it (or type, where the tutor allows), hand in. */
export function HandInPanel({ assignmentId, firstName, allowTyped, photos, typedAnswer }: { assignmentId: string; firstName: string; allowTyped: boolean; photos: WorkPhoto[]; typedAnswer: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [typed, setTyped] = useState(typedAnswer);
  const [savedText, setSavedText] = useState(typedAnswer);
  const [saving, setSaving] = useState<"idle" | "saving" | "failed">("idle");
  const input = useRef<HTMLInputElement>(null);

  async function add(files: FileList) {
    setBusy(true);
    setProblem("");
    const chosen = [...files];
    const targets = await startWorkUploads(assignmentId, chosen.map((file) => ({ name: file.name, size: file.size })));
    const arrived: { path: string; name: string }[] = [];
    let firstError = "";
    for (const [index, target] of targets.entries()) {
      if ("error" in target) {
        firstError ||= `${chosen[index].name}: ${target.error}`;
        continue;
      }
      if (await send(target.url, chosen[index], target.mime)) arrived.push({ path: target.path, name: chosen[index].name });
      else firstError ||= `${chosen[index].name} did not upload. Check your connection and try again.`;
    }
    if (arrived.length > 0) {
      const saved = await finishWorkUploads(assignmentId, arrived);
      if (saved.error) firstError ||= saved.error;
    }
    setProblem(firstError);
    setBusy(false);
  }

  // Typing is saved when the child leaves the box, so nothing is lost if the page is closed.
  async function keep() {
    if (typed === savedText) return;
    setSaving("saving");
    const sending = typed;
    const { saved } = await saveTyped(assignmentId, sending);
    if (saved) setSavedText(sending);
    setSaving(saved ? "idle" : "failed");
  }

  const hasTyping = typed.trim().length > 0;
  const ready = photos.length > 0 || (allowTyped && hasTyping);
  const unsaved = typed !== savedText;
  const summary = [photos.length > 0 ? `${photos.length} ${photos.length === 1 ? "page" : "pages"}` : "", allowTyped && hasTyping ? "your typed answers" : ""].filter(Boolean).join(" and ");

  return (
    <section aria-labelledby="hand-in-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
      <h2 id="hand-in-heading" className="text-[1.3rem]">How to hand it in</h2>

      <ol className="mt-4 grid gap-5">
        <li className="flex gap-3.5">
          <span aria-hidden="true" className={step}>1</span>
          <div className="min-w-0 flex-1">
            <p className="text-[1.05rem] font-bold">Print it and do it by hand</p>
            <p className="mt-0.5 text-ink-soft">{firstName} writes the answers on the sheet, in pen or pencil.</p>
            <a href={`/files/${assignmentId}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-12 items-center gap-2 rounded-(--radius-control) border border-hairline bg-white/75 px-4 py-2 leading-snug font-semibold hover:bg-white">
              <ExternalLink aria-hidden="true" className="size-5 shrink-0 text-pen-dark" />
              Open the worksheet to print
            </a>
          </div>
        </li>
        <li className="flex gap-3.5">
          <span aria-hidden="true" className={step}>2</span>
          <div className="min-w-0 flex-1">
            <p className="text-[1.05rem] font-bold">Add a photo of each finished page</p>
            <p className="mt-0.5 text-ink-soft">Lay the page flat in good light. A scan or a PDF works too.</p>

            {photos.length > 0 ? (
              <ul className="mt-3 grid gap-2">
                {photos.map((photo, index) => (
                  <li key={photo.id} className="flex items-center gap-3 rounded-(--radius-card) bg-white/60 py-2 pr-2 pl-4">
                    <FileText aria-hidden="true" className="size-5 shrink-0 text-pen-dark" />
                    <a href={`/files/work/${photo.id}`} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-semibold hover:text-pen-dark">
                      Page {index + 1} <span className="ml-1.5 font-normal text-ink-soft">{photo.fileName}</span>
                    </a>
                    <form action={removeWorkPhoto}>
                      <input type="hidden" name="id" value={photo.id} />
                      <button type="submit" aria-label={`Remove page ${index + 1}`} className="inline-flex size-11 items-center justify-center rounded-full text-ink-soft hover:bg-white hover:text-alert">
                        <X aria-hidden="true" className="size-5" />
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : null}

            <input ref={input} type="file" multiple accept="image/*,.heic,.heif,application/pdf" className="sr-only" aria-label="Choose photos of the finished work" onChange={(event) => { if (event.target.files?.length) void add(event.target.files); event.target.value = ""; }} />
            <button type="button" disabled={busy} onClick={() => input.current?.click()} className="mt-3 inline-flex h-12 items-center gap-2 rounded-(--radius-control) border border-pen/35 bg-white/75 px-4 font-semibold text-pen-dark hover:bg-white disabled:opacity-60">
              <Camera aria-hidden="true" className="size-5" />
              {busy ? "Uploading" : photos.length > 0 ? "Add another page" : "Add a photo"}
            </button>
            {problem ? <p role="alert" className="mt-2 text-[0.95rem] font-semibold text-alert">{problem}</p> : null}

            {allowTyped ? (
              <div className="mt-5 rounded-(--radius-card) bg-white/55 p-4">
                <label htmlFor="typed-answer" className="block font-bold">Or type the answers here</label>
                <p className="mt-0.5 text-[0.92rem] text-ink-soft">Your tutor has said typing is fine for this one. Put the question number before each answer.</p>
                <textarea id="typed-answer" rows={7} maxLength={8000} value={typed} onChange={(event) => setTyped(event.target.value)} onBlur={() => void keep()} placeholder={"1. \n2. \n3. "} className="field mt-2 h-auto! w-full py-3! leading-relaxed" />
                <p role="status" className={`mt-1 text-[0.88rem] ${saving === "failed" ? "font-semibold text-alert" : "text-ink-soft"}`}>
                  {saving === "saving" ? "Saving" : saving === "failed" ? "This could not be saved. Check your connection, then tap outside the box to try again." : unsaved ? "Not saved yet. It saves when you tap outside the box." : hasTyping ? "Saved" : ""}
                </p>
              </div>
            ) : null}
          </div>
        </li>
        <li className="flex gap-3.5">
          <span aria-hidden="true" className={step}>3</span>
          <div className="min-w-0 flex-1">
            <p className="text-[1.05rem] font-bold">Hand it in</p>
            {!ready ? (
              <p className="mt-0.5 text-ink-soft">{allowTyped ? "Add a photo or type the answers first." : "Add at least one photo first."}</p>
            ) : unsaved || saving === "saving" ? (
              <p className="mt-0.5 text-ink-soft">{saving === "failed" ? "What you typed is not saved yet, so it cannot be handed in." : "Saving what you typed."}</p>
            ) : (
              <form action={handInWork} className="mt-1">
                <input type="hidden" name="assignmentId" value={assignmentId} />
                <p className="mb-2.5 text-ink-soft">Ready to go: {summary}.</p>
                <ConfirmButton label="Hand it in" question="Hand it in? You cannot change it afterwards." confirmLabel="Yes, hand it in" tone="primary" />
              </form>
            )}
          </div>
        </li>
      </ol>
    </section>
  );
}
