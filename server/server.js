import express from "express";
import cors from "cors";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import os from "os";
import fs from "fs";
import sharp from "sharp";

import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, resample, draco } from "@gltf-transform/functions";
import * as draco3d from "draco3d";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

// ---------------- Get Local IP ----------------
function getLocalIp() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name]) {
      if (net.family === "IPv4" && !net.internal) {
        return net.address;
      }
    }
  }
  return "localhost";
}
const HOST = getLocalIp();
const PORT = 5000;

// ---------------- Multer Storage ----------------
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, "uploads");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    console.log("📂 Uploading file to:", dir);
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const name = Date.now() + "-" + file.originalname;
    console.log("📝 Saving uploaded file as:", name);
    cb(null, name);
  },
});
const upload = multer({ storage });

// Function to optimize textures
async function optimizeTextures(doc) {
  const textures = doc.getRoot().listTextures();
  
  for (const texture of textures) {
    try {
      const imageData = texture.getImage();
      if (!imageData) continue;
      
      // Get metadata to check if image has alpha channel
      const metadata = await sharp(imageData).metadata();
      const hasAlpha = metadata.hasAlpha;
      
      let optimizedImage;
      
      if (hasAlpha) {
        // Use PNG for images with alpha channel
        optimizedImage = await sharp(imageData)
          .resize(1024, 1024, { 
            fit: 'inside',
            withoutEnlargement: true 
          })
          .png({ compressionLevel: 9 })
          .toBuffer();
        
        texture.setMimeType('image/png');
      } else {
        // Use JPEG for images without alpha
        optimizedImage = await sharp(imageData)
          .resize(1024, 1024, { 
            fit: 'inside',
            withoutEnlargement: true 
          })
          .jpeg({ 
            quality: 75,
            mozjpeg: true 
          })
          .toBuffer();
        
        texture.setMimeType('image/jpeg');
      }
      
      texture.setImage(optimizedImage);
    } catch (error) {
      console.warn(`Failed to optimize texture: ${texture.getName()}`, error);
    }
  }
}

// ---------------- API Routes ----------------
app.post("/api/ar-config/export", upload.single("model"), async (req, res) => {
  if (!req.file) {
    console.error("❌ No file uploaded!");
    return res.status(400).json({ error: "No file uploaded" });
  }

  const inputPath = path.join(__dirname, "uploads", req.file.filename);
  const outputFile = req.file.filename.replace(".glb", "-compressed.glb");
  const outputPath = path.join(__dirname, "uploads", outputFile);

  const compressedUrl = `http://${HOST}:${PORT}/uploads/${outputFile}`;

  console.log("✅ File uploaded:", inputPath);

  try {
    console.log("🚀 Starting compression for", req.file.filename);

    // Create IO instance with Draco support
    const io = new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({
        "draco3d.decoder": await draco3d.createDecoderModule(),
        "draco3d.encoder": await draco3d.createEncoderModule(),
      });

    const doc = await io.read(inputPath);
    
    // Optimize textures first
    console.log("🖼️  Optimizing textures...");
    await optimizeTextures(doc);
    
    // Apply compression transforms
    console.log("🔧 Applying compression...");
    await doc.transform(
      dedup(),    // Remove duplicate data
      resample(), // Resample animations
      // Draco compression for geometry
      draco({
        compressionLevel: 10,
        quantizePosition: 14,
        quantizeNormal: 10,
        quantizeTexcoord: 12,
        quantizeColor: 8,
        quantizeSkin: 12,
        quantizeGeneric: 12,
      })
    );

    await io.write(outputPath, doc);

    // Delete the original file after successful compression
    fs.unlinkSync(inputPath);
    console.log("🗑️  Original file deleted");

    console.log("✅ Compression finished:", outputFile);
    
    // Get file sizes for comparison
    const compressedSize = fs.statSync(outputPath).size;
    
    console.log(
      "📦 Compressed size:",
      (compressedSize / (1024 * 1024)).toFixed(2),
      "MB"
    );

    res.json({
      message: "Model uploaded and compressed successfully",
      arUrl: compressedUrl,
      compressedUrl,
      qrCodeUrl: compressedUrl,
    });
  } catch (err) {
    console.error("❌ Compression failed:", err);
    
    // If compression fails, try to serve the original file
    if (fs.existsSync(inputPath)) {
      const fileUrl = `http://${HOST}:${PORT}/uploads/${req.file.filename}`;
      res.json({
        error: "Compression failed, serving original file",
        arUrl: fileUrl,
        qrCodeUrl: fileUrl,
      });
    } else {
      res.status(500).json({
        error: "Compression failed and file not found",
      });
    }
  }
});

// Serve uploaded files statically
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ---------------- Start Server ----------------
app.listen(PORT, HOST, () => {
  console.log(`✅ Backend running at http://${HOST}:${PORT}`);
});