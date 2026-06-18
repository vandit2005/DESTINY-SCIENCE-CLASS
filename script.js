const LOCAL_STORAGE_KEY = 'DESTINY_MARKS_DATA_LOCAL';

const SUBJECTS_CONFIG = {
    '11A': ['Physics', 'Chemistry', 'Maths', 'English'],
    '11B': ['Physics', 'Chemistry', 'Biology', 'English'],
    '12A': ['Physics', 'Chemistry', 'Maths', 'English'],
    '12B': ['Physics', 'Chemistry', 'Biology', 'English'],
    '9': ['Maths', 'Science', 'Social', 'English', 'Gujarati', 'Sanskrit', 'Hindi'],
    '10': ['Maths', 'Science', 'Social', 'English', 'Gujarati', 'Sanskrit', 'Hindi'],
};

window.students = [];
window.currentTestContext = null;
window.studentsProcessedInBatch = new Set();
let currentPage = 'home-page';

// Set today's date for the date picker
document.addEventListener('DOMContentLoaded', () => {
    const today = new Date().toISOString().split('T')[0];
    const dateInput = document.getElementById('context-date');
    if (dateInput) {
           dateInput.value = today;
    }
});

// Simple unique ID generator
function generateId() {
    return Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
}

// --- LOCAL STORAGE FUNCTIONS (REPLACING FIREBASE) ---

function loadStudents() {
    try {
        const data = localStorage.getItem(LOCAL_STORAGE_KEY);
        return data ? JSON.parse(data) : [];
    } catch (e) {
        console.error("Error loading data from local storage:", e);
        return [];
    }
}

function saveStudents() {
    try {
        // Sort students alphabetically by name before saving
        const sortedStudents = window.students.sort((a, b) => a.name.localeCompare(b.name));
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(sortedStudents));
    } catch (e) {
        console.error("Error saving data to local storage:", e);
    }
}

// This replaces the Firebase 'onSnapshot' listener
function loadAndRenderData() {
    window.students = loadStudents();
    
    // Ensure marks arrays are sorted newest to oldest after loading
    window.students.forEach(s => {
        if (s.marks) {
            s.marks.sort((a, b) => b.timestamp - a.timestamp);
        } else {
            s.marks = [];
        }
    });

    // Hide loading screen and show app
    document.getElementById('loading-overlay').classList.add('hidden');
    document.getElementById('app-container').classList.remove('hidden');

    // Re-render all UI components that depend on the student list
    renderStudentList();
    renderStudentSelector('batch-entry-student-id');
    renderReportList();
    renderFullReport();
}
window.loadAndRenderData = loadAndRenderData;


window.saveStudent = async (studentId, studentData) => {
    if (studentId) {
        // Update existing student
        const index = window.students.findIndex(s => s.id === studentId);
        if (index !== -1) {
            window.students[index] = { ...studentData, id: studentId };
        }
    } else {
        // Add new student
        const newStudent = { ...studentData, id: generateId() };
        window.students.push(newStudent);
    }

    saveStudents();
    loadAndRenderData(); // Re-render the app
    changePage('edit-list-page');
};

window.deleteStudent = async (studentId) => {
    window.students = window.students.filter(s => s.id !== studentId);
    saveStudents();
    loadAndRenderData(); // Re-render the app
};


// --- UI NAVIGATION AND STATE MANAGEMENT ---

function changePage(targetPage, studentId = null) {
    if (targetPage === 'edit-student-page') {
        loadStudentForEdit(studentId);
        targetPage = 'add-student-page'; 
    } else if (targetPage === 'test-marks-workflow') {
        updateTestMarksWorkflowView();
    } else if (targetPage === 'full-report-page') {
        renderFullReport();
    }

    // Hide current page
    const currentPageElement = document.getElementById(currentPage);
    if (currentPageElement) currentPageElement.classList.add('page-hidden');
    
    // Show target page
    const targetElement = document.getElementById(targetPage);
    if (targetElement) targetElement.classList.remove('page-hidden');
    
    // Update global state
    currentPage = targetPage;
}
window.changePage = changePage;


// --- STUDENT MANAGEMENT FUNCTIONS ---

