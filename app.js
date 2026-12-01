
// =====================================
// MY WORK TRACKER
// Local storage using IndexedDB
// =====================================

const DB_NAME = "WorkTimeTrackerDB";
const DB_VERSION = 1;
const STORE_NAME = "work_records";

let db;
let selectedWeek = new Date();

// =====================================
// DATABASE
// =====================================

function openDatabase() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = function (event) {
            const database = event.target.result;

            if (!database.objectStoreNames.contains(STORE_NAME)) {
                database.createObjectStore(STORE_NAME, {
                    keyPath: "id",
                    autoIncrement: true
                });
            }
        };

        request.onsuccess = function (event) {
            resolve(event.target.result);
        };

        request.onerror = function () {
            reject(request.error);
        };
    });
}

function getAllRecords() {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readonly");
        const request = transaction.objectStore(STORE_NAME).getAll();

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function saveRecord(record) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        const store = transaction.objectStore(STORE_NAME);

        const request = record.id
            ? store.put(record)
            : store.add(record);

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function deleteRecord(id) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        const request = transaction.objectStore(STORE_NAME).delete(id);

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

function replaceAllRecords(records) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        const store = transaction.objectStore(STORE_NAME);

        store.clear();

        records.forEach(record => {
            const cleanRecord = {
                work_name: record.work_name,
                place: record.place,
                work_date: record.work_date,
                start_time: record.start_time,
                end_time: record.end_time
            };

            store.add(cleanRecord);
        });

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
    });
}

// =====================================
// WORKING HOURS
// =====================================

function calculateHours(startTime, endTime) {
    const [startHour, startMinute] = startTime.split(":").map(Number);
    const [endHour, endMinute] = endTime.split(":").map(Number);

    let start = startHour * 60 + startMinute;
    let end = endHour * 60 + endMinute;

    // Support overnight shifts
    if (end < start) {
        end += 24 * 60;
    }

    return (end - start) / 60;
}

function formatHours(hours) {
    return hours.toFixed(2);
}

// =====================================
// DATE HELPERS
// =====================================

function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getWeekStart(date) {
    const result = new Date(date);
    result.setHours(0, 0, 0, 0);

    const day = result.getDay();
    const difference = day === 0 ? -6 : 1 - day;

    result.setDate(result.getDate() + difference);

    return result;
}

function addDays(date, days) {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
}

function displayDate(dateString) {
    const [year, month, day] = dateString.split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString(
        "en-GB",
        {
            day: "2-digit",
            month: "short",
            year: "numeric"
        }
    );
}

// =====================================
// MESSAGES
// =====================================

function showMessage(message) {
    const element = document.getElementById("message");

    element.textContent = message;

    setTimeout(() => {
        element.textContent = "";
    }, 3000);
}

// =====================================
// SAVE WORK
// =====================================

document.getElementById("work-form").addEventListener(
    "submit",
    async function (event) {
        event.preventDefault();

        const idValue = document.getElementById("record-id").value;

        const record = {
            work_name: document.getElementById("work-name").value.trim(),
            place: document.getElementById("place").value.trim(),
            work_date: document.getElementById("work-date").value,
            start_time: document.getElementById("start-time").value,
            end_time: document.getElementById("end-time").value
        };

        if (
            !record.work_name ||
            !record.place ||
            !record.work_date ||
            !record.start_time ||
            !record.end_time
        ) {
            showMessage("Please complete all fields.");
            return;
        }

        if (record.start_time === record.end_time) {
            showMessage("Start and end times cannot be the same.");
            return;
        }

        if (idValue) {
            record.id = Number(idValue);
        }

        try {
            await saveRecord(record);

            selectedWeek = new Date(
                record.work_date + "T12:00:00"
            );

            this.reset();

            document.getElementById("record-id").value = "";
            document.getElementById("work-date").value = formatDate(new Date());

            document.getElementById("form-title").textContent = "Add Work Record";
            document.getElementById("save-button").textContent = "+ Save Work";
            document.getElementById("cancel-button").classList.add("hidden");

            showMessage("Work record saved successfully!");

            await refreshApp();

        } catch (error) {
            console.error(error);
            showMessage("Could not save work record.");
        }
    }
);

