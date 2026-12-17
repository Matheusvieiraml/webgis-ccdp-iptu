import fs from 'fs';
import path from 'path';
import shp from 'shpjs';

async function preprocess() {
  console.log("🚀 Iniciando pré-processamento dos dados geográficos para Cloudflare R2/Pages...");

  const dataDir = path.join(process.cwd(), 'public', 'data');
  const outputDir = path.join(process.cwd(), 'public', 'preprocessed');
  const files = ['distritos1.zip', 'distritos2.zip', 'distritos3.zip'];
  const combinedFeatures: any[] = [];

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  for (const fileName of files) {
    const filePath = path.join(dataDir, fileName);
    if (fs.existsSync(filePath)) {
      console.log(`📦 Processando e descompactando Shapefile: ${fileName}...`);
      try {
        const buffer = fs.readFileSync(filePath);
        const result = await shp(buffer);

        const appendFeatures = (features: any[]) => {
          features.forEach((f) => {
            // Calcular Bounding Box Simplificado para cada Geometria para ultra velocidade no Edge
            if (f.geometry && f.geometry.coordinates) {
              const coords = f.geometry.coordinates.flat(Infinity);
              const lngs = coords.filter((_: any, i: number) => i % 2 === 0);
              const lats = coords.filter((_: any, i: number) => i % 2 === 1);
              f.bbox = [
                Math.min(...lngs),
                Math.min(...lats),
                Math.max(...lngs),
                Math.max(...lats)
              ];
            }
            combinedFeatures.push(f);
          });
        };

        if (Array.isArray(result)) {
          result.forEach((col: any) => col && col.features && appendFeatures(col.features));
        } else if (result && result.features) {
          appendFeatures(result.features);
        }
      } catch (err) {
        console.error(`❌ Erro ao pré-processar ${fileName}:`, err);
      }
    }
  }

  const finalGeoJson = {
    type: "FeatureCollection",
    features: combinedFeatures
  };

  const outputPath = path.join(outputDir, 'map-data.json');
  fs.writeFileSync(outputPath, JSON.stringify(finalGeoJson));
  console.log(`✅ Sucesso! ${combinedFeatures.length} geometrias foram pré-processadas e consolidadas em: ${outputPath}`);
}

preprocess().catch(console.error);