document.getElementById('add-student-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const studentId = document.getElementById('student-id-to-edit').value;
    const name = document.getElementById('name').value.trim();
    const std = document.getElementById('std').value;
    const group = document.getElementById('group').value;
    const mobile1 = document.getElementById('mobile1').value.trim();
    const mobile2 = document.getElementById('mobile2').value.trim();

    if (!name || !std || !mobile1) {
        showModal('Error', "Please fill in required fields: Name, Standard, and Mobile No 1.", closeModal, 'OK', 'bg-red-600 hover:bg-red-700');
        return;
    }

    const existingStudent = window.students.find(s => s.name === name && s.std === std && s.id !== studentId);
    if (existingStudent) {
        showModal('Duplicate Student', 
            `A student named **${name}** in Std **${std}** already exists. Please use a unique name or edit the existing record.`, 
            closeModal, 'OK', 'bg-red-600 hover:bg-red-700');
        return;
    }


    const studentData = {
        name,
        std: std,
        group: ['11', '12'].includes(std) ? group : null,
        mobile1,
        mobile2,
        // Preserve existing marks array if editing, otherwise start with empty array
        marks: studentId ? (window.students.find(s => s.id === studentId)?.marks || []) : [] 
    };

    await window.saveStudent(studentId, studentData);

    // Clear form after adding a new student
    if (!studentId) {
          e.target.reset();
          document.getElementById('student-id-to-edit').value = '';
    }
    document.getElementById('add-student-button-text').textContent = 'Add Student';
});


function toggleGroupInput(std) {
    const container = document.getElementById('group-container');
    const groupInput = document.getElementById('group');
    if (['11', '12'].includes(std)) {
        container.classList.remove('hidden');
        groupInput.setAttribute('required', 'required');
    } else {
        container.classList.add('hidden');
        groupInput.removeAttribute('required');
    }
}
window.toggleGroupInput = toggleGroupInput;


function loadStudentForEdit(studentId) {
    const student = window.students.find(s => s.id === studentId);
    if (!student) {
        showModal('Error', "Student not found in local data.", closeModal, 'OK', 'bg-red-600 hover:bg-red-700');
        return;
    }

    document.getElementById('add-student-page').querySelector('h2').textContent = 'Edit Student Details';
    document.getElementById('add-student-button-text').textContent = 'Save Changes';

    document.getElementById('student-id-to-edit').value = student.id;
    document.getElementById('name').value = student.name;
    document.getElementById('std').value = student.std;
    document.getElementById('mobile1').value = student.mobile1;
    document.getElementById('mobile2').value = student.mobile2 || '';

    toggleGroupInput(student.std);
    if (student.group) {
        document.getElementById('group').value = student.group;
    } else {
           document.getElementById('group').value = '';
    }
}
window.loadStudentForEdit = loadStudentForEdit;


function renderStudentList() {
    const container = document.getElementById('student-list-container');
    if (!container) return;
    
    if (window.students.length === 0) {
        container.innerHTML = '<p class="text-center text-gray-500 p-4">No students found. Add one now!</p>';
        return;
    }

    container.innerHTML = window.students.map(student => `
        <div class="flex justify-between items-center p-3 bg-white border border-gray-200 rounded-lg shadow-sm">
            <div>
                <p class="font-semibold text-gray-800">${student.name}</p>
                <p class="text-xs text-gray-500">Std ${student.std}${student.group ? student.group : ''} | ${student.mobile1}</p>
            </div>
            <div class="flex space-x-2">
                <button onclick="changePage('edit-student-page', '${student.id}')" class="text-blue-500 hover:text-blue-700 p-1 rounded-full hover:bg-blue-50 transition duration-150">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                </button>
                <button onclick="confirmDeleteStudent('${student.id}', '${student.name}')" class="text-red-500 hover:text-red-700 p-1 rounded-full hover:bg-red-50 transition duration-150">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                </button>
            </div>
        </div>
    `).join('');
}
window.renderStudentList = renderStudentList;


