const mongoose = require("mongoose");
const MongoStore = require("connect-mongo");
const Listing = require("../models/listing");
const Review = require("../models/review");
const User = require("../models/user");
const ExpressError = require("../utils/ExpressError");

module.exports = function createMongoStore(uri) {
  let connecting;
  return {
    async connect() {
      if (!uri) throw new ExpressError(503, "Storage is not configured.");
      if (!connecting) {
        connecting = mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, maxPoolSize: 8 })
          .then(() => {
            this.sessions = MongoStore.create({ client: mongoose.connection.getClient() });
          })
          .catch(() => {
            connecting = null;
            throw new ExpressError(503, "Cannot connect to MongoDB. Check MONGODB_URI or start the local database.");
          });
      }
      await connecting;
    },
    async register(fields, password) {
      try {
        return await User.register(new User(fields), password);
      } catch (error) {
        if (error.name === "UserExistsError" || error.code === 11000) {
          throw new ExpressError(409, "This username is already registered.");
        }
        throw error;
      }
    },
    async authenticate(username, password) {
      return (await User.authenticate()(username, password)).user;
    },
    all() { return Listing.find({}).lean(); },
    async get(id) {
      const item = await Listing.findById(id)
        .populate({ path: "reviews", populate: { path: "author", select: "username" } })
        .populate("owner", "username").lean();
      if (!item) throw new ExpressError(404, "Listing not found.");
      return item;
    },
    create(fields, owner) { return Listing.create({ ...fields, owner: owner._id }); },
    update(id, fields) { return Listing.findByIdAndUpdate(id, { $set: fields }, { runValidators: true }); },
    remove(id) { return Listing.findByIdAndDelete(id); },
    async addReview(id, fields, author) {
      const review = await Review.create({ ...fields, author: author._id });
      const result = await Listing.updateOne({ _id: id }, { $push: { reviews: review._id } });
      if (!result.matchedCount) {
        await review.deleteOne();
        throw new ExpressError(404, "Listing not found.");
      }
    },
    async deleteReview(id, reviewId) {
      await Listing.updateOne({ _id: id }, { $pull: { reviews: reviewId } });
      await Review.findByIdAndDelete(reviewId);
    }
  };
};
