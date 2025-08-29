import React, { useRef, useState, useEffect } from "react";
import {
  Box, Paper, IconButton, Button, Dialog, DialogContent, DialogTitle,
  CircularProgress, Typography
} from "@mui/material";
import { ChevronLeft, ChevronRight, ViewInAr, Close } from "@mui/icons-material";

import { Interface as UnderCounterInterface } from "./components/interface";
import { Canvas, useThree } from "@react-three/fiber";
import { Experience as UnderCounterExperience } from "./components/experience";

// ---------------- GL Provider ----------------
function GLProvider({ setGL }) {
  const { gl } = useThree();
  useEffect(() => setGL(gl), [gl, setGL]);
  return null;
}

function CameraShift({ sidebarOpen }) {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(4, sidebarOpen ? 2 : 4, 8);
    camera.updateProjectionMatrix();
  }, [sidebarOpen, camera]);
  return null;
}

function CameraAspectFix() {
  const { camera, gl } = useThree();
  useEffect(() => {
    const resizeCamera = () => {
      const canvas = gl.domElement;
      camera.aspect = canvas.clientWidth / canvas.clientHeight;
      camera.updateProjectionMatrix();
    };
    resizeCamera();
    window.addEventListener("resize", resizeCamera);
    return () => window.removeEventListener("resize", resizeCamera);
  }, [camera, gl]);
  return null;
}

// ---------------- Download Button ----------------
function DownloadButton({ gl }) {
  if (!gl) return null;
  const handleDownload = () => {
    const dataURL = gl.domElement.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = dataURL;
    link.download = "model-view.png";
    link.click();
  };
  return (
    <button
      onClick={handleDownload}
      style={{
        position: "fixed",
        bottom: 20,
        right: 20,
        padding: "10px 15px",
        backgroundColor: "#007bff",
        border: "none",
        borderRadius: 8,
        color: "white",
        fontSize: 16,
        cursor: "pointer",
        zIndex: 10000,
        boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
      }}
    >
      &#8681; Download
    </button>
  );
}

