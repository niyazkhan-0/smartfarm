const express = require("express");
const cors = require("cors");
const deviceRoutes = require("./routes/deviceRegistration");
const authRoutes = require("./routes/auth");
const greenhouseDevicesRoutes = require("./routes/greenhouseDevices");
const readingsRoutes = require("./routes/readings");
const cropProfilesRoutes = require("./routes/cropProfiles");
const deviceCropProfilesRoutes = require("./routes/deviceCropProfiles");
const uploadRoutes = require("./routes/upload");
const userMessagesRoutes = require("./routes/userMessages");
const adminRoutes = require("./routes/admin");

const app = express();

// Fix 404 when URL has trailing newline/space (e.g. from Postman)
app.use((req, res, next) => {
  req.url = req.url.replace(/(%0A|%0D|\s)+$/ig, "") || req.url;
  next();
});

app.use(
  cors({
    origin: [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      process.env.FRONTEND_URL,
    ].filter(Boolean),
    credentials: true,
  })
);
app.use(express.json());

app.use("/api", deviceRoutes);
app.use("/api", greenhouseDevicesRoutes);
app.use("/api", readingsRoutes);
app.use("/api", cropProfilesRoutes);
app.use("/api", deviceCropProfilesRoutes);
app.use("/api", uploadRoutes);
app.use("/api", userMessagesRoutes);
app.use("/api", adminRoutes);
app.use("/api/auth", authRoutes);

module.exports = app;
