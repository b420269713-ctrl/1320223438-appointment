// بيانات تدريبية قابلة للتعديل: كل محاضر له أيام محددة.
const courses = [
    { id: "MIS231", name: "برمجة صفحات الويب", lecturerIds: ["L1", "L2"] },
    { id: "MIS232", name: "قواعد البيانات", lecturerIds: ["L3", "L4"] },
    { id: "MIS331", name: "تحليل وتصميم النظم", lecturerIds: ["L1", "L4"] }
];

const lecturers = [
    { id: "L1", name: "د. أحمد علي", days: ["2027-01-10", "2027-01-11"] },
    { id: "L2", name: "د. سارة محمود", days: ["2027-01-11", "2027-01-12"] },
    { id: "L3", name: "د. رامي محمد", days: ["2027-01-10", "2027-01-13"] },
    { id: "L4", name: "د. محمد حسين", days: ["2027-01-12", "2027-01-13"] }
];

const settings = {
    workStart: "08:00", workEnd: "15:00",
    breakStart: "11:00", breakEnd: "12:00",
    slotMinutes: 20, studentIdLength: 10
};
const storageKey = "discussionBookings_1320223438";
let selectedCourse = null;
let selectedLecturer = null;
let selectedDay = null;
let selectedSlot = null;
let currentStep = 1;

const get = (id) => document.getElementById(id);
const form = get("booking-form");
const studentId = get("student-id");
studentId.minLength = settings.studentIdLength;
studentId.maxLength = settings.studentIdLength;
studentId.pattern = "[0-9]{" + settings.studentIdLength + "}";

// تحويل الوقت إلى دقائق ثم إعادته إلى صيغة HH:MM.
function toMinutes(time) {
    const parts = time.split(":").map(Number);
    return parts[0] * 60 + parts[1];
}
function formatTime(minutes) {
    return String(Math.floor(minutes / 60)).padStart(2, "0") + ":" +
           String(minutes % 60).padStart(2, "0");
}
function generateSlots() {
    const start = toMinutes(settings.workStart);
    const end = toMinutes(settings.workEnd);
    const pauseStart = toMinutes(settings.breakStart);
    const pauseEnd = toMinutes(settings.breakEnd);
    const result = [];
    if (!(start >= 0 && start <= pauseStart && pauseStart < pauseEnd &&
          pauseEnd <= end && end <= 1440 && Number.isInteger(settings.slotMinutes) &&
          settings.slotMinutes > 0)) return result;
    // كل فترة يجب أن تقع كاملة داخل وقت العمل وخارج الاستراحة.
    for (let time = start; time + settings.slotMinutes <= end; time += settings.slotMinutes) {
        const next = time + settings.slotMinutes;
        if (time < pauseEnd && next > pauseStart) continue;
        result.push({ start: formatTime(time), end: formatTime(next) });
    }
    return result;
}

// عدم تجاهل أخطاء التخزين كي لا يظهر نجاح غير حقيقي.
function loadBookings() {
    const data = localStorage.getItem(storageKey);
    if (data === null) return [];
    const bookings = JSON.parse(data);
    if (!Array.isArray(bookings) || bookings.some(b => !b || typeof b.lecturerId !== "string" ||
        typeof b.day !== "string" || typeof b.start !== "string" || typeof b.end !== "string")) {
        throw new Error("Invalid storage");
    }
    return bookings;
}
function isBooked(bookings, lecturerId, day, slot) {
    return bookings.some(b => b.lecturerId === lecturerId && b.day === day &&
        toMinutes(b.start) < toMinutes(slot.end) && toMinutes(b.end) > toMinutes(slot.start));
}
function showMessage(text) {
    get("message").textContent = text;
    get("message").hidden = !text;
}
function safeBookings() {
    try { return loadBookings(); }
    catch (error) {
        showMessage("تعذر قراءة الحجوزات المحلية. تحقق من السماح بالتخزين في المتصفح ثم أعد تحميل الصفحة.");
        return null;
    }
}
function dayText(day) {
    const date = new Date(day + "T12:00:00");
    return new Intl.DateTimeFormat("ar", { weekday: "long", calendar: "gregory" }).format(date) + " - " + day;
}
function slotText(slot) {
    return slot.start + " – " + slot.end;
}
function createCard(tag, title, description, buttonText, action, disabled = false) {
    const card = document.createElement("article");
    card.className = "choice-card";
    const badge = document.createElement("span");
    badge.className = "tag";
    badge.textContent = tag;
    const heading = document.createElement("h3");
    heading.textContent = title;
    const info = document.createElement("p");
    info.textContent = description;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "primary";
    button.textContent = buttonText;
    button.disabled = disabled;
    button.addEventListener("click", action);
    card.append(badge, heading, info, button);
    get("choices").appendChild(card);
}
function clearErrors() {
    form.querySelectorAll("input").forEach(input => input.removeAttribute("aria-invalid"));
    form.querySelectorAll(".error").forEach(error => error.textContent = "");
}
function resetForm() {
    form.reset();
    clearErrors();
    form.hidden = true;
    get("success").hidden = true;
    get("placeholder").hidden = false;
}

