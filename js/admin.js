import { auth, db } from "../firebase/config.js";
import {
  collection, getDocs, query, where,
  doc, updateDoc, deleteDoc, addDoc, setDoc, getDoc
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js";

// ==============================
// BANNER MESSAGE
// ==============================
function showMessage(msg, type = "info") {
  const banner = document.getElementById("messageBanner");
  if (!banner) return console.log("Banner element missing");
  banner.textContent = msg;
  banner.style.background =
    type === "success" ? "#28a745" :
    type === "error" ? "#dc3545" : "#007bff";
  banner.style.color = "#fff"; // ensure text is readable
  banner.classList.add("show");
  setTimeout(() => banner.classList.remove("show"), 4000);
}
// ==============================
// PENDING STUDENTS (Optimized)
// ==============================
async function loadPendingStudents() {
  try {
    const q = query(collection(db, "students"), where("status", "==", "pending"));
    const snap = await getDocs(q);
    const tableBody = document.querySelector("#pendingStudentsTable tbody");
    if (!tableBody) return;

    tableBody.innerHTML = "";

    if (snap.empty) {
      tableBody.innerHTML = `<tr><td colspan="6">No pending students found</td></tr>`;
      return;
    }

    // Collect all teacher IDs from students
    const teacherIds = snap.docs
      .map(docSnap => docSnap.data())
      .filter(s => s.registeredByRole === "teacher")
      .map(s => s.registeredBy);

    // Fetch all teachers in one batch
    let teachersMap = {};
    if (teacherIds.length > 0) {
      const uniqueTeacherIds = [...new Set(teacherIds)]; // remove duplicates
      const teacherPromises = uniqueTeacherIds.map(id => getDoc(doc(db, "users", id)));
      const teacherDocs = await Promise.all(teacherPromises);
      teacherDocs.forEach(tSnap => {
        if (tSnap.exists()) {
          teachersMap[tSnap.id] = tSnap.data();
        }
      });
    }

    // Render students
    for (const docSnap of snap.docs) {
      const s = docSnap.data();
      let registeredByName = "Admin";
      let teacherDisabled = false;

      if (s.registeredByRole === "teacher" && teachersMap[s.registeredBy]) {
        registeredByName = teachersMap[s.registeredBy].name;
        teacherDisabled = teachersMap[s.registeredBy].disabled || false;
      }

      tableBody.innerHTML += `
        <tr ${teacherDisabled ? 'style="background:#f8d7da;"' : ''}>
          <td>${s.admissionNumber || s.admNo || "N/A"}</td>
          <td>${s.name}</td>
          <td>${s.grade}</td>
          <td>${s.parentPhone || "N/A"}</td>
          <td>${registeredByName}${teacherDisabled ? " (disabled)" : ""}</td>
          <td>
            <button onclick="approveStudent('${docSnap.id}')">Approve</button>
            <button onclick="rejectStudent('${docSnap.id}')">Reject</button>
          </td>
        </tr>`;
    }
  } catch (err) {
    console.error(err);
    showMessage("Failed to load pending students", "error");
  }
}
// ==============================
// TEACHERS MANAGEMENT
// ==============================
const addTeacherBtn = document.getElementById("addTeacherBtn");
const teachersTable = document.getElementById("teachersTable")?.querySelector("tbody");

async function loadTeachers() {
  try {
    if (!teachersTable) return;
    const snap = await getDocs(collection(db, "users"));
    teachersTable.innerHTML = "";
    if (snap.empty) {
      teachersTable.innerHTML = `<tr><td colspan="5">No teachers registered</td></tr>`;
      return;
    }

    for (const docSnap of snap.docs) {
      const t = docSnap.data();
      if (t.role !== "teacher") continue;
      teachersTable.innerHTML += `
        <tr>
          <td>${t.name}</td>
          <td>${t.grade || "N/A"}</td>
          <td>${t.email}</td>
          <td>${t.disabled ? "Disabled" : "Active"}</td>
          <td>
            <button onclick="toggleTeacherStatus('${docSnap.id}', ${!t.disabled})">
              ${t.disabled ? "Enable" : "Disable"}
            </button>
            <button onclick="removeTeacher('${docSnap.id}')">Remove</button>
          </td>
        </tr>`;
    }
  } catch (err) {
    console.error(err);
    showMessage("Failed to load teachers", "error");
  }
}

addTeacherBtn?.addEventListener("click", async () => {
  const name = document.getElementById("teacherName").value.trim();
  const email = document.getElementById("teacherEmail").value.trim();
  const grade = document.getElementById("teacherGrade").value;
  const password = document.getElementById("teacherPassword").value.trim();
  if (!name || !email || !grade || !password) return showMessage("All fields required", "error");

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await setDoc(doc(db, "users", cred.user.uid), {
      uid: cred.user.uid,
      name,
      email,
      grade,
      role: "teacher",
      disabled: false,
      createdAt: new Date()
    });
    showMessage("Teacher added successfully", "success");
    loadTeachers();
  } catch (e) {
    console.error(e);
    showMessage(e.message, "error");
  }
});

