let video = document.getElementById("video");
let canvas = document.getElementById("canvas");
let stream = null;
let vaultCards = [];
let matchedCards = [];
let currentCardIndex = 0;
let capturedImages = [];
// let vaultCards = [];

/* UPLOAD MULTIPLE IMAGES */

async function uploadImages() {
  const files = document.getElementById("cardImages").files;

  if (files.length === 0) {
    alert("Please select at least one image");
    return;
  }

  if (files.length > 2) {
    alert("Maximum 2 images allowed");
    return;
  }

  const formData = new FormData();

  for (let file of files) {
    // 🔥 compress each image
    const compressed = await compressImage(file);

    // optional: show size reduction in console
    console.log(
      `${file.name}: ${(file.size / 1024).toFixed(1)}KB → ${(compressed.size / 1024).toFixed(1)}KB`,
    );

    formData.append("images", compressed, file.name);
  }

  try {
    const res = await fetch("http://localhost:5000/scan-card", {
      method: "POST",
      body: formData,
    });

    if (!res.ok) throw new Error("Server error");

    const data = await res.json();

    alert("Card scanned successfully");
    window.location.href = "/cards.html";
  } catch (err) {
    console.error(err);
    alert("Error processing image");
  }
}
/* START CAMERA */

async function startCamera() {
  stream = await navigator.mediaDevices.getUserMedia({
    video: true,
  });

  video.srcObject = stream;
}

/* CAPTURE IMAGE */

function capturePhoto() {
  if (capturedImages.length >= 2) {
    alert("Only 2 images can be captured");
    return;
  }
  const ctx = canvas.getContext("2d");

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  ctx.drawImage(video, 0, 0);

  canvas.toBlob(function (blob) {
    capturedImages.push(blob);
    console.log("Captured images count:", capturedImages.length);
    alert("Image captured successfully");

    let imgURL = URL.createObjectURL(blob);

    let img = document.createElement("img");
    img.src = imgURL;
    img.width = 120;

    document.getElementById("previewImages").appendChild(img);
  });
}

/* PROCESS CAPTURED IMAGES */

async function processCapturedImages() {
  if (capturedImages.length === 0) {
    alert("Please capture at least one image");
    return;
  }

  const formData = new FormData();

  capturedImages.forEach((img, i) => {
    formData.append("images", img, "capture" + i + ".png");
  });

  try {
    const res = await fetch("http://localhost:5000/scan-card", {
      method: "POST",
      body: formData,
    });

    if (!res.ok) throw new Error("Server error");

    const data = await res.json();

    console.log(data);

    alert("Card scanned successfully");

    // ✅ REDIRECT
    console.log("Before redirect");
    window.location.href = "/cards.html";
    console.log("Redirecting now...");
  } catch (err) {
    console.error(err);
    alert("Error processing image");
  }
}
/* DISPLAY RESULT */

