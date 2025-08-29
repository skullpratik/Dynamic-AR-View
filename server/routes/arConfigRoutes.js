import express from "express";
import mongoose from "mongoose";
import QRCode from "qrcode";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import ARConfig from "../models/ARConfig.js";

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Ensure qr directory exists
const qrDir = path.join(uploadsDir, "qr");
if (!fs.existsSync(qrDir)) {
  fs.mkdirSync(qrDir, { recursive: true });
}

// Generate GLB file content based on configuration
const generateGLBConfig = (config) => {
  // This is a simplified version - in a real implementation,
  // you would use a proper GLB generation library or tool
  const glbConfig = {
    scene: {
      nodes: [],
      materials: [],
      meshes: []
    },
    extensionsUsed: ["KHR_materials_unlit"],
    asset: {
      generator: "Custom AR Exporter",
      version: "2.0"
    },
    config: {
      visibleParts: config.visibleParts,
      openDrawers: config.openDrawers,
      openDoors: config.openDoors,
      doorType: config.doorType,
      isReflective: config.isReflective,
      logoPosition: config.logoPosition,
      logo2Rotation: config.logo2Rotation,
      scenePosition: config.scenePosition
    }
  };

  return JSON.stringify(glbConfig, null, 2);
};

// Generate AR viewer HTML
const generateARViewer = (modelUrl, configId) => {
  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AR Model Viewer</title>
    <script type="module" src="https://unpkg.com/@google/model-viewer/dist/model-viewer.min.js"></script>
    <style>
        body {
            margin: 0;
            padding: 0;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }
        .container {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            padding: 20px;
            box-sizing: border-box;
        }
        .header {
            text-align: center;
            margin-bottom: 30px;
            color: white;
        }
        .header h1 {
            font-size: 2.5rem;
            margin: 0 0 10px 0;
            font-weight: 700;
        }
        .header p {
            font-size: 1.1rem;
            opacity: 0.9;
            margin: 0;
        }
        model-viewer {
            width: 100%;
            height: 70vh;
            max-width: 800px;
            background-color: rgba(255, 255, 255, 0.1);
            border-radius: 20px;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
            backdrop-filter: blur(10px);
        }
        .controls {
            margin-top: 20px;
            display: flex;
            gap: 15px;
            flex-wrap: wrap;
            justify-content: center;
        }
        .ar-button {
            background: linear-gradient(45deg, #ff6b6b, #ee5a24);
            color: white;
            border: none;
            padding: 15px 30px;
            border-radius: 50px;
            font-size: 1.1rem;
            font-weight: 600;
            cursor: pointer;
            box-shadow: 0 8px 20px rgba(238, 90, 36, 0.3);
            transition: all 0.3s ease;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        .ar-button:hover {
            transform: translateY(-2px);
            box-shadow: 0 12px 25px rgba(238, 90, 36, 0.4);
        }
        .info {
            margin-top: 30px;
            background: rgba(255, 255, 255, 0.1);
            backdrop-filter: blur(10px);
            border-radius: 15px;
            padding: 20px;
            color: white;
            text-align: center;
            max-width: 600px;
        }
        .info h3 {
            margin: 0 0 10px 0;
            font-size: 1.3rem;
        }
        .info p {
            margin: 5px 0;
            opacity: 0.9;
            line-height: 1.6;
        }
        @media (max-width: 768px) {
            .header h1 {
                font-size: 2rem;
            }
            model-viewer {
                height: 60vh;
            }
            .container {
                padding: 10px;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🏠 Kitchen Cabinet AR</h1>
            <p>Experience your custom configuration in Augmented Reality</p>
        </div>
        
        <model-viewer
            src="${modelUrl}"
            alt="Custom Kitchen Cabinet"
            auto-rotate
            camera-controls
            ar
            ar-modes="webxr scene-viewer quick-look"
            environment-image="neutral"
            shadow-intensity="1"
            camera-orbit="0deg 75deg 8m"
            min-camera-orbit="auto auto 4m"
            max-camera-orbit="auto auto 12m"
            interaction-prompt="auto"
            loading="eager">
            
            <button 
                slot="ar-button" 
                class="ar-button">
                📱 View in AR
            </button>
            
            <div class="progress-bar" slot="progress-bar" style="display: none;">
                <div class="update-bar"></div>
            </div>
        </model-viewer>
        
        <div class="info">
            <h3>How to use AR:</h3>
            <p><strong>📱 Mobile:</strong> Tap "View in AR" button above</p>
            <p><strong>🖥️ Desktop:</strong> Use mouse to rotate and zoom the 3D model</p>
            <p><strong>✨ AR Mode:</strong> Point your camera at a flat surface and tap to place the model</p>
        </div>
    </div>

    <script>
        const modelViewer = document.querySelector('model-viewer');
        
        modelViewer.addEventListener('load', () => {
            console.log('Model loaded successfully');
        });
        
        modelViewer.addEventListener('error', (event) => {
            console.error('Model loading error:', event.detail);
        });
        
        // Analytics (optional)
        if (typeof gtag !== 'undefined') {
            modelViewer.addEventListener('ar-status', (event) => {
                gtag('event', 'ar_interaction', {
                    'event_category': 'AR',
                    'event_label': event.detail.status,
                    'model_id': '${configId}'
                });
            });
        }
    </script>
</body>
</html>`;
};

// POST /api/ar-config/export - Export current configuration to AR
router.post("/export", async (req, res) => {
  try {
    const { name, config } = req.body;

    if (!config || !name) {
      return res.status(400).json({
        success: false,
        message: "Name and config are required"
      });
    }

    // Create new AR config document
    const arConfig = new ARConfig({
      name,
      visibleParts: config.visibleParts || [],
      configuration: config // Store full config
    });

    const savedConfig = await arConfig.save();
    const configId = savedConfig._id.toString();

    // Generate GLB content based on configuration
    const glbContent = generateGLBConfig(config);
    
    // For demo purposes, we're creating a JSON file
    // In production, you'd generate an actual GLB file
    const fileName = `model_${configId}.json`;
    const filePath = path.join(uploadsDir, fileName);
    
    // Write the configuration file
    fs.writeFileSync(filePath, glbContent);

    // Generate AR viewer HTML
    const modelUrl = `https://3d.tikitech.in/uploads/${fileName}`;
    const arViewerHtml = generateARViewer(modelUrl, configId);
    const htmlFileName = `ar_${configId}.html`;
    const htmlFilePath = path.join(uploadsDir, htmlFileName);
    
    fs.writeFileSync(htmlFilePath, arViewerHtml);

    // Create AR URL
    const arUrl = `https://3d.tikitech.in/uploads/${htmlFileName}`;

    // Generate QR Code
    const qrFileName = `qr_${configId}.png`;
    const qrFilePath = path.join(qrDir, qrFileName);
    
    await QRCode.toFile(qrFilePath, arUrl, {
      width: 300,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    });

    const qrCodeUrl = `https://3d.tikitech.in/uploads/qr/${qrFileName}`;

    // Update the database record with URLs
    savedConfig.modelUrl = modelUrl;
    savedConfig.arUrl = arUrl;
    savedConfig.qrCodeUrl = qrCodeUrl;
    await savedConfig.save();

    res.json({
      success: true,
      message: "AR model exported successfully",
      data: {
        id: configId,
        modelUrl,
        arUrl,
        qrCodeUrl,
        name
      }
    });

  } catch (error) {
    console.error("AR Export Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to export AR model",
      error: error.message
    });
  }
});

// GET /api/ar-config/:id - Get AR configuration
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid configuration ID"
      });
    }

    const arConfig = await ARConfig.findById(id);
    
    if (!arConfig) {
      return res.status(404).json({
        success: false,
        message: "AR configuration not found"
      });
    }

    res.json({
      success: true,
      data: arConfig
    });

  } catch (error) {
    console.error("Get AR Config Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve AR configuration",
      error: error.message
    });
  }
});