window.toggleTeacherStatus = async (id, disable) => {
  try {
    await updateDoc(doc(db, "users", id), { disabled: disable });
    showMessage(`Teacher ${disable ? "disabled" : "enabled"}`, "success");
    loadTeachers();
    loadPendingStudents();
  } catch (err) {
    console.error(err);
    showMessage("Failed to update teacher status", "error");
  }
};

window.removeTeacher = async (id) => {
  try {
    await deleteDoc(doc(db, "users", id));
    showMessage("Teacher removed", "success");
    loadTeachers();
    loadPendingStudents();
  } catch (e) {
    console.error(e);
    showMessage("Failed to remove teacher", "error");
  }
};

// ==============================
// ADMIN MANAGEMENT
// ==============================
document.getElementById("addAdminBtn")?.addEventListener("click", async () => {
  const name = document.getElementById("adminName").value.trim();
  const email = document.getElementById("adminEmail").value.trim();
  const password = document.getElementById("adminPassword").value.trim();
  if (!name || !email || !password) return showMessage("All fields required", "error");

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await setDoc(doc(db, "users", cred.user.uid), {
      uid: cred.user.uid,
      name,
      email,
      role: "admin",
      createdAt: new Date()
    });
    showMessage("Admin added successfully", "success");
  } catch (e) {
    console.error(e);
    showMessage(e.message, "error");
  }
});

// ==============================
// STUDENT MANAGEMENT
// ==============================
document.getElementById("addStudentBtn")?.addEventListener("click", async () => {
  const name = document.getElementById("studentName").value.trim();
  const adm = document.getElementById("studentAdmNo").value.trim();
  const grade = document.getElementById("studentGrade").value;
  const phone = document.getElementById("parentPhone").value.trim();
  if (!name || !adm || !grade || !phone) return showMessage("All fields required", "error");

  try {
    await addDoc(collection(db, "students"), {
      name,
      admissionNumber: adm,
      grade,
      parentPhone: phone,
      status: "pending",
      registeredBy: auth.currentUser.uid,
      registeredByRole: "admin",
      createdAt: new Date()
    });
    showMessage("Student added successfully", "success");
    loadPendingStudents();
  } catch (err) {
    console.error(err);
    showMessage("Failed to add student", "error");
  }
});

document.getElementById("removeStudentBtn")?.addEventListener("click", async () => {
  const admNo = document.getElementById("removeAdmNo").value.trim();
  if (!admNo) return showMessage("Provide admission number", "error");

  try {
    const q = query(collection(db, "students"), where("admissionNumber", "==", admNo));
    const snap = await getDocs(q);
    if (snap.empty) return showMessage("Student not found", "error");

    for (const docSnap of snap.docs) {
      await deleteDoc(doc(db, "students", docSnap.id));
      const resultsQ = query(collection(db, "results"), where("admissionNumber", "==", admNo));
      const resultsSnap = await getDocs(resultsQ);
      for (const rSnap of resultsSnap.docs) {
        await deleteDoc(doc(db, "results", rSnap.id));
      }
    }
    showMessage("Student and results removed", "success");
    loadPendingStudents();
  } catch (err) {
    console.error(err);
    showMessage("Failed to remove student", "error");
  }
});

