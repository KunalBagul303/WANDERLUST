// A small, private store for the portfolio deployment. Keep login data separate
// from the catalogue. Only the display name and ID appear in public records.
const { createHash } = require("node:crypto");
const { Types } = require("mongoose");
const session = require("express-session");
const User = require("../models/user");
const ExpressError = require("../utils/ExpressError");
const samples = require("../init/data").data;

const hash = value => createHash("sha256").update(value).digest("hex");
const id = () => new Types.ObjectId().toString();
const profile = user => ({ _id: String(user._id), username: user.username });

function initialListings() {
  return samples.map(stay => ({
    ...stay,
    _id: hash(stay.title + "/" + stay.location).slice(0, 24),
    owner: { _id: null, username: "Wanderlust" },
    reviews: []
  }));
}

module.exports = function createBlobStore(blob, environment) {
  const root = "wanderlust/" + environment;
  const catalog = root + "/listings.json";
  const account = name => root + "/users/" + hash(name) + ".json";
  const sessionPath = sid => root + "/sessions/" + hash(sid) + ".json";

  async function read(path) {
    const result = await blob.get(path, { access: "private", useCache: false });
    if (!result) return null;
    return { value: await new Response(result.stream).json(), etag: result.blob.etag };
  }
  function write(path, value, options = {}) {
    return blob.put(path, JSON.stringify(value), {
      access: "private", addRandomSuffix: false, contentType: "application/json",
      ...options
    });
  }

  class BlobSessions extends session.Store {
    get(sid, done) {
      read(sessionPath(sid)).then(record => {
        const data = record?.value;
        done(null, data && Date.parse(data.cookie.expires) > Date.now() ? data : null);
      }, done);
    }
    set(sid, data, done) {
      write(sessionPath(sid), data, { allowOverwrite: true, ttlDays: 7 })
        .then(() => done(), done);
    }
    destroy(sid, done) {
      blob.del(sessionPath(sid)).then(() => done(), done);
    }
  }

  async function all() {
    return (await read(catalog))?.value ?? initialListings();
  }
  function find(items, listingId) {
    const listing = items.find(item => item._id === listingId);
    if (!listing) throw new ExpressError(404, "Listing not found.");
    return listing;
  }
  // Read fresh data on each attempt. Never overwrite a concurrent review or edit.
  async function change(edit) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const current = await read(catalog);
      const items = current ? current.value : initialListings();
      edit(items);
      if (current && !current.etag) throw new Error("Missing catalogue ETag");
      try {
        await write(catalog, items, current ? { ifMatch: current.etag } : { allowOverwrite: false });
        return;
      } catch (error) {
        if (!(error instanceof blob.BlobPreconditionFailedError) &&
            (current || !(await read(catalog)))) throw error;
      }
    }
    throw new ExpressError(409, "The listing changed. Please try again.");
  }
  return {
    sessions: new BlobSessions(),
    async register({ username, email }, password) {
      const path = account(username);
      const duplicate = new ExpressError(409, "This username is already registered.");
      if (await read(path)) throw duplicate;
      const user = new User({ username, email });
      await user.validate();
      await user.setPassword(password);
      try {
        await write(path, user.toObject(), { allowOverwrite: false });
      } catch (error) {
        if (await read(path)) throw duplicate;
        throw error;
      }
      return profile(user);
    },
    async authenticate(username, password) {
      const data = (await read(account(username)))?.value;
      if (!data) return false;
      const result = await User.hydrate(data).authenticate(password);
      return result.user ? profile(data) : false;
    },
    all,
    async get(listingId) { return find(await all(), listingId); },
    create(fields, owner) {
      return change(items => items.unshift({ ...fields, _id: id(), owner: profile(owner), reviews: [] }));
    },
    update(listingId, fields) {
      return change(items => Object.assign(find(items, listingId), fields));
    },
    remove(listingId) {
      return change(items => items.splice(items.indexOf(find(items, listingId)), 1));
    },
    addReview(listingId, fields, author) {
      return change(items => find(items, listingId).reviews.push({
        ...fields, _id: id(), author: profile(author), createdAt: new Date()
      }));
    },
    deleteReview(listingId, reviewId) {
      return change(items => {
        const item = find(items, listingId);
        item.reviews = item.reviews.filter(review => review._id !== reviewId);
      });
    }
  };
};
