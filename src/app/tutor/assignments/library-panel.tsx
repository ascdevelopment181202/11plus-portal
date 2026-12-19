"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useMemo, useRef, useState, type DragEvent } from "react";
import { ExternalLink, FileText, FolderOpen, Pencil, Play, PlayCircle, Search, Send, UploadCloud, X } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import { ProtectedPlayer } from "@/components/protected-player";
import { acceptedExtensions, durationLabel, KINDS, mimeFor, sizeLabel, titleFromFileName, typeLabel, type ResourceKind } from "@/lib/files";
import type { Folder, LibraryItem } from "@/lib/library";
import { deleteItem, finishUploads, startUploads, updateItem, type ActionResult } from "./actions";

const YEARS = ["Year 2", "Year 3", "Year 4", "Year 5", "Year 6"];
const small = "inline-flex h-10 items-center gap-1.5 rounded-full border border-hairline bg-white/70 px-3.5 text-[0.88rem] font-semibold whitespace-nowrap hover:bg-white";
const chip = "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-[0.9rem] font-semibold whitespace-nowrap transition-colors";

/** The library: add files once, keep them in folders, find them again, and give them out. */
export function LibraryPanel({ kind, items, folders }: { kind: ResourceKind; items: LibraryItem[]; folders: Folder[] }) {
  const { one, many, base } = KINDS[kind];
  const video = kind === "video";
  const [playing, setPlaying] = useState<LibraryItem | null>(null);
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState<string>("all");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<LibraryItem | null>(null);

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter((item) => {
      if (folder === "none" ? item.folderId !== null : folder !== "all" && item.folderId !== folder) return false;
      const text = `${item.title} ${item.folderName ?? ""} ${item.topic ?? ""} ${item.yearGroup ?? ""} ${item.fileName}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [items, query, folder]);

  // Forget ticks for anything that has since been removed from the library.
  const chosen = [...picked].filter((id) => items.some((item) => item.id === id));
  const toggle = (id: string) =>
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const unfiled = items.filter((item) => item.folderId === null).length;

  return (
    <div className="grid grid-cols-1 gap-5">
      <Uploader kind={kind} folders={folders} />

      {items.length === 0 ? (
        <div className="glass rounded-(--radius-panel) px-6 py-12 text-center">
          <span className="mx-auto inline-flex size-14 items-center justify-center rounded-[18px] bg-white text-pen">
            <FolderOpen aria-hidden="true" className="size-6" />
          </span>
          <h2 className="mt-4 text-[1.3rem]">The library is empty</h2>
          <p className="mx-auto mt-1.5 max-w-[46ch] text-ink-soft">Add your {many} above. Each one is stored once, and you can give it to any student or group as often as you like.</p>
        </div>
      ) : (
        <section aria-labelledby="library-heading" className="glass rounded-(--radius-panel) p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="library-heading" className="mr-auto text-[1.25rem]">
              In the library <span className="ml-1 text-[0.95rem] font-semibold text-ink-soft">{shown.length === items.length ? items.length : `${shown.length} of ${items.length}`}</span>
            </h2>
            <div className="relative w-full sm:w-80">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-soft" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, topic or year" aria-label="Search the library" className="field h-11! w-full pl-10!" />
            </div>
          </div>

          <div role="group" aria-label="Folders" className="mt-3 flex gap-2 overflow-x-auto pb-1">
            <FolderChip label="All" count={items.length} active={folder === "all"} onClick={() => setFolder("all")} />
            {folders
              .map((entry) => ({ ...entry, count: items.filter((item) => item.folderId === entry.id).length }))
              .filter((entry) => entry.count > 0)
              .map((entry) => (
                <FolderChip key={entry.id} label={entry.name} count={entry.count} active={folder === entry.id} onClick={() => setFolder(entry.id)} />
              ))}
            {unfiled > 0 && folders.length > 0 ? <FolderChip label="No folder" count={unfiled} active={folder === "none"} onClick={() => setFolder("none")} /> : null}
          </div>

          {shown.length === 0 ? (
            <p className="mt-4 rounded-(--radius-card) bg-white/55 px-4 py-6 text-center text-ink-soft">Nothing in the library matches that. Try a different word or folder.</p>
          ) : (
            <ul className="mt-3 grid gap-2">
              {shown.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-(--radius-card) bg-white/55 p-3.5 has-checked:bg-pen-tint">
                  <label className="flex min-w-0 flex-1 basis-72 cursor-pointer items-center gap-3.5">
                    <input type="checkbox" checked={picked.has(item.id)} onChange={() => toggle(item.id)} aria-label={`Choose ${item.title}`} className="size-5 shrink-0 accent-(--color-pen)" />
                    <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-white text-pen-dark">
                      {video ? <PlayCircle aria-hidden="true" className="size-5" strokeWidth={1.9} /> : <FileText aria-hidden="true" className="size-5" strokeWidth={1.9} />}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold break-words">{item.title}</span>
                      <span className="block text-[0.88rem] text-ink-soft">
                        {[item.folderName, item.topic, item.yearGroup, video && item.durationSeconds ? durationLabel(item.durationSeconds) : typeLabel(item.fileName), sizeLabel(item.sizeBytes), item.playUntil ? "silence trimmed" : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                      {item.givenTo > 0 ? (
                        <Link href={`${base}/item/${item.id}`} className="block text-[0.85rem] font-semibold text-pen-dark underline decoration-pen/30 underline-offset-2 hover:decoration-pen">
                          Given to {item.givenTo} {item.givenTo === 1 ? "student" : "students"}: see who
                        </Link>
                      ) : (
                        <span className="block text-[0.85rem] text-ink-soft">Not given out yet</span>
                      )}
                    </span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`${base}/assign?items=${item.id}`} className={`${small} border-pen/30 text-pen-dark`} aria-label={`Give ${item.title} to students`}>
                      <Send aria-hidden="true" className="size-4" />
                      Give<span className="max-sm:hidden"> to students</span>
                    </Link>
                    {video ? (
                      <button type="button" onClick={() => setPlaying(item)} className={small} aria-label={`Play ${item.title}`}>
                        <Play aria-hidden="true" className="size-4" />
                        Play
                      </button>
                    ) : (
                      <a href={`/files/${item.id}?from=library`} target="_blank" rel="noreferrer" className={small} aria-label={`Open ${item.title}`}>
                        <ExternalLink aria-hidden="true" className="size-4" />
                        Open
                      </a>
                    )}
                    <button type="button" onClick={() => setEditing(item)} className={small} aria-label={`Edit ${item.title}`}>
                      <Pencil aria-hidden="true" className="size-4" />
                      Edit
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {chosen.length > 0 ? (
        <div role="region" aria-label={`Chosen ${many}`} className="glass-strong sticky bottom-24 z-10 mx-auto flex w-full max-w-xl flex-wrap items-center gap-3 rounded-full py-2.5 pr-2.5 pl-6 lg:bottom-6">
          <p className="mr-auto font-bold">
            {chosen.length} {chosen.length === 1 ? one : many} chosen
          </p>
          <button type="button" onClick={() => setPicked(new Set())} className="inline-flex h-11 items-center rounded-full px-3 font-semibold text-ink-soft hover:text-ink">
            Clear
          </button>
          <Link href={`${base}/assign?items=${chosen.join(",")}`} className="inline-flex h-11 items-center gap-2 rounded-full bg-pen px-5 font-semibold text-white hover:bg-pen-dark">
            <Send aria-hidden="true" className="size-4.5" />
            Give to students
          </Link>
        </div>
      ) : null}

      {editing ? <EditDialog key={editing.id} item={editing} folders={folders} onClose={() => setEditing(null)} /> : null}
      {playing ? <PlayerDialog key={playing.id} item={playing} onClose={() => setPlaying(null)} /> : null}
    </div>
  );
}

function FolderChip({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={`${chip} ${active ? "border-pen bg-pen text-white" : "border-hairline bg-white/70 hover:bg-white"}`}>
      {label}
      <span className={`rounded-full px-1.5 text-[0.78rem] tabular-nums ${active ? "bg-white/25" : "bg-ink/8"}`}>{count}</span>
    </button>
  );
}

type Waiting = { key: string; file: File; title: string; problem?: string; sent: number; done?: boolean; duration?: number; silenceFrom?: number };

/**
 * Finds where the sound ends in a video, in the browser, before it is uploaded. Returns the
 * second at which trailing silence starts (with half a second of breathing room), or null if
 * the video does not end in at least a second and a half of silence.
 */
async function findTrailingSilence(file: File): Promise<number | null> {
  type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };
  const Context = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
  if (!Context) return null;
  const context = new Context();
  try {
    const audio = await context.decodeAudioData(await file.arrayBuffer());
    const step = Math.floor(audio.sampleRate / 20); // 50 ms windows
    const channels = Array.from({ length: audio.numberOfChannels }, (_, index) => audio.getChannelData(index));
    let lastLoud = -1;
    for (let start = audio.length - step; start >= 0 && lastLoud < 0; start -= step) {
      for (const samples of channels) {
        let sum = 0;
        for (let index = start; index < start + step; index += 1) sum += samples[index] * samples[index];
        // Quieter than about -46 dB counts as silence: room hiss, not speech.
        if (Math.sqrt(sum / step) > 0.005) {
          lastLoud = start + step;
          break;
        }
      }
    }
    if (lastLoud < 0) return null; // silent all the way through: leave it alone
    const soundEnds = lastLoud / audio.sampleRate;
    return audio.duration - soundEnds >= 1.5 ? Math.round((soundEnds + 0.5) * 100) / 100 : null;
  } catch {
    return null; // no sound track, or a format the browser cannot read
  } finally {
    void context.close();
  }
}

/** How long a video file runs, read in the browser before it is uploaded. Null if the browser cannot tell. */
function readDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const probe = document.createElement("video");
    const url = URL.createObjectURL(file);
    const finish = (value: number | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    probe.preload = "metadata";
    probe.onloadedmetadata = () => finish(Number.isFinite(probe.duration) ? probe.duration : null);
    probe.onerror = () => finish(null);
    setTimeout(() => finish(null), 8000);
    probe.src = url;
  });
}

/** Sends one file straight to private storage, reporting how far it has got. */
function sendFile(url: string, file: File, mime: string, onProgress: (fraction: number) => void): Promise<boolean> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("content-type", mime);
    request.upload.onprogress = (event) => event.lengthComputable && onProgress(event.loaded / event.total);
    request.onload = () => resolve(request.status >= 200 && request.status < 300);
    request.onerror = () => resolve(false);
    request.send(file);
  });
}

function Uploader({ kind, folders }: { kind: ResourceKind; folders: Folder[] }) {
  const rules = KINDS[kind];
  const video = kind === "video";
  const [waiting, setWaiting] = useState<Waiting[]>([]);
  const [folder, setFolder] = useState("");
  const [topic, setTopic] = useState("");
  const [yearGroup, setYearGroup] = useState("");
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [result, setResult] = useState<ActionResult>({});
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  const patch = (key: string, change: Partial<Waiting>) => setWaiting((current) => current.map((entry) => (entry.key === key ? { ...entry, ...change } : entry)));

  function add(files: FileList | File[]) {
    setResult({});
    const next = [...files].map((file): Waiting => {
      const problem = !mimeFor(file.name, kind)
        ? `This kind of file cannot be added here. Use ${rules.accepts}.`
        : file.size > rules.maxBytes
          ? `Too large (${sizeLabel(file.size)}). The limit is ${sizeLabel(rules.maxBytes)}.`
          : undefined;
      return { key: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`, file, title: titleFromFileName(file.name), problem, sent: 0 };
    });
    setWaiting((current) => [...current.filter((entry) => !entry.done), ...next].slice(0, 50));
    if (video) {
      for (const entry of next) {
        if (entry.problem) continue;
        void readDuration(entry.file).then((duration) => duration && patch(entry.key, { duration }));
        void findTrailingSilence(entry.file).then((silenceFrom) => silenceFrom && patch(entry.key, { silenceFrom }));
      }
    }
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    if (!busy && event.dataTransfer.files.length > 0) add(event.dataTransfer.files);
  }

  async function upload() {
    const ready = waiting.filter((entry) => !entry.problem && !entry.done);
    if (ready.length === 0) return;
    setBusy(true);
    setResult({});
    const targets = await startUploads(ready.map((entry) => ({ name: entry.file.name, size: entry.file.size })), kind);
    const arrived: { path: string; name: string; title: string; key: string; durationSeconds: number | null; silenceFrom: number | null }[] = [];
    // Two at a time: quick, without swamping a home connection.
    const queue = ready.map((entry, index) => ({ entry, target: targets[index] }));
    const worker = async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        const { entry, target } = job;
        if (!target || "error" in target) {
          patch(entry.key, { problem: target && "error" in target ? target.error : "The upload could not be started." });
          continue;
        }
        const ok = await sendFile(target.url, entry.file, target.mime, (fraction) => patch(entry.key, { sent: fraction }));
        if (ok) arrived.push({ path: target.path, name: entry.file.name, title: entry.title, key: entry.key, durationSeconds: entry.duration ?? null, silenceFrom: entry.silenceFrom ?? null });
        else patch(entry.key, { problem: "This file did not upload. Check your connection and try again.", sent: 0 });
      }
    };
    await Promise.all([worker(), worker()]);

    if (arrived.length > 0) {
      const saved = await finishUploads({ kind, folder, topic, yearGroup, files: arrived });
      setResult(saved);
      if (!saved.error) {
        const done = new Set(arrived.map((entry) => entry.key));
        setWaiting((current) => current.filter((entry) => !done.has(entry.key)));
      }
    }
    setBusy(false);
  }

  const ready = waiting.filter((entry) => !entry.problem).length;

  return (
    <section aria-labelledby="add-heading" className="glass rounded-(--radius-panel) p-4 sm:p-5">
      <h2 id="add-heading" className="sr-only">Add to the library</h2>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
        className={`flex flex-wrap items-center gap-x-5 gap-y-3 rounded-(--radius-card) border-2 border-dashed p-5 transition-colors ${over ? "border-pen bg-pen-tint" : "border-ink/15 bg-white/45"}`}
      >
        <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-[15px] bg-white text-pen">
          <UploadCloud aria-hidden="true" className="size-6" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <p className="text-[1.08rem] font-bold">Add {rules.many} to the library</p>
          <p className="text-[0.92rem] text-ink-soft">
            Drop {video ? "videos" : "files"} here, or choose them. Add as many as you like in one go, whenever you like. Each one is stored once.
            {video ? ` Up to ${sizeLabel(rules.maxBytes)} each for now.` : ""}
          </p>
        </div>
        <input ref={input} type="file" multiple accept={acceptedExtensions(kind)} className="sr-only" aria-label="Choose files to add" onChange={(event) => { if (event.target.files) add(event.target.files); event.target.value = ""; }} />
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className="inline-flex h-12 items-center rounded-(--radius-control) bg-pen px-5 font-semibold text-white hover:bg-pen-dark disabled:opacity-60">
          {video ? "Choose videos" : "Choose files"}
        </button>
      </div>

      {waiting.length > 0 ? (
        <div className="mt-4">
          <ul className="grid gap-2">
            {waiting.map((entry) => (
              <li key={entry.key} className="rounded-(--radius-card) bg-white/60 p-3">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <label className="sr-only" htmlFor={`title-${entry.key}`}>Title for {entry.file.name}</label>
                    <input id={`title-${entry.key}`} value={entry.title} disabled={busy || Boolean(entry.problem)} onChange={(event) => patch(entry.key, { title: event.target.value })} maxLength={160} className="field h-11! w-full font-semibold" />
                    <p className="mt-1 truncate px-1 text-[0.84rem] text-ink-soft">
                      {entry.file.name} · {entry.duration ? durationLabel(entry.duration) : typeLabel(entry.file.name)} · {sizeLabel(entry.file.size)}
                    </p>
                  </div>
                  <button type="button" disabled={busy} onClick={() => setWaiting((current) => current.filter((other) => other.key !== entry.key))} aria-label={`Do not add ${entry.file.name}`} className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-white hover:text-ink disabled:opacity-40">
                    <X aria-hidden="true" className="size-5" />
                  </button>
                </div>
                {entry.silenceFrom && entry.duration && !entry.problem ? (
                  <p className="mt-1 px-1 text-[0.86rem] font-semibold text-pen-dark">
                    The last {Math.round(entry.duration - entry.silenceFrom)} s are silent, so the video will stop when the sound ends.
                  </p>
                ) : null}
                {entry.problem ? (
                  <p role="alert" className="mt-2 px-1 text-[0.9rem] font-semibold text-alert">{entry.problem}</p>
                ) : busy || entry.sent > 0 ? (
                  <div role="progressbar" aria-label={`Uploading ${entry.file.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(entry.sent * 100)} className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10">
                    <div className="h-full rounded-full bg-pen transition-[width]" style={{ width: `${Math.round(entry.sent * 100)}%` }} />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="up-folder" className="mb-1.5 block text-[0.9rem] font-semibold">Folder</label>
              <input id="up-folder" list={listId} value={folder} onChange={(event) => setFolder(event.target.value)} maxLength={60} placeholder="Choose or type a new one" className="field h-11! w-full" />
              <datalist id={listId}>
                {folders.map((entry) => (
                  <option key={entry.id} value={entry.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="up-topic" className="mb-1.5 block text-[0.9rem] font-semibold">Topic (optional)</label>
              <input id="up-topic" value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={80} placeholder="For example: Fractions" className="field h-11! w-full" />
            </div>
            <div>
              <label htmlFor="up-year" className="mb-1.5 block text-[0.9rem] font-semibold">Year group (optional)</label>
              <select id="up-year" value={yearGroup} onChange={(event) => setYearGroup(event.target.value)} className="field h-11! w-full">
                <option value="">Any year</option>
                {YEARS.map((year) => (
                  <option key={year}>{year}</option>
                ))}
              </select>
            </div>
          </div>
          <p className="mt-2 text-[0.88rem] text-ink-soft">The folder, topic and year apply to everything above. You can change them for any single one afterwards.</p>

          {ready > 0 ? (
          <button type="button" onClick={upload} disabled={busy} className="mt-4 inline-flex h-12 items-center gap-2 rounded-(--radius-control) bg-linear-to-b from-[#12917c] to-pen px-6 font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_10px_22px_-10px_rgb(11_122_104/0.75)] hover:from-pen hover:to-pen-dark disabled:opacity-60">
            <UploadCloud aria-hidden="true" className="size-5" />
            {busy ? "Uploading" : `Add ${ready} ${video ? (ready === 1 ? "video" : "videos") : ready === 1 ? "file" : "files"} to the library`}
          </button>
          ) : null}
        </div>
      ) : null}

      {result.error ? (
        <p role="alert" className="mt-3 rounded-(--radius-control) border border-alert/25 bg-alert-tint px-4 py-3 text-[0.95rem] text-alert">{result.error}</p>
      ) : result.notice ? (
        <p role="status" className="mt-3 rounded-(--radius-control) bg-pen-tint px-4 py-3 text-[0.95rem] font-semibold text-pen-dark">{result.notice}</p>
      ) : null}
    </section>
  );
}

function EditDialog({ item, folders, onClose }: { item: LibraryItem; folders: Folder[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, action, pending] = useActionState<ActionResult, FormData>(updateItem, {});
  const listId = useId();

  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    if (state.notice) onClose();
  }, [state, onClose]);

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="edit-heading" className="glass-strong m-auto w-[min(34rem,calc(100vw-2rem))] rounded-(--radius-panel) p-6 backdrop:bg-ink/35 backdrop:backdrop-blur-sm">
      <div className="flex items-start justify-between gap-4">
        <h2 id="edit-heading" className="text-[1.35rem]">Edit {KINDS[item.kind].one}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="inline-flex size-10 items-center justify-center rounded-full text-ink-soft hover:bg-white hover:text-ink">
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
      <p className="mt-1 text-[0.9rem] text-ink-soft">
        {item.fileName} · {sizeLabel(item.sizeBytes)}
      </p>
      <form action={action} className="mt-4 grid gap-4">
        <input type="hidden" name="id" value={item.id} />
        {item.silentSeconds ? <input type="hidden" name="hasSilence" value="1" /> : null}
        <div>
          <label htmlFor="edit-title" className="mb-1.5 block font-semibold">Title</label>
          <input id="edit-title" name="title" required maxLength={160} defaultValue={item.title} className="field w-full" />
        </div>
        <div>
          <label htmlFor="edit-folder" className="mb-1.5 block font-semibold">Folder</label>
          <input id="edit-folder" name="folder" list={listId} maxLength={60} defaultValue={item.folderName ?? ""} placeholder="Choose or type a new one" className="field w-full" />
          <datalist id={listId}>
            {folders.map((entry) => (
              <option key={entry.id} value={entry.name} />
            ))}
          </datalist>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="edit-topic" className="mb-1.5 block font-semibold">Topic</label>
            <input id="edit-topic" name="topic" maxLength={80} defaultValue={item.topic ?? ""} className="field w-full" />
          </div>
          <div>
            <label htmlFor="edit-year" className="mb-1.5 block font-semibold">Year group</label>
            <select id="edit-year" name="yearGroup" defaultValue={item.yearGroup ?? ""} className="field w-full">
              <option value="">Any year</option>
              {YEARS.map((year) => (
                <option key={year}>{year}</option>
              ))}
            </select>
          </div>
        </div>
        {item.silentSeconds ? (
          <label className="flex cursor-pointer items-start gap-3 rounded-(--radius-control) border border-hairline bg-white/70 px-4 py-3 has-checked:border-pen has-checked:bg-pen-tint">
            <input type="checkbox" name="trimSilence" defaultChecked={item.trimSilence} className="mt-0.5 size-5 accent-(--color-pen)" />
            <span>
              <span className="block font-semibold">Stop when the sound ends</span>
              <span className="block text-[0.9rem] text-ink-soft">The last {item.silentSeconds} s of this video are silent. Untick to play it to the very end.</span>
            </span>
          </label>
        ) : null}
        {state.error ? (
          <p role="alert" className="rounded-(--radius-control) border border-alert/25 bg-alert-tint px-4 py-3 text-[0.95rem] text-alert">{state.error}</p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className="inline-flex h-12 items-center rounded-(--radius-control) bg-pen px-6 font-semibold text-white hover:bg-pen-dark disabled:opacity-60">
            {pending ? "Saving" : "Save changes"}
          </button>
          <button type="button" onClick={onClose} className="inline-flex h-12 items-center rounded-(--radius-control) px-4 font-semibold text-ink-soft hover:text-ink">
            Cancel
          </button>
        </div>
      </form>
      <form action={deleteItem} className="mt-5 border-t border-hairline pt-4">
        <input type="hidden" name="id" value={item.id} />
        <ConfirmButton
          label="Remove from the library"
          question={item.givenTo > 0 ? `Remove it, and take it away from ${item.givenTo} ${item.givenTo === 1 ? "student" : "students"}?` : "Remove this file for good?"}
          confirmLabel="Yes, remove it"
          tone="danger"
        />
      </form>
    </dialog>
  );
}

/** The tutor's own player, for checking a video in the library. */
function PlayerDialog({ item, onClose }: { item: LibraryItem; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="player-heading" className="glass-strong m-auto w-[min(56rem,calc(100vw-2rem))] rounded-(--radius-panel) p-4 backdrop:bg-ink/55 backdrop:backdrop-blur-sm sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 id="player-heading" className="min-w-0 text-[1.2rem] break-words">{item.title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-white hover:text-ink">
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
      <ProtectedPlayer src={`/files/${item.id}?from=library`} title={item.title} playUntil={item.playUntil} autoPlay />
      {item.playUntil && item.silentSeconds ? (
        <p className="mt-2 px-1 text-[0.9rem] text-ink-soft">Stops when the sound ends. The last {item.silentSeconds} s of silence are skipped.</p>
      ) : null}
    </dialog>
  );
}
