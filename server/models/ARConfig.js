import mongoose from "mongoose";

const ARConfigSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    visibleParts: {
      type: [String], // array of mesh/object names
      required: true,
    },
    configuration: {
      type: Object, // Full configuration object
      required: true,
    },
    modelUrl: {
      type: String, // URL to the generated model file
      required: false,
    },
    arUrl: {
      type: String, // URL to the AR viewer page
      required: false,
    },
    qrCodeUrl: {
      type: String, // URL to the QR code image
      required: false,
    },
    downloadCount: {
      type: Number,
      default: 0,
    },
    lastAccessed: {
      type: Date,
      default: Date.now,
    }
  },
  { timestamps: true } // adds createdAt and updatedAt automatically
);

// Add indexes for better query performance
ARConfigSchema.index({ createdAt: -1 });
ARConfigSchema.index({ name: 1 });
ARConfigSchema.index({ lastAccessed: -1 });

// Add a method to increment download count
ARConfigSchema.methods.incrementDownload = function() {
  this.downloadCount += 1;
  this.lastAccessed = new Date();
  return this.save();
};

// Add a static method to find recent configurations
ARConfigSchema.statics.findRecent = function(limit = 10) {
  return this.find()
    .sort({ createdAt: -1 })
    .limit(limit)
    .select('name createdAt downloadCount arUrl');
};

// Prevent model overwrite issue during dev/hot-reload
const ARConfig = mongoose.models.ARConfig || mongoose.model("ARConfig", ARConfigSchema);

export default ARConfig;