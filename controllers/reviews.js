const storage = require("../storage");

exports.createReview = async (req, res) => {
  await storage.addReview(req.params.id, req.body.review, req.user);
  req.flash("success", "New review created!");
  res.redirect("/listings/" + req.params.id);
};

exports.destroyReview = async (req, res) => {
  const { id, reviewId } = req.params;
  await storage.deleteReview(id, reviewId);
  req.flash("success", "Review deleted.");
  res.redirect("/listings/" + id);
};
