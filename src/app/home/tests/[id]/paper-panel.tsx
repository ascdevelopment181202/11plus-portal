"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Camera, FileText, Printer, X } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import type { SheetPhoto } from "@/lib/sittings";
import { finishSheetUploads, handIn, removeSheet, startSheetUploads } from "../actions";

/** Sends one photo straight to private storage. */
function send(url: string, file: File, mime: string): Promise<boolean> {
  return fetch(url, { method: "PUT", headers: { "content-type": mime }, body: file }).then(
    (response) => response.ok,
    () => false,
  );
}

const step = "inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-pen text-[0.95rem] font-bold text-white";

/** Sitting a test on paper: print, write by hand, photograph the answer sheet, hand in. */
export function PaperPanel({ assignmentId, attemptId, firstName, minutes, photos }: { assignmentId: string; attemptId: string; firstName: string; minutes: number; photos: SheetPhoto[] }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function add(files: FileList) {
    setBusy(true);
    setProblem("");
    const chosen = [...files];
    const targets = await startSheetUploads(attemptId, chosen.map((file) => ({ name: file.name, size: file.size })));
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
      const saved = await finishSheetUploads(attemptId, arrived);
      if (saved.error) firstError ||= saved.error;
    }
    setProblem(firstError);
    setBusy(false);
  }

  const print = "inline-flex h-12 items-center gap-2 rounded-(--radius-control) border border-hairline bg-white/75 px-4 font-semibold hover:bg-white";

  return (
    <section aria-labelledby="paper-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
      <h2 id="paper-heading" className="text-[1.3rem]">Sitting it on paper</h2>

      <ol className="mt-4 grid gap-5">
        <li className="flex gap-3.5">
          <span aria-hidden="true" className={step}>1</span>
          <div className="min-w-0 flex-1">
            <p className="text-[1.05rem] font-bold">Print both</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Link href={`/home/tests/${assignmentId}/paper`} target="_blank" className={print}>
                <Printer aria-hidden="true" className="size-5 text-pen-dark" />
                The test paper
              </Link>
              <Link href={`/home/tests/${assignmentId}/answer-sheet`} target="_blank" className={print}>
                <FileText aria-hidden="true" className="size-5 text-pen-dark" />
                The answer sheet
              </Link>
            </div>
          </div>
        </li>
        <li className="flex gap-3.5">
          <span aria-hidden="true" className={step}>2</span>
          <div className="min-w-0 flex-1">
            <p className="text-[1.05rem] font-bold">{firstName} sits the test</p>
            <p className="mt-0.5 text-ink-soft">
              {minutes} minutes, with the answers written by hand on the answer sheet. One answer in each box.
            </p>
          </div>
        </li>
        <li className="flex gap-3.5">
          <span aria-hidden="true" className={step}>3</span>
          <div className="min-w-0 flex-1">
            <p className="text-[1.05rem] font-bold">Upload the answer sheet</p>
            <p className="mt-0.5 text-ink-soft">Take a clear photo of each page, flat and in good light. A scan or a PDF works too.</p>

            {photos.length > 0 ? (
              <ul className="mt-3 grid gap-2">
                {photos.map((photo, index) => (
                  <li key={photo.id} className="flex items-center gap-3 rounded-(--radius-card) bg-white/60 py-2 pr-2 pl-4">
                    <FileText aria-hidden="true" className="size-5 shrink-0 text-pen-dark" />
                    <a href={`/files/sheet/${photo.id}`} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-semibold hover:text-pen-dark">
                      Page {index + 1} <span className="ml-1.5 font-normal text-ink-soft">{photo.fileName}</span>
                    </a>
                    <form action={removeSheet}>
                      <input type="hidden" name="id" value={photo.id} />
                      <button type="submit" aria-label={`Remove page ${index + 1}`} className="inline-flex size-10 items-center justify-center rounded-full text-ink-soft hover:bg-white hover:text-alert">
                        <X aria-hidden="true" className="size-5" />
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : null}

            <input ref={input} type="file" multiple accept="image/*,.heic,.heif,application/pdf" className="sr-only" aria-label="Choose photos of the answer sheet" onChange={(event) => { if (event.target.files?.length) void add(event.target.files); event.target.value = ""; }} />
            <button type="button" disabled={busy} onClick={() => input.current?.click()} className="mt-3 inline-flex h-12 items-center gap-2 rounded-(--radius-control) border border-pen/35 bg-white/75 px-4 font-semibold text-pen-dark hover:bg-white disabled:opacity-60">
              <Camera aria-hidden="true" className="size-5" />
              {busy ? "Uploading" : photos.length > 0 ? "Add another page" : "Add a photo"}
            </button>
            {problem ? <p role="alert" className="mt-2 text-[0.95rem] font-semibold text-alert">{problem}</p> : null}
          </div>
        </li>
        <li className="flex gap-3.5">
          <span aria-hidden="true" className={step}>4</span>
          <div className="min-w-0 flex-1">
            <p className="text-[1.05rem] font-bold">Hand it in</p>
            {photos.length === 0 ? (
              <p className="mt-0.5 text-ink-soft">Add at least one photo of the answer sheet first.</p>
            ) : (
              <form action={handIn} className="mt-2">
                <input type="hidden" name="attemptId" value={attemptId} />
                <input type="hidden" name="assignmentId" value={assignmentId} />
                <ConfirmButton label={`Hand in ${photos.length} ${photos.length === 1 ? "page" : "pages"}`} question="Hand it in? You cannot change it afterwards." confirmLabel="Yes, hand it in" tone="primary" />
              </form>
            )}
          </div>
        </li>
      </ol>
    </section>
  );
}
