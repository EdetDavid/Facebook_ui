import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Globe,
  Lock,
  Users,
  Send,
  ThumbsUp,
  MessageCircle,
  Share2,
  Bookmark,
  Ellipsis,
  X,
  ImagePlus,
  Smile,
  Trash2,
  Flag,
  Pencil,
} from "lucide-react";
import {
  age,
  endpoint,
  type Person,
  type Action,
  type Post,
  type Fields,
} from "./data";
export function Avatar({ person: p }: { person: Person }) {
  return p.photo ? (
    <img
      className="avatar"
      src={endpoint + "?avatar=" + p.id + "&v=" + p.photo}
      alt=""
    />
  ) : (
    <span className="avatar">{p.name.slice(0, 1).toUpperCase()}</span>
  );
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <div className="row heading">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Composer({
  initial,
  me,
  act,
  close,
  login,
}: {
  initial?: Post;
  me: Person;
  act: Action;
  close: () => void;
  login: () => void;
}) {
  const [file, setFile] = useState<File>(),
    [url, setUrl] = useState(""),
    [text, set] = useState(initial?.text ?? ""),
    [audience, choose] = useState(initial?.audience ?? "public");
  useEffect(() => {
    if (!file) return;
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <form
      method="post"
      onSubmit={async (e) => {
        e.preventDefault();
        const fields: Fields = { text, audience };
        if (initial) fields.id = initial.id;
        if (file) fields.file = file;
        if (
          await act(
            initial ? "edit" : "publish",
            fields,
            initial
              ? "Changes saved"
              : me.id
                ? "Post published"
                : "Saved in this browser",
          )
        )
          close();
      }}
    >
      <div className="row">
        <Avatar person={me} />
        <div>
          <strong>{me.name}</strong>
          {me.id ? (
            <select
              aria-label="Audience"
              value={audience}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="public">Public</option>
              <option value="followers">Followers</option>
              <option value="private">Only me</option>
            </select>
          ) : (
            <small>Only saved in this browser</small>
          )}
        </div>
      </div>
      <textarea
        autoFocus
        placeholder="What's on your mind?"
        aria-label="Write a post"
        value={text}
        onChange={(e) => set(e.target.value)}
        maxLength={1000}
        rows={4}
      />
      {file &&
        (file.type.startsWith("video") ? (
          <video src={url} controls />
        ) : (
          <img src={url} alt="Preview" />
        ))}
      <div className="row wrap">
        {me.id ? (
          <label className="file">
            <ImagePlus /> Photo / video
            <input
              aria-label="Photo or video"
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4"
              onChange={(e) => setFile(e.target.files?.[0])}
            />
          </label>
        ) : (
          <button type="button" onClick={login}>
            Sign in for uploads
          </button>
        )}
        <Smile />
        {["❤️", "😂", "🎉", "😊"].map((x) => (
          <button
            type="button"
            key={x}
            onClick={() => set((text + x).slice(0, 1000))}
          >
            {x}
          </button>
        ))}
        <small>{text.length}/1000</small>
      </div>
      {file && (
        <button type="button" onClick={() => setFile(undefined)}>
          Remove {file.name}
        </button>
      )}
      <button className="primary" disabled={!text.trim()}>
        {initial ? "Save changes" : "Post"}
      </button>
    </form>
  );
}
export function Card({
  p,
  me,
  person,
  profile,
  act,
  edit,
  share,
}: {
  p: Post;
  me: Person;
  person: (id: number) => Person;
  profile: (id: number) => void;
  act: Action;
  edit: () => void;
  share: () => void;
}) {
  const author = person(p.author),
    [open, toggle] = useState(false),
    [menu, show] = useState(false),
    [comment, set] = useState(""),
    [parent, reply] = useState<number | undefined>();
  const owner = me.id === author.id;
  const Audience =
    p.audience === "public" ? Globe : p.audience === "followers" ? Users : Lock;
  const media = endpoint + "?media=" + p.id;
  return (
    <article className="card">
      <div className="row pad">
        <button className="row" onClick={() => profile(p.author)}>
          <Avatar person={author} />
          <span>
            {author.name}
            <small>
              {age(p.created)} · <Audience size={13} /> {p.audience}
            </small>
          </span>
        </button>
        <button
          className="end"
          aria-label="Post options"
          aria-expanded={menu}
          onClick={() => show(!menu)}
        >
          <Ellipsis />
        </button>
      </div>
      {menu && (
        <div className="row wrap options">
          <button
            onClick={() => {
              act(
                p.saved ? "unsave" : "save",
                { id: p.id },
                p.saved ? "Removed from saved" : "Post saved",
              );
              show(false);
            }}
          >
            <Bookmark />
            {p.saved ? "Unsave" : "Save"}
          </button>
          {owner ? (
            <>
              <button onClick={edit}>
                <Pencil />
                Edit
              </button>
              <button
                onClick={() => {
                  if (confirm("Delete this post?"))
                    act("delete", { id: p.id }, "Post deleted");
                }}
              >
                <Trash2 />
                Delete
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                const text = prompt("Why are you reporting this post?");
                if (text)
                  act("report", { id: p.id, text }, "Report sent for review");
                show(false);
              }}
            >
              <Flag />
              Report
            </button>
          )}
        </div>
      )}
      <p className="postText">{p.text}</p>
      {p.media === "image" ? (
        <img
          className="media"
          loading="lazy"
          src={media}
          alt={"Photo shared by " + author.name}
        />
      ) : p.media === "video" ? (
        <video className="media" src={media} controls preload="metadata" />
      ) : null}
      <div className="row counts">
        <span className="reaction">
          <ThumbsUp size={13} />
        </span>
        {p.likes || "Be the first to like this"}
        <button className="end" onClick={() => toggle(!open)}>
          {p.comments.length} {p.comments.length === 1 ? "comment" : "comments"}
        </button>
      </div>
      <div className="actions">
        <button
          aria-pressed={p.liked}
          onClick={() => act(p.liked ? "unlike" : "like", { id: p.id })}
        >
          <ThumbsUp />
          {p.liked ? "Liked" : "Like"}
        </button>
        <button aria-expanded={open} onClick={() => toggle(!open)}>
          <MessageCircle />
          Comment
        </button>
        {p.id > 0 && (
          <button onClick={share}>
            <Share2 />
            Share
          </button>
        )}
      </div>
      {open && (
        <div className="comments">
          {p.comments.map((c) => (
            <div key={c.id} className={c.parent ? "reply" : ""}>
              <div className="bubble">
                <strong>{person(c.author).name}</strong>{" "}
                {c.parent && (
                  <small>
                    Reply to{" "}
                    {
                      person(
                        p.comments.find((x) => x.id === c.parent)?.author ?? 0,
                      ).name
                    }
                  </small>
                )}
                <p>{c.text}</p>
              </div>
              <small>
                {age(c.created)}{" "}
                {!c.parent && (
                  <button onClick={() => reply(c.id)}>Reply</button>
                )}
              </small>
            </div>
          ))}
          {parent !== undefined && (
            <button onClick={() => reply(undefined)}>
              Replying to{" "}
              {
                person(p.comments.find((x) => x.id === parent)?.author ?? 0)
                  .name
              }{" "}
              <X />
            </button>
          )}
          <form
            method="post"
            className="row"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await act("comment", {
                  id: p.id,
                  text: comment,
                  parent: parent ?? "",
                })
              ) {
                set("");
                reply(undefined);
              }
            }}
          >
            <input
              aria-label="Comment"
              placeholder="Write a comment…"
              maxLength={300}
              value={comment}
              onChange={(e) => set(e.target.value)}
            />
            <button aria-label="Send comment" disabled={!comment.trim()}>
              <Send />
            </button>
          </form>
        </div>
      )}
    </article>
  );
}
