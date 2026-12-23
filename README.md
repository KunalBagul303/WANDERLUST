🏕️ Wanderlust – Travel Stay Discovery Web App

Wanderlust is a full-stack web application built to list, explore, and manage travel accommodations. Users can browse beautiful stays, add their own listings, and share reviews for different destinations.

🔹 Features

User authentication and authorization

Add, edit, and delete travel listings

Image uploads using Cloudinary

Interactive maps using Leaflet.js

Review and rating system

Flash messages and error handling

🔹 Tech Stack

Frontend: EJS, CSS, Bootstrap
Backend: Node.js, Express.js
Database: MongoDB, Mongoose
Other: Cloudinary, Map (Leaflet.js), Connect-Flash

📌 About

A responsive and dynamic platform inspired by Airbnb, created to explore the world’s destinations and manage listings with ease.


## Run and deploy

Use Node.js 22. Install with `npm ci`, run `npm test`, then `npm start`. Open
http://localhost:8080/ or set `PORT`. The home page opens the listings.

- **Local MongoDB** defaults to `mongodb://127.0.0.1:27017/wanderlust`. Start MongoDB
  first. Set `MONGODB_URI` in a local .env file to use another database.
- **Vercel** uses `MONGODB_URI` (or `MONGO_URL`) if supplied. Otherwise, connect a
  private Vercel Blob store to the project. The Blob adapter starts with the
  29 stays from init/data.js. It stores the catalogue with embedded reviews,
  separate accounts with salted password hashes, and seven-day server sessions.
  Production and preview have separate paths. This is for a small portfolio site.
  Use MongoDB for a large or busy catalogue.
- **Configuration** requires a stable random `SESSION_SECRET` for deployed sessions
  and `CLOUD_NAME`, `CLOUD_API_KEY`, `CLOUD_API_SECRET` for Cloudinary image uploads.
  Configure these as environment variables and redeploy. Never commit secrets.

Switching storage backends does not copy existing records. No deploy action
resets MongoDB. The old local init/index.js script deletes listings before
seeding, so keep it away from databases containing real data.
