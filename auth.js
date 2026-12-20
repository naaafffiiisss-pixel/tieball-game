import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./auth-config.js";

const configured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
let supabase = null;
let currentUser = null;
if (configured) {
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
}

const style = document.createElement("style");
style.textContent = `
#tieball-auth-trigger{border:1px solid rgba(255,215,0,.55);background:rgba(255,215,0,.12);color:#ffd700;border-radius:10px;padding:8px 13px;font-weight:700;cursor:pointer}
#tieball-auth-trigger:hover{background:rgba(255,215,0,.22)}
#tieball-auth-modal{position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(2,6,18,.82);backdrop-filter:blur(9px);font-family:Arial,sans-serif;color:#f8fafc}
#tieball-auth-modal.open{display:flex}
#tieball-auth-card{width:min(100%,430px);max-height:92vh;overflow:auto;background:linear-gradient(155deg,#172440,#0b1428);border:1px solid rgba(255,215,0,.45);border-radius:20px;padding:25px;box-shadow:0 24px 80px #0009}
#tieball-auth-card h2{color:#ffd700;margin:0 0 7px;text-align:left;font-size:25px}
#tieball-auth-card p{color:#aebbd0;font-size:13px;line-height:1.5}
#tieball-auth-card label{display:block;font-size:12px;color:#cbd5e1;margin:13px 0 6px}
#tieball-auth-card input{width:100%;padding:12px 13px;border:1px solid #34445f;border-radius:10px;background:#081225;color:#fff;outline:none}
#tieball-auth-card input:focus{border-color:#ffd700}
#tieball-auth-card button{width:100%;padding:12px;border:0;border-radius:10px;font-weight:700;cursor:pointer;margin-top:10px}
#tieball-auth-submit{background:#ffd700;color:#101827}
.tieball-auth-social{background:#fff;color:#172033}
#tieball-auth-facebook{background:#1877f2;color:#fff}
#tieball-auth-close{float:right;width:auto;margin:0;padding:4px 9px;background:#ffffff18;color:#fff}
#tieball-auth-message{min-height:20px;color:#fbbf24!important;white-space:pre-wrap}
#tieball-auth-switch,#tieball-auth-reset{background:none;color:#ffd700;padding:7px;width:auto}
#tieball-auth-guest{background:#ffffff12;color:#e2e8f0}
#tieball-auth-divider{text-align:center;color:#8190a8;font-size:12px;margin:14px 0 4px}
#tieball-auth-user{font-size:12px;color:#cbd5e1;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#tieball-auth-signout{width:auto;padding:7px 10px;background:#ffffff12;color:#fff;margin:0}
@media(max-width:480px){#tieball-auth-card{padding:20px}}
`;
document.head.appendChild(style);

const modal = document.createElement("div");
modal.id = "tieball-auth-modal";
modal.innerHTML = `
  <section id="tieball-auth-card" role="dialog" aria-modal="true" aria-labelledby="tieball-auth-title">
    <button id="tieball-auth-close" type="button" aria-label="Close">✕</button>
    <h2 id="tieball-auth-title">TIEBALL Account</h2>
    <p id="tieball-auth-subtitle">Sign in to your player account, or continue as a guest.</p>
    <div id="tieball-auth-config-warning" hidden><p>Authentication is not configured yet. Add your Supabase Project URL and anon key in <b>auth-config.js</b>, then enable Email, Google and Facebook providers in Supabase.</p></div>
    <form id="tieball-auth-form">
      <label for="tieball-auth-email">Email</label><input id="tieball-auth-email" type="email" autocomplete="email" required placeholder="you@example.com">
      <label for="tieball-auth-password">Password</label><input id="tieball-auth-password" type="password" autocomplete="current-password" minlength="8" required placeholder="At least 8 characters">
      <button id="tieball-auth-submit" type="submit">Sign in</button>
    </form>
    <button id="tieball-auth-reset" type="button">Forgot password?</button>
    <div id="tieball-auth-divider">OR CONTINUE WITH</div>
    <button class="tieball-auth-social" id="tieball-auth-google" type="button">Continue with Google</button>
    <button id="tieball-auth-facebook" type="button">Continue with Facebook</button>
    <p id="tieball-auth-message" role="status" aria-live="polite"></p>
    <button id="tieball-auth-switch" type="button">Create an account</button>
    <button id="tieball-auth-guest" type="button">Continue as Guest</button>
  </section>`;
document.body.appendChild(modal);

const $ = id => document.getElementById(id);
const trigger = document.createElement("button");
trigger.id = "tieball-auth-trigger";
trigger.type = "button";
trigger.textContent = "Sign in";
const headerActions = document.querySelector("#screen-home .header-actions");
if (headerActions) headerActions.prepend(trigger);
else document.body.appendChild(trigger);

const userLabel = document.createElement("span");
userLabel.id = "tieball-auth-user";
const signOutButton = document.createElement("button");
signOutButton.id = "tieball-auth-signout";
signOutButton.type = "button";
signOutButton.textContent = "Sign out";
signOutButton.hidden = true;
if (headerActions) { headerActions.append(userLabel, signOutButton); }

