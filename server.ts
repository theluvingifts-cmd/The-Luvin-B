
import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

// Import API handlers
import sendTelegramHandler from './api/send-telegram.js';
import sendEmailHandler from './api/send-email.js';
import exportReportHandler from './api/export-report.js';
import savedDesignsHandler from './api/saved-designs.js';
// import { runAutoCancelTask } from './services/autoCancelService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Background Tasks
const startBackgroundTasks = () => {
  // Disabling server-side auto-cancel as it hits security rules when unauthenticated.
  // We will move this logic to the Admin Dashboard (AdminOrders.tsx) where the admin is logged in.
  /*
  setInterval(runAutoCancelTask, 60 * 60 * 1000);
  setTimeout(runAutoCancelTask, 10 * 1000);
  */
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  startBackgroundTasks();

  // Ảnh khách gửi lên khi lưu mẫu lớn hơn giới hạn mặc định 100KB (Vercel cho tối đa 4.5MB)
  app.use('/api/saved-designs', express.json({ limit: '4.5mb' }));
  // Middleware to parse JSON bodies
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // API Routes
  app.post('/api/send-telegram', async (req, res) => {
    try {
      await sendTelegramHandler(req, res);
    } catch (error) {
      console.error('Error in /api/send-telegram:', error);
      res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.post('/api/send-email', async (req, res) => {
    try {
      await sendEmailHandler(req, res);
    } catch (error) {
      console.error('Error in /api/send-email:', error);
      res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.get('/api/export-report', async (req, res) => {
    try {
      await exportReportHandler(req, res);
    } catch (error) {
      console.error('Error in /api/export-report:', error);
      res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.all('/api/saved-designs', (req, res) => savedDesignsHandler(req, res));

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production: serve static files from dist
    const distPath = path.join(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    } else {
      console.warn('Production build not found. Please run npm run build.');
      // Fallback for dev if dist is missing but NODE_ENV is production
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