// =====================================
// EDIT WORK
// =====================================

async function editWork(id) {
    const records = await getAllRecords();
    const record = records.find(item => item.id === id);

    if (!record) return;

    document.getElementById("record-id").value = record.id;
    document.getElementById("work-name").value = record.work_name;
    document.getElementById("place").value = record.place;
    document.getElementById("work-date").value = record.work_date;
    document.getElementById("start-time").value = record.start_time;
    document.getElementById("end-time").value = record.end_time;

    document.getElementById("form-title").textContent = "Edit Work Record";
    document.getElementById("save-button").textContent = "Update Work";
    document.getElementById("cancel-button").classList.remove("hidden");

    window.scrollTo({ top: 0, behavior: "smooth" });
}

// =====================================
// CANCEL EDIT
// =====================================

document.getElementById("cancel-button").addEventListener(
    "click",
    function () {
        document.getElementById("work-form").reset();
        document.getElementById("record-id").value = "";
        document.getElementById("work-date").value = formatDate(new Date());

        document.getElementById("form-title").textContent = "Add Work Record";
        document.getElementById("save-button").textContent = "+ Save Work";
        this.classList.add("hidden");
    }
);

// =====================================
// DELETE WORK
// =====================================

async function removeWork(id) {
    if (!confirm("Are you sure you want to delete this record?")) {
        return;
    }

    try {
        await deleteRecord(id);
        showMessage("Work record deleted.");
        await refreshApp();

    } catch (error) {
        console.error(error);
        showMessage("Could not delete record.");
    }
}

// =====================================
// WEEKLY SUMMARY
// =====================================

async function renderWeeklySummary() {
    const records = await getAllRecords();

    const monday = getWeekStart(selectedWeek);
    const sunday = addDays(monday, 6);

    const mondayString = formatDate(monday);
    const sundayString = formatDate(sunday);

    document.getElementById("week-range").textContent =
        monday.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })
        + " - " +
        sunday.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });

    const weeklyRecords = records.filter(record =>
        record.work_date >= mondayString &&
        record.work_date <= sundayString
    );

    const weeklyTotal = weeklyRecords.reduce(
        (total, record) =>
            total + calculateHours(record.start_time, record.end_time),
        0
    );

    document.getElementById("weekly-hours").textContent =
        formatHours(weeklyTotal);

    const dailySummary = document.getElementById("daily-summary");

    dailySummary.innerHTML = "";

    for (let i = 0; i < 7; i++) {
        const currentDay = addDays(monday, i);
        const currentDate = formatDate(currentDay);

        const dayRecords = weeklyRecords.filter(
            record => record.work_date === currentDate
        );

        const dailyHours = dayRecords.reduce(
            (total, record) =>
                total + calculateHours(record.start_time, record.end_time),
            0
        );

        const row = document.createElement("div");
        row.className = "day-row";

        const dayName = currentDay.toLocaleDateString("en-GB", {
            weekday: "long"
        });

        row.innerHTML = `
            <span>${dayName} (${currentDate})</span>
            <strong>${formatHours(dailyHours)} h</strong>
        `;

        dailySummary.appendChild(row);
    }
}

// =====================================
// WORK HISTORY
// =====================================

