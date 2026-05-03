if (!getToken()) {
  window.location.href = "/login.html";
}

const habitsContainer = document.getElementById("habitsContainer");
const progressText = document.getElementById("progressText");
const progressPercent = document.getElementById("progressPercent");
const welcomeMessage = document.getElementById("welcomeMessage");
const totalHabitsEl = document.getElementById("totalHabits");
const completedTodayEl = document.getElementById("completedToday");
const remainingTodayEl = document.getElementById("remainingToday");
const analyticsCompleted = document.getElementById("analyticsCompleted");
const analyticsHabits = document.getElementById("analyticsHabits");
const categoryFilter = document.getElementById("categoryFilter");
const searchInput = document.getElementById("searchInput");
const habitModal = document.getElementById("habitModal");
const openHabitModalBtn = document.getElementById("openHabitModal");
const closeHabitModalBtn = document.getElementById("closeHabitModal");
const logoutButton = document.getElementById("logoutButton");
const habitForm = document.getElementById("habitForm");
const modalTitle = document.getElementById("modalTitle");

let weeklyChart;
let monthlyChart;
let streakChart;
let currentHabits = [];

const escapeHtml = (value = "") =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
};

const fillCategoryOptions = (habits) => {
  const selectedValue = categoryFilter.value;
  const categories = [...new Set(habits.map((habit) => habit.category).filter(Boolean))];
  categoryFilter.innerHTML = '<option value="All">All</option>';

  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    categoryFilter.appendChild(option);
  });

  categoryFilter.value = categories.includes(selectedValue) || selectedValue === "All" ? selectedValue : "All";
};

const openHabitModal = (habit = null) => {
  modalTitle.textContent = habit ? "Edit Habit" : "Add Habit";
  document.getElementById("habitId").value = habit?._id || "";
  document.getElementById("habitTitle").value = habit?.title || "";
  document.getElementById("habitDescription").value = habit?.description || "";
  document.getElementById("habitCategory").value = habit?.category || "";
  habitModal.classList.remove("hidden");
};

const closeHabitModal = () => {
  habitForm.reset();
  document.getElementById("habitId").value = "";
  habitModal.classList.add("hidden");
};

const renderHabits = (habits) => {
  currentHabits = habits;

  if (!habits.length) {
    habitsContainer.innerHTML = '<div class="habit-card"><h4>No habits found</h4><p class="habit-meta">Try changing your search or add a new habit.</p></div>';
    return;
  }

  habitsContainer.innerHTML = habits
    .map(
      (habit) => `
        <article class="habit-card ${habit.completedToday ? "completed" : ""}">
          <div class="habit-topline">
            <span class="tag">${escapeHtml(habit.category)}</span>
            <label class="checkbox-wrap">
              <input
                type="checkbox"
                ${habit.completedToday ? "checked" : ""}
                onchange="toggleCompletion('${habit._id}', this.checked)"
              />
              Done
            </label>
          </div>
          <div>
            <h4>${escapeHtml(habit.title)}</h4>
            <p class="habit-meta">${escapeHtml(habit.description || "No description added yet.")}</p>
          </div>
          <div class="habit-stats">
            <div class="habit-stat">
              <span>Current streak</span>
              <strong>${habit.currentStreak} days</strong>
            </div>
            <div class="habit-stat">
              <span>Completion</span>
              <strong>${habit.completionPercentage}%</strong>
            </div>
          </div>
          <div class="habit-actions">
            <button class="ghost-button edit-habit-button" type="button" data-id="${habit._id}">Edit</button>
            <button class="ghost-button danger-button delete-habit-button" type="button" data-id="${habit._id}">Delete</button>
          </div>
        </article>
      `
    )
    .join("");
};

const updateSummary = (summary) => {
  const user = getUser();
  welcomeMessage.textContent = `${getGreeting()}, ${user?.name || "there"}.`;
  progressText.textContent = `${summary.completedToday} of ${summary.totalHabits} habits completed today.`;
  progressPercent.textContent = `${summary.progressPercent}%`;
  totalHabitsEl.textContent = summary.totalHabits;
  completedTodayEl.textContent = summary.completedToday;
  remainingTodayEl.textContent = summary.remainingToday;
};

const buildDateBuckets = (days) => {
  const buckets = [];
  const today = new Date();

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - offset);
    const key = date.toISOString().split("T")[0];
    buckets.push(key);
  }

  return buckets;
};

const buildChart = (chartRef, elementId, type, labels, data, label, color) => {
  if (chartRef) {
    chartRef.destroy();
  }

  const context = document.getElementById(elementId);
  return new Chart(context, {
    type,
    data: {
      labels,
      datasets: [
        {
          label,
          data,
          backgroundColor: color,
          borderColor: color,
          borderRadius: 10,
          tension: 0.35,
          fill: type === "line",
        },
      ],
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          display: type !== "bar",
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0 },
        },
      },
    },
  });
};

