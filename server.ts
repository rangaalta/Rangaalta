import express from 'express';

const PORT = Number((process.env.PORT || '').trim() || '3000');
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  // Prevent app.cjs from starting a second listener when embedded in dev mode.
  process.env.RANGA_ALTA_EMBEDDED = '1';
  const serverCore = (await import('./app.cjs')) as {
    registerApiAndUploads: (app: express.Express) => void;
    registerStaticFrontend: (app: express.Express) => void;
  };

  const app = express();
  serverCore.registerApiAndUploads(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    serverCore.registerStaticFrontend(app);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ranga Alta server listening on http://localhost:${PORT}`);
  });
}

void startServer();