function displayResult(data) {
  document.getElementById("result").innerText = `Name: ${data.name}

Phone: ${data.phone}

Email: ${data.email}

Company: ${data.company}

Address: ${data.address}

Website: ${data.website}`;
}
// console.log("Sending images:", capturedImages);
// console.log("Captured images count:", capturedImages.length);
async function loadCards() {
  try {
    const res = await fetch("http://localhost:5000/cards");

    if (!res.ok) throw new Error("Server returned " + res.status);

    const data = await res.json();

    const container = document.getElementById("cardsContainer");

    container.innerHTML = "";

    data.forEach((card) => {
      const div = document.createElement("div");
      div.className = "card";

      div.innerHTML = `
        <h3>${card.name || "N/A"}</h3>
        <p><b>Phone:</b> ${card.phone || "-"}</p>
        <p><b>Email:</b> ${card.email || "-"}</p>
        <p><b>Company:</b> ${card.company || "-"}</p>
      `;

      container.appendChild(div);
    });
  } catch (err) {
    document.getElementById("cardsContainer").innerHTML =
      `<p style="color:red;">Failed to load cards: ${err.message}</p>`;
  }
}
function searchCards(event) {
  if (event.key !== "Enter") return;

  const input = document
    .getElementById("searchInput")
    .value.toLowerCase()
    .trim();

  const rows = document.querySelectorAll("#cardsContainer tbody tr");

  let foundRow = null;

  // remove old highlights
  rows.forEach((row) => {
    row.style.backgroundColor = "";
  });

  // find first match
  rows.forEach((row) => {
    const text = row.innerText.toLowerCase();

    if (!foundRow && text.includes(input)) {
      foundRow = row;
    }
  });

  if (foundRow) {
    foundRow.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });

    foundRow.style.backgroundColor = "#fff3a3";
  } else {
    alert("No matching card found");
  }
}
function validateImageCount() {
  const files = document.getElementById("cardImages").files;

  if (files.length > 2) {
    alert("You can upload maximum 2 images only.");
    document.getElementById("cardImages").value = "";
  }
}
async function loadCardVault() {
  const res = await fetch("/cards");
  vaultCards = await res.json();

  const grid = document.getElementById("cardsGrid");
  grid.innerHTML = "";

  vaultCards.forEach((card, index) => {
    const box = document.createElement("div");
    box.className = "card-box";
    box.dataset.index = index;

    box.innerHTML = `
  <div class="card-top">
    <span class="menu-btn" onclick="toggleMenu(event)">⋮</span>

    <div class="card-menu">
      <div onclick="toggleStar(event, ${card.id})">⭐ Star</div>
      <div onclick="deleteCard(${card.id})">🗑 Delete</div>
    </div>
  </div>

  <h3>${card.name || "No Name Found"}</h3>
  <p>${card.company || "No Company"}</p>
`;

    box.onclick = () => showCardDetails(card);

    grid.appendChild(box);
  });
}
function showCardDetails(card) {
  const viewer = document.getElementById("cardViewer");

  viewer.innerHTML = `
  <h2>${card.name || "No Name Found"}</h2>

  <p><b>Designation:</b> ${card.designation || "Not found"}</p>
  <p><b>Phone:</b> ${card.phone}</p>
  <p><b>Email:</b> ${card.email}</p>
  <p><b>Company:</b> ${card.company}</p>
  <p><b>Address:</b> ${card.address || "Not available"}</p>
  <p><b>Website:</b> ${card.website}</p>

  <div style="display:flex; gap:20px; margin-top:20px;">
    ${
      card.image_path
        ? `<img src="/uploads/${card.image_path}" style="width:300px;border-radius:12px;">`
        : `<p>No front image</p>`
    }

    ${
      card.image_back
        ? `<img src="/uploads/${card.image_back}" style="width:300px;border-radius:12px;">`
        : `<p>No back image</p>`
    }
  </div>

  <br>

  <!-- 👇 BUTTONS -->
 <div style="display:flex; gap:12px;">
  <button onclick="editCard(${card.id})" class="action-btn edit-btn">
    ✏️ Edit
  </button>

  <button onclick="deleteCard(${card.id})" class="action-btn delete-btn">
    Delete Card
  </button>
</div>
`;
}
let currentSearchIndex = 0;
let allHighlights = [];
let lastSearchTerm = "";

function highlightViewerText(searchTerm) {
  const fields = [
    "detailName",
    "detailDesignation",
    "detailPhone",
    "detailEmail",
    "detailCompany",
    "detailAddress",
    "detailWebsite",
  ];

  allHighlights = [];
  currentSearchIndex = 0;

  fields.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;

    const original = el.getAttribute("data-original") || el.innerHTML;
    el.setAttribute("data-original", original);

    if (!searchTerm) {
      el.innerHTML = original;
      return;
    }

    const regex = new RegExp(`(${searchTerm})`, "gi");
    el.innerHTML = original.replace(regex, `<span class="highlight">$1</span>`);

    el.querySelectorAll(".highlight").forEach((span) => {
      allHighlights.push(span);
    });
  });

  focusCurrentHighlight();
}
function focusCurrentHighlight() {
  if (!allHighlights.length) return;

  allHighlights.forEach((h) => h.classList.remove("active-highlight"));

  const current = allHighlights[currentSearchIndex];
  current.classList.add("active-highlight");

  current.scrollIntoView({
    behavior: "smooth",
    block: "center",
  });

  document.getElementById("searchCount").innerText =
    `${currentSearchIndex + 1}/${allHighlights.length}`;
}