const renderAnalytics = (analytics) => {
  const weeklyKeys = buildDateBuckets(7);
  const monthlyKeys = buildDateBuckets(30);

  weeklyChart = buildChart(
    weeklyChart,
    "weeklyChart",
    "bar",
    weeklyKeys.map((key) => key.slice(5)),
    weeklyKeys.map((key) => analytics.weekly[key] || 0),
    "Completed habits",
    "rgba(15, 118, 110, 0.7)"
  );

  monthlyChart = buildChart(
    monthlyChart,
    "monthlyChart",
    "line",
    monthlyKeys.map((key) => key.slice(5)),
    monthlyKeys.map((key) => analytics.monthly[key] || 0),
    "Completed habits",
    "rgba(245, 158, 11, 0.8)"
  );

  streakChart = buildChart(
    streakChart,
    "streakChart",
    "bar",
    analytics.streaks.map((item) => item.title),
    analytics.streaks.map((item) => item.streak),
    "Current streak",
    "rgba(59, 130, 246, 0.75)"
  );

  analyticsCompleted.textContent = `Completed logs: ${analytics.totals.totalCompleted}`;
  analyticsHabits.textContent = `Habits tracked: ${analytics.totals.totalHabits}`;
};

const loadHabits = async () => {
  showSpinner();

  try {
    const category = categoryFilter.value || "All";
    const search = searchInput.value.trim();
    const params = new URLSearchParams();

    if (category && category !== "All") {
      params.set("category", category);
    }
    if (search) {
      params.set("search", search);
    }

    const query = params.toString() ? `?${params.toString()}` : "";
    const data = await apiRequest(`/api/habits${query}`);
    fillCategoryOptions(data.habits);
    renderHabits(data.habits);
    updateSummary(data.summary);
  } catch (error) {
    if (error.message.includes("token")) {
      clearAuthSession();
      window.location.href = "/login.html";
      return;
    }

    showToast(error.message, true);
  } finally {
    hideSpinner();
  }
};

const loadAnalytics = async () => {
  try {
    const data = await apiRequest("/api/habits/analytics");
    renderAnalytics(data);
  } catch (error) {
    showToast(error.message, true);
  }
};

window.toggleCompletion = async (id, completed) => {
  showSpinner();

  try {
    await apiRequest(`/api/habits/${id}/complete`, {
      method: "POST",
      body: JSON.stringify({
        date: new Date().toISOString(),
        completed,
      }),
    });

    await Promise.all([loadHabits(), loadAnalytics()]);
    showToast(completed ? "Habit completed for today." : "Habit unchecked.");
  } catch (error) {
    showToast(error.message, true);
  } finally {
    hideSpinner();
  }
};

window.deleteHabit = async (id) => {
  const confirmed = window.confirm("Delete this habit and its history?");
  if (!confirmed) {
    return;
  }

  showSpinner();

  try {
    await apiRequest(`/api/habits/${id}`, { method: "DELETE" });
    await Promise.all([loadHabits(), loadAnalytics()]);
    showToast("Habit deleted.");
  } catch (error) {
    showToast(error.message, true);
  } finally {
    hideSpinner();
  }
};

habitForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  showSpinner();

  const habitId = document.getElementById("habitId").value;
  const payload = {
    title: document.getElementById("habitTitle").value.trim(),
    description: document.getElementById("habitDescription").value.trim(),
    category: document.getElementById("habitCategory").value.trim(),
  };

  try {
    const url = habitId ? `/api/habits/${habitId}` : "/api/habits";
    const method = habitId ? "PUT" : "POST";

    await apiRequest(url, {
      method,
      body: JSON.stringify(payload),
    });

    closeHabitModal();
    await Promise.all([loadHabits(), loadAnalytics()]);
    showToast(habitId ? "Habit updated." : "Habit created.");
  } catch (error) {
    showToast(error.message, true);
  } finally {
    hideSpinner();
  }
});

openHabitModalBtn.addEventListener("click", () => openHabitModal());
closeHabitModalBtn.addEventListener("click", closeHabitModal);
habitModal.addEventListener("click", (event) => {
  if (event.target === habitModal) {
    closeHabitModal();
  }
});

habitsContainer.addEventListener("click", (event) => {
  const editButton = event.target.closest(".edit-habit-button");
  if (editButton) {
    const habit = currentHabits.find((item) => item._id === editButton.dataset.id);
    if (habit) {
      openHabitModal(habit);
    }
    return;
  }

  const deleteButton = event.target.closest(".delete-habit-button");
  if (deleteButton) {
    window.deleteHabit(deleteButton.dataset.id);
  }
});

logoutButton.addEventListener("click", () => {
  clearAuthSession();
  window.location.href = "/login.html";
});

let searchTimeout;
searchInput.addEventListener("input", () => {
  window.clearTimeout(searchTimeout);
  searchTimeout = window.setTimeout(loadHabits, 300);
});
categoryFilter.addEventListener("change", loadHabits);

Promise.all([loadHabits(), loadAnalytics()]);
