"use client";
/**
 * Course tree for admins: Strand → Topic → Lesson, all saved through the admin API.
 * Reorder siblings by drag and drop (native HTML5) or with the up/down buttons (keyboard).
 * Rename and delete strands and topics (only when empty), add items, and approve lessons in place.
 */
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, FileVideo, FolderInput, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { ActionsMenu, ActionsMenuItem, ActionsMenuSeparator, Badge, Button, ConfirmDialog, Dialog, DialogContent, Field, Input, Select, Switch } from "@/components/ui";
import { adminCoursesService } from "@/services/admin/courses/courses.service";
import type { CourseTreeResponse, LessonSummaryDto, StrandDto, TopicDto } from "@/services/admin/courses/courses.types";
import { showFormError } from "@/lib/form-errors";
import { cn } from "@/lib/utils";

type Kind = "strand" | "topic" | "lesson";
const KIND_LABEL: Record<Kind, string> = { strand: "Strand", topic: "Topic", lesson: "Lesson" };

export type LessonFilter = "all" | "approved" | "not-approved";

interface TreeProps {
  tree: CourseTreeResponse;
  /** Reload the tree from the API after a change. */
  onChanged: () => void;
  filter?: LessonFilter;
  search?: string;
  /** Changing this key opens or closes every strand and topic. */
  expandAll?: { open: boolean; key: number };
}

/* ---------------- Ordering ---------------- */

/** Keeps a local order for instant feedback, saves it, and reloads the tree. */
function useReorderable<T extends { id: string }>(items: T[], kind: Kind, parentId: string, onChanged: () => void, enabled: boolean) {
  const [local, setLocal] = React.useState<string[] | null>(null);
  const [dragId, setDragId] = React.useState<string | null>(null);
  const [overId, setOverId] = React.useState<string | null>(null);
  const serverIds = items.map((i) => i.id);
  const ids = local && local.length === serverIds.length && local.every((id) => serverIds.includes(id)) ? local : serverIds;
  const ordered = ids.map((id) => items.find((i) => i.id === id)!).filter(Boolean);

  const commit = async (next: string[], label: string) => {
    setLocal(next);
    try {
      await adminCoursesService.reorder({ kind, parentId, ids: next });
      toast.success(label);
    } catch (error) {
      setLocal(null);
      showFormError(error);
    } finally {
      onChanged();
    }
  };

  const move = (id: string, delta: number) => {
    const next = [...ids];
    const from = next.indexOf(id);
    const to = from + delta;
    if (to < 0 || to >= next.length) return;
    next.splice(to, 0, next.splice(from, 1)[0]);
    void commit(next, `Moved ${delta < 0 ? "up" : "down"}`);
  };

  const dragProps = (id: string) =>
    enabled
      ? {
          draggable: true,
          onDragStart: (e: React.DragEvent) => {
            e.stopPropagation();
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", id);
            setDragId(id);
          },
          onDragOver: (e: React.DragEvent) => {
            if (!dragId || !ids.includes(dragId)) return;
            e.preventDefault();
            e.stopPropagation();
            setOverId(id);
          },
          onDragEnd: () => {
            setDragId(null);
            setOverId(null);
          },
          onDrop: (e: React.DragEvent) => {
            if (!dragId || !ids.includes(dragId)) return;
            e.preventDefault();
            e.stopPropagation();
            const movingDown = ids.indexOf(dragId) < ids.indexOf(id);
            const next = ids.filter((x) => x !== dragId);
            next.splice(next.indexOf(id) + (movingDown ? 1 : 0), 0, dragId);
            setDragId(null);
            setOverId(null);
            if (next.join() !== ids.join()) void commit(next, "Order saved");
          },
        }
      : {};

  return { ordered, move, dragProps, dragId, overId };
}

