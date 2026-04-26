const express = require("express");
const multer = require("multer");
const cloudinary = require("../config/cloudinary");
const { verifyToken } = require("../middleware/verifyToken");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /^image\/(jpeg|png|gif|webp)$/i;
    if (allowed.test(file.mimetype)) return cb(null, true);
    cb(new Error("Only images (JPEG, PNG, GIF, WebP) are allowed"));
  },
});

/**
 * POST /api/upload/image
 * Upload a single image to Cloudinary. Returns { url } for use in crop_profiles.image_url.
 * Auth required. Body: multipart/form-data with field "image".
 */
router.post("/upload/image", verifyToken, (req, res, next) => {
  upload.single("image")(req, res, (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") return res.status(400).json({ error: "Image too large. Max 5MB." });
      return res.status(400).json({ error: err.message || "Invalid file" });
    }
    next();
  });
}, async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: "No image file provided. Use form field 'image'." });
    }

    if (!process.env.CLOUDINARY_URL && !process.env.CLOUDINARY_CLOUD_NAME) {
      return res.status(503).json({
        error: "Cloudinary not configured. Set CLOUDINARY_URL or CLOUDINARY_* env vars.",
      });
    }

    const dataUri = `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`;
    const result = await cloudinary.uploader.upload(dataUri, {
      folder: "smartfarm/crop-images",
      resource_type: "image",
    });

    res.status(201).json({ url: result.secure_url });
  } catch (err) {
    if (err.message && err.message.includes("Only images")) {
      return res.status(400).json({ error: err.message });
    }
    if (err.http_code) {
      return res.status(err.http_code >= 400 ? err.http_code : 500).json({
        error: err.message || "Cloudinary upload failed",
      });
    }
    console.error("Upload error:", err);
    res.status(500).json({ error: "Image upload failed" });
  }
});

module.exports = router;
