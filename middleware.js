const storage = require("./storage");
const ExpressError = require("./utils/ExpressError");
const { listingSchema, reviewSchema } = require("./schema");

exports.isLoggedIn = (req, res, next) => {
  if (req.isAuthenticated()) return next();
  req.session.redirectUrl = req.method === "GET" ? req.originalUrl : "/listings";
  req.flash("error", "Please log in to continue.");
  res.redirect("/login");
};

exports.saveRedirectUrl = (req, res, next) => {
  if (req.session.redirectUrl?.startsWith("/listings")) res.locals.redirectUrl = req.session.redirectUrl;
  next();
};

exports.isOwner = async (req, res, next) => {
  const listing = await storage.get(req.params.id);
  if (String(listing.owner?._id) !== String(req.user._id)) {
    throw new ExpressError(403, "Only the owner can change this listing.");
  }
  req.listing = listing;
  next();
};

function validate(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body || {});
    if (error) throw new ExpressError(400, error.details[0].message);
    req.body = value;
    next();
  };
}
exports.validateListing = validate(listingSchema);
exports.validateReview = validate(reviewSchema);

exports.isReviewAuthor = async (req, res, next) => {
  const { id, reviewId } = req.params;
  const listing = await storage.get(id);
  const review = listing.reviews.find(item => String(item._id) === reviewId);
  if (!review) throw new ExpressError(404, "Review not found.");
  if (String(review.author?._id) !== String(req.user._id)) {
    throw new ExpressError(403, "Only the author can delete this review.");
  }
  next();
};
