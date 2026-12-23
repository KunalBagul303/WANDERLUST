const router = require("express").Router();
const multer = require("multer");
const { isLoggedIn, isOwner, validateListing } = require("../middleware");
const listings = require("../controllers/listings");
const { storage } = require("../cloudConfig");
const ExpressError = require("../utils/ExpressError");

const upload = multer({
  storage,
  limits: { fileSize: 4 * 1024 * 1024, files: 1, fields: 8 },
  fileFilter(req, file, done) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.mimetype)) {
      return done(new ExpressError(400, "Please use a PNG, JPEG or WebP photo."));
    }
    done(null, true);
  }
}).single("listing[image]");

router.route("/").get(listings.index).post(isLoggedIn, upload, validateListing, listings.createListing);
router.get("/new", isLoggedIn, listings.renderNewForm);
router.route("/:id")
  .get(listings.showListing)
  .put(isLoggedIn, isOwner, upload, validateListing, listings.updateListing)
  .delete(isLoggedIn, isOwner, listings.destroyListing);
router.get("/:id/edit", isLoggedIn, isOwner, listings.renderEditForm);

module.exports = router;
