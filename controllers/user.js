const Joi = require("joi");
const storage = require("../storage");
const ExpressError = require("../utils/ExpressError");

const signup = Joi.object({
  username: Joi.string().trim().min(2).max(50).required(),
  email: Joi.string().trim().email({ tlds: { allow: false } }).max(254).required(),
  password: Joi.string().min(8).max(256).required()
});

exports.renderSignupForm = (req, res) => res.render("users/signup.ejs");
exports.renderLoginForm = (req, res) => res.render("users/login.ejs");
exports.signup = async (req, res, next) => {
  const { error, value } = signup.validate(req.body || {});
  if (error) {
    req.flash("error", error.details[0].message);
    return res.redirect("/signup");
  }
  try {
    const { username, email, password } = value;
    const user = await storage.register({ username, email }, password);
    req.login(user, err => {
      if (err) return next(err);
      req.flash("success", "Welcome to Wanderlust!");
      res.redirect("/listings");
    });
  } catch (err) {
    if (!(err instanceof ExpressError)) return next(err);
    req.flash("error", err.message);
    res.redirect("/signup");
  }
};
exports.login = (req, res) => {
  req.flash("success", "Welcome back to Wanderlust!");
  res.redirect(res.locals.redirectUrl || "/listings");
};
exports.logout = (req, res, next) => {
  req.logout(err => {
    if (err) return next(err);
    req.flash("success", "You are logged out.");
    res.redirect("/listings");
  });
};