async function renderWorkHistory() {
    const records = await getAllRecords();

    const monday = getWeekStart(selectedWeek);
    const sunday = addDays(monday, 6);

    const mondayString = formatDate(monday);
    const sundayString = formatDate(sunday);

    const weeklyRecords = records.filter(record =>
        record.work_date >= mondayString &&
        record.work_date <= sundayString
    );

    weeklyRecords.sort((a, b) => {
        const dateComparison = b.work_date.localeCompare(a.work_date);

        return dateComparison ||
            b.start_time.localeCompare(a.start_time);
    });

    const history = document.getElementById("work-history");

    history.innerHTML = "";

    if (weeklyRecords.length === 0) {
        history.textContent = "No work records for this week.";
        return;
    }

    weeklyRecords.forEach(record => {
        const hours = calculateHours(
            record.start_time,
            record.end_time
        );

        const item = document.createElement("div");
        item.className = "record";

        const title = document.createElement("h3");
        title.textContent = record.work_name;

        const details = document.createElement("p");
        details.textContent =
            `Place: ${record.place} | Date: ${displayDate(record.work_date)} | ` +
            `Time: ${record.start_time} - ${record.end_time} | ` +
            `Total: ${formatHours(hours)} hours`;

        const actions = document.createElement("div");
        actions.className = "record-actions";

        const editButton = document.createElement("button");
        editButton.className = "edit-button";
        editButton.textContent = "Edit";
        editButton.addEventListener("click", () => editWork(record.id));

        const deleteButton = document.createElement("button");
        deleteButton.className = "delete-button";
        deleteButton.textContent = "Delete";
        deleteButton.addEventListener("click", () => removeWork(record.id));

        actions.append(editButton, deleteButton);
        item.append(title, details, actions);
        history.appendChild(item);
    });
}

// =====================================
// WEEK NAVIGATION
// =====================================

document.getElementById("previous-week").addEventListener(
    "click",
    async function () {
        selectedWeek = addDays(selectedWeek, -7);
        await refreshApp();
    }
);

document.getElementById("next-week").addEventListener(
    "click",
    async function () {
        selectedWeek = addDays(selectedWeek, 7);
        await refreshApp();
    }
);

// =====================================
// EXPORT BACKUP
// =====================================

document.getElementById("export-button").addEventListener(
    "click",
    async function () {
        const records = await getAllRecords();

        const backup = {
            app: "My Work Tracker",
            version: 1,
            exported_at: new Date().toISOString(),
            records: records
        };

        const blob = new Blob(
            [JSON.stringify(backup, null, 2)],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = "work-tracker-backup.json";
        link.click();

        URL.revokeObjectURL(url);

        showMessage("Backup exported.");
    }
);

// =====================================
// IMPORT BACKUP
// =====================================

document.getElementById("import-file").addEventListener(
    "change",
    async function (event) {
        const file = event.target.files[0];

        if (!file) return;

        try {
            const backup = JSON.parse(await file.text());

            if (
                !backup ||
                !Array.isArray(backup.records) ||
                !backup.records.every(record =>
                    typeof record.work_name === "string" &&
                    typeof record.place === "string" &&
                    typeof record.work_date === "string" &&
                    typeof record.start_time === "string" &&
                    typeof record.end_time === "string"
                )
            ) {
                throw new Error("Invalid backup file.");
            }

            if (!confirm(
                "Restore this backup? It will replace all current records."
            )) {
                this.value = "";
                return;
            }

            await replaceAllRecords(backup.records);

            selectedWeek = new Date();
            await refreshApp();

            showMessage("Backup restored successfully.");

        } catch (error) {
            console.error(error);
            showMessage("Invalid backup file.");
        }

        this.value = "";
    }
);

// =====================================
// REFRESH APP
// =====================================

async function refreshApp() {
    await renderWeeklySummary();
    await renderWorkHistory();
}

// =====================================
// START APP
// =====================================

async function startApp() {
    try {
        db = await openDatabase();

        document.getElementById("work-date").value =
            formatDate(new Date());

        await refreshApp();

    } catch (error) {
        console.error(error);
        showMessage("Could not open local database.");
    }
}

startApp();

// =====================================
// REGISTER SERVICE WORKER
// =====================================

if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("./service-worker.js")
            .then(() => {
                console.log("Offline support enabled.");
            })
            .catch(error => {
                console.error("Service worker registration failed:", error);
            });
    });
}