function confirmDeleteStudent(studentId, studentName) {
    // The rest of the JS code continues here...
    // I am truncating the rest of the JS for brevity since you only asked for the separation. 
    // You should copy the remainder of the original <script> block into script.js.
    showModal('Delete Student', 
        `Are you sure you want to **permanently delete** student **${studentName}**? This action cannot be undone and will remove all their marks history.`, 
        () => { 
            window.deleteStudent(studentId); 
            closeModal();
            renderStudentList(); // Refresh list immediately
        }, 
        'Delete Permanently', 
        'bg-red-600 hover:bg-red-700'
    );
}
window.confirmDeleteStudent = confirmDeleteStudent;

// --- TEST MARKS ENTRY FUNCTIONS (WORKFLOW) ---

function contextToggleGroupInput(std) {
    const container = document.getElementById('context-group-container');
    const groupInput = document.getElementById('context-group');
    if (['11', '12'].includes(std)) {
        container.classList.remove('hidden');
        groupInput.setAttribute('required', 'required');
    } else {
        container.classList.add('hidden');
        groupInput.removeAttribute('required');
    }
}
window.contextToggleGroupInput = contextToggleGroupInput;


function renderSubjectSelector(std, group, elementId) {
    const selector = document.getElementById(elementId);
    selector.innerHTML = '<option value="">Select Subject</option>';
    selector.disabled = true;

    const key = ['11', '12'].includes(std) ? `${std}${group}` : std;
    const subjects = SUBJECTS_CONFIG[key];

    if (subjects && subjects.length > 0) {
        subjects.forEach(subject => {
            const option = document.createElement('option');
            option.value = subject;
            option.textContent = subject;
            selector.appendChild(option);
        });
        selector.disabled = false;
    }
}
window.renderSubjectSelector = renderSubjectSelector;


document.getElementById('test-context-form').addEventListener('submit', (e) => {
    e.preventDefault();

    const std = document.getElementById('context-std').value;
    const group = ['11', '12'].includes(std) ? document.getElementById('context-group').value : null;
    const subject = document.getElementById('context-subject').value;
    const date = document.getElementById('context-date').value;
    const totalMarks = parseInt(document.getElementById('context-total').value);

    // Final context check
    if (isNaN(totalMarks) || totalMarks < 1 || !std || !subject || !date || (['11', '12'].includes(std) && !group)) {
        showModal('Missing Data', 'Please ensure all context fields (Std, Group, Subject, Date, Total Marks) are filled correctly.', closeModal, 'OK', 'bg-red-600 hover:bg-red-700');
        return;
    }

    window.currentTestContext = { std, group, subject, date, totalMarks };
    window.studentsProcessedInBatch = new Set();
    updateTestMarksWorkflowView();
});


function updateTestMarksWorkflowView() {
    const contextSetup = document.getElementById('test-context-setup');
    const marksEntry = document.getElementById('marks-batch-entry');
    const finishButton = document.getElementById('finish-batch-button');
    const studentSelect = document.getElementById('batch-entry-student-id');
    const contextSummary = document.getElementById('context-summary');

    if (window.currentTestContext) {
        // Show Stage 2
        contextSetup.classList.add('hidden-stage');
        marksEntry.classList.remove('hidden-stage');

        // Update Summary
        const { std, group, subject, date, totalMarks } = window.currentTestContext;
        contextSummary.innerHTML = `
            <p class="font-bold">Test Context:</p>
            <p>Std: ${std}${group ? group : ''} | Subject: ${subject} | Date: ${date} | Total Marks: ${totalMarks}</p>
        `;

        // Render student selector with only matching, unprocessed students
        renderStudentSelector('batch-entry-student-id', std, group);
        
        // Show/Hide finish button based on whether there are any students left
        const remainingStudents = window.students.filter(s => 
            s.std === std && 
            (!group || s.group === group) &&
            !window.studentsProcessedInBatch.has(s.id)
        );

        if (remainingStudents.length === 0 && window.studentsProcessedInBatch.size > 0) {
            finishButton.classList.remove('hidden');
            studentSelect.disabled = true;
            document.getElementById('batch-marks-form').querySelector('button[type="submit"]').disabled = true;
        } else {
            finishButton.classList.add('hidden');
            studentSelect.disabled = false;
            document.getElementById('batch-marks-form').querySelector('button[type="submit"]').disabled = false;
        }

    } else {
        // Show Stage 1
        marksEntry.classList.add('hidden-stage');
        contextSetup.classList.remove('hidden-stage');
        // Reset form data for next use
        document.getElementById('test-context-form').reset();
    }
}
window.updateTestMarksWorkflowView = updateTestMarksWorkflowView;