function MoveButtons({ onUp, onDown, first, last, label }: { onUp: () => void; onDown: () => void; first: boolean; last: boolean; label: string }) {
  return (
    <span className="flex shrink-0 opacity-60 group-focus-within:opacity-100 group-hover:opacity-100">
      <button type="button" onClick={onUp} disabled={first} aria-label={`Move ${label} up`} className="rounded p-1.5 hover:bg-lavender disabled:opacity-30">
        <ArrowUp className="size-3.5" />
      </button>
      <button type="button" onClick={onDown} disabled={last} aria-label={`Move ${label} down`} className="rounded p-1.5 hover:bg-lavender disabled:opacity-30">
        <ArrowDown className="size-3.5" />
      </button>
    </span>
  );
}

/* ---------------- Add, rename, delete ---------------- */

function InlineForm({
  label,
  initial = "",
  withCode,
  onSubmit,
  onCancel,
}: {
  label: string;
  initial?: string;
  withCode?: boolean;
  onSubmit: (title: string, code: string) => Promise<unknown>;
  onCancel: () => void;
}) {
  const [title, setTitle] = React.useState(initial);
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string>();
  return (
    <form
      className="flex max-w-xl flex-wrap items-center gap-2 py-1"
      onSubmit={async (e) => {
        e.preventDefault();
        if (title.trim().length < 2) return setError("Enter a title (at least 2 characters)");
        if (withCode && code.trim().length < 3) return setError("Enter a lesson code (at least 3 characters)");
        setBusy(true);
        setError(undefined);
        try {
          await onSubmit(title.trim(), code.trim());
        } catch (err) {
          const fields = (err as { fields?: Record<string, string> }).fields;
          if (fields) setError(Object.values(fields)[0]);
          else showFormError(err);
        } finally {
          setBusy(false);
        }
      }}
    >
      <Input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && onCancel()}
        placeholder="Title"
        aria-label={`${label} title`}
        aria-invalid={error ? true : undefined}
        className="h-9 min-w-48 flex-1 text-sm"
      />
      {withCode && (
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Code, e.g. RSC-Y5-MAT-PV01-L04"
          aria-label="Lesson code"
          className="h-9 w-64 font-mono text-xs"
        />
      )}
      <Button size="sm" type="submit" loading={busy}>
        Save
      </Button>
      <Button size="sm" variant="ghost" type="button" onClick={onCancel}>
        Cancel
      </Button>
      {error && (
        <p role="alert" className="w-full text-[13px] font-medium text-danger">
          {error}
        </p>
      )}
    </form>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-primary hover:underline">
      <Plus className="size-3.5" aria-hidden /> {label}
    </button>
  );
}

/** The ⋮ menu on each row: rename, move and delete. */
function RowActions({ label, onRename, onMove, moveLabel, onDelete }: { label: string; onRename?: () => void; onMove?: () => void; moveLabel?: string; onDelete: () => void }) {
  return (
    <ActionsMenu label={`Actions for ${label}`} className="shrink-0 opacity-60 group-focus-within:opacity-100 group-hover:opacity-100">
      {onRename && (
        <ActionsMenuItem icon={Pencil} onSelect={onRename}>
          Rename
        </ActionsMenuItem>
      )}
      {onMove && (
        <ActionsMenuItem icon={FolderInput} onSelect={onMove}>
          {moveLabel ?? "Move to…"}
        </ActionsMenuItem>
      )}
      {(onRename || onMove) && <ActionsMenuSeparator />}
      <ActionsMenuItem icon={Trash2} danger onSelect={onDelete}>
        Delete
      </ActionsMenuItem>
    </ActionsMenu>
  );
}

/** A lesson moving to another topic, or a topic moving to another strand. */
interface MoveTarget {
  kind: "lesson" | "topic";
  id: string;
  title: string;
  /** Current topic (lesson) or strand (topic). */
  parentId: string;
}