// ---------------- AR QR Dialog ----------------
function ARDialog({ open, onClose, qrCodeUrl, arUrl, loading }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{ sx: { borderRadius: 3, p: 2 } }}
    >
      <DialogTitle
        component="div"
        sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
      >
        <Box component="div" sx={{ fontWeight: 700, fontSize: "1.25rem" }}>
          View in AR
        </Box>
        <IconButton onClick={onClose} size="small">
          <Close />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ textAlign: "center", py: 3 }}>
        {loading ? (
          <Box sx={{ py: 4 }}>
            <CircularProgress size={60} />
            <Typography sx={{ mt: 2, color: "#666" }}>
              Preparing your AR model...
            </Typography>
          </Box>
        ) : (
          <Box>
            <Typography sx={{ mb: 3, color: "#666" }}>
              Scan this QR code on your phone to open the model in AR
            </Typography>

            {qrCodeUrl ? (
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "center",
                  mb: 3,
                  p: 2,
                  border: "2px solid #f0f0f0",
                  borderRadius: 2,
                }}
              >
                <img
                  src={qrCodeUrl}
                  alt="AR QR Code"
                  style={{
                    maxWidth: "200px",
                    maxHeight: "200px",
                    width: "100%",
                    height: "auto",
                  }}
                />
              </Box>
            ) : (
              <Typography color="error">⚠️ No QR generated</Typography>
            )}

            {arUrl ? (
              <>
                <Typography variant="body2" sx={{ color: "#888", mb: 2 }}>
                  Or visit this link directly:
                </Typography>
                <Typography
                  variant="body2"
                  sx={{
                    wordBreak: "break-all",
                    backgroundColor: "#f5f5f5",
                    p: 1,
                    borderRadius: 1,
                    fontSize: "0.8rem",
                  }}
                >
                  {arUrl}
                </Typography>
              </>
            ) : (
              <Typography color="error">⚠️ No AR URL returned</Typography>
            )}
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ---------------- App Component ----------------
export default function App() {
  const underCounterRef = useRef();

  const [gl, setGL] = useState(null);
  const [materialProps, setMaterialProps] = useState({ metalness: 1, roughness: 0.4 });
  const [doorType, setDoorType] = useState("solid");
  const [open, setOpen] = useState(true);

  // AR Dialog states
  const [arDialogOpen, setArDialogOpen] = useState(false);
  const [arLoading, setArLoading] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState(null);
  const [arUrl, setArUrl] = useState(null);

  // Reflection state
  const [isReflective, setIsReflective] = useState(false);
  const handleToggleReflection = () => {
    if (underCounterRef.current?.toggleReflection) {
      underCounterRef.current.toggleReflection();
      setIsReflective((prev) => !prev);
    }
  };

  const handleDoorChange = (count, position) => {
    if (underCounterRef.current?.setDoorSelection) {
      underCounterRef.current.setDoorSelection(count, position);
    }
  };

  const handleMaterialChange = (prop, value) =>
    setMaterialProps((prev) => ({ ...prev, [prop]: value }));

  // --- AR Export Handler ---
  const handleExportAR = async () => {
    if (!underCounterRef.current?.exportGLB) {
      console.error("exportGLB method not available");
      return;
    }

    setArDialogOpen(true);
    setArLoading(true);

    try {
      // 1) Export GLB as Blob
      const blob = await underCounterRef.current.exportGLB();

      // 2) Prepare FormData
      const formData = new FormData();
      formData.append("model", blob, "scene.glb");
      formData.append("name", `AR_Model_${Date.now()}`);

      // 3) Upload to backend
      const response = await fetch("http://192.168.1.7:5000/api/ar-config/export", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) throw new Error("Failed to export AR model");

      const result = await response.json();
      console.log("✅ Backend response:", result);

      // 4) Use backend response
      const fileUrl = result.arUrl;
      setArUrl(fileUrl);

      // if backend already gave qrCodeUrl, use it. Otherwise, generate one.
      if (result.qrCodeUrl) {
        setQrCodeUrl(
          `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
            result.qrCodeUrl
          )}`
        );
      } else {
        setQrCodeUrl(
          `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
            fileUrl
          )}`
        );
      }
    } catch (error) {
      console.error("AR Export Error:", error);
    } finally {
      setArLoading(false);
    }
  };

  const panelWidth = open ? 500 : 0;

  return (
    <Box sx={{ display: "flex", flexDirection: "row-reverse", height: "100vh", width: "100vw" }}>
      {/* Interface Panel */}
      <Paper
        elevation={3}
        sx={{
          width: panelWidth,
          transition: "width 0.3s ease",
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          background: "linear-gradient(160deg, #ffffffff 0%, #e9edf3 100%)",
          borderLeft: open ? "1px solid rgba(0,0,0,0.08)" : "none",
          position: "relative",
        }}
      >
        {/* Toggle Button */}
        <IconButton
          onClick={() => setOpen(!open)}
          sx={{
            position: "absolute",
            left: -45,
            top: "50%",
            transform: "translateY(-50%)",
            background: "#fff",
            boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
            "&:hover": { background: "#f0f0f0" },
            zIndex: 2000,
          }}
        >
          {open ? <ChevronRight /> : <ChevronLeft />}
        </IconButton>

        {open && (
          <Box sx={{ p: 3, height: "100%", overflowY: "auto" }}>
            <Button variant="contained" onClick={handleToggleReflection} sx={{ my: 2 }}>
              {isReflective ? "Remove Reflection" : "Add Reflection"}
            </Button>

            {/* AR Button */}
            <Button
              variant="contained"
              startIcon={<ViewInAr />}
              onClick={handleExportAR}
              sx={{
                my: 1,
                backgroundColor: "#4CAF50",
                "&:hover": { backgroundColor: "#45a049" },
                width: "100%",
              }}
            >
              View in AR
            </Button>

            <UnderCounterInterface
              onDoorChange={handleDoorChange}
              onMaterialChange={handleMaterialChange}
              onDoorTypeChange={setDoorType}
              doorType={doorType}
              onExportAR={handleExportAR}
            />
          </Box>
        )}
      </Paper>

      {/* Scene Panel */}
      <Box sx={{ flex: 1, position: "relative" }}>
        <Canvas
          shadows
          camera={{ position: [4, 4, 8], fov: 35 }}
          gl={{ preserveDrawingBuffer: true }}
        >
          <GLProvider setGL={setGL} />
          <CameraAspectFix />
          <CameraShift sidebarOpen={open} />
          <UnderCounterExperience
            ref={underCounterRef}
            metalness={materialProps.metalness}
            roughness={materialProps.roughness}
            doorType={doorType}
            isReflective={isReflective}
          />
        </Canvas>
        <DownloadButton gl={gl} />
      </Box>

      {/* AR QR Dialog */}
      <ARDialog
        open={arDialogOpen}
        onClose={() => setArDialogOpen(false)}
        qrCodeUrl={qrCodeUrl}
        arUrl={arUrl}
        loading={arLoading}
      />
    </Box>
  );
}