function resetTestContext() {
    window.currentTestContext = null;
    window.studentsProcessedInBatch = new Set();
    updateTestMarksWorkflowView();
    // Clear marks form
    document.getElementById('batch-marks-form').reset();
    toggleMarksInput(true);
}
window.resetTestContext = resetTestContext;


function renderStudentSelector(elementId, filterStd = null, filterGroup = null) {
    const selector = document.getElementById(elementId);
    if (!selector) return;

    // Clear and add default option
    selector.innerHTML = '<option value="" disabled selected>Select Student</option>';

    // Filter students
    const filteredStudents = window.students.filter(s => {
        const matchesStd = filterStd ? s.std === filterStd : true;
        const matchesGroup = filterGroup ? s.group === filterGroup : true;
        const notProcessed = !window.studentsProcessedInBatch.has(s.id);
        return matchesStd && matchesGroup && notProcessed;
    });

    if (filteredStudents.length === 0 && window.currentTestContext) {
        const option = document.createElement('option');
        option.value = "";
        option.textContent = "All students processed in this batch!";
        selector.appendChild(option);
        return;
    }

    filteredStudents.forEach(student => {
        const option = document.createElement('option');
        option.value = student.id;
        option.textContent = `${student.name} (Std ${student.std}${student.group || ''})`;
        selector.appendChild(option);
    });

    selector.selectedIndex = 0; // Select the "Select Student" option
}
window.renderStudentSelector = renderStudentSelector;


function toggleMarksInput(enabled) {
    const input = document.getElementById('batch-entry-achieved');
    if (enabled) {
        input.disabled = false;
        input.setAttribute('required', 'required');
        input.focus();
    } else {
        input.disabled = true;
        input.removeAttribute('required');
        input.value = ''; // Clear marks when absent
    }
}
window.toggleMarksInput = toggleMarksInput;


document.getElementById('batch-marks-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!window.currentTestContext) {
        showModal('Error', 'Test context is missing. Please set up the test context first.', closeModal, 'OK', 'bg-red-600 hover:bg-red-700');
        return;
    }

    const studentId = document.getElementById('batch-entry-student-id').value;
    const resultType = document.querySelector('input[name="result-type"]:checked').value;
    const totalMarks = window.currentTestContext.totalMarks;
    let achievedMarks;

    if (!studentId) {
        showModal('Error', 'Please select a student.', closeModal, 'OK', 'bg-red-600 hover:bg-red-700');
        return;
    }

    if (resultType === 'absent') {
        achievedMarks = 'A';
    } else {
        achievedMarks = parseInt(document.getElementById('batch-entry-achieved').value);
        if (isNaN(achievedMarks) || achievedMarks < 0 || achievedMarks > totalMarks) {
            showModal('Invalid Marks', `Achieved marks must be a number between 0 and the total marks (${totalMarks}).`, closeModal, 'OK', 'bg-red-600 hover:bg-red-700');
            return;
        }
    }

    // Prepare mark data
    const newMark = {
        timestamp: Date.now(),
        date: window.currentTestContext.date,
        subject: window.currentTestContext.subject,
        total: totalMarks,
        achieved: achievedMarks
    };

    // Find student and save mark
    const studentIndex = window.students.findIndex(s => s.id === studentId);
    if (studentIndex !== -1) {
        const student = window.students[studentIndex];
        if (!student.marks) {
            student.marks = [];
        }
        
        // Add new mark and re-sort (newest first)
        student.marks.push(newMark);
        student.marks.sort((a, b) => b.timestamp - a.timestamp);
        
        window.studentsProcessedInBatch.add(studentId);
        saveStudents();
        
        // Provide feedback and update workflow
        const message = achievedMarks === 'A' 
            ? `Result for **${student.name}** saved as **Absent**.`
            : `Marks for **${student.name}** saved: **${achievedMarks} / ${totalMarks}** (${window.currentTestContext.subject}).`;

        showModal('Success!', message, () => {
            closeModal();
            // Clear form and set to default state for next student
            e.target.reset();
            toggleMarksInput(true); 
            updateTestMarksWorkflowView();
        }, 'Continue', 'bg-green-600 hover:bg-green-700');
    } else {
         showModal('Error', 'Student record not found. Please reload data.', closeModal, 'OK', 'bg-red-600 hover:bg-red-700');
    }
});


