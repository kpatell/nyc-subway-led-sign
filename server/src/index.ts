import cors from 'cors';
import express, { type Request, type Response } from 'express';
import { getLiveArrivalsResponse, getMockArrivalsResponse } from './gtfsService.js';
import { STATIONS } from './stations.js';

const app = express();
const port = Number(process.env.PORT ?? 3001);

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    stations: STATIONS.map((station) => station.id),
  });
});

app.get('/api/stations', (_req: Request, res: Response) => {
  res.json({ stations: STATIONS });
});

app.get('/api/arrivals', async (req: Request, res: Response) => {
  const mockParam = typeof req.query.mock === 'string' ? req.query.mock : 'false';
  const useMock = mockParam === 'true' || mockParam === '1';

  if (useMock) {
    res.json(getMockArrivalsResponse());
    return;
  }

  try {
    const payload = await getLiveArrivalsResponse();
    res.json(payload);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch MTA GTFS-RT feeds';
    res.status(502).json({
      error: message,
      hint: 'Verify connectivity to api-endpoint.mta.info or use ?mock=true',
    });
  }
});

app.listen(port, () => {
  console.log(`MTA GTFS-RT proxy listening on http://localhost:${port}`);
});
