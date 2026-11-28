
const API = "/api";

let token = localStorage.getItem("token");
let currentUser = null;

const $ = (id) => document.getElementById(id);

// API REQUEST FUNCTION
async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }

  return data;
}

// HTML SECURITY
function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

// SHOW LOGIN MESSAGE
function showMessage(message, success = false) {
  $("authMessage").textContent = message;
  $("authMessage").style.color = success ? "green" : "red";
}

// SWITCH LOGIN AND REGISTER
$("showLogin").addEventListener("click", () => {
  $("loginForm").classList.remove("hidden");
  $("registerForm").classList.add("hidden");
  $("showLogin").classList.add("active");
  $("showRegister").classList.remove("active");
  showMessage("");
});

$("showRegister").addEventListener("click", () => {
  $("registerForm").classList.remove("hidden");
  $("loginForm").classList.add("hidden");
  $("showRegister").classList.add("active");
  $("showLogin").classList.remove("active");
  showMessage("");
});

// REGISTER
$("registerForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  try {
    const data = await apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: $("regName").value.trim(),
        username: $("regUsername").value.trim(),
        email: $("regEmail").value.trim(),
        password: $("regPassword").value
      })
    });

    token = data.token;
    localStorage.setItem("token", token);

    $("registerForm").reset();
    await startApp();

  } catch (error) {
    showMessage(error.message);
  }
});

// LOGIN
$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  try {
    const data = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: $("loginEmail").value.trim(),
        password: $("loginPassword").value
      })
    });

    token = data.token;
    localStorage.setItem("token", token);

    $("loginForm").reset();
    await startApp();

  } catch (error) {
    showMessage(error.message);
  }
});

// LOGOUT
$("logoutBtn").addEventListener("click", () => {
  token = null;
  currentUser = null;

  localStorage.removeItem("token");

  $("appSection").classList.add("hidden");
  $("authSection").classList.remove("hidden");
  $("logoutBtn").classList.add("hidden");

  $("navUser").innerHTML = "";
  $("postsContainer").innerHTML = "";
  $("searchResult").innerHTML = "";

  $("loginForm").reset();
  $("registerForm").reset();

  showMessage("You have logged out successfully.", true);
});

// START APPLICATION
async function startApp() {
  try {
    const data = await apiRequest("/users/me");
    currentUser = data.user || data;

    $("authSection").classList.add("hidden");
    $("appSection").classList.remove("hidden");
    $("logoutBtn").classList.remove("hidden");

    $("navUser").textContent = `Welcome, ${currentUser.name}`;

    await loadProfile();
    await loadPosts();

  } catch (error) {
    token = null;
    currentUser = null;
    localStorage.removeItem("token");

    $("appSection").classList.add("hidden");
    $("authSection").classList.remove("hidden");
    $("logoutBtn").classList.add("hidden");

    showMessage(error.message);
  }
}

// LOAD PROFILE
async function loadProfile() {
  const data = await apiRequest("/users/me");
  currentUser = data.user || data;

  $("profileName").textContent = currentUser.name;
  $("profileUsername").textContent = `@${currentUser.username}`;
  $("profileBio").textContent = currentUser.bio || "No bio added yet.";

  $("followerCount").textContent =
    currentUser.followers?.length || 0;

  $("followingCount").textContent =
    currentUser.following?.length || 0;

  $("editName").value = currentUser.name || "";
  $("editBio").value = currentUser.bio || "";
  $("editPicture").value = currentUser.profilePicture || "";

  const posts = await apiRequest("/posts");
  $("postCount").textContent = posts.length;
}

// UPDATE PROFILE
$("profileForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  try {
    await apiRequest("/users/me", {
      method: "PUT",
      body: JSON.stringify({
        name: $("editName").value.trim(),
        bio: $("editBio").value.trim(),
        profilePicture: $("editPicture").value.trim()
      })
    });

    alert("Profile updated successfully!");

    await loadProfile();

  } catch (error) {
    alert(error.message);
  }
});

