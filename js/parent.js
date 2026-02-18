import { auth, db } from "../firebase/config.js";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";

// -----------------------------
// Modern Notification Banner
// -----------------------------
function showMessage(msg, type = "info", duration = 4000) {
  const container = document.getElementById("notificationContainer");
  if (!container) return;

  const notif = document.createElement("div");
  notif.textContent = msg;
  notif.style.padding = "10px 15px";
  notif.style.marginBottom = "10px";
  notif.style.borderRadius = "5px";
  notif.style.color = "white";
  notif.style.fontFamily = "Arial, sans-serif";
  notif.style.boxShadow = "0 2px 6px rgba(0,0,0,0.2)";
  notif.style.opacity = "0";
  notif.style.transform = "translateY(-20px)";
  notif.style.transition = "opacity 0.3s ease, transform 0.3s ease";

  // Set background based on type
  switch (type) {
    case "error":
      notif.style.backgroundColor = "#e74c3c";
      break;
    case "success":
      notif.style.backgroundColor = "#2ecc71";
      break;
    case "warning":
      notif.style.backgroundColor = "#f1c40f";
      notif.style.color = "#333";
      break;
    default:
      notif.style.backgroundColor = "#3498db";
  }

  container.appendChild(notif);

  // Animate in
  requestAnimationFrame(() => {
    notif.style.opacity = "1";
    notif.style.transform = "translateY(0)";
  });

  // Remove after duration
  setTimeout(() => {
    notif.style.opacity = "0";
    notif.style.transform = "translateY(-20px)";
    setTimeout(() => container.removeChild(notif), 300);
  }, duration);
}

// -----------------------------
// DOM Elements
// -----------------------------
const parentPhoneInput = document.getElementById("parentPhone");
const studentAdmInput = document.getElementById("studentAdmNo");
const parentLoginBtn = document.getElementById("parentLoginBtn");
const resultsContainer = document.getElementById("parentResultsContainer");
const termSelect = document.getElementById("termSelect");
const yearSelect = document.getElementById("yearSelect");
const totalsParagraph = document.getElementById("totals");
const printReportBtn = document.getElementById("printReportBtn");

// -----------------------------
// Populate last 5 years dynamically
// -----------------------------
if (yearSelect?.tagName === "SELECT") {
  const currentYear = new Date().getFullYear();
  for (let y = currentYear; y >= currentYear - 4; y--) {
    const opt = document.createElement("option");
    opt.value = y;
    opt.textContent = y;
    yearSelect.appendChild(opt);
  }
}

// -----------------------------
// Clear Results
// -----------------------------
function clearResults() {
  const tbody = resultsContainer?.querySelector("tbody");
  if (tbody) tbody.innerHTML = `<tr><td colspan="7">No results found</td></tr>`;
  totalsParagraph.textContent = "";
}

// -----------------------------
// Fetch Student Results
// -----------------------------
async function fetchStudentResults(phone, admNo, term, year) {
  try {
    // Query student with phone + admission number + approved status
    const q = query(
      collection(db, "students"),
      where("parentPhone", "==", phone),
      where("admissionNumber", "==", admNo),
      where("status", "==", "approved")
    );

    const snap = await getDocs(q);

    if (snap.empty) {
      showMessage("Student not found or not approved yet", "error");
      clearResults();
      return;
    }

    const student = snap.docs[0];
    const studentId = student.id;

    // Fetch the results doc for that term and year
    const resultsDoc = await getDoc(
      doc(db, "results", `${studentId}_Term${term}_${year}`)
    );

    if (!resultsDoc.exists()) {
      showMessage("Results for this term/year not yet posted", "error");
      clearResults();
      return;
    }

    const data = resultsDoc.data();
    const tbody = resultsContainer?.querySelector("tbody");

    if (!tbody) {
      showMessage("Results table not found", "error");
      return;
    }

    tbody.innerHTML = "";

    let totalMarks = 0,
      totalPoints = 0;

    // Ensure data.results exists
    for (const subject in data.results ?? {}) {
      const r = data.results[subject] ?? {};

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${subject}</td>
        <td>${r.mid ?? "N/A"}</td>
        <td>${r.end ?? "N/A"}</td>
        <td>${r.total ?? 0}</td>
        <td>${typeof r.percentage === "number" ? r.percentage.toFixed(2) : 0}%</td>
        <td>${r.band ?? "N/A"}</td>
        <td>${r.points ?? 0}</td>
      `;
      tbody.appendChild(tr);

      totalMarks += r.total ?? 0;
      totalPoints += r.points ?? 0;
    }

    totalsParagraph.textContent = `Total Marks: ${totalMarks}, Total Points: ${totalPoints}, Mean Points: ${data.meanPoints ?? 0}`;

    showMessage("Results loaded successfully", "success");
  } catch (err) {
    console.error(err);
    showMessage("Failed to fetch results. " + err.message, "error");
    clearResults();
  }
}

// -----------------------------
// Parent Login Button
// -----------------------------
parentLoginBtn?.addEventListener("click", (event) => {
  event.preventDefault();

  const phone = parentPhoneInput?.value.trim();
  const admNo = studentAdmInput?.value.trim();
  const term = termSelect?.value;
  const year = yearSelect?.value;

  if (!phone || !admNo || !term || !year) {
    showMessage("Please enter phone, admission number, term, and year", "error");
    return;
  }

  fetchStudentResults(phone, admNo, term, year);
});

// -----------------------------
// Print Report
// -----------------------------
printReportBtn?.addEventListener("click", () => {
  const tbody = resultsContainer?.querySelector("tbody");
  if (!tbody || tbody.children.length === 0 || tbody.children[0].textContent.includes("No results")) {
    return showMessage("No results to print", "error");
  }

  const printWindow = window.open("", "_blank");
  printWindow.document.write(`
    <html>
      <head>
        <title>Student Report</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #ccc; padding: 8px; text-align: center; }
          th { background-color: #007BFF; color: white; }
          tr:nth-child(even) { background-color: #f2f2f2; }
        </style>
      </head>
      <body>${resultsContainer.innerHTML}</body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
  printWindow.close();
});
