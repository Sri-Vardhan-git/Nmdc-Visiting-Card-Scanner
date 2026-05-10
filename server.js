const express = require("express");
const open = require("open").default;
const multer = require("multer");
const cors = require("cors");
const Tesseract = require("tesseract.js");
const db = require("./db");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static("public"));
app.use("/uploads", express.static("uploads"));

/* Multer storage for uploaded images */
const upload = multer({
  dest: "uploads/",
});

/* ===============================
   FUNCTION: Extract Details
   =============================== */

function extractDetails(text) {
  const phoneMatch = text.match(/(\+91[\s-]?)?[0-9]{10}/);

  const emailMatch = text.match(
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  );

  const websiteMatch = text.match(
    /(www\.[A-Za-z0-9.-]+\.[A-Za-z]{2,}|[A-Za-z0-9.-]+\.com)/i,
  );

  let lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 2);

  let name = "";
  let designation = "";
  let company = "";
  let address = "";

  // =========================
  // ✅ DESIGNATION + NAME
  // =========================
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (
      /manager|engineer|developer|consultant|director|lead|analyst|sales/i.test(
        line.toLowerCase(),
      )
    ) {
      designation = line;

      // ✅ name always above designation
      if (i > 0) {
        name = lines[i - 1].trim();
      }

      break;
    }
  }

  // =========================
  // ✅ COMPANY
  // =========================
  let possibleCompanies = [];

  for (let line of lines) {
    const lower = line.toLowerCase();

    if (lower.includes("@") || lower.includes(".com") || /\d{5,}/.test(line)) {
      continue;
    }

    if (
      /(pvt|ltd|limited|technologies|services|solutions|systems|corp|inc|infotel)/i.test(
        line,
      )
    ) {
      possibleCompanies.push(line);
    }
  }

  company = possibleCompanies.sort((a, b) => b.length - a.length)[0] || "";

  // =========================
  // ✅ ADDRESS CLEANUP
  // =========================
  const companyIndex = lines.indexOf(company);

  if (companyIndex !== -1) {
    for (let i = companyIndex + 1; i < lines.length; i++) {
      const line = lines[i].trim();
      const lower = line.toLowerCase();

      // ❌ skip unwanted lines
      if (
        line === name ||
        line === designation ||
        lower.includes("technology redefining") ||
        lower.includes("@") ||
        lower.includes(".com")
      ) {
        continue;
      }

      address += line + " ";
    }
  }
  // =========================
  // ✅ FINAL CLEANUP
  // =========================

  // remove phone from name
  name = name.replace(/(\+91[\s-]?)?[0-9]{10}/g, "").trim();

  // remove email from designation
  designation = designation
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "")
    .trim();

  // remove special symbols from company
  company = company.replace(/[^A-Za-z0-9\s.&-]/g, "").trim();

  // fix website if missing www
  let website = websiteMatch ? websiteMatch[0].trim() : "";

  website = website.replace(/^[^a-zA-Z0-9]+/, "");

  if (website && !website.startsWith("www.")) {
    website = "www." + website.replace(/^www\./, "");
  }
  // =========================
// ✅ ADDRESS CLEANUP
// =========================

// remove telephone details
address = address.replace(/Tel:.*$/i, "").trim();

// fix OCR typo: ot No -> Plot No
address = address.replace(/\bot\s+No\b/i, "Plot No");

// fix OCR typo: Ist -> 1st
address = address.replace(/\bIst\b/g, "1st");

// fix OCR typo: S00 -> 500
address = address.replace(/\bS00\b/g, "500");

// remove random isolated noise words
address = address.replace(/\bae\b/g, "").trim();

// remove extra spaces
address = address.replace(/\s+/g, " ");
  return {
    name: name || "No Name Found",
    designation: designation || "Not found",
    phone: phoneMatch ? phoneMatch[0] : "",
    email: emailMatch ? emailMatch[0] : "",
    company,
    address: address.trim(),
    website,
  };
}
/* ===============================
   API ROUTE: SCAN CARD
   =============================== */

app.post("/scan-card", upload.array("images"), async (req, res) => {
  console.log("Files:", req.files);

  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: "No images uploaded" });
    }

    let combinedText = "";

    /* Run OCR for each image */

    for (const file of req.files) {
      const result = await Tesseract.recognize(file.path, "eng", {
        logger: (m) => console.log(m),
      });

      combinedText += result.data.text + "\n";
    }

    /* Print OCR text in terminal */

    console.log("OCR TEXT:\n", combinedText);

    /* Extract structured data */

    const data = extractDetails(combinedText);

    /* Store in database */

    db.query(
      "INSERT INTO visiting_cards(name,designation,phone,email,company,address,website,image_path,image_back) VALUES(?,?,?,?,?,?,?,?,?)",

      [
        data.name,
        data.designation,
        data.phone,
        data.email,
        data.company,
        data.address,
        data.website,
        req.files[0]?.filename || null,
        req.files[1]?.filename || null,
      ],

      (err) => {
        if (err) {
          console.error("DB INSERT ERROR:", err);
          return res.status(500).json({ error: "Database error" });
        }

        res.json({
          message: "Card scanned successfully",
          data: data,
        });
      },
    );
  } catch (err) {
    console.error("FULL SERVER ERROR:", err);

    res.status(500).json({
      error: "OCR processing failed",
      details: err.message,
    });
  }
});

/* ===============================
   API ROUTE: GET CARDS
   =============================== */

app.get("/cards", (req, res) => {
  const query = `
    SELECT id, name, designation, phone, email, company, address, website, image_path,image_back
    FROM visiting_cards
    ORDER BY id DESC
  `;

  db.query(query, (err, results) => {
    if (err) {
      return res.status(500).json({ error: "Database error" });
    }

    res.json(results);
  });
});

/* ===============================
   START SERVER
   =============================== */

app.listen(5000, async () => {
  console.log("Server running on http://localhost:5000");
  await open("http://localhost:5000");

});
app.delete("/cards/:id", (req, res) => {
  const id = req.params.id;

  db.query("DELETE FROM visiting_cards WHERE id = ?", [id], (err) => {
    if (err) {
      return res.status(500).json({ error: "Delete failed" });
    }

    res.json({ message: "Card deleted successfully" });
  });
});
app.put("/cards/:id", async (req, res) => {
  const id = req.params.id;
  const data = req.body;

  await db.query(
    `UPDATE visiting_cards 
     SET name=?, designation=?, phone=?, email=?, company=?, address=?, website=? 
     WHERE id=?`,
    [
      data.name,
      data.designation,
      data.phone,
      data.email,
      data.company,
      data.address,
      data.website,
      id
    ]
  );

  res.send({ success: true });
});