function MoveDialog({ target, tree, onClose, onMoved }: { target: MoveTarget | null; tree: CourseTreeResponse; onClose: () => void; onMoved: () => void }) {
  const [to, setTo] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [lastTarget, setLastTarget] = React.useState<MoveTarget | null>(null);
  if (target !== lastTarget) {
    setLastTarget(target);
    setTo("");
  }
  const isLesson = target?.kind === "lesson";

  const save = async () => {
    if (!target || !to) return;
    setBusy(true);
    try {
      if (isLesson) await adminCoursesService.updateLesson(target.id, { topicId: to });
      else await adminCoursesService.updateTopic(target.id, { strandId: to });
      toast.success(isLesson ? "Lesson moved. It is now the last lesson of that topic." : "Topic moved, with its lessons.");
      onClose();
      onMoved();
    } catch (error) {
      showFormError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!target} onOpenChange={(v) => !v && onClose()}>
      <DialogContent title={isLesson ? "Move lesson" : "Move topic"} description={target ? `“${target.title}”` : undefined}>
        <div className="flex flex-col gap-5">
          <Field id="move-to" label={isLesson ? "Move to topic" : "Move to strand"}>
            <Select value={to} onChange={(e) => setTo(e.target.value)} placeholder={isLesson ? "Choose a topic" : "Choose a strand"}>
              {isLesson
                ? tree.strands.map((s) => (
                    <optgroup key={s.id} label={s.title}>
                      {tree.topics
                        .filter((t) => t.strandId === s.id)
                        .map((t) => (
                          <option key={t.id} value={t.id} disabled={t.id === target?.parentId}>
                            {t.title}
                            {t.id === target?.parentId ? " (current)" : ""}
                          </option>
                        ))}
                    </optgroup>
                  ))
                : tree.strands.map((s) => (
                    <option key={s.id} value={s.id} disabled={s.id === target?.parentId}>
                      {s.title}
                      {s.id === target?.parentId ? " (current)" : ""}
                    </option>
                  ))}
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={save} disabled={!to} loading={busy}>
              Move
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface DeleteTarget {
  kind: Kind;
  id: string;
  title: string;
  blocked?: string;
}

/* ---------------- Lessons ---------------- */

function LessonRow({
  lesson,
  index,
  count,
  reorder,
  onDelete,
  onMove,
  onChanged,
}: {
  lesson: LessonSummaryDto;
  index: number;
  count: number;
  reorder: ReturnType<typeof useReorderable<LessonSummaryDto>> | null;
  onDelete: () => void;
  onMove: () => void;
  onChanged: () => void;
}) {
  // Shown straight away; ignored once the reloaded tree has a different value.
  const [pending, setPending] = React.useState<{ value: boolean; from: boolean } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const approved = pending && pending.from === lesson.approved ? pending.value : lesson.approved;

  const toggle = async (value: boolean) => {
    setPending({ value, from: lesson.approved });
    setBusy(true);
    try {
      await adminCoursesService.setApproval(lesson.id, value);
      toast.success(value ? "Lesson approved" : "Lesson set to not approved");
      onChanged();
    } catch (error) {
      setPending(null);
      showFormError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li
      {...reorder?.dragProps(lesson.id)}
      className={cn(
        "group flex items-center gap-2 rounded-md py-1 pr-1 text-sm",
        reorder?.dragId === lesson.id && "opacity-40",
        reorder?.overId === lesson.id && reorder.dragId !== lesson.id && "bg-primary-soft",
      )}
    >
      {reorder && <GripVertical className="size-4 shrink-0 cursor-grab text-slate/60" aria-hidden />}
      <FileVideo className={cn("size-4 shrink-0", lesson.hasOwnVideo ? "text-mint-text" : "text-slate/60")} aria-label={lesson.hasOwnVideo ? "Has its video" : "Placeholder video"} />
      <Link href={`/admin/lessons/${lesson.id}`} className="min-w-0 flex-1 truncate text-ink hover:text-primary hover:underline">
        <span className="mr-2 font-mono text-[11px] text-slate">{lesson.code}</span>
        {lesson.title}
      </Link>
      <span className="hidden text-xs tabular text-slate sm:inline">{lesson.durationMin} min</span>
      <label className="flex shrink-0 items-center gap-2">
        <Badge tone={approved ? "success" : "neutral"} className="hidden md:inline-flex">
          {approved ? "Approved" : "Not approved"}
        </Badge>
        <Switch checked={approved} onCheckedChange={toggle} disabled={busy} label={`Approve ${lesson.title}`} />
      </label>
      {reorder && <MoveButtons label={lesson.title} first={index === 0} last={index === count - 1} onUp={() => reorder.move(lesson.id, -1)} onDown={() => reorder.move(lesson.id, 1)} />}
      <RowActions label={lesson.title} onMove={onMove} moveLabel="Move to another topic" onDelete={onDelete} />
    </li>
  );
}

function LessonList({
  topic,
  lessons,
  visible,
  canReorder,
  onChanged,
  onDelete,
  onMove,
}: {
  topic: TopicDto;
  lessons: LessonSummaryDto[];
  visible: (l: LessonSummaryDto) => boolean;
  canReorder: boolean;
  onChanged: () => void;
  onDelete: (t: DeleteTarget) => void;
  onMove: (t: MoveTarget) => void;
}) {
  const reorder = useReorderable(lessons, "lesson", topic.id, onChanged, canReorder);
  const [adding, setAdding] = React.useState(false);
  const shown = reorder.ordered.filter(visible);
  return (
    <ul className="ml-6 border-l border-line pl-3">
      {shown.map((l, i) => (
        <LessonRow
          key={l.id}
          lesson={l}
          index={i}
          count={shown.length}
          reorder={canReorder ? reorder : null}
          onChanged={onChanged}
          onDelete={() => onDelete({ kind: "lesson", id: l.id, title: l.title })}
          onMove={() => onMove({ kind: "lesson", id: l.id, title: l.title, parentId: topic.id })}
        />
      ))}
      {!shown.length && lessons.length > 0 && <li className="py-1 text-xs text-slate">No lessons match the filter.</li>}
      <li className="py-1">
        {adding ? (
          <InlineForm
            label="Lesson"
            withCode
            onCancel={() => setAdding(false)}
            onSubmit={async (title, code) => {
              await adminCoursesService.createLesson({ topicId: topic.id, title, code });
              toast.success("Lesson added. It starts as not approved.");
              setAdding(false);
              onChanged();
            }}
          />
        ) : (
          <AddButton label="Add lesson" onClick={() => setAdding(true)} />
        )}
      </li>
    </ul>
  );
}

/* ---------------- Topics ---------------- */

function TopicList({
  strand,
  topics,
  lessons,
  visible,
  canReorder,
  filtering,
  open,
  setOpen,
  onChanged,
  onDelete,
  onMove,
}: {
  strand: StrandDto;
  topics: TopicDto[];
  lessons: LessonSummaryDto[];
  visible: (l: LessonSummaryDto) => boolean;
  canReorder: boolean;
  filtering: boolean;
  open: Record<string, boolean>;
  setOpen: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  onChanged: () => void;
  onDelete: (t: DeleteTarget) => void;
  onMove: (t: MoveTarget) => void;
}) {
  const reorder = useReorderable(topics, "topic", strand.id, onChanged, canReorder);
  const [adding, setAdding] = React.useState(false);
  const [renaming, setRenaming] = React.useState<string | null>(null);
  const shown = reorder.ordered.filter((t) => !filtering || lessons.some((l) => l.topicId === t.id && visible(l)));

  return (
    <ul className="ml-6 border-l border-line pl-3">
      {shown.map((topic, i) => {
        const topicLessons = lessons.filter((l) => l.topicId === topic.id);
        const approved = topicLessons.filter((l) => l.approved).length;
        const isOpen = filtering || (open[topic.id] ?? false);
        return (
          <li key={topic.id} {...reorder.dragProps(topic.id)} className={cn(reorder.dragId === topic.id && "opacity-40")}>
            {renaming === topic.id ? (
              <InlineForm
                label="Topic"
                initial={topic.title}
                onCancel={() => setRenaming(null)}
                onSubmit={async (title) => {
                  await adminCoursesService.updateTopic(topic.id, { title });
                  toast.success("Topic renamed");
                  setRenaming(null);
                  onChanged();
                }}
              />
            ) : (
              <div className={cn("group flex items-center gap-2 rounded-md py-1.5 pr-1", reorder.overId === topic.id && reorder.dragId !== topic.id && "bg-primary-soft")}>
                {canReorder && <GripVertical className="size-4 shrink-0 cursor-grab text-slate/60" aria-hidden />}
                <button
                  type="button"
                  onClick={() => setOpen((o) => ({ ...o, [topic.id]: !isOpen }))}
                  aria-expanded={isOpen}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                >
                  {isOpen ? <ChevronDown className="size-4 shrink-0 text-slate" aria-hidden /> : <ChevronRight className="size-4 shrink-0 text-slate" aria-hidden />}
                  <span className="truncate font-medium text-ink">{topic.title}</span>
                  <span className="shrink-0 text-xs text-slate">
                    Topic · {topicLessons.length} lessons · {approved} approved
                  </span>
                </button>
                {canReorder && <MoveButtons label={topic.title} first={i === 0} last={i === shown.length - 1} onUp={() => reorder.move(topic.id, -1)} onDown={() => reorder.move(topic.id, 1)} />}
                <RowActions
                  label={topic.title}
                  onRename={() => setRenaming(topic.id)}
                  onMove={() => onMove({ kind: "topic", id: topic.id, title: topic.title, parentId: strand.id })}
                  moveLabel="Move to another strand"
                  onDelete={() =>
                    onDelete({ kind: "topic", id: topic.id, title: topic.title, blocked: topicLessons.length ? `It still has ${topicLessons.length} lessons. Delete or move them first.` : undefined })
                  }
                />
              </div>
            )}
            {isOpen && <LessonList topic={topic} lessons={topicLessons} visible={visible} canReorder={canReorder} onChanged={onChanged} onDelete={onDelete} onMove={onMove} />}
          </li>
        );
      })}
      {!filtering && (
        <li className="py-1">
          {adding ? (
            <InlineForm
              label="Topic"
              onCancel={() => setAdding(false)}
              onSubmit={async (title) => {
                await adminCoursesService.createTopic({ strandId: strand.id, title });
                toast.success("Topic added");
                setAdding(false);
                onChanged();
              }}
            />
          ) : (
            <AddButton label="Add topic" onClick={() => setAdding(true)} />
          )}
        </li>
      )}
    </ul>
  );
}

/* ---------------- Strands ---------------- */

export function CourseTree({ tree, onChanged, filter = "all", search = "", expandAll }: TreeProps) {
  const { course, strands, topics, lessons } = tree;
  const q = search.trim().toLowerCase();
  const filtering = filter !== "all" || q.length > 0;
  // Reordering a filtered list would hide items, so it is only offered on the full list.
  const canReorder = !filtering;
  const visible = React.useCallback(
    (l: LessonSummaryDto) =>
      (filter === "all" || (filter === "approved" ? l.approved : !l.approved)) &&
      (!q || l.title.toLowerCase().includes(q) || l.code.toLowerCase().includes(q)),
    [filter, q],
  );

  const reorder = useReorderable(strands, "strand", course.id, onChanged, canReorder);
  const [open, setOpen] = React.useState<Record<string, boolean>>({});
  const [adding, setAdding] = React.useState(false);
  const [renaming, setRenaming] = React.useState<string | null>(null);
  const [toDelete, setToDelete] = React.useState<DeleteTarget | null>(null);
  const [toMove, setToMove] = React.useState<MoveTarget | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  // "Expand all" / "Collapse all" from the page.
  const [lastExpandKey, setLastExpandKey] = React.useState(expandAll?.key);
  if (expandAll && expandAll.key !== lastExpandKey) {
    setLastExpandKey(expandAll.key);
    setOpen(Object.fromEntries([...strands, ...topics].map((x) => [x.id, expandAll.open])));
  }

  const shownStrands = reorder.ordered.filter((s) => !filtering || lessons.some((l) => visible(l) && topics.some((t) => t.id === l.topicId && t.strandId === s.id)));

  const confirmDelete = async () => {
    if (!toDelete || toDelete.blocked) return setToDelete(null);
    setDeleting(true);
    try {
      if (toDelete.kind === "strand") await adminCoursesService.deleteStrand(toDelete.id);
      else if (toDelete.kind === "topic") await adminCoursesService.deleteTopic(toDelete.id);
      else await adminCoursesService.deleteLesson(toDelete.id);
      toast.success(`${KIND_LABEL[toDelete.kind]} deleted`);
      setToDelete(null);
      onChanged();
    } catch (error) {
      showFormError(error);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div aria-label={`${course.title} structure`} className="text-[15px]">
      {!strands.length && <p className="py-2 text-sm text-slate">This course has no strands yet. Add the first one below.</p>}
      {filtering && !shownStrands.length && <p className="py-2 text-sm text-slate">No lessons match the filter.</p>}
      <ul className="border-l border-line pl-3">
        {shownStrands.map((strand, i) => {
          const strandTopics = topics.filter((t) => t.strandId === strand.id);
          const strandLessons = lessons.filter((l) => strandTopics.some((t) => t.id === l.topicId));
          const isOpen = filtering || (open[strand.id] ?? false);
          return (
            <li key={strand.id} {...reorder.dragProps(strand.id)} className={cn(reorder.dragId === strand.id && "opacity-40")}>
              {renaming === strand.id ? (
                <InlineForm
                  label="Strand"
                  initial={strand.title}
                  onCancel={() => setRenaming(null)}
                  onSubmit={async (title) => {
                    await adminCoursesService.renameStrand(strand.id, title);
                    toast.success("Strand renamed");
                    setRenaming(null);
                    onChanged();
                  }}
                />
              ) : (
                <div className={cn("group flex items-center gap-2 rounded-md py-1.5 pr-1", reorder.overId === strand.id && reorder.dragId !== strand.id && "bg-primary-soft")}>
                  {canReorder && <GripVertical className="size-4 shrink-0 cursor-grab text-slate/60" aria-hidden />}
                  <button
                    type="button"
                    onClick={() => setOpen((o) => ({ ...o, [strand.id]: !isOpen }))}
                    aria-expanded={isOpen}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                  >
                    {isOpen ? <ChevronDown className="size-4 shrink-0 text-slate" aria-hidden /> : <ChevronRight className="size-4 shrink-0 text-slate" aria-hidden />}
                    <span className="truncate font-semibold text-ink">{strand.title}</span>
                    <span className="shrink-0 text-xs text-slate">
                      Strand · {strandTopics.length} topics · {strandLessons.length} lessons
                    </span>
                  </button>
                  {canReorder && <MoveButtons label={strand.title} first={i === 0} last={i === shownStrands.length - 1} onUp={() => reorder.move(strand.id, -1)} onDown={() => reorder.move(strand.id, 1)} />}
                  <RowActions
                    label={strand.title}
                    onRename={() => setRenaming(strand.id)}
                    onDelete={() =>
                      setToDelete({ kind: "strand", id: strand.id, title: strand.title, blocked: strandTopics.length ? `It still has ${strandTopics.length} topics. Delete or move them first.` : undefined })
                    }
                  />
                </div>
              )}
              {isOpen && (
                <TopicList
                  strand={strand}
                  topics={strandTopics}
                  lessons={strandLessons}
                  visible={visible}
                  canReorder={canReorder}
                  filtering={filtering}
                  open={open}
                  setOpen={setOpen}
                  onChanged={onChanged}
                  onDelete={setToDelete}
                  onMove={setToMove}
                />
              )}
            </li>
          );
        })}
        {!filtering && (
          <li className="py-1">
            {adding ? (
              <InlineForm
                label="Strand"
                onCancel={() => setAdding(false)}
                onSubmit={async (title) => {
                  await adminCoursesService.createStrand({ courseId: course.id, title });
                  toast.success("Strand added");
                  setAdding(false);
                  onChanged();
                }}
              />
            ) : (
              <AddButton label="Add strand" onClick={() => setAdding(true)} />
            )}
          </li>
        )}
      </ul>

      <MoveDialog target={toMove} tree={tree} onClose={() => setToMove(null)} onMoved={onChanged} />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(v) => !v && setToDelete(null)}
        title={toDelete?.blocked ? `This ${toDelete.kind} can't be deleted yet` : `Delete this ${toDelete?.kind}?`}
        body={toDelete?.blocked ?? `"${toDelete?.title}" will be deleted permanently. This can't be undone.`}
        confirmLabel={toDelete?.blocked ? "OK" : "Delete"}
        tone={toDelete?.blocked ? "primary" : "danger"}
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
