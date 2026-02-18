// ================================
// Firebase imports
// ================================
import { auth, db } from "../firebase/config.js";
import { 
  signInWithEmailAndPassword 
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js";
import { 
  collection, addDoc, getDocs, query, where, doc, setDoc, serverTimestamp, getDoc, onSnapshot, updateDoc 
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";

// ================================
// CBC Subjects per Grade
// ================================
const classSubjects = {
  "1": ["Mathematics", "English", "Kiswahili", "Environmental Activities", "Creative Activities"],
  "2": ["Mathematics", "English", "Kiswahili", "Environmental Activities", "Creative Activities"],
  "3": ["Mathematics", "English", "Kiswahili", "Environmental Activities", "Creative Activities"],
  "4": ["Mathematics", "English", "Kiswahili", "Integrated Science", "Social Studies", "Religious Education", "Creative Arts", "Agriculture", "Pre-Technical Studies"],
  "5": ["Mathematics", "English", "Kiswahili", "Integrated Science", "Social Studies", "Religious Education", "Creative Arts", "Agriculture", "Pre-Technical Studies"],
  "6": ["Mathematics", "English", "Kiswahili", "Integrated Science", "Social Studies", "Religious Education", "Creative Arts", "Agriculture", "Pre-Technical Studies"],
  "7": ["Mathematics", "English", "Kiswahili", "Integrated Science", "Social Studies", "Religious Education", "Creative Arts", "Agriculture", "Pre-Technical Studies"],
  "8": ["Mathematics", "English", "Kiswahili", "Integrated Science", "Social Studies", "Religious Education", "Creative Arts", "Agriculture", "Pre-Technical Studies"],
  "9": ["Mathematics", "English", "Kiswahili", "Integrated Science", "Social Studies", "Religious Education", "Creative Arts", "Agriculture", "Pre-Technical Studies"]
};

// ================================
// DOM Elements
// ================================
const emailInput = document.getElementById("teacherEmail");
const passwordInput = document.getElementById("teacherPassword");
const loginBtn = document.getElementById("teacherLoginBtn");

const admNoInput = document.getElementById("admNo");
const studentNameInput = document.getElementById("studentName");
const parentPhoneInput = document.getElementById("parentPhone");
const studentGradeSelect = document.getElementById("studentGrade");
const studentsResultsContainer = document.getElementById("studentsResultsContainer");
const termSelect = document.getElementById("termSelect");
const yearInput = document.getElementById("yearInput");
const setFullMarksBtn = document.getElementById("setFullMarksBtn");
const registerStudentBtn = document.getElementById("registerStudentBtn");

// ================================
// LOGIN TEACHER
// ================================
loginBtn.addEventListener("click", async () => {
  try {
    const email = emailInput.value.trim();
    const password = passwordInput.value.trim();
    if (!email || !password) { alert("Enter email and password"); return; }

    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    const teacherDoc = await getDoc(doc(db, "users", user.uid));
    if (!teacherDoc.exists() || teacherDoc.data().role !== "teacher") {
      alert("You are not authorized as a teacher");
      await auth.signOut();
      return;
    }

    const teacherData = teacherDoc.data();

    if (teacherData.disabled) {
      alert("Your account has been disabled by admin. Contact administrator.");
      await auth.signOut();
      return;
    }

    const teacherClass = teacherData.classAssigned || null;
    if (!teacherClass || !classSubjects[teacherClass]) {
      alert("No valid class assigned. Contact administrator.");
      await auth.signOut();
      return;
    }

    loadTeacherStudents(teacherClass);
    alert(`Welcome, ${teacherData.name}! You are assigned to Grade ${teacherClass}.`);

  } catch (error) { 
    console.error(error); 
    alert("Login failed: " + error.message); 
  }
});

// ================================
// LOAD STUDENTS (REAL-TIME)
// ================================
async function loadTeacherStudents(teacherClass) {
  studentsResultsContainer.innerHTML = "<p>Loading students...</p>";
  const term = termSelect.value || "Term 1";
  const year = yearInput.value.trim() || new Date().getFullYear();

  try {
    const q = query(collection(db, "students"), where("grade", "==", teacherClass), where("status", "==", "approved"));
    onSnapshot(q, snapshot => {
      studentsResultsContainer.innerHTML = "";
      if (snapshot.empty) { studentsResultsContainer.innerHTML = "<p>No approved students found.</p>"; return; }
      snapshot.forEach(docSnap => {
        renderStudentCard(docSnap.id, docSnap.data(), term, year);
      });
    });
  } catch (error) { console.error(error); alert("Failed to load students."); }
}

// ================================
// REGISTER STUDENT
// ================================
registerStudentBtn.addEventListener("click", async () => {
  try {
    const teacherUid = auth.currentUser.uid;
    const teacherDoc = await getDoc(doc(db, "users", teacherUid));

    if (teacherDoc.data().disabled) {
      alert("You cannot register students because your account has been disabled.");
      return;
    }

    const admNo = admNoInput.value.trim();
    const name = studentNameInput.value.trim();
    const parentPhone = parentPhoneInput.value.trim();
    const grade = studentGradeSelect.value;
    if (!admNo || !name || !parentPhone || !grade) { alert("All fields are required."); return; }

    const teacherClass = teacherDoc.data().classAssigned;
    if (grade !== teacherClass) { alert("You can only register students in your assigned class."); return; }
    
    await addDoc(collection(db, "students"), {
      name,
      admissionNumber: admNo,
      grade,
      parentPhone,
      status: "pending",
      registeredBy: auth.currentUser.uid,
      createdAt: new Date()
    });

    alert("Student registered successfully. Awaiting admin approval.");
    admNoInput.value = ""; studentNameInput.value = ""; parentPhoneInput.value = ""; studentGradeSelect.value = "";

  } catch (error) { console.error(error); alert("Failed to register student."); }
});

// ================================
// RENDER STUDENT CARD WITH "OUT OF"
// ================================
function renderStudentCard(studentId, student, term, year) {
  if (!classSubjects[student.grade]) return; // safety check

  const card = document.createElement("div");
  card.className = "studentCard";
  card.innerHTML = `<h3>${student.name} (${student.admissionNumber})</h3>`;

  const table = document.createElement("table");
  table.innerHTML = `
    <thead>
      <tr>
        <th>Subject</th>
        <th>Midterm</th>
        <th>End Term</th>
        <th>Out Of</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;
  const tbody = table.querySelector("tbody");

  getDoc(doc(db, "fullMarks", `grade_${student.grade}`)).then(fullSnap => {
    const fullMarksData = fullSnap.exists() ? fullSnap.data().fullMarks : {};
    classSubjects[student.grade].forEach(subject => {
      const outOf = fullMarksData[subject] || 100;
      tbody.innerHTML += `
        <tr>
          <td>${subject}</td>
          <td><input type="number" class="midterm" data-subject="${subject}" min="0" placeholder="Midterm"></td>
          <td><input type="number" class="endterm" data-subject="${subject}" min="0" placeholder="End Term"></td>
          <td><input type="number" class="outOf" data-subject="${subject}" min="1" value="${outOf}"></td>
        </tr>
      `;
    });
  });

  const saveBtn = document.createElement("button");
  saveBtn.textContent = "Save Results";
  saveBtn.onclick = () => saveResults(studentId, student, card, term, year);

  card.appendChild(table);
  card.appendChild(saveBtn);
  studentsResultsContainer.appendChild(card);
}

// ================================
// SAVE RESULTS
// ================================
async function saveResults(studentId, student, card, term, year) {
  try {
    const midterms = card.querySelectorAll(".midterm");
    const endterms = card.querySelectorAll(".endterm");
    const outOfInputs = card.querySelectorAll(".outOf");

    let totalPoints = 0, totalSubjects = midterms.length, results = {};

    midterms.forEach((input, i) => {
      const subject = input.dataset.subject;
      const mid = Number(input.value) || 0;
      const end = Number(endterms[i].value) || 0;
      const maxMark = Math.max(Number(outOfInputs[i].value) || 100, 1);

      if (mid < 0 || mid > maxMark) throw new Error(`Invalid Midterm for ${subject}. Max: ${maxMark}`);
      if (end < 0 || end > maxMark) throw new Error(`Invalid End Term for ${subject}. Max: ${maxMark}`);

      const total = mid + end;
      const percentage = (total / (maxMark * 2)) * 100;

      let band, points;
      if (percentage >= 90) { band="EE1"; points=8; }
      else if (percentage >= 75) { band="EE2"; points=7; }
      else if (percentage >= 58) { band="ME1"; points=6; }
      else if (percentage >= 41) { band="ME2"; points=5; }
      else if (percentage >= 31) { band="AE1"; points=4; }
      else if (percentage >= 21) { band="AE2"; points=3; }
      else if (percentage >= 11) { band="BE1"; points=2; }
      else { band="BE2"; points=1; }

      results[subject] = { mid, end, total, percentage, band, points };
      totalPoints += points;
    });

    const meanPoints = (totalPoints / totalSubjects || 0).toFixed(2);

    await setDoc(doc(db, "results", `${studentId}_${term}_${year}`), {
      studentId,
      admissionNumber: student.admissionNumber,
      name: student.name,
      grade: student.grade,
      term,
      year,
      results,
      meanPoints,
      enteredBy: auth.currentUser.uid,
      createdAt: serverTimestamp()
    });
    alert(`Results saved for ${student.name}`);
  } catch (err) { console.error(err); alert(err.message); }
}

// ================================
// SET FULL MARKS BUTTON
// ================================
setFullMarksBtn.addEventListener("click", async () => {
  try {
    const teacherUid = auth.currentUser.uid;
    const teacherDoc = await getDoc(doc(db, "users", teacherUid));

    if (teacherDoc.data().disabled) {
      alert("You cannot set full marks because your account has been disabled.");
      return;
    }

    const teacherClass = teacherDoc.data().classAssigned;
    if (!classSubjects[teacherClass]) { alert("Invalid class."); return; }

    studentsResultsContainer.innerHTML = "";
    const card = document.createElement("div");
    card.className = "studentCard";
    card.innerHTML = `<h3>Set / Edit Full Marks for Grade ${teacherClass}</h3>`;

    const table = document.createElement("table");
    table.innerHTML = `<thead><tr><th>Subject</th><th>Full Marks</th></tr></thead><tbody></tbody>`;
    const tbody = table.querySelector("tbody");

    const fullMarksSnap = await getDoc(doc(db, "fullMarks", `grade_${teacherClass}`));
    const fullMarksData = fullMarksSnap.exists() ? fullMarksSnap.data().fullMarks : {};

    classSubjects[teacherClass].forEach(subject => {
      const currentMark = fullMarksData[subject] || "";
      tbody.innerHTML += `
        <tr>
          <td>${subject}</td>
          <td><input type="number" class="fullMarkInput" data-subject="${subject}" min="1" value="${currentMark}" placeholder="Enter full marks"></td>
        </tr>
      `;
    });

    const saveBtn = document.createElement("button");
    saveBtn.textContent = "Save Full Marks";
    saveBtn.onclick = async () => {
      const fullMarkInputs = card.querySelectorAll(".fullMarkInput");
      let updatedFullMarks = {};
      fullMarkInputs.forEach(input => {
        const subject = input.dataset.subject;
        const value = Number(input.value);
        if (isNaN(value) || value <= 0) { alert(`Enter valid mark for ${subject}`); throw new Error(`Invalid mark for ${subject}`); }
        updatedFullMarks[subject] = value;
      });

      await setDoc(doc(db, "fullMarks", `grade_${teacherClass}`), {
        grade: teacherClass,
        fullMarks: updatedFullMarks,
        updatedBy: teacherUid,
        updatedAt: serverTimestamp()
      });

      alert(`Full marks updated for Grade ${teacherClass}`);
      loadTeacherStudents(teacherClass);
    };

    card.appendChild(table);
    card.appendChild(saveBtn);
    studentsResultsContainer.appendChild(card);

  } catch (err) { console.error(err); alert("Failed to set full marks."); }
});