// تغيير المرحلة يعيد ضبط الاختيارات التابعة فقط، ولا يحذف الحجوزات.
function showStep(step, focus = true) {
    currentStep = step;
    selectedSlot = null;
    if (step <= 3) selectedDay = null;
    if (step <= 2) selectedLecturer = null;
    if (step === 1) selectedCourse = null;
    resetForm();
    showMessage("");
    get("choices").replaceChildren();
    get("choices").hidden = step === 4;
    get("appointment").hidden = step !== 4;
    get("back").hidden = step === 1;
    const titles = ["اختر المساق", "اختر المحاضر", "اختر يوم المناقشة", "اختر موعد المناقشة"];
    const descriptions = ["اختر المساق الذي ترغب في مناقشة مشروعه.", "اختر أحد محاضري المساق المحدد.",
        "اختر يوماً من الأيام المتاحة للمحاضر.", "اختر فترة متاحة ثم أدخل بياناتك لتأكيد الحجز."];
    get("stage-title").textContent = titles[step - 1];
    get("stage-description").textContent = descriptions[step - 1];
    document.querySelectorAll(".step").forEach(button => {
        const number = Number(button.dataset.step);
        button.disabled = number >= step;
        button.classList.toggle("active", number === step);
        button.classList.toggle("done", number < step);
        if (number === step) button.setAttribute("aria-current", "step");
        else button.removeAttribute("aria-current");
    });
    const summary = [];
    if (selectedCourse) summary.push(selectedCourse.name);
    if (selectedLecturer) summary.push(selectedLecturer.name);
    if (selectedDay) summary.push(dayText(selectedDay));
    get("selection-summary").textContent = summary.join(" / ");
    get("selection-summary").hidden = summary.length === 0;
    if (step === 1) renderCourses();
    if (step === 2) renderLecturers();
    if (step === 3) renderDays();
    if (step === 4) renderSlots();
    if (focus) get("stage-title").focus();
}
function renderCourses() {
    courses.forEach(course => createCard(course.id, course.name,
        lecturers.filter(l => course.lecturerIds.includes(l.id)).map(l => l.name).join("، "),
        "اختيار المساق", () => { selectedCourse = course; showStep(2); }));
}
function renderLecturers() {
    lecturers.filter(l => selectedCourse.lecturerIds.includes(l.id)).forEach(lecturer =>
        createCard("محاضر", lecturer.name, "عدد أيام المناقشة: " + lecturer.days.length,
            "اختيار المحاضر", () => { selectedLecturer = lecturer; showStep(3); }));
}
function renderDays() {
    const bookings = safeBookings();
    selectedLecturer.days.forEach(day => {
        const available = bookings === null ? null : generateSlots().filter(slot =>
            !isBooked(bookings, selectedLecturer.id, day, slot)).length;
        createCard("يوم المناقشة", dayText(day),
            available === null ? "تعذر قراءة الفترات" : available + " فترة متاحة",
            "اختيار اليوم", () => { selectedDay = day; showStep(4); });
    });
}
function renderSlots() {
    const grid = get("slots");
    grid.replaceChildren();
    get("slot-duration").textContent = settings.slotMinutes + " دقيقة لكل فترة";
    const bookings = safeBookings();
    let breakShown = false;
    function addBreak() {
        const item = document.createElement("div");
        item.className = "break";
        item.textContent = "استراحة من " + settings.breakStart + " إلى " + settings.breakEnd;
        grid.appendChild(item);
        breakShown = true;
    }
    generateSlots().forEach(slot => {
        if (!breakShown && toMinutes(slot.start) >= toMinutes(settings.breakEnd)) addBreak();
        const booked = bookings !== null && isBooked(bookings, selectedLecturer.id, selectedDay, slot);
        const active = !booked && selectedSlot && selectedSlot.start === slot.start;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "slot" + (booked ? " booked" : active ? " selected" : "");
        button.disabled = booked || bookings === null;
        button.setAttribute("aria-pressed", active ? "true" : "false");
        button.dataset.start = slot.start;
        const time = document.createElement("strong");
        time.dir = "ltr";
        time.textContent = slotText(slot);
        const status = document.createElement("small");
        status.textContent = bookings === null ? "غير متاح" : booked ? "محجوز" : active ? "مختار" : "متاح";
        button.append(time, status);
        button.addEventListener("click", () => selectSlot(slot));
        grid.appendChild(button);
    });
    if (!breakShown) addBreak();
    if (bookings && generateSlots().every(slot => isBooked(bookings, selectedLecturer.id, selectedDay, slot))) {
        showMessage("لا توجد فترات متاحة لهذا اليوم. اختر يوماً آخر.");
    }
}
function selectSlot(slot) {
    showMessage("");
    const bookings = safeBookings();
    if (!bookings) return;
    if (isBooked(bookings, selectedLecturer.id, selectedDay, slot)) {
        selectedSlot = null;
        resetForm();
        renderSlots();
        showMessage("هذه الفترة محجوزة، اختر فترة أخرى.");
        return;
    }
    selectedSlot = slot;
    get("placeholder").hidden = true;
    get("success").hidden = true;
    form.hidden = false;
    get("selected-slot").textContent = "الموعد المختار: " + slotText(slot);
    renderSlots();
    get("student-name").focus();
}
function fieldError(input, errorId, message) {
    get(errorId).textContent = message;
    input.setAttribute("aria-invalid", "true");
}
function validateForm() {
    clearErrors();
    const name = get("student-name");
    const email = get("email");
    const title = get("project-title");
    // نزيل المسافات الطرفية ونجمع المسافات المتكررة في الاسم فقط.
    name.value = name.value.trim().replace(/ +/g, " ");
    email.value = email.value.trim();
    title.value = title.value.trim();
    const namePattern = /^[A-Za-z\u0621-\u063A\u0641-\u064A ]+$/;
    const idPattern = new RegExp("^[0-9]{" + settings.studentIdLength + "}$");
    if (!name.validity.valid || name.value.length < 3 || name.value.length > 100 || !namePattern.test(name.value))
        fieldError(name, "name-error", "أدخل اسماً من 3 إلى 100 حرف عربي أو إنجليزي دون أرقام.");
    if (!studentId.validity.valid || !idPattern.test(studentId.value))
        fieldError(studentId, "id-error", "الرقم الجامعي يجب أن يتكون من " + settings.studentIdLength + " أرقام فقط.");
    if (!email.validity.valid || email.value.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value))
        fieldError(email, "email-error", "أدخل بريداً إلكترونياً صحيحاً بحد أقصى 100 حرف.");
    if (!title.validity.valid || title.value.length < 5 || title.value.length > 100)
        fieldError(title, "title-error", "أدخل عنواناً من 5 إلى 100 حرف.");
    const invalid = form.querySelector('[aria-invalid="true"]');
    if (invalid) { invalid.focus(); return false; }
    return true;
}
form.addEventListener("submit", event => {
    event.preventDefault();
    showMessage("");
    if (!validateForm()) return;
    // إعادة التحقق عند التأكيد: الموعد جزء من الجدول وغير محجوز.
    const validSelection = selectedCourse && selectedLecturer && selectedDay && selectedSlot &&
        selectedCourse.lecturerIds.includes(selectedLecturer.id) && selectedLecturer.days.includes(selectedDay) &&
        generateSlots().some(s => s.start === selectedSlot.start && s.end === selectedSlot.end);
    if (!validSelection) { showMessage("اختر فترة صحيحة قبل التأكيد."); return; }
    const bookings = safeBookings();
    if (!bookings) return;
    if (isBooked(bookings, selectedLecturer.id, selectedDay, selectedSlot)) {
        selectedSlot = null;
        resetForm();
        renderSlots();
        showMessage("تم حجز هذه الفترة مسبقاً. اختر فترة أخرى.");
        return;
    }
    const booking = {
        courseId: selectedCourse.id, lecturerId: selectedLecturer.id, day: selectedDay,
        start: selectedSlot.start, end: selectedSlot.end,
        studentName: get("student-name").value, studentId: studentId.value,
        email: get("email").value, projectTitle: get("project-title").value
    };
    bookings.push(booking);
    try { localStorage.setItem(storageKey, JSON.stringify(bookings)); }
    catch (error) { showMessage("تعذر حفظ الحجز. تحقق من إعدادات تخزين المتصفح."); return; }
    get("success-details").textContent = selectedLecturer.name + " / " + dayText(selectedDay) +
        " / " + slotText(selectedSlot);
    selectedSlot = null;
    form.reset();
    clearErrors();
    form.hidden = true;
    get("placeholder").hidden = true;
    get("success").hidden = false;
    renderSlots();
});
get("back").addEventListener("click", () => showStep(currentStep - 1));
get("new-booking").addEventListener("click", () => showStep(1));
document.querySelectorAll(".step").forEach(button => button.addEventListener("click", () => {
    const target = Number(button.dataset.step);
    if (target < currentStep) showStep(target);
}));
window.addEventListener("storage", event => {
    if (event.key !== storageKey && event.key !== null) return;
    if (currentStep === 3) { get("choices").replaceChildren(); renderDays(); }
    if (currentStep === 4) {
        const bookings = safeBookings();
        if (bookings && selectedSlot && isBooked(bookings, selectedLecturer.id, selectedDay, selectedSlot)) {
            selectedSlot = null;
            resetForm();
            showMessage("تم حجز الفترة المختارة في نافذة أخرى. اختر موعداً آخر.");
        }
        renderSlots();
    }
});
showStep(1, false);
