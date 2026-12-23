export type Person = {
  id: number;
  username: string;
  name: string;
  bio: string;
  photo: number;
};
export type Reply = {
  id: number;
  author: number;
  text: string;
  created: string;
  parent: number | null;
};
export type Post = Omit<Reply, "parent"> & {
  audience: string;
  media: string;
  likes: number;
  liked: boolean;
  saved: boolean;
  comments: Reply[];
};
export type Feed = {
  me: number | null;
  people: Person[];
  following: number[];
  blocked: Pick<Person, "id" | "username">[];
  posts: Post[];
  events: {
    id: number;
    sender_id: number;
    recipient_id: number;
    message: boolean;
    text: string;
    read: boolean;
    created: string;
  }[];
};
export type Fields = Record<string, string | number | File>;
export type Action = (
  action: string,
  fields?: Fields,
  notice?: string,
) => Promise<boolean>;
export const guest = {
  id: 0,
  username: "guest",
  name: "Guest",
  bio: "Posts are saved in this browser only.",
  photo: 0,
};
export const endpoint = "/api/feed";
export async function send(action: string, fields: Fields) {
  const body = new FormData();
  body.set("action", action);
  for (const [key, value] of Object.entries(fields))
    body.set(key, typeof value === "number" ? String(value) : value);
  const csrf =
    document.cookie
      .split("; ")
      .find((v) => v.startsWith("csrftoken="))
      ?.slice(10) ?? "";
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "X-CSRFToken": csrf },
    body,
  });
  if (!response.ok)
    throw Error(
      (await response.json().catch(() => null))?.error ||
        "Could not save. Refresh and try again.",
    );
}
export function age(date: string) {
  const mins = Math.floor((Date.now() - Date.parse(date)) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return mins + "m";
  if (mins < 1440) return Math.floor(mins / 60) + "h";
  return new Date(date).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
export function getLocal(): Post[] {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem("flexbook-local-v2") ?? "null",
    );
    if (Array.isArray(saved))
      return saved
        .filter(
          (p) =>
            p &&
            Number.isSafeInteger(p.id) &&
            p.id < 0 &&
            p.author === 0 &&
            typeof p.text === "string" &&
            typeof p.created === "string" &&
            Array.isArray(p.comments) &&
            p.comments.every(
              (c: Reply) =>
                c &&
                typeof c.text === "string" &&
                c.author === 0 &&
                typeof c.created === "string",
            ),
        )
        .map((p) => ({
          ...p,
          audience: "private",
          media: "",
          likes: p.liked ? 1 : 0,
        }));
    const old = JSON.parse(
      localStorage.getItem("flexbook-demo-posts-v1") ?? "[]",
    );
    if (Array.isArray(old))
      return old
        .filter((p) => p?.author === "You" && typeof p.text === "string")
        .map((p, i) => ({
          ...localPost(p.text),
          id: -i - 1,
          comments: (Array.isArray(p.comments) ? p.comments : [])
            .filter((t: unknown) => typeof t === "string")
            .map((text: string, id: number) => ({
              id,
              text,
              author: 0,
              created: new Date().toISOString(),
              parent: null,
            })),
        }));
  } catch {
    /* Invalid or inaccessible browser storage */
  }
  return [];
}
export const localPost = (text: string): Post => ({
  id: -Date.now(),
  author: 0,
  created: new Date().toISOString(),
  text,
  audience: "private",
  media: "",
  likes: 0,
  liked: false,
  saved: false,
  comments: [],
});
