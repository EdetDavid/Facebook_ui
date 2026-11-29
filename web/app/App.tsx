import { useEffect, useMemo, useState } from "react";

type Post = {
  id: string;
  author: string;
  initials: string;
  color: string;
  time: string;
  text: string;
  likes: number;
  liked: boolean;
  comments: string[];
  group: "community" | "following";
};

const starterPosts: Post[] = [
  {
    id: "welcome", author: "Maya Okon", initials: "MO", color: "bg-violet-100 text-violet-700",
    time: "2 hours ago", text: "A little reminder to share what you're building. The small wins count too. What made you smile this week?",
    likes: 18, liked: false, comments: ["A new project finally clicked for me!"], group: "following",
  },
  {
    id: "garden", author: "Community Garden", initials: "CG", color: "bg-emerald-100 text-emerald-700",
    time: "Yesterday", text: "Our Saturday meetup is on! Bring a friend, a bottle of water, and any ideas you have for the next planting day. 🌿",
    likes: 31, liked: false, comments: [], group: "community",
  },
  {
    id: "design", author: "Tobi Ade", initials: "TA", color: "bg-orange-100 text-orange-700",
    time: "Yesterday", text: "I put together a few sketches for our neighborhood reading corner. Would love to hear what everyone thinks.",
    likes: 12, liked: false, comments: ["This sounds lovely."], group: "following",
  },
];

const storageKey = "flexbook-demo-posts-v1";

