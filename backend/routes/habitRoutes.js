const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const {
  getHabits,
  createHabit,
  updateHabit,
  deleteHabit,
  toggleHabitCompletion,
  getAnalytics,
} = require("../controllers/habitController");

const router = express.Router();

router.use(authMiddleware);
router.get("/", getHabits);
router.get("/analytics", getAnalytics);
router.post("/", createHabit);
router.put("/:id", updateHabit);
router.delete("/:id", deleteHabit);
router.post("/:id/complete", toggleHabitCompletion);

module.exports = router;
