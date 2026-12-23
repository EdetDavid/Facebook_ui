import { type Action, type Person } from "./data";
export const titles: Record<string, string> = {
  login: "Log in to Flexbook",
  register: "Create a Flexbook account",
  recover: "Reset your password",
  reset: "Choose a new password",
  profile: "Edit profile",
  compose: "Create post",
  edit: "Edit post",
  settings: "Settings",
  notifications: "Notifications",
  messages: "Messages",
};
export function Account({
  mode,
  go,
  act,
  me,
}: {
  mode: string;
  go: (v: string) => void;
  act: Action;
  me: Person;
}) {
  const profile = mode === "profile",
    register = mode === "register",
    login = mode === "login",
    recover = mode === "recover";
  return (
    <form
      method="post"
      onSubmit={async (e) => {
        e.preventDefault();
        const fields = Object.fromEntries(new FormData(e.currentTarget));
        if (mode === "reset") {
          const [, uid, token] = location.hash.split("/");
          fields.uid = uid;
          fields.token = token;
        }
        if (
          await act(
            mode,
            fields,
            recover
              ? "If the account exists, check your email."
              : profile
                ? "Profile updated"
                : "Welcome to Flexbook",
          )
        ) {
          if (mode === "reset") history.replaceState(null, "", "/");
          go(recover ? "login" : "");
        }
      }}
    >
      {!profile && (
        <p>
          Flexbook is an independent prototype. Use a unique password and test
          details.
        </p>
      )}
      {(profile || register) && (
        <label>
          Display name
          <input
            required
            maxLength={60}
            name="name"
            defaultValue={profile ? me.name : ""}
          />
        </label>
      )}
      {profile && (
        <>
          <label>
            About you
            <textarea maxLength={200} name="bio" defaultValue={me.bio} />
          </label>
          <label>
            Profile picture
            <input
              type="file"
              name="file"
              accept="image/jpeg,image/png,image/webp"
            />
          </label>
        </>
      )}
      {(register || login) && (
        <label>
          Username
          <input
            required
            autoComplete="username"
            name="username"
            maxLength={150}
          />
        </label>
      )}
      {(register || recover) && (
        <label>
          Email
          <input type="email" required name="email" autoComplete="email" />
        </label>
      )}
      {!profile && !recover && (
        <label>
          Password
          <input
            type="password"
            required
            minLength={login ? 1 : 8}
            name="password"
            autoComplete={login ? "current-password" : "new-password"}
          />
        </label>
      )}
      <button className="primary">
        {profile ? "Save profile" : recover ? "Send reset email" : titles[mode]}
      </button>
      {login && (
        <button type="button" onClick={() => go("recover")}>
          Forgot password?
        </button>
      )}
      {!profile && (
        <button
          className="soft"
          type="button"
          onClick={() => go(login ? "register" : "login")}
        >
          {login ? "Create new account" : "Back to login"}
        </button>
      )}
    </form>
  );
}
