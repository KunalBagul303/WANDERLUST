if (process.env.NODE_ENV !== "production") require("dotenv").config({ quiet: true });

const express = require("express");
const path = require("node:path");
const { randomBytes } = require("node:crypto");
const session = require("express-session");
const passport = require("passport");
const LocalStrategy = require("passport-local");
const ExpressError = require("./utils/ExpressError");
const storage = require("./storage");
const app = express();

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.engine("ejs", require("ejs-mate"));
app.disable("x-powered-by");
app.use(express.static(path.join(__dirname, "public")));
app.get("/", (req, res) => res.redirect("/listings"));
app.use(express.urlencoded({ extended: true }));
app.use(require("method-override")("_method"));

if (process.env.VERCEL) app.set("trust proxy", 1);
const secret = process.env.SESSION_SECRET || randomBytes(48).toString("hex");
let sessions;
app.use(async (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  Object.assign(res.locals, { currUser: null, success: [], error: [] });
  if (!sessions) {
    await storage.connect?.();
    sessions ??= session({
      store: storage.sessions,
      secret, resave: false, saveUninitialized: false,
      cookie: {
        maxAge: 7 * 24 * 60 * 60 * 1000, httpOnly: true,
        sameSite: "lax", secure: "auto"
      }
    });
  }
  sessions(req, res, next);
});
app.use(require("connect-flash")());
app.use(passport.initialize());
app.use(passport.session());

passport.use(new LocalStrategy((username, password, done) => {
  const fail = { message: "Incorrect username or password." };
  if (typeof username !== "string" || typeof password !== "string" || password.length > 256) {
    return done(null, false, fail);
  }
  storage.authenticate(username.trim(), password).then(
    user => done(null, user, user ? undefined : fail), done
  );
}));
// Sessions are stored on the server. Keep only the public identity in them.
passport.serializeUser((user, done) => done(null, { _id: String(user._id), username: user.username }));
passport.deserializeUser((user, done) => done(null, user));

app.use((req, res, next) => {
  if (req.session.flash) {
    res.locals.success = req.flash("success");
    res.locals.error = req.flash("error");
  }
  res.locals.currUser = req.user;
  next();
});

app.use("/listings/:id", (req, res, next) => {
  if (req.params.id === "new" || /^[a-f0-9]{24}$/.test(req.params.id)) return next();
  next(new ExpressError(404, "Listing not found."));
});
app.use("/listings", require("./routes/listing"));
app.use("/listings/:id/reviews", require("./routes/review"));
app.use("/", require("./routes/user"));
app.use((req, res, next) => next(new ExpressError(404, "Page not found.")));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof ExpressError) return res.status(err.statusCode).render("error", { message: err.message });
  if (err.name === "MulterError") return res.status(400).render("error", { message: "Please upload a single image up to 4 MB." });
  console.error("Request failed", err.name || "Error", req.method, req.route?.path);
  res.status(500).render("error", { message: "Unable to complete this request. Please try again." });
});

module.exports = app;
if (require.main === module && !process.env.VERCEL) {
  const port = process.env.PORT || 8080;
  app.listen(port, () => console.log("Wanderlust listening on port " + port));
}
