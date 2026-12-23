const router = require("express").Router();
const passport = require("passport");
const { saveRedirectUrl } = require("../middleware");
const user = require("../controllers/user");

router.route("/signup").get(user.renderSignupForm).post(user.signup);
router.route("/login").get(user.renderLoginForm).post(
  saveRedirectUrl,
  passport.authenticate("local", { failureRedirect: "/login", failureFlash: true }),
  user.login
);
router.get("/logout", user.logout);

module.exports = router;
