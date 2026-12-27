"use client";
/**
 * Rich text editor (TipTap 3) for lesson text. Produces HTML; the server sanitises it before saving.
 * Only the formatting children's lesson text needs: headings, bold/italic/underline, lists, quotes, links.
 */
import * as React from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
  Unlink,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** Typography for the editor and for previews of saved lesson text. */
export const RICH_TEXT_CLASS = cn(
  "text-[15px] leading-relaxed text-ink",
  "[&_p]:my-2 [&_h2]:mb-2 [&_h2]:mt-5 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold",
  "[&_h3]:mb-1.5 [&_h3]:mt-4 [&_h3]:font-display [&_h3]:text-lg [&_h3]:font-bold [&_h4]:font-semibold",
  "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-0.5 [&_li>p]:my-0",
  "[&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-primary/30 [&_blockquote]:pl-4 [&_blockquote]:text-slate",
  "[&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_hr]:my-4 [&_hr]:border-line",
  "[&_code]:rounded [&_code]:bg-lavender [&_code]:px-1 [&_code]:font-mono [&_code]:text-[13px]",
);

interface Props {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}

export function RichTextEditor({ id, value, onChange, onBlur, placeholder = "Start writing…", ...aria }: Props) {
  const onChangeRef = React.useRef(onChange);
  React.useEffect(() => {
    onChangeRef.current = onChange;
  });

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: { openOnClick: false, autolink: true, protocols: ["https", "http", "mailto"], HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" } },
      }),
    ],
    content: value,
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Lesson text",
        ...(aria["aria-describedby"] ? { "aria-describedby": aria["aria-describedby"] } : {}),
        ...(aria["aria-invalid"] ? { "aria-invalid": "true" } : {}),
        class: cn("min-h-56 px-4 py-3 outline-none", RICH_TEXT_CLASS),
      },
    },
    onUpdate: ({ editor }) => onChangeRef.current(editor.isEmpty ? "" : editor.getHTML()),
    onBlur: () => onBlur?.(),
  });

  // Load new content when the form is reset (e.g. after saving or opening another lesson).
  React.useEffect(() => {
    if (!editor) return;
    const current = editor.isEmpty ? "" : editor.getHTML();
    if (value !== current) editor.commands.setContent(value || "", { emitUpdate: false });
  }, [editor, value]);

  return (
    <div className="overflow-hidden rounded-[var(--radius-staff)] border border-line bg-white focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
      {editor ? <Toolbar editor={editor} /> : <div className="h-11 border-b border-line bg-lavender/50" />}
      <div className="relative">
        {editor?.isEmpty && (
          <p aria-hidden className="pointer-events-none absolute left-4 top-3 text-[15px] text-slate/70">
            {placeholder}
          </p>
        )}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const chain = () => editor.chain().focus();

  const setLink = () => {
    const previous = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link address (https://…)", previous ?? "https://");
    if (url === null) return;
    if (!url.trim() || url.trim() === "https://") return void chain().extendMarkRange("link").unsetLink().run();
    if (!/^(https?:\/\/|mailto:)/i.test(url.trim())) return void window.alert("Use a full address starting with https://");
    chain().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  return (
    <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 border-b border-line bg-lavender/50 px-1.5 py-1">
      <Tool label="Bold" active={state.bold} onClick={() => chain().toggleBold().run()} icon={Bold} />
      <Tool label="Italic" active={state.italic} onClick={() => chain().toggleItalic().run()} icon={Italic} />
      <Tool label="Underline" active={state.underline} onClick={() => chain().toggleUnderline().run()} icon={Underline} />
      <Tool label="Strikethrough" active={state.strike} onClick={() => chain().toggleStrike().run()} icon={Strikethrough} />
      <Sep />
      <Tool label="Heading" active={state.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()} icon={Heading2} />
      <Tool label="Subheading" active={state.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()} icon={Heading3} />
      <Sep />
      <Tool label="Bulleted list" active={state.bullet} onClick={() => chain().toggleBulletList().run()} icon={List} />
      <Tool label="Numbered list" active={state.ordered} onClick={() => chain().toggleOrderedList().run()} icon={ListOrdered} />
      <Tool label="Quote" active={state.quote} onClick={() => chain().toggleBlockquote().run()} icon={Quote} />
      <Tool label="Divider" onClick={() => chain().setHorizontalRule().run()} icon={Minus} />
      <Sep />
      <Tool label="Add link" active={state.link} onClick={setLink} icon={Link2} />
      {state.link && <Tool label="Remove link" onClick={() => chain().extendMarkRange("link").unsetLink().run()} icon={Unlink} />}
      <span className="ml-auto flex">
        <Tool label="Undo" disabled={!state.canUndo} onClick={() => chain().undo().run()} icon={Undo2} />
        <Tool label="Redo" disabled={!state.canRedo} onClick={() => chain().redo().run()} icon={Redo2} />
      </span>
    </div>
  );
}

function Tool({
  label,
  icon: Icon,
  onClick,
  active,
  disabled,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active ?? undefined}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid size-8 place-items-center rounded-md text-slate hover:bg-white hover:text-ink disabled:opacity-30",
        active && "bg-white text-primary shadow-sm",
      )}
    >
      <Icon className="size-4" />
    </button>
  );
}

const Sep = () => <span aria-hidden className="mx-1 h-5 w-px bg-line" />;
