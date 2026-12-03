const API =
  location.protocol === "file:" || !["", "8000"].includes(location.port)
    ? `http://${location.hostname || "localhost"}:8000`
    : "";
const $ = (id) => document.getElementById(id);
let mode = "in";

// Already signed in? Go straight to the app.
(async () => {
  const t = localStorage.getItem("rv_token");
  if (!t) return;
  try {
    const r = await fetch(`${API}/api/auth/me`, { headers: { Authorization: "Bearer " + t } });
    if (r.ok) location.replace("index.html");
  } catch { /* backend offline: stay on login */ }
})();

function setMode(m) {
  mode = m;
  const up = m === "up";
  $("tabIn").setAttribute("aria-selected", String(!up));
  $("tabUp").setAttribute("aria-selected", String(up));
  $("nameWrap").hidden = !up;
  $("ttl").textContent = up ? "Create your account" : "Welcome back";
  $("sub").textContent = up ? "It takes less than a minute." : "Sign in to start sorting your waste.";
  $("submit").textContent = up ? "Create account" : "Sign in";
  $("password").autocomplete = up ? "new-password" : "current-password";
  say("");
}
function say(text, ok = false) {
  $("msg").textContent = text;
  $("msg").className = "msg" + (ok ? " ok" : "");
}
$("tabIn").onclick = () => setMode("in");
$("tabUp").onclick = () => setMode("up");
$("toggle").onclick = () => {
  const show = $("password").type === "password";
  $("password").type = show ? "text" : "password";
  $("toggle").textContent = show ? "Hide" : "Show";
};

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = $("name").value.trim(), email = $("email").value.trim(), password = $("password").value;
  ["name", "email", "password"].forEach((i) => $(i).classList.remove("bad"));
  if (mode === "up" && name.length < 2) { $("name").classList.add("bad"); return say("Please enter your name."); }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { $("email").classList.add("bad"); return say("Please enter a valid email."); }
  if (password.length < (mode === "up" ? 8 : 1)) { $("password").classList.add("bad"); return say(mode === "up" ? "Password must be at least 8 characters." : "Please enter your password."); }

  $("submit").disabled = true;
  say(mode === "up" ? "Creating your account…" : "Signing in…", true);
  try {
    const res = await fetch(`${API}/api/auth/${mode === "up" ? "register" : "login"}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mode === "up" ? { name, email, password } : { email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || "Something went wrong. Try again.");
    localStorage.setItem("rv_token", data.token);
    localStorage.setItem("rv_user", JSON.stringify(data.user));
    say("Success! Taking you in…", true);
    location.replace("index.html");
  } catch (err) {
    say(err instanceof TypeError ? "Can't reach the server. Start the backend (uvicorn) and try again." : err.message);
    $("submit").disabled = false;
  }
});
