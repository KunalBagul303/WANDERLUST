const storage = require("../storage");
const ExpressError = require("../utils/ExpressError");

exports.index = async (req, res) => {
  const search = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
  const allListings = (await storage.all()).filter(item =>
    [item.title, item.country, item.location].join(" ").toLowerCase().includes(search.toLowerCase())
  );
  res.render("listings/index.ejs", { allListings, search });
};

exports.renderNewForm = (req, res) => res.render("listings/new.ejs");

exports.showListing = async (req, res) => {
  const listing = await storage.get(req.params.id);
  res.render("listings/show.ejs", { listing });
};

function listingFields(req) {
  const { title, description, price, location, country } = req.body.listing;
  const fields = { title, description, price, location, country };
  if (req.file) fields.image = { url: req.file.path, filename: req.file.filename };
  return fields;
}

exports.createListing = async (req, res) => {
  if (!req.file) throw new ExpressError(400, "Please upload a listing image.");
  await storage.create(listingFields(req), req.user);
  req.flash("success", "New listing created!");
  res.redirect("/listings");
};

exports.renderEditForm = async (req, res) => {
  const listing = req.listing;
  const originalImageUrl = listing.image.url.replace("/upload/", "/upload/h_300,w_250/");
  res.render("listings/edit.ejs", { listing, originalImageUrl });
};

exports.updateListing = async (req, res) => {
  const { id } = req.params;
  await storage.update(id, listingFields(req));
  req.flash("success", "Listing updated!");
  res.redirect("/listings/" + id);
};

exports.destroyListing = async (req, res) => {
  await storage.remove(req.params.id);
  req.flash("success", "Listing deleted.");
  res.redirect("/listings");
};
