const Habit = require("../models/Habit");
const HabitLog = require("../models/HabitLog");

const normalizeDate = (value) => {
  const date = value ? new Date(value) : new Date();
  return date.toISOString().split("T")[0];
};

const getDateRange = (days) => {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - (days - 1));
  return {
    start: normalizeDate(start),
    end: normalizeDate(today),
  };
};

const getInclusiveDays = (createdAt) => {
  const start = new Date(normalizeDate(createdAt));
  const today = new Date(normalizeDate(new Date()));
  const diff = today.getTime() - start.getTime();
  return Math.max(1, Math.floor(diff / 86400000) + 1);
};

const calculateCurrentStreak = (dates) => {
  const completedDates = new Set(dates);
  const cursor = new Date(normalizeDate(new Date()));
  let streak = 0;

  while (completedDates.has(normalizeDate(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
};

const enrichHabits = (habits, logs) => {
  const logsByHabit = logs.reduce((acc, log) => {
    const key = log.habitId.toString();
    if (!acc[key]) {
      acc[key] = [];
    }
    if (log.completed) {
      acc[key].push(log.date);
    }
    return acc;
  }, {});

  const today = normalizeDate(new Date());

  return habits.map((habit) => {
    const habitLogs = logsByHabit[habit._id.toString()] || [];
    const completionDays = getInclusiveDays(habit.createdAt);
    const completedToday = habitLogs.includes(today);
    const currentStreak = calculateCurrentStreak(habitLogs);
    const completionPercentage = Math.round((habitLogs.length / completionDays) * 100);

    return {
      ...habit.toObject(),
      completedToday,
      currentStreak,
      completionPercentage,
      totalCompletedDays: habitLogs.length,
      history: habitLogs.sort(),
    };
  });
};

const getHabits = async (req, res) => {
  try {
    const { category, search } = req.query;
    const query = { userId: req.user.id };

    if (category && category !== "All") {
      query.category = category;
    }

    if (search) {
      query.title = { $regex: search, $options: "i" };
    }

    const habits = await Habit.find(query).sort({ createdAt: -1 });
    const habitIds = habits.map((habit) => habit._id);
    const logs = await HabitLog.find({ habitId: { $in: habitIds }, completed: true }).sort({ date: 1 });

    const habitData = enrichHabits(habits, logs);
    const completedTodayCount = habitData.filter((habit) => habit.completedToday).length;

    res.json({
      habits: habitData,
      summary: {
        totalHabits: habitData.length,
        completedToday: completedTodayCount,
        remainingToday: habitData.length - completedTodayCount,
        progressPercent: habitData.length ? Math.round((completedTodayCount / habitData.length) * 100) : 0,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch habits.", error: error.message });
  }
};

const createHabit = async (req, res) => {
  try {
    const { title, description, category } = req.body;

    if (!title) {
      return res.status(400).json({ message: "Habit title is required." });
    }

    const habit = await Habit.create({
      userId: req.user.id,
      title,
      description,
      category: category || "General",
    });

    res.status(201).json({ message: "Habit created successfully.", habit });
  } catch (error) {
    res.status(500).json({ message: "Failed to create habit.", error: error.message });
  }
};

const updateHabit = async (req, res) => {
  try {
    const { title, description, category } = req.body;
    const habit = await Habit.findOne({ _id: req.params.id, userId: req.user.id });

    if (!habit) {
      return res.status(404).json({ message: "Habit not found." });
    }

    habit.title = title || habit.title;
    habit.description = description !== undefined ? description : habit.description;
    habit.category = category || habit.category;
    await habit.save();

    res.json({ message: "Habit updated successfully.", habit });
  } catch (error) {
    res.status(500).json({ message: "Failed to update habit.", error: error.message });
  }
};

const deleteHabit = async (req, res) => {
  try {
    const habit = await Habit.findOneAndDelete({ _id: req.params.id, userId: req.user.id });

    if (!habit) {
      return res.status(404).json({ message: "Habit not found." });
    }

    await HabitLog.deleteMany({ habitId: habit._id });

    res.json({ message: "Habit deleted successfully." });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete habit.", error: error.message });
  }
};

const toggleHabitCompletion = async (req, res) => {
  try {
    const { date, completed } = req.body;
    const habit = await Habit.findOne({ _id: req.params.id, userId: req.user.id });

    if (!habit) {
      return res.status(404).json({ message: "Habit not found." });
    }

    const normalizedDate = normalizeDate(date);
    const isCompleted = completed !== undefined ? Boolean(completed) : true;

    const log = await HabitLog.findOneAndUpdate(
      { habitId: habit._id, date: normalizedDate },
      { completed: isCompleted },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.json({
      message: isCompleted ? "Habit marked as completed." : "Habit marked as incomplete.",
      log,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to update habit completion.", error: error.message });
  }
};

const getAnalytics = async (req, res) => {
  try {
    const habits = await Habit.find({ userId: req.user.id }).sort({ createdAt: -1 });
    const habitIds = habits.map((habit) => habit._id);
    const logs = await HabitLog.find({ habitId: { $in: habitIds }, completed: true }).sort({ date: 1 });

    const habitMap = new Map(habits.map((habit) => [habit._id.toString(), habit]));
    const weeklyRange = getDateRange(7);
    const monthlyRange = getDateRange(30);

    const weekly = {};
    const monthly = {};

    logs.forEach((log) => {
      if (log.date >= weeklyRange.start && log.date <= weeklyRange.end) {
        weekly[log.date] = (weekly[log.date] || 0) + 1;
      }
      if (log.date >= monthlyRange.start && log.date <= monthlyRange.end) {
        monthly[log.date] = (monthly[log.date] || 0) + 1;
      }
    });

    const streaks = habits.map((habit) => {
      const habitLogs = logs
        .filter((log) => log.habitId.toString() === habit._id.toString())
        .map((log) => log.date);

      return {
        habitId: habit._id,
        title: habit.title,
        streak: calculateCurrentStreak(habitLogs),
        totalCompleted: habitLogs.length,
        category: habitMap.get(habit._id.toString()).category,
      };
    });

    res.json({
      weekly,
      monthly,
      totals: {
        totalHabits: habits.length,
        totalCompleted: logs.length,
      },
      streaks,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch analytics.", error: error.message });
  }
};

module.exports = {
  getHabits,
  createHabit,
  updateHabit,
  deleteHabit,
  toggleHabitCompletion,
  getAnalytics,
};
