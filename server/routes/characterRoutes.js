const express = require("express");
const router = express.Router();
const characterController = require("../controllers/characterController");
const protectRoute = require("../middleware/protectRoute");
const authorizeRoles = require("../middleware/authorizeRoute");


router.get("/all", characterController.getAllCharacters);
router.post("/add", protectRoute, authorizeRoles("admin"), characterController.createCharacter);
router.get("/all/lesson/:unlockLesson", characterController.getAllCharactersUnlocked);
router.get("/all/lesson/only/:unlockLesson", characterController.getAllCharacterInLesson);
router.post("/random", characterController.getRandomCharactersUnlocked);

module.exports = router;