// SEARCH USERS
$("searchForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  try {
    const username = $("searchUsername").value.trim();

    const data = await apiRequest(
      `/users/search/${encodeURIComponent(username)}`
    );

    const user = data.user || data;

    if (!user || !user._id) {
      $("searchResult").textContent = "User not found";
      return;
    }

    const alreadyFollowing = currentUser.following?.some(
      (id) => String(id) === String(user._id)
    );

    $("searchResult").innerHTML = `
      <div class="search-result">
        <h3>${escapeHTML(user.name)}</h3>
        <p>@${escapeHTML(user.username)}</p>
        <p>${escapeHTML(user.bio || "No bio available")}</p>
        <button id="followBtn">
          ${alreadyFollowing ? "Unfollow" : "Follow"}
        </button>
      </div>
    `;

    $("followBtn").addEventListener("click", async () => {
      try {
        await apiRequest(`/users/${user._id}/follow`, {
          method: "POST"
        });

        await loadProfile();
        $("searchForm").requestSubmit();

      } catch (error) {
        alert(error.message);
      }
    });

  } catch (error) {
    $("searchResult").textContent = error.message;
  }
});

// CREATE POST
$("postForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  try {
    await apiRequest("/posts", {
      method: "POST",
      body: JSON.stringify({
        text: $("postText").value.trim(),
        image: $("postImage").value.trim()
      })
    });

    $("postForm").reset();

    await loadPosts();
    await loadProfile();

  } catch (error) {
    alert(error.message);
  }
});

// LOAD POSTS
async function loadPosts() {
  try {
    const posts = await apiRequest("/posts");

    $("postsContainer").innerHTML = "";

    if (!posts.length) {
      $("postsContainer").textContent = "No posts yet. Create the first post!";
      return;
    }

    posts.forEach((post) => {
      const author = post.author || {};
      const comments = post.comments || [];

      const liked = post.likes?.some(
        (id) => String(id) === String(currentUser._id)
      );

      const postElement = document.createElement("div");
      postElement.className = "post-card";

      postElement.innerHTML = `
        <h3>${escapeHTML(author.name || "Unknown User")}</h3>
        <p>@${escapeHTML(author.username || "")}</p>

        <p>${escapeHTML(post.text)}</p>

        ${
          post.image
            ? `<img src="${escapeHTML(post.image)}" alt="Post image">`
            : ""
        }

        <p class="post-date">
          ${new Date(post.createdAt).toLocaleString()}
        </p>

        <button class="like-btn">
          ${liked ? "❤️ Liked" : "🤍 Like"} (${post.likes?.length || 0})
        </button>

        <div class="comments-area">
          <h4>Comments (${comments.length})</h4>

          <div class="comments-list">
            ${comments.map((comment) => `
              <div class="comment">
                <strong>${escapeHTML(comment.user?.name || "User")}</strong>
                <p>${escapeHTML(comment.text)}</p>
              </div>
            `).join("")}
          </div>

          <form class="comment-form">
            <input type="text" class="comment-input"
              placeholder="Write a comment..." required>
            <button type="submit">Comment</button>
          </form>
        </div>
      `;

      // LIKE BUTTON
      postElement.querySelector(".like-btn").addEventListener("click", async () => {
        try {
          await apiRequest(`/posts/${post._id}/like`, {
            method: "POST"
          });

          await loadPosts();

        } catch (error) {
          alert(error.message);
        }
      });

      // COMMENT FORM
      postElement.querySelector(".comment-form").addEventListener("submit", async (e) => {
        e.preventDefault();

        const input = postElement.querySelector(".comment-input");

        try {
          await apiRequest(`/posts/${post._id}/comments`, {
            method: "POST",
            body: JSON.stringify({
              text: input.value.trim()
            })
          });

          await loadPosts();

        } catch (error) {
          alert(error.message);
        }
      });

      $("postsContainer").appendChild(postElement);
    });

  } catch (error) {
    $("postsContainer").textContent = error.message;
  }
}

// CHECK EXISTING LOGIN
if (token) {
  startApp();
}