document.getElementById("promoteBtn")?.addEventListener("click", async () => {
  const grade = document.getElementById("promoteGrade").value;
  if (!grade) return showMessage("Select grade to promote", "error");
  try {
    const nextGradeNum = Math.min(parseInt(grade) + 1, 9); // max grade 9
    const nextGrade = nextGradeNum.toString();
    const q = query(collection(db, "students"), where("grade", "==", grade));
    const snap = await getDocs(q);
    for (const docSnap of snap.docs) {
      await updateDoc(doc(db, "students", docSnap.id), { grade: nextGrade });
    }
    showMessage(`Grade ${grade} promoted to ${nextGrade}`, "success");
    loadPendingStudents();
  } catch (err) {
    console.error(err);
    showMessage("Failed to promote grade", "error");
  }
});

// ==============================
// RESULTS PORTAL LOCK/UNLOCK
// ==============================
document.getElementById("lockResultsBtn")?.addEventListener("click", async () => {
  try {
    const ref = doc(db, "portalSettings", "results");
    const snap = await getDoc(ref);
    const newState = snap.exists() ? !snap.data().locked : true;
    await setDoc(ref, { locked: newState }, { merge: true });
    showMessage(`Results ${newState ? "locked" : "unlocked"}`, "success");
  } catch (err) {
    console.error(err);
    showMessage("Failed to update portal status", "error");
  }
});

// ==============================
// GRADE ANALYSIS
// ==============================
document.getElementById("loadAnalysisBtn")?.addEventListener("click", async () => {
  const grade = document.getElementById("analysisGrade").value;
  const term = document.getElementById("analysisTerm").value;
  const year = document.getElementById("analysisYear").value;
  if (!grade || !term || !year) return showMessage("Select grade, term, and year", "error");

  try {
    const tableBody = document.getElementById("analysisTable")?.querySelector("tbody");
    if (!tableBody) return;
    tableBody.innerHTML = "";

    const snap = await getDocs(collection(db, "results"));
    if (snap.empty) { 
      tableBody.innerHTML = `<tr><td colspan="6">No results found</td></tr>`; 
      return; 
    }

    const rows = [];
    snap.forEach(docSnap => {
      const r = docSnap.data();
      if (r.grade !== grade) return;
      rows.push(r);
    });

    if (!rows.length) { 
      tableBody.innerHTML = `<tr><td colspan="6">No results for selected grade</td></tr>`; 
      return; 
    }

    rows.sort((a, b) => (b.meanPoints || 0) - (a.meanPoints || 0));

    rows.forEach((r, i) => {
      const totalMarks = Object.values(r.results || {}).reduce((sum, s) => sum + (s.total || 0), 0);
      const meanPoints = Object.keys(r.results || {}).length > 0
        ? Object.values(r.results).reduce((sum, s) => sum + (s.points || 0), 0) / Object.keys(r.results).length
        : 0;
      tableBody.innerHTML += `
        <tr>
          <td>${r.admissionNumber}</td>
          <td>${r.name}</td>
          <td>${r.grade}</td>
          <td>${totalMarks}</td>
          <td>${meanPoints.toFixed(2)}</td>
          <td>${i + 1}</td>
        </tr>`;
    });
  } catch (err) {
    console.error(err);
    showMessage("Failed to load analysis", "error");
  }
});

// ==============================
// INIT
// ==============================
document.addEventListener("DOMContentLoaded", () => {
  loadPendingStudents();
  loadTeachers();
});