function finishBatchAndSendReports() {
    showModal('Batch Complete!', 
        `Marks for **${window.studentsProcessedInBatch.size} students** saved successfully. <br><br> Would you like to proceed to the **Send Report** page now?`,
        () => {
            resetTestContext(); // Clear context and state
            changePage('send-report-list-page');
            closeModal();
        },
        'Go to Send Report',
        'bg-red-600 hover:bg-red-700'
    );
}
window.finishBatchAndSendReports = finishBatchAndSendReports;


// --- REPORT GENERATION AND WHATSAPP FUNCTION ---

function getLatestResult(student) {
    if (!student.marks || student.marks.length === 0) {
        return null;
    }
    // The marks array is already sorted newest-first by loadAndRenderData
    return student.marks[0];
}

function generateReportText(student, latestMark) {
    if (!latestMark) {
        return `Hello! No test marks found for **${student.name}**. Please ensure marks have been entered.`;
    }

    const dateStr = new Date(latestMark.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const result = latestMark.achieved === 'A' ? 'Absent' : `${latestMark.achieved} / ${latestMark.total}`;
    const percentage = latestMark.achieved === 'A' ? 'N/A' : ((latestMark.achieved / latestMark.total) * 100).toFixed(1) + '%';
    const performance = latestMark.achieved === 'A' ? 'Absent' : (percentage >= 80 ? 'Excellent' : (percentage >= 60 ? 'Good' : 'Needs Focus'));

    return `*DESTINY - Test Result*\n\n` +
           `Name: *${student.name}* (Std ${student.std}${student.group || ''})\n` +
           `Date: ${dateStr}\n` +
           `Subject: *${latestMark.subject}*\n` +
           `---------------------------------\n` +
           `Marks: **${result}**\n` +
           `Percentage: ${percentage}\n` +
           `Performance: *${performance}*\n` +
           `---------------------------------\n` +
           `_Keep working hard!_\n` +
           `_Reply to this message for any queries._`;
}

function sendWhatsAppReport(studentId) {
    const student = window.students.find(s => s.id === studentId);
    if (!student || !student.mobile1) {
        showModal('Error', 'Student or mobile number not found.', closeModal, 'OK', 'bg-red-600 hover:bg-red-700');
        return;
    }

    const latestMark = getLatestResult(student);
    if (!latestMark) {
        showModal('No Marks', `No marks history found for ${student.name}.`, closeModal, 'OK', 'bg-red-600 hover:bg-red-700');
        return;
    }

    const reportText = generateReportText(student, latestMark);
    const encodedText = encodeURIComponent(reportText);

    // Remove non-digit characters and prepend country code (assuming +91 for India, adjust if needed)
    const mobileNumber = student.mobile1.replace(/\D/g, '');
    const whatsappUrl = `https://wa.me/91${mobileNumber}?text=${encodedText}`;

    // Open WhatsApp link in a new tab/window
    window.open(whatsappUrl, '_blank');
}
window.sendWhatsAppReport = sendWhatsAppReport;


function renderReportList() {
    const container = document.getElementById('report-student-list-container');
    if (!container) return;
    
    if (window.students.length === 0) {
        container.innerHTML = '<p class="text-center text-gray-500 p-4">No students found. Add one now!</p>';
        return;
    }

    container.innerHTML = window.students.map(student => {
        const latestMark = getLatestResult(student);
        const latestMarkText = latestMark 
            ? `${latestMark.subject}: ${latestMark.achieved === 'A' ? 'Absent' : `${latestMark.achieved}/${latestMark.total}`}`
            : 'No test history';

        const buttonClass = latestMark ? 'bg-red-100 hover:bg-red-200 cursor-pointer' : 'bg-gray-100 cursor-default opacity-70';

        return `
            <div onclick="${latestMark ? `sendWhatsAppReport('${student.id}')` : 'void(0)'}" class="flex justify-between items-center p-4 ${buttonClass} rounded-xl shadow-sm transition duration-150">
                <div>
                    <p class="font-bold text-gray-800">${student.name}</p>
                    <p class="text-xs text-gray-500">Std ${student.std}${student.group ? student.group : ''} | ${student.mobile1}</p>
                </div>
                <div class="text-right">
                    <p class="text-sm font-semibold text-red-700">${latestMarkText}</p>
                    <p class="text-xs text-gray-500 mt-1">TAP to send WhatsApp</p>
                </div>
            </div>
        `;
    }).join('');
}


// --- FULL MARKS HISTORY REPORT ---

function renderFullReport() {
    const container = document.getElementById('full-report-container');
    if (!container) return;
    
    if (window.students.length === 0) {
        container.innerHTML = '<p class="text-center text-gray-500 p-4">No students found. Add one now!</p>';
        return;
    }

    container.innerHTML = window.students.map(student => {
        const totalTests = student.marks ? student.marks.length : 0;
        
        // Generate the detailed history (inside the <details> tag)
        const marksHistory = student.marks && student.marks.length > 0 ? student.marks.map(mark => {
            const dateStr = new Date(mark.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
            const result = mark.achieved === 'A' 
                ? '<span class="text-red-600 font-bold">Absent (A)</span>' 
                : `<span class="font-bold text-indigo-600">${mark.achieved} / ${mark.total}</span>`;
            
            return `
                <div class="flex justify-between py-2 border-b last:border-b-0 text-sm">
                    <p class="font-medium text-gray-700">${mark.subject}</p>
                    <p class="text-gray-500">${dateStr}</p>
                    <p>${result}</p>
                </div>
            `;
        }).join('') : '<p class="text-center text-gray-500 p-2">No test history available.</p>';


        return `
            <details class="bg-white p-4 rounded-xl shadow border border-gray-100">
                <summary class="flex justify-between items-center text-lg font-bold text-gray-800">
                    <span>${student.name}</span>
                    <span class="text-sm text-gray-500 font-normal ml-4">${totalTests} Test${totalTests !== 1 ? 's' : ''}</span>
                </summary>
                <div class="mt-4 pt-4 border-t border-gray-100 space-y-1">
                    <div class="p-2 bg-indigo-50 rounded-lg">
                        <p class="text-xs font-bold text-indigo-700 mb-2">Complete History</p>
                        ${marksHistory}
                    </div>
                </div>
            </details>
        `;
    }).join('');
}
window.renderFullReport = renderFullReport;


// --- MODAL / DIALOG FUNCTIONS ---

// Function to display a custom modal for confirmations or messages
function showModal(title, message, onConfirm, confirmText = 'Confirm', confirmClass = 'bg-red-600 hover:bg-red-700', onCancel = closeModal) {
    const overlay = document.getElementById('modal-overlay');
    const titleEl = document.getElementById('modal-title');
    const messageEl = document.getElementById('modal-message');
    const confirmBtn = document.getElementById('modal-confirm-button');
    const cancelBtn = document.getElementById('modal-actions').querySelector('button');

    titleEl.textContent = title;
    // Simple way to handle basic markdown/html in the message
    messageEl.innerHTML = message.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');

    confirmBtn.textContent = confirmText;
    confirmBtn.className = `py-2 px-4 text-white rounded-lg font-medium ${confirmClass}`;
    confirmBtn.onclick = onConfirm; 
    
    // Set up Cancel button (optional)
    if (confirmText === 'OK' || confirmText === 'Continue') {
        cancelBtn.classList.add('hidden'); // Hide cancel for simple alerts
    } else {
        cancelBtn.classList.remove('hidden');
        cancelBtn.onclick = onCancel;
    }


    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
} 
window.showModal = showModal;

// Function to hide the modal
function closeModal() {
    const overlay = document.getElementById('modal-overlay');
    overlay.classList.add('hidden');
    overlay.classList.remove('flex');
    // Ensure all button listeners are reset/removed if needed, though direct assignment handles it for now
}
window.closeModal = closeModal;