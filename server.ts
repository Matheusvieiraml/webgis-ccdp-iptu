import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import shp from "shpjs";
import * as turf from "@turf/turf";
import { registerAuth, requireAuth } from "./auth.ts";

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Atrás do proxy do Render/Cloudflare: necessário para IP real e cookie Secure.
  app.set("trust proxy", 1);

  // Login/logout/sessão
  registerAuth(app);

  // O arquivo de usuários nunca deve ser servido; os shapefiles só para quem está logado.
  app.use("/private", (_req, res) => res.status(404).end());
  app.use(["/data", "/public/data"], requireAuth);

  // Cache for the spatial data
  let fullGeoJson: any = null;

  async function loadInitialData() {
    console.log("Pre-loading spatial data into memory...");
    const dataDir = path.join(process.cwd(), "public", "data");
    const files = ["distritos1.zip", "distritos2.zip", "distritos3.zip"];
    const combinedFeatures: any[] = [];

    for (const fileName of files) {
      const filePath = path.join(dataDir, fileName);
      if (fs.existsSync(filePath)) {
        try {
          const buffer = fs.readFileSync(filePath);
          const result = await shp(buffer);
          if (Array.isArray(result)) {
            result.forEach((col: any) => {
              if (col && col.features) combinedFeatures.push(...col.features);
            });
          } else if (result && result.features) {
            combinedFeatures.push(...result.features);
          }
        } catch (err) {
          console.error(`Error loading ${fileName}:`, err);
        }
      }
    }

    fullGeoJson = turf.featureCollection(combinedFeatures);
    console.log(`Loaded ${combinedFeatures.length} features.`);
  }

  // API Route for Bounding Box Strategy
  app.get("/api/map-data", requireAuth, (req, res) => {
    const { minLng, minLat, maxLng, maxLat } = req.query;

    if (!fullGeoJson) {
      return res.status(503).json({ error: "Data still loading, please wait..." });
    }

    if (!minLng || !minLat || !maxLng || !maxLat) {
      return res.status(400).json({ error: "Missing bounding box parameters" });
    }

    const bbox = [
      parseFloat(minLng as string),
      parseFloat(minLat as string),
      parseFloat(maxLng as string),
      parseFloat(maxLat as string),
    ];

    const polyBbox = turf.bboxPolygon(bbox as any);
    
    const filteredFeatures = fullGeoJson.features.filter((f: any) => {
      try {
        return turf.booleanIntersects(f, polyBbox);
      } catch (e) {
        return false;
      }
    });

    res.json(turf.featureCollection(filteredFeatures));
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
    // Load data in background
    loadInitialData().catch(err => {
      console.error("Error loading data in background:", err);
    });
  });
}

startServer();
