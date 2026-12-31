const express = require("express");
const router = express.Router();

const lessonController = require("../controllers/lessonController");
const protectRoute = require("../middleware/protectRoute");
const authorizeRoles = require("../middleware/authorizeRoute");

router.get("/:unitNumber/:lessonNumber", lessonController.getLessonByNumber);
router.post("/add", protectRoute, authorizeRoles("admin"), lessonController.addLesson);

module.exports = router;