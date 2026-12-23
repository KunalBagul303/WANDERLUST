const router = require("express").Router({ mergeParams: true });
const { validateReview, isLoggedIn, isReviewAuthor } = require("../middleware");
const reviews = require("../controllers/reviews");

router.post("/", isLoggedIn, validateReview, reviews.createReview);
router.delete("/:reviewId", isLoggedIn, isReviewAuthor, reviews.destroyReview);

module.exports = router;
