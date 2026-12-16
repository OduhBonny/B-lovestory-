
/* ==========================================
   B-LOVESTORY
   Main application connection
   ========================================== */

const SUPABASE_URL = "https://xmesjjwjxybfapkdvvef.supabase.co";

// This is the public publishable key for the B-LoveStory project.
const SUPABASE_KEY = "sb_publishable_6qzL4ADlSFZ9eJdSyiyImQ_ZBrtEDXS";

let supabaseClient = null;
let currentUser = null;
let currentRole = "guest";

function loadSupabaseLibrary() {
  return new Promise((resolve, reject) => {
    if (window.supabase) {
      resolve();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
    script.onload = resolve;
    script.onerror = () => reject(
      new Error("Could not load the Supabase library.")
    );
    document.head.appendChild(script);
  });
}

function addAppStyles() {
  const style = document.createElement("style");

  style.textContent = `
    .bl-account-button {
      background: #d9b879;
      color: #390d1b;
      border: 0;
      padding: 12px 19px;
      border-radius: 4px;
      font-weight: bold;
      cursor: pointer;
      font-size: 13px;
    }

    .bl-account-button:hover {
      background: #f0d9a8;
    }

    .bl-modal {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 99999;
      background: rgba(15, 5, 9, .78);
      align-items: center;
      justify-content: center;
      padding: 18px;
      font-family: Arial, sans-serif;
    }

    .bl-modal.bl-visible {
      display: flex;
    }

    .bl-panel {
      background: #fffaf5;
      color: #25151a;
      width: 100%;
      max-width: 430px;
      padding: 30px 24px;
      border-radius: 8px;
      position: relative;
      max-height: 90vh;
      overflow-y: auto;
    }

    .bl-panel h2 {
      color: #390d1b;
      font-family: Georgia, serif;
      font-size: 27px;
      margin: 0 0 8px;
    }

    .bl-panel p {
      color: #76676b;
      font-size: 13px;
      line-height: 1.6;
      margin-bottom: 20px;
    }

    .bl-close {
      position: absolute;
      right: 16px;
      top: 12px;
      border: 0;
      background: none;
      font-size: 27px;
      cursor: pointer;
      color: #390d1b;
    }

    .bl-panel label {
      display: block;
      font-size: 12px;
      font-weight: bold;
      margin: 14px 0 6px;
    }

    .bl-panel input {
      width: 100%;
      padding: 13px;
      border: 1px solid #dfd2d0;
      border-radius: 4px;
      font-size: 15px;
      background: white;
    }

    .bl-submit {
      width: 100%;
      margin-top: 20px;
      padding: 14px;
      background: #390d1b;
      color: white;
      border: 0;
      border-radius: 4px;
      font-weight: bold;
      cursor: pointer;
    }

    .bl-switch {
      display: block;
      margin-top: 17px;
      text-align: center;
      color: #641d32;
      background: none;
      border: 0;
      width: 100%;
      cursor: pointer;
      text-decoration: underline;
      font-size: 13px;
    }

    .bl-message {
      font-size: 13px;
      line-height: 1.5;
      margin-top: 14px;
      overflow-wrap: anywhere;
    }

    .bl-dashboard {
      background: #f3e9e2;
      padding: 18px;
      border-left: 3px solid #d9b879;
      margin-top: 18px;
      border-radius: 3px;
    }

    .bl-dashboard strong {
      color: #390d1b;
    }

    .bl-logout {
      background: transparent;
      border: 1px solid #641d32;
      color: #641d32;
      padding: 10px 15px;
      margin-top: 15px;
      cursor: pointer;
      border-radius: 4px;
    }
  `;

  document.head.appendChild(style);
}

function createAccountInterface() {
  const header = document.querySelector("header");

  if (header) {
    const accountButton = document.createElement("button");
    accountButton.className = "bl-account-button";
    accountButton.textContent = "My Account";
    accountButton.type = "button";
    accountButton.addEventListener("click", openAccount);
    header.appendChild(accountButton);
  }

  const modal = document.createElement("div");
  modal.className = "bl-modal";
  modal.id = "blAccountModal";

  modal.innerHTML = `
    <div class="bl-panel">
      <button class="bl-close" type="button" aria-label="Close">&times;</button>
      <div id="blAccountContent"></div>
    </div>
  `;

  document.body.appendChild(modal);

  modal.querySelector(".bl-close").addEventListener("click", closeAccount);

  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeAccount();
  });
}

function openAccount() {
  document.getElementById("blAccountModal")
    .classList.add("bl-visible");

  renderAccount();
}

function closeAccount() {
  document.getElementById("blAccountModal")
    .classList.remove("bl-visible");
}

function showMessage(message, isError = false) {
  const element = document.getElementById("blMessage");

  if (!element) return;

  element.textContent = message;
  element.style.color = isError ? "#b42318" : "#276749";
}