function Avatar({ initials, color, size = "md" }: { initials: string; color: string; size?: "sm" | "md" }) {
  return <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold ${color} ${size === "sm" ? "h-9 w-9 text-xs" : "h-11 w-11 text-sm"}`}>{initials}</span>;
}

export default function Home() {
  const [posts, setPosts] = useState<Post[]>(starterPosts);
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"all" | "following">("all");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setPosts(parsed as Post[]);
      }
    } catch { /* Use demo content when storage is unavailable. */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) {
      try { localStorage.setItem(storageKey, JSON.stringify(posts)); }
      catch { /* The demo still works when browser storage is unavailable. */ }
    }
  }, [posts, ready]);

  const visiblePosts = useMemo(() => posts.filter((post) => {
    const matchesTab = tab === "all" || post.group === "following";
    const query = search.trim().toLowerCase();
    return matchesTab && (!query || `${post.author} ${post.text}`.toLowerCase().includes(query));
  }), [posts, search, tab]);

  function publish() {
    const text = draft.trim();
    if (!text) return;
    setPosts((current) => [{
      id: crypto.randomUUID(), author: "You", initials: "YO", color: "bg-indigo-100 text-indigo-700",
      time: "Just now", text, likes: 0, liked: false, comments: [], group: "following",
    }, ...current]);
    setDraft("");
    setTab("all");
  }

  function toggleLike(id: string) {
    setPosts((current) => current.map((post) => post.id === id
      ? { ...post, liked: !post.liked, likes: post.likes + (post.liked ? -1 : 1) }
      : post));
  }

  function addComment(id: string) {
    const text = commentDrafts[id]?.trim();
    if (!text) return;
    setPosts((current) => current.map((post) => post.id === id
      ? { ...post, comments: [...post.comments, text] }
      : post));
    setCommentDrafts((current) => ({ ...current, [id]: "" }));
    setOpenComments((current) => ({ ...current, [id]: true }));
  }

  return <div className="min-h-screen">
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
        <a href="#top" className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-indigo-700" aria-label="Flexbook home">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-lg text-white">f</span> Flexbook
        </a>
        <label className="ml-auto w-full max-w-xs">
          <span className="sr-only">Search posts</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search posts" className="w-full rounded-full bg-slate-100 px-4 py-2 text-sm placeholder:text-slate-500" />
        </label>
        <Avatar initials="YO" color="bg-indigo-100 text-indigo-700" size="sm" />
      </div>
    </header>

    <main id="top" className="mx-auto grid max-w-6xl gap-6 px-4 py-7 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)_240px]">
      <aside className="hidden lg:block">
        <div className="sticky top-24 space-y-1">
          <p className="px-3 pb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Your space</p>
          <a href="#feed" className="block rounded-xl bg-indigo-50 px-3 py-3 font-semibold text-indigo-700">⌂ &nbsp; Home feed</a>
          <a href="#community" className="block rounded-xl px-3 py-3 font-medium text-slate-700 hover:bg-white">♧ &nbsp; Community</a>
          <p className="px-3 pt-5 text-xs leading-5 text-slate-500">A community demo. Posts and comments are saved in this browser only.</p>
        </div>
      </aside>

      <section id="feed" className="min-w-0 space-y-5" aria-label="Community feed">
        <div className="rounded-2xl bg-gradient-to-r from-indigo-700 to-violet-600 p-6 text-white shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-100">Welcome to Flexbook</p>
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Good conversations start here.</h1>
          <p className="mt-2 max-w-lg text-sm leading-6 text-indigo-100">Share an update, catch up with neighbors, and keep your community close.</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex gap-3"><Avatar initials="YO" color="bg-indigo-100 text-indigo-700" />
            <label className="w-full"><span className="sr-only">Write a post</span>
              <textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={3} maxLength={1000} placeholder="What's on your mind?" className="w-full resize-y rounded-xl bg-slate-100 p-3 text-sm placeholder:text-slate-500" />
            </label>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
            <span className="text-xs text-slate-500">{draft.length}/1000 characters</span>
            <button onClick={publish} disabled={!draft.trim()} className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40">Post update</button>
          </div>
        </div>

        <div className="flex items-center gap-2" aria-label="Feed filters">
          <button onClick={() => setTab("all")} aria-pressed={tab === "all"} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === "all" ? "bg-indigo-600 text-white" : "bg-white text-slate-600"}`}>All posts</button>
          <button onClick={() => setTab("following")} aria-pressed={tab === "following"} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === "following" ? "bg-indigo-600 text-white" : "bg-white text-slate-600"}`}>Following</button>
        </div>

        {visiblePosts.length === 0 && <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-600">No posts match your search.</div>}
        {visiblePosts.map((post) => <article key={post.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3"><Avatar initials={post.initials} color={post.color} />
            <div><h2 className="font-bold text-slate-900">{post.author}</h2><p className="text-xs text-slate-500">{post.time} · {post.group === "community" ? "Community" : "Following"}</p></div>
          </div>
          <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-700">{post.text}</p>
          <div className="mt-5 flex gap-2 border-t border-slate-100 pt-3">
            <button onClick={() => toggleLike(post.id)} aria-pressed={post.liked} className={`rounded-lg px-4 py-2 text-sm font-semibold ${post.liked ? "bg-rose-50 text-rose-600" : "text-slate-600 hover:bg-slate-100"}`}>♥ &nbsp; {post.likes} likes</button>
            <button onClick={() => setOpenComments((current) => ({ ...current, [post.id]: !current[post.id] }))} aria-expanded={!!openComments[post.id]} className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">◌ &nbsp; {post.comments.length} comments</button>
          </div>
          {openComments[post.id] && <div className="space-y-3 border-t border-slate-100 pt-4">
            {post.comments.map((comment, index) => <p key={`${post.id}-${index}`} className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-700">{comment}</p>)}
            <div className="flex gap-2"><label className="flex-1"><span className="sr-only">Comment on {post.author}&apos;s post</span><input value={commentDrafts[post.id] ?? ""} onChange={(event) => setCommentDrafts((current) => ({ ...current, [post.id]: event.target.value }))} onKeyDown={(event) => { if (event.key === "Enter") addComment(post.id); }} maxLength={300} placeholder="Write a comment" className="w-full rounded-lg bg-slate-100 px-3 py-2 text-sm" /></label><button onClick={() => addComment(post.id)} disabled={!commentDrafts[post.id]?.trim()} className="rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white disabled:opacity-40">Send</button></div>
          </div>}
        </article>)}
      </section>

      <aside id="community" className="hidden lg:block"><div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-bold">Around your community</h2>
        <p className="mt-3 text-sm leading-6 text-slate-600">A friendly place for updates, ideas, and local conversations.</p>
        <div className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800"><strong>Tip</strong><p className="mt-1">Share a small win or ask for an idea to get started.</p></div>
      </div></aside>
    </main>
  </div>;
}
