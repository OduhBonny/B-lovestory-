
/* ==========================================
   B-LOVESTORY — INVITATION CREATOR
   ========================================== */

function addInvitationCreatorStyles() {
  const style = document.createElement("style");

  style.textContent = `
    .bl-create-form { margin-top: 15px; }
    .bl-create-form label {
      display:block; margin:13px 0 6px;
      font-size:12px; font-weight:bold;
    }
    .bl-create-form input,
    .bl-create-form select,
    .bl-create-form textarea {
      box-sizing:border-box; width:100%; padding:12px;
      border:1px solid #dfd2d0; border-radius:4px;
      background:white; font-size:14px;
    }
    .bl-create-form textarea { min-height:100px; resize:vertical; }
    .bl-create-form .bl-submit { margin-top:20px; }
    .bl-back {
      background:none; border:0; color:#641d32;
      text-decoration:underline; cursor:pointer; padding:10px 0;
    }
    .bl-create-note {
      background:#f3e9e2; padding:12px;
      font-size:12px; line-height:1.5; margin-top:12px;
    }
  `;

  document.head.appendChild(style);
}

function renderCreateInvitation() {
  const content = document.getElementById("blAccountContent");

  content.innerHTML = `
    <button class="bl-back" id="blBackAccount" type="button">
      ← Back to account
    </button>

    <h2>Create Invitation</h2>
    <p>Tell your story. Create a beautiful invitation.</p>

    <form id="blCreateForm" class="bl-create-form">

      <label>Event category</label>
      <select name="category" required>
        <option value="">Choose event</option>
        <option value="Birthday">Birthday</option>
        <option value="Proposal">Proposal</option>
        <option value="Wedding">Wedding</option>
      </select>

      <label>Invitation title</label>
      <input name="title" required
        placeholder="e.g. Boniface Proposes to Favour">

      <label>Host name(s)</label>
      <input name="host_names" required
        placeholder="Names of the host(s)">

      <label>Personal invitation message</label>
      <textarea name="message"
        placeholder="Write your invitation message..."></textarea>

      <label>Event date</label>
      <input name="event_date" type="date" required>

      <label>Event time</label>
      <input name="event_time" type="text"
        placeholder="e.g. 3:00 PM">

      <label>Venue name</label>
      <input name="venue_name" type="text"
        placeholder="Enter venue name">

      <label>Venue address</label>
      <input name="venue_address" type="text"
        placeholder="Enter full address">

      <label>Dress code</label>
      <input name="dress_code" type="text"
        placeholder="e.g. Smart casual">

      <label>RSVP deadline</label>
      <input name="rsvp_deadline" type="datetime-local">

      <label>Upload photos (maximum 10)</label>
      <input name="photos" type="file"
        accept="image/*" multiple>

      <label>Background music (optional)</label>
      <input name="music" type="file" accept="audio/*">

      <label>Voice recording (optional)</label>
      <input name="voice" type="file" accept="audio/*">

      <div class="bl-create-note">
        Your invitation will initially be saved as a draft.
        You can publish it when the guest-facing invitation page is ready.
      </div>

      <button class="bl-submit" id="blSaveInvitation" type="submit">
        Save Invitation
      </button>

      <div id="blCreateMessage" class="bl-message"
        aria-live="polite"></div>
    </form>
  `;

  document.getElementById("blBackAccount")
    .addEventListener("click", renderAccount);

  document.getElementById("blCreateForm")
    .addEventListener("submit", saveInvitation);
}

