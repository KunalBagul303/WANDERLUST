const uri = process.env.MONGODB_URI || process.env.MONGO_URL;
if (!uri && (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID)) {
  module.exports = require("./blob")(require("@vercel/blob"), process.env.VERCEL_ENV || "development");
} else {
  const local = process.env.VERCEL ? undefined : "mongodb://127.0.0.1:27017/wanderlust";
  module.exports = require("./mongo")(uri || local);
}
