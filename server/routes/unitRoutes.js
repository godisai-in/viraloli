const express = require("express");
const router = express.Router();

const unitController = require("../controllers/unitController");
const protectRoute = require("../middleware/protectRoute");
const authorizeRoles = require("../middleware/authorizeRoute");

router.get("/all", unitController.getUnitDetails);
router.post("/add", protectRoute, authorizeRoles("admin"), unitController.addUnitDetails);

module.exports = router;