function renderAccount() {
  const content = document.getElementById("blAccountContent");

  if (currentUser) {
    const isAdmin = currentRole === "admin";

    content.innerHTML = `
      <h2>${isAdmin ? "Admin Account" : "Welcome Back"}</h2>
      <p>You are signed in to B-LoveStory.</p>

      <div class="bl-dashboard">
        <strong>${isAdmin ? "Platform Administrator" : "Customer Account"}</strong>
        <p style="margin:8px 0 0;">${escapeHTML(currentUser.email || "")}</p>
        <p style="margin:5px 0 0;">Account status: Signed in</p>
      </div>

      <button class="bl-logout" id="blLogout" type="button">
        Sign Out
      </button>

      <div id="blMessage" class="bl-message"></div>
    `;

    document.getElementById("blLogout")
      .addEventListener("click", signOut);

    return;
  }

  content.innerHTML = `
    <h2 id="blFormTitle">Welcome to B-LoveStory</h2>
    <p id="blFormDescription">
      Sign in or create an account to begin your invitation journey.
    </p>

    <form id="blAuthForm">
      <label for="blEmail">Email address</label>
      <input id="blEmail" type="email" autocomplete="email"
        placeholder="Enter your email" required>

      <label for="blPassword">Password</label>
      <input id="blPassword" type="password"
        autocomplete="current-password"
        placeholder="Enter your password" minlength="6" required>

      <button class="bl-submit" id="blSubmit" type="submit">
        Sign In
      </button>
    </form>

    <button class="bl-switch" id="blSwitch" type="button">
      New here? Create an account
    </button>

    <div id="blMessage" class="bl-message" aria-live="polite"></div>
  `;

  let isRegistering = false;

  document.getElementById("blSwitch").addEventListener("click", () => {
    isRegistering = !isRegistering;

    document.getElementById("blFormTitle").textContent =
      isRegistering ? "Create Your Account" : "Welcome to B-LoveStory";

    document.getElementById("blFormDescription").textContent =
      isRegistering
        ? "Create your account to start your invitation journey."
        : "Sign in to continue to B-LoveStory.";

    document.getElementById("blSubmit").textContent =
      isRegistering ? "Create Account" : "Sign In";

    document.getElementById("blSwitch").textContent =
      isRegistering
        ? "Already have an account? Sign in"
        : "New here? Create an account";

    document.getElementById("blPassword").autocomplete =
      isRegistering ? "new-password" : "current-password";
  });

  document.getElementById("blAuthForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("blEmail").value.trim();
    const password = document.getElementById("blPassword").value;
    const submit = document.getElementById("blSubmit");

    submit.disabled = true;
    submit.textContent = "Please wait...";

    try {
      if (isRegistering) {
        const { data, error } = await supabaseClient.auth.signUp({
          email,
          password
        });

        if (error) throw error;

        if (data.session) {
          await loadCurrentProfile();
          renderAccount();
        } else {
          showMessage(
            "Account created. Check your email for a confirmation link before signing in."
          );
        }
      } else {
        const { error } = await supabaseClient.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;

        await loadCurrentProfile();
        renderAccount();
      }
    } catch (error) {
      showMessage(error.message || "Something went wrong.", true);
    } finally {
      const button = document.getElementById("blSubmit");
      if (button) {
        button.disabled = false;
        button.textContent = isRegistering ? "Create Account" : "Sign In";
      }
    }
  });
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

async function loadCurrentProfile() {
  const { data: { user }, error: userError } =
    await supabaseClient.auth.getUser();

  if (userError) throw userError;

  currentUser = user;
  currentRole = "customer";

  if (!user) return;

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Could not load profile role:", error.message);
    return;
  }

  if (data && data.role) {
    currentRole = data.role;
  }
}

async function signOut() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showMessage(error.message, true);
    return;
  }

  currentUser = null;
  currentRole = "guest";
  renderAccount();
}

async function startApp() {
  try {
    await loadSupabaseLibrary();

    supabaseClient = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_KEY
    );

    addAppStyles();
    createAccountInterface();

    const { data: { session } } =
      await supabaseClient.auth.getSession();

    if (session) {
      await loadCurrentProfile();
    }

    supabaseClient.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        currentUser = null;
        currentRole = "guest";
      } else if (session.user) {
        currentUser = session.user;
      }
    });

    console.log("B-LoveStory connected to Supabase.");
  } catch (error) {
    console.error("B-LoveStory startup error:", error);

    const notice = document.createElement("p");
    notice.textContent =
      "B-LoveStory could not connect. Please refresh and try again.";
    notice.style.cssText =
      "padding:15px;text-align:center;color:#b42318;font-family:Arial;";
    document.body.appendChild(notice);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startApp);
} else {
  startApp();
    }
          
