
const DB_NAME = "WorkTimeTrackerDB";
const DB_VERSION = 1;
const STORE_NAME = "work_records";

let db;
let selectedWeek = new Date();

// DATABASE

function openDatabase() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = event => {
            const database = event.target.result;

            if (!database.objectStoreNames.contains(STORE_NAME)) {
                database.createObjectStore(STORE_NAME, {
                    keyPath: "id",
                    autoIncrement: true
                });
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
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

function getDescription(record) {
    // Support older records that used work_name.
    return record.description || record.work_name || "";
}

function replaceAllRecords(records) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        const store = transaction.objectStore(STORE_NAME);

        store.clear();

        records.forEach(record => {
            store.add({
                place: record.place || "",
                description: getDescription(record),
                work_date: record.work_date,
                start_time: record.start_time,
                end_time: record.end_time
            });
        });

        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });
}

// WORKING HOURS

function calculateHours(startTime, endTime) {
    const [startHour, startMinute] = startTime.split(":").map(Number);
    const [endHour, endMinute] = endTime.split(":").map(Number);

    let start = startHour * 60 + startMinute;
    let end = endHour * 60 + endMinute;

    if (end < start) {
        end += 24 * 60;
    }

    return (end - start) / 60;
}

function formatHours(hours) {
    const totalMinutes = Math.round(hours * 60);
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;

    return `${h} hour${h !== 1 ? "s" : ""} ${m} minute${m !== 1 ? "s" : ""}`;
}

// DATE HELPERS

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

// MESSAGES

function showMessage(message) {
    const element = document.getElementById("message");
    element.textContent = message;

    setTimeout(() => {
        element.textContent = "";
    }, 3000);
}

// FORM RESET

function resetForm() {
    document.getElementById("work-form").reset();
    document.getElementById("record-id").value = "";
    document.getElementById("work-date").value = formatDate(new Date());

    document.getElementById("form-title").textContent =
        "Add Cleaning Record";

    document.getElementById("save-button").textContent =
        "+ Save Work";

    document.getElementById("cancel-button").classList.add("hidden");
}

// SAVE WORK

document.getElementById("work-form").addEventListener(
    "submit",
    async function(event) {
        event.preventDefault();

        const idValue = document.getElementById("record-id").value;

        const record = {
            place: document.getElementById("place").value.trim(),
            description: document.getElementById("description").value.trim(),
            work_date: document.getElementById("work-date").value,
            start_time: document.getElementById("start-time").value,
            end_time: document.getElementById("end-time").value
        };

        if (
            !record.place ||
            !record.description ||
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

            selectedWeek = new Date(record.work_date + "T12:00:00");

            resetForm();
            showMessage("Cleaning record saved successfully!");

            await refreshApp();
        } catch (error) {
            console.error(error);
            showMessage("Could not save record.");
        }
    }
);

// EDIT WORK

async function editWork(id) {
    const records = await getAllRecords();
    const record = records.find(item => item.id === id);

    if (!record) return;

    document.getElementById("record-id").value = record.id;
    document.getElementById("place").value = record.place || "";
    document.getElementById("description").value = getDescription(record);
    document.getElementById("work-date").value = record.work_date;
    document.getElementById("start-time").value = record.start_time;
    document.getElementById("end-time").value = record.end_time;

    document.getElementById("form-title").textContent =
        "Edit Cleaning Record";

    document.getElementById("save-button").textContent =
        "Update Work";

    document.getElementById("cancel-button").classList.remove("hidden");

    window.scrollTo({ top: 0, behavior: "smooth" });
}

// CANCEL EDIT

document.getElementById("cancel-button").addEventListener(
    "click",
    resetForm
);

// DELETE WORK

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

// WEEKLY SUMMARY