async function deleteCard(id) {
  if (!confirm("Delete this card?")) return;

  await fetch(`/cards/${id}`, {
    method: "DELETE",
  });

  loadCardVault();

  document.getElementById("cardViewer").innerHTML =
    "<h3>Select a card to view details</h3>";
}
function searchVault() {
  const term = document
    .getElementById("vaultSearch")
    .value.trim()
    .toLowerCase();

  if (!term) return;

  // first search
  if (term !== lastSearchTerm) {
    matchedCards = vaultCards.filter((card) =>
      Object.values(card).some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(term),
      ),
    );

    currentCardIndex = 0;
    lastSearchTerm = term;
  } else {
    currentCardIndex = (currentCardIndex + 1) % matchedCards.length;
  }

  if (!matchedCards.length) {
    document.getElementById("searchCount").innerText = "0/0";
    return;
  }

  const matchedCard = matchedCards[currentCardIndex];

  // auto open right side
  showCardDetails(matchedCard);

  // highlight inside detail viewer
  highlightViewerText(term);

  // focus left card box
  const leftCards = document.querySelectorAll(".card-box");
  leftCards.forEach((c) => c.classList.remove("active-card"));

  const matchedBox =
    leftCards[vaultCards.findIndex((c) => c.id === matchedCard.id)];

  if (matchedBox) {
    matchedBox.classList.add("active-card");
    matchedBox.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }

  document.getElementById("searchCount").innerText =
    `${currentCardIndex + 1}/${matchedCards.length}`;
}
function previewUploadImages() {
  const input = document.getElementById("cardImages");
  const files = input.files;
  const preview = document.getElementById("uploadPreview");
  const uploadText = document.getElementById("uploadText");

  preview.innerHTML = "";

  if (files.length === 0) {
    uploadText.innerText = "📁 Click to upload image/images";
    return;
  }

  let validFiles = [];
  let fileNames = [];

  Array.from(files).forEach((file) => {
    // ✅ size check (500KB = 512000 bytes)
    if (file.size > 512000) {
      alert(`❌ ${file.name} is larger than 500KB`);
      return;
    }

    validFiles.push(file);
    fileNames.push(file.name);

    // preview thumbnail
    const img = document.createElement("img");
    img.src = URL.createObjectURL(file);
    img.className = "upload-thumb";
    preview.appendChild(img);
  });

  if (validFiles.length === 0) {
    input.value = ""; // reset input
    uploadText.innerText = "📁 Click to upload image/images";
    return;
  }

  // ✅ update text
  uploadText.innerText =
    validFiles.length === 2
      ? "✅ Front + Back selected"
      : `✅ ${validFiles.length} image selected`;

  // ✅ show file names below
  const nameList = document.createElement("div");
  nameList.className = "file-names";

  fileNames.forEach((name) => {
    const p = document.createElement("p");
    p.innerText = name;
    nameList.appendChild(p);
  });

  preview.appendChild(nameList);
  // alert("working");
  console.log("working"); // test
}
function compressImage(file, quality = 0.6, maxWidth = 800) {
  return new Promise((resolve) => {
    const img = new Image();
    const reader = new FileReader();

    reader.readAsDataURL(file);

    reader.onload = function (e) {
      img.src = e.target.result;
    };

    img.onload = function () {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      // maintain aspect ratio
      let width = img.width;
      let height = img.height;

      if (width > maxWidth) {
        height = (maxWidth / width) * height;
        width = maxWidth;
      }

      canvas.width = width;
      canvas.height = height;

      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          resolve(blob);
        },
        "image/jpeg",
        quality, // 🔥 compression level
      );
    };
  });
}
function toggleMenu(event) {
  event.stopPropagation();

  document.querySelectorAll(".card-menu").forEach((menu) => {
    menu.style.display = "none";
  });

  const menu = event.target.nextElementSibling;
  menu.style.display = "block";
}

document.addEventListener("click", () => {
  document.querySelectorAll(".card-menu").forEach((menu) => {
    menu.style.display = "none";
  });
});
function toggleStar(event, id) {
  event.stopPropagation();

  const cardBox = event.target.closest(".card-box");

  let star = cardBox.querySelector(".star-badge");

  if (star) {
    // ❌ remove star if already exists
    star.remove();
  } else {
    // ✅ create star only when needed
    star = document.createElement("div");
    star.className = "star-badge";
    star.innerText = "⭐";

    cardBox.appendChild(star);
  }
}
function editCard(id) {
  const card = vaultCards.find((c) => c.id === id);

  const viewer = document.getElementById("cardViewer");

  viewer.innerHTML = `
    <h2>Edit Card</h2>

    <input id="editName" value="${card.name || ""}" placeholder="Name"><br><br>
    <input id="editDesignation" value="${card.designation || ""}" placeholder="Designation"><br><br>
    <input id="editPhone" value="${card.phone || ""}" placeholder="Phone"><br><br>
    <input id="editEmail" value="${card.email || ""}" placeholder="Email"><br><br>
    <input id="editCompany" value="${card.company || ""}" placeholder="Company"><br><br>
    <textarea id="editAddress">${card.address || ""}</textarea><br><br>
    <input id="editWebsite" value="${card.website || ""}" placeholder="Website"><br><br>

    <button onclick="saveEdit(${card.id})">💾 Save</button>
    <button onclick="loadCardVault()">Cancel</button>
  `;
}
async function saveEdit(id) {
  const updatedCard = {
    id,
    name: document.getElementById("editName").value,
    designation: document.getElementById("editDesignation").value,
    phone: document.getElementById("editPhone").value,
    email: document.getElementById("editEmail").value,
    company: document.getElementById("editCompany").value,
    address: document.getElementById("editAddress").value,
    website: document.getElementById("editWebsite").value,
  };

  await fetch(`/cards/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updatedCard),
  });

  loadCardVault();
  showCardDetails(updatedCard);
}
