import { useCallback, useEffect, useRef, useState } from "react";
import {
  House,
  Users,
  Search,
  Bell,
  MessageCircle,
  Bookmark,
  Settings,
  Moon,
  Sun,
  LogOut,
  UserRound,
  Images,
  Smile,
  Plus,
  Send,
  Hash,
  UserPlus,
  Check,
  Globe,
  Video,
  ChevronDown,
} from "lucide-react";
import { Avatar, Card, Composer, Dialog } from "./Components";
import { Account, titles } from "./Account";
import {
  age,
  send,
  guest,
  getLocal,
  localPost,
  endpoint,
  type Feed,
  type Post,
  type Action,
  type Person,
} from "./data";

const empty: Feed = {
  me: null,
  people: [],
  posts: [],
  blocked: [],
  events: [],
  following: [],
};
function theme() {
  try {
    return localStorage.getItem("theme") === "dark";
  } catch {
    return false;
  }
}
const links = [
  ["Home", House],
  ["People", Users],
  ["Videos", Video],
  ["Saved", Bookmark],
] as const;
export default function App() {
  const [data, setData] = useState(empty),
    [locals, setLocal] = useState(getLocal),
    [offline, setOffline] = useState(false),
    [loading, load] = useState(true);
  const [page, setPage] = useState(
      location.search.match(/^\?post=\d+$/) ? "Shared post" : "Home",
    ),
    [query, search] = useState(""),
    [following, filter] = useState(false);
  const [modal, go] = useState(
      location.hash.startsWith("#reset/") ? "reset" : "",
    ),
    [target, select] = useState(0),
    [chat, talk] = useState(0),
    [edit, setEdit] = useState<Post>();
  const [dark, toggle] = useState(theme),
    [toast, notify] = useState(""),
    [busy, setBusy] = useState(false);
  const serial = useRef(0),
    searchbox = useRef<HTMLInputElement>(null);
  const refresh = useCallback(async () => {
    const current = ++serial.current;
    try {
      const res = await fetch(
        endpoint + (page === "Shared post" ? location.search : ""),
        { cache: "no-store" },
      );
      if (!res.ok) throw Error();
      const body = await res.json();
      if (current === serial.current) {
        setData(body);
        setOffline(false);
      }
    } catch {
      if (current === serial.current) setOffline(true);
    } finally {
      load(false);
    }
  }, [page]);
  useEffect(() => {
    refresh();
    const poll = setInterval(() => {
      if (!document.hidden) refresh();
    }, 15000);
    return () => clearInterval(poll);
  }, [refresh]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {
      /* session only */
    }
  }, [dark]);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => notify(""), 4500);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  useEffect(() => {
    function onBack() {
      setPage(location.search.match(/^\?post=\d+$/) ? "Shared post" : "Home");
      search("");
      go("");
    }
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);
  const person = (id: number) => data.people.find((p) => p.id === id) ?? guest;
  const me = person(data.me ?? 0);
  const others = data.people.filter((p) => p.id !== me.id).reverse();
  const posts =
    me.id || page === "Shared post" ? data.posts : [...locals, ...data.posts];
  function navigate(name: string) {
    if (page === "Shared post" && name !== "Shared post")
      history.replaceState(null, "", "/");
    setPage(name);
    search("");
    filter(false);
    go("");
    window.scrollTo(0, 0);
  }
  function profile(id: number) {
    select(id);
    navigate("Profile");
  }
  function compose(p?: Post) {
    setEdit(p);
    go(p ? "edit" : "compose");
  }
  function open(name: string, id = 0) {
    if (!me.id && ["messages", "notifications", "profile"].includes(name)) {
      go("login");
      return;
    }
    talk(id);
    go(name);
    if (["messages", "notifications"].includes(name))
      act("read", { kind: name });
  }
  const act: Action = async (action, fields = {}, notice = "") => {
    if (busy) return false;
    setBusy(true);
    notify("");
    try {
      if (!me.id && (action === "publish" || Number(fields.id) < 0)) {
        const next =
          action === "publish"
            ? [localPost(String(fields.text)), ...locals]
            : locals
                .filter((p) => action !== "delete" || p.id !== fields.id)
                .map((p) => {
                  if (p.id !== fields.id) return p;
                  switch (action) {
                    case "edit":
                      return { ...p, text: String(fields.text) };
                    case "like":
                    case "unlike":
                      return {
                        ...p,
                        liked: action === "like",
                        likes: action === "like" ? 1 : 0,
                      };
                    case "save":
                    case "unsave":
                      return { ...p, saved: action === "save" };
                    case "comment":
                      return {
                        ...p,
                        comments: [
                          ...p.comments,
                          {
                            id: Date.now(),
                            author: 0,
                            parent: Number(fields.parent) || null,
                            text: String(fields.text),
                            created: new Date().toISOString(),
                          },
                        ],
                      };
                    default:
                      return p;
                  }
                });
        try {
          localStorage.setItem("flexbook-local-v2", JSON.stringify(next));
        } catch {
          throw Error(
            "Browser storage is unavailable. Your change was not saved.",
          );
        }
        setLocal(next);
      } else {
        if (
          !me.id &&
          !["register", "login", "recover", "reset"].includes(action)
        ) {
          go("login");
          return false;
        }
        await send(action, fields);
        if (action === "logout") setData(empty);
        await refresh();
      }
      if (
        ["login", "register", "logout", "block", "publish", "reset"].includes(
          action,
        )
      )
        navigate("Home");
      if (notice) notify(notice);
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : "Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const needle = query.trim().toLowerCase();
  const visible = posts.filter((p) => {
    if (
      (page === "Saved" && !p.saved) ||
      (page === "Profile" && p.author !== target) ||
      (page === "Videos" && p.media !== "video") ||
      (following && !data.following.includes(p.author))
    )
      return false;
    return [p.text, person(p.author).name, person(p.author).username]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });
  const highlights = posts.filter((p) => p.media === "image").slice(0, 4);
  const tags = Array.from(
    new Set(posts.flatMap((p) => p.text.match(/#[\p{L}\d_]+/gu) ?? [])),
  ).slice(0, 5);
  const follow = (p: Person) => {
    const active = data.following.includes(p.id);
    return (
      <button
        className="soft end"
        onClick={() => act(active ? "unfollow" : "follow", { target: p.id })}
      >
        {active ? <Check /> : <UserPlus />}
        {active ? "Following" : "Follow"}
      </button>
    );
  };
  const personLink = (p: Person) => (
    <button className="row" onClick={() => profile(p.id)}>
      <Avatar person={p} />
      <span>
        {p.name}
        <small>@{p.username}</small>
      </span>
    </button>
  );
  const messages = data.events.filter((e) => e.message);
  const selected = person(target);
  const status = toast && (
    <div className="toast" role="status">
      {toast}
    </div>
  );
  const switchTheme = (
    <button onClick={() => toggle(!dark)}>
      {dark ? <Sun /> : <Moon />}
      {dark ? "Light" : "Dark"} mode
    </button>
  );
  const home = page === "Home" && !needle;
  function find(value: string) {
    navigate("Home");
    search(value);
  }
  return (
    <>
      <header>
        <div className="bar">
          <div className="brand">
            <button className="logo" onClick={() => navigate("Home")}>
              flexbook
            </button>
            <label className="search">
              <Search />
              <input
                ref={searchbox}
                aria-label="Search Flexbook"
                placeholder="Search Flexbook"
                type="search"
                value={query}
                onChange={(e) => {
                  if (page === "People") search(e.target.value);
                  else find(e.target.value);
                }}
              />
            </label>
          </div>
          <nav>
            {links.map(([name, Icon]) => (
              <button
                key={name}
                title={name}
                aria-label={name}
                aria-current={page === name ? "page" : undefined}
                onClick={() => navigate(name)}
              >
                <Icon />
              </button>
            ))}
            <button
              className="mobile"
              aria-label="My profile"
              onClick={() => profile(me.id)}
            >
              <UserRound />
            </button>
          </nav>
          <div className="tools">
            {(["messages", "notifications"] as const).map((name) => (
              <button
                key={name}
                className="round"
                aria-label={titles[name]}
                onClick={() => open(name)}
              >
                {name === "messages" ? <MessageCircle /> : <Bell />}
                {data.events.some(
                  (e) =>
                    !e.read &&
                    e.recipient_id === me.id &&
                    e.message === (name === "messages"),
                ) && <i />}
              </button>
            ))}
            {!me.id && (
              <button className="primary" onClick={() => go("login")}>
                Log in
              </button>
            )}
            <button
              className="account"
              aria-label="Account settings"
              onClick={() => go("settings")}
            >
              <Avatar person={me} />
              <ChevronDown size={14} />
            </button>
          </div>
        </div>
      </header>
      <main>
        <aside className="left">
          {personLink(me)}
          <hr />
          {links.map(([name, Icon]) => (
            <button
              key={name}
              className={page === name ? "active" : ""}
              onClick={() => navigate(name)}
            >
              <Icon />
              {name === "Home" ? "News Feed" : name}
            </button>
          ))}
          <button onClick={() => open("messages")}>
            <MessageCircle />
            Messages
          </button>
          <button onClick={() => go("settings")}>
            <Settings />
            Settings
          </button>
          <hr />
          {switchTheme}
          <small>Flexbook · Independent prototype</small>
        </aside>
        <section aria-label="Feed">
          {offline && (
            <div className="card pad" role="alert">
              Server unavailable. <button onClick={refresh}>Retry</button>
            </div>
          )}
          {page === "Home" && (
            <>
              {home && highlights.length > 0 && (
                <div className="stories">
                  <button className="create" onClick={() => compose()}>
                    <span>
                      <Plus />
                    </span>
                    Create post
                  </button>
                  {highlights.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        history.pushState(null, "", "/?post=" + p.id);
                        navigate("Shared post");
                      }}
                    >
                      <img src={endpoint + "?media=" + p.id} alt="" />
                      <Avatar person={person(p.author)} />
                      <span>{person(p.author).name}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="card composer">
                <div className="row">
                  <Avatar person={me} />
                  <button className="prompt" onClick={() => compose()}>
                    What's on your mind
                    {me.id ? ", " + me.name.split(" ")[0] : ""}?
                  </button>
                </div>
                <div className="actions">
                  <button onClick={() => (me.id ? compose() : go("login"))}>
                    <Images color="#16a364" />
                    Photo/video
                  </button>
                  <button onClick={() => compose()}>
                    <Smile color="#e69b09" />
                    Feeling/activity
                  </button>
                </div>
                {!me.id && (
                  <small>
                    Guest posts stay in this browser.{" "}
                    <button onClick={() => go("register")}>
                      Create an account
                    </button>{" "}
                    to share.
                  </small>
                )}
              </div>
              <div className="row tabs">
                <button aria-pressed={!following} onClick={() => filter(false)}>
                  <Globe />
                  All posts
                </button>
                <button
                  aria-pressed={following}
                  onClick={() => (me.id ? filter(true) : go("login"))}
                >
                  <Users />
                  Following
                </button>
              </div>
            </>
          )}
          {!home && (
            <div className="row heading">
              <h1>{needle ? "Search results" : page}</h1>
              <button className="end" onClick={() => navigate("Home")}>
                Back to feed
              </button>
            </div>
          )}
          {page === "Profile" && (
            <div className="card pad stack">
              {personLink(selected)}
              <p>{selected.bio}</p>
              {target === me.id ? (
                <button className="primary" onClick={() => open("profile")}>
                  {me.id ? "Edit profile" : "Log in"}
                </button>
              ) : (
                <div className="row wrap">
                  <button onClick={() => open("messages", target)}>
                    Message
                  </button>
                  <button
                    onClick={() => {
                      if (confirm("Block this person?"))
                        act("block", { target }, "Blocked");
                    }}
                  >
                    Block
                  </button>
                  {follow(selected)}
                </div>
              )}
            </div>
          )}
          {loading ? (
            <div className="card pad" role="status">
              Loading feed…
            </div>
          ) : page === "People" ? (
            <div className="card pad stack">
              {others
                .filter((p) =>
                  (p.name + p.username).toLowerCase().includes(needle),
                )
                .map((p) => (
                  <div className="row" key={p.id}>
                    {personLink(p)}
                    {follow(p)}
                  </div>
                ))}
              {!others.length && "No other members yet."}
            </div>
          ) : (
            <>
              {!visible.length && (
                <div className="card pad">
                  {needle
                    ? "No posts match your search."
                    : page === "Shared post"
                      ? "This post is unavailable."
                      : following
                        ? "Follow people to see their posts here."
                        : "No posts here yet."}
                </div>
              )}
              {visible.map((p) => (
                <Card
                  key={p.id}
                  p={p}
                  me={me}
                  act={act}
                  person={person}
                  profile={profile}
                  edit={() => compose(p)}
                  share={async () => {
                    const url = location.origin + "/?post=" + p.id;
                    try {
                      await navigator.clipboard.writeText(url);
                      notify("Link copied. Audience settings still apply.");
                    } catch {
                      prompt("Copy post link", url);
                    }
                  }}
                />
              ))}
            </>
          )}
        </section>
        <aside className="right">
          <h3>People you may know</h3>
          {others
            .filter((p) => !data.following.includes(p.id))
            .slice(0, 2)
            .map((p) => (
              <div className="row suggestion" key={p.id}>
                {personLink(p)}
                {follow(p)}
              </div>
            ))}
          <hr />
          <div className="row">
            <h3>Contacts</h3>
            <button
              className="end"
              aria-label="Find people"
              onClick={() => {
                navigate("People");
                searchbox.current?.focus();
              }}
            >
              <Search />
            </button>
          </div>
          {others.slice(0, 7).map((p) => (
            <button
              className="row"
              key={p.id}
              onClick={() => open("messages", p.id)}
            >
              <Avatar person={p} />
              {p.name}
              <MessageCircle className="end" size={16} />
            </button>
          ))}
          {!!tags.length && (
            <>
              <hr />
              <h3>Trending topics</h3>
              {tags.map((tag) => (
                <button key={tag} onClick={() => find(tag)}>
                  <Hash />
                  {tag.slice(1)}
                </button>
              ))}
            </>
          )}
        </aside>
      </main>
      {modal ? (
        <Dialog key={modal} title={titles[modal]} close={() => go("")}>
          {modal === "settings" ? (
            <div className="stack">
              {personLink(me)}
              {switchTheme}
              <button onClick={() => open("profile")}>Edit profile</button>
              {data.blocked.map((p) => (
                <button
                  key={p.id}
                  onClick={() => act("unblock", { target: p.id })}
                >
                  Unblock @{p.username}
                </button>
              ))}
              {me.id ? (
                <button onClick={() => act("logout")}>
                  <LogOut />
                  Log out
                </button>
              ) : (
                <button onClick={() => go("login")}>Log in</button>
              )}
            </div>
          ) : modal === "notifications" ? (
            <div className="stack">
              {data.events
                .filter((e) => !e.message)
                .map((e) => (
                  <p key={e.id}>
                    <b>{person(e.sender_id).name}</b> {e.text}
                    <small>{age(e.created)}</small>
                  </p>
                ))}
              {!data.events.some((e) => !e.message) && "No notifications yet."}
            </div>
          ) : modal === "messages" ? (
            <div className="stack">
              <select
                aria-label="Recipient"
                value={chat}
                onChange={(e) => talk(Number(e.target.value))}
              >
                <option value={0}>Choose a contact</option>
                {others.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (@{p.username})
                  </option>
                ))}
              </select>
              {chat ? (
                <>
                  {messages
                    .filter((e) => [e.sender_id, e.recipient_id].includes(chat))
                    .reverse()
                    .map((e) => (
                      <div className="bubble" key={e.id}>
                        <strong>{person(e.sender_id).name}</strong>
                        <p>{e.text}</p>
                        <small>{age(e.created)}</small>
                      </div>
                    ))}
                  <form
                    method="post"
                    className="row"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = e.currentTarget;
                      if (
                        await act("message", {
                          text: String(new FormData(f).get("text")),
                          target: chat,
                        })
                      )
                        f.reset();
                    }}
                  >
                    <input
                      name="text"
                      aria-label="Message"
                      placeholder="Write a message"
                      maxLength={1000}
                      required
                    />
                    <button aria-label="Send message">
                      <Send />
                    </button>
                  </form>
                </>
              ) : (
                others.map((p) => (
                  <button key={p.id} onClick={() => talk(p.id)}>
                    <Avatar person={p} />
                    <span>
                      {p.name}
                      <small>
                        {
                          messages.find((e) =>
                            [e.sender_id, e.recipient_id].includes(p.id),
                          )?.text
                        }
                      </small>
                    </span>
                  </button>
                ))
              )}
            </div>
          ) : ["compose", "edit"].includes(modal) ? (
            <Composer
              initial={edit}
              me={me}
              close={() => go("")}
              act={act}
              login={() => go("login")}
            />
          ) : (
            <Account me={me} act={act} mode={modal} go={go} />
          )}
          {busy && <small>Saving…</small>}
          {status}
        </Dialog>
      ) : (
        status
      )}
    </>
  );
}