async function renderWeeklySummary() {
    const records = await getAllRecords();

    const monday = getWeekStart(selectedWeek);
    const sunday = addDays(monday, 6);

    const mondayString = formatDate(monday);
    const sundayString = formatDate(sunday);

    document.getElementById("week-range").textContent =
        monday.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short"
        }) + " - " +
        sunday.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short"
        });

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

        const name = document.createElement("span");
        name.textContent = `${dayName} (${currentDate})`;

        const total = document.createElement("strong");
        total.textContent = `${formatHours(dailyHours)} h`;

        row.append(name, total);
        dailySummary.appendChild(row);
    }
}

// WORK HISTORY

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

    weeklyRecords.sort((a, b) =>
        b.work_date.localeCompare(a.work_date) ||
        b.start_time.localeCompare(a.start_time)
    );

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
        title.textContent = getDescription(record);

        const details = document.createElement("p");
        details.textContent =
            `Work Place: ${record.place} | ` +
            `Date: ${displayDate(record.work_date)} | ` +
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

// WEEK NAVIGATION

document.getElementById("previous-week").addEventListener(
    "click",
    async () => {
        selectedWeek = addDays(selectedWeek, -7);
        await refreshApp();
    }
);

document.getElementById("next-week").addEventListener(
    "click",
    async () => {
        selectedWeek = addDays(selectedWeek, 7);
        await refreshApp();
    }
);

// EXCEL EXPORT

document.getElementById("excel-button").addEventListener(
    "click",
    async () => {
        try {
            if (typeof XLSX === "undefined") {
                showMessage("Excel library is not available.");
                return;
            }

            const records = await getAllRecords();

            if (records.length === 0) {
                showMessage("There are no records to export.");
                return;
            }

            const rows = records
                .sort((a, b) => a.work_date.localeCompare(b.work_date))
                .map(record => ({
                    "Work Place": record.place || "",
                    "Description": getDescription(record),
                    "Work Date": record.work_date,
                    "Start Time": record.start_time,
                    "End Time": record.end_time,
                    "Total Hours": formatHours(
                        calculateHours(record.start_time, record.end_time)
                    )
                }));

            const worksheet = XLSX.utils.json_to_sheet(rows);
            const workbook = XLSX.utils.book_new();

            XLSX.utils.book_append_sheet(
                workbook,
                worksheet,
                "Work Records"
            );

            worksheet["!cols"] = [
                { wch: 22 },
                { wch: 28 },
                { wch: 15 },
                { wch: 14 },
                { wch: 14 },
                { wch: 14 }
            ];

            XLSX.writeFile(workbook, "My-Work-Records.xlsx");

            showMessage("Excel file exported successfully!");
        } catch (error) {
            console.error(error);
            showMessage("Could not export Excel file.");
        }
    }
);

// JSON BACKUP EXPORT

document.getElementById("export-button").addEventListener(
    "click",
    async () => {
        const records = await getAllRecords();

        const backup = {
            app: "My Work Tracker",
            version: 2,
            exported_at: new Date().toISOString(),
            records: records.map(record => ({
                place: record.place || "",
                description: getDescription(record),
                work_date: record.work_date,
                start_time: record.start_time,
                end_time: record.end_time
            }))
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

        setTimeout(() => URL.revokeObjectURL(url), 1000);

        showMessage("JSON backup exported.");
    }
);

// JSON BACKUP IMPORT

document.getElementById("import-file").addEventListener(
    "change",
    async function(event) {
        const file = event.target.files[0];
        if (!file) return;

        try {
            const backup = JSON.parse(await file.text());

            if (
                !backup ||
                !Array.isArray(backup.records) ||
                !backup.records.every(record =>
                    typeof record.work_date === "string" &&
                    typeof record.start_time === "string" &&
                    typeof record.end_time === "string" &&
                    typeof (record.place || "") === "string" &&
                    typeof (record.description || record.work_name || "") === "string"
                )
            ) {
                throw new Error("Invalid backup file.");
            }

            if (!confirm(
                "Restore this backup? It will replace all current records."
            )) {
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

// REFRESH APP

async function refreshApp() {
    await renderWeeklySummary();
    await renderWorkHistory();
}

// START APP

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

// SERVICE WORKER

if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("./service-worker.js")
            .catch(error => console.error(error));
    });
}