async function saveInvitation(event) {
  event.preventDefault();

  if (!currentUser) {
    alert("Please sign in first.");
    return;
  }

  const form = event.target;
  const button = document.getElementById("blSaveInvitation");
  const message = document.getElementById("blCreateMessage");
  const values = new FormData(form);

  const photos = Array.from(form.elements.photos.files);
  const music = form.elements.music.files[0];
  const voice = form.elements.voice.files[0];

  if (photos.length > 10) {
    message.textContent = "You can upload a maximum of 10 photos.";
    message.style.color = "#b42318";
    return;
  }

  button.disabled = true;
  button.textContent = "Saving invitation...";

  message.textContent = "Please wait. Do not close this page.";

  let invitation = null;

  try {
    const title = values.get("title").trim();

    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 45) + "-" + Date.now().toString(36);

    const invitationData = {
      owner_id: currentUser.id,
      slug,
      category: values.get("category"),
      title,
      host_names: values.get("host_names").trim(),
      message: values.get("message").trim(),
      event_date: values.get("event_date"),
      event_time: values.get("event_time").trim(),
      venue_name: values.get("venue_name").trim(),
      venue_address: values.get("venue_address").trim(),
      dress_code: values.get("dress_code").trim(),
      rsvp_deadline: values.get("rsvp_deadline")
        ? new Date(values.get("rsvp_deadline")).toISOString()
        : null,
      is_published: false,
      is_admin_comp: currentRole === "admin"
    };

    const { data, error } = await supabaseClient
      .from("invitations")
      .insert(invitationData)
      .select()
      .single();

    if (error) throw error;

    invitation = data;

    async function uploadMedia(file, folder) {
      if (!file) return null;

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${currentUser.id}/${invitation.id}/${folder}-${Date.now()}-${safeName}`;

      const { error: uploadError } = await supabaseClient
        .storage
        .from("invitation-media")
        .upload(path, file, {
          contentType: file.type || "application/octet-stream",
          upsert: false
        });

      if (uploadError) throw uploadError;

      const { data: publicData } = supabaseClient
        .storage
        .from("invitation-media")
        .getPublicUrl(path);

      return publicData.publicUrl;
    }

    const photoRows = [];

    for (let i = 0; i < photos.length; i++) {
      const url = await uploadMedia(photos[i], "photo");

      photoRows.push({
        invitation_id: invitation.id,
        storage_path: url,
        sort_order: i + 1
      });
    }

    if (photoRows.length) {
      const { error: photoError } = await supabaseClient
        .from("invitation_photos")
        .insert(photoRows);

      if (photoError) throw photoError;
    }

    const musicUrl = await uploadMedia(music, "music");
    const voiceUrl = await uploadMedia(voice, "voice");

    if (musicUrl || voiceUrl) {
      const updates = {};

      if (musicUrl) updates.music_url = musicUrl;
      if (voiceUrl) updates.voice_url = voiceUrl;

      const { error: updateError } = await supabaseClient
        .from("invitations")
        .update(updates)
        .eq("id", invitation.id);

      if (updateError) throw updateError;
    }

    contentAfterSave(invitation);

  } catch (error) {
    console.error("Invitation save error:", error);

    message.textContent =
      "There was a problem: " + (error.message || "Please try again.");

    message.style.color = "#b42318";

    button.disabled = false;
    button.textContent = "Try Again";
  }
}

function contentAfterSave(invitation) {
  const content = document.getElementById("blAccountContent");

  content.innerHTML = `
    <h2>Invitation Saved!</h2>
    <p>Your invitation has been saved successfully as a draft.</p>

    <div class="bl-dashboard">
      <strong>${escapeHTML(invitation.title)}</strong>
      <p style="margin:8px 0;">
        Category: ${escapeHTML(invitation.category)}
      </p>
      <p style="margin:8px 0;">
        Status: Draft — not yet published
      </p>
    </div>

    <p>Your invitation details and uploaded media are now stored.</p>

    <button class="bl-submit" id="blCreateAnother" type="button">
      Create Another Invitation
    </button>

    <button class="bl-logout" id="blReturnAccount" type="button">
      Return to Account
    </button>
  `;

  document.getElementById("blCreateAnother")
    .addEventListener("click", renderCreateInvitation);

  document.getElementById("blReturnAccount")
    .addEventListener("click", renderAccount);
}

/* Open the creator when the homepage invitation button is clicked. */

document.addEventListener("click", function(event) {
  const link = event.target.closest("a");

  if (!link) return;

  const isCreateLink =
    (link.getAttribute("href") || "").startsWith("mailto:") ||
    link.textContent.toLowerCase().includes("create an invitation");

  if (!isCreateLink) return;

  event.preventDefault();

  if (!currentUser) {
    openAccount();
    return;
  }

  openAccount();
  renderCreateInvitation();
});

addInvitationCreatorStyles();