let mode = "signin";
function setMessage(message) { $("tieball-auth-message").textContent = message || ""; }
function openModal() {
  modal.classList.add("open");
  setMessage("");
  $("tieball-auth-config-warning").hidden = configured;
  $("tieball-auth-form").hidden = !configured;
  $("tieball-auth-reset").hidden = !configured;
  $("tieball-auth-divider").hidden = true;
  $("tieball-auth-google").hidden = true; // OAuth providers need separate provider credentials.
  $("tieball-auth-facebook").hidden = true;
  $("tieball-auth-switch").hidden = !configured;
  $("tieball-auth-subtitle").textContent = currentUser ? "You are signed in." : "Sign in to your player account, or continue as a guest.";
  if (!configured) setMessage("Guest mode is available. Configure Supabase to activate accounts.");
}
function closeModal() { modal.classList.remove("open"); }
function setMode(next) {
  mode = next;
  $("tieball-auth-title").textContent = mode === "signup" ? "Create Account" : "Welcome Back";
  $("tieball-auth-submit").textContent = mode === "signup" ? "Create account" : "Sign in";
  $("tieball-auth-switch").textContent = mode === "signup" ? "Already have an account? Sign in" : "Create an account";
  $("tieball-auth-password").autocomplete = mode === "signup" ? "new-password" : "current-password";
  setMessage("");
}
function renderUser(user) {
  currentUser = user || null;
  if (currentUser) {
    trigger.textContent = "Account";
    userLabel.textContent = currentUser.email || "Player";
    userLabel.hidden = false;
    signOutButton.hidden = false;
    $("tieball-auth-subtitle").textContent = "Signed in as " + (currentUser.email || "player");
    $("tieball-auth-form").hidden = true;
    $("tieball-auth-reset").hidden = true;
    $("tieball-auth-divider").hidden = true;
    $("tieball-auth-google").hidden = true;
    $("tieball-auth-facebook").hidden = true;
    $("tieball-auth-switch").hidden = true;
  } else {
    trigger.textContent = "Sign in";
    userLabel.hidden = true;
    signOutButton.hidden = true;
    $("tieball-auth-form").hidden = !configured;
    $("tieball-auth-reset").hidden = !configured;
    $("tieball-auth-divider").hidden = true;
    $("tieball-auth-google").hidden = true;
    $("tieball-auth-facebook").hidden = true;
    $("tieball-auth-switch").hidden = !configured;
  }
}

let pendingActionTarget = null;
let guestMode = false;
let replayingAction = false;

function resumePendingAction() {
  const target = pendingActionTarget;
  pendingActionTarget = null;
  if (!target || !target.isConnected) return;
  replayingAction = true;
  target.click();
  replayingAction = false;
}

// Open the account dialog before a player enters or advances through gameplay.
// If the player chooses Guest, the original action continues without another prompt.
document.addEventListener("click", event => {
  if (replayingAction || currentUser || guestMode) return;
  const target = event.target instanceof Element
    ? event.target.closest(".tournament-card, .team-card, #btn-start-match")
    : null;
  if (!target) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  pendingActionTarget = target;
  openModal();
}, true);

trigger.addEventListener("click", openModal);
$("tieball-auth-close").addEventListener("click", closeModal);
$("tieball-auth-guest").addEventListener("click", () => { guestMode = true; closeModal(); resumePendingAction(); });
modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
$("tieball-auth-switch").addEventListener("click", () => setMode(mode === "signin" ? "signup" : "signin"));

$("tieball-auth-form").addEventListener("submit", async e => {
  e.preventDefault();
  if (!supabase) return setMessage("Authentication is not configured.");
  const email = $("tieball-auth-email").value.trim();
  const password = $("tieball-auth-password").value;
  const submit = $("tieball-auth-submit");
  submit.disabled = true;
  setMessage("Please wait…");
  try {
    const result = mode === "signup"
      ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } })
      : await supabase.auth.signInWithPassword({ email, password });
    if (result.error) throw result.error;
    if (mode === "signup" && !result.data.session) {
      setMessage("Account created. Check your email to confirm your address, then sign in.");
    } else {
      renderUser(result.data.user);
      setMessage("Successfully signed in.");
      setTimeout(() => { closeModal(); resumePendingAction(); }, 700);
    }
  } catch (error) { setMessage(error.message || "Authentication failed."); }
  finally { submit.disabled = false; }
});

$("tieball-auth-reset").addEventListener("click", async () => {
  if (!supabase) return;
  const email = $("tieball-auth-email").value.trim();
  if (!email) return setMessage("Enter your email address first.");
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  setMessage(error ? error.message : "If an account exists, a password reset email has been sent.");
});

async function oauth(provider) {
  if (!supabase) return setMessage("Authentication is not configured.");
  setMessage("Redirecting…");
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: location.origin + location.pathname }
  });
  if (error) setMessage(error.message);
}
$("tieball-auth-google").addEventListener("click", () => oauth("google"));
$("tieball-auth-facebook").addEventListener("click", () => oauth("facebook"));
signOutButton.addEventListener("click", async () => {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) setMessage(error.message);
  else { renderUser(null); setMessage("Signed out."); }
});

if (supabase) {
  supabase.auth.onAuthStateChange((_event, session) => renderUser(session?.user || null));
  supabase.auth.getSession().then(({ data, error }) => {
    if (!error) renderUser(data.session?.user || null);
  });
}
