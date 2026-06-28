import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Importing data from frontend src directory
import { cropsData, statesData } from '../src/data/indiaAgriData.js';
import { blogsData } from '../src/data/blogData.js';

const BASE_URL = 'https://vamancropscience.com';
const CHUNK_SIZE = 40000;
const OUTPUT_DIR = path.resolve(__dirname, '../public');

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

function generateSitemaps() {
  const allUrls = [];

  const addUrl = (loc, priority = '0.5', changefreq = 'weekly') => {
    allUrls.push(`
  <url>
    <loc>${BASE_URL}${loc}</loc>
    <lastmod>${new Date().toISOString().split('T')[0]}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`);
  };

  console.log('Generating URLs across all Crop/State/District permutations...');

  // 1. Static Pages & Categories
  const categories = ['fertilizers', 'pesticides', 'fungicides', 'herbicides', 'buy-crops', 'sell-crops', 'crop-prices', 'weather', 'transportation', 'marketplace', 'blog'];
  addUrl('', '1.0', 'daily');
  categories.forEach(cat => addUrl(`/${cat}`, '0.9', 'always'));
  
  // 1b. Blog Pages
  blogsData.forEach(blog => {
    addUrl(`/blog/${blog.id}`, '0.8', 'weekly');
  });

  // 2. Crop-specific paths (Inputs, Commerce, Weather)
  cropsData.forEach(crop => {
    const cId = crop.id;
    addUrl(`/crop/${cId}`, '0.8', 'weekly');
    addUrl(`/crop-prices/${cId}`, '0.9', 'daily');
    addUrl(`/weather/${cId}`, '0.9', 'hourly');
    addUrl(`/fertilizers/${cId}`, '0.7', 'monthly');
    addUrl(`/pesticides/${cId}`, '0.7', 'monthly');
    addUrl(`/fungicides/${cId}`, '0.7', 'monthly');
    addUrl(`/herbicides/${cId}`, '0.7', 'monthly');
    addUrl(`/crop-diseases/${cId}`, '0.7', 'monthly');
    addUrl(`/buy-crops/${cId}`, '0.8', 'daily');
    addUrl(`/sell-crops/${cId}`, '0.8', 'daily');
    addUrl(`/crop-buyers/${cId}`, '0.8', 'daily');
    addUrl(`/crop-sellers/${cId}`, '0.8', 'daily');

    // 3. Crop + State permutations
    statesData.forEach(state => {
      addUrl(`/crop-prices/${cId}/${state.id}`, '0.8', 'daily');
      addUrl(`/weather/${cId}/${state.id}`, '0.8', 'hourly');

      // 4. Crop + State + District permutations
      state.districts.forEach(district => {
        addUrl(`/crop-prices/${cId}/${state.id}/${district}`, '0.7', 'daily');
        addUrl(`/weather/${cId}/${state.id}/${district}`, '0.7', 'hourly');
      });
    });
  });

  // 5. Location-specific commerce/transport
  statesData.forEach(state => {
    addUrl(`/marketplace/state/${state.id}`, '0.8', 'daily');
    addUrl(`/transportation/${state.id}`, '0.8', 'daily');
    
    state.districts.forEach(district => {
      addUrl(`/marketplace/state/${state.id}/${district}`, '0.7', 'daily');
      addUrl(`/transportation/${state.id}/${district}`, '0.7', 'daily');
      addUrl(`/${state.id}/${district}`, '0.6', 'weekly'); // Generic district page
    });
  });

  console.log(`✅ Generated ${allUrls.length} total URLs in memory.`);

  // Chunking the URLs
  const numChunks = Math.ceil(allUrls.length / CHUNK_SIZE);
  const sitemapFiles = [];

  for (let i = 0; i < numChunks; i++) {
    const chunk = allUrls.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
    const fileName = `sitemap_${i + 1}.xml`;
    const sitemapContent = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${chunk.join('')}\n</urlset>`;

    fs.writeFileSync(path.join(OUTPUT_DIR, fileName), sitemapContent.trim());
    sitemapFiles.push(fileName);
    console.log(`✅ Wrote ${chunk.length} URLs to ${fileName}`);
  }

  // Generate Sitemap Index
  let indexUrls = '';
  sitemapFiles.forEach(file => {
    indexUrls += `
  <sitemap>
    <loc>${BASE_URL}/${file}</loc>
    <lastmod>${new Date().toISOString()}</lastmod>
  </sitemap>`;
  });

  const sitemapIndexContent = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexUrls}\n</sitemapindex>`;

  fs.writeFileSync(path.join(OUTPUT_DIR, 'sitemap.xml'), sitemapIndexContent.trim()); 
  console.log(`✅ Wrote Master Sitemap Index to sitemap.xml pointing to ${numChunks} chunk(s).`);
}

generateSitemaps();