// GET /api/ar-config - List all AR configurations
router.get("/", async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    const arConfigs = await ARConfig.find()
      .sort({ createdAt: -1 })
      .skip(parseInt(skip))
      .limit(parseInt(limit));

    const total = await ARConfig.countDocuments();

    res.json({
      success: true,
      data: {
        configs: arConfigs,
        pagination: {
          current: parseInt(page),
          total: Math.ceil(total / limit),
          count: arConfigs.length,
          totalItems: total
        }
      }
    });

  } catch (error) {
    console.error("List AR Configs Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve AR configurations",
      error: error.message
    });
  }
});

// DELETE /api/ar-config/:id - Delete AR configuration
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid configuration ID"
      });
    }

    const arConfig = await ARConfig.findById(id);
    
    if (!arConfig) {
      return res.status(404).json({
        success: false,
        message: "AR configuration not found"
      });
    }

    // Delete associated files
    try {
      const modelFile = path.join(uploadsDir, `model_${id}.json`);
      const htmlFile = path.join(uploadsDir, `ar_${id}.html`);
      const qrFile = path.join(qrDir, `qr_${id}.png`);

      if (fs.existsSync(modelFile)) fs.unlinkSync(modelFile);
      if (fs.existsSync(htmlFile)) fs.unlinkSync(htmlFile);
      if (fs.existsSync(qrFile)) fs.unlinkSync(qrFile);
    } catch (fileError) {
      console.warn("Error deleting files:", fileError);
    }

    await ARConfig.findByIdAndDelete(id);

    res.json({
      success: true,
      message: "AR configuration deleted successfully"
    });

  } catch (error) {
    console.error("Delete AR Config Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete AR configuration",
      error: error.message
    });
  }
});

export default router;